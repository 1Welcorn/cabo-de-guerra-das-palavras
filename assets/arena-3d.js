'use strict';

/* ============================================================
   Arena 3D Real (Protótipo Comparativo — estilo Toy / Fall Guys)
   Renderizador 3D leve em Canvas 2D com projeção em perspectiva,
   sombras suaves, holofotes volumétricos, corda catenária 3D,
   câmera dinâmica (zoom/shake em puxadas e Match Point) e
   bonecos cápsula 3D com shading esférico para todos os pacotes
   (Clássico, Piratas × Ninjas, Robôs × Dinos, Astronautas × Aliens,
   Gatos × Cães e cabeças personalizadas do professor).
   Zero dependências externas — 100% offline.
   ============================================================ */

(function () {
  const instances = new Map();
  const customImageCache = { blue: null, red: null, blueSrc: '', redSrc: '' };

  function syncCustomImageBitmaps(blueSrc, redSrc) {
    if (blueSrc !== customImageCache.blueSrc) {
      customImageCache.blueSrc = blueSrc || '';
      customImageCache.blue = null;
      if (blueSrc) {
        const img = new Image();
        img.onload = () => { customImageCache.blue = img; };
        img.src = blueSrc;
      }
    }
    if (redSrc !== customImageCache.redSrc) {
      customImageCache.redSrc = redSrc || '';
      customImageCache.red = null;
      if (redSrc) {
        const img = new Image();
        img.onload = () => { customImageCache.red = img; };
        img.src = redSrc;
      }
    }
  }

  function readArenaDataset(arenaEl) {
    const ropeEl = arenaEl.querySelector('.rope');
    const pullRaw = ropeEl ? parseFloat(ropeEl.style.getPropertyValue('--pull') || '0') : 0;
    return {
      pack: arenaEl.dataset.pack || 'classico',
      state: arenaEl.dataset.state || 'idle',
      side: arenaEl.dataset.side || '',
      nearWin: arenaEl.dataset.nearWin === 'true',
      pull: Number.isFinite(pullRaw) ? pullRaw : 0,
      customBlue: arenaEl.dataset.customBlue === 'sim',
      customRed: arenaEl.dataset.customRed === 'sim'
    };
  }

  function drawCapsule3D(ctx, x1, y1, x2, y2, radius, mainColor, lightColor, darkColor) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    ctx.save();
    ctx.lineCap = 'round';
    // Contorno suave escuro 3D
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = radius * 2 + 3.2;
    ctx.strokeStyle = 'rgba(10, 18, 42, 0.85)';
    ctx.stroke();

    // Gradiente cilíndrico perpendicular ao eixo
    const grad = ctx.createLinearGradient(
      (x1 + x2) / 2 - nx * radius,
      (y1 + y2) / 2 - ny * radius,
      (x1 + x2) / 2 + nx * radius,
      (y1 + y2) / 2 + ny * radius
    );
    grad.addColorStop(0, lightColor);
    grad.addColorStop(0.45, mainColor);
    grad.addColorStop(1, darkColor);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = radius * 2;
    ctx.strokeStyle = grad;
    ctx.stroke();
    ctx.restore();
  }

  function drawSphere3D(ctx, cx, cy, r, mainColor, lightColor, darkColor) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 18, 42, 0.88)';
    ctx.fill();

    const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.38, r * 0.12, cx, cy, r);
    grad.addColorStop(0, lightColor);
    grad.addColorStop(0.55, mainColor);
    grad.addColorStop(1, darkColor);

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  const SKINS = [
    { main: '#f4be91', light: '#ffe0c4', dark: '#c78758' },
    { main: '#c88448', light: '#e8ab74', dark: '#8f5524' },
    { main: '#8c5429', light: '#b87a4b', dark: '#593112' }
  ];

  function paletteFor(pack, team, idx) {
    const isBlue = team === 'blue';
    const jersey = isBlue
      ? { main: '#2572f7', light: '#74adff', dark: '#103c96' }
      : { main: '#eb3b31', light: '#ff857d', dark: '#8f1714' };
    let body = SKINS[idx % SKINS.length];
    if (pack === 'robos') {
      body = isBlue
        ? { main: '#b9cadb', light: '#eef5fc', dark: '#6d8299' }
        : { main: '#5bc443', light: '#9df084', dark: '#2f7a20' };
    } else if (pack === 'astronautas') {
      body = isBlue
        ? { main: '#e7eef7', light: '#ffffff', dark: '#96a9c2' }
        : { main: '#7be095', light: '#c3ffd1', dark: '#399654' };
    } else if (pack === 'animais') {
      body = isBlue
        ? [
            { main: '#f09d38', light: '#ffd08a', dark: '#b56812' },
            { main: '#96a2b0', light: '#cfd8e3', dark: '#5c6673' },
            { main: '#576075', light: '#8b96ad', dark: '#2f3545' }
          ][idx % 3]
        : [
            { main: '#b37849', light: '#e0aa7e', dark: '#784923' },
            { main: '#dfc099', light: '#fff0db', dark: '#a3825b' },
            { main: '#646d7d', light: '#99a3b5', dark: '#39404d' }
          ][idx % 3];
    }
    return { jersey, body };
  }

  function draw3DBeanPlayer(ctx, opts) {
    const {
      x, y, scale, team, idx, pack, time, state, actionSide, nearWin, customBitmap
    } = opts;
    const dir = team === 'blue' ? 1 : -1; // ambos olham para o centro!
    const phase = idx * 1.35 + (team === 'red' ? 0.7 : 0);
    const isPulling = state === 'pull' && actionSide === team;
    const isSlipping = (state === 'pull' && actionSide && actionSide !== team) ||
      (state === 'stumble' && actionSide === team);
    const isWinner = state === 'final' && (!actionSide || actionSide === team);
    const isLoser = state === 'final' && actionSide && actionSide !== team;

    let lean = -0.26; // inclinado para trás puxando
    let bounceY = Math.sin(time * 3.1 + phase) * 2.4;
    if (isPulling) {
      lean = -0.44 - Math.sin(time * 14 + idx) * 0.08;
      bounceY = -Math.abs(Math.sin(time * 12 + idx)) * 4;
    } else if (isSlipping) {
      lean = 0.22 + Math.sin(time * 16 + idx) * 0.07;
      bounceY = 3;
    } else if (isWinner) {
      lean = 0.04 * Math.sin(time * 7 + phase);
      bounceY = -Math.abs(Math.sin(time * 6.5 + phase)) * 20;
    } else if (isLoser) {
      lean = 0.36;
      bounceY = 14;
    }

    const pal = paletteFor(pack, team, idx);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Sombra projetada 3D suave no gramado
    const shadowScale = Math.max(0.6, 1 - Math.max(0, -bounceY) / 55);
    const shadowGrad = ctx.createRadialGradient(0, 2, 3, 0, 2, 34 * shadowScale);
    shadowGrad.addColorStop(0, 'rgba(4, 18, 8, 0.58)');
    shadowGrad.addColorStop(1, 'rgba(4, 18, 8, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2, 34 * shadowScale, 10 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Poeira 3D volumétrica na puxada / escorregão
    if (isPulling || isSlipping) {
      for (let p = 0; p < 3; p++) {
        const px = -dir * (10 + p * 11) + Math.sin(time * 10 + p) * 4;
        const py = -3 - ((time * 28 + p * 9) % 14);
        const pr = 5 + p * 2.5;
        ctx.fillStyle = 'rgba(242, 232, 206, 0.52)';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.translate(0, bounceY);
    ctx.scale(dir, 1); // no espaço local, +X aponta SEMPRE para o centro (para a corda)

    const hipX = lean * 18;
    const hipY = -28;
    const shoulderX = hipX + Math.sin(lean) * 38;
    const shoulderY = hipY - Math.cos(lean) * 38;
    const headX = shoulderX + Math.sin(lean * 0.7) * 24;
    const headY = shoulderY - 23;

    // Rabo / capa / mochila traseira 3D antes do tronco
    if (pack === 'robos' && team === 'red') {
      // Cauda 3D de dinossauro
      drawCapsule3D(ctx, hipX - 8, hipY + 4, hipX - 34, hipY - 8 + Math.sin(time * 6 + phase) * 4, 8, pal.body.main, pal.body.light, pal.body.dark);
    } else if (pack === 'animais') {
      const wag = Math.sin(time * 9 + phase) * 7;
      drawCapsule3D(ctx, hipX - 8, hipY + 2, hipX - 28, hipY - 18 + wag, 5.5, pal.body.main, pal.body.light, pal.body.dark);
    } else if (pack === 'astronautas' && team === 'blue') {
      drawCapsule3D(ctx, shoulderX - 16, shoulderY + 4, hipX - 14, hipY - 4, 9, '#dce5f2', '#ffffff', '#8a9cb5');
    } else if (pack === 'robos' && team === 'blue') {
      drawCapsule3D(ctx, shoulderX - 15, shoulderY + 4, hipX - 13, hipY - 4, 8.5, '#7e95b0', '#c2d6eb', '#43556b');
    }

    // Pernas 3D plantadas no chão
    drawCapsule3D(ctx, hipX - 7, hipY + 4, -17, -5, 8.2, '#1f3263', '#4662ab', '#0f1a38');
    drawSphere3D(ctx, -18, -3, 7.5, '#f5f8ff', '#ffffff', '#9eb0d1');
    drawCapsule3D(ctx, hipX + 7, hipY + 4, 18, -5, 8.5, '#253b75', '#5272c2', '#111d3d');
    drawSphere3D(ctx, 20, -3, 7.8, '#f5f8ff', '#ffffff', '#9eb0d1');

    // Tronco cápsula gordinho estilo Fall Guys / Toy 3D
    drawCapsule3D(ctx, hipX, hipY, shoulderX, shoulderY, 18.5, pal.jersey.main, pal.jersey.light, pal.jersey.dark);

    // Detalhe frontal do uniforme / peito 3D
    if (pack === 'robos' && team === 'blue') {
      drawSphere3D(ctx, (hipX + shoulderX) / 2 + 6, (hipY + shoulderY) / 2, 6.5, '#30c5ff', '#b8f0ff', '#096ca3');
    } else if (pack === 'piratas' && team === 'blue') {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(shoulderX - 8, shoulderY + 4);
      ctx.lineTo(hipX + 12, hipY - 2);
      ctx.stroke();
    } else {
      // Faixa esportiva luminosa
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo((hipX + shoulderX) / 2 - 11, (hipY + shoulderY) / 2);
      ctx.lineTo((hipX + shoulderX) / 2 + 12, (hipY + shoulderY) / 2 + 1);
      ctx.stroke();
    }

    // Cabeça 3D
    if (customBitmap) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(headX, headY, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = pal.jersey.light;
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(customBitmap, headX - 22, headY - 22, 44, 44);
      ctx.restore();
    } else {
      drawSphere3D(ctx, headX, headY, 18.5, pal.body.main, pal.body.light, pal.body.dark);

      // Acessórios 3D de cabeça por pacote
      if (pack === 'piratas' && team === 'blue') {
        // Tricórnio pirata 3D
        ctx.fillStyle = '#1d2742';
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(headX - 23, headY - 6);
        ctx.quadraticCurveTo(headX, headY - 30, headX + 23, headY - 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (pack === 'piratas' && team === 'red') {
        // Capuz e faixa ninja 3D com pontas esvoaçantes
        drawCapsule3D(ctx, headX - 16, headY - 9, headX - 31, headY - 4 + Math.sin(time * 10 + phase) * 4, 3.6, '#ffd23f', '#fff099', '#c49000');
        ctx.fillStyle = '#1e2438';
        ctx.beginPath();
        ctx.arc(headX, headY - 5, 18.8, Math.PI, 0);
        ctx.fill();
      } else if (pack === 'robos' && team === 'blue') {
        // Antena + visor LED
        ctx.strokeStyle = '#8fa4bd';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(headX, headY - 18);
        ctx.lineTo(headX - 3, headY - 29);
        ctx.stroke();
        drawSphere3D(ctx, headX - 3, headY - 31, 4.2, '#38c8ff', '#ffffff', '#0973a8');
      } else if (pack === 'robos' && team === 'red') {
        // Cristas 3D de dino + focinho
        drawSphere3D(ctx, headX - 10, headY - 18, 5, '#ff6392', '#ffb3c9', '#b02551');
        drawSphere3D(ctx, headX, headY - 20, 5.5, '#ff6392', '#ffb3c9', '#b02551');
        drawSphere3D(ctx, headX + 15, headY + 3, 9.5, pal.body.main, pal.body.light, pal.body.dark);
      } else if (pack === 'astronautas' && team === 'blue') {
        // Capacete bolha translúcido 3D com reflexo
        const visorGrad = ctx.createRadialGradient(headX + 4, headY - 4, 2, headX + 4, headY, 17);
        visorGrad.addColorStop(0, '#7be0ff');
        visorGrad.addColorStop(0.6, '#1f6fb8');
        visorGrad.addColorStop(1, '#0c2854');
        ctx.fillStyle = visorGrad;
        ctx.beginPath();
        ctx.arc(headX + 4, headY, 14.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.ellipse(headX + 8, headY - 6, 5, 2.6, -0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (pack === 'astronautas' && team === 'red') {
        // Antenas alienígenas brilhantes
        ctx.strokeStyle = '#49a85d';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(headX - 5, headY - 16);
        ctx.lineTo(headX - 10, headY - 28);
        ctx.moveTo(headX + 5, headY - 16);
        ctx.lineTo(headX + 10, headY - 28);
        ctx.stroke();
        drawSphere3D(ctx, headX - 10, headY - 29, 4, '#ffd23f', '#fff6b3', '#c78c00');
        drawSphere3D(ctx, headX + 10, headY - 29, 4, '#ffd23f', '#fff6b3', '#c78c00');
      } else if (pack === 'animais' && team === 'blue') {
        // Orelhas pontudas 3D de gato
        ctx.fillStyle = pal.body.main;
        ctx.strokeStyle = '#14213d';
        ctx.lineWidth = 2;
        [[-10, -14], [6, -15]].forEach(([ox, oy]) => {
          ctx.beginPath();
          ctx.moveTo(headX + ox - 6, headY + oy + 6);
          ctx.lineTo(headX + ox, headY + oy - 9);
          ctx.lineTo(headX + ox + 6, headY + oy + 6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
      } else if (pack === 'animais' && team === 'red') {
        // Orelhas caídas 3D de cachorro + focinho
        drawCapsule3D(ctx, headX - 10, headY - 8, headX - 14, headY + 7, 5, '#3b4254', '#69738c', '#1c202b');
        drawSphere3D(ctx, headX + 15, headY + 4, 8, '#fff5e8', '#ffffff', '#cbbba6');
        drawSphere3D(ctx, headX + 21, headY + 2, 3.5, '#17233b', '#4d5d80', '#090e1a');
      } else {
        // Boné esportivo 3D no clássico
        ctx.fillStyle = pal.jersey.main;
        ctx.beginPath();
        ctx.arc(headX, headY - 4, 18.6, Math.PI * 1.02, -0.05);
        ctx.fill();
        drawCapsule3D(ctx, headX + 6, headY - 7, headX + 22, headY - 6, 3.2, pal.jersey.light, '#ffffff', pal.jersey.dark);
      }

      // Rosto expressivo 3D (exceto atrás do visor espelhado do astronauta)
      if (!(pack === 'astronautas' && team === 'blue')) {
        const blink = Math.sin(time * 1.9 + phase * 2.3) > 0.97;
        const eyeX = headX + 8;
        const eyeY = headY - 1;
        if (pack === 'robos' && team === 'blue') {
          ctx.fillStyle = '#0d1a33';
          ctx.beginPath();
          ctx.roundRect(headX + 2, headY - 7, 15, 10, 4);
          ctx.fill();
          ctx.fillStyle = isPulling ? '#ffd23f' : '#39d5ff';
          ctx.beginPath();
          ctx.arc(eyeX + 2, eyeY - 2, 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (blink) {
          ctx.strokeStyle = '#14213d';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(eyeX - 4, eyeY);
          ctx.lineTo(eyeX + 4, eyeY);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(eyeX, eyeY, 4.6, 5.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#14213d';
          ctx.beginPath();
          ctx.arc(eyeX + 1.4, eyeY, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(eyeX + 2.2, eyeY - 1.3, 1, 0, Math.PI * 2);
          ctx.fill();
        }

        // Boca de esforço / alegria
        ctx.strokeStyle = '#14213d';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        if (isWinner) {
          ctx.arc(headX + 8, headY + 6, 5.2, 0, Math.PI);
        } else if (isPulling || nearWin) {
          ctx.fillStyle = '#ffffff';
          ctx.roundRect(headX + 3, headY + 6, 11, 5.5, 2);
          ctx.fill();
        } else {
          ctx.arc(headX + 7, headY + 5, 4, 0.15, Math.PI * 0.85);
        }
        ctx.stroke();
      }
    }

    // Braços 3D segurando a corda (ou erguidos na vitória!)
    const handTargetX = isWinner ? shoulderX + 8 : 34;
    const handTargetY = isWinner ? shoulderY - 36 : -47 - bounceY * 0.85;
    drawCapsule3D(ctx, shoulderX + 4, shoulderY + 4, handTargetX, handTargetY, 6.8, pal.body.main, pal.body.light, pal.body.dark);
    drawSphere3D(ctx, handTargetX + 2, handTargetY, 7.2, pal.body.light, '#ffffff', pal.body.dark);

    // Gotas de suor 3D no Match Point
    if (nearWin && state !== 'final') {
      const dropY = ((time * 24 + idx * 7) % 14);
      drawSphere3D(ctx, headX - 12, headY - 8 + dropY, 3, '#7ad7ff', '#ffffff', '#2687c7');
    }

    ctx.restore();
  }

  function renderFrame(inst, nowMs) {
    const { arenaEl, canvas, ctx } = inst;
    const rect = arenaEl.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const data = readArenaDataset(arenaEl);
    const t = nowMs / 1000;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Câmera 3D dinâmica: zoom leve no Match Point e micro-shake na puxada
    const targetZoom = data.nearWin ? 1.045 : 1.0;
    inst.zoom += (targetZoom - inst.zoom) * 0.08;
    const targetPull = data.pull;
    inst.smoothPull += (targetPull - inst.smoothPull) * 0.14;
    const shakeX = data.state === 'pull' ? Math.sin(t * 42) * 2.2 : 0;
    const shakeY = data.state === 'pull' ? Math.cos(t * 36) * 1.4 : 0;

    ctx.translate(w / 2 + shakeX, h / 2 + shakeY);
    ctx.scale(inst.zoom, inst.zoom);
    ctx.translate(-w / 2, -h / 2);

    // 1. Céu noturno profundo 3D + holofotes volumétricos
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    skyGrad.addColorStop(0, '#0a1536');
    skyGrad.addColorStop(0.55, '#152b66');
    skyGrad.addColorStop(1, '#1e3c87');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Feixes de luz volumétricos dos refletores do estádio
    [
      { x: w * 0.14, c: 'rgba(92, 160, 255, 0.16)', tx: w * 0.36 },
      { x: w * 0.86, c: 'rgba(255, 110, 100, 0.16)', tx: w * 0.64 },
      { x: w * 0.5, c: 'rgba(255, 230, 150, 0.10)', tx: w * 0.5 }
    ].forEach((beam) => {
      const bGrad = ctx.createLinearGradient(beam.x, 0, beam.tx, h * 0.85);
      bGrad.addColorStop(0, beam.c);
      bGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(beam.x - 24, 0);
      ctx.lineTo(beam.x + 24, 0);
      ctx.lineTo(beam.tx + w * 0.18, h * 0.9);
      ctx.lineTo(beam.tx - w * 0.18, h * 0.9);
      ctx.closePath();
      ctx.fill();
    });

    // 2. Arquibancada 3D com torcida animada em profundidade
    const horizonY = h * 0.56;
    ctx.fillStyle = '#0d1b42';
    ctx.fillRect(0, h * 0.2, w, horizonY - h * 0.2);

    const rows = 3;
    const cols = Math.max(16, Math.floor(w / 32));
    for (let r = 0; r < rows; r++) {
      const ry = h * (0.27 + r * 0.085);
      for (let c = 0; c <= cols; c++) {
        const cx = (c / cols) * w + (r % 2) * 14;
        const cheer = (data.state === 'pull' || data.nearWin || data.state === 'final')
          ? Math.abs(Math.sin(t * 7 + c * 0.8 + r)) * 4.5
          : Math.sin(t * 2 + c + r) * 1.2;
        const fanColor = cx < w * 0.42 ? '#3d7eff' : (cx > w * 0.58 ? '#f05248' : '#ffd23f');
        ctx.fillStyle = fanColor;
        ctx.globalAlpha = 0.32 + r * 0.14;
        ctx.beginPath();
        ctx.arc(cx, ry - cheer, 5 + r * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Mureta luminosa da arena (LED boards)
    const wallH = Math.max(10, h * 0.075);
    ctx.fillStyle = '#175ce0';
    ctx.fillRect(0, horizonY - wallH, w * 0.34, wallH);
    ctx.fillStyle = '#182963';
    ctx.fillRect(w * 0.34, horizonY - wallH, w * 0.32, wallH);
    ctx.fillStyle = '#d92b2b';
    ctx.fillRect(w * 0.66, horizonY - wallH, w * 0.34, wallH);

    // 3. Gramado 3D com faixas em perspectiva real
    const grassGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    grassGrad.addColorStop(0, '#2b9348');
    grassGrad.addColorStop(0.45, '#38b000');
    grassGrad.addColorStop(1, '#1b6ca800');
    ctx.fillStyle = '#257d3b';
    ctx.fillRect(0, horizonY, w, h - horizonY);
    const turfGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    turfGrad.addColorStop(0, '#2b8a3e');
    turfGrad.addColorStop(0.5, '#37b24d');
    turfGrad.addColorStop(1, '#1b5e28');
    ctx.fillStyle = turfGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Faixas de corte do gramado com ponto de fuga central
    ctx.fillStyle = 'rgba(255, 255, 255, 0.075)';
    for (let s = -4; s <= 4; s += 2) {
      const topX1 = w / 2 + s * (w * 0.085);
      const topX2 = w / 2 + (s + 1) * (w * 0.085);
      const botX1 = w / 2 + s * (w * 0.135);
      const botX2 = w / 2 + (s + 1) * (w * 0.135);
      ctx.beginPath();
      ctx.moveTo(topX1, horizonY);
      ctx.lineTo(topX2, horizonY);
      ctx.lineTo(botX2, h);
      ctx.lineTo(botX1, h);
      ctx.closePath();
      ctx.fill();
    }

    // Linha central em perspectiva + bandeirinhas 3D de meta
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(w / 2, horizonY + 3);
    ctx.lineTo(w / 2, h - 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const blueGoalX = w * 0.36;
    const redGoalX = w * 0.64;
    [
      { gx: blueGoalX, color: '#3d8bff', dir: 1 },
      { gx: redGoalX, color: '#ff5a52', dir: -1 }
    ].forEach((g) => {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(g.gx, horizonY + 18);
      ctx.lineTo(g.gx, horizonY - 12);
      ctx.stroke();
      ctx.fillStyle = g.color;
      ctx.beginPath();
      ctx.moveTo(g.gx, horizonY - 12);
      ctx.lineTo(g.gx + g.dir * 22, horizonY - 5);
      ctx.lineTo(g.gx, horizonY + 2);
      ctx.closePath();
      ctx.fill();
    });

    // 4. Posição física da corda e dos 6 bonecos 3D
    const ropeOffsetPx = (inst.smoothPull / 6) * (w * 0.14);
    const scarfX = w / 2 + ropeOffsetPx;
    const groundY = h * 0.88;
    const pScale = Math.max(0.45, Math.min(1.12, (h / 210) * 0.92));
    const ropeY = groundY - 47 * pScale;

    const blueBaseX = w * 0.12 + ropeOffsetPx;
    const redBaseX = w * 0.88 + ropeOffsetPx;
    const spacing = Math.min(w * 0.075, 76 * pScale);

    // Sombra da corda no gramado
    ctx.strokeStyle = 'rgba(4, 20, 8, 0.32)';
    ctx.lineWidth = Math.max(4, 7 * pScale);
    ctx.beginPath();
    ctx.moveTo(blueBaseX - 18 * pScale, groundY + 1);
    ctx.lineTo(redBaseX + 18 * pScale, groundY + 1);
    ctx.stroke();

    // Corda 3D trançada com leve barriga catenária / vibração de tensão
    const sag = data.state === 'final' ? 12 * pScale : (data.state === 'pull' ? Math.sin(t * 50) * 2.2 : 2.2);
    const ropeLeftX = blueBaseX - 10 * pScale;
    const ropeRightX = redBaseX + 10 * pScale;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#5c3812';
    ctx.lineWidth = Math.max(6, 10.5 * pScale);
    ctx.beginPath();
    ctx.moveTo(ropeLeftX, ropeY);
    ctx.quadraticCurveTo(scarfX, ropeY + sag, ropeRightX, ropeY);
    ctx.stroke();

    ctx.strokeStyle = '#dfa75b';
    ctx.lineWidth = Math.max(4, 7.2 * pScale);
    ctx.beginPath();
    ctx.moveTo(ropeLeftX, ropeY - 1);
    ctx.quadraticCurveTo(scarfX, ropeY + sag - 1, ropeRightX, ropeY - 1);
    ctx.stroke();

    ctx.strokeStyle = '#ffe2a8';
    ctx.lineWidth = Math.max(2, 3 * pScale);
    ctx.setLineDash([7 * pScale, 8 * pScale]);
    ctx.beginPath();
    ctx.moveTo(ropeLeftX, ropeY - 1.5);
    ctx.quadraticCurveTo(scarfX, ropeY + sag - 1.5, ropeRightX, ropeY - 1.5);
    ctx.stroke();
    ctx.restore();

    // Bonecos 3D (3 azuis + 3 vermelhos)
    const blueImgEl = arenaEl.querySelector('.tug-team-blue .custom-avatar');
    const redImgEl = arenaEl.querySelector('.tug-team-red .custom-avatar');
    syncCustomImageBitmaps(
      data.customBlue && blueImgEl ? blueImgEl.getAttribute('href') : '',
      data.customRed && redImgEl ? redImgEl.getAttribute('href') : ''
    );

    for (let i = 0; i < 3; i++) {
      draw3DBeanPlayer(ctx, {
        x: blueBaseX + i * spacing,
        y: groundY + (i === 1 ? 3 : 0),
        scale: pScale * (i === 2 ? 1.03 : (i === 0 ? 0.94 : 0.98)),
        team: 'blue',
        idx: i,
        pack: data.pack,
        time: t,
        state: data.state,
        actionSide: data.side,
        nearWin: data.nearWin,
        customBitmap: data.pack === 'personalizados' && data.customBlue ? customImageCache.blue : null
      });
      draw3DBeanPlayer(ctx, {
        x: redBaseX - i * spacing,
        y: groundY + (i === 1 ? 3 : 0),
        scale: pScale * (i === 2 ? 1.03 : (i === 0 ? 0.94 : 0.98)),
        team: 'red',
        idx: i,
        pack: data.pack,
        time: t,
        state: data.state,
        actionSide: data.side,
        nearWin: data.nearWin,
        customBitmap: data.pack === 'personalizados' && data.customRed ? customImageCache.red : null
      });
    }

    // Lenço dourado 3D central balançando na corda
    const scarfY = ropeY + sag * 0.5;
    const sway = Math.sin(t * 3.4) * 5 * pScale;
    drawSphere3D(ctx, scarfX, scarfY, 6.5 * pScale, '#f5b301', '#fff4b8', '#9e6800');
    const flagGrad = ctx.createLinearGradient(scarfX, scarfY, scarfX + sway, scarfY + 34 * pScale);
    flagGrad.addColorStop(0, '#ffe47a');
    flagGrad.addColorStop(1, '#e09600');
    ctx.fillStyle = flagGrad;
    ctx.strokeStyle = '#6e4700';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(scarfX - 9 * pScale, scarfY + 2);
    ctx.lineTo(scarfX + 9 * pScale, scarfY + 2);
    ctx.lineTo(scarfX + 6 * pScale + sway, scarfY + 32 * pScale);
    ctx.lineTo(scarfX + sway * 0.8, scarfY + 24 * pScale);
    ctx.lineTo(scarfX - 6 * pScale + sway, scarfY + 32 * pScale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  let rafId = null;
  let active3D = false;

  function tick(now) {
    rafId = null;
    if (!active3D) return;
    if (typeof document !== 'undefined' && document.hidden) {
      rafId = requestAnimationFrame(tick);
      return;
    }
    instances.forEach((inst) => {
      const gamePaused = document.getElementById('gameScreen')?.classList.contains('is-paused');
      if (gamePaused && inst.arenaEl.id === 'arena') return;
      renderFrame(inst, now);
    });
    rafId = requestAnimationFrame(tick);
  }

  function ensureCanvasForArena(arenaEl) {
    if (!arenaEl || instances.has(arenaEl)) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'arena-3d-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    arenaEl.appendChild(canvas);
    instances.set(arenaEl, {
      arenaEl,
      canvas,
      ctx: canvas.getContext('2d'),
      zoom: 1,
      smoothPull: 0
    });
  }

  function setEnabled(enabled, arenaElements) {
    active3D = Boolean(enabled);
    if (active3D) {
      (arenaElements || []).forEach(ensureCanvasForArena);
      if (!rafId) rafId = requestAnimationFrame(tick);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  globalThis.CaboArena3D = { setEnabled, ensureCanvasForArena };
})();
