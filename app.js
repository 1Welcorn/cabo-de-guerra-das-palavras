'use strict';

/* ============================================================
   Cabo de Guerra das Palavras — frontend (sem dependências)
   - Online: o professor informa o tema e a função /api/generate
     (na Vercel) busca conteúdo e gera as perguntas com IA.
   - Offline: bancos de perguntas prontos, baixados do Google
     Sheets e partidas da IA salvas ficam em localStorage e
     funcionam sem internet (o app em si é cacheado pelo sw.js).
   - Sem chave de IA, o jogo oferece o banco de demonstração.
   ============================================================ */

const IDEAS = [
  'Animais em inglês',
  'Frutas em inglês',
  'Sistema solar',
  'Tabuada do 7',
  'Capitais do Brasil',
  'Corpo humano',
  'Verbos no passado em inglês',
  'História do Brasil',
  'Ciclo da água',
  'Frações'
];

/* Banco da demonstração: perguntas prontas, escritas à mão.
   NÃO é gerado por IA — serve só para testar o jogo/deploy. */
const DEMO_QUESTIONS = [
  { question: "Como se diz 'cachorro' em inglês?", type: 'multiple', options: ['Dog', 'Cat', 'Bird', 'Fish'], correctIndex: 0, explanation: "Cachorro em inglês é 'dog'. Exemplo: It is a dog." },
  { question: "Como se diz 'gato' em inglês?", type: 'multiple', options: ['Horse', 'Cat', 'Cow', 'Duck'], correctIndex: 1, explanation: "Gato em inglês é 'cat'. Exemplo: It is a cat." },
  { question: "'Horse' significa cavalo.", type: 'boolean', options: ['Verdadeiro', 'Falso'], correctIndex: 0, explanation: "Sim! 'Horse' é cavalo em inglês." },
  { question: "Como se diz 'vaca' em inglês?", type: 'multiple', options: ['Goat', 'Rabbit', 'Cow', 'Mouse'], correctIndex: 2, explanation: "Vaca em inglês é 'cow'." },
  { question: "Como se diz 'pato' em inglês?", type: 'multiple', options: ['Duck', 'Chicken', 'Frog', 'Snake'], correctIndex: 0, explanation: "Pato em inglês é 'duck'." },
  { question: "'Mouse' significa elefante.", type: 'boolean', options: ['Verdadeiro', 'Falso'], correctIndex: 1, explanation: "Não: 'mouse' é rato. Elefante é 'elephant'." },
  { question: "Como se diz 'coelho' em inglês?", type: 'multiple', options: ['Bear', 'Wolf', 'Rabbit', 'Fox'], correctIndex: 2, explanation: "Coelho em inglês é 'rabbit'." },
  { question: "Como se diz 'cabra' em inglês?", type: 'multiple', options: ['Sheep', 'Goat', 'Pig', 'Donkey'], correctIndex: 1, explanation: "Cabra em inglês é 'goat'. 'Sheep' é ovelha." },
  { question: "'Bird' é pássaro em inglês.", type: 'boolean', options: ['Verdadeiro', 'Falso'], correctIndex: 0, explanation: "Isso mesmo: 'bird' significa pássaro." },
  { question: "Como se diz 'leão' em inglês?", type: 'multiple', options: ['Tiger', 'Lion', 'Zebra', 'Giraffe'], correctIndex: 1, explanation: "Leão em inglês é 'lion', o rei da selva." },
  { question: "Como se diz 'macaco' em inglês?", type: 'multiple', options: ['Monkey', 'Kangaroo', 'Penguin', 'Owl'], correctIndex: 0, explanation: "Macaco em inglês é 'monkey'." },
  { question: "'Snake' significa peixe.", type: 'boolean', options: ['Verdadeiro', 'Falso'], correctIndex: 1, explanation: "Não: 'snake' é cobra. Peixe é 'fish'." }
];

/* Bancos prontos (offline, sem IA): perguntas escritas à mão para
   aulas de inglês. O banco de animais é a demonstração original. */
function mc(question, options, correctIndex, explanation) {
  return { question, type: 'multiple', options, correctIndex, explanation };
}
function vf(question, isTrue, explanation) {
  return { question, type: 'boolean', options: ['Verdadeiro', 'Falso'], correctIndex: isTrue ? 0 : 1, explanation };
}

const BUILTIN_BANKS = [
  {
    id: 'pronto-animais-demo',
    name: 'Animais em inglês (demonstração)',
    topic: 'Animais em inglês (demonstração)',
    grade: '4º ao 5º ano (9–11 anos)',
    difficulty: 'facil',
    origin: 'pronto',
    demo: true,
    questions: DEMO_QUESTIONS
  },
  {
    id: 'pronto-frutas-comidas',
    name: 'Frutas e comidas em inglês',
    topic: 'Frutas e comidas em inglês',
    grade: '4º ao 5º ano (9–11 anos)',
    difficulty: 'facil',
    origin: 'pronto',
    demo: false,
    questions: [
      mc("Como se diz 'maçã' em inglês?", ['Apple', 'Banana', 'Orange', 'Lemon'], 0, "Maçã em inglês é 'apple'."),
      mc("Como se diz 'laranja' (a fruta) em inglês?", ['Grape', 'Orange', 'Peach', 'Pear'], 1, "Laranja em inglês é 'orange', igual ao nome da cor."),
      mc("Como se diz 'limão' em inglês?", ['Lemon', 'Melon', 'Mango', 'Cherry'], 0, "Limão em inglês é 'lemon'."),
      mc("Como se diz 'morango' em inglês?", ['Cherry', 'Strawberry', 'Watermelon', 'Pineapple'], 1, "Morango em inglês é 'strawberry'."),
      mc("Como se diz 'uva' em inglês?", ['Pear', 'Lemon', 'Grape', 'Apple'], 2, "Uva em inglês é 'grape'."),
      vf("'Banana' em inglês também é banana.", true, 'Isso mesmo: banana se escreve igual em inglês, só muda a pronúncia.'),
      mc("Como se diz 'pão' em inglês?", ['Cake', 'Bread', 'Cheese', 'Butter'], 1, "Pão em inglês é 'bread'."),
      mc("Como se diz 'queijo' em inglês?", ['Milk', 'Egg', 'Cheese', 'Rice'], 2, "Queijo em inglês é 'cheese'."),
      mc("Como se diz 'leite' em inglês?", ['Water', 'Juice', 'Milk', 'Coffee'], 2, "Leite em inglês é 'milk'."),
      mc("Como se diz 'ovo' em inglês?", ['Egg', 'Fish', 'Chicken', 'Soup'], 0, "Ovo em inglês é 'egg'."),
      mc("Como se diz 'arroz' em inglês?", ['Beans', 'Rice', 'Pasta', 'Salad'], 1, "Arroz em inglês é 'rice'."),
      vf("'Egg' significa queijo.", false, "Não: 'egg' é ovo. Queijo é 'cheese'.")
    ]
  },
  {
    id: 'pronto-cores-numeros',
    name: 'Cores e números em inglês',
    topic: 'Cores e números em inglês',
    grade: '1º ao 3º ano (6–9 anos)',
    difficulty: 'facil',
    origin: 'pronto',
    demo: false,
    questions: [
      mc("Como se diz 'vermelho' em inglês?", ['Blue', 'Red', 'Green', 'Yellow'], 1, "Vermelho em inglês é 'red'."),
      mc("Como se diz 'azul' em inglês?", ['Blue', 'Black', 'White', 'Pink'], 0, "Azul em inglês é 'blue'."),
      mc("Como se diz 'verde' em inglês?", ['Orange', 'Purple', 'Green', 'Brown'], 2, "Verde em inglês é 'green'."),
      mc("Como se diz 'amarelo' em inglês?", ['Yellow', 'Gray', 'Red', 'Blue'], 0, "Amarelo em inglês é 'yellow'."),
      mc("Como se diz 'preto' em inglês?", ['White', 'Black', 'Pink', 'Green'], 1, "Preto em inglês é 'black'."),
      mc("Como se diz 'branco' em inglês?", ['Black', 'Yellow', 'White', 'Orange'], 2, "Branco em inglês é 'white'."),
      vf("'Pink' significa rosa.", true, "Sim! 'Pink' é rosa em inglês."),
      mc("Como se diz o número 7 em inglês?", ['Six', 'Seven', 'Eight', 'Nine'], 1, "Sete em inglês é 'seven'."),
      mc("Como se diz o número 10 em inglês?", ['Ten', 'Two', 'Twelve', 'Twenty'], 0, "Dez em inglês é 'ten'."),
      mc("Como se diz o número 12 em inglês?", ['Twenty', 'Eleven', 'Twelve', 'Ten'], 2, "Doze em inglês é 'twelve'."),
      mc("Como se diz o número 20 em inglês?", ['Twelve', 'Twenty', 'Two', 'Thirty'], 1, "Vinte em inglês é 'twenty'."),
      vf("'Brown' significa roxo.", false, "Não: 'brown' é marrom. Roxo é 'purple'.")
    ]
  },
  {
    id: 'pronto-objetos-escola',
    name: 'Objetos da escola em inglês',
    topic: 'Objetos da escola em inglês',
    grade: '4º ao 5º ano (9–11 anos)',
    difficulty: 'facil',
    origin: 'pronto',
    demo: false,
    questions: [
      mc("Como se diz 'livro' em inglês?", ['Book', 'Notebook', 'Pencil', 'Bag'], 0, "Livro em inglês é 'book'."),
      mc("Como se diz 'lápis' em inglês?", ['Pen', 'Pencil', 'Ruler', 'Eraser'], 1, "Lápis em inglês é 'pencil'. Caneta é 'pen'."),
      mc("Como se diz 'caderno' em inglês?", ['Book', 'Desk', 'Notebook', 'Chair'], 2, "Caderno em inglês é 'notebook'."),
      mc("Como se diz 'mochila' em inglês?", ['School bag', 'Pencil case', 'Book', 'Door'], 0, "Mochila escolar em inglês é 'school bag' (ou 'backpack')."),
      mc("Como se diz 'professor' ou 'professora' em inglês?", ['Student', 'Teacher', 'Friend', 'Principal'], 1, "Professor(a) em inglês é 'teacher'."),
      mc("Como se diz 'aluno' ou 'aluna' em inglês?", ['Teacher', 'Student', 'Baby', 'Sister'], 1, "Aluno(a) em inglês é 'student'."),
      mc("Como se diz 'cadeira' em inglês?", ['Table', 'Chair', 'Desk', 'Window'], 1, "Cadeira em inglês é 'chair'."),
      mc("Como se diz 'régua' em inglês?", ['Eraser', 'Glue', 'Ruler', 'Scissors'], 2, "Régua em inglês é 'ruler'."),
      mc("Como se diz 'borracha' (de apagar) em inglês?", ['Eraser', 'Pencil', 'Paper', 'Map'], 0, "Borracha de apagar em inglês é 'eraser'."),
      mc("Como se diz 'tesoura' em inglês?", ['Glue', 'Scissors', 'Ruler', 'Pen'], 1, "Tesoura em inglês é 'scissors'."),
      vf("'Board' pode ser a lousa/quadro da sala.", true, "Sim! Na sala de aula, 'board' é a lousa ou quadro."),
      vf("'Pen' significa tesoura.", false, "Não: 'pen' é caneta. Tesoura é 'scissors'.")
    ]
  },
  {
    id: 'pronto-familia',
    name: 'Família e pessoas em inglês',
    topic: 'Família e pessoas em inglês',
    grade: '4º ao 5º ano (9–11 anos)',
    difficulty: 'facil',
    origin: 'pronto',
    demo: false,
    questions: [
      mc("Como se diz 'mãe' em inglês?", ['Mother', 'Father', 'Sister', 'Aunt'], 0, "Mãe em inglês é 'mother' (no dia a dia, 'mom')."),
      mc("Como se diz 'pai' em inglês?", ['Brother', 'Father', 'Uncle', 'Son'], 1, "Pai em inglês é 'father' (no dia a dia, 'dad')."),
      mc("Como se diz 'irmã' em inglês?", ['Brother', 'Cousin', 'Sister', 'Daughter'], 2, "Irmã em inglês é 'sister'."),
      mc("Como se diz 'irmão' em inglês?", ['Brother', 'Sister', 'Father', 'Friend'], 0, "Irmão em inglês é 'brother'."),
      mc("Como se diz 'avó' em inglês?", ['Grandfather', 'Grandmother', 'Mother', 'Aunt'], 1, "Avó em inglês é 'grandmother' (ou 'grandma')."),
      mc("Como se diz 'avô' em inglês?", ['Grandmother', 'Uncle', 'Grandfather', 'Father'], 2, "Avô em inglês é 'grandfather' (ou 'grandpa')."),
      mc("Como se diz 'bebê' em inglês?", ['Baby', 'Child', 'Boy', 'Girl'], 0, "Bebê em inglês é 'baby'."),
      mc("Como se diz 'família' em inglês?", ['House', 'Family', 'People', 'Home'], 1, "Família em inglês é 'family'."),
      mc("Como se diz 'amigo' ou 'amiga' em inglês?", ['Teacher', 'Student', 'Friend', 'Cousin'], 2, "Amigo(a) em inglês é 'friend'."),
      mc("Como se diz 'crianças' em inglês?", ['Child', 'Children', 'Babies', 'People'], 1, "Crianças em inglês é 'children'. Uma criança é 'child'."),
      vf("'Son' significa filho.", true, "Sim! 'Son' é filho em inglês."),
      vf("'Daughter' significa mãe.", false, "Não: 'daughter' é filha. Mãe é 'mother'.")
    ]
  }
];

const SAVED_KEY = 'caboDeGuerra.partidasSalvas.v1';
const BANKS_KEY = 'caboDeGuerra.bancosOffline.v1';
const CONNECTIONS_KEY = 'caboDeGuerra.planilhasConectadas.v1';
const MUTE_KEY = 'caboDeGuerra.mudo.v1';
const MAX_IMPORTED_BANKS = 40;
const MAX_CONNECTIONS = 20;
const MAX_QUESTIONS_PER_BANK = 200;
const MAX_BANKS_STORAGE_CHARS = 2000000;
const AUTO_SYNC_INTERVAL_MS = 15 * 60 * 1000;
const MIN_AUTO_SYNC_INTERVAL_MS = 60 * 1000;
const ROPE_LIMIT = 6;
const LOCK_MS = 3000;

const $ = (id) => document.getElementById(id);

const els = {
  setupScreen: $('setupScreen'), gameScreen: $('gameScreen'), endScreen: $('endScreen'),
  setupForm: $('setupForm'), topicInput: $('topicInput'), gradeSelect: $('gradeSelect'),
  difficultySelect: $('difficultySelect'), countSelect: $('countSelect'), timeSelect: $('timeSelect'),
  blueNameInput: $('blueNameInput'), redNameInput: $('redNameInput'),
  generateBtn: $('generateBtn'), generateBtnText: $('generateBtnText'),
  setupStatus: $('setupStatus'), demoOffer: $('demoOffer'), demoOfferText: $('demoOfferText'), demoBtn: $('demoBtn'),
  ideaChips: $('ideaChips'), bankCard: $('bankCard'), bankList: $('bankList'), bankStatus: $('bankStatus'),
  sheetsForm: $('sheetsForm'), sheetUrlInput: $('sheetUrlInput'), sheetNameInput: $('sheetNameInput'),
  bankNameInput: $('bankNameInput'), autoSyncCheckbox: $('autoSyncCheckbox'),
  importSheetBtn: $('importSheetBtn'), sheetStatus: $('sheetStatus'),
  connectionsPanel: $('connectionsPanel'), connectionList: $('connectionList'),
  connectionStatus: $('connectionStatus'),
  defaultSheetStatus: $('defaultSheetStatus'), openDefaultSheetBtn: $('openDefaultSheetBtn'),
  createSheetLink: $('createSheetLink'), downloadTemplateBtn: $('downloadTemplateBtn'),
  connectionBadge: $('connectionBadge'), offlineNotice: $('offlineNotice'), installBtn: $('installBtn'),
  muteBtn: $('muteBtn'),
  gameTopic: $('gameTopic'), gameMeta: $('gameMeta'),
  pauseBtn: $('pauseBtn'), skipBtn: $('skipBtn'), endBtn: $('endBtn'),
  blueScoreName: $('blueScoreName'), redScoreName: $('redScoreName'),
  blueScore: $('blueScore'), redScore: $('redScore'),
  blueStreak: $('blueStreak'), redStreak: $('redStreak'),
  roundLabel: $('roundLabel'), goldenBadge: $('goldenBadge'),
  timerBar: $('timerBar'), timerLabel: $('timerLabel'),
  rope: $('rope'), roundResult: $('roundResult'),
  explanationBox: $('explanationBox'), explanationTitle: $('explanationTitle'),
  explanationText: $('explanationText'), nextBtn: $('nextBtn'),
  bluePanel: $('bluePanel'), redPanel: $('redPanel'),
  bluePanelName: $('bluePanelName'), redPanelName: $('redPanelName'),
  pauseOverlay: $('pauseOverlay'), resumeBtn: $('resumeBtn'),
  winnerTitle: $('winnerTitle'), finalScore: $('finalScore'), finalDetail: $('finalDetail'),
  rematchBtn: $('rematchBtn'), replayBtn: $('replayBtn'), newThemeBtn: $('newThemeBtn'),
  reviewList: $('reviewList'), sourcesBox: $('sourcesBox'), sourcesList: $('sourcesList'),
  confetti: $('confetti')
};

const state = {
  topic: '', grade: '', difficulty: 'media', demo: false, sourceLabel: '', bankNotice: '',
  questions: [], sources: [],
  teamNames: { blue: 'Time Azul', red: 'Time Vermelho' },
  timePerRound: 30,
  index: 0,
  scores: { blue: 0, red: 0 },
  streaks: { blue: 0, red: 0 },
  rope: 0, // negativo = azul puxando, positivo = vermelho puxando
  roundOver: false, matchOver: false, paused: false, endedEarly: false,
  timeLeft: 30,
  wrongBySide: { blue: new Set(), red: new Set() },
  lockUntil: { blue: 0, red: 0 },
  results: [], // por pergunta: { winner: 'blue'|'red'|null, reason: string }
  timerId: null, lockId: null
};

/* ---------------- utilidades ---------------- */

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function shuffledIndices(n, avoidOrder) {
  let order = shuffle(Array.from({ length: n }, (_, i) => i));
  let tries = 0;
  while (avoidOrder && n > 1 && order.join(',') === avoidOrder.join(',') && tries < 8) {
    order = shuffle(order);
    tries++;
  }
  return order;
}

function showScreen(name) {
  els.setupScreen.hidden = name !== 'setup';
  els.gameScreen.hidden = name !== 'game';
  els.endScreen.hidden = name !== 'end';
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'setup' && typeof sheetSync !== 'undefined' && sheetSync.hasPending()) {
    setTimeout(() => { sheetSync.flushPending(); }, 400);
  }
}

function setStatus(text, kind) {
  els.setupStatus.textContent = text || '';
  els.setupStatus.className = 'status' + (kind ? ' ' + kind : '');
}

/* ---------------- sons (WebAudio, sem arquivos) ---------------- */

let audioCtx = null;
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { /* sem localStorage */ }

function updateMuteBtn() {
  els.muteBtn.textContent = muted ? 'Som: desligado' : 'Som: ligado';
  els.muteBtn.setAttribute('aria-pressed', String(muted));
}

function beep(freq, startOffset, duration, type) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const t = audioCtx.currentTime + startOffset;
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

function playSound(kind) {
  if (muted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { return; }
  if (kind === 'correct') { beep(660, 0, 0.16); beep(880, 0.12, 0.22); }
  else if (kind === 'wrong') { beep(220, 0, 0.22, 'square'); beep(174, 0.14, 0.26, 'square'); }
  else if (kind === 'golden') { beep(784, 0, 0.14); beep(988, 0.11, 0.14); beep(1319, 0.22, 0.28); }
  else if (kind === 'win') { [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.16, 0.3)); }
  else if (kind === 'timeout') { beep(392, 0, 0.3, 'triangle'); }
}

/* ---------------- partidas salvas ---------------- */

function loadSaved() {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    return list
      .filter((g) => g && Array.isArray(g.questions))
      .map((g) => Object.assign({}, g, { questions: g.questions.map(validateQuestion).filter(Boolean) }))
      .filter((g) => g.questions.length);
  } catch (e) { return []; }
}

function saveGame(game) {
  try {
    const list = loadSaved().filter((g) => g.id !== game.id);
    list.unshift(game);
    localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 12)));
    return true;
  } catch (e) {
    return false; // armazenamento cheio/indisponível: o jogo continua sem salvar
  }
}

/* ============================================================
   Banco de perguntas offline + Google Sheets
   As funções entre __PURE_START__ e __PURE_END__ não usam DOM
   nem localStorage, para poderem ser testadas isoladamente.
   ============================================================ */

/* __PURE_START__ */

function normalizeKey(value) {
  return String(value == null ? '' : value)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function slugify(value) {
  return normalizeKey(value).replace(/\s+/g, '-').slice(0, 60) || 'banco';
}

function hashString(value) {
  let hash = 0;
  const text = String(value || '');
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

/* Parser CSV robusto: aspas, vírgulas/quebras dentro de células,
   CRLF, BOM e delimitador , ; ou tab (detectado na 1ª linha). */
function parseCsv(text) {
  const input = String(text == null ? '' : text).replace(/^﻿/, '');
  if (!input.trim()) return [];

  const firstLineEnd = input.search(/\r\n|\r|\n/);
  const firstLine = firstLineEnd === -1 ? input : input.slice(0, firstLineEnd);
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && Object.prototype.hasOwnProperty.call(counts, ch)) counts[ch]++;
  }
  let delimiter = ',';
  if (counts[';'] > counts[delimiter]) delimiter = ';';
  if (counts['\t'] > counts[delimiter]) delimiter = '\t';

  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;

  function endCell() { row.push(cell); cell = ''; }
  function endRow() { endCell(); rows.push(row); row = []; }

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"') {
        if (input[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell === '') {
      quoted = true;
    } else if (ch === delimiter) {
      endCell();
    } else if (ch === '\r') {
      if (input[i + 1] === '\n') i++;
      endRow();
    } else if (ch === '\n') {
      endRow();
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length) endRow();
  return rows;
}

const HEADER_ALIASES = {
  banco: ['banco', 'bank', 'nome do banco', 'grupo', 'conjunto', 'lista'],
  tema: ['tema', 'subject', 'topico', 'assunto', 'theme'],
  turma: ['turma', 'serie', 'grade', 'faixa etaria', 'ano', 'nivel escolar'],
  dificuldade: ['dificuldade', 'difficulty', 'nivel'],
  pergunta: ['pergunta', 'question', 'questao', 'enunciado'],
  tipo: ['tipo', 'type', 'formato'],
  alternativa_a: ['alternativa a', 'opcao a', 'option a', 'alternative a', 'a', 'alternativa 1', 'opcao 1'],
  alternativa_b: ['alternativa b', 'opcao b', 'option b', 'alternative b', 'b', 'alternativa 2', 'opcao 2'],
  alternativa_c: ['alternativa c', 'opcao c', 'option c', 'alternative c', 'c', 'alternativa 3', 'opcao 3'],
  alternativa_d: ['alternativa d', 'opcao d', 'option d', 'alternative d', 'd', 'alternativa 4', 'opcao 4'],
  resposta_correta: ['resposta correta', 'resposta', 'correta', 'answer', 'correct answer', 'gabarito'],
  explicacao: ['explicacao', 'explanation', 'comentario', 'justificativa', 'feedback']
};

function mapHeaders(headerRow) {
  const map = {};
  (headerRow || []).forEach((header, index) => {
    const key = normalizeKey(header);
    if (!key) return;
    Object.keys(HEADER_ALIASES).forEach((field) => {
      if (map[field] === undefined && HEADER_ALIASES[field].includes(key)) {
        map[field] = index;
      }
    });
  });
  return map;
}

function parseBooleanAnswer(value) {
  const key = normalizeKey(value);
  if (['verdadeiro', 'v', 'true', 't', 'sim', 'yes'].includes(key)) return true;
  if (['falso', 'f', 'false', 'nao', 'no'].includes(key)) return false;
  return null;
}

function normalizeDifficulty(value) {
  const key = normalizeKey(value);
  if (key.startsWith('facil') || key === 'easy') return 'facil';
  if (key.startsWith('dificil') || key === 'hard') return 'dificil';
  return 'media'; // 'media'/'medio' e qualquer outro valor
}

function validateQuestion(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const question = String(raw.question || '').trim();
  if (!question || question.length > 500) return null;
  const type = raw.type === 'boolean' ? 'boolean' : 'multiple';
  let options = Array.isArray(raw.options)
    ? raw.options.map((o) => String(o == null ? '' : o).trim()).filter(Boolean)
    : [];
  let correctIndex = Number(raw.correctIndex);
  if (type === 'boolean') {
    if (correctIndex !== 0 && correctIndex !== 1) return null;
    options = ['Verdadeiro', 'Falso'];
  } else {
    if (options.length < 2 || options.length > 4) return null;
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) return null;
    const seen = new Set(options.map(normalizeKey));
    if (seen.size !== options.length) return null;
  }
  return {
    question,
    type,
    options,
    correctIndex,
    explanation: String(raw.explanation || '').trim().slice(0, 600)
  };
}

/*
 * Converte as linhas do CSV em bancos.
 * Colunas do modelo (cabeçalhos amigáveis; os antigos
 * alternativa_a, resposta_correta, explicacao etc. também valem):
 * Banco | Tema | Turma | Dificuldade | Pergunta | Tipo |
 * Alternativa A..D | Resposta correta | Explicação
 * Linhas com banco/tema diferentes viram bancos separados;
 * linhas inválidas ou duplicadas são puladas e contadas.
 */
function rowsToBanks(rows, options) {
  const opts = options || {};
  const maxPerBank = opts.maxQuestionsPerBank || 200;
  const cleanRows = (rows || []).filter((row) =>
    Array.isArray(row) && row.some((cell) => String(cell == null ? '' : cell).trim() !== ''));
  if (!cleanRows.length) {
    return { banks: [], imported: 0, ignored: 0, fatal: 'A planilha está vazia.' };
  }

  const headers = mapHeaders(cleanRows[0]);
  if (headers.pergunta === undefined || headers.resposta_correta === undefined) {
    return {
      banks: [], imported: 0, ignored: Math.max(0, cleanRows.length - 1),
      fatal: 'Não encontrei as colunas “Pergunta” e “Resposta correta” na primeira linha. Baixe o modelo formatado no botão “Baixar modelo de planilha” e use a aba Perguntas como base.'
    };
  }

  const cell = (row, field) => {
    const index = headers[field];
    return index === undefined ? '' : String(row[index] == null ? '' : row[index]).trim();
  };

  const banksByKey = new Map();
  let imported = 0;
  let ignored = 0;

  cleanRows.slice(1).forEach((row) => {
    const questionText = cell(row, 'pergunta');
    const answerText = cell(row, 'resposta_correta');
    if (!questionText || !answerText) { ignored++; return; }

    const typeKey = normalizeKey(cell(row, 'tipo'));
    const alternatives = ['alternativa_a', 'alternativa_b', 'alternativa_c', 'alternativa_d']
      .map((field, i) => ({ letter: 'ABCD'[i], text: cell(row, field) }))
      .filter((alt) => alt.text !== '');

    let type = 'multiple';
    if (/verdadeiro|falso|boolean|true|false/.test(typeKey) || typeKey === 'vf' || typeKey === 'v f') {
      type = 'boolean';
    } else if (!typeKey && alternatives.length === 0 && parseBooleanAnswer(answerText) !== null) {
      type = 'boolean';
    }

    let question = null;
    if (type === 'boolean') {
      const answer = parseBooleanAnswer(answerText);
      if (answer === null) { ignored++; return; }
      question = {
        question: questionText,
        type: 'boolean',
        options: ['Verdadeiro', 'Falso'],
        correctIndex: answer ? 0 : 1,
        explanation: cell(row, 'explicacao')
      };
    } else {
      if (alternatives.length < 2) { ignored++; return; }
      let correctPos = -1;
      const letter = answerText.trim().toUpperCase();
      if (/^[A-D]$/.test(letter)) {
        correctPos = alternatives.findIndex((alt) => alt.letter === letter);
      }
      if (correctPos === -1) {
        const wanted = normalizeKey(answerText);
        correctPos = alternatives.findIndex((alt) => normalizeKey(alt.text) === wanted);
      }
      if (correctPos === -1) { ignored++; return; }
      question = {
        question: questionText,
        type: 'multiple',
        options: alternatives.map((alt) => alt.text),
        correctIndex: correctPos,
        explanation: cell(row, 'explicacao')
      };
    }

    question = validateQuestion(question);
    if (!question) { ignored++; return; }

    const bankName = cell(row, 'banco') || opts.defaultBankName || cell(row, 'tema') || 'Banco do Google Sheets';
    const key = normalizeKey(bankName);
    if (!banksByKey.has(key)) {
      banksByKey.set(key, {
        id: (opts.idPrefix || 'sheets') + '-' + slugify(bankName),
        name: bankName,
        topic: cell(row, 'tema') || bankName,
        grade: cell(row, 'turma') || '',
        difficulty: normalizeDifficulty(cell(row, 'dificuldade')),
        origin: 'sheets',
        demo: false,
        questions: [],
        source: opts.source || null,
        connectionId: opts.connectionId || null,
        connectionOptOut: Boolean(opts.connectionOptOut),
        syncedAt: opts.now || null,
        _seen: new Set()
      });
    }
    const bank = banksByKey.get(key);
    if (!bank.topic && cell(row, 'tema')) bank.topic = cell(row, 'tema');
    if (!bank.grade && cell(row, 'turma')) bank.grade = cell(row, 'turma');

    const dedupeKey = normalizeKey(question.question);
    if (bank._seen.has(dedupeKey) || bank.questions.length >= maxPerBank) {
      ignored++;
      return;
    }
    bank._seen.add(dedupeKey);
    bank.questions.push(question);
    imported++;
  });

  const banks = Array.from(banksByKey.values())
    .filter((bank) => bank.questions.length > 0)
    .map((bank) => {
      const copy = Object.assign({}, bank);
      delete copy._seen;
      return copy;
    });

  return { banks, imported, ignored, fatal: null };
}

/* ============================================================
   Modelo de planilha formatado (.xlsx gerado no navegador)

   Um CSV não guarda largura de coluna nem formatação e, sem BOM,
   o Excel abre os acentos quebrados — assusta quem abre pela
   primeira vez. Por isso o botão "Baixar modelo de planilha"
   gera aqui um .xlsx de verdade (OOXML: ZIP sem compressão com
   as partes XML), sem biblioteca externa e sem arquivo binário
   no repositório. Funciona offline, pois é só JavaScript.

   A aba "Perguntas" vem primeiro (é a que o jogo lê por padrão)
   e a aba "Como usar" explica tudo em linguagem simples.
   Os cabeçalhos amigáveis ("Alternativa A", "Resposta correta",
   "Explicação"...) são aceitos pelo parser via HEADER_ALIASES,
   assim como os antigos (alternativa_a, resposta_correta...).
   ============================================================ */

const TEMPLATE_HEADERS = [
  'Banco', 'Tema', 'Turma', 'Dificuldade', 'Pergunta', 'Tipo',
  'Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D',
  'Resposta correta', 'Explicação'
];

const TEMPLATE_ROWS = [
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'cachorro' em inglês?", 'multipla_escolha', 'Dog', 'Cat', 'Bird', 'Fish', 'A', "Cachorro em inglês é 'dog'. Exemplo: It is a dog."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'gato' em inglês?", 'multipla_escolha', 'Horse', 'Cat', 'Cow', 'Duck', 'Cat', "Gato em inglês é 'cat'. Exemplo: It is a cat."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "'Horse' significa cavalo.", 'verdadeiro_falso', '', '', '', '', 'Verdadeiro', "Sim! 'Horse' é cavalo em inglês."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'vaca' em inglês?", 'multipla_escolha', 'Goat', 'Rabbit', 'Cow', 'Mouse', 'C', "Vaca em inglês é 'cow'."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'pato' em inglês?", 'multipla_escolha', 'Duck', 'Chicken', 'Frog', 'Snake', 'Duck', "Pato em inglês é 'duck'."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "'Mouse' significa elefante.", 'verdadeiro_falso', '', '', '', '', 'Falso', "Não: 'mouse' é rato. Elefante é 'elephant'."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'coelho' em inglês?", 'multipla_escolha', 'Bear', 'Wolf', 'Rabbit', 'Fox', 'C', "Coelho em inglês é 'rabbit'."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'leão' em inglês?", 'multipla_escolha', 'Tiger', 'Lion', 'Zebra', 'Giraffe', 'Lion', "Leão em inglês é 'lion', o rei da selva."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'maçã' em inglês?", 'multipla_escolha', 'Apple', 'Banana', 'Orange', 'Lemon', 'A', "Maçã em inglês é 'apple'."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'laranja' (a fruta) em inglês?", 'multipla_escolha', 'Grape', 'Orange', 'Peach', 'Pear', 'Orange', "Laranja em inglês é 'orange', igual ao nome da cor."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "'Banana' em inglês também é banana.", 'verdadeiro_falso', '', '', '', '', 'Verdadeiro', 'Isso mesmo: banana se escreve igual em inglês, só muda a pronúncia.'],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'morango' em inglês?", 'multipla_escolha', 'Cherry', 'Strawberry', 'Watermelon', 'Pineapple', 'B', "Morango em inglês é 'strawberry'."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'pão' em inglês?", 'multipla_escolha', 'Cake', 'Bread', 'Cheese', 'Butter', 'Bread', "Pão em inglês é 'bread'."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'leite' em inglês?", 'multipla_escolha', 'Water', 'Juice', 'Milk', 'Coffee', 'C', "Leite em inglês é 'milk'."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "'Egg' significa queijo.", 'verdadeiro_falso', '', '', '', '', 'Falso', "Não: 'egg' é ovo. Queijo é 'cheese'."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'uva' em inglês?", 'multipla_escolha', 'Grape', 'Lemon', 'Mango', 'Apple', 'Grape', "Uva em inglês é 'grape'."]
];

/* Linhas da aba "Como usar": [rótulo, texto]. A primeira é o título. */
const TEMPLATE_HELP_ROWS = [
  ['Como usar este modelo', ''],
  ['Para que serve', 'Esta planilha vira o banco de perguntas do jogo Cabo de Guerra das Palavras. Você preenche as perguntas aqui, envia para o Google Sheets uma vez e depois joga em sala até sem internet. Os exemplos da aba Perguntas podem ser editados ou apagados à vontade.'],
  ['Aba Perguntas', 'É a primeira aba e a que o jogo lê. Não apague a primeira linha (os nomes das colunas) e mantenha esta aba em primeiro lugar. Cada linha abaixo do cabeçalho é uma pergunta.'],
  ['Banco', 'Nome do conjunto de perguntas, por exemplo "Animais em inglês". Linhas com nomes diferentes nesta coluna viram bancos separados no jogo.'],
  ['Tema', 'Assunto da partida, por exemplo "Animais em inglês". Aparece como título quando o banco é jogado.'],
  ['Turma', 'Turma ou faixa etária, em texto livre (exemplo: 4º ao 5º ano). Pode deixar em branco.'],
  ['Dificuldade', 'Escolha na listinha: facil, medio ou dificil.'],
  ['Pergunta', 'O enunciado que aparece na tela. Esta coluna é obrigatória.'],
  ['Tipo', 'Escolha na listinha: multipla_escolha (com alternativas) ou verdadeiro_falso (a turma decide se a frase é verdadeira ou falsa).'],
  ['Alternativa A a D', 'As opções de resposta da múltipla escolha — preencha pelo menos duas. No verdadeiro/falso, deixe as quatro em branco.'],
  ['Resposta correta', 'Na múltipla escolha, a letra da alternativa certa (A, B, C ou D) ou o texto exato dela. No verdadeiro/falso, escreva Verdadeiro ou Falso. Esta coluna é obrigatória.'],
  ['Explicação', 'Frase curta mostrada depois da rodada, para revisar com a turma. Exemplo: "Cachorro em inglês é \'dog\'."'],
  ['Adicionar perguntas', 'É só continuar escrevendo nas linhas seguintes, uma pergunta por linha. As colunas Dificuldade, Tipo e Resposta correta têm listinha para escolher, mas você também pode digitar. Linhas em branco são ignoradas pelo jogo.'],
  ['Enviar para o Google Sheets', 'Opção 1: salve este arquivo e, no Google Drive, clique em Novo → Fazer upload, depois abra o arquivo e escolha abrir com o Planilhas Google. Opção 2: crie uma planilha nova no Google Sheets e use Arquivo → Importar para trazer este modelo.'],
  ['Compartilhar', 'Na planilha do Google Sheets, clique em Compartilhar e mude o acesso geral para "Qualquer pessoa com o link", na função Leitor. Sem isso o jogo não consegue baixar as perguntas.'],
  ['Conectar no jogo', 'Copie o link da planilha, volte ao jogo (com internet), cole o link em Configurações da planilha e clique em "Baixar e salvar para jogar offline". Deixe a sincronização automática ligada para as mudanças chegarem sozinhas quando houver internet.'],
  ['Atenção', 'Quem tiver o link da planilha consegue ver as perguntas e as respostas. Compartilhe só com quem deve ver e nunca coloque dados pessoais de alunos na planilha.']
];

function xmlEscape(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function utf8Bytes(text) {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text);
  const encoded = unescape(encodeURIComponent(text));
  const bytes = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
  return bytes;
}

const CRC32_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c;
  }
  return table;
})();

function crc32(bytes) {
  let crc = -1;
  for (let i = 0; i < bytes.length; i++) {
    crc = (crc >>> 8) ^ CRC32_TABLE[(crc ^ bytes[i]) & 0xFF];
  }
  return (crc ^ -1) >>> 0;
}

/* ZIP mínimo, sem compressão (método "stored"): suficiente para o XLSX. */
function zipStore(files) {
  const chunks = [];
  const central = [];
  let offset = 0;
  const dosDate = ((2024 - 1980) << 9) | (1 << 5) | 1; // 2024-01-01
  const dosTime = 0;

  function u16(value) { return [value & 0xFF, (value >>> 8) & 0xFF]; }
  function u32(value) {
    return [value & 0xFF, (value >>> 8) & 0xFF, (value >>> 16) & 0xFF, (value >>> 24) & 0xFF];
  }

  files.forEach((file) => {
    const nameBytes = utf8Bytes(file.name);
    const data = utf8Bytes(file.text);
    const crc = crc32(data);

    const local = new Uint8Array([].concat(
      u32(0x04034B50), u16(20), u16(0x0800), u16(0), u16(dosTime), u16(dosDate),
      u32(crc), u32(data.length), u32(data.length),
      u16(nameBytes.length), u16(0)
    ));
    chunks.push(local, nameBytes, data);

    const centralHeader = new Uint8Array([].concat(
      u32(0x02014B50), u16(20), u16(20), u16(0x0800), u16(0), u16(dosTime), u16(dosDate),
      u32(crc), u32(data.length), u32(data.length),
      u16(nameBytes.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset)
    ));
    central.push(centralHeader, nameBytes);
    offset += local.length + nameBytes.length + data.length;
  });

  let centralSize = 0;
  central.forEach((chunk) => { centralSize += chunk.length; });
  const end = new Uint8Array([].concat(
    u32(0x06054B50), u16(0), u16(0), u16(files.length), u16(files.length),
    u32(centralSize), u32(offset), u16(0)
  ));

  let total = offset + centralSize + end.length;
  const out = new Uint8Array(total);
  let pos = 0;
  chunks.concat(central, [end]).forEach((chunk) => {
    out.set(chunk, pos);
    pos += chunk.length;
  });
  return out;
}

function columnLetter(index) { // 0 -> A
  let letter = '';
  let n = index + 1;
  while (n > 0) {
    const rest = (n - 1) % 26;
    letter = String.fromCharCode(65 + rest) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

/* Índices de estilo (cellXfs em styles.xml):
   0 padrão · 1 cabeçalho · 2 texto · 3 texto alternado ·
   4 centralizado · 5 centralizado alternado ·
   6 título da ajuda · 7 rótulo da ajuda · 8 texto da ajuda */
function sheetCellXml(rowNumber, colIndex, value, styleIndex) {
  const ref = columnLetter(colIndex) + rowNumber;
  const style = styleIndex ? ' s="' + styleIndex + '"' : '';
  const text = String(value == null ? '' : value);
  if (text === '') return '<c r="' + ref + '"' + style + '/>';
  return '<c r="' + ref + '"' + style + ' t="inlineStr"><is><t xml:space="preserve">' +
    xmlEscape(text) + '</t></is></c>';
}

function templateQuestionsSheetXml() {
  const widths = [24, 24, 16, 14, 46, 20, 18, 18, 18, 18, 16, 48];
  const centeredCols = new Set([2, 3, 5, 10]); // Turma, Dificuldade, Tipo, Resposta
  const blankRows = 20; // linhas vazias já formatadas para continuar preenchendo
  const lastRow = 1 + TEMPLATE_ROWS.length + blankRows;

  let cols = '<cols>';
  widths.forEach((width, i) => {
    cols += '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + width + '" customWidth="1"/>';
  });
  cols += '</cols>';

  let rows = '<row r="1" ht="32" customHeight="1">' +
    TEMPLATE_HEADERS.map((header, i) => sheetCellXml(1, i, header, 1)).join('') + '</row>';

  TEMPLATE_ROWS.forEach((values, rowIndex) => {
    const rowNumber = rowIndex + 2;
    const alt = rowIndex % 2 === 1;
    const lines = Math.max(
      Math.ceil(String(values[4]).length / 44),
      Math.ceil(String(values[11]).length / 46),
      Math.ceil(String(values[0]).length / 22)
    );
    const height = Math.min(64, Math.max(34, lines * 15 + 10));
    rows += '<row r="' + rowNumber + '" ht="' + height + '" customHeight="1">' +
      values.map((value, colIndex) => sheetCellXml(
        rowNumber, colIndex, value,
        centeredCols.has(colIndex) ? (alt ? 5 : 4) : (alt ? 3 : 2)
      )).join('') + '</row>';
  });

  for (let i = 0; i < blankRows; i++) {
    const rowNumber = TEMPLATE_ROWS.length + 2 + i;
    const alt = (TEMPLATE_ROWS.length + i) % 2 === 1;
    rows += '<row r="' + rowNumber + '" ht="30" customHeight="1">' +
      TEMPLATE_HEADERS.map((unused, colIndex) => sheetCellXml(
        rowNumber, colIndex, '',
        centeredCols.has(colIndex) ? (alt ? 5 : 4) : (alt ? 3 : 2)
      )).join('') + '</row>';
  }

  const validations =
    '<dataValidations count="3">' +
    '<dataValidation type="list" allowBlank="1" showErrorMessage="0" ' +
    'promptTitle="Dificuldade" prompt="Escolha: facil, medio ou dificil." sqref="D2:D201">' +
    '<formula1>"facil,medio,dificil"</formula1></dataValidation>' +
    '<dataValidation type="list" allowBlank="1" showErrorMessage="0" ' +
    'promptTitle="Tipo" prompt="multipla_escolha usa as alternativas; verdadeiro_falso deixa as alternativas em branco." sqref="F2:F201">' +
    '<formula1>"multipla_escolha,verdadeiro_falso"</formula1></dataValidation>' +
    '<dataValidation type="list" allowBlank="1" showErrorMessage="0" ' +
    'promptTitle="Resposta correta" prompt="Letra da alternativa certa (A a D) ou Verdadeiro/Falso. Também pode escrever o texto exato da alternativa." sqref="K2:K201">' +
    '<formula1>"A,B,C,D,Verdadeiro,Falso"</formula1></dataValidation>' +
    '</dataValidations>';

  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    '<dimension ref="A1:L' + lastRow + '"/>' +
    '<sheetViews><sheetView workbookViewId="0">' +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
    '<selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' +
    '</sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="30"/>' +
    cols +
    '<sheetData>' + rows + '</sheetData>' +
    '<autoFilter ref="A1:L' + lastRow + '"/>' +
    validations +
    '<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
    '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
    '</worksheet>';
}

function templateHelpSheetXml() {
  let rows = '';
  TEMPLATE_HELP_ROWS.forEach((pair, index) => {
    const rowNumber = index + 1;
    if (index === 0) {
      rows += '<row r="1" ht="30" customHeight="1">' +
        sheetCellXml(1, 0, pair[0], 6) + sheetCellXml(1, 1, '', 6) + '</row>';
      return;
    }
    const lines = Math.max(1, Math.ceil(String(pair[1]).length / 92));
    const height = Math.max(32, lines * 15 + 12);
    rows += '<row r="' + rowNumber + '" ht="' + height + '" customHeight="1">' +
      sheetCellXml(rowNumber, 0, pair[0], 7) +
      sheetCellXml(rowNumber, 1, pair[1], 8) + '</row>';
  });

  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    '<dimension ref="A1:B' + TEMPLATE_HELP_ROWS.length + '"/>' +
    '<sheetViews><sheetView workbookViewId="0">' +
    '<selection activeCell="A1" sqref="A1"/></sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="30"/>' +
    '<cols><col min="1" max="1" width="28" customWidth="1"/>' +
    '<col min="2" max="2" width="96" customWidth="1"/></cols>' +
    '<sheetData>' + rows + '</sheetData>' +
    '<mergeCells count="1"><mergeCell ref="A1:B1"/></mergeCells>' +
    '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
    '<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>' +
    '</worksheet>';
}

function templateStylesXml() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="4">' +
    '<font><sz val="11"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><color rgb="FF1E3A5F"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="15"/><color rgb="FF1D4ED8"/><name val="Calibri"/></font>' +
    '</fonts>' +
    '<fills count="5">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FF2563EB"/><bgColor rgb="FF2563EB"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFEFF6FF"/><bgColor rgb="FFEFF6FF"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/><bgColor rgb="FFDBEAFE"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="2">' +
    '<border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border>' +
    '<left style="thin"><color rgb="FFD7E0EC"/></left>' +
    '<right style="thin"><color rgb="FFD7E0EC"/></right>' +
    '<top style="thin"><color rgb="FFD7E0EC"/></top>' +
    '<bottom style="thin"><color rgb="FFD7E0EC"/></bottom>' +
    '<diagonal/></border>' +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="9">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';
}

/* Gera os bytes do modelo .xlsx formatado (aba Perguntas + aba Como usar). */
function buildTemplateWorkbookBytes() {
  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    '</Types>';

  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
    '</Relationships>';

  const workbook =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<bookViews><workbookView activeTab="0"/></bookViews>' +
    '<sheets>' +
    '<sheet name="Perguntas" sheetId="1" r:id="rId1"/>' +
    '<sheet name="Como usar" sheetId="2" r:id="rId2"/>' +
    '</sheets>' +
    '<definedNames>' +
    '<definedName name="_xlnm.Print_Titles" localSheetId="0">Perguntas!$1:$1</definedName>' +
    '</definedNames>' +
    '</workbook>';

  const workbookRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '</Relationships>';

  const coreProps =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/">' +
    '<dc:title>Modelo de banco de perguntas — Cabo de Guerra das Palavras</dc:title>' +
    '<dc:creator>Cabo de Guerra das Palavras</dc:creator>' +
    '</cp:coreProperties>';

  const appProps =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' +
    '<Application>Cabo de Guerra das Palavras</Application>' +
    '</Properties>';

  return zipStore([
    { name: '[Content_Types].xml', text: contentTypes },
    { name: '_rels/.rels', text: rootRels },
    { name: 'xl/workbook.xml', text: workbook },
    { name: 'xl/_rels/workbook.xml.rels', text: workbookRels },
    { name: 'xl/worksheets/sheet1.xml', text: templateQuestionsSheetXml() },
    { name: 'xl/worksheets/sheet2.xml', text: templateHelpSheetXml() },
    { name: 'xl/styles.xml', text: templateStylesXml() },
    { name: 'docProps/core.xml', text: coreProps },
    { name: 'docProps/app.xml', text: appProps }
  ]);
}

/*
 * Versão CSV do mesmo modelo (alternativa): BOM UTF-8 + ponto e vírgula,
 * para o Excel em português abrir com acentos e colunas certos no clique
 * duplo. O arquivo modelo-banco-perguntas.csv do projeto tem este conteúdo.
 */
function buildTemplateCsvText() {
  const quote = (value) => {
    const text = String(value == null ? '' : value);
    return /[";,\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  const lines = [TEMPLATE_HEADERS].concat(TEMPLATE_ROWS)
    .map((row) => row.map(quote).join(';'));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

/*
 * Aceita: link comum do Sheets, link com gid, ID puro da planilha
 * ou link CSV já publicado (output=csv / tqx=out:csv / .csv).
 */
function extractSheetInfo(input, sheetName) {
  const raw = String(input == null ? '' : input).trim();
  const cleanSheetName = String(sheetName || '').trim();
  if (!raw) {
    const err = new Error('Cole o link da planilha do Google Sheets (ou o ID dela).');
    err.code = 'INVALID_SHEET_LINK';
    throw err;
  }

  if (/^https?:\/\//i.test(raw) &&
      (/output=csv/i.test(raw) || /tqx=out(?::|%3a)csv/i.test(raw) || /\.csv($|\?)/i.test(raw))) {
    return { kind: 'csv', url: raw, sheetName: cleanSheetName, original: raw };
  }

  if (/^[A-Za-z0-9_-]{20,}$/.test(raw)) {
    return { kind: 'sheet', id: raw, gid: '', sheetName: cleanSheetName, original: raw };
  }

  let url = null;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw);
  } catch (e) { url = null; }

  if (url) {
    const published = url.pathname.match(/\/spreadsheets\/d\/e\/([^/]+)/);
    if (published) {
      const csvUrl = url.origin + '/spreadsheets/d/e/' + published[1] + '/pub?output=csv';
      return { kind: 'csv', url: csvUrl, sheetName: cleanSheetName, original: raw };
    }
    const match = url.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
    if (match && match[1] !== 'e') {
      let gid = url.searchParams.get('gid') || '';
      if (!gid && url.hash) {
        const hashMatch = url.hash.match(/gid=([0-9]+)/);
        if (hashMatch) gid = hashMatch[1];
      }
      return { kind: 'sheet', id: match[1], gid, sheetName: cleanSheetName, original: raw };
    }
  }

  const err = new Error('Esse link não parece ser de uma planilha do Google Sheets. Copie o link pelo botão Compartilhar da planilha e cole aqui.');
  err.code = 'INVALID_SHEET_LINK';
  throw err;
}

function addCacheBust(url, value) {
  const text = String(url || '');
  if (!text || value === undefined || value === null || value === '') return text;
  const separator = text.includes('?') ? '&' : '?';
  return text + separator + '_cb=' + encodeURIComponent(String(value));
}

function buildSheetCsvUrl(info, cacheBust) {
  if (!info) return '';
  if (info.kind === 'csv') return addCacheBust(info.url, cacheBust);
  const base = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(info.id) + '/gviz/tq?tqx=out:csv';
  let url = base;
  if (info.sheetName) url = base + '&sheet=' + encodeURIComponent(info.sheetName);
  else if (info.gid) url = base + '&gid=' + encodeURIComponent(info.gid);
  return addCacheBust(url, cacheBust);
}

function looksLikeLoginHtml(text) {
  const sample = String(text || '').trim().slice(0, 4000).toLowerCase();
  return sample.startsWith('<!doctype html') || sample.startsWith('<html') ||
    sample.includes('accounts.google.com') || sample.includes('servicelogin') ||
    sample.includes('sign in - google accounts');
}

async function fetchSheetCsv(info, fetchImpl, options) {
  const opts = options || {};
  const doFetch = fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
  if (!doFetch) {
    const err = new Error('Este navegador não conseguiu baixar a planilha.');
    err.code = 'SHEET_FETCH_UNSUPPORTED';
    throw err;
  }
  const cacheBust = opts.cacheBust === undefined ? Date.now() : opts.cacheBust;
  const url = buildSheetCsvUrl(info, cacheBust);
  let response;
  try {
    response = await doFetch(url, { headers: { Accept: 'text/csv' }, cache: 'no-store' });
  } catch (e) {
    const err = new Error('Não consegui baixar a planilha. Confira sua conexão com a internet e tente de novo.');
    err.code = 'SHEET_NETWORK_ERROR';
    throw err;
  }

  const responseUrl = String((response && response.url) || '');
  if (responseUrl.includes('accounts.google.com')) {
    const err = new Error('A planilha não está compartilhada publicamente. No Google Sheets, clique em Compartilhar e mude para “Qualquer pessoa com o link” (Leitor), depois tente de novo.');
    err.code = 'SHEET_NOT_PUBLIC';
    throw err;
  }

  if (!response || !response.ok) {
    const status = response ? response.status : 0;
    let message;
    if (status === 401 || status === 403) {
      message = 'A planilha não está compartilhada publicamente. No Google Sheets, clique em Compartilhar e mude para “Qualquer pessoa com o link” (Leitor), depois tente de novo.';
    } else if (status === 404) {
      message = 'Planilha não encontrada. Confira se o link está completo e correto.';
    } else if (status === 400) {
      message = 'O Google recusou o pedido. Confira o nome da aba (se você informou um) e se a planilha está compartilhada como “Qualquer pessoa com o link”.';
    } else {
      message = 'O Google respondeu com erro' + (status ? ' (' + status + ')' : '') + ' ao baixar a planilha. Tente de novo em instantes.';
    }
    const err = new Error(message);
    err.code = 'SHEET_HTTP_' + status;
    throw err;
  }

  const text = await response.text();
  if (looksLikeLoginHtml(text)) {
    const err = new Error('A planilha não está compartilhada publicamente. No Google Sheets, clique em Compartilhar e mude para “Qualquer pessoa com o link” (Leitor), depois tente de novo.');
    err.code = 'SHEET_NOT_PUBLIC';
    throw err;
  }
  if (!String(text || '').trim()) {
    const err = new Error('A aba baixada está vazia. Confira se você escolheu a aba certa da planilha.');
    err.code = 'SHEET_EMPTY';
    throw err;
  }
  return text;
}

/* ---------- planilhas conectadas / sincronização automática ---------- */

function cleanText(value, maxLength) {
  return String(value == null ? '' : value).trim().slice(0, maxLength || 200);
}

function validIsoOrNull(value) {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

function normalizeSheetSource(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = raw.kind === 'csv' ? 'csv' : 'sheet';
  const source = {
    kind,
    id: cleanText(raw.id, 200),
    gid: cleanText(raw.gid, 40),
    sheetName: cleanText(raw.sheetName, 80),
    url: cleanText(raw.url, 2000),
    original: cleanText(raw.original, 2000)
  };
  if (kind === 'csv') {
    if (!/^https?:\/\//i.test(source.url)) return null;
    source.id = '';
    source.gid = '';
  } else if (!source.id) {
    return null;
  }
  return source;
}

function connectionKeyFromSource(rawSource) {
  const source = normalizeSheetSource(rawSource);
  if (!source) return '';
  if (source.kind === 'csv') {
    let normalizedUrl = source.url;
    try {
      const url = new URL(source.url);
      url.searchParams.delete('_cb');
      normalizedUrl = url.toString();
    } catch (e) { /* mantém o texto original */ }
    return 'csv:' + normalizedUrl;
  }
  const tab = source.sheetName
    ? 'name:' + source.sheetName.trim().toLowerCase()
    : (source.gid ? 'gid:' + source.gid : 'first');
  return 'sheet:' + source.id + ':' + tab;
}

function sheetOpenUrl(rawSource) {
  const source = normalizeSheetSource(rawSource);
  if (!source) return '';
  if (/^https?:\/\//i.test(source.original)) return source.original;
  if (source.kind === 'sheet' && source.id) {
    return 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(source.id) + '/edit' +
      (source.gid ? '#gid=' + encodeURIComponent(source.gid) : '');
  }
  return /^https?:\/\//i.test(source.url) ? source.url : '';
}

function validateConnection(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const source = normalizeSheetSource(raw.source);
  if (!source) return null;
  const id = connectionKeyFromSource(source);
  if (!id) return null;
  const uniqueStrings = (values, maxLength) => Array.from(new Set(
    (Array.isArray(values) ? values : [])
      .map((value) => cleanText(value, maxLength))
      .filter(Boolean)
  )).slice(0, 40);
  return {
    id,
    source,
    defaultBankName: cleanText(raw.defaultBankName, 80),
    autoSync: raw.autoSync !== false,
    isDefault: Boolean(raw.isDefault),
    lastSyncAt: validIsoOrNull(raw.lastSyncAt),
    lastCheckedAt: validIsoOrNull(raw.lastCheckedAt),
    lastAttemptAt: validIsoOrNull(raw.lastAttemptAt),
    lastError: cleanText(raw.lastError, 300),
    lastHash: cleanText(raw.lastHash, 120),
    bankIds: uniqueStrings(raw.bankIds, 160),
    bankNames: uniqueStrings(raw.bankNames, 120)
  };
}

function normalizeConnections(list, maxConnections) {
  const byId = new Map();
  (Array.isArray(list) ? list : []).forEach((raw) => {
    const connection = validateConnection(raw);
    if (!connection) return;
    if (!byId.has(connection.id)) {
      byId.set(connection.id, connection);
      return;
    }
    const existing = byId.get(connection.id);
    existing.autoSync = existing.autoSync || connection.autoSync;
    existing.isDefault = existing.isDefault || connection.isDefault;
    existing.defaultBankName = existing.defaultBankName || connection.defaultBankName;
    existing.lastSyncAt = [existing.lastSyncAt, connection.lastSyncAt].filter(Boolean).sort().pop() || null;
    existing.lastCheckedAt = [existing.lastCheckedAt, connection.lastCheckedAt].filter(Boolean).sort().pop() || null;
    existing.lastAttemptAt = [existing.lastAttemptAt, connection.lastAttemptAt].filter(Boolean).sort().pop() || null;
    existing.lastHash = connection.lastHash || existing.lastHash;
    existing.lastError = connection.lastError || existing.lastError;
    existing.bankIds = Array.from(new Set(existing.bankIds.concat(connection.bankIds))).slice(0, 40);
    existing.bankNames = Array.from(new Set(existing.bankNames.concat(connection.bankNames))).slice(0, 40);
  });

  const connections = Array.from(byId.values()).slice(0, maxConnections || 20);
  if (connections.length) {
    let defaultSeen = false;
    connections.forEach((connection) => {
      if (connection.isDefault && !defaultSeen) defaultSeen = true;
      else connection.isDefault = false;
    });
    if (!defaultSeen) connections[0].isDefault = true;
  }
  return connections;
}

function getDefaultConnection(list) {
  const connections = normalizeConnections(list);
  return connections.find((connection) => connection.isDefault) || connections[0] || null;
}

function setDefaultConnection(list, connectionId) {
  const connections = normalizeConnections(list);
  if (!connections.some((connection) => connection.id === connectionId)) return connections;
  return connections.map((connection) => Object.assign({}, connection, {
    isDefault: connection.id === connectionId
  }));
}

function hashCsvContent(text) {
  const input = String(text == null ? '' : text);
  let fnv = 0x811c9dc5;
  let djb = 5381;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    fnv ^= code;
    fnv = Math.imul(fnv, 0x01000193);
    djb = Math.imul(djb, 33) ^ code;
  }
  return input.length.toString(36) + '-' +
    (fnv >>> 0).toString(16).padStart(8, '0') +
    (djb >>> 0).toString(16).padStart(8, '0');
}

function banksForConnection(banks, connectionId) {
  return (Array.isArray(banks) ? banks : []).filter((bank) => {
    if (!bank || bank.origin !== 'sheets') return false;
    if (bank.connectionId) return bank.connectionId === connectionId;
    return Boolean(bank.source) && connectionKeyFromSource(bank.source) === connectionId;
  });
}

function canonicalBanksSignature(banks) {
  const canonical = (Array.isArray(banks) ? banks : [])
    .map((bank) => ({
      name: bank.name || '',
      topic: bank.topic || '',
      grade: bank.grade || '',
      difficulty: bank.difficulty || '',
      questions: (bank.questions || []).map((q) => ({
        question: q.question,
        type: q.type,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation || ''
      }))
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return JSON.stringify(canonical);
}

function replaceBanksFromSource(existingBanks, newBanks, connectionId) {
  const kept = (Array.isArray(existingBanks) ? existingBanks : []).filter((bank) => {
    if (!bank || bank.origin !== 'sheets') return true;
    if (bank.connectionId) return bank.connectionId !== connectionId;
    return !(bank.source && connectionKeyFromSource(bank.source) === connectionId);
  });
  return (Array.isArray(newBanks) ? newBanks : []).concat(kept);
}

function migrateConnectionsFromBanks(banks, existingConnections, nowIso, maxConnections) {
  const originalBanks = Array.isArray(banks) ? banks : [];
  let connections = normalizeConnections(existingConnections, maxConnections);
  const updatedBanks = originalBanks.map((bank) => Object.assign({}, bank));
  let changed = JSON.stringify(connections) !== JSON.stringify(existingConnections || []);

  const groups = new Map();
  updatedBanks.forEach((bank) => {
    if (!bank || bank.origin !== 'sheets' || bank.connectionOptOut) return;
    const source = normalizeSheetSource(bank.source);
    if (!source) return;
    const key = bank.connectionId && connections.some((c) => c.id === bank.connectionId)
      ? bank.connectionId
      : connectionKeyFromSource(source);
    if (!groups.has(key)) groups.set(key, { source, banks: [] });
    groups.get(key).banks.push(bank);
  });

  groups.forEach((group, key) => {
    let connection = connections.find((c) => c.id === key);
    if (!connection) {
      const syncTimes = group.banks.map((b) => validIsoOrNull(b.syncedAt)).filter(Boolean).sort();
      connection = validateConnection({
        id: key,
        source: group.source,
        defaultBankName: group.banks[0] ? group.banks[0].name : '',
        autoSync: true,
        isDefault: connections.length === 0,
        lastSyncAt: syncTimes[syncTimes.length - 1] || null,
        lastCheckedAt: syncTimes[syncTimes.length - 1] || null,
        lastAttemptAt: syncTimes[syncTimes.length - 1] || null,
        lastError: '',
        lastHash: '',
        bankIds: group.banks.map((b) => b.id),
        bankNames: group.banks.map((b) => b.name)
      });
      connections.push(connection);
      changed = true;
    } else {
      const bankIds = Array.from(new Set(connection.bankIds.concat(group.banks.map((b) => b.id))));
      const bankNames = group.banks.map((b) => b.name).filter(Boolean);
      if (JSON.stringify(bankIds) !== JSON.stringify(connection.bankIds) ||
          JSON.stringify(bankNames) !== JSON.stringify(connection.bankNames)) {
        connection.bankIds = bankIds.slice(0, 40);
        connection.bankNames = Array.from(new Set(bankNames)).slice(0, 40);
        changed = true;
      }
    }
    group.banks.forEach((bank) => {
      if (bank.connectionId !== key || bank.connectionOptOut) {
        bank.connectionId = key;
        bank.connectionOptOut = false;
        changed = true;
      }
    });
  });

  connections = normalizeConnections(connections, maxConnections);
  return { connections, banks: updatedBanks, changed };
}

function disconnectConnectionData(connections, banks, connectionId) {
  const current = normalizeConnections(connections);
  const removed = current.find((connection) => connection.id === connectionId) || null;
  let remaining = current.filter((connection) => connection.id !== connectionId);
  if (removed && removed.isDefault && remaining.length) {
    remaining = remaining.map((connection, index) => Object.assign({}, connection, {
      isDefault: index === 0
    }));
  }
  const updatedBanks = (Array.isArray(banks) ? banks : []).map((bank) => {
    if (!bank || bank.origin !== 'sheets') return bank;
    const belongs = bank.connectionId === connectionId ||
      (!bank.connectionId && bank.source && connectionKeyFromSource(bank.source) === connectionId);
    if (!belongs) return bank;
    return Object.assign({}, bank, {
      source: null,
      connectionId: null,
      connectionOptOut: true
    });
  });
  return { connections: normalizeConnections(remaining), banks: updatedBanks, removed };
}

function setConnectionAutoSyncData(connections, connectionId, autoSync) {
  return normalizeConnections(connections).map((connection) => (
    connection.id === connectionId
      ? Object.assign({}, connection, { autoSync: Boolean(autoSync) })
      : connection
  ));
}

function shouldSyncConnection(connection, options) {
  const opts = options || {};
  if (!connection) return { ok: false, reason: 'not-found' };
  if (opts.online === false) return { ok: false, reason: 'offline' };
  if (opts.inGame) return { ok: false, reason: 'in-game' };
  if (!opts.manual && !connection.autoSync) return { ok: false, reason: 'paused' };
  if (!opts.manual && connection.lastAttemptAt) {
    const elapsed = Number(opts.nowMs || Date.now()) - Date.parse(connection.lastAttemptAt);
    if (elapsed >= 0 && elapsed < (opts.minIntervalMs || 60000)) {
      return { ok: false, reason: 'too-soon' };
    }
  }
  return { ok: true, reason: '' };
}

function sheetIdPrefix(source) {
  const normalized = normalizeSheetSource(source) || {};
  return 'sheets-' + hashString(normalized.id || normalized.url || normalized.original || 'planilha');
}

function parseSheetCsvToBanks(csvText, info, defaultBankName, nowIso, connectionId, connectionOptOut) {
  const source = normalizeSheetSource({
    kind: info && info.kind,
    id: info && info.id,
    gid: info && info.gid,
    sheetName: info && info.sheetName,
    url: info && info.kind === 'csv' ? info.url : '',
    original: info && info.original
  });
  const result = rowsToBanks(parseCsv(csvText), {
    defaultBankName: cleanText(defaultBankName, 80),
    idPrefix: sheetIdPrefix(source || info),
    source,
    connectionId: connectionId || null,
    connectionOptOut: Boolean(connectionOptOut),
    now: nowIso,
    maxQuestionsPerBank: 200
  });
  return { source, result };
}

async function syncConnectionData(args) {
  const connection = validateConnection(args && args.connection);
  const banks = Array.isArray(args && args.banks) ? args.banks : [];
  const nowIso = validIsoOrNull(args && args.nowIso) || new Date().toISOString();
  const nowMs = Date.parse(nowIso);
  if (!connection) {
    return { ok: false, skipped: true, reason: 'not-found', changed: false, connection: null, banks };
  }

  const decision = shouldSyncConnection(connection, {
    manual: Boolean(args.manual),
    online: args.online,
    inGame: Boolean(args.inGame),
    nowMs,
    minIntervalMs: args.minIntervalMs
  });
  if (!decision.ok) {
    return { ok: false, skipped: true, reason: decision.reason, changed: false, connection, banks };
  }

  const candidate = Object.assign({}, connection, { lastAttemptAt: nowIso });
  try {
    const csvText = await fetchSheetCsv(connection.source, args.fetchImpl, {
      cacheBust: args.cacheBust === undefined ? nowMs : args.cacheBust
    });
    const hash = hashCsvContent(csvText);
    const oldBanks = banksForConnection(banks, connection.id);
    const existingIds = new Set(banks.map((bank) => bank && bank.id));
    const missingBank = connection.bankIds.some((id) => !existingIds.has(id));

    if (connection.lastHash && hash === connection.lastHash && !missingBank) {
      candidate.lastCheckedAt = nowIso;
      candidate.lastError = '';
      return { ok: true, skipped: false, changed: false, connection: candidate, banks, hash };
    }

    const parsed = parseSheetCsvToBanks(
      csvText,
      connection.source,
      connection.defaultBankName,
      nowIso,
      connection.id,
      false
    );
    const result = parsed.result;
    if (result.fatal) {
      const err = new Error(result.fatal);
      err.code = 'SHEET_INVALID_FORMAT';
      throw err;
    }
    if (!result.banks.length || result.imported === 0) {
      const err = new Error('Não encontrei nenhuma pergunta válida nessa aba. Confira as colunas do modelo formatado: Pergunta, Alternativas, Resposta correta e Explicação.');
      err.code = 'SHEET_NO_VALID_QUESTIONS';
      throw err;
    }

    candidate.lastHash = hash;
    candidate.lastCheckedAt = nowIso;
    candidate.lastError = '';
    candidate.bankIds = result.banks.map((bank) => bank.id);
    candidate.bankNames = result.banks.map((bank) => bank.name);

    if (oldBanks.length &&
        canonicalBanksSignature(oldBanks) === canonicalBanksSignature(result.banks)) {
      return { ok: true, skipped: false, changed: false, connection: candidate, banks, hash, result };
    }

    const merged = replaceBanksFromSource(banks, result.banks, connection.id);
    const maxImported = args.maxImportedBanks || 40;
    if (merged.length > maxImported) {
      const err = new Error('Limite de ' + maxImported + ' bancos salvos atingido. Apague um banco antigo e tente de novo.');
      err.code = 'BANKS_LIMIT';
      throw err;
    }
    candidate.lastSyncAt = nowIso;
    return { ok: true, skipped: false, changed: true, connection: candidate, banks: merged, hash, result };
  } catch (err) {
    candidate.lastCheckedAt = nowIso;
    candidate.lastError = cleanText(
      err && err.message ? err.message : 'Não consegui sincronizar a planilha.',
      300
    );
    return {
      ok: false,
      skipped: false,
      changed: false,
      connection: candidate,
      banks,
      error: candidate.lastError,
      code: err && err.code ? err.code : 'SHEET_SYNC_ERROR'
    };
  }
}

function createSheetSyncCoordinator(deps) {
  const inFlight = new Map();
  const syncingIds = new Set();
  let autoRunning = null;
  let pendingAutoSync = false;
  let sessionAutoAnnounced = false;
  let lastAutoAttemptAt = 0;

  function nowIso() {
    const value = deps.nowFn ? deps.nowFn() : new Date();
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'number') return new Date(value).toISOString();
    return validIsoOrNull(value) || new Date().toISOString();
  }

  function saveResult(result, fallbackError) {
    if (result && typeof result === 'object' && 'ok' in result) return result;
    return { ok: true };
  }

  function syncOne(connectionId, options) {
    const opts = options || {};
    if (inFlight.has(connectionId)) return inFlight.get(connectionId);

    syncingIds.add(connectionId);
    const promise = (async () => {
      try {
        const connections = normalizeConnections(deps.loadConnections(), deps.maxConnections);
        const connection = connections.find((c) => c.id === connectionId);
        if (!connection) {
          return { ok: false, skipped: true, reason: 'not-found', changed: false };
        }
        const attemptIso = nowIso();
        if (!opts.manual) lastAutoAttemptAt = Date.parse(attemptIso);
        if (deps.onChange) deps.onChange({ type: 'start', connectionId });

        const banks = deps.loadBanks();
        const result = await syncConnectionData({
          connection,
          banks,
          fetchImpl: deps.fetchImpl,
          nowIso: attemptIso,
          manual: Boolean(opts.manual),
          online: deps.isOnline ? deps.isOnline() : true,
          inGame: deps.isGameActive ? deps.isGameActive() : false,
          minIntervalMs: deps.minAutoIntervalMs,
          maxImportedBanks: deps.maxImportedBanks
        });

        if (result.skipped) {
          if (result.reason === 'in-game' && !opts.manual) pendingAutoSync = true;
          return result;
        }

        let finalResult = result;
        if (result.changed) {
          const savedBanks = saveResult(
            deps.saveBanks(result.banks),
            'Não consegui salvar os bancos neste aparelho.'
          );
          if (!savedBanks.ok) {
            const errorConnection = Object.assign({}, connection, {
              lastAttemptAt: attemptIso,
              lastCheckedAt: attemptIso,
              lastError: cleanText(savedBanks.error || 'Não consegui salvar os bancos neste aparelho.', 300)
            });
            const updated = connections.map((c) => c.id === connectionId ? errorConnection : c);
            deps.saveConnections(updated);
            finalResult = {
              ok: false,
              skipped: false,
              changed: false,
              connection: errorConnection,
              banks,
              error: errorConnection.lastError,
              code: 'BANKS_STORAGE_ERROR'
            };
            if (deps.onChange) deps.onChange({ type: 'finish', connectionId, result: finalResult });
            return finalResult;
          }
          if (Array.isArray(savedBanks.banks)) finalResult = Object.assign({}, result, { banks: savedBanks.banks });
        }

        const updatedConnections = connections.map((c) =>
          c.id === connectionId ? finalResult.connection : c);
        const savedConnections = saveResult(
          deps.saveConnections(updatedConnections),
          'Não consegui salvar o registro da planilha conectada neste aparelho.'
        );
        if (!savedConnections.ok) {
          finalResult = Object.assign({}, finalResult, {
            storageWarning: savedConnections.error ||
              'Não consegui salvar o registro da planilha conectada neste aparelho.'
          });
        }
        if (deps.onChange) deps.onChange({ type: 'finish', connectionId, result: finalResult });
        return finalResult;
      } catch (err) {
        const result = {
          ok: false,
          skipped: false,
          changed: false,
          error: cleanText(err && err.message ? err.message : 'Não consegui sincronizar a planilha.', 300)
        };
        if (deps.onChange) deps.onChange({ type: 'finish', connectionId, result });
        return result;
      } finally {
        syncingIds.delete(connectionId);
        inFlight.delete(connectionId);
        if (deps.onChange) deps.onChange({ type: 'settled', connectionId });
      }
    })();

    inFlight.set(connectionId, promise);
    return promise;
  }

  async function syncAllAuto(reason) {
    if (autoRunning) return autoRunning;
    if (deps.isGameActive && deps.isGameActive()) {
      pendingAutoSync = true;
      return { deferred: true, reason: 'in-game', results: [] };
    }
    if (deps.isOnline && !deps.isOnline()) {
      return { deferred: false, reason: 'offline', results: [] };
    }
    pendingAutoSync = false;
    autoRunning = (async () => {
      const connections = normalizeConnections(deps.loadConnections(), deps.maxConnections)
        .filter((connection) => connection.autoSync);
      const results = [];
      for (const connection of connections) {
        // Sequencial de propósito: evita escritas simultâneas no localStorage.
        results.push(await syncOne(connection.id, { manual: false, reason }));
      }
      const summary = {
        reason: reason || 'auto',
        results,
        successCount: results.filter((r) => r.ok).length,
        failureCount: results.filter((r) => !r.ok && !r.skipped).length,
        changedCount: results.filter((r) => r.ok && r.changed).length,
        firstSession: false
      };
      if ((summary.changedCount > 0 || summary.successCount > 0) && !sessionAutoAnnounced) {
        summary.firstSession = summary.changedCount === 0;
        sessionAutoAnnounced = true;
      }
      if ((summary.changedCount > 0 || summary.firstSession) && deps.onAutoSummary) {
        deps.onAutoSummary(summary);
      }
      return summary;
    })();
    try {
      return await autoRunning;
    } finally {
      autoRunning = null;
    }
  }

  return {
    syncOne,
    syncAllAuto,
    flushPending: () => pendingAutoSync ? syncAllAuto('return-to-setup') : Promise.resolve(null),
    isSyncing: (connectionId) => syncingIds.has(connectionId),
    anySyncing: () => syncingIds.size > 0,
    hasPending: () => pendingAutoSync,
    lastAutoAttemptAt: () => lastAutoAttemptAt
  };
}

/* __PURE_END__ */

/* ---------------- bancos salvos neste aparelho ---------------- */

function validateBank(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const questions = (Array.isArray(raw.questions) ? raw.questions : [])
    .map(validateQuestion)
    .filter(Boolean)
    .slice(0, MAX_QUESTIONS_PER_BANK);
  if (!questions.length) return null;
  const name = String(raw.name || raw.topic || 'Banco sem nome').trim().slice(0, 120) || 'Banco sem nome';
  return {
    id: String(raw.id || ('banco-' + hashString(name))),
    name,
    topic: String(raw.topic || name).trim().slice(0, 160),
    grade: String(raw.grade || '').trim().slice(0, 80),
    difficulty: normalizeDifficulty(raw.difficulty),
    origin: raw.origin === 'ia' ? 'ia' : 'sheets',
    demo: false,
    questions,
    sources: Array.isArray(raw.sources) ? raw.sources : [],
    source: normalizeSheetSource(raw.source),
    connectionId: cleanText(raw.connectionId, 500) || null,
    connectionOptOut: Boolean(raw.connectionOptOut),
    syncedAt: validIsoOrNull(raw.syncedAt) || validIsoOrNull(raw.createdAt),
    createdAt: validIsoOrNull(raw.createdAt)
  };
}

function loadImportedBanks() {
  try {
    const raw = localStorage.getItem(BANKS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.map(validateBank).filter(Boolean) : [];
  } catch (e) { return []; }
}

function saveImportedBanks(banks) {
  const clean = (banks || []).map(validateBank).filter(Boolean).slice(0, MAX_IMPORTED_BANKS);
  let serialized;
  try {
    serialized = JSON.stringify(clean);
  } catch (e) {
    return { ok: false, error: 'Não consegui preparar os bancos para salvar neste aparelho.' };
  }
  if (serialized.length > MAX_BANKS_STORAGE_CHARS) {
    return { ok: false, error: 'Os bancos ficaram grandes demais para o armazenamento deste navegador. Apague um banco antigo e tente de novo.' };
  }
  try {
    localStorage.setItem(BANKS_KEY, serialized);
    return { ok: true, banks: clean };
  } catch (e) {
    return { ok: false, error: 'Não consegui salvar neste aparelho (armazenamento cheio ou bloqueado). Apague bancos antigos ou libere espaço e tente de novo.' };
  }
}

/* ---------------- planilhas conectadas neste aparelho ---------------- */

let connectionsCache = null;
let connectionsStorageError = '';

function saveConnections(list) {
  const clean = normalizeConnections(list, MAX_CONNECTIONS);
  connectionsCache = clean;
  let serialized;
  try {
    serialized = JSON.stringify(clean);
  } catch (e) {
    connectionsStorageError = 'Não consegui preparar o registro das planilhas conectadas para salvar neste aparelho.';
    return { ok: false, error: connectionsStorageError, connections: clean };
  }
  if (serialized.length > 500000) {
    connectionsStorageError = 'O registro das planilhas conectadas ficou grande demais para este navegador. Desconecte uma planilha antiga e tente de novo.';
    return { ok: false, error: connectionsStorageError, connections: clean };
  }
  try {
    localStorage.setItem(CONNECTIONS_KEY, serialized);
    connectionsStorageError = '';
    return { ok: true, connections: clean };
  } catch (e) {
    connectionsStorageError = 'Não consegui salvar o registro das planilhas conectadas neste aparelho (armazenamento cheio ou bloqueado). Os bancos já baixados continuam jogáveis offline nesta sessão.';
    return { ok: false, error: connectionsStorageError, connections: clean };
  }
}

function loadConnections() {
  if (connectionsCache) return connectionsCache;
  let stored = [];
  try {
    const raw = localStorage.getItem(CONNECTIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    stored = Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    stored = [];
    connectionsStorageError = 'Não consegui ler o registro das planilhas conectadas deste aparelho. Os bancos já baixados continuam jogáveis offline.';
  }

  const banks = loadImportedBanks();
  const migration = migrateConnectionsFromBanks(
    banks,
    stored,
    new Date().toISOString(),
    MAX_CONNECTIONS
  );
  connectionsCache = migration.connections;

  if (migration.changed) {
    const banksChanged = JSON.stringify(migration.banks) !== JSON.stringify(banks);
    if (banksChanged) {
      const savedBanks = saveImportedBanks(migration.banks);
      if (!savedBanks.ok) connectionsStorageError = savedBanks.error;
    }
    const savedConnections = saveConnections(migration.connections);
    if (!savedConnections.ok && !connectionsStorageError) {
      connectionsStorageError = savedConnections.error;
    }
  }
  return connectionsCache;
}

function isGameActive() {
  return !els.gameScreen.hidden || !els.endScreen.hidden;
}

function setConnectionStatus(text, kind) {
  if (!els.connectionStatus) return;
  els.connectionStatus.textContent = text || '';
  els.connectionStatus.className = 'status' + (kind ? ' ' + kind : '');
}

const sheetSync = createSheetSyncCoordinator({
  loadConnections,
  saveConnections,
  loadBanks: loadImportedBanks,
  saveBanks: saveImportedBanks,
  nowFn: () => new Date(),
  isOnline: () => navigator.onLine,
  isGameActive,
  minAutoIntervalMs: MIN_AUTO_SYNC_INTERVAL_MS,
  maxImportedBanks: MAX_IMPORTED_BANKS,
  maxConnections: MAX_CONNECTIONS,
  onChange: () => {
    renderBanks();
    renderConnections();
  },
  onAutoSummary: (summary) => {
    if (summary.changedCount > 0) {
      const text = summary.changedCount === 1
        ? 'Planilha sincronizada automaticamente: os bancos offline foram atualizados.'
        : summary.changedCount + ' planilhas sincronizadas automaticamente: os bancos offline foram atualizados.';
      setBankStatus(text);
      setConnectionStatus(text);
    } else if (summary.firstSession) {
      const text = 'Planilha conectada verificada: os bancos offline já estão atualizados.';
      setConnectionStatus(text);
    }
  }
});

function connectionDisplayName(connection) {
  if (connection.bankNames && connection.bankNames.length) {
    return connection.bankNames.join(', ');
  }
  if (connection.defaultBankName) return connection.defaultBankName;
  if (connection.source && connection.source.sheetName) {
    return 'Planilha do Google Sheets — aba ' + connection.source.sheetName;
  }
  return 'Planilha do Google Sheets';
}

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString('pt-BR') : '';
}

async function syncConnectionManually(connection) {
  if (!navigator.onLine) {
    setConnectionStatus('Você está offline. A sincronização roda sozinha quando a internet voltar; os bancos já baixados continuam jogáveis.', 'error');
    return;
  }
  setConnectionStatus('Sincronizando “' + connectionDisplayName(connection) + '” com o Google Sheets…', 'loading');
  const result = await sheetSync.syncOne(connection.id, { manual: true });
  if (result.ok && result.changed) {
    setConnectionStatus('Pronto! A planilha foi sincronizada e os bancos offline foram atualizados.');
    setBankStatus('Bancos atualizados a partir do Google Sheets.');
  } else if (result.ok) {
    setConnectionStatus('Tudo atualizado: a planilha não mudou desde a última sincronização.');
  } else if (result.skipped && result.reason === 'in-game') {
    setConnectionStatus('A sincronização foi adiada para não interromper a partida. Ela roda ao voltar à tela inicial.', 'error');
  } else {
    setConnectionStatus(
      (result.error || 'Não consegui sincronizar a planilha.') +
      ' Os bancos já baixados continuam jogáveis offline.',
      'error'
    );
  }
  if (result.storageWarning) setConnectionStatus(result.storageWarning, 'error');
  renderBanks();
  renderConnections();
}

function toggleConnectionAutoSync(connection) {
  const nextAutoSync = !connection.autoSync;
  const updated = setConnectionAutoSyncData(loadConnections(), connection.id, nextAutoSync);
  const saved = saveConnections(updated);
  renderConnections();
  if (!saved.ok) {
    setConnectionStatus(saved.error, 'error');
    return;
  }
  if (!nextAutoSync) {
    setConnectionStatus('Sincronização automática pausada para “' + connectionDisplayName(connection) + '”. Os bancos já baixados continuam offline e você ainda pode sincronizar manualmente.');
    return;
  }
  setConnectionStatus('Sincronização automática retomada para “' + connectionDisplayName(connection) + '”.');
  if (navigator.onLine && !isGameActive()) {
    const current = loadConnections().find((c) => c.id === connection.id);
    if (current) syncConnectionManually(current);
  }
}

function makeConnectionDefault(connection) {
  const updated = setDefaultConnection(loadConnections(), connection.id);
  const saved = saveConnections(updated);
  renderConnections();
  setConnectionStatus(
    saved.ok
      ? '“' + connectionDisplayName(connection) + '” agora é a planilha padrão.'
      : saved.error,
    saved.ok ? '' : 'error'
  );
}

function disconnectConnection(connection) {
  const data = disconnectConnectionData(loadConnections(), loadImportedBanks(), connection.id);
  const savedBanks = saveImportedBanks(data.banks);
  if (!savedBanks.ok) {
    setConnectionStatus(savedBanks.error, 'error');
    return;
  }
  const savedConnections = saveConnections(data.connections);
  renderBanks();
  renderConnections();
  if (!savedConnections.ok) {
    setConnectionStatus(savedConnections.error, 'error');
    return;
  }
  const promoted = getDefaultConnection(data.connections);
  setConnectionStatus(
    'Planilha desconectada e link removido deste aparelho. Os bancos já baixados continuam jogáveis offline até você apagá-los.' +
    (connection.isDefault && promoted
      ? ' “' + connectionDisplayName(promoted) + '” virou a nova planilha padrão.'
      : '')
  );
}

function renderConnections() {
  if (!els.connectionsPanel || !els.connectionList) return;
  const connections = loadConnections();
  const defaultConnection = getDefaultConnection(connections);

  if (els.defaultSheetStatus) {
    if (!defaultConnection) {
      els.defaultSheetStatus.textContent =
        'Nenhuma planilha conectada ainda — crie uma nova ou cole o link da sua planilha abaixo para conectar.';
    } else {
      const parts = ['Planilha padrão atual: ' + connectionDisplayName(defaultConnection)];
      if (defaultConnection.source && defaultConnection.source.sheetName) {
        parts.push('aba ' + defaultConnection.source.sheetName);
      }
      if (defaultConnection.lastSyncAt) {
        parts.push('última sincronização em ' + formatDateTime(defaultConnection.lastSyncAt));
      } else if (defaultConnection.lastCheckedAt) {
        parts.push('verificada em ' + formatDateTime(defaultConnection.lastCheckedAt));
      }
      parts.push(defaultConnection.autoSync
        ? 'sincronização automática ligada'
        : 'sincronização automática pausada');
      els.defaultSheetStatus.textContent = parts.join(' · ') + '.';
    }
  }

  if (els.openDefaultSheetBtn) {
    const openUrl = defaultConnection ? sheetOpenUrl(defaultConnection.source) : '';
    els.openDefaultSheetBtn.disabled = !openUrl;
    els.openDefaultSheetBtn.title = openUrl
      ? ''
      : 'Nenhuma planilha conectada ainda — crie uma ou cole o link abaixo.';
    els.openDefaultSheetBtn.dataset.openUrl = openUrl || '';
  }

  els.connectionsPanel.hidden = connections.length === 0;
  els.connectionList.innerHTML = '';
  if (connectionsStorageError && !els.connectionStatus.textContent) {
    setConnectionStatus(connectionsStorageError, 'error');
  }

  connections.forEach((connection) => {
    const li = document.createElement('li');
    li.className = 'saved-item bank-item connection-item';

    const info = document.createElement('div');
    info.className = 'bank-info';
    const title = document.createElement('strong');
    title.textContent = connectionDisplayName(connection) +
      (connection.isDefault ? ' · Planilha padrão' : '');
    const meta = document.createElement('small');
    const syncing = sheetSync.isSyncing(connection.id);
    const parts = [
      syncing
        ? 'Sincronizando agora…'
        : (connection.autoSync ? 'Automática ligada' : 'Automática pausada')
    ];
    if (connection.source && connection.source.sheetName) {
      parts.push('aba ' + connection.source.sheetName);
    }
    if (connection.lastSyncAt) {
      parts.push('última sincronização em ' + formatDateTime(connection.lastSyncAt));
    }
    if (connection.lastCheckedAt && connection.lastCheckedAt !== connection.lastSyncAt) {
      parts.push('verificado em ' + formatDateTime(connection.lastCheckedAt));
    }
    if (connection.lastError) parts.push('último erro: ' + connection.lastError);
    meta.textContent = parts.join(' · ');
    info.append(title, meta);

    const actions = document.createElement('div');
    actions.className = 'saved-actions';

    const syncBtn = document.createElement('button');
    syncBtn.type = 'button';
    syncBtn.className = 'secondary-btn';
    syncBtn.textContent = syncing ? 'Sincronizando…' : 'Sincronizar agora';
    syncBtn.disabled = syncing || !navigator.onLine;
    syncBtn.title = navigator.onLine ? '' : 'Precisa de internet para sincronizar';
    syncBtn.addEventListener('click', () => syncConnectionManually(connection));
    actions.appendChild(syncBtn);

    if (!connection.isDefault) {
      const defaultBtn = document.createElement('button');
      defaultBtn.type = 'button';
      defaultBtn.className = 'ghost-btn';
      defaultBtn.textContent = 'Definir como padrão';
      defaultBtn.disabled = syncing;
      defaultBtn.addEventListener('click', () => makeConnectionDefault(connection));
      actions.appendChild(defaultBtn);
    }

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'ghost-btn';
    pauseBtn.textContent = connection.autoSync ? 'Pausar automática' : 'Retomar automática';
    pauseBtn.disabled = syncing;
    pauseBtn.addEventListener('click', () => toggleConnectionAutoSync(connection));
    actions.appendChild(pauseBtn);

    const openUrl = sheetOpenUrl(connection.source);
    if (openUrl) {
      const openLink = document.createElement('a');
      openLink.className = 'ghost-btn link-btn';
      openLink.href = openUrl;
      openLink.target = '_blank';
      openLink.rel = 'noopener noreferrer';
      openLink.textContent = 'Abrir planilha';
      actions.appendChild(openLink);
    }

    const disconnectBtn = document.createElement('button');
    disconnectBtn.type = 'button';
    disconnectBtn.className = 'ghost-btn danger';
    disconnectBtn.textContent = 'Desconectar';
    disconnectBtn.disabled = syncing;
    disconnectBtn.addEventListener('click', () => disconnectConnection(connection));
    actions.appendChild(disconnectBtn);

    li.append(info, actions);
    els.connectionList.appendChild(li);
  });
}

function originLabel(bank) {
  if (bank.demo) return 'Demonstração (pronto, sem IA)';
  if (bank.origin === 'sheets') return 'Google Sheets';
  if (bank.origin === 'ia') return 'Gerado com IA (salvo offline)';
  return 'Pronto no jogo';
}

function allPlayableBanks() {
  const savedAi = loadSaved()
    .map((game) => validateBank({
      id: 'ia-' + game.id,
      name: game.topic,
      topic: game.topic,
      grade: game.grade,
      difficulty: game.difficulty,
      origin: 'ia',
      questions: game.questions,
      sources: game.sources || [],
      createdAt: game.createdAt || null,
      syncedAt: game.createdAt || null
    }))
    .filter(Boolean);
  return BUILTIN_BANKS.concat(loadImportedBanks(), savedAi);
}

function setBankStatus(text, kind) {
  els.bankStatus.textContent = text || '';
  els.bankStatus.className = 'status' + (kind ? ' ' + kind : '');
}

function setSheetStatus(text, kind) {
  els.sheetStatus.textContent = text || '';
  els.sheetStatus.className = 'status' + (kind ? ' ' + kind : '');
}

function playBank(bank) {
  const cfg = readSetup();
  const questions = shuffle(bank.questions).slice(0, Math.min(cfg.count, bank.questions.length));
  const notice = bank.questions.length < cfg.count
    ? 'Este banco tem ' + bank.questions.length + ' perguntas, menos que as ' + cfg.count + ' escolhidas — a partida usa todas.'
    : '';
  setBankStatus(notice, notice ? 'error' : '');
  setStatus('');
  startGame({
    topic: bank.topic || bank.name,
    grade: bank.grade || cfg.grade,
    difficulty: bank.difficulty || cfg.difficulty,
    questions,
    sources: bank.sources || [],
    demo: Boolean(bank.demo),
    sourceLabel: 'Banco offline: ' + originLabel(bank),
    bankNotice: notice
  });
}

function deleteBank(bank) {
  if (sheetSync.anySyncing()) {
    setBankStatus('Aguarde a sincronização terminar para apagar bancos.', 'error');
    return;
  }
  if (bank.origin === 'ia') {
    const savedId = bank.id.replace(/^ia-/, '');
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(loadSaved().filter((g) => g.id !== savedId)));
    } catch (e) {
      setBankStatus('Não consegui apagar neste aparelho (armazenamento bloqueado).', 'error');
      return;
    }
  } else if (bank.origin === 'sheets') {
    const result = saveImportedBanks(loadImportedBanks().filter((b) => b.id !== bank.id));
    if (!result.ok) { setBankStatus(result.error, 'error'); return; }
    if (bank.connectionId) {
      const updated = loadConnections().map((connection) => {
        if (connection.id !== bank.connectionId) return connection;
        const remainingBanks = result.banks.filter((b) => b.connectionId === connection.id);
        return Object.assign({}, connection, {
          bankIds: remainingBanks.map((b) => b.id),
          bankNames: remainingBanks.map((b) => b.name)
        });
      });
      saveConnections(updated);
    }
  } else {
    return; // bancos prontos não podem ser apagados
  }
  setBankStatus(
    'Banco “' + bank.name + '” apagado deste aparelho.' +
    (bank.connectionId
      ? ' Se ele continuar na planilha conectada, uma sincronização com mudança na planilha pode trazê-lo de volta; para impedir, desconecte a planilha ou apague o banco dela.'
      : '')
  );
  renderBanks();
  renderConnections();
}

async function importSheetData(info, defaultBankName, options) {
  const opts = options || {};
  const autoSync = opts.autoSync !== false;
  const nowIso = new Date().toISOString();
  const source = normalizeSheetSource({
    kind: info.kind,
    id: info.id || '',
    gid: info.gid || '',
    sheetName: info.sheetName || '',
    url: info.kind === 'csv' ? info.url : '',
    original: info.original || ''
  });
  if (!source) {
    const err = new Error('Esse link não parece ser de uma planilha do Google Sheets. Copie o link pelo botão Compartilhar da planilha e cole aqui.');
    err.code = 'INVALID_SHEET_LINK';
    throw err;
  }
  const connectionId = connectionKeyFromSource(source);
  const existingConnections = loadConnections();
  const existingConnection = existingConnections.find((c) => c.id === connectionId) || null;
  const keepConnection = autoSync || Boolean(existingConnection);
  if (autoSync && !existingConnection && existingConnections.length >= MAX_CONNECTIONS) {
    const err = new Error('Limite de ' + MAX_CONNECTIONS + ' planilhas conectadas atingido. Desconecte uma planilha antiga ou desmarque a sincronização automática para importar uma única vez.');
    err.code = 'CONNECTIONS_LIMIT';
    throw err;
  }

  let csvText;
  try {
    csvText = await fetchSheetCsv(source);
  } catch (err) {
    if (existingConnection) {
      const updated = existingConnections.map((connection) => connection.id === connectionId
        ? Object.assign({}, connection, {
            lastAttemptAt: nowIso,
            lastCheckedAt: nowIso,
            lastError: cleanText(err && err.message ? err.message : 'Não consegui baixar a planilha.', 300)
          })
        : connection);
      saveConnections(updated);
      renderConnections();
    }
    throw err;
  }

  const parsed = parseSheetCsvToBanks(
    csvText,
    source,
    defaultBankName,
    nowIso,
    keepConnection ? connectionId : null,
    !keepConnection
  );
  const result = parsed.result;
  if (result.fatal) {
    const err = new Error(result.fatal);
    err.code = 'SHEET_INVALID_FORMAT';
    throw err;
  }
  if (!result.banks.length || result.imported === 0) {
    const err = new Error('Não encontrei nenhuma pergunta válida nessa aba. Confira as colunas do modelo formatado: Pergunta, Alternativas, Resposta correta e Explicação.');
    err.code = 'SHEET_NO_VALID_QUESTIONS';
    throw err;
  }

  const merged = replaceBanksFromSource(loadImportedBanks(), result.banks, connectionId);
  if (merged.length > MAX_IMPORTED_BANKS) {
    const err = new Error('Limite de ' + MAX_IMPORTED_BANKS + ' bancos salvos atingido. Apague um banco antigo e tente de novo.');
    err.code = 'BANKS_LIMIT';
    throw err;
  }
  const savedBanks = saveImportedBanks(merged);
  if (!savedBanks.ok) {
    const err = new Error(savedBanks.error);
    err.code = 'BANKS_STORAGE_ERROR';
    throw err;
  }

  let connection = null;
  let storageWarning = '';
  if (keepConnection) {
    connection = validateConnection({
      id: connectionId,
      source,
      defaultBankName: cleanText(defaultBankName, 80) ||
        (existingConnection ? existingConnection.defaultBankName : ''),
      autoSync,
      isDefault: existingConnection ? existingConnection.isDefault : existingConnections.length === 0,
      lastSyncAt: nowIso,
      lastCheckedAt: nowIso,
      lastAttemptAt: nowIso,
      lastError: '',
      lastHash: hashCsvContent(csvText),
      bankIds: result.banks.map((bank) => bank.id),
      bankNames: result.banks.map((bank) => bank.name)
    });
    const updatedConnections = existingConnection
      ? existingConnections.map((c) => c.id === connectionId ? connection : c)
      : existingConnections.concat(connection);
    const savedConnections = saveConnections(updatedConnections);
    if (!savedConnections.ok) storageWarning = savedConnections.error;
    connection = savedConnections.connections.find((c) => c.id === connectionId) || connection;
  }

  return Object.assign({}, result, {
    connection,
    autoSync: keepConnection ? autoSync : false,
    connected: keepConnection,
    storageWarning
  });
}

function importSummaryText(result) {
  const bankNames = result.banks.map((b) => '“' + b.name + '” (' + b.questions.length + ')').join(', ');
  let text = 'Pronto! ' + result.imported + (result.imported === 1 ? ' pergunta importada' : ' perguntas importadas') +
    ' em ' + result.banks.length + (result.banks.length === 1 ? ' banco' : ' bancos') + ': ' + bankNames + '.';
  if (result.ignored > 0) {
    text += ' ' + result.ignored + (result.ignored === 1 ? ' linha foi ignorada' : ' linhas foram ignoradas') +
      ' (inválida, duplicada ou acima do limite por banco).';
  }
  if (result.connected && result.autoSync) {
    text += ' Planilha conectada: ela sincroniza automaticamente quando houver internet' +
      (result.connection && result.connection.isDefault ? ' e é a sua planilha padrão.' : '.');
  } else if (result.connected) {
    text += ' Planilha conectada com a sincronização automática pausada, como você escolheu. Você pode retomar no painel “Planilhas conectadas”.';
  } else {
    text += ' Importação única, sem sincronização automática. Já pode jogar offline pela lista de bancos.';
  }
  if (result.storageWarning) text += ' ' + result.storageWarning;
  return text;
}

async function handleSheetsImport(event) {
  event.preventDefault();
  if (sheetSync.anySyncing()) {
    setSheetStatus('Aguarde a sincronização atual terminar e tente importar de novo.', 'error');
    return;
  }
  if (!navigator.onLine) {
    setSheetStatus('Você está offline. Conecte-se à internet para baixar a planilha — depois o banco fica salvo para jogar sem internet.', 'error');
    return;
  }
  let info;
  try {
    info = extractSheetInfo(els.sheetUrlInput.value, els.sheetNameInput.value);
  } catch (err) {
    setSheetStatus(err.message, 'error');
    els.sheetUrlInput.focus();
    return;
  }

  els.importSheetBtn.disabled = true;
  els.importSheetBtn.textContent = 'Baixando a planilha…';
  setSheetStatus('Baixando as perguntas do Google Sheets…', 'loading');
  try {
    const result = await importSheetData(info, els.bankNameInput.value, {
      autoSync: !els.autoSyncCheckbox || els.autoSyncCheckbox.checked
    });
    setSheetStatus(importSummaryText(result));
    renderBanks();
    renderConnections();
    els.bankCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    setSheetStatus(err && err.message ? err.message : 'Não consegui importar a planilha. Confira o link e o compartilhamento e tente de novo.', 'error');
    renderConnections();
  } finally {
    els.importSheetBtn.disabled = !navigator.onLine;
    els.importSheetBtn.textContent = 'Baixar e salvar para jogar offline';
  }
}

async function resyncBank(bank) {
  if (!navigator.onLine) {
    setBankStatus('Você está offline. A sincronização roda sozinha quando a internet voltar; os bancos já baixados continuam jogáveis.', 'error');
    return;
  }
  const connection = bank.connectionId
    ? loadConnections().find((c) => c.id === bank.connectionId)
    : null;
  if (connection) {
    await syncConnectionManually(connection);
    return;
  }
  if (!bank.source) {
    setBankStatus('Não guardei o link desta planilha. Cole o link de novo no cartão do Google Sheets para atualizar.', 'error');
    return;
  }
  setBankStatus('Atualizando “' + bank.name + '” a partir do Google Sheets…', 'loading');
  try {
    const result = await importSheetData(bank.source, bank.name, { autoSync: false });
    setBankStatus(importSummaryText(result));
    renderBanks();
    renderConnections();
  } catch (err) {
    setBankStatus(err && err.message ? err.message : 'Não consegui atualizar o banco. Confira a conexão e o compartilhamento da planilha.', 'error');
  }
}

function renderBanks() {
  const banks = allPlayableBanks();
  els.bankList.innerHTML = '';
  banks.forEach((bank) => {
    const li = document.createElement('li');
    li.className = 'saved-item bank-item';

    const info = document.createElement('div');
    info.className = 'bank-info';
    const title = document.createElement('strong');
    title.textContent = bank.name;
    const meta = document.createElement('small');
    const parts = [
      bank.questions.length + (bank.questions.length === 1 ? ' pergunta' : ' perguntas'),
      originLabel(bank)
    ];
    if (bank.grade) parts.push(bank.grade);
    if (bank.origin === 'sheets' && bank.syncedAt) {
      parts.push('sincronizado em ' + new Date(bank.syncedAt).toLocaleString('pt-BR'));
    } else if (bank.origin === 'ia' && bank.syncedAt) {
      parts.push('gerado em ' + new Date(bank.syncedAt).toLocaleDateString('pt-BR'));
    }
    meta.textContent = parts.join(' · ');
    info.append(title, meta);

    const actions = document.createElement('div');
    actions.className = 'saved-actions';

    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'secondary-btn';
    play.textContent = 'Jogar offline';
    play.addEventListener('click', () => playBank(bank));
    actions.appendChild(play);

    if (bank.origin === 'sheets' && (bank.source || bank.connectionId)) {
      const sync = document.createElement('button');
      sync.type = 'button';
      sync.className = 'ghost-btn';
      sync.textContent = 'Atualizar do Sheets';
      sync.disabled = !navigator.onLine;
      sync.title = navigator.onLine ? '' : 'Precisa de internet para atualizar';
      sync.addEventListener('click', () => resyncBank(bank));
      actions.appendChild(sync);
    }

    if (bank.origin === 'sheets' || bank.origin === 'ia') {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'ghost-btn danger';
      del.textContent = 'Apagar';
      del.addEventListener('click', () => deleteBank(bank));
      actions.appendChild(del);
    }

    li.append(info, actions);
    els.bankList.appendChild(li);
  });
}

/* Compatibilidade: o restante do app chamava renderSaved(). */
function renderSaved() {
  renderBanks();
  renderConnections();
}

/* ---------------- tela do professor ---------------- */

function renderIdeas() {
  IDEAS.forEach((idea) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.textContent = idea;
    btn.addEventListener('click', () => {
      els.topicInput.value = idea;
      els.topicInput.focus();
    });
    els.ideaChips.appendChild(btn);
  });
}

function readSetup() {
  return {
    topic: els.topicInput.value.trim(),
    grade: els.gradeSelect.value,
    difficulty: els.difficultySelect.value,
    count: Number(els.countSelect.value),
    timePerRound: Number(els.timeSelect.value),
    blueName: els.blueNameInput.value.trim() || 'Time Azul',
    redName: els.redNameInput.value.trim() || 'Time Vermelho'
  };
}

function offerDemo(message) {
  if (message) els.demoOfferText.textContent = message;
  els.demoOffer.hidden = false;
}

async function generateGame(event) {
  event.preventDefault();
  const cfg = readSetup();
  els.demoOffer.hidden = true;

  if (!navigator.onLine) {
    setStatus('Você está offline: a IA precisa de internet. Jogue com um banco da lista “Banco de perguntas (offline)” logo abaixo.', 'error');
    els.bankCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  if (cfg.topic.length < 2) {
    setStatus('Escreva o tema da aula para gerar a partida. Ex.: “Animais em inglês”.', 'error');
    els.topicInput.focus();
    return;
  }

  els.generateBtn.disabled = true;
  els.generateBtnText.textContent = 'Gerando perguntas…';
  setStatus('A IA está buscando o conteúdo e montando as perguntas. Pode levar alguns segundos…', 'loading');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 75000);

  try {
    const response = await fetch('api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: cfg.topic,
        grade: cfg.grade,
        difficulty: cfg.difficulty,
        count: cfg.count,
        timePerRound: cfg.timePerRound
      }),
      signal: controller.signal
    });

    let data = null;
    try { data = await response.json(); } catch (e) { data = null; }

    if (!response.ok) {
      const code = data && ((data.error && data.error.code) || data.code);
      if (code === 'NO_AI_KEY') {
        setStatus('A IA ainda não foi configurada neste deploy (falta a chave de API na Vercel).', 'error');
        offerDemo('A IA ainda não está configurada neste deploy, mas você pode jogar agora com os bancos prontos offline — ou baixar um banco do seu Google Sheets. A demonstração não foi gerada por IA. Depois de configurar a chave na Vercel e fazer redeploy, a geração passa a funcionar.');
        return;
      }
      const msg = data && data.error && data.error.message;
      setStatus(msg || 'Não consegui gerar a partida agora. Confira o tema e tente de novo em instantes.', 'error');
      return;
    }

    if (!data || !Array.isArray(data.questions) || data.questions.length < 4) {
      setStatus('A IA devolveu poucas perguntas válidas. Tente um tema um pouco mais específico.', 'error');
      return;
    }

    const game = {
      id: 'g' + Date.now().toString(36),
      createdAt: new Date().toISOString(),
      topic: cfg.topic,
      grade: cfg.grade,
      difficulty: cfg.difficulty,
      questions: data.questions,
      sources: Array.isArray(data.sources) ? data.sources : []
    };
    const savedOffline = saveGame(game);
    setStatus(savedOffline ? '' : 'A partida foi gerada, mas não consegui salvá-la neste aparelho para jogar offline depois (armazenamento cheio ou bloqueado).');
    startGame({
      ...game,
      demo: false,
      sourceLabel: savedOffline ? 'Gerado com IA e salvo no banco offline' : 'Gerado com IA',
      bankNotice: savedOffline ? '' : 'Esta partida não pôde ser salva neste aparelho para jogar offline depois.'
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      setStatus('A geração demorou demais e foi cancelada. Tente de novo, talvez com menos perguntas.', 'error');
    } else {
      // Ex.: index.html aberto direto do arquivo, sem a função serverless.
      setStatus('Não consegui falar com o servidor do jogo. Se você abriu o arquivo direto no navegador, a geração por IA não funciona assim — use o link da Vercel ou rode com “npx vercel dev”. Os bancos offline continuam disponíveis abaixo.', 'error');
      offerDemo('Enquanto isso, você pode jogar com os bancos prontos offline. A demonstração não foi gerada por IA.');
    }
  } finally {
    clearTimeout(timeoutId);
    updateConnection();
    if (navigator.onLine) els.generateBtnText.textContent = 'Gerar partida com IA';
  }
}

function startDemo() {
  const demoBank = BUILTIN_BANKS.find((bank) => bank.demo) || BUILTIN_BANKS[0];
  playBank(demoBank);
}

/* ---------------- jogo ---------------- */

function panelEls(side) {
  const panel = side === 'blue' ? els.bluePanel : els.redPanel;
  return {
    panel,
    question: panel.querySelector('[data-question]'),
    options: panel.querySelector('[data-options]'),
    lock: panel.querySelector('[data-lock]'),
    lockCount: panel.querySelector('[data-lock-count]')
  };
}

function isGoldenRound() {
  return (state.index + 1) % 5 === 0;
}

function startGame(game) {
  const cfg = readSetup();
  state.topic = game.topic;
  state.grade = game.grade || cfg.grade;
  state.difficulty = game.difficulty || cfg.difficulty;
  state.demo = Boolean(game.demo);
  state.sourceLabel = game.sourceLabel || '';
  state.bankNotice = game.bankNotice || '';
  state.questions = game.questions;
  state.sources = game.sources || [];
  state.teamNames = { blue: cfg.blueName, red: cfg.redName };
  state.timePerRound = cfg.timePerRound;
  resetMatch();
  showScreen('game');
  renderRound();
}

function resetMatch() {
  state.index = 0;
  state.scores = { blue: 0, red: 0 };
  state.streaks = { blue: 0, red: 0 };
  state.rope = 0;
  state.roundOver = false;
  state.matchOver = false;
  state.paused = false;
  state.endedEarly = false;
  state.results = state.questions.map(() => null);
  els.pauseOverlay.hidden = true;
  els.pauseBtn.textContent = 'Pausar';
  updateScoreboard();
  updateRope();
}

function updateScoreboard() {
  els.gameTopic.textContent = state.topic;
  const diffLabel = { facil: 'Fácil', media: 'Média', dificil: 'Difícil' }[state.difficulty] || state.difficulty;
  els.gameMeta.textContent = [
    state.grade,
    'Dificuldade: ' + diffLabel,
    state.sourceLabel,
    state.demo && !state.sourceLabel ? 'Modo demonstração (perguntas prontas, sem IA)' : '',
    state.bankNotice
  ].filter(Boolean).join(' · ');
  els.blueScoreName.textContent = state.teamNames.blue;
  els.redScoreName.textContent = state.teamNames.red;
  els.bluePanelName.textContent = state.teamNames.blue;
  els.redPanelName.textContent = state.teamNames.red;
  els.blueScore.textContent = state.scores.blue;
  els.redScore.textContent = state.scores.red;
  els.blueStreak.textContent = state.streaks.blue >= 2 ? 'Sequência: ' + state.streaks.blue : '';
  els.redStreak.textContent = state.streaks.red >= 2 ? 'Sequência: ' + state.streaks.red : '';
}

function updateRope() {
  els.rope.style.transform = 'translate(calc(-50% + ' + (state.rope * 4) + '%), -50%)';
}

function renderRound() {
  const q = state.questions[state.index];
  state.roundOver = false;
  state.wrongBySide = { blue: new Set(), red: new Set() };
  state.lockUntil = { blue: 0, red: 0 };
  state.timeLeft = state.timePerRound;

  els.roundLabel.textContent = 'Rodada ' + (state.index + 1) + ' de ' + state.questions.length;
  els.goldenBadge.hidden = !isGoldenRound();
  els.roundResult.textContent = isGoldenRound() ? 'Pergunta dourada! Quem acertar puxa a corda em dobro.' : '';
  els.explanationBox.hidden = true;
  updateScoreboard();
  updateTimer();

  const blueOrder = shuffledIndices(q.options.length);
  const redOrder = shuffledIndices(q.options.length, blueOrder);
  renderPanel('blue', q, blueOrder);
  renderPanel('red', q, redOrder);

  stopTimers();
  state.timerId = setInterval(tickTimer, 100);
  state.lockId = setInterval(tickLocks, 100);
}

function renderPanel(side, q, order) {
  const { question, options, lock } = panelEls(side);
  question.textContent = q.question;
  lock.hidden = true;
  options.innerHTML = '';
  order.forEach((optionIndex) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.textContent = q.options[optionIndex];
    btn.dataset.optionIndex = String(optionIndex);
    btn.setAttribute('aria-label', state.teamNames[side] + ': ' + q.options[optionIndex]);
    btn.addEventListener('click', () => answer(side, optionIndex, btn));
    options.appendChild(btn);
  });
}

function updateTimer() {
  const pct = Math.max(0, Math.min(100, (state.timeLeft / state.timePerRound) * 100));
  els.timerBar.style.width = pct + '%';
  els.timerBar.classList.toggle('low', state.timeLeft <= 5 && !state.roundOver);
  els.timerLabel.textContent = Math.ceil(Math.max(0, state.timeLeft)) + 's';
}

function tickTimer() {
  if (state.paused || state.roundOver) return;
  state.timeLeft -= 0.1;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    updateTimer();
    playSound('timeout');
    finishRound(null, 'timeout');
    return;
  }
  updateTimer();
}

function tickLocks() {
  ['blue', 'red'].forEach((side) => {
    const { lock, lockCount, options } = panelEls(side);
    const remaining = state.lockUntil[side] - Date.now();
    if (remaining > 0 && !state.roundOver) {
      if (state.paused) state.lockUntil[side] += 100;
      lock.hidden = false;
      lockCount.textContent = String(Math.ceil(remaining / 1000));
    } else if (!lock.hidden) {
      lock.hidden = true;
      if (!state.roundOver) {
        options.querySelectorAll('.option-btn').forEach((btn) => {
          if (!state.wrongBySide[side].has(Number(btn.dataset.optionIndex))) btn.disabled = false;
        });
      }
    }
  });
}

function answer(side, optionIndex, btn) {
  if (state.roundOver || state.paused) return;
  if (Date.now() < state.lockUntil[side]) return;
  if (state.wrongBySide[side].has(optionIndex)) return;

  const q = state.questions[state.index];

  if (optionIndex === q.correctIndex) {
    const golden = isGoldenRound();
    state.streaks[side] += 1;
    const streakBonus = state.streaks[side] % 3 === 0;
    const pull = (golden ? 2 : 1) + (streakBonus ? 1 : 0);
    state.scores[side] += golden ? 20 : 10;
    state.rope += side === 'blue' ? -pull : pull;
    state.rope = Math.max(-ROPE_LIMIT, Math.min(ROPE_LIMIT, state.rope));
    playSound(golden || streakBonus ? 'golden' : 'correct');
    updateRope();
    updateScoreboard();

    let msg = state.teamNames[side] + ' acertou e puxou a corda' + (golden ? ' em dobro' : '') + '!';
    if (streakBonus) msg += ' Sequência de ' + state.streaks[side] + ' acertos: puxada extra!';
    finishRound(side, 'correct', msg);
  } else {
    state.wrongBySide[side].add(optionIndex);
    state.streaks[side] = 0;
    state.lockUntil[side] = Date.now() + LOCK_MS;
    btn.classList.add('wrong');
    btn.disabled = true;
    const { options } = panelEls(side);
    options.querySelectorAll('.option-btn').forEach((b) => { b.disabled = true; });
    playSound('wrong');
    updateScoreboard();
    els.roundResult.textContent = state.teamNames[side] + ' errou e ficou travado por 3 segundos. O outro time continua!';
    tickLocks();
  }
}

function revealCorrect() {
  const q = state.questions[state.index];
  ['blue', 'red'].forEach((side) => {
    const { options, lock } = panelEls(side);
    lock.hidden = true;
    options.querySelectorAll('.option-btn').forEach((btn) => {
      btn.disabled = true;
      if (Number(btn.dataset.optionIndex) === q.correctIndex) btn.classList.add('correct');
    });
  });
}

function finishRound(winner, reason, message) {
  if (state.roundOver) return;
  state.roundOver = true;
  state.results[state.index] = { winner, reason };
  if (!winner) { state.streaks.blue = 0; state.streaks.red = 0; }
  revealCorrect();
  updateScoreboard();
  updateTimer();

  const q = state.questions[state.index];
  const correctText = q.options[q.correctIndex];
  if (message) els.roundResult.textContent = message;
  else if (reason === 'timeout') els.roundResult.textContent = 'O tempo acabou! A resposta certa era: ' + correctText;
  else if (reason === 'skip') els.roundResult.textContent = 'Pergunta pulada. A resposta certa era: ' + correctText;

  els.explanationTitle.textContent = 'Resposta certa: ' + correctText;
  els.explanationText.textContent = q.explanation || 'Conversem rapidinho sobre por que essa é a resposta certa.';
  els.explanationBox.hidden = false;

  state.matchOver = Math.abs(state.rope) >= ROPE_LIMIT || state.index >= state.questions.length - 1;
  els.nextBtn.textContent = state.matchOver ? 'Ver o resultado' : 'Próxima rodada';
  els.nextBtn.focus({ preventScroll: true });
}

function stopTimers() {
  if (state.timerId) clearInterval(state.timerId);
  if (state.lockId) clearInterval(state.lockId);
  state.timerId = null;
  state.lockId = null;
}

/* ---------------- controles do professor ---------------- */

function togglePause(force) {
  state.paused = typeof force === 'boolean' ? force : !state.paused;
  els.pauseOverlay.hidden = !state.paused;
  els.pauseBtn.textContent = state.paused ? 'Continuar' : 'Pausar';
}

els.pauseBtn.addEventListener('click', () => togglePause());
els.resumeBtn.addEventListener('click', () => togglePause(false));
els.skipBtn.addEventListener('click', () => {
  if (!state.roundOver && !state.paused) finishRound(null, 'skip');
});
els.endBtn.addEventListener('click', () => {
  state.endedEarly = true;
  endGame();
});
els.nextBtn.addEventListener('click', () => {
  if (state.matchOver) { endGame(); return; }
  state.index += 1;
  renderRound();
});

/* ---------------- fim de jogo ---------------- */

function winnerSide() {
  if (state.rope < 0) return 'blue';
  if (state.rope > 0) return 'red';
  if (state.scores.blue > state.scores.red) return 'blue';
  if (state.scores.red > state.scores.blue) return 'red';
  return null;
}

function endGame() {
  stopTimers();
  togglePause(false);
  const winner = winnerSide();

  els.winnerTitle.textContent = winner ? state.teamNames[winner] + ' venceu!' : 'Empate!';
  els.finalScore.textContent = state.teamNames.blue + ' ' + state.scores.blue + ' × ' + state.scores.red + ' ' + state.teamNames.red;

  let detail;
  if (winner && state.rope !== 0) {
    detail = 'A corda terminou do lado do ' + state.teamNames[winner] + (Math.abs(state.rope) >= ROPE_LIMIT ? ', que puxou até a meta!' : '.');
  } else if (winner) {
    detail = 'A corda terminou no meio, e o ' + state.teamNames[winner] + ' venceu no placar.';
  } else {
    detail = 'Corda no meio e placar igual: que tal uma revanche para desempatar?';
  }
  if (state.endedEarly) detail += ' (Partida encerrada pelo professor.)';
  if (state.demo) detail += ' Esta foi a partida de demonstração, com perguntas prontas.';
  els.finalDetail.textContent = detail;

  renderReview();
  showScreen('end');
  if (winner) {
    playSound('win');
    launchConfetti(winner);
  }
}

function renderReview() {
  els.reviewList.innerHTML = '';
  state.questions.forEach((q, i) => {
    const li = document.createElement('li');
    const question = document.createElement('span');
    question.className = 'review-q';
    question.textContent = q.question;
    const answerEl = document.createElement('span');
    answerEl.className = 'review-a';
    answerEl.textContent = 'Resposta certa: ' + q.options[q.correctIndex];
    const explanation = document.createElement('span');
    explanation.className = 'review-e';
    explanation.textContent = q.explanation || '';

    const result = state.results[i];
    let status = '';
    if (!result) status = 'Não jogada nesta partida.';
    else if (result.winner) status = 'Ponto do ' + state.teamNames[result.winner] + '.';
    else if (result.reason === 'timeout') status = 'O tempo acabou sem acerto.';
    else if (result.reason === 'skip') status = 'Pergunta pulada pelo professor.';
    const statusEl = document.createElement('span');
    statusEl.className = 'review-e';
    statusEl.textContent = status;

    li.append(question, answerEl, explanation, statusEl);
    els.reviewList.appendChild(li);
  });

  const sources = (state.sources || []).filter((s) => s && /^https?:\/\//i.test(s.url || ''));
  els.sourcesBox.hidden = sources.length === 0;
  els.sourcesList.innerHTML = '';
  sources.forEach((source) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = source.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = source.title || source.url;
    li.appendChild(a);
    els.sourcesList.appendChild(li);
  });
}

function launchConfetti(winner) {
  const colors = winner === 'blue'
    ? ['#1663d9', '#7fb2ff', '#f5b301', '#ffffff']
    : ['#d92b2b', '#ff9a9a', '#f5b301', '#ffffff'];
  els.confetti.innerHTML = '';
  for (let i = 0; i < 90; i++) {
    const piece = document.createElement('span');
    piece.style.left = Math.random() * 100 + 'vw';
    piece.style.background = colors[i % colors.length];
    piece.style.animationDuration = (2.4 + Math.random() * 2.2) + 's';
    piece.style.animationDelay = (Math.random() * 0.7) + 's';
    piece.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
    els.confetti.appendChild(piece);
  }
  setTimeout(() => { els.confetti.innerHTML = ''; }, 6000);
}

els.rematchBtn.addEventListener('click', () => {
  // Troca de lados: quem era azul vira vermelho e vice-versa.
  const tmp = state.teamNames.blue;
  state.teamNames.blue = state.teamNames.red;
  state.teamNames.red = tmp;
  els.blueNameInput.value = state.teamNames.blue;
  els.redNameInput.value = state.teamNames.red;
  resetMatch();
  showScreen('game');
  renderRound();
});

els.replayBtn.addEventListener('click', () => {
  resetMatch();
  showScreen('game');
  renderRound();
});

els.newThemeBtn.addEventListener('click', () => {
  renderSaved();
  showScreen('setup');
  els.topicInput.focus();
});

/* ---------------- conexão, PWA e início ---------------- */

function updateConnection() {
  const online = navigator.onLine;
  els.connectionBadge.textContent = online ? 'Online' : 'Offline';
  els.connectionBadge.className = 'connection-badge ' + (online ? 'online' : 'offline');
  els.offlineNotice.hidden = online;
  els.generateBtn.disabled = !online;
  els.generateBtnText.textContent = online
    ? 'Gerar partida com IA'
    : 'Gerar com IA (precisa de internet)';
  els.importSheetBtn.disabled = !online;
  els.importSheetBtn.textContent = online
    ? 'Baixar e salvar para jogar offline'
    : 'Baixar do Sheets (precisa de internet)';
  renderBanks();
  renderConnections();
}

window.addEventListener('online', () => {
  updateConnection();
  sheetSync.syncAllAuto('online');
});
window.addEventListener('offline', updateConnection);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !navigator.onLine || isGameActive()) return;
  const now = Date.now();
  const due = loadConnections().some((connection) => {
    if (!connection.autoSync) return false;
    if (!connection.lastAttemptAt) return true;
    return now - Date.parse(connection.lastAttemptAt) >= AUTO_SYNC_INTERVAL_MS;
  });
  if (due) sheetSync.syncAllAuto('visibility');
});

setInterval(() => {
  if (navigator.onLine) sheetSync.syncAllAuto('periodic');
}, AUTO_SYNC_INTERVAL_MS);

let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  els.installBtn.hidden = false;
});
els.installBtn.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  try { await deferredInstallPrompt.userChoice; } catch (e) { /* usuário fechou */ }
  deferredInstallPrompt = null;
  els.installBtn.hidden = true;
});

if ('serviceWorker' in navigator &&
    (window.location.protocol === 'https:' || window.location.hostname === 'localhost' ||
     window.location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {
      /* sem service worker o jogo online continua funcionando;
         o modo offline completo depende dele */
    });
  });
}

/* Baixa o modelo formatado (.xlsx gerado aqui mesmo, sem internet). */
function downloadTemplateWorkbook() {
  try {
    const bytes = buildTemplateWorkbookBytes();
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'modelo-banco-perguntas.xlsx';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setSheetStatus('Modelo formatado baixado (modelo-banco-perguntas.xlsx). Abra a aba “Como usar” dele para o passo a passo.');
  } catch (e) {
    setSheetStatus('Não consegui gerar o modelo formatado neste navegador. Use o link “Baixar modelo em CSV” logo abaixo das configurações.', 'error');
  }
}

document.querySelectorAll('.js-download-template').forEach((btn) => {
  btn.addEventListener('click', downloadTemplateWorkbook);
});

els.setupForm.addEventListener('submit', generateGame);
els.sheetsForm.addEventListener('submit', handleSheetsImport);
if (els.openDefaultSheetBtn) {
  els.openDefaultSheetBtn.addEventListener('click', () => {
    const defaultConnection = getDefaultConnection(loadConnections());
    const openUrl = defaultConnection ? sheetOpenUrl(defaultConnection.source) : '';
    if (!openUrl) {
      setConnectionStatus('Nenhuma planilha conectada ainda — crie uma nova ou cole o link da sua planilha abaixo para conectar.', 'error');
      if (els.sheetUrlInput) els.sheetUrlInput.focus();
      return;
    }
    window.open(openUrl, '_blank', 'noopener,noreferrer');
  });
}
els.demoBtn.addEventListener('click', startDemo);
els.muteBtn.addEventListener('click', () => {
  muted = !muted;
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignora */ }
  updateMuteBtn();
});

renderIdeas();
updateMuteBtn();
loadConnections();
updateConnection();
setTimeout(() => {
  if (navigator.onLine) sheetSync.syncAllAuto('open');
}, 1200);
