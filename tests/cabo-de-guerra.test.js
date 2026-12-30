import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import modeloHandler from '../api/modelo.js';
import generateHandler, {
  verifyRequestOrigin,
  verifyTeacherAccessCode,
  createRateLimiter,
  validateInput,
  normalizeQuestions,
  assessQuestions,
  difficultyMixCounts,
  categoryTargets
} from '../api/generate.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function loadFrontendPureApi() {
  const appSource = readRepoFile('app.js');
  const markers = [
    ['/* __PROFILE_PURE_START__ */', '/* __PROFILE_PURE_END__ */'],
    ['/* __CHARACTER_PACK_PURE_START__ */', '/* __CHARACTER_PACK_PURE_END__ */'],
    ['/* __QUESTION_MODE_PURE_START__ */', '/* __QUESTION_MODE_PURE_END__ */'],
    ['/* __INPUT_PURE_START__ */', '/* __INPUT_PURE_END__ */'],
    ['/* __STATS_PURE_START__ */', '/* __STATS_PURE_END__ */'],
    ['/* __PURE_START__ */', '/* __PURE_END__ */']
  ];
  const snippets = markers.map(([startTag, endTag]) => {
    const start = appSource.indexOf(startTag);
    const end = appSource.indexOf(endTag);
    assert.ok(start !== -1 && end > start, `Bloco puro não encontrado: ${startTag}`);
    return appSource.slice(start + startTag.length, end);
  });

  const factory = new Function(`
    const PROFILE_COLORS = ['#2f7bff', '#f04438', '#f5b301', '#37b24d', '#9b5de5', '#00b4d8', '#f15bb5', '#ff8c42'];
    function shuffle(arr) { return arr.slice(); }
    ${snippets.join('\n\n')}
    return {
      profileDataKey, profileInitial, sanitizeProfile, createProfileRecord,
      hashPin, verifyPin, migrateLegacyData, deleteProfileData, serializeProfileData,
      CHARACTER_PACKS, normalizeCharacterPack, characterPackInfo, characterPackHint,
      normalizeQuestionMode, questionPairCost, buildQuestionRounds, questionRoundsSummary,
      optionKeyLabel, resolveClassroomKeyAction,
      detectMatchPointSide, summarizeMatchStats,
      validDifficulty, normalizeDifficultyList, difficultyMixCounts, selectBankQuestions,
      parseCsv, rowsToBanks, validateQuestion
    };
  `);
  return factory();
}

const pure = loadFrontendPureApi();

test('Consistência de versão do PWA entre HTML, CSS, JS e Service Worker', () => {
  const html = readRepoFile('index.html');
  const css = readRepoFile('styles.css');
  const js = readRepoFile('app.js');
  const sw = readRepoFile('sw.js');

  const htmlAttr = (html.match(/data-asset-version="([^"]+)"/) || [])[1];
  const htmlHeal = (html.match(/var expected = '([^']+)'/) || [])[1];
  const cssVer = (css.match(/--cabo-asset-version:\s*([^;\s]+)\s*;/) || [])[1];
  const jsVer = (js.match(/const CABO_ASSET_VERSION = '([^']+)'/) || [])[1];
  const swVer = (sw.match(/const CACHE_VERSION = '([^']+)'/) || [])[1];

  assert.ok(htmlAttr, 'data-asset-version deve existir no index.html');
  assert.equal(htmlHeal, htmlAttr, 'expected no script inline do HTML deve bater');
  assert.equal(cssVer, htmlAttr, '--cabo-asset-version no CSS deve bater');
  assert.equal(jsVer, htmlAttr, 'CABO_ASSET_VERSION no app.js deve bater');
  assert.equal(swVer, htmlAttr, 'CACHE_VERSION no sw.js deve bater');

  const queryVersions = [...html.matchAll(/\?v=([^"'\s>]+)/g)].map((m) => m[1]);
  assert.ok(queryVersions.length >= 5, 'Assets no index.html devem ter ?v=');
  for (const v of queryVersions) {
    assert.equal(v, htmlAttr, `Asset com versão divergente no HTML: ${v}`);
  }

  // Verifica que todos os IDs mapeados em `const els = { ... }` no app.js existem no index.html
  const elsBlock = (js.match(/const els = \{([\s\S]*?)\n\};/) || [])[1] || '';
  const referencedIds = [...elsBlock.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]);
  assert.ok(referencedIds.length >= 60, 'Deve encontrar os elementos mapeados em els');
  for (const id of referencedIds) {
    assert.ok(
      html.includes(`id="${id}"`),
      `Elemento $('${id}') referenciado em app.js não existe no index.html`
    );
  }

  // Verifica abas da tela inicial e seletor rápido de pacotes no Hero 2.5D
  for (const tab of ['ia', 'bancos', 'planilhas', 'ajuda']) {
    assert.ok(html.includes(`data-setup-tab="${tab}"`), `Botão da aba ${tab} deve existir`);
    assert.ok(html.includes(`data-tab-panel="${tab}"`), `Painel da aba ${tab} deve existir`);
  }
  for (const pack of pure.CHARACTER_PACKS) {
    assert.ok(html.includes(`data-hero-pack="${pack.id}"`), `Pílula do pacote ${pack.id} deve existir no Hero`);
  }

  // Verifica assets dos motores Ilustrado HD e Arena 3D
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/arena/stadium.webp')), 'stadium.webp deve existir');
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/arena-hd.js')), 'arena-hd.js deve existir');
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/arena-3d.js')), 'arena-3d.js deve existir');
  for (const packId of ['classico', 'piratas', 'robos', 'astronautas', 'animais']) {
    for (const side of ['blue', 'red']) {
      const spriteRel = `assets/characters/${packId}-${side}.webp`;
      assert.ok(fs.existsSync(path.join(ROOT, spriteRel)), `Sprite HD ausente: ${spriteRel}`);
    }
  }
});

test('Teclado dividido de sala de aula mapeia Azul, Vermelho e Professor sem conflito', () => {
  assert.equal(pure.optionKeyLabel('blue', 0), 'A');
  assert.equal(pure.optionKeyLabel('blue', 3), 'F');
  assert.equal(pure.optionKeyLabel('red', 0), 'J');
  assert.equal(pure.optionKeyLabel('red', 3), 'Ç');

  // Time Azul: A S D F e linha superior 1-4
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'KeyA', key: 'a' }), { type: 'answer', side: 'blue', slot: 0 });
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'KeyF', key: 'f' }), { type: 'answer', side: 'blue', slot: 3 });
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'Digit2', key: '2' }), { type: 'answer', side: 'blue', slot: 1 });

  // Time Vermelho: J K L Ç/;, 7-0 e Numpad 1-4 (lado direito físico do teclado)
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'KeyJ', key: 'j' }), { type: 'answer', side: 'red', slot: 0 });
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'Semicolon', key: 'ç' }), { type: 'answer', side: 'red', slot: 3 });
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'Numpad1', key: '1' }), { type: 'answer', side: 'red', slot: 0 });
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'Digit9', key: '9' }), { type: 'answer', side: 'red', slot: 2 });

  // Atalhos do professor não colidem com A S D F / J K L Ç
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'Escape', key: 'Escape' }), { type: 'pause' });
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'KeyP', key: 'p' }), { type: 'pause' });
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'KeyT', key: 't' }), { type: 'fullscreen' });
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'KeyV', key: 'v' }), { type: 'speak' });
  assert.deepEqual(pure.resolveClassroomKeyAction({ code: 'KeyM', key: 'm' }), { type: 'mute' });

  // Ignora inputs editáveis, repetição de tecla segurada e atalhos com Ctrl/Meta
  assert.equal(pure.resolveClassroomKeyAction({ code: 'KeyA', key: 'a', targetTag: 'INPUT' }), null);
  assert.equal(pure.resolveClassroomKeyAction({ code: 'KeyA', key: 'a', repeat: true }), null);
  assert.equal(pure.resolveClassroomKeyAction({ code: 'KeyF', key: 'f', ctrlKey: true }), null);
});

test('Estatísticas formativas, Match Point e gráfico SVG do cabo de guerra', () => {
  assert.equal(pure.detectMatchPointSide(0, 6), null);
  assert.equal(pure.detectMatchPointSide(-5, 6), 'blue');
  assert.equal(pure.detectMatchPointSide(5, 6), 'red');
  assert.equal(pure.detectMatchPointSide(-6, 6), null); // partida já encerrada na meta

  const results = [
    { winner: 'blue', reason: 'correct', reactionMs: 2400, heroSave: false, hadWrongAttempt: false },
    { winner: 'red', reason: 'correct', reactionMs: 1650, heroSave: false, hadWrongAttempt: true },
    { winner: 'red', reason: 'correct', reactionMs: 3100, heroSave: true, hadWrongAttempt: false },
    { winner: null, reason: 'timeout', reactionMs: null, heroSave: false, hadWrongAttempt: false }
  ];
  const ropeHistory = [0, -1, 0, 1, 1];
  const stats = pure.summarizeMatchStats(results, ropeHistory, { blue: 'Azuis', red: 'Vermelhos' }, 6);

  assert.equal(stats.played, 4);
  assert.equal(stats.answered, 3);
  assert.equal(stats.timeouts, 1);
  assert.equal(stats.heroSaves, 1);
  assert.equal(stats.leadChanges, 1);
  assert.equal(stats.fastest.teamName, 'Vermelhos');
  assert.equal(stats.fastest.reactionMs, 1650);
  assert.equal(stats.bestStreak.teamName, 'Vermelhos');
  assert.equal(stats.bestStreak.count, 2);
  assert.deepEqual(stats.needsReviewRounds, [1, 3]);
  assert.equal(stats.chart.points.length, 5);
  assert.ok(stats.chart.points[1].y < stats.chart.midY, 'Azul puxando deve subir no gráfico');
  assert.ok(stats.chart.points[3].y > stats.chart.midY, 'Vermelho puxando deve descer no gráfico');
});

test('Perfis locais: hash de PIN, migração sem perda e exclusão de segredos locais na serialização', () => {
  const mem = new Map();
  const storage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };
  const profile = pure.createProfileRecord('Prof. Willians', '#2f7bff', 'prof-1', '2026-12-22T00:00:00Z');
  profile.pinSalt = 'sal-teste';
  profile.pinHash = pure.hashPin('1234', profile.pinSalt);

  assert.equal(pure.verifyPin(profile, '1234'), true);
  assert.equal(pure.verifyPin(profile, '9999'), false);
  assert.equal(pure.profileInitial('Prof. Willians'), 'W');

  const keys = [
    'caboDeGuerra.bancosOffline.v1',
    'caboDeGuerra.imagensPersonalizadas.v1',
    'caboDeGuerra.codigoAcesso.v1'
  ];
  storage.setItem('caboDeGuerra.bancosOffline.v1', JSON.stringify([{ id: 'b1' }]));
  storage.setItem('caboDeGuerra.imagensPersonalizadas.v1', 'data:image/png;base64,AAA');
  storage.setItem('caboDeGuerra.codigoAcesso.v1', 'segredo-escola');

  const moved = pure.migrateLegacyData(storage, profile.id, keys);
  assert.equal(moved.length, 3);
  assert.equal(storage.getItem('caboDeGuerra.bancosOffline.v1'), null);

  const snapshot = pure.serializeProfileData(storage, profile, keys);
  assert.deepEqual(snapshot.data['caboDeGuerra.bancosOffline.v1'], [{ id: 'b1' }]);
  assert.equal('caboDeGuerra.imagensPersonalizadas.v1' in snapshot.data, false);
  assert.equal('caboDeGuerra.codigoAcesso.v1' in snapshot.data, false);
});

test('Pareamento de perguntas diferentes, mistura de dificuldades e importação CSV', () => {
  const questions = [
    { question: 'Q1 fácil', type: 'multiple', difficulty: 'facil', category: 'compreensao_contextualizada', options: ['A', 'B', 'C', 'D'], correctIndex: 0 },
    { question: 'Q2 fácil', type: 'multiple', difficulty: 'facil', category: 'compreensao_contextualizada', options: ['A', 'B', 'C', 'D'], correctIndex: 1 },
    { question: 'Q3 difícil', type: 'boolean', difficulty: 'dificil', category: 'padroes_inferencia', options: ['Verdadeiro', 'Falso'], correctIndex: 0 },
    { question: 'Q4 difícil', type: 'boolean', difficulty: 'dificil', category: 'padroes_inferencia', options: ['Verdadeiro', 'Falso'], correctIndex: 1 },
    { question: 'Q5 sobra ímpar', type: 'multiple', difficulty: 'media', options: ['A', 'B', 'C'], correctIndex: 2 }
  ];
  const rounds = pure.buildQuestionRounds(questions, 'diferentes');
  assert.equal(rounds.length, 3);
  assert.equal(rounds[0].shared, false);
  assert.equal(rounds[0].blue.difficulty, 'facil');
  assert.equal(rounds[0].red.difficulty, 'facil');
  assert.equal(rounds[1].blue.difficulty, 'dificil');
  assert.equal(rounds[1].red.difficulty, 'dificil');
  assert.equal(rounds[2].shared, true);

  const csv = [
    'Banco;Tema;Turma;Dificuldade;Pergunta;Tipo;Alternativa A;Alternativa B;Alternativa C;Alternativa D;Resposta correta;Explicação',
    'Inglês 5º;Animais;5º ano;facil;Como se diz gato?;multipla_escolha;Dog;Cat;Bird;Fish;B;Cat é gato em inglês.',
    'Inglês 5º;Animais;5º ano;dificil;Dog é cachorro.;verdadeiro_falso;;;;;Verdadeiro;Dog significa cachorro.'
  ].join('\r\n');
  const parsedRows = pure.parseCsv(csv);
  const imported = pure.rowsToBanks(parsedRows);
  assert.equal(imported.fatal, null);
  assert.equal(imported.banks.length, 1);
  assert.equal(imported.banks[0].questions.length, 2);
});

test('API /api/modelo gera planilha .xlsx válida em memória e suporta cache ETag 304', () => {
  function mockRes() {
    return {
      statusCode: 200,
      headers: {},
      body: null,
      setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
      removeHeader(k) { delete this.headers[k.toLowerCase()]; },
      end(payload) { this.body = payload; }
    };
  }

  const res1 = mockRes();
  modeloHandler({ method: 'GET', headers: {} }, res1);
  assert.equal(res1.statusCode, 200);
  assert.ok(Buffer.isBuffer(res1.body) && res1.body.length > 1000);
  // Assinatura ZIP PK\x03\x04 de um .xlsx válido
  assert.equal(res1.body[0], 0x50);
  assert.equal(res1.body[1], 0x4b);
  assert.ok(res1.headers.etag);

  const res2 = mockRes();
  modeloHandler({ method: 'GET', headers: { 'if-none-match': res1.headers.etag } }, res2);
  assert.equal(res2.statusCode, 304);
});

test('Segurança e qualidade pedagógica de /api/generate (origem, código, rate-limit e auditoria)', async () => {
  // 1. Verificação de origem cross-site
  assert.equal(verifyRequestOrigin({ headers: { 'sec-fetch-site': 'cross-site' } }).ok, false);
  assert.equal(
    verifyRequestOrigin({ headers: { origin: 'https://atacante.exemplo', host: 'meu-jogo.vercel.app' } }).ok,
    false
  );
  assert.equal(
    verifyRequestOrigin({ headers: { origin: 'https://meu-jogo.vercel.app', host: 'meu-jogo.vercel.app' } }).ok,
    true
  );

  // 2. Código do professor em tempo constante
  assert.equal(verifyTeacherAccessCode('', ''), true);
  assert.equal(verifyTeacherAccessCode('escola-2026', ''), false);
  assert.equal(verifyTeacherAccessCode('escola-2026', 'errado'), false);
  assert.equal(verifyTeacherAccessCode('escola-2026', 'escola-2026'), true);

  // 3. Rate limiter por IP
  const limiter = createRateLimiter({ windowMs: 60000 });
  assert.equal(limiter('203.0.113.10', 2, 1000).allowed, true);
  assert.equal(limiter('203.0.113.10', 2, 2000).allowed, true);
  const third = limiter('203.0.113.10', 2, 3000);
  assert.equal(third.allowed, false);
  assert.ok(third.retryAfterSec >= 55);
  assert.equal(limiter('203.0.113.10', 2, 62000).allowed, true);

  // 4. Handler bloqueia código inválido com 401 quando TEACHER_ACCESS_CODE está ativo
  const prevCode = process.env.TEACHER_ACCESS_CODE;
  process.env.TEACHER_ACCESS_CODE = 'sala-vip';
  try {
    let status = 0;
    let payload = null;
    const mockRes = {
      setHeader() {},
      end(str) { payload = JSON.parse(str); },
      set statusCode(code) { status = code; }
    };
    await generateHandler({
      method: 'POST',
      headers: { host: 'localhost:3000', origin: 'http://localhost:3000' },
      body: { topic: 'Sistema Solar', count: 6 }
    }, mockRes);
    assert.equal(status, 401);
    assert.equal(payload.error.code, 'ACCESS_CODE_REQUIRED');
  } finally {
    if (prevCode === undefined) delete process.env.TEACHER_ACCESS_CODE;
    else process.env.TEACHER_ACCESS_CODE = prevCode;
  }

  // 5. Auditoria pedagógica e distribuição
  assert.deepEqual(difficultyMixCounts(10, ['facil', 'media', 'dificil']), { facil: 4, media: 3, dificil: 3 });
  const targets = categoryTargets(10);
  assert.equal(Object.values(targets).reduce((a, b) => a + b, 0), 10);

  const { value: validIn } = validateInput({
    topic: 'Sistema Solar',
    content: 'Present Perfect',
    difficulties: ['facil', 'media'],
    count: 4,
    timePerRound: 30
  });
  const badQuestions = normalizeQuestions({
    questions: [
      { question: 'Pergunta repetida sobre Marte?', type: 'multiple', category: 'verificacao_explicita', difficulty: 'facil', options: ['A', 'B', 'C', 'D'], correctIndex: 0, explanation: 'curta' },
      { question: 'Pergunta repetida sobre Marte!', type: 'multiple', category: 'verificacao_explicita', difficulty: 'facil', options: ['A', 'B', 'C', 'Todas as anteriores'], correctIndex: 0, explanation: 'curta' }
    ]
  }, 4);
  const assessment = assessQuestions(badQuestions, validIn);
  assert.ok(assessment.penalty >= 5, 'Conjunto incompleto/problemático deve acionar reparo');
});
