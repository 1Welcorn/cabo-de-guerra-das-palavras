'use strict';

/* ============================================================
   Arena Ilustrada HD Viva (v35)
   - Deformação de malha 2.5D em tempo real via WebGL (20x26 vértices,
     estilo Spine 2D / Live2D, 1 único contexto WebGL offscreen
     compartilhado + fallback automático em fatias Canvas 2D):
       • Pés plantados firmes no gramado (sem patinar);
       • Joelhos flexionando e impulsionando;
       • Tronco puxando em ondas rítmicas de cabo de guerra ("1, 2, PUXA!");
       • Cabeça, cabelos, faixas e caudas com movimento secundário;
       • Mãos pinadas matematicamente na corda!
   - Pega real da corda em 4 camadas de profundidade:
       1. Corda traseira (atrás do tronco/antebraço);
       2. Personagem HD deformado em 60fps;
       3. Segmento frontal da corda trançada passando na palma da mão da frente;
       4. Mão/antebraço frontal + dedos curvados da mão da frente SOBRE a corda,
          com sombra de oclusão de contato dentro do punho!
   ============================================================ */

(function () {
  const SPRITE_W = 360;
  const SPRITE_H = 440;
  const VALID_PACKS = new Set(['classico', 'piratas', 'robos', 'astronautas', 'animais']);

  /* Coordenadas calibradas por sprite (360x440):
     lu, lv = centro da mão da frente (braço de trás esticado à frente)
     ru, rv = centro da mão de trás (braço frontal que cobre a corda)
     rad    = raio normalizado da mão frontal para oclusão sobre a corda
     headU, headV, headR = encaixe de cabeça personalizada ("Minhas imagens") */
  const HAND_RIG = {
    'classico-blue':    { lu: 0.700, lv: 0.477, ru: 0.595, rv: 0.482, rad: 0.072, headU: 0.43, headV: 0.21, headR: 0.19 },
    'classico-red':     { lu: 0.752, lv: 0.483, ru: 0.650, rv: 0.488, rad: 0.072, headU: 0.47, headV: 0.22, headR: 0.19 },
    'piratas-blue':     { lu: 0.798, lv: 0.521, ru: 0.635, rv: 0.532, rad: 0.086, headU: 0.46, headV: 0.23, headR: 0.19 },
    'piratas-red':      { lu: 0.873, lv: 0.521, ru: 0.725, rv: 0.532, rad: 0.084, headU: 0.52, headV: 0.24, headR: 0.19 },
    'robos-blue':       { lu: 0.762, lv: 0.523, ru: 0.640, rv: 0.530, rad: 0.084, headU: 0.44, headV: 0.22, headR: 0.20 },
    'robos-red':        { lu: 0.765, lv: 0.543, ru: 0.655, rv: 0.548, rad: 0.078, headU: 0.49, headV: 0.24, headR: 0.20 },
    'astronautas-blue': { lu: 0.802, lv: 0.519, ru: 0.648, rv: 0.545, rad: 0.090, headU: 0.45, headV: 0.22, headR: 0.21 },
    'astronautas-red':  { lu: 0.772, lv: 0.539, ru: 0.642, rv: 0.570, rad: 0.084, headU: 0.48, headV: 0.24, headR: 0.21 },
    'animais-blue':     { lu: 0.835, lv: 0.516, ru: 0.695, rv: 0.534, rad: 0.082, headU: 0.48, headV: 0.23, headR: 0.21 },
    'animais-red':      { lu: 0.805, lv: 0.507, ru: 0.680, rv: 0.524, rad: 0.082, headU: 0.48, headV: 0.23, headR: 0.21 }
  };

  function packKey(pack) {
    return VALID_PACKS.has(pack) ? pack : 'classico';
  }

  function rigFor(pack, side) {
    return HAND_RIG[packKey(pack) + '-' + side] || HAND_RIG['classico-' + side];
  }

  /* Cache de imagens (estádio + 10 sprites + avatares personalizados) */
  const imgCache = new Map();
  function getImage(url) {
    if (!url) return null;
    if (imgCache.has(url)) return imgCache.get(url);
    const entry = { img: new Image(), ready: false, glTex: null };
    entry.img.decoding = 'async';
    entry.img.onload = () => { entry.ready = true; };
    entry.img.src = url;
    imgCache.set(url, entry);
    return entry;
  }

  // Pré-carrega estádio e pacote clássico imediatamente
  getImage('assets/arena/stadium.webp');
  getImage('assets/characters/classico-blue.webp');
  getImage('assets/characters/classico-red.webp');

  /* ============================================================
     Deformador 2.5D em WebGL Offscreen (1 contexto único para todo o app)
     Malha 20x26 com interpolação bilinear na GPU, zero costuras.
     ============================================================ */
  const GRID_X = 20;
  const GRID_Y = 26;
  let deformer = null;

  function initWebGLDeformer() {
    if (deformer !== null) return deformer;
    try {
      const c = document.createElement('canvas');
      c.width = SPRITE_W;
      c.height = SPRITE_H;
      const gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
      if (!gl) { deformer = false; return false; }

      const vsSrc = `
        attribute vec2 aPos;
        attribute vec2 aUv;
        varying vec2 vUv;
        void main() {
          vUv = aUv;
          gl_Position = vec4(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0, 0.0, 1.0);
        }
      `;
      const fsSrc = `
        precision mediump float;
        varying vec2 vUv;
        uniform sampler2D uTex;
        uniform vec3 uTint;
        void main() {
          vec4 col = texture2D(uTex, vUv);
          gl_FragColor = vec4(col.rgb * uTint, col.a);
        }
      `;

      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link failed');
      gl.useProgram(prog);

      const numVerts = (GRID_X + 1) * (GRID_Y + 1);
      const uvs = new Float32Array(numVerts * 2);
      const positions = new Float32Array(numVerts * 2);
      let ptr = 0;
      for (let iy = 0; iy <= GRID_Y; iy++) {
        for (let ix = 0; ix <= GRID_X; ix++) {
          uvs[ptr++] = ix / GRID_X;
          uvs[ptr++] = iy / GRID_Y;
        }
      }

      const indices = [];
      for (let iy = 0; iy < GRID_Y; iy++) {
        for (let ix = 0; ix < GRID_X; ix++) {
          const i0 = iy * (GRID_X + 1) + ix;
          const i1 = i0 + 1;
          const i2 = i0 + (GRID_X + 1);
          const i3 = i2 + 1;
          indices.push(i0, i2, i1, i1, i2, i3);
        }
      }

      const uvBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
      const aUv = gl.getAttribLocation(prog, 'aUv');
      gl.enableVertexAttribArray(aUv);
      gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
      const aPos = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

      const uTint = gl.getUniformLocation(prog, 'uTint');
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

      deformer = {
        canvas: c,
        gl,
        posBuf,
        aPos,
        positions,
        uvs,
        indexCount: indices.length,
        uTint
      };
      return deformer;
    } catch (e) {
      deformer = false;
      return false;
    }
  }

  function ensureGlTexture(gl, entry) {
    if (entry.glTex) return entry.glTex;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, entry.img);
    entry.glTex = tex;
    return tex;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1)));
    return t * t * (3 - 2 * t);
  }

  /* Calcula a deformação anatômica (u, v) -> (xNorm, yNorm) para um vértice:
     - Cabeça, capacete, chapéu e tronco superior (v <= 0.52): CORPO 100% RÍGIDO
       (rotação euclidiana pura em coordenadas de pixel reais em torno do quadril,
       preservando círculos e proporções sem NENHUM efeito "geleia"/cisalhamento!);
     - Pernas e joelhos (0.52 < v < 0.90): flexão suave ligando o quadril aos pés;
     - Pés (v >= 0.90): plantados firmes no gramado (sem patinar);
     - Antebraços/punhos (u > 0.56 e 0.43 < v < 0.64): pinados na corda, com
       máscara estrita zero acima de v = 0.43 para nunca deformar rosto/capacete! */
  function deformVertex(u, v, rig, pose) {
    const px = u * SPRITE_W;
    const py = v * SPRITE_H;

    // Pivô anatômico do quadril em pixels (x=162, y=252 -> v ≈ 0.573)
    const hipPx = 162;
    const hipPy = 252;

    // 1. Posição rígida do tronco + cabeça (rotação euclidiana exata + translação do quadril)
    const cosA = Math.cos(pose.torsoAngleRad);
    const sinA = Math.sin(pose.torsoAngleRad);
    const relX = px - hipPx;
    const relY = py - hipPy;
    const rigidPx = hipPx + pose.hipShiftPx + (relX * cosA - relY * sinA);
    const rigidPy = hipPy + pose.hipDropPx + pose.jumpPx + (relX * sinA + relY * cosA);

    // 2. Posição da parte inferior (pés plantados no chão + flexão orgânica dos joelhos)
    const wLower = smoothstep(0.50, 0.64, v); // 0 na cabeça/tronco (100% rígido), 1 nas pernas/pés
    let finalPx = rigidPx;
    let finalPy = rigidPy;

    if (wLower > 0 && pose.pinStrength > 0) {
      const wFoot = smoothstep(0.78, 0.93, v);
      const wKnee = Math.sin(Math.PI * smoothstep(0.52, 0.95, v));
      const lowerPx = px + wFoot * pose.footSlidePx + (1 - wFoot) * pose.hipShiftPx + wKnee * pose.kneeDrivePx;
      const lowerPy = py + (1 - wFoot) * pose.hipDropPx + wKnee * pose.kneeBendPx + pose.jumpPx;
      finalPx = rigidPx * (1 - wLower) + lowerPx * wLower;
      finalPy = rigidPy * (1 - wLower) + lowerPy * wLower;
    }

    let outU = finalPx / SPRITE_W;
    let outV = finalPy / SPRITE_H;

    // 3. Pinagem EXCLUSIVA dos antebraços/mãos na linha real da corda:
    //    Estritamente bloqueada acima de v = 0.43 e atrás de u = 0.54,
    //    para NUNCA puxar queixo, capacete, chapéu, visor ou orelhas!
    if (pose.pinStrength > 0 && v > 0.425 && u > 0.52) {
      const armBandV = smoothstep(0.425, 0.475, v) * (1 - smoothstep(0.60, 0.66, v));
      const armBandU = smoothstep(0.52, 0.61, u);
      const dLead = Math.hypot((u - rig.lu) / 0.16, (v - rig.lv) / 0.11);
      const dRear = Math.hypot((u - rig.ru) / 0.16, (v - rig.rv) / 0.11);
      const radialPin = Math.min(1, Math.max(
        Math.exp(-dLead * dLead * 1.8),
        Math.exp(-dRear * dRear * 1.7)
      ));
      const pinW = radialPin * armBandV * armBandU * pose.pinStrength;

      if (pinW > 0.0001) {
        const targetU = u + pose.handTargetDx;
        const targetV = v + pose.handTargetDy;
        outU = outU * (1 - pinW) + targetU * pinW;
        outV = outV * (1 - pinW) + targetV * pinW;
      }
    }

    return [outU, outV];
  }

  function renderDeformedCharacter(entry, rig, pose, tintRgb) {
    const d = initWebGLDeformer();
    if (!d) return entry.img;
    const { gl, positions, uvs, posBuf, aPos, indexCount, uTint, canvas } = d;

    for (let i = 0; i < uvs.length; i += 2) {
      const [nx, ny] = deformVertex(uvs[i], uvs[i + 1], rig, pose);
      positions[i] = nx;
      positions[i + 1] = ny;
    }

    gl.viewport(0, 0, SPRITE_W, SPRITE_H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    ensureGlTexture(gl, entry);
    gl.bindTexture(gl.TEXTURE_2D, entry.glTex);
    gl.uniform3f(uTint, tintRgb[0], tintRgb[1], tintRgb[2]);

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
    return canvas;
  }

  /* ============================================================
     Física da animação viva de cabo de guerra por personagem
     ============================================================ */
  function computePlayerPose(opts) {
    const { t, idx, team, state, actionSide, nearWin } = opts;
    // Onda de puxada coordenada entre os 3 colegas (frente -> meio -> âncora)
    const crewLag = idx * 0.28 + (team === 'red' ? 0.55 : 0);
    const rate = nearWin ? 4.4 : 3.1;
    const rawWave = Math.sin(t * rate - crewLag);
    // Pulso assimétrico de cabo de guerra: puxa forte e segura a tensão!
    const heave = Math.pow(Math.max(0, rawWave), 1.55);
    const release = Math.max(0, -rawWave);

    const isPulling = state === 'pull' && actionSide === team;
    const isDragged = (state === 'pull' && actionSide && actionSide !== team) ||
                      (state === 'stumble' && actionSide === team);
    const isWinner = state === 'final' && (!actionSide || actionSide === team);
    const isLoser = state === 'final' && actionSide && actionSide !== team;

    // Ângulo rígido do tronco+cabeça (em radianos) e deslocamentos do quadril/joelhos em pixels (360x440)
    let torsoAngleRad = (-0.068 * heave) + (0.018 * release); // ~ -4° na puxada rítmica, 100% sólido
    let hipShiftPx = -5.5 * heave + 1.8 * release;
    let hipDropPx = 7.5 * heave;
    let kneeDrivePx = -3.5 * heave;
    let kneeBendPx = 5.0 * heave;
    let footSlidePx = 0;
    let jumpPx = 0;
    let pinStrength = 1.0;
    let handTargetDx = -0.010 * heave;
    let handTargetDy = 0;

    if (isPulling) {
      const burst = Math.sin(Math.min(1, opts.stateAge / 0.85) * Math.PI);
      torsoAngleRad = -0.155 * burst - 0.035; // ~ -11° inclinação rígida firme para trás
      hipShiftPx = -12 * burst;
      hipDropPx = 13 * burst;
      kneeDrivePx = -6 * burst;
      kneeBendPx = 8 * burst;
      footSlidePx = -6 * burst;
      handTargetDx = -0.022 * burst;
    } else if (isDragged) {
      const lurch = Math.sin(Math.min(1, opts.stateAge / 0.85) * Math.PI);
      torsoAngleRad = 0.135 * lurch; // ~ +8° puxado para frente sem entortar a cabeça
      hipShiftPx = 12 * lurch;
      hipDropPx = 9 * lurch;
      kneeDrivePx = 8 * lurch;
      kneeBendPx = 6 * lurch;
      footSlidePx = 11 * lurch;
      handTargetDx = 0.020 * lurch;
    } else if (isWinner) {
      pinStrength = 0;
      const jumpPhase = Math.abs(Math.sin(t * 5.6 + idx * 0.65));
      jumpPx = -32 * jumpPhase;
      torsoAngleRad = 0.035 * Math.sin(t * 5.6 + idx);
      hipShiftPx = 0;
      hipDropPx = jumpPhase < 0.18 ? 9 : 0;
    } else if (isLoser) {
      pinStrength = 0;
      jumpPx = 18;
      torsoAngleRad = 0.14;
      hipShiftPx = 6;
      hipDropPx = 14;
    }

    return {
      torsoAngleRad,
      hipShiftPx,
      hipDropPx,
      kneeDrivePx,
      kneeBendPx,
      footSlidePx,
      jumpPx,
      jumpY: jumpPx / SPRITE_H,
      pinStrength,
      handTargetDx,
      handTargetDy,
      heave,
      isPulling,
      isDragged,
      isWinner,
      isLoser
    };
  }

  /* Desenha um segmento de corda 3D trançada realista com fibras torcidas */
  function drawBraidedRopePath(ctx, points, thickness, tensionShakeY) {
    if (points.length < 2) return;

    const trace = (offsetY) => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y + offsetY);
      for (let i = 1; i < points.length - 1; i++) {
        const xc = (points[i].x + points[i + 1].x) / 2;
        const yc = (points[i].y + points[i + 1].y) / 2 + offsetY;
        ctx.quadraticCurveTo(points[i].x, points[i].y + offsetY, xc, yc);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last.x, last.y + offsetY);
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Contorno escuro inferior da corda
    trace(tensionShakeY + 1.2);
    ctx.strokeStyle = '#3b2208';
    ctx.lineWidth = thickness + 3.4;
    ctx.stroke();

    // Corpo base âmbar/sisal da corda
    trace(tensionShakeY);
    ctx.strokeStyle = '#b97a35';
    ctx.lineWidth = thickness;
    ctx.stroke();

    // Trança diagonal clara (gomos torcidos de corda naval)
    trace(tensionShakeY - 0.5);
    ctx.strokeStyle = '#eac07a';
    ctx.lineWidth = thickness * 0.72;
    ctx.setLineDash([thickness * 0.95, thickness * 0.75]);
    ctx.stroke();

    // Brilho especular superior das fibras
    trace(tensionShakeY - thickness * 0.24);
    ctx.strokeStyle = 'rgba(255, 248, 220, 0.65)';
    ctx.lineWidth = Math.max(1.5, thickness * 0.24);
    ctx.setLineDash([thickness * 0.95, thickness * 0.75]);
    ctx.lineDashOffset = thickness * 0.25;
    ctx.stroke();

    ctx.restore();
  }

  /* ============================================================
     Gerenciamento das instâncias de Canvas HD (Hero + Partida)
     ============================================================ */
  const instances = new Map();
  let customImgs = { blue: '', red: '' };
  let rafId = null;

  function readArenaState(arenaEl) {
    const ropeEl = arenaEl.querySelector('.rope');
    const pullRaw = ropeEl ? parseFloat(ropeEl.style.getPropertyValue('--pull') || '0') : 0;
    return {
      visual: arenaEl.dataset.visual || 'hd',
      pack: arenaEl.dataset.pack || 'classico',
      state: arenaEl.dataset.state || 'idle',
      side: arenaEl.dataset.side || '',
      nearWin: arenaEl.dataset.nearWin === 'true',
      pull: Number.isFinite(pullRaw) ? pullRaw : 0,
      customBlue: arenaEl.dataset.customBlue === 'sim',
      customRed: arenaEl.dataset.customRed === 'sim'
    };
  }

  function spawnDust(inst, x, y, dir, count, strong) {
    for (let i = 0; i < count; i++) {
      if (inst.particles.length > 48) inst.particles.shift();
      inst.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y - Math.random() * 6,
        vx: dir * (18 + Math.random() * (strong ? 46 : 22)),
        vy: -(12 + Math.random() * (strong ? 28 : 14)),
        r: (strong ? 5 : 3.2) + Math.random() * 4.5,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        grass: strong && Math.random() < 0.32
      });
    }
  }

  function renderHdArena(inst, nowMs, dtSec) {
    const { arenaEl, canvas, ctx } = inst;
    const data = readArenaState(arenaEl);
    if (data.visual !== 'hd') return;

    const rect = arenaEl.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const t = nowMs / 1000;
    if (data.state !== inst.lastState || data.side !== inst.lastSide) {
      inst.lastState = data.state;
      inst.lastSide = data.side;
      inst.stateStartMs = nowMs;
    }
    const stateAge = Math.max(0, (nowMs - inst.stateStartMs) / 1000);

    // Oscilação viva da disputa na espera ("cabo de guerra vivo"): lenço oscila ±0.24
    const liveMicroTug = data.state === 'idle'
      ? Math.sin(t * 2.3) * 0.24 + Math.sin(t * 5.1) * 0.07
      : 0;
    const targetPull = data.pull + liveMicroTug;
    inst.smoothPull += (targetPull - inst.smoothPull) * Math.min(1, dtSec * 8.5);

    ctx.save();
    ctx.scale(dpr, dpr);

    // Micro-impacto de câmera quando um time puxa
    if (data.state === 'pull' && stateAge < 0.45) {
      const kick = (1 - stateAge / 0.45) * 2.4;
      ctx.translate(Math.sin(t * 48) * kick, Math.cos(t * 40) * kick * 0.6);
    }

    // 1. Estádio Ilustrado HD (assets/arena/stadium.webp) + atmosfera viva
    const stadiumEntry = getImage('assets/arena/stadium.webp');
    if (stadiumEntry && stadiumEntry.ready) {
      const sw = stadiumEntry.img.naturalWidth || 1400;
      const sh = stadiumEntry.img.naturalHeight || 788;
      const scale = Math.max(w / sw, h / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      const dx = (w - dw) / 2;
      // Enquadra a arquibancada iluminada + gramado a 74% vertical
      const dy = (h - dh) * 0.76;
      ctx.drawImage(stadiumEntry.img, dx, dy, dw, dh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#162d69');
      grad.addColorStop(0.58, '#1a3878');
      grad.addColorStop(0.59, '#37a849');
      grad.addColorStop(1, '#1d682b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Flashes vivos na arquibancada (mais intensos em puxada/Match Point/final)
    const flashCount = (data.state === 'pull' || data.nearWin || data.state === 'final') ? 9 : 4;
    for (let f = 0; f < flashCount; f++) {
      const pulse = Math.sin(t * (5.5 + f * 0.7) + f * 4.1);
      if (pulse > 0.88) {
        const fx = ((f * 173 + 91) % 94 + 3) / 100 * w;
        const fy = ((f * 67 + 23) % 32 + 12) / 100 * h;
        const alpha = (pulse - 0.88) / 0.12 * 0.75;
        const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, 11);
        fg.addColorStop(0, `rgba(255, 250, 215, ${alpha})`);
        fg.addColorStop(1, 'rgba(255, 250, 215, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx, fy, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Bandeirinhas de meta no gramado
    const goalY = h * 0.84;
    [
      { gx: w * 0.35, color: '#3b8aff', dir: 1 },
      { gx: w * 0.65, color: '#ff574f', dir: -1 }
    ].forEach((g) => {
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(g.gx, goalY);
      ctx.lineTo(g.gx, goalY - h * 0.17);
      ctx.stroke();
      ctx.fillStyle = g.color;
      ctx.beginPath();
      ctx.moveTo(g.gx, goalY - h * 0.17);
      ctx.lineTo(g.gx + g.dir * 18, goalY - h * 0.12);
      ctx.lineTo(g.gx, goalY - h * 0.07);
      ctx.closePath();
      ctx.fill();
    });

    // 2. Geometria dos 6 personagens e pontos EXATOS de cada mão na corda
    const ropeShiftPx = (inst.smoothPull / 6) * (w * 0.145);
    const groundY = h * 0.965;
    const charH = Math.max(72, h * 0.91);
    const charW = charH * (SPRITE_W / SPRITE_H);
    const ropeThickness = Math.max(6.5, charH * 0.056);

    const pKey = packKey(data.pack);
    const blueEntry = getImage('assets/characters/' + pKey + '-blue.webp');
    const redEntry = getImage('assets/characters/' + pKey + '-red.webp');
    const blueRig = rigFor(pKey, 'blue');
    const redRig = rigFor(pKey, 'red');

    const blueStartX = w * 0.065 + ropeShiftPx;
    const redStartX = w * 0.935 + ropeShiftPx;
    const teamStep = Math.min(w * 0.076, charW * 0.56);

    const scales = [0.91, 0.96, 1.01];
    const tints = [
      [0.94, 0.95, 1.0],
      [0.98, 0.98, 0.99],
      [1.0, 1.0, 1.0]
    ];

    // Alinha verticalmente o time vermelho e o azul na MESMA linha mestra da corda,
    // compensando a diferença natural de altura das mãos (lv) entre pacotes diferentes!
    const masterRopeY = groundY - charH * 0.49;

    const players = [];
    ['blue', 'red'].forEach((team) => {
      const entry = team === 'blue' ? blueEntry : redEntry;
      const rig = team === 'blue' ? blueRig : redRig;
      for (let i = 0; i < 3; i++) {
        const sc = scales[i];
        const pw = charW * sc;
        const ph = charH * sc;
        const cx = team === 'blue'
          ? blueStartX + i * teamStep + pw * 0.42
          : redStartX - i * teamStep - pw * 0.42;
        const pose = computePlayerPose({
          t, idx: i, team, state: data.state, actionSide: data.side, nearWin: data.nearWin, stateAge
        });

        // Posiciona py para que os pés fiquem na grama, mas a mão pinada busque masterRopeY!
        const py = groundY - ph;
        const dir = team === 'blue' ? 1 : -1;

        // Onde a mão ficaria sem pin vertical vs masterRopeY -> ajuste suave de handTargetDy
        const naturalHandY = py + rig.lv * ph;
        const ropeWaveY = Math.sin(t * 9 + i * 1.5) * (data.state === 'pull' ? 1.8 : 0.7);
        const desiredHandY = masterRopeY + ropeWaveY;
        pose.handTargetDy = (desiredHandY - naturalHandY) / ph;

        const leadWorldX = cx + dir * ((rig.lu + pose.handTargetDx - 0.5) * pw);
        const leadWorldY = py + (rig.lv + pose.handTargetDy) * ph;
        const rearWorldX = cx + dir * ((rig.ru + pose.handTargetDx - 0.5) * pw);
        const rearWorldY = py + (rig.rv + pose.handTargetDy) * ph;

        // Partículas de poeira / grama nos pés durante puxada forte ou escorregão
        if ((pose.isPulling || pose.isDragged || pose.heave > 0.88) && Math.random() < (pose.isPulling || pose.isDragged ? 0.55 : 0.14)) {
          spawnDust(inst, cx - dir * pw * 0.12, groundY - 4, pose.isDragged ? dir : -dir, 1, pose.isPulling || pose.isDragged);
        }

        players.push({
          team, idx: i, entry, rig, pose, sc, pw, ph, cx, py, dir,
          tint: tints[i],
          leadWorldX, leadWorldY, rearWorldX, rearWorldY
        });
      }
    });

    // 3. Sombras de contato dos 6 personagens no gramado
    players.forEach((p) => {
      const jumpLift = Math.max(0, -p.pose.jumpY * p.ph);
      const sScale = Math.max(0.55, 1 - jumpLift / 65);
      const sg = ctx.createRadialGradient(p.cx, groundY - 3, 2, p.cx, groundY - 3, p.pw * 0.36 * sScale);
      sg.addColorStop(0, 'rgba(4, 20, 8, 0.62)');
      sg.addColorStop(1, 'rgba(4, 20, 8, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(p.cx, groundY - 3, p.pw * 0.36 * sScale, Math.max(4, p.ph * 0.048 * sScale), 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // 4. CAMADA A: Corda traseira contínua (passa exatamente pelos pontos das mãos e pelo lenço!)
    const blueOrdered = players.filter((p) => p.team === 'blue'); // 0 (esq) -> 2 (centro)
    const redOrdered = players.filter((p) => p.team === 'red').slice().reverse(); // 2 (centro) -> 0 (dir)
    const scarfX = w / 2 + ropeShiftPx;
    const isFinal = data.state === 'final';
    const scarfY = isFinal ? groundY - 8 : masterRopeY + (data.state === 'pull' ? Math.sin(t * 48) * 1.6 : 1.5);
    const tensionBuzz = (!isFinal && (data.state === 'pull' || data.nearWin))
      ? Math.sin(t * 55) * 1.1 : 0;

    const ropePoints = [];
    if (isFinal) {
      // No fim da partida os bonecos soltam a corda e ela cai frouxa na grama!
      ropePoints.push(
        { x: blueStartX - 16, y: groundY - 7 },
        { x: scarfX, y: groundY - 5 },
        { x: redStartX + 16, y: groundY - 7 }
      );
    } else {
      ropePoints.push({ x: blueOrdered[0].rearWorldX - charW * 0.22, y: blueOrdered[0].rearWorldY + 4 });
      blueOrdered.forEach((p) => {
        ropePoints.push({ x: p.rearWorldX, y: p.rearWorldY });
        ropePoints.push({ x: p.leadWorldX, y: p.leadWorldY });
      });
      ropePoints.push({ x: scarfX, y: scarfY });
      redOrdered.forEach((p) => {
        ropePoints.push({ x: p.leadWorldX, y: p.leadWorldY });
        ropePoints.push({ x: p.rearWorldX, y: p.rearWorldY });
      });
      const lastRed = redOrdered[redOrdered.length - 1];
      ropePoints.push({ x: lastRed.rearWorldX + charW * 0.22, y: lastRed.rearWorldY + 4 });
    }
    drawBraidedRopePath(ctx, ropePoints, ropeThickness, tensionBuzz);

    // 5. CAMADAs B, C e D por personagem (da ponta para a frente: i=0, 1, 2):
    //    B: Corpo deformado em 60fps
    //    C: Segmento frontal da corda passando DENTRO da palma da frente até entrar na mão frontal
    //    D: Oclusão da mão/antebraço frontal + dedos curvados da mão da frente POR CIMA da corda!
    const customBlueEntry = data.pack === 'personalizados' && data.customBlue && customImgs.blue
      ? getImage(customImgs.blue) : null;
    const customRedEntry = data.pack === 'personalizados' && data.customRed && customImgs.red
      ? getImage(customImgs.red) : null;

    players.forEach((p) => {
      if (!p.entry || !p.entry.ready) return;

      const deformedSource = renderDeformedCharacter(p.entry, p.rig, p.pose, p.tint);

      // Helper para desenhar a imagem deformada no espaço do mundo (espelhada se vermelho)
      const stampCharacter = () => {
        ctx.save();
        ctx.translate(p.cx, p.py);
        ctx.scale(p.dir, 1);
        ctx.drawImage(deformedSource, -p.pw / 2, 0, p.pw, p.ph);
        ctx.restore();
      };

      // CAMADA B: Personagem completo deformado
      stampCharacter();

      // Cabeça personalizada ("Minhas imagens"), acompanhando o balanço da cabeça!
      const cEntry = p.team === 'blue' ? customBlueEntry : customRedEntry;
      if (cEntry && cEntry.ready) {
        const [hxNorm, hyNorm] = deformVertex(p.rig.headU, p.rig.headV, p.rig, p.pose);
        const hWorldX = p.cx + p.dir * ((hxNorm - 0.5) * p.pw);
        const hWorldY = p.py + hyNorm * p.ph;
        const hRadius = p.rig.headR * p.pw;
        ctx.save();
        ctx.beginPath();
        ctx.arc(hWorldX, hWorldY, hRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = p.team === 'blue' ? '#2f7bff' : '#f04438';
        ctx.stroke();
        ctx.clip();
        ctx.drawImage(cEntry.img, hWorldX - hRadius, hWorldY - hRadius, hRadius * 2, hRadius * 2);
        ctx.restore();
      }

      if (!isFinal) {
        // CAMADA C: Segmento curto da corda passando PELA FRENTE da palma esticada e entrando SOB a mão frontal!
        const outX = p.leadWorldX + p.dir * (p.pw * 0.16);
        const outY = p.leadWorldY + (scarfY - p.leadWorldY) * 0.12;
        drawBraidedRopePath(ctx, [
          { x: p.rearWorldX, y: p.rearWorldY },
          { x: p.leadWorldX, y: p.leadWorldY },
          { x: outX, y: outY }
        ], ropeThickness, tensionBuzz);

        // Sombra de oclusão de contato onde as duas mãos apertam a corda
        [
          { x: p.leadWorldX, y: p.leadWorldY, r: ropeThickness * 1.05 },
          { x: p.rearWorldX + p.dir * (ropeThickness * 0.5), y: p.rearWorldY, r: ropeThickness * 1.2 }
        ].forEach((gripSpot) => {
          const ao = ctx.createRadialGradient(gripSpot.x, gripSpot.y, 1, gripSpot.x, gripSpot.y, gripSpot.r);
          ao.addColorStop(0, 'rgba(12, 8, 4, 0.45)');
          ao.addColorStop(1, 'rgba(12, 8, 4, 0)');
          ctx.fillStyle = ao;
          ctx.beginPath();
          ctx.arc(gripSpot.x, gripSpot.y, gripSpot.r, 0, Math.PI * 2);
          ctx.fill();
        });

        // CAMADA D: Re-estampa APENAS a mão/antebraço frontal + a pontinha inferior dos dedos da mão da frente
        // por cima da corda -> a corda fica literalmente PRESA DENTRO DAS DUAS MÃOS!
        ctx.save();
        ctx.beginPath();
        // 1) Mão e antebraço frontal cobrindo a corda
        const rearR = p.rig.rad * p.pw * 0.96;
        ctx.ellipse(
          p.rearWorldX - p.dir * (rearR * 0.18),
          p.rearWorldY + rearR * 0.04,
          rearR * 1.15,
          rearR * 0.92,
          0, 0, Math.PI * 2
        );
        // 2) Dedos curvados inferiores da mão da frente abraçando a corda por baixo/frente
        const fingerR = ropeThickness * 0.95;
        ctx.ellipse(
          p.leadWorldX + p.dir * (fingerR * 0.12),
          p.leadWorldY + ropeThickness * 0.52,
          fingerR * 1.15,
          fingerR * 0.72,
          0, 0, Math.PI * 2
        );
        ctx.clip();
        stampCharacter();
        ctx.restore();
      }

      // Gotas de suor voando na tensão máxima (Match Point / puxada)
      if (!isFinal && (data.nearWin || p.pose.isPulling) && p.idx === 2) {
        const dropPhase = (t * 2.4 + (p.team === 'red' ? 0.5 : 0)) % 1;
        const sx = p.cx - p.dir * (p.pw * 0.12 + dropPhase * 12);
        const sy = p.py + p.ph * 0.18 + dropPhase * dropPhase * 18;
        ctx.fillStyle = `rgba(145, 224, 255, ${(1 - dropPhase) * 0.9})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 6. Partículas físicas de poeira e folhinhas de grama
    for (let i = inst.particles.length - 1; i >= 0; i--) {
      const pt = inst.particles[i];
      pt.life += dtSec;
      if (pt.life >= pt.maxLife) {
        inst.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dtSec;
      pt.y += pt.vy * dtSec;
      pt.vy += 55 * dtSec;
      const alpha = (1 - pt.life / pt.maxLife) * 0.72;
      if (pt.grass) {
        ctx.fillStyle = `rgba(92, 214, 92, ${alpha})`;
        ctx.fillRect(pt.x, pt.y, 4, 2.2);
      } else {
        ctx.fillStyle = `rgba(238, 226, 198, ${alpha})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * (0.7 + pt.life / pt.maxLife * 0.9), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 7. Lenço dourado central amarrado na corda, reagindo à tensão viva
    const sway = Math.sin(t * 4.2) * (data.state === 'pull' ? 9 : 4.5) + (inst.smoothPull - targetPull) * -18;
    const scarfH = Math.max(26, charH * 0.34);
    const scarfW = Math.max(15, scarfH * 0.48);

    ctx.save();
    // Nó do lenço abraçando a corda
    ctx.fillStyle = '#ffd447';
    ctx.strokeStyle = '#5c3b00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(scarfX - scarfW * 0.42, scarfY - ropeThickness * 0.72, scarfW * 0.84, ropeThickness * 1.44, 4);
    ctx.fill();
    ctx.stroke();

    // Flâmula esvoaçando
    const fg = ctx.createLinearGradient(scarfX, scarfY, scarfX + sway, scarfY + scarfH);
    fg.addColorStop(0, '#ffe885');
    fg.addColorStop(0.6, '#f5b301');
    fg.addColorStop(1, '#cf8500');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(scarfX - scarfW * 0.44, scarfY + ropeThickness * 0.45);
    ctx.lineTo(scarfX + scarfW * 0.44, scarfY + ropeThickness * 0.45);
    ctx.quadraticCurveTo(scarfX + scarfW * 0.38 + sway * 0.5, scarfY + scarfH * 0.55, scarfX + scarfW * 0.34 + sway, scarfY + scarfH);
    ctx.lineTo(scarfX + sway * 0.85, scarfY + scarfH * 0.78);
    ctx.lineTo(scarfX - scarfW * 0.34 + sway, scarfY + scarfH);
    ctx.quadraticCurveTo(scarfX - scarfW * 0.38 + sway * 0.5, scarfY + scarfH * 0.55, scarfX - scarfW * 0.44, scarfY + ropeThickness * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  let lastFrameMs = 0;
  function loop(nowMs) {
    rafId = null;
    const dtSec = lastFrameMs ? Math.min(0.05, (nowMs - lastFrameMs) / 1000) : 0.016;
    lastFrameMs = nowMs;

    let anyHdActive = false;
    const docHidden = typeof document !== 'undefined' && document.hidden;
    instances.forEach((inst) => {
      if ((inst.arenaEl.dataset.visual || 'hd') === 'hd') {
        anyHdActive = true;
        const gamePaused = document.getElementById('gameScreen')?.classList.contains('is-paused');
        if (!docHidden && !(gamePaused && inst.arenaEl.id === 'arena')) {
          renderHdArena(inst, nowMs, dtSec);
        }
      }
    });

    if (anyHdActive) {
      rafId = requestAnimationFrame(loop);
    } else {
      lastFrameMs = 0;
    }
  }

  function ensureHdStage(arenaEl) {
    if (!arenaEl) return;
    if (!instances.has(arenaEl)) {
      // Remove eventual DOM estático antigo se existir
      const oldDom = arenaEl.querySelector('.arena-hd-stage');
      if (oldDom && oldDom.tagName !== 'CANVAS') oldDom.remove();

      let canvas = arenaEl.querySelector('canvas.arena-hd-stage');
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.className = 'arena-hd-stage';
        canvas.setAttribute('aria-hidden', 'true');
        arenaEl.appendChild(canvas);
      }
      instances.set(arenaEl, {
        arenaEl,
        canvas,
        ctx: canvas.getContext('2d'),
        smoothPull: 0,
        lastState: 'idle',
        lastSide: '',
        stateStartMs: 0,
        particles: []
      });
    }
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  function syncArenaHd(arenaEl, customImages) {
    if (!arenaEl) return;
    ensureHdStage(arenaEl);
    const pack = packKey(arenaEl.dataset.pack || 'classico');
    // Garante pré-carregamento imediato do par do pacote selecionado
    getImage('assets/characters/' + pack + '-blue.webp');
    getImage('assets/characters/' + pack + '-red.webp');
    if (customImages) {
      customImgs = {
        blue: customImages.blue || '',
        red: customImages.red || ''
      };
      if (customImgs.blue) getImage(customImgs.blue);
      if (customImgs.red) getImage(customImgs.red);
    }
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  globalThis.CaboArenaHD = { ensureHdStage, syncArenaHd };
})();
