'use strict';

/* ============================================================
   Jogo do Cabo de Guerra — frontend (sem dependências)
   - O professor informa o tema e a função /api/generate (na Vercel)
     busca conteúdo (se houver chave de busca) e gera as perguntas.
   - Sem chave de IA, o jogo oferece o modo demonstração abaixo.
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

const SAVED_KEY = 'caboDeGuerra.partidasSalvas.v1';
const MUTE_KEY = 'caboDeGuerra.mudo.v1';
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
  ideaChips: $('ideaChips'), savedCard: $('savedCard'), savedList: $('savedList'),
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
  topic: '', grade: '', difficulty: 'media', demo: false,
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
    return Array.isArray(list) ? list.filter((g) => g && Array.isArray(g.questions) && g.questions.length) : [];
  } catch (e) { return []; }
}

function saveGame(game) {
  try {
    const list = loadSaved().filter((g) => g.id !== game.id);
    list.unshift(game);
    localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 12)));
  } catch (e) { /* armazenamento cheio/indisponível: o jogo continua */ }
}

function renderSaved() {
  const list = loadSaved();
  els.savedCard.hidden = list.length === 0;
  els.savedList.innerHTML = '';
  list.forEach((game) => {
    const li = document.createElement('li');
    li.className = 'saved-item';

    const info = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = game.topic;
    const meta = document.createElement('small');
    const date = game.createdAt ? new Date(game.createdAt).toLocaleDateString('pt-BR') : '';
    meta.textContent = [game.questions.length + ' perguntas', game.grade, date].filter(Boolean).join(' · ');
    info.append(title, meta);

    const actions = document.createElement('div');
    actions.className = 'saved-actions';
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'secondary-btn';
    play.textContent = 'Jogar';
    play.addEventListener('click', () => {
      startGame({
        topic: game.topic, grade: game.grade, difficulty: game.difficulty,
        questions: game.questions, sources: game.sources || [], demo: false
      });
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'ghost-btn danger';
    del.textContent = 'Apagar';
    del.addEventListener('click', () => {
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(loadSaved().filter((g) => g.id !== game.id)));
      } catch (e) { /* ignora */ }
      renderSaved();
    });
    actions.append(play, del);
    li.append(info, actions);
    els.savedList.appendChild(li);
  });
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
        offerDemo('A IA ainda não está configurada neste deploy, mas você pode testar o jogo agora com um banco de perguntas pronto (animais em inglês). A demonstração não foi gerada por IA. Depois de configurar a chave na Vercel e fazer redeploy, a geração passa a funcionar.');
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
    saveGame(game);
    setStatus('');
    startGame({ ...game, demo: false });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      setStatus('A geração demorou demais e foi cancelada. Tente de novo, talvez com menos perguntas.', 'error');
    } else {
      // Ex.: index.html aberto direto do arquivo, sem a função serverless.
      setStatus('Não consegui falar com o servidor do jogo. Se você abriu o arquivo direto no navegador, a geração por IA não funciona assim — use o link da Vercel ou rode com “npx vercel dev”.', 'error');
      offerDemo('Enquanto isso, você pode testar o jogo com o banco de demonstração (animais em inglês). A demonstração não foi gerada por IA.');
    }
  } finally {
    clearTimeout(timeoutId);
    els.generateBtn.disabled = false;
    els.generateBtnText.textContent = 'Gerar partida com IA';
  }
}

function startDemo() {
  const cfg = readSetup();
  const questions = shuffle(DEMO_QUESTIONS).slice(0, Math.min(cfg.count, DEMO_QUESTIONS.length));
  setStatus('');
  startGame({
    topic: 'Animais em inglês (demonstração)',
    grade: cfg.grade,
    difficulty: cfg.difficulty,
    questions,
    sources: [],
    demo: true
  });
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
  els.gameMeta.textContent = [state.grade, 'Dificuldade: ' + diffLabel, state.demo ? 'Modo demonstração (perguntas prontas, sem IA)' : '']
    .filter(Boolean).join(' · ');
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

/* ---------------- início ---------------- */

els.setupForm.addEventListener('submit', generateGame);
els.demoBtn.addEventListener('click', startDemo);
els.muteBtn.addEventListener('click', () => {
  muted = !muted;
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignora */ }
  updateMuteBtn();
});

renderIdeas();
renderSaved();
updateMuteBtn();
