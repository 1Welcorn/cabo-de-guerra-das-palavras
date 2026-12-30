'use strict';

/* O gerador do modelo formatado vem de modelo-planilha.js (script
   clássico carregado antes deste; mesma fonte usada por api/modelo.js). */
/* Nome local diferente do da função global de modelo-planilha.js:
   scripts clássicos compartilham o escopo global e redeclarar o
   mesmo nome com const gera SyntaxError que derruba o app inteiro. */
const buildTemplateWorkbookBytesLocal =
  globalThis.CaboTemplateModel.buildTemplateWorkbookBytes;
/* Idem: nome local próprio para o gerador de planilha de um banco. */
const buildBankWorkbookBytesLocal =
  globalThis.CaboTemplateModel.buildWorkbookBytesFromRows;

/* Versão dos assets: precisa ser igual ao ?v= do index.html, ao
   --cabo-asset-version do styles.css e ao CACHE_VERSION do sw.js.
   Se o CSS carregado for de outra versão (mistura de cache antigo),
   limpa os caches uma única vez e recarrega — só online, para
   nunca destruir o app shell offline. */
const CABO_ASSET_VERSION = 'v36-cabeca-rigida-hd-1';
(function healAssetMismatch() {
  try {
    const loaded = getComputedStyle(document.documentElement)
      .getPropertyValue('--cabo-asset-version').trim();
    /* Também confere o marcador do HTML: JS novo com HTML antigo
       (sem data-asset-version, ex.: sem as etiquetas de lado) é
       mistura de versões do mesmo jeito que CSS antigo. */
    const htmlVersion = document.documentElement.dataset.assetVersion || '';
    if ((loaded === CABO_ASSET_VERSION && htmlVersion === CABO_ASSET_VERSION) ||
        !navigator.onLine || !('caches' in window)) return;
    if (sessionStorage.getItem('caboAssetHeal') === CABO_ASSET_VERSION) return;
    sessionStorage.setItem('caboAssetHeal', CABO_ASSET_VERSION);
    const clearCaches = caches.keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .catch(() => {});
    const unregister = ('serviceWorker' in navigator)
      ? navigator.serviceWorker.getRegistrations()
          .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
          .catch(() => {})
      : Promise.resolve();
    Promise.all([clearCaches, unregister]).then(() => location.reload());
  } catch (e) { /* sem autocorreção, o jogo segue como estiver */ }
})();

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

/* Níveis plausíveis das perguntas prontas (relativos à turma do
   banco: palavra muito comum = fácil; menos comum ou com
   distrator que confunde = média/difícil), para a dificuldade
   mesclável funcionar também na demonstração e nos bancos
   prontos. Pergunta fora do mapa fica 'facil'. */
const BUILTIN_QUESTION_LEVELS = {
  'pronto-animais-demo': {
    "Como se diz 'vaca' em inglês?": 'media',
    "Como se diz 'pato' em inglês?": 'media',
    "Como se diz 'leão' em inglês?": 'media',
    "'Snake' significa peixe.": 'media',
    "'Mouse' significa elefante.": 'dificil',
    "Como se diz 'coelho' em inglês?": 'dificil',
    "Como se diz 'cabra' em inglês?": 'dificil',
    "Como se diz 'macaco' em inglês?": 'dificil'
  },
  'pronto-frutas-comidas': {
    "Como se diz 'morango' em inglês?": 'media',
    "Como se diz 'uva' em inglês?": 'media',
    "Como se diz 'queijo' em inglês?": 'media',
    "Como se diz 'ovo' em inglês?": 'media',
    "Como se diz 'pão' em inglês?": 'dificil',
    "Como se diz 'arroz' em inglês?": 'dificil',
    "'Egg' significa queijo.": 'dificil'
  },
  'pronto-cores-numeros': {
    "Como se diz 'preto' em inglês?": 'media',
    "Como se diz 'branco' em inglês?": 'media',
    "'Pink' significa rosa.": 'media',
    "Como se diz o número 7 em inglês?": 'media',
    "Como se diz o número 10 em inglês?": 'media',
    "Como se diz o número 12 em inglês?": 'dificil',
    "Como se diz o número 20 em inglês?": 'dificil',
    "'Brown' significa roxo.": 'dificil'
  },
  'pronto-objetos-escola': {
    "Como se diz 'caderno' em inglês?": 'media',
    "Como se diz 'mochila' em inglês?": 'media',
    "Como se diz 'cadeira' em inglês?": 'media',
    "Como se diz 'régua' em inglês?": 'media',
    "Como se diz 'borracha' (de apagar) em inglês?": 'dificil',
    "Como se diz 'tesoura' em inglês?": 'dificil',
    "'Board' pode ser a lousa/quadro da sala.": 'dificil',
    "'Pen' significa tesoura.": 'dificil'
  },
  'pronto-familia': {
    "Como se diz 'avó' em inglês?": 'media',
    "Como se diz 'avô' em inglês?": 'media',
    "Como se diz 'bebê' em inglês?": 'media',
    "'Son' significa filho.": 'media',
    "Como se diz 'família' em inglês?": 'dificil',
    "Como se diz 'amigo' ou 'amiga' em inglês?": 'dificil',
    "Como se diz 'crianças' em inglês?": 'dificil',
    "'Daughter' significa mãe.": 'dificil'
  }
};
BUILTIN_BANKS.forEach((bank) => {
  const levels = BUILTIN_QUESTION_LEVELS[bank.id] || {};
  bank.difficulties = ['facil', 'media', 'dificil'];
  bank.questions.forEach((question) => {
    question.difficulty = levels[question.question] || 'facil';
  });
});

const SAVED_KEY = 'caboDeGuerra.partidasSalvas.v1';
const BANKS_KEY = 'caboDeGuerra.bancosOffline.v1';
const CONNECTIONS_KEY = 'caboDeGuerra.planilhasConectadas.v1';
const MUTE_KEY = 'caboDeGuerra.mudo.v1';
const DRAFT_KEY = 'caboDeGuerra.rascunhoPartida.v1';
const REVIEW_KEY = 'caboDeGuerra.revisaoIa.v1';
/* Imagens personalizadas dos personagens: SOMENTE neste
   aparelho, na chave do perfil. Nunca vão para servidor,
   repositório ou planilha — e ficam fora da fotografia de
   sincronização futura (serializeProfileData). */
const CUSTOM_IMAGES_KEY = 'caboDeGuerra.imagensPersonalizadas.v1';
const ACCESS_CODE_KEY = 'caboDeGuerra.codigoAcesso.v1';
const VISUAL_STYLE_KEY = 'caboDeGuerra.estiloVisualArena.v1';
const MAX_IMPORTED_BANKS = 40;
const MAX_CONNECTIONS = 20;
const MAX_QUESTIONS_PER_BANK = 200;
const MAX_BANKS_STORAGE_CHARS = 2000000;
const AUTO_SYNC_INTERVAL_MS = 15 * 60 * 1000;
const MIN_AUTO_SYNC_INTERVAL_MS = 60 * 1000;
const ROPE_LIMIT = 6;
const LOCK_MS = 3000;

/* ============================================================
   Perfis pessoais de professor (modelo híbrido)
   - Perfil local sem login: cada professor tem seu espaço
     isolado neste aparelho/navegador. TODOS os dados pessoais
     (bancos, planilhas conectadas, rascunhos, mediação, som)
     vivem em chaves próprias do perfil ativo; bancos prontos
     são comuns. Trocar de perfil troca a experiência inteira.
   - Porta para login: cada perfil tem id estável e accountId
     (nulo por enquanto) e os dados são serializáveis por
     perfil (serializeProfileData), prontos para sincronizar
     quando o dono do site conectar um serviço de contas
     (Google/e-mail). Nada aqui simula login nem pede senha.
   - PIN opcional de 4 dígitos: trava de conveniência neste
     aparelho, não segurança forte. Nunca em texto puro: só
     hash com sal (hashPin/verifyPin).
   As funções puras abaixo recebem o storage por parâmetro
   para poderem ser testadas isoladamente.
   ============================================================ */

const PROFILES_KEY = 'caboDeGuerra.perfis.v1';
const ACTIVE_PROFILE_KEY = 'caboDeGuerra.perfilAtivo.v1';
const PROFILE_DATA_KEYS = [SAVED_KEY, BANKS_KEY, CONNECTIONS_KEY, MUTE_KEY, DRAFT_KEY, REVIEW_KEY, CUSTOM_IMAGES_KEY, ACCESS_CODE_KEY, VISUAL_STYLE_KEY];
const PROFILE_COLORS = ['#2f7bff', '#f04438', '#f5b301', '#37b24d', '#9b5de5', '#00b4d8', '#f15bb5', '#ff8c42'];
const MAX_PROFILES = 12;

/* __PROFILE_PURE_START__ */

function profileDataKey(baseKey, profileId) {
  return baseKey + '.perfil.' + profileId;
}

function profileInitial(name) {
  const clean = String(name || '').trim().replace(/^(prof\.?|professor[a]?)\s+/i, '');
  const letter = (clean || String(name || '').trim() || 'P').charAt(0).toUpperCase();
  return letter || 'P';
}

function sanitizeProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim().slice(0, 80);
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return null;
  const name = String(raw.name || '').trim().slice(0, 40) || 'Meu perfil';
  const color = PROFILE_COLORS.includes(raw.color) ? raw.color : PROFILE_COLORS[0];
  return {
    id,
    name,
    color,
    accountId: raw.accountId ? String(raw.accountId).slice(0, 120) : null,
    pinSalt: raw.pinSalt ? String(raw.pinSalt).slice(0, 64) : '',
    pinHash: raw.pinHash ? String(raw.pinHash).slice(0, 128) : '',
    createdAt: raw.createdAt ? String(raw.createdAt).slice(0, 40) : null
  };
}

function createProfileRecord(name, color, id, createdAt) {
  return sanitizeProfile({
    id,
    name: String(name || '').trim() || 'Meu perfil',
    color,
    accountId: null,
    pinSalt: '',
    pinHash: '',
    createdAt
  });
}

/* Hash simples com sal e muitas rodadas (FNV-1a encadeado).
   É trava de conveniência local, não criptografia forte. */
function hashPin(pin, salt) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const text = String(salt || '') + ':' + String(pin || '');
  for (let round = 0; round < 2000; round++) {
    for (let i = 0; i < text.length; i++) {
      h1 ^= text.charCodeAt(i) + round;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= h1 >>> 13;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0');
}

function verifyPin(profile, pin) {
  if (!profile || !profile.pinHash) return true;
  if (!/^\d{4}$/.test(String(pin || ''))) return false;
  return hashPin(pin, profile.pinSalt) === profile.pinHash;
}

/* Migração sem perda: copia cada chave legada (sem perfil) para a
   chave do primeiro perfil e só apaga a legada depois de conferir
   a cópia. Se a chave do perfil já existir, ela vence (não
   sobrescreve) e a legada é removida para não misturar depois. */
function migrateLegacyData(storage, profileId, baseKeys) {
  const moved = [];
  (baseKeys || []).forEach((baseKey) => {
    let legacy = null;
    try { legacy = storage.getItem(baseKey); } catch (e) { legacy = null; }
    if (legacy == null) return;
    const target = profileDataKey(baseKey, profileId);
    let existing = null;
    try { existing = storage.getItem(target); } catch (e) { existing = null; }
    try {
      if (existing == null) storage.setItem(target, legacy);
      if (storage.getItem(target) != null) {
        storage.removeItem(baseKey);
        moved.push(baseKey);
      }
    } catch (e) { /* sem espaço: mantém a legada, tenta no próximo uso */ }
  });
  return moved;
}

function deleteProfileData(storage, profileId, baseKeys) {
  (baseKeys || []).forEach((baseKey) => {
    try { storage.removeItem(profileDataKey(baseKey, profileId)); } catch (e) { /* ignora */ }
  });
}

/* Fotografia serializável do espaço pessoal, pronta para a futura
   sincronização com login (accountId vincula perfil ↔ conta). */
function serializeProfileData(storage, profile, baseKeys) {
  const data = {};
  (baseKeys || []).forEach((baseKey) => {
    /* Imagens personalizadas e código de acesso moram só neste aparelho:
       fora da fotografia, para nunca subirem numa sincronização futura. */
    if (baseKey === 'caboDeGuerra.imagensPersonalizadas.v1' ||
        baseKey === 'caboDeGuerra.codigoAcesso.v1') return;
    let raw = null;
    try { raw = storage.getItem(profileDataKey(baseKey, profile.id)); } catch (e) { raw = null; }
    if (raw == null) { data[baseKey] = null; return; }
    try { data[baseKey] = JSON.parse(raw); } catch (e) { data[baseKey] = raw; }
  });
  return {
    profile: {
      id: profile.id, name: profile.name, color: profile.color,
      accountId: profile.accountId || null, createdAt: profile.createdAt || null
    },
    data
  };
}

/* __PROFILE_PURE_END__ */

function newProfileId() {
  return 'prof-' + Date.now().toString(36) + '-' +
    Math.random().toString(36).slice(2, 8);
}

function newPinSalt() {
  return Math.random().toString(36).slice(2, 10) +
    Math.random().toString(36).slice(2, 10);
}

let profiles = [];
let activeProfileId = null;
/* Só o perfil ativo pode estar destravado; trocar de perfil ou
   recarregar a página pede o PIN de novo. */
let unlockedProfileId = null;

function activeProfile() {
  return profiles.find((p) => p.id === activeProfileId) || profiles[0] || null;
}

function profileLocked() {
  const profile = activeProfile();
  return Boolean(profile && profile.pinHash && unlockedProfileId !== profile.id);
}

function saveProfiles() {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
    localStorage.setItem(ACTIVE_PROFILE_KEY, activeProfileId || '');
  } catch (e) { /* armazenamento bloqueado: perfis valem nesta sessão */ }
}

/* Carrega os perfis; na primeira vez (ou vindo da versão sem
   perfis), cria o primeiro perfil e migra os dados atuais para
   ele, sem perda e sem bloquear o jogo pedindo nome. */
function loadProfiles() {
  let stored = [];
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    stored = Array.isArray(parsed) ? parsed.map(sanitizeProfile).filter(Boolean) : [];
  } catch (e) { stored = []; }
  /* ids duplicados não podem misturar espaços pessoais */
  const seen = new Set();
  profiles = stored.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  }).slice(0, MAX_PROFILES);

  let storedActive = '';
  try { storedActive = localStorage.getItem(ACTIVE_PROFILE_KEY) || ''; } catch (e) { storedActive = ''; }

  if (!profiles.length) {
    const first = createProfileRecord(
      'Meu perfil', PROFILE_COLORS[0], newProfileId(), new Date().toISOString());
    profiles = [first];
    activeProfileId = first.id;
    migrateLegacyData(localStorage, first.id, PROFILE_DATA_KEYS);
    saveProfiles();
    return;
  }
  activeProfileId = profiles.some((p) => p.id === storedActive)
    ? storedActive
    : profiles[0].id;
  /* Legadas que tenham sobrado (ex.: migração interrompida) vão
     para o perfil ativo, nunca ficam soltas misturando espaços. */
  migrateLegacyData(localStorage, activeProfileId, PROFILE_DATA_KEYS);
}

loadProfiles();

/* Acesso aos dados pessoais: sempre na chave do perfil ativo.
   Com o perfil travado por PIN, leitura devolve vazio e escrita
   é recusada — nada vaza nem sobrescreve o espaço travado. */
function profileStorageGet(baseKey) {
  if (profileLocked()) return null;
  try { return localStorage.getItem(profileDataKey(baseKey, activeProfileId)); }
  catch (e) { return null; }
}

function profileStorageSet(baseKey, value) {
  if (profileLocked()) throw new Error('Perfil travado por PIN.');
  localStorage.setItem(profileDataKey(baseKey, activeProfileId), value);
}

function profileStorageRemove(baseKey) {
  if (profileLocked()) return;
  try { localStorage.removeItem(profileDataKey(baseKey, activeProfileId)); }
  catch (e) { /* ignora */ }
}



/* ============================================================
   Pacotes temáticos de personagens (v31)
   A lista vive num lugar só: para criar um pacote novo, some
   uma entrada aqui, os acessórios .acc-<tema> nos bonecos do
   index.html e as regras de exibição no styles.css — o resto
   (seletor, rascunho, perfil, partida, revanche) acompanha.
   Tudo original, sem personagem famoso/protegido. O futuro
   protótipo 3D troca a renderização da arena sem mexer nesta
   lista nem na escolha salva do professor.
   Funções puras para teste isolado.
   ============================================================ */

/* __CHARACTER_PACK_PURE_START__ */

const CHARACTER_PACKS = [
  { id: 'classico', label: 'Clássico', blue: 'bonecos clássicos', red: 'bonecos clássicos' },
  { id: 'piratas', label: 'Piratas × Ninjas', blue: 'piratas', red: 'ninjas' },
  { id: 'robos', label: 'Robôs × Dinossauros', blue: 'robôs', red: 'dinossauros' },
  { id: 'astronautas', label: 'Astronautas × Alienígenas', blue: 'astronautas', red: 'alienígenas' },
  { id: 'animais', label: 'Animais', blue: 'gatos', red: 'cachorros' },
  { id: 'personalizados', label: 'Personalizados (minhas imagens)', blue: 'sua imagem azul', red: 'sua imagem vermelha' }
];

function normalizeCharacterPack(value) {
  return CHARACTER_PACKS.some((pack) => pack.id === value) ? value : 'classico';
}

function characterPackInfo(value) {
  const id = normalizeCharacterPack(value);
  return CHARACTER_PACKS.find((pack) => pack.id === id);
}

/* Retorno imediato da escolha: quem é quem em cada lado. */
function characterPackHint(value, custom) {
  const pack = characterPackInfo(value);
  if (pack.id === 'classico') {
    return 'Personagens clássicos: os bonecos de sempre dos dois lados. Fica salvo no seu perfil.';
  }
  if (pack.id === 'personalizados') {
    const hasBlue = Boolean(custom && custom.blue);
    const hasRed = Boolean(custom && custom.red);
    if (hasBlue && hasRed) {
      return 'Personagens personalizados: sua imagem azul × sua imagem vermelha, só neste aparelho. Fica salvo no seu perfil.';
    }
    const missing = !hasBlue && !hasRed ? 'dos dois times'
      : (!hasBlue ? 'do time azul' : 'do time vermelho');
    return 'Falta enviar a imagem ' + missing + ' abaixo — até lá, esse lado joga com os bonecos clássicos. Fica salvo no seu perfil.';
  }
  return 'Personagens: azul de ' + pack.blue + ' × vermelho de ' + pack.red +
    '. Os nomes dos times continuam os seus. Fica salvo no seu perfil.';
}

/* __CHARACTER_PACK_PURE_END__ */

/* ============================================================
   Modos de pergunta da partida
   - "diferentes": cada time com sua questão simultânea (dois
     cards), pareadas por equivalência — mesma categoria
     pedagógica e mesmo tipo quando possível, tamanho parecido
     e vizinhança na ordem aprovada (progressão preservada).
   - "mesma": comando único e central para os dois times;
     alternativas embaralhadas diferente por lado.
   Rodada ímpar no modo diferentes vira comando unificado —
   nenhuma questão é inventada nem repetida na mesma rodada.
   Funções puras para teste isolado.
   ============================================================ */

/* __QUESTION_MODE_PURE_START__ */

function normalizeQuestionMode(value) {
  return value === 'mesma' ? 'mesma' : 'diferentes';
}

function questionPairCost(a, b, distance) {
  let cost = 0;
  /* Justiça entre times: parear preferencialmente o mesmo nível de
     dificuldade (pesa mais que a categoria pedagógica). */
  const levelA = validDifficulty(a && a.difficulty);
  const levelB = validDifficulty(b && b.difficulty);
  if (levelA && levelB) {
    cost += Math.abs(DIFFICULTY_LEVELS.indexOf(levelA) -
      DIFFICULTY_LEVELS.indexOf(levelB)) * 120;
  } else if (levelA || levelB) {
    cost += 30;
  }
  if (a.category && b.category) cost += a.category === b.category ? 0 : 100;
  else if (a.category || b.category) cost += 25;
  if ((a.type || 'multiple') !== (b.type || 'multiple')) cost += 60;
  cost += Math.min(40, Math.abs(String(a.question || '').length -
    String(b.question || '').length) / 4);
  cost += Math.abs((a.options || []).length - (b.options || []).length) * 5;
  cost += Math.max(0, distance || 0) * 8;
  return cost;
}

function buildQuestionRounds(questions, mode) {
  const list = Array.isArray(questions) ? questions : [];
  if (normalizeQuestionMode(mode) === 'mesma' || list.length < 2) {
    return list.map((q) => ({ blue: q, red: q, shared: true }));
  }
  const remaining = list.map((q, i) => i);
  const rounds = [];
  while (remaining.length > 1) {
    const blueIndex = remaining.shift();
    let bestPos = 0;
    let bestCost = Infinity;
    remaining.forEach((redIndex, pos) => {
      const cost = questionPairCost(list[blueIndex], list[redIndex], redIndex - blueIndex);
      if (cost < bestCost) { bestCost = cost; bestPos = pos; }
    });
    const redIndex = remaining.splice(bestPos, 1)[0];
    rounds.push({ blue: list[blueIndex], red: list[redIndex], shared: false });
  }
  if (remaining.length === 1) {
    const q = list[remaining[0]];
    rounds.push({ blue: q, red: q, shared: true });
  }
  return rounds;
}

function questionRoundsSummary(count, mode) {
  const n = Math.max(0, Number(count) || 0);
  if (!n) return '';
  if (normalizeQuestionMode(mode) === 'mesma') {
    return n + (n === 1 ? ' pergunta rende 1 rodada' : ' perguntas rendem ' + n + ' rodadas') +
      ' no modo mesma pergunta (comando unificado).';
  }
  const pairs = Math.floor(n / 2);
  const rounds = pairs + (n % 2);
  return n + ' perguntas rendem ' + rounds + (rounds === 1 ? ' rodada' : ' rodadas') +
    ' no modo perguntas diferentes (' + pairs +
    (pairs === 1 ? ' par' : ' pares') +
    (n % 2 ? ' + 1 comando unificado com a última' : '') + ').';
}

/* __QUESTION_MODE_PURE_END__ */

/* ============================================================
   Controles de sala de aula (v32): teclado dividido + gamepad
   Permite jogar em projetor comum (sem lousa touch) com dois
   alunos no mesmo teclado ou dois controles USB:
   - Time Azul (esquerda): A S D F ou 1 2 3 4
   - Time Vermelho (direita): J K L Ç (;) ou 7 8 9 0 ou Numpad 1–4
   - Professor: Esc/P pausa · T tela cheia · V voz · M som · Espaço avança
   Funções puras para teste isolado.
   ============================================================ */

/* __INPUT_PURE_START__ */

const BLUE_KEY_LABELS = ['A', 'S', 'D', 'F'];
const RED_KEY_LABELS = ['J', 'K', 'L', 'Ç'];

function optionKeyLabel(side, slotIndex) {
  const list = side === 'red' ? RED_KEY_LABELS : BLUE_KEY_LABELS;
  return Number.isInteger(slotIndex) && slotIndex >= 0 && slotIndex < list.length
    ? list[slotIndex] : '';
}

function resolveClassroomKeyAction(eventLike) {
  if (!eventLike || eventLike.ctrlKey || eventLike.altKey || eventLike.metaKey || eventLike.repeat) {
    return null;
  }
  const tag = String(eventLike.targetTag || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || eventLike.isContentEditable) {
    return null;
  }
  const code = String(eventLike.code || '');
  const key = String(eventLike.key || '').toLowerCase();

  if (key === 'escape' || code === 'Escape') return { type: 'pause' };
  if (code === 'KeyP' || (!code && key === 'p')) return { type: 'pause' };
  if (code === 'KeyT' || (!code && key === 't')) return { type: 'fullscreen' };
  if (code === 'KeyV' || (!code && key === 'v')) return { type: 'speak' };
  if (code === 'KeyM' || (!code && key === 'm')) return { type: 'mute' };
  if (code === 'Space' || key === ' ' || code === 'Enter' || key === 'enter') {
    return { type: 'advance', isButtonTarget: tag === 'BUTTON' || tag === 'A' };
  }

  // Numpad fica fisicamente à direita: priorizado para o Time Vermelho antes de key '1'..'4'.
  if (code === 'Numpad1' || code === 'Numpad7') return { type: 'answer', side: 'red', slot: 0 };
  if (code === 'Numpad2' || code === 'Numpad8') return { type: 'answer', side: 'red', slot: 1 };
  if (code === 'Numpad3' || code === 'Numpad9') return { type: 'answer', side: 'red', slot: 2 };
  if (code === 'Numpad4' || code === 'Numpad0') return { type: 'answer', side: 'red', slot: 3 };

  if (code === 'KeyA' || key === 'a' || code === 'Digit1' || (!code && key === '1')) {
    return { type: 'answer', side: 'blue', slot: 0 };
  }
  if (code === 'KeyS' || key === 's' || code === 'Digit2' || (!code && key === '2')) {
    return { type: 'answer', side: 'blue', slot: 1 };
  }
  if (code === 'KeyD' || key === 'd' || code === 'Digit3' || (!code && key === '3')) {
    return { type: 'answer', side: 'blue', slot: 2 };
  }
  if (code === 'KeyF' || key === 'f' || code === 'Digit4' || (!code && key === '4')) {
    return { type: 'answer', side: 'blue', slot: 3 };
  }

  if (code === 'KeyJ' || key === 'j' || code === 'Digit7' || (!code && key === '7')) {
    return { type: 'answer', side: 'red', slot: 0 };
  }
  if (code === 'KeyK' || key === 'k' || code === 'Digit8' || (!code && key === '8')) {
    return { type: 'answer', side: 'red', slot: 1 };
  }
  if (code === 'KeyL' || key === 'l' || code === 'Digit9' || (!code && key === '9')) {
    return { type: 'answer', side: 'red', slot: 2 };
  }
  if (code === 'Semicolon' || key === 'ç' || key === ';' || code === 'Digit0' || (!code && key === '0')) {
    return { type: 'answer', side: 'red', slot: 3 };
  }
  return null;
}

/* __INPUT_PURE_END__ */

/* ============================================================
   Estatísticas formativas e gráfico do cabo de guerra (v32)
   Calcula medalhas da turma (resposta mais rápida, sequência,
   viradas/defesas heroicas), rodadas que precisam de reforço
   e pontos normalizados do gráfico SVG da corda.
   Funções puras para teste isolado.
   ============================================================ */

/* __STATS_PURE_START__ */

function detectMatchPointSide(rope, limit) {
  const safeLimit = Math.max(2, Number(limit) || 6);
  const r = Number(rope) || 0;
  if (Math.abs(r) >= safeLimit) return null;
  if (r <= -(safeLimit - 1)) return 'blue';
  if (r >= safeLimit - 1) return 'red';
  return null;
}

function summarizeMatchStats(results, ropeHistory, teamNames, ropeLimit) {
  const safeResults = Array.isArray(results) ? results : [];
  const names = Object.assign({ blue: 'Time Azul', red: 'Time Vermelho' }, teamNames || {});
  const limit = Math.max(2, Number(ropeLimit) || 6);
  const history = Array.isArray(ropeHistory) && ropeHistory.length
    ? ropeHistory.map((v) => Math.max(-limit, Math.min(limit, Number(v) || 0)))
    : [0];

  let fastest = null;
  let curBlue = 0;
  let curRed = 0;
  let bestBlue = 0;
  let bestRed = 0;
  let heroSaves = 0;
  let played = 0;
  let answered = 0;
  let timeouts = 0;
  let skips = 0;
  const needsReviewRounds = [];

  safeResults.forEach((res, idx) => {
    if (!res) return;
    played += 1;
    if (res.winner === 'blue' || res.winner === 'red') {
      answered += 1;
      if (res.heroSave) heroSaves += 1;
      if (res.winner === 'blue') {
        curBlue += 1;
        curRed = 0;
        if (curBlue > bestBlue) bestBlue = curBlue;
      } else {
        curRed += 1;
        curBlue = 0;
        if (curRed > bestRed) bestRed = curRed;
      }
      if (Number.isFinite(res.reactionMs) && res.reactionMs >= 100) {
        if (!fastest || res.reactionMs < fastest.reactionMs) {
          fastest = {
            side: res.winner,
            teamName: names[res.winner],
            reactionMs: Math.round(res.reactionMs),
            roundNumber: idx + 1
          };
        }
      }
      if (res.hadWrongAttempt) needsReviewRounds.push(idx);
    } else {
      curBlue = 0;
      curRed = 0;
      if (res.reason === 'timeout') timeouts += 1;
      if (res.reason === 'skip') skips += 1;
      needsReviewRounds.push(idx);
    }
  });

  let leadChanges = 0;
  let lastLeader = null;
  history.forEach((r) => {
    const leader = r < 0 ? 'blue' : (r > 0 ? 'red' : null);
    if (leader && lastLeader && leader !== lastLeader) leadChanges += 1;
    if (leader) lastLeader = leader;
  });

  let bestStreak = null;
  if (bestBlue > 0 || bestRed > 0) {
    if (bestBlue >= bestRed) {
      bestStreak = { side: 'blue', teamName: names.blue, count: bestBlue, tied: bestBlue === bestRed };
    } else {
      bestStreak = { side: 'red', teamName: names.red, count: bestRed, tied: false };
    }
  }

  const width = 560;
  const height = 110;
  const padX = 24;
  const padY = 16;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  const midY = padY + usableH / 2;
  const stepCount = Math.max(1, history.length - 1);
  const chartPoints = history.map((ropeVal, i) => {
    const x = history.length === 1 ? width / 2 : padX + (i / stepCount) * usableW;
    // rope negativo = azul (topo, y menor); positivo = vermelho (base, y maior)
    const y = midY + (ropeVal / limit) * (usableH / 2);
    return { index: i, rope: ropeVal, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  return {
    played,
    answered,
    timeouts,
    skips,
    fastest,
    bestStreak,
    heroSaves,
    leadChanges,
    needsReviewRounds,
    chart: { width, height, midY, padX, padY, points: chartPoints }
  };
}

/* __STATS_PURE_END__ */

const $ = (id) => document.getElementById(id);

const els = {
  setupScreen: $('setupScreen'), reviewScreen: $('reviewScreen'),
  gameScreen: $('gameScreen'), endScreen: $('endScreen'),
  heroBlueName: $('heroBlueName'), heroRedName: $('heroRedName'),
  heroQuickDemoBtn: $('heroQuickDemoBtn'), heroArenaHost: $('heroArenaHost'),
  heroPackPills: $('heroPackPills'), visualStyleBar: $('visualStyleBar'),
  gameStyleCycleBtn: $('gameStyleCycleBtn'),
  setupTabs: $('setupTabs'), tabIaBtn: $('tabIaBtn'), tabBancosBtn: $('tabBancosBtn'),
  tabPlanilhasBtn: $('tabPlanilhasBtn'), tabAjudaBtn: $('tabAjudaBtn'),
  tabBankCountBadge: $('tabBankCountBadge'),
  matchRulesDetails: $('matchRulesDetails'), matchRulesPills: $('matchRulesPills'),
  bankRulesSummary: $('bankRulesSummary'), bankEditRulesBtn: $('bankEditRulesBtn'),
  bankImportShortcutBtn: $('bankImportShortcutBtn'),
  sheetsTabWrap: $('sheetsTabWrap'), howCard: $('howCard'),
  reviewTitle: $('reviewTitle'), reviewMeta: $('reviewMeta'),
  reviewNotice: $('reviewNotice'), reviewSummary: $('reviewSummary'),
  reviewStatus: $('reviewStatus'), reviewMediationList: $('reviewMediationList'),
  reviewApproveAllBtn: $('reviewApproveAllBtn'),
  reviewDiscardBtn: $('reviewDiscardBtn'),
  reviewSheetNote: $('reviewSheetNote'),
  reviewCopyTsvBtn: $('reviewCopyTsvBtn'),
  reviewDownloadXlsxBtn: $('reviewDownloadXlsxBtn'),
  reviewOpenSheetBtn: $('reviewOpenSheetBtn'),
  reviewMergeSelect: $('reviewMergeSelect'),
  reviewMergeBtn: $('reviewMergeBtn'),
  reviewSheetStatus: $('reviewSheetStatus'),
  reviewStartBtn: $('reviewStartBtn'), reviewSaveBtn: $('reviewSaveBtn'),
  reviewFooterHint: $('reviewFooterHint'), reviewFooterStatus: $('reviewFooterStatus'),
  setupForm: $('setupForm'), topicInput: $('topicInput'), contentInput: $('contentInput'),
  gradeSelect: $('gradeSelect'),
  difficultyFacilInput: $('difficultyFacilInput'),
  difficultyMediaInput: $('difficultyMediaInput'),
  difficultyDificilInput: $('difficultyDificilInput'),
  difficultyHint: $('difficultyHint'),
  countSelect: $('countSelect'), timeSelect: $('timeSelect'),
  blueNameInput: $('blueNameInput'), redNameInput: $('redNameInput'),
  modeDifferentInput: $('modeDifferentInput'), modeSameInput: $('modeSameInput'),
  questionModeHint: $('questionModeHint'),
  explanationOffInput: $('explanationOffInput'), explanationOnInput: $('explanationOnInput'),
  explanationHint: $('explanationHint'),
  packClassicoInput: $('packClassicoInput'), packPiratasInput: $('packPiratasInput'),
  packRobosInput: $('packRobosInput'), packAstronautasInput: $('packAstronautasInput'),
  packAnimaisInput: $('packAnimaisInput'), packPersonalizadosInput: $('packPersonalizadosInput'),
  packHint: $('packHint'), customPackPanel: $('customPackPanel'),
  customPackStatus: $('customPackStatus'),
  customBlueDrop: $('customBlueDrop'), customBluePreview: $('customBluePreview'),
  customBlueEmpty: $('customBlueEmpty'), customBlueBtn: $('customBlueBtn'),
  customBlueRemoveBtn: $('customBlueRemoveBtn'), customBlueFile: $('customBlueFile'),
  customRedDrop: $('customRedDrop'), customRedPreview: $('customRedPreview'),
  customRedEmpty: $('customRedEmpty'), customRedBtn: $('customRedBtn'),
  customRedRemoveBtn: $('customRedRemoveBtn'), customRedFile: $('customRedFile'),
  accessCodeWrap: $('accessCodeWrap'), accessCodeInput: $('accessCodeInput'),
  generateBtn: $('generateBtn'), generateBtnText: $('generateBtnText'),
  setupStatus: $('setupStatus'), demoOffer: $('demoOffer'), demoOfferText: $('demoOfferText'), demoBtn: $('demoBtn'),
  aiConfigNotice: $('aiConfigNotice'), aiAlertTitle: $('aiAlertTitle'), aiAlertSteps: $('aiAlertSteps'),
  aiAlertBankBtn: $('aiAlertBankBtn'), aiAlertCloseBtn: $('aiAlertCloseBtn'),
  ideaChips: $('ideaChips'), bankCard: $('bankCard'), bankList: $('bankList'), bankStatus: $('bankStatus'),
  sheetsForm: $('sheetsForm'), sheetUrlInput: $('sheetUrlInput'), sheetNameInput: $('sheetNameInput'),
  bankNameInput: $('bankNameInput'), autoSyncCheckbox: $('autoSyncCheckbox'),
  importSheetBtn: $('importSheetBtn'), sheetStatus: $('sheetStatus'),
  connectionsPanel: $('connectionsPanel'), connectionList: $('connectionList'),
  connectionStatus: $('connectionStatus'),
  defaultSheetStatus: $('defaultSheetStatus'), defaultSheetHint: $('defaultSheetHint'),
  openDefaultSheetBtn: $('openDefaultSheetBtn'),
  createSheetLink: $('createSheetLink'), createSheetStatus: $('createSheetStatus'),
  downloadTemplateBtn: $('downloadTemplateBtn'),
  uploadDropZone: $('uploadDropZone'), uploadFileInput: $('uploadFileInput'),
  uploadStatus: $('uploadStatus'),
  profileBtn: $('profileBtn'), profileAvatar: $('profileAvatar'),
  profileBtnText: $('profileBtnText'), profileQuickBtn: $('profileQuickBtn'),
  profileWelcome: $('profileWelcome'), profileWelcomeTitle: $('profileWelcomeTitle'),
  profileWelcomeText: $('profileWelcomeText'), profileWelcomeBtn: $('profileWelcomeBtn'),
  profileOverlay: $('profileOverlay'), profileCloseBtn: $('profileCloseBtn'),
  profileStatus: $('profileStatus'), profileList: $('profileList'),
  profilePinBox: $('profilePinBox'), profilePinText: $('profilePinText'),
  profilePinInput: $('profilePinInput'), profilePinBtn: $('profilePinBtn'),
  profilePinCancelBtn: $('profilePinCancelBtn'),
  profileForm: $('profileForm'), profileFormTitle: $('profileFormTitle'),
  profileNameInput: $('profileNameInput'), profileNewPinInput: $('profileNewPinInput'),
  profileColorRow: $('profileColorRow'),
  profileRemovePinWrap: $('profileRemovePinWrap'), profileRemovePin: $('profileRemovePin'),
  profileSaveBtn: $('profileSaveBtn'), profileCancelEditBtn: $('profileCancelEditBtn'),
  connectionBadge: $('connectionBadge'), offlineNotice: $('offlineNotice'), installBtn: $('installBtn'),
  muteBtn: $('muteBtn'),
  gameTopic: $('gameTopic'), gameMeta: $('gameMeta'),
  speakBtn: $('speakBtn'), fullscreenBtn: $('fullscreenBtn'),
  pauseBtn: $('pauseBtn'), skipBtn: $('skipBtn'), endBtn: $('endBtn'),
  blueScoreName: $('blueScoreName'), redScoreName: $('redScoreName'),
  blueScore: $('blueScore'), redScore: $('redScore'),
  blueStreak: $('blueStreak'), redStreak: $('redStreak'),
  roundLabel: $('roundLabel'), goldenBadge: $('goldenBadge'), matchPointBadge: $('matchPointBadge'),
  timerBar: $('timerBar'), timerLabel: $('timerLabel'),
  arena: $('arena'), rope: $('rope'), roundResult: $('roundResult'),
  sharedQuestion: $('sharedQuestion'), explanationPair: $('explanationPair'),
  explanationBox: $('explanationBox'), explanationTitle: $('explanationTitle'),
  explanationText: $('explanationText'), nextBtn: $('nextBtn'),
  bluePanel: $('bluePanel'), redPanel: $('redPanel'),
  bluePanelName: $('bluePanelName'), redPanelName: $('redPanelName'),
  pauseOverlay: $('pauseOverlay'), resumeBtn: $('resumeBtn'),
  winnerTitle: $('winnerTitle'), finalScore: $('finalScore'), finalDetail: $('finalDetail'),
  matchHighlights: $('matchHighlights'), ropeChartWrap: $('ropeChartWrap'), ropeChartBox: $('ropeChartBox'),
  reviewLead: $('reviewLead'),
  rematchBtn: $('rematchBtn'), replayBtn: $('replayBtn'), newThemeBtn: $('newThemeBtn'),
  printSummaryBtn: $('printSummaryBtn'),
  reviewList: $('reviewList'), sourcesBox: $('sourcesBox'), sourcesList: $('sourcesList'),
  confetti: $('confetti')
};

const state = {
  topic: '', content: '', grade: '', difficulty: 'media', difficulties: ['media'],
  demo: false, sourceLabel: '', bankNotice: '',
  questions: [], sources: [], questionMode: 'diferentes', explanationBetweenRounds: false,
  characterPack: 'classico', rounds: [],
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
  results: [], // por rodada: { winner, reason, reactionMs, heroSave, hadWrongAttempt }
  ropeHistory: [0],
  roundStartedAt: 0, pausedAt: 0, pausedAccumMs: 0, lastTickSecond: null,
  timerId: null, lockId: null,
  advanceTimerId: null, advanceDeadline: 0, advanceRemainingMs: 0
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
  document.body.dataset.screen = name;
  els.setupScreen.hidden = name !== 'setup';
  els.reviewScreen.hidden = name !== 'review';
  els.gameScreen.hidden = name !== 'game';
  els.endScreen.hidden = name !== 'end';
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'game') {
    acquireWakeLock();
    ensureGamepadLoop();
  } else {
    releaseWakeLock();
    if (typeof stopSpeech === 'function') stopSpeech();
  }
  if (name === 'setup' && !profileLocked() &&
      typeof sheetSync !== 'undefined' && sheetSync.hasPending()) {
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
try { muted = profileStorageGet(MUTE_KEY) === '1'; } catch (e) { /* sem localStorage */ }

function updateMuteBtn() {
  els.muteBtn.textContent = muted ? 'Som: desligado' : 'Som: ligado';
  els.muteBtn.setAttribute('aria-pressed', String(muted));
}

function beep(freq, startOffset, duration, type, peakGain) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const t = audioCtx.currentTime + startOffset;
  const peak = typeof peakGain === 'number' ? peakGain : 0.18;
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

/* Sopro curto filtrado (tração física da corda), 100% WebAudio */
function ropeWhoosh(startOffset, duration, peakGain) {
  if (!audioCtx) return;
  try {
    const sampleRate = audioCtx.sampleRate || 44100;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = audioCtx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 1.6;
    const gain = audioCtx.createGain();
    const t = audioCtx.currentTime + startOffset;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peakGain || 0.09, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(gain).connect(audioCtx.destination);
    src.start(t);
    src.stop(t + duration + 0.03);
  } catch (e) { /* fallback silencioso */ }
}

function playSound(kind) {
  if (muted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { return; }
  if (kind === 'correct') {
    beep(660, 0, 0.15, 'sine', 0.18);
    beep(880, 0.11, 0.22, 'sine', 0.2);
    ropeWhoosh(0.04, 0.24, 0.08);
  } else if (kind === 'wrong') {
    beep(220, 0, 0.2, 'square', 0.13);
    beep(174, 0.13, 0.24, 'square', 0.13);
  } else if (kind === 'golden') {
    beep(784, 0, 0.13, 'triangle', 0.2);
    beep(988, 0.1, 0.13, 'triangle', 0.2);
    beep(1319, 0.2, 0.28, 'sine', 0.22);
    ropeWhoosh(0.05, 0.3, 0.11);
  } else if (kind === 'combo') {
    [587, 740, 880, 1175].forEach((f, i) => beep(f, i * 0.08, 0.18, 'triangle', 0.19));
    ropeWhoosh(0.06, 0.28, 0.1);
  } else if (kind === 'heroSave') {
    [523, 659, 880, 1047, 1319].forEach((f, i) => beep(f, i * 0.075, 0.22, 'triangle', 0.21));
    ropeWhoosh(0.05, 0.32, 0.12);
  } else if (kind === 'matchPoint') {
    beep(587, 0, 0.12, 'sawtooth', 0.09);
    beep(880, 0.13, 0.2, 'sawtooth', 0.1);
  } else if (kind === 'roundStart') {
    beep(440, 0, 0.08, 'sine', 0.07);
    beep(587, 0.07, 0.11, 'sine', 0.08);
  } else if (kind === 'goldenStart') {
    [587, 740, 880, 1175].forEach((f, i) => beep(f, i * 0.085, 0.16, 'sine', 0.12));
  } else if (kind === 'tick') {
    beep(880, 0, 0.045, 'triangle', 0.065);
  } else if (kind === 'tickFinal') {
    beep(1175, 0, 0.075, 'triangle', 0.11);
  } else if (kind === 'win') {
    [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.15, 0.32, 'sine', 0.21));
  } else if (kind === 'timeout') {
    beep(392, 0, 0.18, 'triangle', 0.14);
    beep(311, 0.15, 0.26, 'triangle', 0.14);
  }
}

/* ---------------- leitura em voz alta (Web Speech API, offline) ---------------- */
let isSpeakingRound = false;

function updateSpeakBtn() {
  if (!els.speakBtn) return;
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    els.speakBtn.hidden = true;
    return;
  }
  els.speakBtn.textContent = isSpeakingRound ? 'Parar leitura' : 'Ler pergunta';
  els.speakBtn.setAttribute('aria-pressed', String(isSpeakingRound));
}

function stopSpeech() {
  if (!('speechSynthesis' in window)) return;
  try { window.speechSynthesis.cancel(); } catch (e) { /* ignora */ }
  isSpeakingRound = false;
  updateSpeakBtn();
}

function speakCurrentRound() {
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
  if (els.gameScreen.hidden || state.paused) return;
  if (isSpeakingRound || window.speechSynthesis.speaking) {
    stopSpeech();
    return;
  }
  const round = currentRound();
  if (!round || !round.blue) return;
  const text = round.shared
    ? round.blue.question
    : (state.teamNames.blue + ': ' + round.blue.question + '. ' +
       state.teamNames.red + ': ' + round.red.question);
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'pt-BR';
    utter.rate = 0.98;
    utter.onend = () => { isSpeakingRound = false; updateSpeakBtn(); };
    utter.onerror = () => { isSpeakingRound = false; updateSpeakBtn(); };
    isSpeakingRound = true;
    updateSpeakBtn();
    window.speechSynthesis.speak(utter);
  } catch (e) {
    isSpeakingRound = false;
    updateSpeakBtn();
  }
}

if (els.speakBtn) {
  updateSpeakBtn();
  els.speakBtn.addEventListener('click', speakCurrentRound);
}

/* ---------------- partidas salvas ---------------- */

function loadSaved() {
  try {
    const raw = profileStorageGet(SAVED_KEY);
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
    profileStorageSet(SAVED_KEY, JSON.stringify(list.slice(0, 12)));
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

/*
 * URL do botão "Criar uma planilha nova".
 *
 * O modelo formatado fica hospedado no próprio site, em /api/modelo
 * (mesma origem, gerado por api/modelo.js a partir de
 * modelo-planilha.js). O botão abre esse arquivo no visualizador do
 * Google (docs.google.com/viewer, o endereço atual do visualizador;
 * o antigo gview redireciona para ele). Lá, ao escolher "Abrir com
 * Planilhas Google", a cópia fica salva no Drive da conta logada, já
 * com o nome padrão e a estrutura do modelo — sem login no jogo e
 * sem Google Cloud. É um caminho do Google que pode mudar, por isso
 * a interface mantém o download do modelo como alternativa.
 *
 * Retorna null quando o Google não conseguiria buscar o arquivo:
 * file://, localhost e endereços de rede local/privada. Nesses casos
 * a interface avisa e oferece o download do modelo.
 */
function googleViewerTemplateUrl(locationLike) {
  const loc = locationLike || {};
  const protocol = String(loc.protocol || '');
  const hostname = String(loc.hostname || '').toLowerCase();
  const origin = String(loc.origin || '');
  if (protocol !== 'https:' && protocol !== 'http:') return null;
  if (!origin || origin === 'null' || !hostname) return null;
  if (hostname === 'localhost' || hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') || hostname === '::1' ||
      hostname === '[::1]') {
    return null;
  }
  const ipv4 = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 10 || a === 127 || a === 0 ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 169 && b === 254)) {
      return null;
    }
  }
  const templateUrl = origin.replace(/\/+$/, '') + '/api/modelo';
  return 'https://docs.google.com/viewer?url=' + encodeURIComponent(templateUrl);
}

/*
 * Rascunho da configuração da partida: valida o que foi guardado
 * contra as opções que existem hoje nos selects. Valor inválido ou
 * ausente vira null (mantém o padrão da tela); textos são cortados
 * nos mesmos limites dos campos. Nunca lança.
 */
/*
 * Título legível da lição: tema (cenário) + conteúdo (alvo).
 * Sem duplicar quando os dois são iguais ou quando um falta.
 */
function lessonTitle(topic, content) {
  const cleanTopic = typeof topic === 'string' ? topic.trim() : '';
  const cleanContent = typeof content === 'string' ? content.trim() : '';
  if (cleanTopic && cleanContent &&
      cleanTopic.toLocaleLowerCase('pt-BR') !== cleanContent.toLocaleLowerCase('pt-BR')) {
    return cleanTopic + ' — ' + cleanContent;
  }
  return cleanTopic || cleanContent;
}

/* ============================================================
   Dificuldade mesclável (v30)
   O professor marca 1, 2 ou os 3 níveis (Fácil/Média/Difícil) e a
   partida mistura os níveis marcados em quantidades equilibradas
   (o resto da divisão vai para os níveis mais fáceis). Cada
   questão carrega seu nível (difficulty); bancos antigos sem
   nível por questão herdam o nível do banco. Funções puras.
   ============================================================ */

const DIFFICULTY_LEVELS = ['facil', 'media', 'dificil'];
const DIFFICULTY_LABELS = { facil: 'Fácil', media: 'Média', dificil: 'Difícil' };
const DIFFICULTY_PLURALS = { facil: 'fáceis', media: 'médias', dificil: 'difíceis' };
const DIFFICULTY_SINGULARS = { facil: 'fácil', media: 'média', dificil: 'difícil' };

/* Nível válido ou '' (sem inventar nível para questão antiga). */
function validDifficulty(value) {
  const key = normalizeKey(value);
  if (key.startsWith('facil') || key === 'easy') return 'facil';
  if (key.startsWith('dificil') || key === 'hard') return 'dificil';
  if (key.startsWith('medi') || key === 'medium') return 'media';
  return '';
}

/*
 * Lista de níveis marcados, sempre na ordem fácil→difícil e sem
 * repetir. Aceita array, texto único ou texto separado por
 * vírgula/+/espaço (retrocompatibilidade). Vazia/inválida devolve
 * o fallback normalizado, ou ['media'] (padrão histórico).
 */
function normalizeDifficultyList(value, fallback) {
  let raw = [];
  if (Array.isArray(value)) raw = value;
  else if (typeof value === 'string') raw = value.split(/[,+/;]/);
  const picked = new Set(raw.map(validDifficulty).filter(Boolean));
  const levels = DIFFICULTY_LEVELS.filter((level) => picked.has(level));
  if (levels.length) return levels;
  if (fallback != null) {
    const fb = normalizeDifficultyList(fallback, null);
    return fb.length ? fb : [];
  }
  if (fallback === null) return [];
  return ['media'];
}

/* Quantidades equilibradas por nível; resto para os mais fáceis.
   Ex.: 12 em Fácil+Média = 6+6; 10 nos três = 4+3+3; 4 nos três = 2+1+1. */
function difficultyMixCounts(count, levels) {
  const list = normalizeDifficultyList(levels);
  const total = Math.max(0, Math.floor(Number(count) || 0));
  const base = Math.floor(total / list.length);
  let rest = total - base * list.length;
  const counts = {};
  DIFFICULTY_LEVELS.forEach((level) => { counts[level] = 0; });
  list.forEach((level) => {
    counts[level] = base + (rest > 0 ? 1 : 0);
    if (rest > 0) rest -= 1;
  });
  return counts;
}

function difficultyMixLabel(levels) {
  return normalizeDifficultyList(levels)
    .map((level) => DIFFICULTY_LABELS[level]).join(' + ');
}

/* "6 fáceis + 6 médias" a partir de contagens (só níveis com >0). */
function difficultyCountsText(counts) {
  return DIFFICULTY_LEVELS
    .filter((level) => counts && counts[level] > 0)
    .map((level) => counts[level] + ' ' +
      (counts[level] === 1 ? DIFFICULTY_SINGULARS[level] : DIFFICULTY_PLURALS[level]))
    .join(' + ');
}

function difficultyMixSummary(count, levels) {
  const total = Math.max(0, Math.floor(Number(count) || 0));
  if (!total) return '';
  return total + (total === 1 ? ' pergunta' : ' perguntas') + ': ' +
    difficultyCountsText(difficultyMixCounts(total, levels)) + '.';
}

/* Nível efetivo de uma questão: o dela, senão o do banco, senão ''. */
function questionDifficulty(question, bankDifficulty) {
  return validDifficulty(question && question.difficulty) ||
    validDifficulty(bankDifficulty) || '';
}

function difficultyCountsOf(questions, bankDifficulty) {
  const counts = { facil: 0, media: 0, dificil: 0, semNivel: 0 };
  (Array.isArray(questions) ? questions : []).forEach((q) => {
    const level = questionDifficulty(q, bankDifficulty);
    if (level) counts[level] += 1;
    else counts.semNivel += 1;
  });
  return counts;
}

/*
 * Monta a partida de um banco respeitando os níveis marcados:
 * distribuição equilibrada entre os níveis (redistribuindo quando
 * um nível tem poucas), ordem com progressão leve→difícil e
 * embaralhamento dentro do nível (preserveOrder mantém a ordem
 * planejada das partidas geradas por IA). Se os níveis marcados
 * não bastarem, completa com os demais níveis — nunca em
 * silêncio: o aviso diz quantas havia e quantas entraram de fora.
 */
function selectBankQuestions(questions, count, levels, options) {
  const opts = options || {};
  const marked = normalizeDifficultyList(levels);
  const all = (Array.isArray(questions) ? questions : []).slice();
  const target = Math.min(Math.max(0, Math.floor(Number(count) || 0)), all.length);
  const shuffleFn = typeof opts.shuffleFn === 'function' ? opts.shuffleFn : shuffle;
  const annotated = all.map((q, index) => ({
    q, index, level: questionDifficulty(q, opts.bankDifficulty)
  }));
  const pools = { facil: [], media: [], dificil: [], semNivel: [] };
  annotated.forEach((item) => {
    pools[item.level || 'semNivel'].push(item);
  });
  DIFFICULTY_LEVELS.concat('semNivel').forEach((key) => {
    if (!opts.preserveOrder) pools[key] = shuffleFn(pools[key]);
  });

  const matchedTotal = marked.reduce((sum, level) => sum + pools[level].length, 0);
  const picked = [];
  const used = new Set();
  // Rodízio entre os níveis marcados: equilibrado e redistribui
  // sozinho quando um nível acaba antes dos outros.
  let progressed = true;
  while (picked.length < target && progressed) {
    progressed = false;
    for (const level of marked) {
      if (picked.length >= target) break;
      const item = pools[level].find((candidate) => !used.has(candidate.index));
      if (item) {
        used.add(item.index);
        picked.push(item);
        progressed = true;
      }
    }
  }
  const matchedPicked = picked.length;

  let notice = '';
  if (picked.length < target) {
    const others = annotated
      .filter((item) => !used.has(item.index))
      .sort((a, b) => {
        const rank = (item) => item.level
          ? DIFFICULTY_LEVELS.indexOf(item.level) : DIFFICULTY_LEVELS.length;
        return rank(a) - rank(b) || a.index - b.index;
      });
    const orderedOthers = opts.preserveOrder ? others : shuffleFn(others);
    // Completar também em progressão: mais leves primeiro.
    orderedOthers.sort((a, b) => {
      const rank = (item) => item.level
        ? DIFFICULTY_LEVELS.indexOf(item.level) : DIFFICULTY_LEVELS.length;
      return rank(a) - rank(b);
    });
    for (const item of orderedOthers) {
      if (picked.length >= target) break;
      used.add(item.index);
      picked.push(item);
    }
    const filled = picked.length - matchedPicked;
    if (matchedTotal === 0) {
      notice = 'Este banco não tem perguntas nos níveis marcados (' +
        difficultyMixLabel(marked) + '), então a partida usa o banco todo' +
        (filled ? ' (' + filled + ' pergunta(s) de outros níveis)' : '') + '. ';
    } else {
      notice = 'Este banco tem só ' + matchedTotal + ' pergunta(s) nos níveis marcados (' +
        difficultyMixLabel(marked) + '); para completar as ' + target +
        ', entraram ' + filled + ' de outros níveis. ';
    }
  }

  // Progressão leve→difícil; dentro do nível, a ordem já sorteada
  // (ou a ordem planejada, com preserveOrder). Sem nível vai ao fim.
  const rankOf = (item) => item.level
    ? DIFFICULTY_LEVELS.indexOf(item.level) : DIFFICULTY_LEVELS.length;
  const orderedPicked = picked
    .map((item, position) => ({ item, position }))
    .sort((a, b) => rankOf(a.item) - rankOf(b.item) || a.position - b.position)
    .map((entry) => entry.item);

  const counts = difficultyCountsOf(
    orderedPicked.map((item) => item.q), opts.bankDifficulty);
  if (!notice && matchedPicked === target && target > 0) {
    const desired = difficultyMixCounts(target, marked);
    const skewed = marked.some((level) => counts[level] !== desired[level]);
    if (skewed) {
      notice = 'Mistura real deste banco: ' + difficultyCountsText(counts) +
        ' (o banco não tem a quantidade equilibrada de cada nível marcado). ';
    }
  }

  return {
    questions: orderedPicked.map((item) => item.q),
    notice,
    matched: matchedTotal,
    matchedPicked,
    filledFromOthers: picked.length - matchedPicked,
    counts
  };
}

function sanitizeSetupDraft(raw, options) {
  const draft = raw && typeof raw === 'object' ? raw : {};
  const opts = options || {};
  const pick = (value, list) => {
    const text = value == null ? '' : String(value);
    return Array.isArray(list) && list.includes(text) ? text : null;
  };
  const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : null);
  /* Dificuldade mesclável: rascunho novo traz difficulties (lista);
     rascunho antigo, de dificuldade única, migra para aquela
     marcada. Sem nada válido, null mantém o padrão da tela. */
  const markedLevels = normalizeDifficultyList(
    Array.isArray(draft.difficulties) && draft.difficulties.length
      ? draft.difficulties
      : draft.difficulty,
    null
  );
  return {
    topic: text(draft.topic, 120),
    content: text(draft.content, 120),
    grade: pick(draft.grade, opts.grades),
    difficulty: markedLevels.length ? markedLevels[0] : null,
    difficulties: markedLevels.length ? markedLevels : null,
    count: pick(draft.count, opts.counts),
    timePerRound: pick(draft.timePerRound, opts.times),
    blueName: text(draft.blueName, 30),
    redName: text(draft.redName, 30),
    questionMode: draft.questionMode === 'mesma' || draft.questionMode === 'diferentes'
      ? draft.questionMode : null,
    explanationBetweenRounds: typeof draft.explanationBetweenRounds === 'boolean'
      ? draft.explanationBetweenRounds : null,
    /* Rascunho antigo (sem pacote) abre no Clássico. */
    characterPack: CHARACTER_PACKS.some((pack) => pack.id === draft.characterPack)
      ? draft.characterPack : null
  };
}

/*
 * Mensagens de erro da geração com IA, por causa. Cada uma diz o que
 * aconteceu, que o tema digitado foi mantido e qual é a saída — para
 * nunca parecer que a seção simplesmente "resetou".
 */
const AI_PROVIDER_INFO = {
  meta: { label: 'Meta (Muse)', keyVar: 'MODEL_API_KEY', modelVar: 'MUSE_MODEL', panel: 'dev.meta.ai, na aba API keys (e no faturamento da conta)' },
  openai: { label: 'OpenAI', keyVar: 'OPENAI_API_KEY', modelVar: 'OPENAI_MODEL', panel: 'painel da OpenAI (uso, créditos e limites da conta)' },
  gemini: { label: 'Gemini (Google)', keyVar: 'GEMINI_API_KEY', modelVar: 'GEMINI_MODEL', panel: 'Google AI Studio / conta Google (cota e faturamento)' }
};

function aiDiagnosticLine(code, details) {
  const attempts = details && Array.isArray(details.attempts) && details.attempts.length
    ? details.attempts
    : (details && details.provider
      ? [{ provider: details.provider, code, providerStatus: details.providerStatus, model: details.model }]
      : []);
  if (!attempts.length) return '';
  const parts = attempts.map((a) => {
    const info = AI_PROVIDER_INFO[a.provider];
    const name = info ? info.label : (a.provider || 'provedor');
    return name +
      (a.model ? ' · modelo ' + a.model : '') +
      ' · ' + (a.code || code) +
      (a.providerStatus ? ' · HTTP ' + a.providerStatus : '');
  });
  return ' Diagnóstico (para mandar captura a quem cuida do site): ' + parts.join('  |  ') + '.';
}

function aiErrorInfo(code, serverMessage, details) {
  const kept = 'O tema, o conteúdo e as escolhas que você fez continuam aqui, guardados neste aparelho.';
  const providerInfo = details && AI_PROVIDER_INFO[details.provider]
    ? AI_PROVIDER_INFO[details.provider] : null;
  const providerName = providerInfo ? providerInfo.label : 'o provedor de IA';
  const diagnostic = aiDiagnosticLine(code, details);
  switch (code) {
    case 'NO_AI_KEY':
      return {
        title: 'A lição não foi criada porque a IA ainda não está configurada neste site.',
        body: 'Falta a chave de IA nas configurações do site na Vercel. Não é erro do tema ou do conteúdo que você escreveu nem da sua internet. ' +
          kept + ' Enquanto isso, você pode jogar a demonstração ou usar um banco offline/planilha, que funcionam normalmente.',
        steps: [
          'Para usar a IA da Meta (Muse): quem é dono do site entra em dev.meta.ai, abre a aba API keys e clica em Create API key para criar a chave.',
          'Na Vercel, abre o projeto do jogo e vai em Settings → Environment Variables.',
          'Adiciona a chave como MODEL_API_KEY, nos ambientes de produção. (Alternativas: OPENAI_API_KEY ou GEMINI_API_KEY, uma só basta.)',
          'Faz redeploy (Deployments → ⋯ → Redeploy) para a chave passar a valer.',
          'A chave fica só na Vercel: nunca cole a chave no chat, no GitHub nem dentro do jogo.'
        ]
      };
    case 'OFFLINE':
      return {
        title: 'A lição não foi criada porque você está offline.',
        body: 'A IA precisa de internet para buscar o conteúdo e montar as perguntas. ' + kept +
          ' Os bancos já salvos neste aparelho funcionam sem internet.',
        steps: []
      };
    case 'SERVER_UNREACHABLE':
      return {
        title: 'A lição não foi criada porque não consegui falar com o servidor do jogo.',
        body: 'Isso acontece, por exemplo, ao abrir o arquivo do jogo direto no navegador, sem o site publicado. ' +
          'Use o link público da Vercel (ou rode com “npx vercel dev”). ' + kept +
          ' Os bancos offline continuam disponíveis.',
        steps: []
      };
    case 'AI_KEY_INVALID':
      return {
        title: 'A lição não foi criada porque a chave de IA foi recusada.',
        body: 'O provedor ' + providerName + ' recusou a chave configurada — ela pode estar inválida, revogada, colada com espaço/quebra ou sem permissão. ' +
          kept + diagnostic,
        steps: providerInfo ? [
          'Na Vercel, abra o projeto do jogo e confira a variável ' + providerInfo.keyVar + ' em Settings → Environment Variables (sem espaços, no ambiente de produção).',
          'Se a chave foi revogada ou vazou, crie outra no provedor e substitua o valor da variável.',
          'Faça redeploy (Deployments → ⋯ → Redeploy) para a chave nova passar a valer e tente gerar de novo.',
          'A chave fica só na Vercel: nunca cole a chave no chat, no GitHub nem dentro do jogo.'
        ] : []
      };
    case 'AI_QUOTA_EXCEEDED':
      return {
        title: 'A lição não foi criada porque a cota da IA acabou.',
        body: 'A conta do provedor ' + providerName + ' está sem cota/créditos ou com o faturamento recusado. Não é erro do tema nem da sua internet. ' +
          kept + ' Enquanto isso, os bancos offline funcionam normalmente.' + diagnostic,
        steps: providerInfo ? [
          'Confira uso, créditos e faturamento no ' + providerInfo.panel + '.',
          'Se houver outra chave configurada no site, o jogo já tentou os outros provedores antes de mostrar este aviso.',
          'Depois de regularizar a cota, tente gerar de novo — não precisa redeploy se a chave não mudou.'
        ] : []
      };
    case 'AI_RATE_LIMITED':
      return {
        title: 'A lição não foi criada porque a IA pediu uma pausa.',
        body: 'O provedor ' + providerName + ' limitou as chamadas neste momento (muitas gerações em pouco tempo). ' +
          kept + ' Aguarde um minuto e tente de novo.' + diagnostic,
        steps: []
      };
    case 'AI_MODEL_NOT_FOUND':
      return {
        title: 'A lição não foi criada porque o modelo de IA configurado não foi encontrado.',
        body: 'O provedor ' + providerName + ' não reconhece o modelo pedido para esta chave — nome de modelo errado ou modelo indisponível na conta. ' +
          kept + diagnostic,
        steps: providerInfo ? [
          'Na Vercel, confira a variável ' + providerInfo.modelVar + ' em Settings → Environment Variables; se ela não existir, o jogo usa o modelo padrão do provedor' +
            (details && details.provider === 'gemini'
              ? ' e já tentou automaticamente os outros modelos estáveis do Gemini — nenhum estava disponível para esta chave.'
              : '.'),
          'Corrija o nome do modelo (ou apague a variável para voltar ao padrão) e faça redeploy.'
        ] : []
      };
    case 'AI_PROVIDER_UNAVAILABLE':
      return {
        title: 'A lição não foi criada porque o provedor de IA está instável agora.',
        body: 'O provedor ' + providerName + ' falhou ou não respondeu — costuma ser passageiro. ' +
          kept + ' Tente de novo em alguns minutos; os bancos offline funcionam enquanto isso.' + diagnostic,
        steps: []
      };
    case 'AI_BAD_REQUEST':
      return {
        title: 'A lição não foi criada porque o provedor recusou o pedido.',
        body: (serverMessage ? serverMessage + ' ' : '') + kept +
          ' Tente gerar de novo; se repetir com qualquer tema, mande a captura com o diagnóstico abaixo para quem cuida do site.' + diagnostic,
        steps: []
      };
    case 'AI_PROVIDER_ERROR':
      return {
        title: 'A lição não foi criada porque o provedor de IA recusou ou falhou agora.',
        body: (serverMessage ? serverMessage + ' ' : '') + kept +
          ' Tente de novo em instantes; se repetir, mande a captura com o diagnóstico abaixo para quem cuida do site.' + diagnostic,
        steps: []
      };
    case 'AI_BAD_RESPONSE':
    case 'FEW_QUESTIONS':
      return {
        title: 'A lição não foi criada porque a IA devolveu poucas perguntas válidas.',
        body: 'O tema foi mantido. Tente deixar o tema um pouco mais específico (ex.: “Animais da fazenda em inglês” em vez de só “Animais”), ' +
          'reduzir o número de perguntas ou gerar de novo.',
        steps: []
      };
    case 'AI_TIMEOUT':
    case 'CLIENT_TIMEOUT':
      return {
        title: 'A lição não foi criada porque a geração demorou demais.',
        body: 'A espera foi cancelada para você não ficar preso na tela. ' + kept +
          ' Tente de novo, talvez com menos perguntas.' + diagnostic,
        steps: []
      };
    case 'ACCESS_CODE_REQUIRED':
      return {
        title: 'Informe o código do professor para gerar com IA.',
        body: 'Este site está protegido com um código de acesso para preservar a cota de IA da escola/professor. ' +
          kept + ' Digite o código no campo acima do botão de gerar — ou jogue com um banco offline/planilha, que são livres.',
        steps: []
      };
    case 'RATE_LIMITED':
      return {
        title: 'Muitas gerações seguidas neste endereço.',
        body: (serverMessage ? serverMessage + ' ' : 'Aguarde alguns segundos antes de gerar outra partida com IA. ') + kept,
        steps: []
      };
    case 'FORBIDDEN_ORIGIN':
      return {
        title: 'Pedido bloqueado por proteção de origem.',
        body: (serverMessage ? serverMessage + ' ' : '') + kept,
        steps: []
      };
    case 'INVALID_INPUT':
      return {
        title: 'A lição não foi criada porque faltou alguma informação da partida.',
        body: (serverMessage ? serverMessage + ' ' : '') + kept + ' Confira o tema e as escolhas e tente de novo.',
        steps: []
      };
    default:
      return {
        title: 'A lição não foi criada desta vez.',
        body: (serverMessage ? serverMessage + ' ' : 'Algo deu errado ao gerar as perguntas. ') + kept +
          ' Tente de novo em instantes ou jogue com um banco offline enquanto isso.',
        steps: []
      };
  }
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

/* Rótulos amigáveis das categorias pedagógicas (revisão do professor). */
const PEDAGOGICAL_CATEGORY_LABELS = {
  compreensao_contextualizada: 'Compreensão em contexto',
  forma_significado_funcao: 'Forma, significado e função',
  aplicacao_comunicativa: 'Aplicação em situação',
  padroes_inferencia: 'Padrões e inferência',
  verificacao_explicita: 'Verificação explícita'
};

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
  const validated = {
    question,
    type,
    options,
    correctIndex,
    explanation: String(raw.explanation || '').trim().slice(0, 600)
  };
  // Categoria pedagógica interna das partidas geradas por IA
  // (metadado para a revisão do professor). Bancos antigos, de
  // planilha ou de arquivo não têm categoria e jogam igual.
  if (PEDAGOGICAL_CATEGORY_LABELS[raw.category]) {
    validated.category = raw.category;
  }
  /* Nível da questão (dificuldade mesclável): preservado quando
     válido; questão antiga sem nível segue válida e herda o
     nível do banco na hora de montar a partida. */
  const level = validDifficulty(raw.difficulty);
  if (level) validated.difficulty = level;
  return validated;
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

    /* Nível de cada linha da planilha (coluna Dificuldade): a
       mistura de níveis do banco nasce daqui. */
    const rowLevel = validDifficulty(cell(row, 'dificuldade'));
    if (rowLevel) question.difficulty = rowLevel;

    question = validateQuestion(question);
    if (!question) { ignored++; return; }

    const bankName = cell(row, 'banco') || opts.defaultBankName || cell(row, 'tema') ||
      (opts.origin === 'arquivo' ? 'Banco do arquivo enviado' : 'Banco do Google Sheets');
    const key = normalizeKey(bankName);
    if (!banksByKey.has(key)) {
      banksByKey.set(key, {
        id: (opts.idPrefix || 'sheets') + '-' + slugify(bankName),
        name: bankName,
        topic: cell(row, 'tema') || bankName,
        grade: cell(row, 'turma') || '',
        difficulty: normalizeDifficulty(cell(row, 'dificuldade')),
        origin: opts.origin === 'arquivo' ? 'arquivo' : 'sheets',
        demo: false,
        questions: [],
        source: opts.origin === 'arquivo' ? null : (opts.source || null),
        connectionId: opts.origin === 'arquivo' ? null : (opts.connectionId || null),
        connectionOptOut: opts.origin === 'arquivo' ? false : Boolean(opts.connectionOptOut),
        fileName: opts.origin === 'arquivo' ? cleanText(opts.fileName, 180) : '',
        fileKey: opts.origin === 'arquivo' ? cleanText(opts.fileKey, 300) : '',
        contentHash: opts.origin === 'arquivo' ? cleanText(opts.contentHash, 120) : '',
        uploadedAt: opts.origin === 'arquivo' ? (validIsoOrNull(opts.now) || null) : null,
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
        explanation: q.explanation || '',
        difficulty: q.difficulty || ''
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


/* ---------- envio direto de planilha do aparelho (.xlsx/.csv) ---------- */

const MAX_UPLOAD_FILE_BYTES = 5 * 1024 * 1024;
const MAX_XLSX_ZIP_ENTRIES = 200;
const MAX_XLSX_ENTRY_BYTES = 10 * 1024 * 1024;
const MAX_XLSX_TOTAL_BYTES = 20 * 1024 * 1024;
const MAX_UPLOAD_ROWS = 5000;
const MAX_UPLOAD_COLUMNS = 64;

function uploadError(message, code) {
  const err = new Error(message);
  err.code = code || 'UPLOAD_INVALID_FILE';
  return err;
}

function uploadFileExtension(fileName) {
  const base = String(fileName || '').split(/[\\/]/).pop() || '';
  const match = base.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? match[1] : '';
}

function uploadDisplayName(fileName) {
  return cleanText(String(fileName || '').split(/[\\/]/).pop(), 180) || 'planilha enviada';
}

/*
 * Remove o sufixo de download duplicado que o navegador/Windows põe
 * ao baixar o mesmo arquivo de novo: "modelo (1).xlsx", "modelo (2).xlsx"
 * são o mesmo arquivo de "modelo.xlsx" para fins de atualização.
 * Sem isso, reenviar a cópia "(1)" duplicava todos os bancos.
 */
function stripDuplicateDownloadSuffix(baseName) {
  let base = String(baseName == null ? '' : baseName).trim();
  let previous = '';
  while (base !== previous) {
    previous = base;
    base = base.replace(/\s*\(\d+\)\s*$/, '').trim();
  }
  return base;
}

function normalizedUploadBaseName(fileName) {
  const display = uploadDisplayName(fileName);
  const base = stripDuplicateDownloadSuffix(display.replace(/\.(xlsx|csv)$/i, ''));
  return normalizeKey(base) || 'planilha';
}

function uploadFileKey(fileName) {
  const base = normalizedUploadBaseName(fileName);
  return 'arquivo:' + base + ':' + hashString(base);
}

function validateUploadedFileMeta(fileName, size) {
  const displayName = uploadDisplayName(fileName);
  const extension = uploadFileExtension(displayName);
  const byteSize = Number(size);
  if (!Number.isFinite(byteSize) || byteSize <= 0) {
    throw uploadError('Esse arquivo está vazio. Escolha a planilha preenchida (.xlsx ou .csv) e tente de novo.', 'UPLOAD_EMPTY_FILE');
  }
  if (byteSize > MAX_UPLOAD_FILE_BYTES) {
    throw uploadError(
      'Esse arquivo é grande demais para enviar direto no jogo (limite de 5 MB). ' +
      'Apague imagens/abas que não sejam das perguntas, salve como .xlsx ou .csv e tente de novo.',
      'UPLOAD_FILE_TOO_LARGE'
    );
  }
  if (extension === 'xlsx' || extension === 'csv') {
    return { fileName: displayName, extension, size: byteSize };
  }
  if (['xls', 'xlsm', 'xlsb', 'ods', 'numbers', 'tsv'].includes(extension)) {
    throw uploadError(
      'O jogo lê arquivos .xlsx e .csv. Abra “' + displayName + '” no Excel, LibreOffice ou Google Sheets, ' +
      'salve/exporte como .xlsx (recomendado) ou .csv e envie esse arquivo aqui.',
      'UPLOAD_UNSUPPORTED_FORMAT'
    );
  }
  throw uploadError(
    'Não reconheci esse formato. Envie a planilha como .xlsx (recomendado) ou .csv — ' +
    'por exemplo, o modelo formatado depois de preenchido.',
    'UPLOAD_UNSUPPORTED_FORMAT'
  );
}

function hashBytes(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  let fnv = 0x811c9dc5;
  let djb = 5381;
  for (let i = 0; i < data.length; i++) {
    fnv ^= data[i];
    fnv = Math.imul(fnv, 0x01000193);
    djb = Math.imul(djb, 33) ^ data[i];
  }
  return data.length.toString(36) + '-' +
    (fnv >>> 0).toString(16).padStart(8, '0') +
    (djb >>> 0).toString(16).padStart(8, '0');
}

let crc32Table = null;
function crc32Bytes(bytes) {
  if (!crc32Table) {
    crc32Table = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      crc32Table[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = crc32Table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function inflateRawBytes(data, expectedSize, inflateRawImpl) {
  const limit = Math.max(expectedSize || 0, 0);
  if (inflateRawImpl) {
    const output = await inflateRawImpl(data);
    const bytes = output instanceof Uint8Array ? output : new Uint8Array(output || []);
    if (bytes.length > MAX_XLSX_ENTRY_BYTES) {
      throw uploadError('Essa planilha descomprime para um tamanho grande demais para ler com segurança. Salve uma cópia só com a aba das perguntas, como .xlsx ou .csv.', 'XLSX_TOO_LARGE');
    }
    return bytes;
  }
  if (typeof DecompressionStream === 'undefined' || typeof Response === 'undefined') {
    throw uploadError(
      'Este navegador não consegue abrir o .xlsx compactado. Atualize o navegador ou salve/exporte a planilha como .csv e envie o .csv aqui.',
      'XLSX_DEFLATE_UNSUPPORTED'
    );
  }
  let stream;
  try {
    const source = typeof Blob !== 'undefined'
      ? new Blob([data]).stream()
      : new Response(data).body;
    stream = source.pipeThrough(new DecompressionStream('deflate-raw'));
  } catch (e) {
    throw uploadError(
      'Este navegador não consegue abrir o .xlsx compactado. Atualize o navegador ou salve/exporte a planilha como .csv e envie o .csv aqui.',
      'XLSX_DEFLATE_UNSUPPORTED'
    );
  }
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      const chunk = part.value instanceof Uint8Array ? part.value : new Uint8Array(part.value || []);
      total += chunk.length;
      if (total > MAX_XLSX_ENTRY_BYTES || (limit && total > limit)) {
        try { await reader.cancel(); } catch (e) { /* ignora */ }
        throw uploadError('Essa planilha descomprime para um tamanho grande demais para ler com segurança. Salve uma cópia só com a aba das perguntas, como .xlsx ou .csv.', 'XLSX_TOO_LARGE');
      }
      chunks.push(chunk);
    }
  } catch (err) {
    if (err && err.code === 'XLSX_TOO_LARGE') throw err;
    throw uploadError('Não consegui abrir esse .xlsx: ele parece corrompido. Abra a planilha, salve uma cópia nova como .xlsx ou .csv e tente de novo.', 'XLSX_CORRUPT');
  }
  const output = new Uint8Array(total);
  let offset = 0;
  chunks.forEach((chunk) => { output.set(chunk, offset); offset += chunk.length; });
  return output;
}

function readZipDirectory(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const corrupt = () => uploadError(
    'Não consegui abrir esse .xlsx: ele parece corrompido ou não é uma planilha do Excel. ' +
    'Abra a planilha, salve uma cópia nova como .xlsx ou .csv e tente de novo.',
    'XLSX_CORRUPT'
  );
  if (data.length < 22) throw corrupt();
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const u16 = (offset) => view.getUint16(offset, true);
  const u32 = (offset) => view.getUint32(offset, true);

  let eocd = -1;
  const scanStart = Math.max(0, data.length - 22 - 65535);
  for (let i = data.length - 22; i >= scanStart; i--) {
    if (u32(i) === 0x06054b50 && i + 22 + u16(i + 20) === data.length) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw corrupt();
  if (u16(eocd + 4) !== 0 || u16(eocd + 6) !== 0) throw corrupt();

  const entryCount = u16(eocd + 10);
  const directorySize = u32(eocd + 12);
  const directoryOffset = u32(eocd + 16);
  if (entryCount > MAX_XLSX_ZIP_ENTRIES) {
    throw uploadError('Esse .xlsx tem arquivos internos demais para ler com segurança. Salve uma cópia só com as abas das perguntas, como .xlsx ou .csv.', 'XLSX_TOO_LARGE');
  }
  if (directoryOffset + directorySize > data.length || directoryOffset + directorySize > eocd) {
    throw corrupt();
  }

  const decoder = new TextDecoder('utf-8');
  const entries = new Map();
  let offset = directoryOffset;
  let totalUncompressed = 0;
  for (let index = 0; index < entryCount; index++) {
    if (offset + 46 > data.length || u32(offset) !== 0x02014b50) throw corrupt();
    const flags = u16(offset + 8);
    const method = u16(offset + 10);
    const crc = u32(offset + 16);
    const compressedSize = u32(offset + 20);
    const uncompressedSize = u32(offset + 24);
    const nameLength = u16(offset + 28);
    const extraLength = u16(offset + 30);
    const commentLength = u16(offset + 32);
    const localOffset = u32(offset + 42);
    const nameStart = offset + 46;
    const nameEnd = nameStart + nameLength;
    if (nameEnd + extraLength + commentLength > data.length) throw corrupt();
    const name = decoder.decode(data.subarray(nameStart, nameEnd)).replace(/\\/g, '/');
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) {
      throw uploadError('Esse .xlsx usa um formato de ZIP grande demais para o jogo ler. Salve uma cópia menor, só com as perguntas, como .xlsx ou .csv.', 'XLSX_TOO_LARGE');
    }
    if (uncompressedSize > MAX_XLSX_ENTRY_BYTES) {
      throw uploadError('Essa planilha tem uma parte interna grande demais para ler com segurança. Apague imagens/abas pesadas, salve como .xlsx ou .csv e tente de novo.', 'XLSX_TOO_LARGE');
    }
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_XLSX_TOTAL_BYTES) {
      throw uploadError('Essa planilha descomprime para um tamanho grande demais para ler com segurança. Salve uma cópia só com as perguntas, como .xlsx ou .csv.', 'XLSX_TOO_LARGE');
    }
    if (name && !name.endsWith('/')) {
      entries.set(name, {
        name, flags, method, crc, compressedSize, uncompressedSize, localOffset
      });
    }
    offset = nameEnd + extraLength + commentLength;
  }
  return { data, view, entries };
}

async function extractZipEntry(directory, entry, options) {
  const opts = options || {};
  const data = directory.data;
  const view = directory.view;
  const corrupt = () => uploadError(
    'Não consegui abrir esse .xlsx: ele parece corrompido. Abra a planilha, salve uma cópia nova como .xlsx ou .csv e tente de novo.',
    'XLSX_CORRUPT'
  );
  if (!entry) throw corrupt();
  if (entry.flags & 0x1) {
    throw uploadError('Esse .xlsx está protegido por senha. Remova a senha ou salve uma cópia sem proteção, como .xlsx ou .csv, e tente de novo.', 'XLSX_PASSWORD');
  }
  const offset = entry.localOffset;
  if (offset + 30 > data.length || view.getUint32(offset, true) !== 0x04034b50) throw corrupt();
  const nameLength = view.getUint16(offset + 26, true);
  const extraLength = view.getUint16(offset + 28, true);
  const dataStart = offset + 30 + nameLength + extraLength;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataStart > data.length || dataEnd > data.length) throw corrupt();
  const compressed = data.subarray(dataStart, dataEnd);

  let output;
  if (entry.method === 0) {
    output = new Uint8Array(compressed);
  } else if (entry.method === 8) {
    output = await inflateRawBytes(compressed, entry.uncompressedSize, opts.inflateRaw);
  } else {
    throw uploadError(
      'Esse .xlsx usa uma compactação que o jogo não lê. Abra a planilha e salve/exporte uma cópia como .xlsx ou .csv, depois envie essa cópia aqui.',
      'XLSX_UNSUPPORTED_COMPRESSION'
    );
  }
  if (output.length !== entry.uncompressedSize || crc32Bytes(output) !== entry.crc) {
    throw corrupt();
  }
  return output;
}

function decodeXmlEntities(text) {
  return String(text == null ? '' : text).replace(
    /&(#x[0-9a-fA-F]+|#\d+|lt|gt|quot|apos|amp);/g,
    (match, entity) => {
      if (entity === 'lt') return '<';
      if (entity === 'gt') return '>';
      if (entity === 'quot') return '"';
      if (entity === 'apos') return "'";
      if (entity === 'amp') return '&';
      const code = entity.toLowerCase().startsWith('#x')
        ? parseInt(entity.slice(2), 16)
        : parseInt(entity.slice(1), 10);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return '';
      try { return String.fromCodePoint(code); } catch (e) { return ''; }
    }
  );
}

function xmlAttrValue(attrs, name) {
  const pattern = new RegExp(
    '(?:^|\\s)(?:[A-Za-z_][\\w.-]*:)?' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
    '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')'
  );
  const match = String(attrs || '').match(pattern);
  if (!match) return '';
  return decodeXmlEntities(match[1] !== undefined ? match[1] : (match[2] || ''));
}

function xmlTagBlocks(xml, localName) {
  const blocks = [];
  const pattern = new RegExp(
    '<(?:[A-Za-z_][\\w.-]*:)?' + localName + '\\b([^>]*?)(\\/>|>([\\s\\S]*?)<\\/(?:[A-Za-z_][\\w.-]*:)?' + localName + '\\s*>)',
    'g'
  );
  let match;
  while ((match = pattern.exec(String(xml || ''))) !== null) {
    blocks.push({
      attrs: match[1] || '',
      inner: match[3] || '',
      selfClosing: match[2] === '/>'
    });
    if (blocks.length > 100000) break;
  }
  return blocks;
}

function xmlInnerText(inner) {
  const withoutCdata = String(inner || '').replace(
    /<!\[CDATA\[([\s\S]*?)\]\]>/g,
    (match, content) => content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
  );
  return decodeXmlEntities(withoutCdata.replace(/<[^>]*>/g, ''));
}

function xmlRichText(inner) {
  const withoutPhonetic = String(inner || '').replace(
    /<(?:[A-Za-z_][\w.-]*:)?rPh\b[^>]*>[\s\S]*?<\/(?:[A-Za-z_][\w.-]*:)?rPh\s*>/g,
    ''
  );
  const textBlocks = xmlTagBlocks(withoutPhonetic, 't');
  if (!textBlocks.length) return xmlInnerText(withoutPhonetic);
  return textBlocks.map((block) => xmlInnerText(block.inner)).join('');
}

function parseSharedStrings(xml) {
  const items = xmlTagBlocks(xml, 'si');
  if (items.length > 50000) {
    throw uploadError('Essa planilha tem textos demais para ler com segurança. Salve uma cópia só com as perguntas, como .xlsx ou .csv.', 'XLSX_TOO_LARGE');
  }
  return items.map((item) => xmlRichText(item.inner));
}

function normalizeZipPath(path) {
  const parts = [];
  String(path || '').replace(/\\/g, '/').split('/').forEach((part) => {
    if (!part || part === '.') return;
    if (part === '..') parts.pop();
    else parts.push(part);
  });
  return parts.join('/');
}

function resolveWorkbookTarget(target) {
  const clean = String(target || '').trim();
  if (!clean) return '';
  if (clean.startsWith('/')) return normalizeZipPath(clean);
  if (clean.startsWith('xl/')) return normalizeZipPath(clean);
  return normalizeZipPath('xl/' + clean);
}

function parseWorkbookSheets(workbookXml, relsXml) {
  const relationships = new Map();
  xmlTagBlocks(relsXml || '', 'Relationship').forEach((rel) => {
    const id = xmlAttrValue(rel.attrs, 'Id');
    const target = xmlAttrValue(rel.attrs, 'Target');
    if (id && target) relationships.set(id, resolveWorkbookTarget(target));
  });

  const sheets = xmlTagBlocks(workbookXml || '', 'sheet').slice(0, 50).map((sheet, index) => {
    const relationshipId = xmlAttrValue(sheet.attrs, 'id');
    return {
      name: xmlAttrValue(sheet.attrs, 'name') || ('Aba ' + (index + 1)),
      path: relationships.get(relationshipId) ||
        ('xl/worksheets/sheet' + (index + 1) + '.xml')
    };
  });
  return sheets;
}

function chooseWorksheet(sheets) {
  const list = Array.isArray(sheets) ? sheets : [];
  return list.find((sheet) => normalizeKey(sheet.name) === 'perguntas') ||
    list.find((sheet) => normalizeKey(sheet.name) !== 'como usar') ||
    list[0] || null;
}

function columnIndexFromCellRef(ref) {
  const match = String(ref || '').match(/^([A-Za-z]+)/);
  if (!match) return -1;
  let index = 0;
  const letters = match[1].toUpperCase();
  for (let i = 0; i < letters.length; i++) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return index - 1;
}

function parseWorksheetRows(xml, sharedStrings) {
  const rowBlocks = xmlTagBlocks(xml || '', 'row');
  if (rowBlocks.length > MAX_UPLOAD_ROWS) {
    throw uploadError(
      'Essa planilha tem linhas demais para enviar direto no jogo (limite de ' + MAX_UPLOAD_ROWS + ' linhas). ' +
      'Divida em arquivos menores ou apague linhas que não sejam perguntas.',
      'UPLOAD_TOO_MANY_ROWS'
    );
  }
  const shared = Array.isArray(sharedStrings) ? sharedStrings : [];

  return rowBlocks.map((rowBlock) => {
    const row = [];
    let nextColumn = 0;
    xmlTagBlocks(rowBlock.inner, 'c').forEach((cellBlock) => {
      const ref = xmlAttrValue(cellBlock.attrs, 'r');
      const refColumn = columnIndexFromCellRef(ref);
      const column = refColumn >= 0 ? refColumn : nextColumn;
      nextColumn = column + 1;
      if (column >= MAX_UPLOAD_COLUMNS) return;

      const type = xmlAttrValue(cellBlock.attrs, 't');
      let value = '';
      if (type === 'inlineStr') {
        const inline = xmlTagBlocks(cellBlock.inner, 'is')[0];
        value = xmlRichText(inline ? inline.inner : cellBlock.inner);
      } else {
        const valueBlock = xmlTagBlocks(cellBlock.inner, 'v')[0];
        const rawValue = valueBlock ? xmlInnerText(valueBlock.inner).trim() : '';
        if (type === 's') {
          const sharedIndex = Number(rawValue);
          value = Number.isInteger(sharedIndex) && shared[sharedIndex] !== undefined
            ? shared[sharedIndex]
            : '';
        } else if (type === 'b') {
          value = rawValue === '1' || /^true$/i.test(rawValue) ? 'Verdadeiro' : 'Falso';
        } else if (type === 'e') {
          value = '';
        } else if (type === 'str' || type === 'd') {
          value = rawValue;
        } else if (/^-?\d+\.0+$/.test(rawValue)) {
          value = rawValue.replace(/\.0+$/, '');
        } else {
          value = rawValue;
        }
      }
      while (row.length <= column) row.push('');
      row[column] = value;
    });
    return row;
  });
}

async function parseXlsxToRows(bytes, options) {
  const opts = options || {};
  const directory = readZipDirectory(bytes);
  const workbookEntry = directory.entries.get('xl/workbook.xml');
  if (!workbookEntry) {
    throw uploadError(
      'Não consegui abrir esse arquivo como planilha .xlsx. Abra a planilha, salve uma cópia como .xlsx ou .csv e tente de novo.',
      'XLSX_CORRUPT'
    );
  }
  const decoder = new TextDecoder('utf-8');
  const workbookXml = decoder.decode(await extractZipEntry(directory, workbookEntry, opts));
  const relsEntry = directory.entries.get('xl/_rels/workbook.xml.rels');
  const relsXml = relsEntry
    ? decoder.decode(await extractZipEntry(directory, relsEntry, opts))
    : '';
  const sheets = parseWorkbookSheets(workbookXml, relsXml);
  const chosen = chooseWorksheet(sheets);
  if (!chosen) {
    throw uploadError('Essa planilha não tem nenhuma aba para ler. Use o modelo formatado, na aba Perguntas, e tente de novo.', 'XLSX_NO_SHEET');
  }
  const sheetEntry = directory.entries.get(chosen.path);
  if (!sheetEntry) {
    throw uploadError('Não consegui abrir a aba “' + chosen.name + '” desse .xlsx. Salve uma cópia nova como .xlsx ou .csv e tente de novo.', 'XLSX_CORRUPT');
  }

  let sharedStrings = [];
  const sharedEntry = directory.entries.get('xl/sharedStrings.xml');
  if (sharedEntry) {
    sharedStrings = parseSharedStrings(
      decoder.decode(await extractZipEntry(directory, sharedEntry, opts))
    );
  }
  const sheetXml = decoder.decode(await extractZipEntry(directory, sheetEntry, opts));
  return {
    rows: parseWorksheetRows(sheetXml, sharedStrings),
    sheetName: chosen.name,
    sheetNames: sheets.map((sheet) => sheet.name)
  };
}

function decodeUploadedCsvBytes(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch (e) {
    try {
      return new TextDecoder('windows-1252').decode(data);
    } catch (ignored) {
      return new TextDecoder('utf-8').decode(data);
    }
  }
}

async function parseUploadedSpreadsheetBytes(fileName, bytes, options) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const meta = validateUploadedFileMeta(fileName, data.length);
  if (meta.extension === 'csv') {
    const rows = parseCsv(decodeUploadedCsvBytes(data));
    if (rows.length > MAX_UPLOAD_ROWS) {
      throw uploadError(
        'Esse CSV tem linhas demais para enviar direto no jogo (limite de ' + MAX_UPLOAD_ROWS + ' linhas). Divida em arquivos menores.',
        'UPLOAD_TOO_MANY_ROWS'
      );
    }
    return { rows, kind: 'csv', sheetName: '', fileName: meta.fileName };
  }
  const parsed = await parseXlsxToRows(data, options || {});
  return {
    rows: parsed.rows,
    kind: 'xlsx',
    sheetName: parsed.sheetName,
    sheetNames: parsed.sheetNames,
    fileName: meta.fileName
  };
}

/*
 * Um banco de arquivo pertence a este envio se a chave bate OU se o
 * nome guardado, normalizado hoje, gera a mesma chave. A segunda
 * condição alcança bancos antigos criados a partir de "modelo (1).xlsx"
 * (chave antiga, com o "(1)"), para o reenvio substituí-los em vez de
 * deixar a duplicata para sempre na lista.
 */
function bankBelongsToUpload(bank, fileKey) {
  if (!bank || bank.origin !== 'arquivo') return false;
  if (bank.fileKey === fileKey) return true;
  return Boolean(bank.fileName) && uploadFileKey(bank.fileName) === fileKey;
}

function banksForUpload(banks, fileKey) {
  return (Array.isArray(banks) ? banks : []).filter((bank) =>
    bankBelongsToUpload(bank, fileKey));
}

function replaceBanksFromUpload(existingBanks, newBanks, fileKey) {
  const kept = (Array.isArray(existingBanks) ? existingBanks : []).filter((bank) =>
    !bankBelongsToUpload(bank, fileKey));
  return (Array.isArray(newBanks) ? newBanks : []).concat(kept);
}

function prepareUploadedImport(existingBanks, rows, meta) {
  const info = meta || {};
  const fileName = uploadDisplayName(info.fileName);
  const fileKey = info.fileKey || uploadFileKey(fileName);
  const nowIso = validIsoOrNull(info.nowIso) || new Date().toISOString();
  const defaultBankName = cleanText(
    info.defaultBankName ||
      stripDuplicateDownloadSuffix(fileName.replace(/\.(xlsx|csv)$/i, ''))
        .replace(/[-_]+/g, ' '),
    80
  );
  const result = rowsToBanks(rows, {
    defaultBankName,
    idPrefix: 'arquivo-' + hashString(fileKey),
    origin: 'arquivo',
    fileName,
    fileKey,
    contentHash: info.contentHash || '',
    now: nowIso,
    maxQuestionsPerBank: info.maxQuestionsPerBank || 200
  });
  if (result.fatal) {
    throw uploadError(result.fatal, 'UPLOAD_INVALID_FORMAT');
  }
  if (!result.banks.length || result.imported === 0) {
    throw uploadError(
      'Não encontrei nenhuma pergunta válida nesse arquivo. Confira a aba Perguntas e as colunas do modelo formatado: Pergunta, Alternativas, Resposta correta e Explicação.',
      'UPLOAD_NO_VALID_QUESTIONS'
    );
  }

  const oldBanks = banksForUpload(existingBanks, fileKey);
  const unchanged = oldBanks.length === result.banks.length &&
    canonicalBanksSignature(oldBanks) === canonicalBanksSignature(result.banks);
  const merged = unchanged
    ? (Array.isArray(existingBanks) ? existingBanks : [])
    : replaceBanksFromUpload(existingBanks, result.banks, fileKey);
  const maxImported = info.maxImportedBanks || 40;
  if (merged.length > maxImported) {
    throw uploadError(
      'Limite de ' + maxImported + ' bancos salvos atingido. Apague um banco antigo e tente enviar de novo.',
      'BANKS_LIMIT'
    );
  }
  const replacedFileNames = Array.from(new Set(
    oldBanks.map((bank) => bank.fileName).filter(Boolean)));
  return {
    result,
    banks: merged,
    unchanged,
    fileName,
    fileKey,
    contentHash: info.contentHash || '',
    replacedBankCount: unchanged ? 0 : oldBanks.length,
    replacedFileNames: unchanged ? [] : replacedFileNames,
    replacedDuplicateCopy: !unchanged && replacedFileNames.some(
      (name) => name !== fileName && uploadFileKey(name) === fileKey)
  };
}

/* ---------------- baixar banco para editar ----------------
   Arquivo enviado é cópia local, sem ligação com o arquivo original:
   para editar, o jogo gera a planilha formatada já preenchida com as
   perguntas do banco; o professor edita e reenvia pelo cartão
   "Enviar planilha do aparelho". Com o nome original (sem "(1)"),
   o reenvio atualiza os mesmos bancos em vez de duplicar. */

function bankToSheetRows(bank) {
  const safeBank = bank || {};
  const bankName = String(safeBank.name || safeBank.topic || 'Banco de perguntas');
  const topic = String(safeBank.topic || bankName);
  const grade = String(safeBank.grade || '');
  const difficulty = normalizeDifficulty(safeBank.difficulty);
  return (Array.isArray(safeBank.questions) ? safeBank.questions : [])
    .map(validateQuestion)
    .filter(Boolean)
    .map((question) => {
      /* Coluna Dificuldade leva o nível de cada questão (mistura
         preservada na planilha); sem nível, o do banco. 'media'
         vira 'medio', que é o valor da listinha do modelo. */
      const rawLevel = validDifficulty(question.difficulty) || difficulty;
      const questionLevel = rawLevel === 'media' ? 'medio' : rawLevel;
      if (question.type === 'boolean') {
        return [
          bankName, topic, grade, questionLevel, question.question,
          'verdadeiro_falso', '', '', '', '',
          question.correctIndex === 0 ? 'Verdadeiro' : 'Falso',
          question.explanation || ''
        ];
      }
      const alternatives = question.options.slice(0, 4);
      while (alternatives.length < 4) alternatives.push('');
      return [
        bankName, topic, grade, questionLevel, question.question,
        'multipla_escolha',
        alternatives[0], alternatives[1], alternatives[2], alternatives[3],
        'ABCD'[question.correctIndex] || 'A',
        question.explanation || ''
      ];
    });
}

function sanitizeExportBaseName(value, fallback) {
  const cleaned = String(value == null ? '' : value)
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+|[. ]+$/g, '')
    .slice(0, 110)
    .trim();
  return cleaned || fallback || 'banco-de-perguntas';
}

/*
 * Nome do arquivo baixado para editar. Arquivo enviado: o nome
 * original (sem "(1)", sempre .xlsx), para o reenvio atualizar os
 * mesmos bancos. IA/Sheets: nome estável derivado do banco; o
 * reenvio entra como banco de "Arquivo enviado".
 */
function bankExportFileName(bank) {
  const safeBank = bank || {};
  if (safeBank.origin === 'arquivo' && safeBank.fileName) {
    const base = stripDuplicateDownloadSuffix(
      uploadDisplayName(safeBank.fileName).replace(/\.(xlsx|csv)$/i, ''));
    return sanitizeExportBaseName(base, 'banco-de-perguntas') + '.xlsx';
  }
  return 'banco-perguntas-' + slugify(safeBank.name || safeBank.topic || 'banco') + '.xlsx';
}


/* ---------------- mediação das questões geradas com IA ----------------
   A geração NÃO inicia a partida: as questões abrem numa tela de
   revisão do professor, onde ele edita, exclui e aprova questão a
   questão (ou todas). Só as aprovadas jogam, são salvas no banco
   offline e podem ir para a planilha vigente. A revisão em andamento
   fica em localStorage para recarregar a página não perder a geração. */

const REVIEW_MIN_QUESTIONS = 4;

/* Item de revisão: questão ainda editável (pode estar temporariamente
   inválida enquanto o professor digita), com aprovação e exclusão. */
function normalizeReviewItem(raw, index) {
  const item = raw && typeof raw === 'object' ? raw : {};
  const type = item.type === 'boolean' ? 'boolean' : 'multiple';
  let options = Array.isArray(item.options)
    ? item.options.slice(0, 4).map((o) => String(o == null ? '' : o).slice(0, 300))
    : [];
  if (type === 'boolean') options = ['Verdadeiro', 'Falso'];
  while (type === 'multiple' && options.length < 2) options.push('');
  const correctIndex = Number.isInteger(Number(item.correctIndex))
    ? Number(item.correctIndex) : -1;
  const normalized = {
    id: cleanText(item.id, 80) || ('rev-' + (index || 0)),
    question: String(item.question == null ? '' : item.question).slice(0, 800),
    type,
    options,
    correctIndex,
    explanation: String(item.explanation == null ? '' : item.explanation).slice(0, 900),
    approved: Boolean(item.approved),
    removed: Boolean(item.removed)
  };
  if (PEDAGOGICAL_CATEGORY_LABELS[item.category]) {
    normalized.category = item.category;
  }
  const level = validDifficulty(item.difficulty);
  if (level) normalized.difficulty = level;
  return normalized;
}

/* Erros que impedem aprovar uma questão (lista vazia = pode aprovar). */
function validateReviewItem(item) {
  const errors = [];
  if (!item || typeof item !== 'object') return ['Questão inválida.'];
  const question = String(item.question || '').trim();
  if (!question) errors.push('O enunciado está vazio.');
  if (question.length > 500) errors.push('O enunciado passou de 500 caracteres — encurte um pouco.');
  if (item.type === 'boolean') {
    if (item.correctIndex !== 0 && item.correctIndex !== 1) {
      errors.push('Marque se a afirmação é verdadeira ou falsa.');
    }
  } else {
    const options = Array.isArray(item.options) ? item.options : [];
    if (options.length < 2 || options.length > 4) {
      errors.push('A questão precisa de 2 a 4 alternativas.');
    }
    if (options.some((o) => !String(o || '').trim())) {
      errors.push('Há alternativa vazia — preencha ou remova a alternativa.');
    }
    const seen = new Set(options.map((o) => normalizeKey(o)).filter(Boolean));
    if (seen.size !== options.filter((o) => String(o || '').trim()).length) {
      errors.push('Há alternativas repetidas — cada uma precisa ser diferente.');
    }
    if (!Number.isInteger(item.correctIndex) ||
        item.correctIndex < 0 || item.correctIndex >= options.length) {
      errors.push('Marque qual alternativa é a correta.');
    }
  }
  if (String(item.explanation || '').trim().length > 600) {
    errors.push('A explicação passou de 600 caracteres — encurte um pouco.');
  }
  return errors;
}

function reviewCounts(items) {
  const list = Array.isArray(items) ? items : [];
  const active = list.filter((item) => item && !item.removed);
  return {
    total: list.length,
    active: active.length,
    approved: active.filter((item) => item.approved).length,
    pending: active.filter((item) => !item.approved).length,
    removed: list.length - active.length
  };
}

/* Aprova todas as ativas válidas; devolve cópia nova + índices inválidos. */
function approveAllReviewItems(items) {
  const invalidIndices = [];
  let approvedCount = 0;
  const next = (Array.isArray(items) ? items : []).map((item, index) => {
    if (!item || item.removed) return item;
    if (validateReviewItem(item).length) {
      invalidIndices.push(index);
      return Object.assign({}, item, { approved: false });
    }
    approvedCount++;
    return Object.assign({}, item, { approved: true });
  });
  return { items: next, approvedCount, invalidIndices };
}

/*
 * Questões aprovadas prontas para jogar/salvar/planilha, na ordem
 * revisada. Se alguma aprovada estiver inválida (editada depois de
 * aprovar, por exemplo), nada é entregue e os índices voltam para a
 * tela apontar o problema.
 */
function collectApprovedQuestions(items) {
  const list = Array.isArray(items) ? items : [];
  const invalidIndices = [];
  const questions = [];
  list.forEach((item, index) => {
    if (!item || item.removed || !item.approved) return;
    if (validateReviewItem(item).length) { invalidIndices.push(index); return; }
    const validated = validateQuestion(item);
    if (validated) questions.push(validated);
    else invalidIndices.push(index);
  });
  return {
    questions: invalidIndices.length ? [] : questions,
    invalidIndices,
    approvedCount: questions.length + invalidIndices.length
  };
}

/* Rascunho de revisão restaurável (meta da lição + itens editáveis). */
function sanitizeReviewDraft(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) return null;
  const items = raw.items.slice(0, 40).map(normalizeReviewItem);
  if (!items.length) return null;
  /* Mistura marcada na geração; rascunho antigo (nível único)
     migra para aquela marcada. Item sem nível herda o primeiro
     nível da mistura — o professor pode trocar na mediação. */
  const difficulties = normalizeDifficultyList(
    Array.isArray(raw.difficulties) && raw.difficulties.length
      ? raw.difficulties : raw.difficulty);
  items.forEach((item) => {
    if (!item.difficulty) item.difficulty = difficulties[0];
  });
  return {
    id: cleanText(raw.id, 80) || ('g' + Date.now().toString(36)),
    createdAt: validIsoOrNull(raw.createdAt) || new Date().toISOString(),
    topic: cleanText(raw.topic, 160),
    content: cleanText(raw.content, 160),
    grade: cleanText(raw.grade, 80),
    difficulty: difficulties[0],
    difficulties,
    sources: (Array.isArray(raw.sources) ? raw.sources : [])
      .filter((s) => s && typeof s === 'object')
      .slice(0, 8)
      .map((s) => ({
        title: cleanText(s.title, 200),
        url: cleanText(s.url, 500)
      }))
      .filter((s) => s.title || s.url),
    notice: cleanText(raw.notice, 600),
    items
  };
}

/*
 * Nome que vai na coluna Banco ao levar as aprovadas para a planilha:
 * se há planilha conectada/padrão com banco conhecido, usa esse nome
 * para as linhas coladas entrarem no banco vigente dela; senão, o
 * título da lição vira um banco novo na planilha.
 */
function reviewSheetBankName(meta, connection) {
  if (connection && Array.isArray(connection.bankNames) && connection.bankNames[0]) {
    return String(connection.bankNames[0]).slice(0, 120);
  }
  if (connection && connection.defaultBankName) {
    return String(connection.defaultBankName).slice(0, 120);
  }
  const safeMeta = meta || {};
  return lessonTitle(safeMeta.topic, safeMeta.content) || 'Banco gerado com IA';
}

/* Linhas aprovadas nas 12 colunas do modelo (mesma fonte do .xlsx). */
function approvedSheetRows(meta, questions, bankNameOverride) {
  const safeMeta = meta || {};
  return bankToSheetRows({
    name: bankNameOverride || reviewSheetBankName(safeMeta, null),
    topic: safeMeta.topic || lessonTitle(safeMeta.topic, safeMeta.content),
    grade: safeMeta.grade || '',
    difficulty: safeMeta.difficulty || 'media',
    questions: Array.isArray(questions) ? questions : []
  });
}

/*
 * TSV para colar direto no Google Sheets: células com tab, quebra de
 * linha ou aspas vão entre aspas (aspas internas dobradas), como o
 * Sheets espera ao colar; célula começando com = + - @ ganha apóstrofo
 * para não virar fórmula sem querer.
 */
function sheetRowsToTsv(rows) {
  const escapeCell = (value) => {
    let text = String(value == null ? '' : value);
    if (/^[=+\-@]/.test(text)) text = "'" + text;
    if (/[\t\n\r"]/.test(text)) text = '"' + text.replace(/"/g, '""') + '"';
    return text;
  };
  return (Array.isArray(rows) ? rows : [])
    .map((row) => (Array.isArray(row) ? row : []).map(escapeCell).join('\t'))
    .join('\n');
}

/*
 * Mescla questões aprovadas num banco local existente, sem duplicar
 * enunciado idêntico (comparação sem acento/caixa) e respeitando o
 * teto de perguntas por banco. Não altera o banco original.
 */
function mergeQuestionsIntoBank(bank, questions, maxQuestions) {
  const safeBank = bank && typeof bank === 'object' ? bank : {};
  const limit = maxQuestions || MAX_QUESTIONS_PER_BANK;
  const merged = (Array.isArray(safeBank.questions) ? safeBank.questions : [])
    .map(validateQuestion).filter(Boolean);
  const seen = new Set(merged.map((q) => normalizeKey(q.question)));
  let added = 0;
  let duplicates = 0;
  let limitSkipped = 0;
  (Array.isArray(questions) ? questions : []).forEach((raw) => {
    const question = validateQuestion(raw);
    if (!question) return;
    const key = normalizeKey(question.question);
    if (seen.has(key)) { duplicates++; return; }
    if (merged.length >= limit) { limitSkipped++; return; }
    seen.add(key);
    merged.push(question);
    added++;
  });
  return {
    bank: Object.assign({}, safeBank, { questions: merged }),
    added,
    duplicates,
    limitSkipped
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
  const origin = raw.origin === 'ia' ? 'ia' : (raw.origin === 'arquivo' ? 'arquivo' : 'sheets');
  return {
    id: String(raw.id || ('banco-' + hashString(name))),
    name,
    topic: String(raw.topic || name).trim().slice(0, 160),
    content: String(raw.content || '').trim().slice(0, 160),
    grade: String(raw.grade || '').trim().slice(0, 80),
    difficulty: normalizeDifficulty(raw.difficulty),
    difficulties: normalizeDifficultyList(
      Array.isArray(raw.difficulties) && raw.difficulties.length
        ? raw.difficulties : raw.difficulty),
    origin,
    demo: false,
    questions,
    sources: Array.isArray(raw.sources) ? raw.sources : [],
    source: origin === 'sheets' ? normalizeSheetSource(raw.source) : null,
    connectionId: origin === 'sheets' ? (cleanText(raw.connectionId, 500) || null) : null,
    connectionOptOut: origin === 'sheets' ? Boolean(raw.connectionOptOut) : false,
    fileName: origin === 'arquivo' ? cleanText(raw.fileName, 180) : '',
    /* Chave recalculada do nome: bancos antigos de "modelo (1).xlsx"
       passam a pertencer ao mesmo arquivo de "modelo.xlsx". */
    fileKey: origin === 'arquivo'
      ? (raw.fileName ? uploadFileKey(raw.fileName) : cleanText(raw.fileKey, 300))
      : '',
    contentHash: origin === 'arquivo' ? cleanText(raw.contentHash, 120) : '',
    uploadedAt: origin === 'arquivo' ? validIsoOrNull(raw.uploadedAt) : null,
    syncedAt: validIsoOrNull(raw.syncedAt) || validIsoOrNull(raw.createdAt),
    createdAt: validIsoOrNull(raw.createdAt)
  };
}

function loadImportedBanks() {
  try {
    const raw = profileStorageGet(BANKS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.map(validateBank).filter(Boolean) : [];
  } catch (e) { return []; }
}

function saveImportedBanks(banks) {
  if (profileLocked()) {
    return { ok: false, error: 'Perfil travado por PIN: abra o perfil para salvar bancos.' };
  }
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
    profileStorageSet(BANKS_KEY, serialized);
    return { ok: true, banks: clean };
  } catch (e) {
    return { ok: false, error: 'Não consegui salvar neste aparelho (armazenamento cheio ou bloqueado). Apague bancos antigos ou libere espaço e tente de novo.' };
  }
}

/* ---------------- planilhas conectadas neste aparelho ---------------- */

let connectionsCache = null;
let connectionsStorageError = '';

function saveConnections(list) {
  if (profileLocked()) {
    return { ok: false, error: 'Perfil travado por PIN.', connections: connectionsCache || [] };
  }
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
    profileStorageSet(CONNECTIONS_KEY, serialized);
    connectionsStorageError = '';
    return { ok: true, connections: clean };
  } catch (e) {
    connectionsStorageError = 'Não consegui salvar o registro das planilhas conectadas neste aparelho (armazenamento cheio ou bloqueado). Os bancos já baixados continuam jogáveis offline nesta sessão.';
    return { ok: false, error: connectionsStorageError, connections: clean };
  }
}

function loadConnections() {
  if (profileLocked()) return [];
  if (connectionsCache) return connectionsCache;
  let stored = [];
  try {
    const raw = profileStorageGet(CONNECTIONS_KEY);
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
  return !els.gameScreen.hidden || !els.endScreen.hidden || !els.reviewScreen.hidden;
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

  const uploadedBankCount = loadImportedBanks()
    .filter((bank) => bank.origin === 'arquivo').length;

  if (els.defaultSheetStatus) {
    if (!defaultConnection) {
      els.defaultSheetStatus.textContent = uploadedBankCount
        ? 'Nenhuma planilha do Google Sheets conectada ainda. Os bancos de “Arquivo enviado” da lista acima são cópias guardadas neste aparelho — eles não têm uma planilha online para abrir aqui.'
        : 'Nenhuma planilha conectada ainda — crie uma nova ou cole o link da sua planilha abaixo para conectar.';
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
      ? 'Abre a planilha padrão no Google Sheets, em outra aba, para editar online.'
      : 'Só funciona com uma planilha do Google Sheets conectada pelo link abaixo.';
    els.openDefaultSheetBtn.dataset.openUrl = openUrl || '';
  }

  /* Explicação visível (não só no title): arquivo enviado não abre
     aqui; ele se edita baixando o banco e reenviando o arquivo. */
  if (els.defaultSheetHint) {
    if (defaultConnection) {
      els.defaultSheetHint.textContent =
        '“Abrir planilha padrão” abre a planilha conectada no Google Sheets para você editar online; ' +
        'com a sincronização automática ligada, as mudanças chegam ao jogo quando houver internet.';
    } else if (uploadedBankCount) {
      els.defaultSheetHint.textContent =
        'Por isso o botão “Abrir planilha padrão” está desligado: ele só abre uma planilha do Google Sheets ' +
        'conectada pelo link abaixo (edição online, com sincronização automática). Para editar um banco de ' +
        '“Arquivo enviado”, use “Baixar para editar” na lista de bancos acima, edite a planilha baixada e ' +
        'envie de volta no cartão “Enviar planilha do aparelho” — o reenvio com o mesmo nome atualiza o banco.';
    } else {
      els.defaultSheetHint.textContent =
        '“Abrir planilha padrão” só funciona depois de conectar uma planilha do Google Sheets pelo link abaixo ' +
        '(edição online, com sincronização automática quando houver internet). Bancos de arquivo enviado são ' +
        'cópias locais: editam-se com “Baixar para editar” na lista de bancos e reenviando o arquivo.';
    }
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
  if (bank.origin === 'arquivo') return 'Arquivo enviado';
  if (bank.origin === 'ia') return 'Gerado com IA (salvo offline)';
  return 'Pronto no jogo';
}

function allPlayableBanks() {
  const savedAi = loadSaved()
    .map((game) => validateBank({
      id: 'ia-' + game.id,
      name: lessonTitle(game.topic, game.content) || 'Partida gerada com IA',
      topic: game.topic,
      content: game.content || '',
      grade: game.grade,
      difficulty: game.difficulty,
      difficulties: game.difficulties,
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
  // Dificuldade mesclável também no banco: monta a partida com os
  // níveis marcados, equilibrada e em progressão leve→difícil.
  // Partidas geradas por IA têm progressão pedagógica planejada,
  // então dentro de cada nível a ordem é preservada ao rejogar;
  // bancos prontos, de planilha ou de arquivo embaralham dentro
  // do nível. Se faltarem perguntas nos níveis marcados, completa
  // com os demais avisando na tela — nunca em silêncio.
  const selection = selectBankQuestions(bank.questions, cfg.count, cfg.difficulties, {
    bankDifficulty: bank.difficulty,
    preserveOrder: bank.origin === 'ia'
  });
  const questions = selection.questions;
  const shortNotice = bank.questions.length < cfg.count
    ? 'Este banco tem ' + bank.questions.length + ' perguntas, menos que as ' + cfg.count + ' escolhidas — a partida usa todas. '
    : '';
  const notice = shortNotice + selection.notice +
    questionRoundsSummary(questions.length, cfg.questionMode);
  setBankStatus(notice, notice ? 'error' : '');
  setStatus('');
  startGame({
    topic: bank.topic || bank.name,
    content: bank.content || '',
    grade: bank.grade || cfg.grade,
    difficulty: cfg.difficulty,
    difficulties: cfg.difficulties,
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
      profileStorageSet(SAVED_KEY, JSON.stringify(loadSaved().filter((g) => g.id !== savedId)));
    } catch (e) {
      setBankStatus('Não consegui apagar neste aparelho (armazenamento bloqueado).', 'error');
      return;
    }
  } else if (bank.origin === 'sheets' || bank.origin === 'arquivo') {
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
    setBankStatus(importSummaryText(result));
    renderBanks();
    renderConnections();
    openBanksTabAndScroll();
  } catch (err) {
    setSheetStatus(err && err.message ? err.message : 'Não consegui importar a planilha. Confira o link e o compartilhamento e tente de novo.', 'error');
    renderConnections();
  } finally {
    els.importSheetBtn.disabled = !navigator.onLine;
    els.importSheetBtn.textContent = 'Baixar e salvar para jogar offline';
  }
}

function setUploadStatus(text, kind) {
  if (!els.uploadStatus) return;
  els.uploadStatus.textContent = text || '';
  els.uploadStatus.className = 'status' + (kind ? ' ' + kind : '');
}

function uploadSummaryText(prepared, parsed) {
  const result = prepared.result;
  if (prepared.unchanged) {
    return '“' + prepared.fileName + '” já estava atualizado neste aparelho: os bancos dele não mudaram. Já pode jogar offline pela lista de bancos.';
  }
  const bankNames = result.banks.map((b) => '“' + b.name + '” (' + b.questions.length + ')').join(', ');
  let text = 'Pronto! “' + prepared.fileName + '” foi lido neste aparelho: ' +
    result.imported + (result.imported === 1 ? ' pergunta importada' : ' perguntas importadas') +
    ' em ' + result.banks.length + (result.banks.length === 1 ? ' banco' : ' bancos') + ': ' + bankNames + '.';
  if (parsed && parsed.sheetName) text += ' Li a aba “' + parsed.sheetName + '”.';
  if (result.ignored > 0) {
    text += ' ' + result.ignored + (result.ignored === 1 ? ' linha foi ignorada' : ' linhas foram ignoradas') +
      ' (inválida, duplicada ou acima do limite por banco).';
  }
  if (prepared.replacedBankCount > 0) {
    text += ' Os bancos que já existiam deste arquivo foram atualizados (sem duplicar)' +
      (prepared.replacedDuplicateCopy
        ? ', inclusive a cópia com “(1)” no nome, que saiu da lista'
        : '') + '.';
  }
  text += ' Já pode jogar offline pela lista de bancos. É uma cópia do momento do envio: ' +
    'para editar depois, use “Baixar para editar” no banco, edite a planilha e envie de volta ' +
    'com o mesmo nome para atualizar.';
  return text;
}

async function importUploadedFile(file) {
  validateUploadedFileMeta(file && file.name, file && file.size);
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw uploadError('Este navegador não conseguiu ler o arquivo selecionado. Tente um navegador mais atual ou envie a planilha como .csv.', 'UPLOAD_READ_UNSUPPORTED');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const parsed = await parseUploadedSpreadsheetBytes(file.name, bytes);
  const prepared = prepareUploadedImport(loadImportedBanks(), parsed.rows, {
    fileName: parsed.fileName,
    contentHash: hashBytes(bytes),
    nowIso: new Date().toISOString(),
    maxImportedBanks: MAX_IMPORTED_BANKS,
    maxQuestionsPerBank: MAX_QUESTIONS_PER_BANK
  });
  if (!prepared.unchanged) {
    const saved = saveImportedBanks(prepared.banks);
    if (!saved.ok) {
      const err = new Error(saved.error);
      err.code = 'BANKS_STORAGE_ERROR';
      throw err;
    }
  }
  return { prepared, parsed };
}

let uploadInProgress = false;

async function handleUploadedFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  if (uploadInProgress) {
    setUploadStatus('Aguarde a leitura da planilha atual terminar e tente de novo.', 'error');
    return;
  }
  if (sheetSync.anySyncing()) {
    setUploadStatus('Aguarde a sincronização com o Google Sheets terminar e tente enviar o arquivo de novo.', 'error');
    return;
  }

  uploadInProgress = true;
  if (els.uploadDropZone) els.uploadDropZone.setAttribute('aria-disabled', 'true');
  const messages = [];
  const errors = [];
  let importedAny = false;
  try {
    for (const file of files) {
      setUploadStatus('Lendo “' + uploadDisplayName(file && file.name) + '” neste aparelho…', 'loading');
      try {
        const outcome = await importUploadedFile(file);
        messages.push(uploadSummaryText(outcome.prepared, outcome.parsed));
        importedAny = true;
        renderBanks();
      } catch (err) {
        errors.push(err && err.message
          ? err.message
          : 'Não consegui ler “' + uploadDisplayName(file && file.name) + '”. Confira se é a planilha preenchida (.xlsx ou .csv) e tente de novo.');
      }
    }
  } finally {
    uploadInProgress = false;
    if (els.uploadDropZone) els.uploadDropZone.removeAttribute('aria-disabled');
    if (els.uploadFileInput) els.uploadFileInput.value = '';
  }

  const finalText = messages.concat(errors).join(' ');
  setUploadStatus(finalText, errors.length && !messages.length ? 'error' : '');
  renderBanks();
  renderConnections();
  if (importedAny && els.bankCard) {
    setBankStatus(finalText);
    openBanksTabAndScroll();
  }
}

function setupUploadDropZone() {
  if (!els.uploadDropZone || !els.uploadFileInput) return;
  const openPicker = () => {
    if (!uploadInProgress) els.uploadFileInput.click();
  };
  els.uploadDropZone.addEventListener('click', openPicker);
  els.uploadDropZone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPicker();
    }
  });
  els.uploadFileInput.addEventListener('change', () => {
    handleUploadedFiles(els.uploadFileInput.files);
  });

  ['dragenter', 'dragover'].forEach((type) => {
    els.uploadDropZone.addEventListener(type, (event) => {
      event.preventDefault();
      els.uploadDropZone.classList.add('drag-over');
    });
  });
  ['dragleave', 'dragend'].forEach((type) => {
    els.uploadDropZone.addEventListener(type, () => {
      els.uploadDropZone.classList.remove('drag-over');
    });
  });
  els.uploadDropZone.addEventListener('drop', (event) => {
    event.preventDefault();
    els.uploadDropZone.classList.remove('drag-over');
    handleUploadedFiles(event.dataTransfer && event.dataTransfer.files);
  });
  // Evita o navegador sair do jogo se o arquivo cair fora da área.
  window.addEventListener('dragover', (event) => event.preventDefault());
  window.addEventListener('drop', (event) => event.preventDefault());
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
  if (els.tabBankCountBadge) els.tabBankCountBadge.textContent = String(banks.length);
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
    if (bank.content) parts.push('Conteúdo principal: ' + bank.content);
    if (bank.grade) parts.push(bank.grade);
    const levelCounts = difficultyCountsOf(bank.questions, bank.difficulty);
    if (difficultyCountsText(levelCounts)) {
      parts.push('Níveis: ' + difficultyCountsText(levelCounts));
    }
    if (bank.origin === 'arquivo') {
      if (bank.fileName) parts.push(bank.fileName);
      if (bank.uploadedAt || bank.syncedAt) {
        parts.push('enviado em ' + new Date(bank.uploadedAt || bank.syncedAt).toLocaleString('pt-BR'));
      }
    } else if (bank.origin === 'sheets' && bank.syncedAt) {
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

    if (bank.origin === 'arquivo' || bank.origin === 'ia' || bank.origin === 'sheets') {
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'ghost-btn';
      edit.textContent = 'Baixar para editar';
      edit.title = bank.origin === 'arquivo'
        ? 'Baixa a planilha formatada já preenchida com as perguntas deste banco. Edite e envie de volta no cartão “Enviar planilha do aparelho” para atualizar.'
        : (bank.origin === 'ia'
          ? 'Baixa a planilha formatada já preenchida com as perguntas deste banco. Ao reenviar o arquivo editado, ele entra como banco de “Arquivo enviado”.'
          : 'Baixa uma cópia editável deste banco. Para mudar o banco sincronizado, edite a planilha no Google Sheets; o reenvio deste arquivo cria um banco de “Arquivo enviado”, sem alterar a planilha conectada.');
      edit.addEventListener('click', () => downloadBankForEditing(bank));
      actions.appendChild(edit);

      const hint = document.createElement('small');
      hint.className = 'bank-edit-hint';
      hint.textContent = bank.origin === 'arquivo'
        ? 'Para editar: “Baixar para editar”, altere a planilha e envie de volta com o mesmo nome para atualizar este banco.'
        : (bank.origin === 'ia'
          ? 'Para editar: “Baixar para editar” e reenvie o arquivo no cartão “Enviar planilha do aparelho”.'
          : 'Para editar o banco sincronizado, abra a planilha no Google Sheets; “Baixar para editar” é uma cópia.');
      info.appendChild(hint);
    }

    if (bank.origin === 'sheets' || bank.origin === 'arquivo' || bank.origin === 'ia') {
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
      saveSetupDraft();
      els.topicInput.focus();
    });
    els.ideaChips.appendChild(btn);
  });
}

/* Níveis marcados nos chips, na ordem fácil→difícil. Nunca vazio:
   sem marcação (não deveria acontecer), volta o padrão Média. */
function difficultyInputs() {
  return [
    ['facil', els.difficultyFacilInput],
    ['media', els.difficultyMediaInput],
    ['dificil', els.difficultyDificilInput]
  ].filter((entry) => entry[1]);
}

function selectedDifficultyLevels() {
  const marked = difficultyInputs()
    .filter((entry) => entry[1].checked)
    .map((entry) => entry[0]);
  return normalizeDifficultyList(marked);
}

function setDifficultyLevels(levels) {
  const marked = new Set(normalizeDifficultyList(levels));
  difficultyInputs().forEach((entry) => {
    entry[1].checked = marked.has(entry[0]);
  });
  updateDifficultyHint();
}

/* Retorno imediato da mistura para a quantidade escolhida. */
function updateDifficultyHint(warning) {
  if (!els.difficultyHint) return;
  if (warning) {
    els.difficultyHint.textContent = warning;
    els.difficultyHint.className = 'field-help difficulty-hint warn';
    return;
  }
  const levels = selectedDifficultyLevels();
  const count = Number(els.countSelect && els.countSelect.value) || 10;
  els.difficultyHint.textContent =
    'Mistura escolhida: ' + difficultyMixLabel(levels) + ' — ' +
    difficultyMixSummary(count, levels) +
    ' A partida começa mais leve e endurece aos poucos. Fica salvo no seu perfil.';
  els.difficultyHint.className = 'field-help difficulty-hint';
}

function readSetup() {
  const blueName = els.blueNameInput.value.trim() || 'Time Azul';
  const redName = els.redNameInput.value.trim() || 'Time Vermelho';
  /* Nomes padrão nunca saem trocados da configuração, mesmo se um
     rascunho antigo (de antes da correção) os tiver invertido. */
  const names = isDefaultTeamPair(blueName, redName)
    ? { blueName: 'Time Azul', redName: 'Time Vermelho' }
    : { blueName, redName };
  const difficulties = selectedDifficultyLevels();
  return {
    topic: els.topicInput.value.trim(),
    content: els.contentInput.value.trim(),
    grade: els.gradeSelect.value,
    /* difficulty (singular) fica como primeiro nível marcado,
       para compatibilidade; difficulties é a mistura de verdade. */
    difficulty: difficulties[0],
    difficulties,
    count: Number(els.countSelect.value),
    timePerRound: Number(els.timeSelect.value),
    blueName: names.blueName,
    redName: names.redName,
    questionMode: els.modeSameInput && els.modeSameInput.checked ? 'mesma' : 'diferentes',
    explanationBetweenRounds: Boolean(els.explanationOnInput && els.explanationOnInput.checked),
    characterPack: selectedCharacterPack()
  };
}

/* A escolha do modo responde no local: diz quantas rodadas o
   número de perguntas escolhido rende em cada dinâmica. */
function updateQuestionModeHint() {
  if (!els.questionModeHint) return;
  const cfg = readSetup();
  els.questionModeHint.textContent =
    'Modo escolhido: ' + (cfg.questionMode === 'mesma'
      ? 'mesma pergunta para os dois times. '
      : 'perguntas diferentes por time. ') +
    questionRoundsSummary(cfg.count, cfg.questionMode) +
    ' Vale para IA, banco offline e demonstração, e fica salvo no seu perfil.';
}

/* A escolha da explicação responde no local, como o modo de
   pergunta: padrão desligada (jogo dinâmico), ligada só se o
   professor quiser parar e ler com a turma a cada rodada. */
function updateExplanationHint() {
  if (!els.explanationHint) return;
  els.explanationHint.textContent = readSetup().explanationBetweenRounds
    ? 'Explicação ligada: a faixa aparece ao fim de cada rodada e você clica em “Próxima rodada”. Fica salvo no seu perfil.'
    : 'Explicação desligada: a partida avança sozinha após o acerto. As explicações continuam na mediação e na revisão final. Fica salvo no seu perfil.';
}


/* ---------------- pacotes temáticos de personagens ----------------
   A escolha vale para IA mediada, banco offline, demonstração e
   revanche (a arena guarda o pacote em data-pack; revanche só
   reinicia a partida). Nomes dos times nunca são sobrescritos.
   Personalizados: imagem do professor por time, guardada SOMENTE
   neste aparelho, na chave do perfil (CUSTOM_IMAGES_KEY), já
   redimensionada/comprimida no navegador. Nada é enviado para
   servidor, repositório ou planilha — o único destino da imagem
   é o localStorage deste perfil e os <image> da arena. */

function packInputs() {
  return [els.packClassicoInput, els.packPiratasInput, els.packRobosInput,
    els.packAstronautasInput, els.packAnimaisInput,
    els.packPersonalizadosInput].filter(Boolean);
}

function selectedCharacterPack() {
  const checked = packInputs().find((input) => input.checked);
  return normalizeCharacterPack(checked && checked.value);
}

function setCharacterPack(id) {
  const pack = normalizeCharacterPack(id);
  packInputs().forEach((input) => { input.checked = input.value === pack; });
  applyCharacterPack(pack);
}

let customImages = { blue: null, red: null };

function loadCustomImages() {
  customImages = { blue: null, red: null };
  try {
    const raw = profileStorageGet(CUSTOM_IMAGES_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') {
      ['blue', 'red'].forEach((side) => {
        const value = parsed[side];
        if (typeof value === 'string' && value.startsWith('data:image/')) {
          customImages[side] = value;
        }
      });
    }
  } catch (e) { customImages = { blue: null, red: null }; }
  applyCustomImagesToArena();
}

function saveCustomImages() {
  profileStorageSet(CUSTOM_IMAGES_KEY, JSON.stringify(customImages));
}

/* A imagem vira a cabeça dos 3 bonecos do lado (disco + anel da
   cor do time, corpo articulado e mãos na corda intactos).
   Lado sem imagem continua clássico — partida nunca quebra. */
function allArenaElements() {
  const list = [];
  if (els.arena) list.push(els.arena);
  if (els.heroArenaHost) {
    const heroArena = els.heroArenaHost.querySelector('.arena');
    if (heroArena) list.push(heroArena);
  }
  return list;
}

function applyCustomImagesToArena() {
  allArenaElements().forEach((arenaEl) => {
    arenaEl.dataset.customBlue = customImages.blue ? 'sim' : 'nao';
    arenaEl.dataset.customRed = customImages.red ? 'sim' : 'nao';
    [['blue', '.tug-team-blue'], ['red', '.tug-team-red']].forEach(([side, sel]) => {
      arenaEl.querySelectorAll(sel + ' .custom-avatar').forEach((img) => {
        if (customImages[side]) img.setAttribute('href', customImages[side]);
        else img.removeAttribute('href');
      });
    });
  });
  [['blue', els.customBluePreview, els.customBlueEmpty, els.customBlueRemoveBtn],
   ['red', els.customRedPreview, els.customRedEmpty, els.customRedRemoveBtn]
  ].forEach(([side, preview, empty, removeBtn]) => {
    if (!preview) return;
    if (customImages[side]) {
      preview.src = customImages[side];
      preview.hidden = false;
      if (empty) empty.hidden = true;
      if (removeBtn) removeBtn.hidden = false;
    } else {
      preview.removeAttribute('src');
      preview.hidden = true;
      if (empty) empty.hidden = false;
      if (removeBtn) removeBtn.hidden = true;
    }
  });
}

let heroPreviewPullTimer = null;
function pulseHeroArenaPull(side) {
  if (!els.heroArenaHost) return;
  const heroArena = els.heroArenaHost.querySelector('.arena');
  if (!heroArena) return;
  if (heroPreviewPullTimer) clearTimeout(heroPreviewPullTimer);
  heroArena.dataset.state = 'pull';
  heroArena.dataset.side = side || (Math.random() < 0.5 ? 'blue' : 'red');
  heroPreviewPullTimer = setTimeout(() => {
    heroPreviewPullTimer = null;
    heroArena.dataset.state = 'idle';
    delete heroArena.dataset.side;
  }, 900);
}

function syncHeroPackPills(activePack) {
  if (!els.heroPackPills) return;
  els.heroPackPills.querySelectorAll('[data-hero-pack]').forEach((btn) => {
    const isMatch = btn.dataset.heroPack === activePack;
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-pressed', String(isMatch));
  });
}

const VISUAL_STYLES = [
  { id: 'hd', label: 'Ilustrado HD' },
  { id: '3d', label: 'Arena 3D' },
  { id: 'vetor', label: 'Vetor 2.5D' }
];
let currentVisualStyle = 'hd';

function normalizeVisualStyle(val) {
  return VISUAL_STYLES.some((s) => s.id === val) ? val : 'hd';
}

function applyArenaVisualStyle(styleId, options) {
  const chosen = normalizeVisualStyle(styleId);
  currentVisualStyle = chosen;
  const arenas = allArenaElements();
  arenas.forEach((arenaEl) => {
    arenaEl.dataset.visual = chosen;
    if (globalThis.CaboArenaHD) {
      globalThis.CaboArenaHD.syncArenaHd(arenaEl, customImages);
    }
  });
  if (globalThis.CaboArena3D) {
    globalThis.CaboArena3D.setEnabled(chosen === '3d', arenas);
  }
  if (els.visualStyleBar) {
    els.visualStyleBar.querySelectorAll('[data-visual-style]').forEach((btn) => {
      const active = btn.dataset.visualStyle === chosen;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }
  if (els.gameStyleCycleBtn) {
    const info = VISUAL_STYLES.find((s) => s.id === chosen);
    els.gameStyleCycleBtn.textContent = 'Visual: ' + (info ? info.label : 'Ilustrado HD');
  }
  if (!(options && options.skipSave)) {
    try { profileStorageSet(VISUAL_STYLE_KEY, chosen); } catch (e) { /* ignora */ }
  }
}

function applyCharacterPack(id, options) {
  const pack = normalizeCharacterPack(id);
  allArenaElements().forEach((arenaEl) => {
    arenaEl.dataset.pack = pack;
  });
  syncHeroPackPills(pack);
  if (els.customPackPanel) els.customPackPanel.hidden = pack !== 'personalizados';
  applyCustomImagesToArena();
  allArenaElements().forEach((arenaEl) => {
    if (globalThis.CaboArenaHD) globalThis.CaboArenaHD.syncArenaHd(arenaEl, customImages);
  });
  updateRulesSummaryPills();
  if (options && options.animateHero) pulseHeroArenaPull();
}

function updatePackHint() {
  if (!els.packHint) return;
  els.packHint.textContent = characterPackHint(selectedCharacterPack(), customImages);
}

function setCustomPackStatus(message) {
  if (els.customPackStatus) els.customPackStatus.textContent = message || '';
}

const CUSTOM_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const CUSTOM_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
const CUSTOM_IMAGE_MAX_PX = 512;
const CUSTOM_IMAGE_MAX_CHARS = 650000;

/* Redimensiona/comprime no navegador para caber no aparelho:
   no máximo 512px, tentando formatos que preservam transparência
   antes de cair para JPEG (fundo branco). */
function shrinkCustomImage(source, width, height, sourceType) {
  const formats = sourceType === 'image/jpeg'
    ? ['image/jpeg']
    : (sourceType === 'image/webp'
      ? ['image/webp', 'image/png', 'image/jpeg']
      : ['image/png', 'image/webp', 'image/jpeg']);
  for (const maxPx of [CUSTOM_IMAGE_MAX_PX, 384, 256]) {
    const scale = Math.min(1, maxPx / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    for (const format of formats) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL(format, 0.85);
      if (!dataUrl.startsWith('data:' + format)) continue; // navegador sem esse formato
      if (dataUrl.length <= CUSTOM_IMAGE_MAX_CHARS) return dataUrl;
    }
  }
  return null;
}

async function decodeCustomImage(file) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(file); } catch (e) { /* tenta pelo <img> */ }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
    img.src = url;
  });
}

async function handleCustomImageFile(side, file) {
  const sideLabel = side === 'blue' ? 'azul' : 'vermelha';
  if (!file) return;
  if (!CUSTOM_IMAGE_TYPES.includes(file.type)) {
    setCustomPackStatus('Esse arquivo não serve: envie uma imagem PNG, JPG ou WebP para o time ' + sideLabel + '.');
    return;
  }
  if (file.size > CUSTOM_IMAGE_MAX_BYTES) {
    setCustomPackStatus('Imagem muito grande (máximo 10 MB). Envie uma versão menor para o time ' + sideLabel + '.');
    return;
  }
  let source;
  try {
    source = await decodeCustomImage(file);
  } catch (e) {
    setCustomPackStatus('Não consegui ler essa imagem. Tente outro arquivo PNG, JPG ou WebP.');
    return;
  }
  const width = source.naturalWidth || source.width;
  const height = source.naturalHeight || source.height;
  const dataUrl = width && height
    ? shrinkCustomImage(source, width, height, file.type) : null;
  if (source.close) source.close();
  if (!dataUrl) {
    setCustomPackStatus('Essa imagem não coube mesmo comprimida. Tente uma imagem menor ou mais simples.');
    return;
  }
  const previous = customImages[side];
  customImages[side] = dataUrl;
  try {
    saveCustomImages();
  } catch (e) {
    customImages[side] = previous;
    setCustomPackStatus('Não coube neste aparelho (armazenamento cheio). Apague um banco antigo ou envie uma imagem menor.');
    return;
  }
  applyCustomImagesToArena();
  updatePackHint();
  setCustomPackStatus('Imagem ' + sideLabel + ' guardada só neste aparelho, no seu perfil. Já vale para a próxima partida — e funciona offline.');
}

function removeCustomImage(side) {
  customImages[side] = null;
  try { saveCustomImages(); } catch (e) { /* remover não pode quebrar */ }
  applyCustomImagesToArena();
  if (!customImages.blue && !customImages.red) {
    if (els.accessCodeInput) els.accessCodeInput.value = '';
  setCharacterPack('classico');
    saveSetupDraft();
    setCustomPackStatus('Imagens removidas: voltamos aos personagens clássicos.');
  } else {
    setCustomPackStatus('Imagem removida: esse lado volta aos bonecos clássicos até você enviar outra.');
  }
  updatePackHint();
}

function setupCustomPackUpload() {
  [['blue', els.customBlueDrop, els.customBlueBtn, els.customBlueRemoveBtn, els.customBlueFile],
   ['red', els.customRedDrop, els.customRedBtn, els.customRedRemoveBtn, els.customRedFile]
  ].forEach(([side, drop, btn, removeBtn, fileInput]) => {
    if (!drop || !fileInput) return;
    const openPicker = () => fileInput.click();
    drop.addEventListener('click', openPicker);
    drop.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openPicker();
      }
    });
    if (btn) btn.addEventListener('click', openPicker);
    if (removeBtn) removeBtn.addEventListener('click', () => removeCustomImage(side));
    fileInput.addEventListener('change', () => {
      handleCustomImageFile(side, fileInput.files && fileInput.files[0]);
      fileInput.value = '';
    });
    ['dragenter', 'dragover'].forEach((name) => drop.addEventListener(name, (event) => {
      event.preventDefault();
      drop.classList.add('is-dragover');
    }));
    ['dragleave', 'drop'].forEach((name) => drop.addEventListener(name, (event) => {
      event.preventDefault();
      drop.classList.remove('is-dragover');
    }));
    drop.addEventListener('drop', (event) => {
      const file = event.dataTransfer && event.dataTransfer.files &&
        event.dataTransfer.files[0];
      handleCustomImageFile(side, file);
    });
  });
}

/* ---------------- rascunho da configuração ----------------
   O tema, o conteúdo e as escolhas ficam guardados neste aparelho ao digitar,
   para erro de geração, recarregamento ou atualização do app nunca
   apagarem o que o professor acabou de escrever. */

function selectValues(select) {
  return Array.from(select.options).map((option) => option.value);
}

function saveSetupDraft() {
  try {
    profileStorageSet(DRAFT_KEY, JSON.stringify({
      topic: els.topicInput.value,
      content: els.contentInput.value,
      grade: els.gradeSelect.value,
      difficulty: readSetup().difficulty,
      difficulties: readSetup().difficulties,
      count: els.countSelect.value,
      timePerRound: els.timeSelect.value,
      blueName: els.blueNameInput.value,
      redName: els.redNameInput.value,
      questionMode: readSetup().questionMode,
      explanationBetweenRounds: readSetup().explanationBetweenRounds,
      characterPack: readSetup().characterPack
    }));
  } catch (e) { /* armazenamento cheio/bloqueado: o jogo continua */ }
}

function restoreSetupDraft() {
  let raw = null;
  try {
    const stored = profileStorageGet(DRAFT_KEY);
    raw = stored ? JSON.parse(stored) : null;
  } catch (e) { raw = null; }
  if (!raw) return;
  const draft = sanitizeSetupDraft(raw, {
    grades: selectValues(els.gradeSelect),
    counts: selectValues(els.countSelect),
    times: selectValues(els.timeSelect)
  });
  if (draft.topic != null) els.topicInput.value = draft.topic;
  if (draft.content != null) els.contentInput.value = draft.content;
  if (draft.grade) els.gradeSelect.value = draft.grade;
  if (draft.difficulties) setDifficultyLevels(draft.difficulties);
  if (draft.count) els.countSelect.value = draft.count;
  if (draft.timePerRound) els.timeSelect.value = draft.timePerRound;
  if (draft.blueName != null) els.blueNameInput.value = draft.blueName;
  if (draft.redName != null) els.redNameInput.value = draft.redName;
  if (draft.questionMode && els.modeSameInput && els.modeDifferentInput) {
    els.modeSameInput.checked = draft.questionMode === 'mesma';
    els.modeDifferentInput.checked = draft.questionMode !== 'mesma';
  }
  if (typeof draft.explanationBetweenRounds === 'boolean' &&
      els.explanationOnInput && els.explanationOffInput) {
    els.explanationOnInput.checked = draft.explanationBetweenRounds;
    els.explanationOffInput.checked = !draft.explanationBetweenRounds;
  }
  if (draft.characterPack) setCharacterPack(draft.characterPack);
  updateQuestionModeHint();
  updateExplanationHint();
  updateDifficultyHint();
  updatePackHint();
  /* Rascunho de versão antiga pode ter os nomes padrão invertidos
     (revanche antiga trocava e o pagehide salvava): desfaz aqui. */
  if (isDefaultTeamPair(els.blueNameInput.value, els.redNameInput.value)) {
    els.blueNameInput.value = 'Time Azul';
    els.redNameInput.value = 'Time Vermelho';
  }
  updateRulesSummaryPills();
}

const VALID_SETUP_TABS = ['ia', 'bancos', 'planilhas', 'ajuda'];

function switchSetupTab(tabId) {
  const target = VALID_SETUP_TABS.includes(tabId) ? tabId : 'ia';
  if (els.setupScreen) els.setupScreen.dataset.activeTab = target;
  if (els.setupTabs) {
    els.setupTabs.querySelectorAll('[data-setup-tab]').forEach((btn) => {
      const active = btn.dataset.setupTab === target;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  }
  document.querySelectorAll('#setupScreen [data-tab-panel]').forEach((panel) => {
    panel.hidden = panel.dataset.tabPanel !== target;
  });
}

function openBanksTabAndScroll() {
  switchSetupTab('bancos');
  const anchor = els.setupTabs || els.bankCard;
  if (anchor) anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderRulePillsInto(container, items) {
  if (!container) return;
  container.innerHTML = '';
  items.filter(Boolean).forEach((text) => {
    const pill = document.createElement('span');
    pill.className = 'rule-pill';
    pill.textContent = text;
    container.appendChild(pill);
  });
}

function updateRulesSummaryPills() {
  const blue = (els.blueNameInput && els.blueNameInput.value.trim()) || 'Time Azul';
  const red = (els.redNameInput && els.redNameInput.value.trim()) || 'Time Vermelho';
  if (els.heroBlueName) els.heroBlueName.textContent = blue;
  if (els.heroRedName) els.heroRedName.textContent = red;

  const timeSec = (els.timeSelect && els.timeSelect.value) || '30';
  const countVal = (els.countSelect && els.countSelect.value) || '10';
  const modeText = els.modeSameInput && els.modeSameInput.checked
    ? 'Mesma pergunta'
    : 'Perguntas diferentes';
  const explText = els.explanationOnInput && els.explanationOnInput.checked
    ? 'Explicação a cada rodada'
    : 'Jogo dinâmico';
  const pack = characterPackInfo(selectedCharacterPack());
  const packLabel = pack ? pack.label : 'Clássico';
  const diffLabel = difficultyMixLabel(selectedDifficultyLevels());

  renderRulePillsInto(els.matchRulesPills, [
    timeSec + 's por rodada',
    modeText,
    explText,
    'Arena: ' + packLabel
  ]);

  renderRulePillsInto(els.bankRulesSummary, [
    countVal + ' perguntas',
    diffLabel,
    timeSec + 's',
    modeText,
    packLabel
  ]);
}

function initHeroArenaPreview() {
  if (!els.heroArenaHost || !els.arena) return;
  const clone = els.arena.cloneNode(true);
  clone.removeAttribute('id');
  clone.dataset.state = 'idle';
  clone.dataset.tie = 'false';
  clone.dataset.nearWin = 'false';

  // Evita colisão de IDs de gradientes SVG entre o Hero e a arena da partida
  [['arenaSky', 'hero25dSky'], ['arenaGrass', 'hero25dGrass'], ['arenaVignette', 'hero25dVignette']]
    .forEach(([oldId, newId]) => {
      const defEl = clone.querySelector('#' + oldId);
      if (defEl) defEl.id = newId;
      clone.querySelectorAll('[fill="url(#' + oldId + ')"]').forEach((node) => {
        node.setAttribute('fill', 'url(#' + newId + ')');
      });
    });

  clone.querySelectorAll('.player').forEach((player) => {
    const v = arenaVariation();
    player.style.setProperty('--pd', v.pullDelayMs + 'ms');
    player.style.setProperty('--amp', v.amplitude.toFixed(3));
    player.style.setProperty('--breath-dur', v.breathDurS.toFixed(2) + 's');
    player.style.setProperty('--blink-d', v.blinkDelayS.toFixed(2) + 's');
    player.style.setProperty('--blink-dur', v.blinkDurS.toFixed(2) + 's');
  });

  els.heroArenaHost.innerHTML = '';
  els.heroArenaHost.appendChild(clone);
  applyCharacterPack(selectedCharacterPack());
  applyArenaVisualStyle(profileStorageGet(VISUAL_STYLE_KEY) || 'hd', { skipSave: true });

  if (els.visualStyleBar) {
    els.visualStyleBar.querySelectorAll('[data-visual-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyArenaVisualStyle(btn.dataset.visualStyle);
        pulseHeroArenaPull();
      });
    });
  }
  if (els.gameStyleCycleBtn) {
    els.gameStyleCycleBtn.addEventListener('click', () => {
      const idx = VISUAL_STYLES.findIndex((s) => s.id === currentVisualStyle);
      const next = VISUAL_STYLES[(idx + 1) % VISUAL_STYLES.length];
      applyArenaVisualStyle(next.id);
    });
  }

  if (els.heroPackPills) {
    els.heroPackPills.querySelectorAll('[data-hero-pack]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = normalizeCharacterPack(btn.dataset.heroPack);
        packInputs().forEach((input) => { input.checked = input.value === chosen; });
        applyCharacterPack(chosen, { animateHero: true });
        updatePackHint();
        saveSetupDraft();
        if (chosen === 'personalizados') {
          switchSetupTab('ia');
          if (els.matchRulesDetails) els.matchRulesDetails.open = true;
          if (els.customPackPanel) {
            els.customPackPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
      });
    });
  }
}

function initSetupTabsAndSummaries() {
  if (els.setupTabs) {
    const tabButtons = Array.from(els.setupTabs.querySelectorAll('[data-setup-tab]'));
    tabButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => switchSetupTab(btn.dataset.setupTab));
      btn.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault();
        const nextIdx = (idx + (event.key === 'ArrowRight' ? 1 : -1) + tabButtons.length) % tabButtons.length;
        tabButtons[nextIdx].focus();
        switchSetupTab(tabButtons[nextIdx].dataset.setupTab);
      });
    });
  }
  if (els.bankEditRulesBtn) {
    els.bankEditRulesBtn.addEventListener('click', () => {
      switchSetupTab('ia');
      if (els.matchRulesDetails) {
        els.matchRulesDetails.open = true;
        els.matchRulesDetails.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }
  if (els.bankImportShortcutBtn) {
    els.bankImportShortcutBtn.addEventListener('click', () => {
      switchSetupTab('planilhas');
      if (els.setupTabs) els.setupTabs.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  switchSetupTab(navigator.onLine ? 'ia' : 'bancos');
  updateRulesSummaryPills();
}

function setupDraftPersistence() {
  [els.topicInput, els.contentInput, els.gradeSelect, els.countSelect,
   els.timeSelect, els.blueNameInput, els.redNameInput,
   els.modeDifferentInput, els.modeSameInput,
   els.explanationOffInput, els.explanationOnInput].filter(Boolean).forEach((field) => {
    field.addEventListener('input', () => {
      saveSetupDraft(); updateQuestionModeHint(); updateExplanationHint(); updateDifficultyHint(); updateRulesSummaryPills();
    });
    field.addEventListener('change', () => {
      saveSetupDraft(); updateQuestionModeHint(); updateExplanationHint(); updateDifficultyHint(); updateRulesSummaryPills();
    });
  });
  /* Chips de dificuldade: qualquer combinação, mínimo 1. Tentar
     desmarcar o último mantém a marcação e avisa no local. */
  difficultyInputs().forEach((entry) => {
    entry[1].addEventListener('change', () => {
      const marked = difficultyInputs().filter((other) => other[1].checked);
      if (!marked.length) {
        entry[1].checked = true;
        updateDifficultyHint(
          'Pelo menos um nível precisa ficar marcado — mantive “' +
          DIFFICULTY_LABELS[entry[0]] + '”. Marque outro nível antes de desmarcar este.');
        saveSetupDraft();
        updateRulesSummaryPills();
        return;
      }
      updateDifficultyHint();
      updateRulesSummaryPills();
      saveSetupDraft();
    });
  });
  packInputs().forEach((input) => {
    input.addEventListener('change', () => {
      applyCharacterPack(selectedCharacterPack(), { animateHero: true });
      updatePackHint();
      saveSetupDraft();
    });
  });
  setupCustomPackUpload();
  updateQuestionModeHint();
  updateExplanationHint();
  updateDifficultyHint();
  updatePackHint();
  updateRulesSummaryPills();
  window.addEventListener('pagehide', saveSetupDraft);
}

/* ---------------- alerta de erro da IA ----------------
   Caixa destacada logo abaixo do botão de gerar, com o motivo em
   linguagem simples e saídas (demonstração / banco offline / fechar).
   O status aria-live fica só para progresso, sem duplicar o erro. */

let aiConfigured = null; // null = ainda não sabemos; true/false = confirmado

function showAiAlert(info) {
  els.aiAlertTitle.textContent = info.title;
  els.demoOfferText.textContent = info.body;
  els.aiAlertSteps.innerHTML = '';
  (info.steps || []).forEach((step) => {
    const li = document.createElement('li');
    // Destaca nomes de variáveis/menus sem interpretar HTML do servidor.
    step.split(/(MODEL_API_KEY|META_API_KEY|OPENAI_API_KEY|GEMINI_API_KEY|dev\.meta\.ai|Settings → Environment Variables)/g).forEach((part) => {
      if (part === 'MODEL_API_KEY' || part === 'META_API_KEY' ||
          part === 'OPENAI_API_KEY' || part === 'GEMINI_API_KEY' ||
          part === 'dev.meta.ai' ||
          part === 'Settings → Environment Variables') {
        const code = document.createElement('code');
        code.textContent = part;
        li.appendChild(code);
      } else if (part) {
        li.appendChild(document.createTextNode(part));
      }
    });
    els.aiAlertSteps.appendChild(li);
  });
  els.aiAlertSteps.hidden = !(info.steps && info.steps.length);
  els.demoOffer.hidden = false;
  setStatus('');
  els.demoOffer.scrollIntoView({ behavior: 'smooth', block: 'center' });
  els.demoOffer.focus({ preventScroll: true });
}

function hideAiAlert() {
  els.demoOffer.hidden = true;
}

function offerDemo(message) {
  showAiAlert({ title: 'Modo demonstração disponível.', body: message || '', steps: [] });
}

/*
 * Verificação leve ao abrir: o servidor diz só se há chave de IA
 * configurada (sem revelar chave/provedor). Se a verificação falhar
 * (offline, arquivo local, servidor antigo), não mostramos aviso —
 * nada de assustar sem certeza; o clique em gerar explica o erro real.
 */
async function checkAiConfig() {
  if (!navigator.onLine || window.location.protocol === 'file:') return;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch('api/generate', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal
    });
    if (!response.ok) return;
    const data = await response.json().catch(() => null);
    if (!data || typeof data.aiConfigured !== 'boolean') return;
    if (typeof data.accessCodeRequired === 'boolean' && els.accessCodeWrap) {
      els.accessCodeWrap.hidden = !data.accessCodeRequired;
    }
    aiConfigured = data.aiConfigured;
    els.aiConfigNotice.hidden = aiConfigured;
    updateConnection();
  } catch (e) {
    /* sem certeza, sem aviso falso */
  } finally {
    clearTimeout(timeoutId);
  }
}

async function generateGame(event) {
  event.preventDefault();
  saveSetupDraft(); // o que foi digitado nunca se perde, mesmo se der erro
  const cfg = readSetup();
  hideAiAlert();

  if (!navigator.onLine) {
    showAiAlert(aiErrorInfo('OFFLINE'));
    return;
  }

  if ((cfg.topic && cfg.topic.length < 2) || (cfg.content && cfg.content.length < 2)) {
    const shortTopic = Boolean(cfg.topic && cfg.topic.length < 2);
    setStatus(
      shortTopic
        ? 'O tema precisa ter pelo menos 2 caracteres — ou apague o tema e informe só o conteúdo principal.'
        : 'O conteúdo principal precisa ter pelo menos 2 caracteres — ou apague o conteúdo e informe só o tema.',
      'error'
    );
    const field = shortTopic ? els.topicInput : els.contentInput;
    field.scrollIntoView({ behavior: 'smooth', block: 'center' });
    field.focus({ preventScroll: true });
    return;
  }

  if (!cfg.topic && !cfg.content) {
    setStatus('Informe pelo menos o tema da atividade ou o conteúdo principal. Ex.: tema “Sistema Solar” e conteúdo “Present Perfect”.', 'error');
    els.topicInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    els.topicInput.focus({ preventScroll: true });
    return;
  }

  els.generateBtn.disabled = true;
  els.generateBtnText.textContent = 'Gerando perguntas…';
  setStatus('A IA está buscando o conteúdo e montando as perguntas. Pode levar alguns segundos…', 'loading');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 75000);

  const accessCode = els.accessCodeInput ? els.accessCodeInput.value.trim() : '';
  if (els.accessCodeInput && !els.accessCodeWrap.hidden) {
    try {
      if (accessCode) profileStorageSet(ACCESS_CODE_KEY, accessCode);
      else profileStorageRemove(ACCESS_CODE_KEY);
    } catch (e) { /* ignora */ }
  }

  try {
    const reqHeaders = { 'Content-Type': 'application/json' };
    if (accessCode) reqHeaders['x-teacher-access-code'] = accessCode;
    const response = await fetch('api/generate', {
      method: 'POST',
      headers: reqHeaders,
      body: JSON.stringify({
        topic: cfg.topic,
        content: cfg.content,
        grade: cfg.grade,
        difficulty: cfg.difficulty,
        difficulties: cfg.difficulties,
        count: cfg.count,
        timePerRound: cfg.timePerRound
      }),
      signal: controller.signal
    });

    let data = null;
    try { data = await response.json(); } catch (e) { data = null; }

    if (!response.ok) {
      const code = data && ((data.error && data.error.code) || data.code);
      const msg = data && data.error && data.error.message;
      if (code === 'NO_AI_KEY') {
        aiConfigured = false;
        els.aiConfigNotice.hidden = false;
      }
      if (code === 'ACCESS_CODE_REQUIRED' && els.accessCodeWrap) {
        els.accessCodeWrap.hidden = false;
        if (els.accessCodeInput) els.accessCodeInput.focus();
      }
      // Servidor antigo/sem JSON: trata como servidor inacessível,
      // não como culpa do tema.
      showAiAlert(aiErrorInfo(code || 'SERVER_UNREACHABLE', code ? msg : '', data && data.error));
      return;
    }

    if (!data || !Array.isArray(data.questions) || data.questions.length < 4) {
      showAiAlert(aiErrorInfo('FEW_QUESTIONS'));
      return;
    }
    aiConfigured = true;
    els.aiConfigNotice.hidden = true;

    const game = {
      id: 'g' + Date.now().toString(36),
      createdAt: new Date().toISOString(),
      topic: typeof data.topic === 'string' ? data.topic : cfg.topic,
      content: typeof data.content === 'string' ? data.content : cfg.content,
      grade: cfg.grade,
      difficulty: cfg.difficulty,
      difficulties: normalizeDifficultyList(
        Array.isArray(data.difficulties) && data.difficulties.length
          ? data.difficulties : cfg.difficulties),
      questions: data.questions,
      sources: Array.isArray(data.sources) ? data.sources : []
    };
    // Fallback não mascara configuração quebrada: se outro provedor
    // salvou a geração, a partida avisa qual recusou e por quê.
    const fallbackFrom = Array.isArray(data.fallbackFrom) ? data.fallbackFrom : [];
    const modelFallbackFrom = Array.isArray(data.modelFallbackFrom)
      ? data.modelFallbackFrom : [];
    const usedInfo = AI_PROVIDER_INFO[data.provider];
    const providerNotice = fallbackFrom.length
      ? 'Gerado com ' + (usedInfo ? usedInfo.label : 'outro provedor') + ' porque ' +
        fallbackFrom.map((a) => {
          const info = AI_PROVIDER_INFO[a.provider];
          return (info ? info.label : a.provider) + ' recusou (' + a.code +
            (a.providerStatus ? ', HTTP ' + a.providerStatus : '') + ')';
        }).join('; ') + ' — vale conferir essa chave/cota na Vercel.'
      : '';
    const modelNotice = modelFallbackFrom.length
      ? 'Gerado com o modelo ' + (data.model || 'alternativo') + ' porque ' +
        modelFallbackFrom.map((a) =>
          'o modelo ' + (a.model || 'padrão') + ' não foi encontrado para esta chave (' +
          a.code + (a.providerStatus ? ', HTTP ' + a.providerStatus : '') + ')'
        ).join('; ') + '.'
      : '';
    const fallbackNotice = [providerNotice, modelNotice].filter(Boolean).join(' ');
    /* Mediação do professor: gerar NÃO inicia a partida. As questões
       abrem na revisão (persistida neste aparelho) e só as aprovadas
       jogam, são salvas no banco offline e vão para a planilha. */
    setStatus('');
    openReview({
      id: game.id,
      createdAt: game.createdAt,
      topic: game.topic,
      content: game.content,
      grade: game.grade,
      difficulty: game.difficulty,
      difficulties: game.difficulties,
      sources: game.sources,
      notice: fallbackNotice,
      items: game.questions.map((question, index) =>
        normalizeReviewItem(question, index))
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      showAiAlert(aiErrorInfo('CLIENT_TIMEOUT'));
    } else if (!navigator.onLine) {
      showAiAlert(aiErrorInfo('OFFLINE'));
    } else {
      // Ex.: index.html aberto direto do arquivo, sem a função serverless.
      showAiAlert(aiErrorInfo('SERVER_UNREACHABLE'));
    }
  } finally {
    clearTimeout(timeoutId);
    updateConnection();
  }
}

/* ---------------- mediação do professor (revisão da IA) ----------------
   Gerar não inicia a partida: abre esta revisão. Só questões aprovadas
   jogam, são salvas no banco offline e vão para a planilha vigente.
   A revisão em andamento persiste em localStorage (REVIEW_KEY), então
   recarregar a página restaura as questões sem gastar cota de novo. */

let reviewDraft = null;
let reviewSavedSignature = '';

function persistReviewDraft() {
  if (!reviewDraft) return;
  try {
    profileStorageSet(REVIEW_KEY, JSON.stringify(reviewDraft));
  } catch (e) { /* armazenamento cheio/bloqueado: a revisão segue na tela */ }
}

function clearReviewDraft() {
  reviewDraft = null;
  reviewSavedSignature = '';
  profileStorageRemove(REVIEW_KEY);
}

function loadReviewDraft() {
  try {
    const raw = profileStorageGet(REVIEW_KEY);
    return raw ? sanitizeReviewDraft(JSON.parse(raw)) : null;
  } catch (e) { return null; }
}

function setReviewStatus(text, kind) {
  els.reviewStatus.textContent = text || '';
  els.reviewStatus.className = 'status' + (kind ? ' ' + kind : '');
}

function setReviewFooterStatus(text, kind) {
  if (!els.reviewFooterStatus) return;
  els.reviewFooterStatus.textContent = text || '';
  els.reviewFooterStatus.className = 'status review-footer-status' + (kind ? ' ' + kind : '');
}

function setReviewSheetStatus(text, kind) {
  els.reviewSheetStatus.textContent = text || '';
  els.reviewSheetStatus.className = 'status' + (kind ? ' ' + kind : '');
}

function openReview(draft, options) {
  const opts = options || {};
  reviewDraft = sanitizeReviewDraft(draft);
  if (!reviewDraft) return false;
  reviewSavedSignature = '';
  persistReviewDraft();
  renderMediationReview();
  showScreen('review');
  if (opts.restored) {
    setReviewStatus('Revisão restaurada neste aparelho — as questões geradas não se perderam. Continue mediando de onde parou.');
  }
  els.reviewTitle.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return true;
}

function reviewApprovedSignature() {
  if (!reviewDraft) return '';
  return JSON.stringify(collectApprovedQuestions(reviewDraft.items).questions);
}

function refreshReviewChrome() {
  if (!reviewDraft) return;
  const counts = reviewCounts(reviewDraft.items);
  const collected = collectApprovedQuestions(reviewDraft.items);
  const approvedValid = collected.invalidIndices.length ? 0 : collected.questions.length;
  els.reviewSummary.textContent =
    counts.approved + ' de ' + counts.active + ' questões aprovadas' +
    (counts.removed ? ' · ' + counts.removed + ' excluída(s)' : '') +
    ' · mínimo de ' + REVIEW_MIN_QUESTIONS + ' aprovadas para jogar/salvar.' +
    (counts.pending
      ? ' As ' + counts.pending + ' não aprovada(s) ficam fora da partida.'
      : ' Todas as questões restantes estão aprovadas.') +
    (approvedValid
      ? ' Mistura aprovada: ' +
        difficultyCountsText(difficultyCountsOf(collected.questions, null)) + '.'
      : '');
  // Iniciar/Salvar nunca ficam desabilitados em silêncio: clicáveis sempre,
  // o clique explica no rodapé o que falta (o resumo do topo fica longe).
  els.reviewStartBtn.disabled = false;
  const missing = REVIEW_MIN_QUESTIONS - approvedValid;
  if (els.reviewFooterHint) {
    els.reviewFooterHint.textContent = missing > 0
      ? approvedValid + ' de ' + REVIEW_MIN_QUESTIONS +
        ' questões aprovadas — aprove mais ' + missing +
        ' para poder iniciar ou salvar.'
      : approvedValid + ' questões aprovadas — prontas para iniciar ou salvar.';
    els.reviewFooterHint.className = 'review-footer-hint' + (missing > 0 ? ' warn' : ' ok');
    if (approvedValid > 0) {
      els.reviewFooterHint.textContent += ' ' +
        questionRoundsSummary(approvedValid, readSetup().questionMode);
    }
  }
  els.reviewApproveAllBtn.disabled = counts.pending === 0;
  const sheetReady = approvedValid >= 1;
  els.reviewCopyTsvBtn.disabled = !sheetReady;
  els.reviewDownloadXlsxBtn.disabled = !sheetReady;
  els.reviewMergeBtn.disabled = !sheetReady || !els.reviewMergeSelect.value;
  const savedCurrent = reviewSavedSignature &&
    reviewSavedSignature === reviewApprovedSignature();
  if (savedCurrent) {
    els.reviewSaveBtn.disabled = true;
    els.reviewSaveBtn.textContent = 'Salvo \u2713 (' + approvedValid + ' questões)';
  } else {
    els.reviewSaveBtn.disabled = false;
    els.reviewSaveBtn.textContent = reviewSavedSignature
      ? 'Salvar alterações das aprovadas'
      : 'Salvar aprovadas sem jogar';
    if (reviewSavedSignature && els.reviewFooterHint && approvedValid >= REVIEW_MIN_QUESTIONS) {
      els.reviewFooterHint.textContent += ' Há alterações desde o último salvamento.';
    }
    if (reviewSavedSignature && els.reviewFooterStatus &&
        els.reviewFooterStatus.className.includes('success')) {
      setReviewFooterStatus('A seleção aprovada mudou desde o último salvamento — ' +
        'clique em “Salvar alterações das aprovadas” para atualizar o banco offline.', 'error');
    }
  }
  els.reviewDiscardBtn.textContent = savedCurrent
    ? 'Fechar revisão (aprovadas já salvas)'
    : 'Descartar e voltar';
}

function renderReviewSheetPanel() {
  const connection = getDefaultConnection(loadConnections());
  const openUrl = connection ? sheetOpenUrl(connection.source) : '';
  const bankName = reviewSheetBankName(reviewDraft, connection);
  els.reviewSheetNote.textContent = connection
    ? 'Planilha padrão conectada: ' + connectionDisplayName(connection) +
      '. As linhas copiadas/baixadas usam a coluna Banco = “' + bankName +
      '”, para entrarem nesse banco ao colar na planilha. A escrita é por colagem ' +
      '(o jogo só lê a planilha pelo link, sem login) — depois de colar, a ' +
      'sincronização automática traz as questões de volta para o jogo.'
    : 'Nenhuma planilha conectada ainda neste aparelho. Você pode copiar as linhas ' +
      'ou baixar o .xlsx das aprovadas e colar/importar na sua planilha (coluna Banco = “' +
      bankName + '”), ou conectar a planilha na tela inicial para o jogo sincronizar ' +
      'automaticamente. O jogo lê a planilha pelo link compartilhado (somente leitura, ' +
      'sem login), por isso não escreve direto nela.';
  els.reviewOpenSheetBtn.hidden = !openUrl;
  els.reviewOpenSheetBtn.onclick = openUrl
    ? () => window.open(openUrl, '_blank', 'noopener,noreferrer')
    : null;

  const previousSelection = els.reviewMergeSelect.value;
  els.reviewMergeSelect.innerHTML = '';
  const mergeable = loadImportedBanks()
    .filter((bank) => !(bank.origin === 'sheets' && bank.connectionId));
  if (!mergeable.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Nenhum banco local editável (envie uma planilha do aparelho primeiro)';
    els.reviewMergeSelect.appendChild(option);
  } else {
    mergeable.forEach((bank) => {
      const option = document.createElement('option');
      option.value = bank.id;
      option.textContent = bank.name + ' — ' + bank.questions.length +
        ' perguntas · ' + originLabel(bank);
      els.reviewMergeSelect.appendChild(option);
    });
    els.reviewMergeSelect.value =
      mergeable.some((bank) => bank.id === previousSelection)
        ? previousSelection
        : mergeable[0].id;
  }
}

function markReviewItemEdited(item, card) {
  if (item.approved) {
    item.approved = false;
    if (card) {
      card.classList.remove('is-approved');
      const badge = card.querySelector('.review-approved-badge');
      if (badge) badge.hidden = true;
      const approveBtn = card.querySelector('.review-approve-btn');
      if (approveBtn) approveBtn.textContent = 'Aprovar questão';
    }
    setReviewStatus('Questão editada depois de aprovada: aprove de novo para ela voltar a valer.');
  }
  persistReviewDraft();
  refreshReviewChrome();
}

function renderReviewMeta() {
  if (!reviewDraft) return;
  const activeItems = reviewDraft.items.filter((item) => !item.removed);
  const mixCounts = difficultyCountsOf(activeItems, null);
  els.reviewMeta.textContent = [reviewDraft.grade,
    'Dificuldade: ' + difficultyMixLabel(reviewDraft.difficulties),
    reviewDraft.items.length + ' questões geradas',
    difficultyCountsText(mixCounts)
      ? 'Mistura: ' + difficultyCountsText(mixCounts) : ''
  ].filter(Boolean).join(' · ');
}

function renderMediationReview() {
  if (!reviewDraft) return;
  const title = lessonTitle(reviewDraft.topic, reviewDraft.content) || 'Lição gerada com IA';
  els.reviewTitle.textContent = 'Mediar as questões: ' + title;
  renderReviewMeta();
  els.reviewNotice.hidden = !reviewDraft.notice;
  els.reviewNotice.textContent = reviewDraft.notice || '';
  setReviewStatus('');
  setReviewSheetStatus('');

  els.reviewMediationList.innerHTML = '';
  reviewDraft.items.forEach((item, index) => {
    els.reviewMediationList.appendChild(reviewItemCard(item, index));
  });
  renderReviewSheetPanel();
  refreshReviewChrome();
}

function reviewItemCard(item, index) {
  const li = document.createElement('li');
  li.className = 'review-item' + (item.approved ? ' is-approved' : '') +
    (item.removed ? ' is-removed' : '');
  li.dataset.reviewIndex = String(index);

  const head = document.createElement('div');
  head.className = 'review-item-head';
  const heading = document.createElement('strong');
  heading.textContent = 'Questão ' + (index + 1);
  head.appendChild(heading);
  const typeTag = document.createElement('span');
  typeTag.className = 'review-tag';
  typeTag.textContent = item.type === 'boolean' ? 'Verdadeiro ou falso' : 'Múltipla escolha';
  head.appendChild(typeTag);
  if (item.category && PEDAGOGICAL_CATEGORY_LABELS[item.category]) {
    const categoryTag = document.createElement('span');
    categoryTag.className = 'review-tag review-tag-category';
    categoryTag.textContent = 'Tipo de prática: ' + PEDAGOGICAL_CATEGORY_LABELS[item.category];
    head.appendChild(categoryTag);
  }
  const levelTag = document.createElement('span');
  const itemLevel = validDifficulty(item.difficulty) || 'media';
  levelTag.className = 'review-tag review-tag-level-' + itemLevel;
  levelTag.textContent = 'Nível: ' + DIFFICULTY_LABELS[itemLevel];
  head.appendChild(levelTag);
  const badge = document.createElement('span');
  badge.className = 'review-approved-badge';
  badge.textContent = '✓ Aprovada';
  badge.hidden = !item.approved;
  head.appendChild(badge);
  li.appendChild(head);

  if (item.removed) {
    const removedText = document.createElement('p');
    removedText.className = 'settings-note';
    removedText.textContent = 'Questão excluída da mediação — ela não joga, não é salva e não vai para a planilha.';
    li.appendChild(removedText);
    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.className = 'ghost-btn';
    restoreBtn.textContent = 'Restaurar questão';
    restoreBtn.addEventListener('click', () => {
      item.removed = false;
      persistReviewDraft();
      renderMediationReview();
      setReviewStatus('Questão ' + (index + 1) + ' restaurada. Aprove para ela valer.');
    });
    li.appendChild(restoreBtn);
    return li;
  }

  const questionLabel = document.createElement('label');
  questionLabel.className = 'field';
  const questionSpan = document.createElement('span');
  questionSpan.textContent = 'Enunciado';
  const questionInput = document.createElement('textarea');
  questionInput.className = 'review-textarea';
  questionInput.rows = 3;
  questionInput.value = item.question;
  questionInput.setAttribute('aria-label', 'Enunciado da questão ' + (index + 1));
  questionInput.addEventListener('input', () => {
    item.question = questionInput.value;
    errorLine.hidden = true;
    markReviewItemEdited(item, li);
  });
  questionLabel.append(questionSpan, questionInput);
  li.appendChild(questionLabel);

  const optionsWrap = document.createElement('div');
  optionsWrap.className = 'review-options';
  const optionsTitle = document.createElement('p');
  optionsTitle.className = 'review-options-title';
  optionsTitle.textContent = item.type === 'boolean'
    ? 'Marque a resposta correta:'
    : 'Alternativas — marque a correta e edite os textos:';
  optionsWrap.appendChild(optionsTitle);

  item.options.forEach((optionText, optionIndex) => {
    const row = document.createElement('div');
    row.className = 'review-option-row' +
      (item.correctIndex === optionIndex ? ' is-correct' : '');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'review-correct-' + index;
    radio.checked = item.correctIndex === optionIndex;
    radio.setAttribute('aria-label',
      'Marcar alternativa ' + 'ABCD'[optionIndex] + ' como correta');
    radio.addEventListener('change', () => {
      item.correctIndex = optionIndex;
      optionsWrap.querySelectorAll('.review-option-row').forEach((other, otherIndex) => {
        other.classList.toggle('is-correct', otherIndex === optionIndex);
      });
      errorLine.hidden = true;
      markReviewItemEdited(item, li);
    });
    const letter = document.createElement('span');
    letter.className = 'review-option-letter';
    letter.textContent = item.type === 'boolean'
      ? (optionIndex === 0 ? 'V' : 'F')
      : 'ABCD'[optionIndex];
    row.append(radio, letter);
    if (item.type === 'boolean') {
      const fixed = document.createElement('span');
      fixed.className = 'review-option-fixed';
      fixed.textContent = optionText;
      row.appendChild(fixed);
    } else {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'review-option-input';
      input.value = optionText;
      input.setAttribute('aria-label',
        'Texto da alternativa ' + 'ABCD'[optionIndex] + ' da questão ' + (index + 1));
      input.addEventListener('input', () => {
        item.options[optionIndex] = input.value;
        errorLine.hidden = true;
        markReviewItemEdited(item, li);
      });
      row.appendChild(input);
      if (item.options.length > 2) {
        const removeAltBtn = document.createElement('button');
        removeAltBtn.type = 'button';
        removeAltBtn.className = 'ghost-btn review-remove-alt-btn';
        removeAltBtn.textContent = 'Remover';
        removeAltBtn.setAttribute('aria-label',
          'Remover alternativa ' + 'ABCD'[optionIndex] + ' da questão ' + (index + 1));
        removeAltBtn.addEventListener('click', () => {
          item.options.splice(optionIndex, 1);
          if (item.correctIndex === optionIndex) item.correctIndex = -1;
          else if (item.correctIndex > optionIndex) item.correctIndex--;
          item.approved = false;
          persistReviewDraft();
          renderMediationReview();
        });
        row.appendChild(removeAltBtn);
      }
    }
    optionsWrap.appendChild(row);
  });

  if (item.type === 'multiple' && item.options.length < 4) {
    const addAltBtn = document.createElement('button');
    addAltBtn.type = 'button';
    addAltBtn.className = 'ghost-btn';
    addAltBtn.textContent = 'Adicionar alternativa';
    addAltBtn.addEventListener('click', () => {
      item.options.push('');
      item.approved = false;
      persistReviewDraft();
      renderMediationReview();
    });
    optionsWrap.appendChild(addAltBtn);
  }
  li.appendChild(optionsWrap);

  const explanationLabel = document.createElement('label');
  explanationLabel.className = 'field';
  const explanationSpan = document.createElement('span');
  explanationSpan.textContent = 'Explicação (revisão final; entre rodadas só se a opção estiver ligada)';
  const explanationInput = document.createElement('textarea');
  explanationInput.className = 'review-textarea';
  explanationInput.rows = 2;
  explanationInput.value = item.explanation || '';
  explanationInput.setAttribute('aria-label', 'Explicação da questão ' + (index + 1));
  explanationInput.addEventListener('input', () => {
    item.explanation = explanationInput.value;
    errorLine.hidden = true;
    markReviewItemEdited(item, li);
  });
  explanationLabel.append(explanationSpan, explanationInput);
  li.appendChild(explanationLabel);

  /* Nível da questão editável na mediação: trocar o nível é
     editar — questão aprovada volta a precisar de aprovação. */
  const levelRow = document.createElement('div');
  levelRow.className = 'review-level-row';
  const levelLabel = document.createElement('label');
  levelLabel.textContent = 'Nível desta questão:';
  const levelSelect = document.createElement('select');
  levelSelect.className = 'review-level-select';
  levelSelect.setAttribute('aria-label', 'Nível da questão ' + (index + 1));
  DIFFICULTY_LEVELS.forEach((level) => {
    const option = document.createElement('option');
    option.value = level;
    option.textContent = DIFFICULTY_LABELS[level];
    levelSelect.appendChild(option);
  });
  levelSelect.value = itemLevel;
  levelSelect.addEventListener('change', () => {
    item.difficulty = levelSelect.value;
    levelTag.className = 'review-tag review-tag-level-' + item.difficulty;
    levelTag.textContent = 'Nível: ' + DIFFICULTY_LABELS[item.difficulty];
    markReviewItemEdited(item, li);
    renderReviewMeta();
  });
  levelLabel.appendChild(levelSelect);
  levelRow.appendChild(levelLabel);
  li.appendChild(levelRow);

  const errorLine = document.createElement('p');
  errorLine.className = 'status error review-item-error';
  errorLine.setAttribute('role', 'alert');
  errorLine.hidden = true;
  li.appendChild(errorLine);

  const actions = document.createElement('div');
  actions.className = 'review-item-actions';
  const approveBtn = document.createElement('button');
  approveBtn.type = 'button';
  approveBtn.className = 'secondary-btn review-approve-btn';
  approveBtn.textContent = item.approved ? 'Desaprovar' : 'Aprovar questão';
  approveBtn.addEventListener('click', () => {
    if (item.approved) {
      item.approved = false;
      persistReviewDraft();
      renderMediationReview();
      setReviewStatus('Questão ' + (index + 1) + ' desaprovada — ela fica fora até aprovar de novo.');
      return;
    }
    const errors = validateReviewItem(item);
    if (errors.length) {
      errorLine.textContent = errors.join(' ');
      errorLine.hidden = false;
      li.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    item.approved = true;
    persistReviewDraft();
    renderMediationReview();
    const counts = reviewCounts(reviewDraft.items);
    setReviewStatus('Questão ' + (index + 1) + ' aprovada (' + counts.approved +
      ' de ' + counts.active + ').');
  });
  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'ghost-btn danger';
  deleteBtn.textContent = 'Excluir questão';
  deleteBtn.addEventListener('click', () => {
    item.removed = true;
    item.approved = false;
    persistReviewDraft();
    renderMediationReview();
    const counts = reviewCounts(reviewDraft.items);
    setReviewStatus(
      'Questão ' + (index + 1) + ' excluída. Restam ' + counts.active + ' questões (' +
      counts.approved + ' aprovadas).' +
      (counts.active < REVIEW_MIN_QUESTIONS
        ? ' Atenção: com menos de ' + REVIEW_MIN_QUESTIONS +
          ' questões não dá para jogar — restaure alguma excluída ou gere de novo.'
        : ''),
      counts.active < REVIEW_MIN_QUESTIONS ? 'error' : '');
  });
  actions.append(approveBtn, deleteBtn);
  li.appendChild(actions);
  return li;
}

function approvedQuestionsOrWarn(minimum) {
  if (!reviewDraft) return null;
  const collected = collectApprovedQuestions(reviewDraft.items);
  if (collected.invalidIndices.length) {
    const msg = 'Há questão aprovada com problema (questão ' +
      collected.invalidIndices.map((i) => i + 1).join(', ') +
      '). Corrija e aprove de novo antes de continuar.';
    setReviewStatus(msg, 'error');
    setReviewFooterStatus(msg, 'error');
    if (els.reviewFooterStatus) {
      els.reviewFooterStatus.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return null;
  }
  if (collected.questions.length < minimum) {
    const msg = minimum === REVIEW_MIN_QUESTIONS
      ? 'Ainda não dá para iniciar/salvar: aprove pelo menos ' + REVIEW_MIN_QUESTIONS +
        ' questões — por enquanto há ' + collected.questions.length + ' aprovada(s), ' +
        'faltam ' + (REVIEW_MIN_QUESTIONS - collected.questions.length) + '.'
      : 'Aprove pelo menos 1 questão para levar para a planilha/banco.';
    setReviewStatus(msg, 'error');
    setReviewFooterStatus(msg, 'error');
    if (els.reviewFooterStatus) {
      els.reviewFooterStatus.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return null;
  }
  return collected.questions;
}

/* Níveis realmente presentes nas aprovadas (o professor pode ter
   excluído/trocado níveis na mediação). */
function approvedDifficultyLevels(questions) {
  const present = new Set((questions || [])
    .map((q) => validDifficulty(q.difficulty)).filter(Boolean));
  const levels = DIFFICULTY_LEVELS.filter((level) => present.has(level));
  return levels.length ? levels : normalizeDifficultyList(reviewDraft.difficulties);
}

function saveApprovedAsAiBank(questions) {
  const difficulties = approvedDifficultyLevels(questions);
  return saveGame({
    id: reviewDraft.id,
    createdAt: reviewDraft.createdAt,
    topic: reviewDraft.topic,
    content: reviewDraft.content,
    grade: reviewDraft.grade,
    difficulty: difficulties[0],
    difficulties,
    questions,
    sources: reviewDraft.sources
  });
}

function startApprovedGame() {
  const questions = approvedQuestionsOrWarn(REVIEW_MIN_QUESTIONS);
  if (!questions) return;
  const draft = reviewDraft;
  const savedOffline = saveApprovedAsAiBank(questions);
  clearReviewDraft();
  setStatus('');
  startGame({
    id: draft.id,
    createdAt: draft.createdAt,
    topic: draft.topic,
    content: draft.content,
    grade: draft.grade,
    difficulty: approvedDifficultyLevels(questions)[0],
    difficulties: approvedDifficultyLevels(questions),
    questions,
    sources: draft.sources,
    demo: false,
    sourceLabel: savedOffline
      ? 'Gerado com IA, mediado pelo professor e salvo no banco offline'
      : 'Gerado com IA e mediado pelo professor',
    bankNotice: [draft.notice,
      savedOffline ? '' : 'Esta partida não pôde ser salva neste aparelho para jogar offline depois.'
    ].filter(Boolean).join(' ')
  });
  renderBanks();
}

function saveApprovedWithoutPlaying() {
  const questions = approvedQuestionsOrWarn(REVIEW_MIN_QUESTIONS);
  if (!questions) return;
  if (!saveApprovedAsAiBank(questions)) {
    const msg = 'Não consegui salvar neste aparelho (armazenamento cheio ou bloqueado). ' +
      'A revisão continua aqui — copie as linhas para a planilha ou baixe o .xlsx antes de fechar.';
    setReviewStatus(msg, 'error');
    setReviewFooterStatus(msg, 'error');
    return;
  }
  reviewSavedSignature = JSON.stringify(questions);
  renderBanks();
  refreshReviewChrome();
  const bankLabel = [reviewDraft.topic, reviewDraft.content].filter(Boolean).join(' — ');
  const msg = 'Salvo \u2713 ' + questions.length + ' questões aprovadas guardadas no banco ' +
    'offline deste aparelho' + (bankLabel ? ' (“' + bankLabel + '”, origem “Gerado com IA”)' : '') +
    ', na ordem revisada, para rejogar sem chamar a IA. Próximos passos: iniciar o jogo, ' +
    'copiar as linhas para a planilha ou fechar a revisão.';
  setReviewStatus(msg, 'success');
  setReviewFooterStatus(msg, 'success');
}

function discardReview() {
  if (!reviewDraft) { showScreen('setup'); return; }
  const savedCurrent = reviewSavedSignature &&
    reviewSavedSignature === reviewApprovedSignature();
  if (!savedCurrent &&
      !window.confirm('Descartar as questões geradas e voltar? A revisão em andamento ' +
        'será apagada deste aparelho e gerar de novo consome cota da IA.')) {
    return;
  }
  clearReviewDraft();
  showScreen('setup');
  setStatus(savedCurrent
    ? 'Revisão fechada. As questões aprovadas estão no banco offline, prontas para jogar.'
    : 'Revisão descartada. O tema e as escolhas continuam preenchidos para gerar de novo quando quiser.');
}

async function copyApprovedTsv() {
  const questions = approvedQuestionsOrWarn(1);
  if (!questions) return;
  const connection = getDefaultConnection(loadConnections());
  const bankName = reviewSheetBankName(reviewDraft, connection);
  const tsv = sheetRowsToTsv(approvedSheetRows(reviewDraft, questions, bankName));
  let copied = false;
  try {
    await navigator.clipboard.writeText(tsv);
    copied = true;
  } catch (e) {
    const helper = document.createElement('textarea');
    helper.value = tsv;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    try { copied = document.execCommand('copy'); } catch (err) { copied = false; }
    helper.remove();
  }
  if (copied) {
    setReviewSheetStatus(
      questions.length + ' linha(s) copiada(s) (Banco = “' + bankName + '”). ' +
      'Abra a planilha, clique na primeira célula vazia da coluna A da aba Perguntas ' +
      'e cole com Ctrl+V. Na próxima sincronização, as questões entram no jogo.');
  } else {
    setReviewSheetStatus(
      'Não consegui copiar automaticamente neste navegador. Use “Baixar aprovadas (.xlsx)” ' +
      'e importe/cole a partir do arquivo.', 'error');
  }
}

function downloadApprovedXlsx() {
  const questions = approvedQuestionsOrWarn(1);
  if (!questions) return;
  try {
    const connection = getDefaultConnection(loadConnections());
    const bankName = reviewSheetBankName(reviewDraft, connection);
    const rows = approvedSheetRows(reviewDraft, questions, bankName);
    const bytes = buildBankWorkbookBytesLocal(rows, {
      helpRows: [
        ['Questões aprovadas na mediação', ''],
        ['O que é este arquivo', 'São as ' + questions.length + ' questões aprovadas pelo professor na revisão da lição “' +
          (lessonTitle(reviewDraft.topic, reviewDraft.content) || 'gerada com IA') +
          '”, já nas colunas do modelo (aba Perguntas).'],
        ['Levar para a planilha vigente', 'Abra este arquivo e a sua planilha do Google Sheets: copie as linhas da aba Perguntas (sem o cabeçalho) e cole na primeira linha vazia da aba Perguntas da planilha. Ou, no jogo, use “Copiar linhas para a planilha”, que faz o mesmo sem arquivo.'],
        ['Coluna Banco', 'As linhas usam Banco = “' + bankName + '”. Se quiser outro banco na planilha, troque o nome nessa coluna antes de colar.'],
        ['Atenção', 'Quem tiver este arquivo consegue ver as perguntas e as respostas. Não coloque dados pessoais de alunos na planilha.']
      ]
    });
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const fileName = 'perguntas-aprovadas-' +
      slugify(lessonTitle(reviewDraft.topic, reviewDraft.content) || 'ia') + '.xlsx';
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setReviewSheetStatus(
      'Arquivo ' + fileName + ' baixado com as ' + questions.length +
      ' questões aprovadas, já nas colunas do modelo. Cole as linhas na aba Perguntas ' +
      'da sua planilha (primeira linha vazia) ou importe o arquivo.');
  } catch (e) {
    setReviewSheetStatus(
      'Não consegui gerar o .xlsx neste navegador. Use “Copiar linhas para a planilha”.',
      'error');
  }
}

function mergeApprovedIntoLocalBank() {
  const questions = approvedQuestionsOrWarn(1);
  if (!questions) return;
  const bankId = els.reviewMergeSelect.value;
  if (!bankId) {
    setReviewSheetStatus(
      'Não há banco local editável para receber as aprovadas. Envie uma planilha do ' +
      'aparelho na tela inicial ou use copiar linhas/baixar .xlsx para a planilha.',
      'error');
    return;
  }
  if (sheetSync.anySyncing()) {
    setReviewSheetStatus('Aguarde a sincronização terminar para mesclar bancos.', 'error');
    return;
  }
  const banks = loadImportedBanks();
  const target = banks.find((bank) => bank.id === bankId);
  if (!target) {
    setReviewSheetStatus('Esse banco não existe mais neste aparelho. Recarregue a revisão.', 'error');
    renderReviewSheetPanel();
    refreshReviewChrome();
    return;
  }
  const merged = mergeQuestionsIntoBank(target, questions, MAX_QUESTIONS_PER_BANK);
  if (!merged.added) {
    setReviewSheetStatus(
      'Nada novo entrou no banco “' + target.name + '”: ' +
      (merged.duplicates
        ? merged.duplicates + ' questão(ões) já estavam nele (mesmo enunciado).'
        : 'o banco já está no limite de ' + MAX_QUESTIONS_PER_BANK + ' perguntas.'),
      'error');
    return;
  }
  const result = saveImportedBanks(
    banks.map((bank) => (bank.id === bankId ? merged.bank : bank)));
  if (!result.ok) {
    setReviewSheetStatus(result.error, 'error');
    return;
  }
  renderBanks();
  renderReviewSheetPanel();
  refreshReviewChrome();
  setReviewSheetStatus(
    merged.added + ' questão(ões) aprovada(s) adicionada(s) ao banco local “' +
    target.name + '”' +
    (merged.duplicates ? ' · ' + merged.duplicates + ' duplicada(s) ignorada(s)' : '') +
    (merged.limitSkipped
      ? ' · ' + merged.limitSkipped + ' fora do limite de ' + MAX_QUESTIONS_PER_BANK
      : '') +
    '. Isso muda só a cópia deste aparelho; para a planilha do Google, cole as linhas nela.');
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

function currentRound() {
  return state.rounds[state.index] ||
    { blue: state.questions[state.index], red: state.questions[state.index], shared: true };
}

function questionForSide(side) {
  const round = currentRound();
  return side === 'blue' ? round.blue : round.red;
}


/* Com os nomes padrão, a cor é do lado: o painel azul é sempre
   "Time Azul" (idem vermelho), mesmo depois da revanche — trocar
   "Time Vermelho" para o painel azul só confunde. Nomes
   personalizados trocam de lado normalmente, e a etiqueta
   "lado azul/vermelho" deixa claro onde cada time está. */
function isDefaultTeamPair(blueName, redName) {
  const norm = (name) => String(name || '').trim().toLowerCase();
  const pair = [norm(blueName), norm(redName)].sort();
  return pair[0] === 'time azul' && pair[1] === 'time vermelho';
}

/* Defesa em profundidade: chamada ao montar o placar e na revanche,
   para nome padrão trocado nunca aparecer, venha de onde vier
   (rascunho antigo, partida iniciada em versão anterior etc.). */
function normalizeTeamNames() {
  if (isDefaultTeamPair(state.teamNames.blue, state.teamNames.red)) {
    state.teamNames = { blue: 'Time Azul', red: 'Time Vermelho' };
  }
}

function startGame(game) {
  const cfg = readSetup();
  state.topic = game.topic || '';
  state.content = game.content || '';
  state.grade = game.grade || cfg.grade;
  state.difficulties = normalizeDifficultyList(
    Array.isArray(game.difficulties) && game.difficulties.length
      ? game.difficulties
      : (game.difficulty || cfg.difficulties));
  state.difficulty = state.difficulties[0];
  state.demo = Boolean(game.demo);
  state.sourceLabel = game.sourceLabel || '';
  state.bankNotice = game.bankNotice || '';
  state.questions = game.questions;
  state.questionMode = normalizeQuestionMode(game.questionMode || cfg.questionMode);
  state.explanationBetweenRounds = typeof game.explanationBetweenRounds === 'boolean'
    ? game.explanationBetweenRounds : cfg.explanationBetweenRounds;
  state.characterPack = normalizeCharacterPack(game.characterPack || cfg.characterPack);
  applyCharacterPack(state.characterPack);
  state.rounds = buildQuestionRounds(state.questions, state.questionMode);
  state.sources = game.sources || [];
  state.teamNames = isDefaultTeamPair(cfg.blueName, cfg.redName)
    ? { blue: 'Time Azul', red: 'Time Vermelho' }
    : { blue: cfg.blueName, red: cfg.redName };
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
  state.ropeHistory = [0];
  state.roundOver = false;
  state.matchOver = false;
  state.paused = false;
  state.endedEarly = false;
  state.roundStartedAt = 0;
  state.pausedAt = 0;
  state.pausedAccumMs = 0;
  state.lastTickSecond = null;
  state.results = state.rounds.map(() => null);
  stopSpeech();
  clearAutoAdvance();
  els.pauseOverlay.hidden = true;
  els.gameScreen.classList.remove('is-paused');
  els.pauseBtn.textContent = 'Pausar';
  updateScoreboard();
  updateRope();
  updateMatchPointBadge();
  setArenaMoment('idle');
}

function updateScoreboard() {
  normalizeTeamNames();
  els.gameTopic.textContent = lessonTitle(state.topic, state.content) || 'Partida';
  els.gameMeta.textContent = [
    state.topic ? 'Tema: ' + state.topic : '',
    state.content ? 'Conteúdo principal: ' + state.content : '',
    state.grade,
    'Dificuldade: ' + difficultyMixLabel(state.difficulties),
    state.questionMode === 'mesma'
      ? 'Mesma pergunta para os dois times'
      : 'Perguntas diferentes por time',
    state.characterPack !== 'classico'
      ? 'Personagens: ' + characterPackInfo(state.characterPack).label : '',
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

/* ---- arena visual (v27 + bonecos vivos v29): só apresentação ----
   A posição real da corda (state.rope) é a fonte única: dela saem
   o deslocamento de corda/lenço/equipes (--rope-x), o empate, a
   liderança e a proximidade da vitória. Os estados (espera, tração,
   perda de terreno, tropeço, fim) só trocam expressões/animações.
   Na v29 cada boneco ganha variação sorteada (atraso/amplitude da
   puxada, respiração, piscada, poeira), gestos ociosos raros na
   espera, escorregão ocasional de quem perde terreno, expressão
   variante (dentes cerrados ou bochecha inflada), alívio breve de
   quem puxou e a comemoração de fim de partida dentro da arena.
   Aleatoriedade real com limites seguros; nenhuma regra muda. */
function arenaStateFor(rope, limit) {
  const clamped = Math.max(-limit, Math.min(limit, rope));
  return {
    rope: clamped,
    offsetPercent: clamped * 1.25,
    tie: clamped === 0,
    nearWin: Math.abs(clamped) >= limit - 2,
    leader: clamped < 0 ? 'blue' : clamped > 0 ? 'red' : null
  };
}

/* Variação de um boneco: função pura de rand() em [0,1), sempre
   dentro dos limites seguros (testável rodando muitas vezes). */
function arenaVariation(rand) {
  const r = typeof rand === 'function' ? rand : Math.random;
  return {
    pullDelayMs: Math.round(r() * 140),          // 0–140ms: nunca puxam juntos
    amplitude: 0.82 + r() * 0.42,                // 0.82–1.24
    breathDurS: 2.5 + r() * 1.1,                 // 2.5–3.6s dessincronizado
    blinkDelayS: r() * 4.5,                      // 0–4.5s
    blinkDurS: 3.8 + r() * 2.6,                  // 3.8–6.4s entre piscadas
    dustDelayMs: Math.round(r() * 160),          // 0–160ms
    dustScale: 0.75 + r() * 0.7                  // 0.75–1.45
  };
}

const ARENA_IDLE_GESTURES = ['gesture-look', 'gesture-cap', 'gesture-shake', 'gesture-breath', 'gesture-cheer'];
/* Sorteio do gesto ocioso: índice do boneco, gesto e espera até o
   próximo (4–9s: raro o bastante para não distrair da pergunta). */
function arenaIdlePick(rand, playerCount) {
  const r = typeof rand === 'function' ? rand : Math.random;
  const count = Math.max(1, playerCount || 6);
  return {
    playerIndex: Math.min(count - 1, Math.floor(r() * count)),
    gesture: ARENA_IDLE_GESTURES[Math.min(ARENA_IDLE_GESTURES.length - 1, Math.floor(r() * ARENA_IDLE_GESTURES.length))],
    nextDelayMs: Math.round(4000 + r() * 5000),
    crowdWave: r() < 0.3
  };
}

function arenaPlayers() {
  return els.arena ? Array.from(els.arena.querySelectorAll('.player')) : [];
}

function applyArenaVariation() {
  arenaPlayers().forEach((player) => {
    const v = arenaVariation();
    player.style.setProperty('--pd', v.pullDelayMs + 'ms');
    player.style.setProperty('--amp', v.amplitude.toFixed(3));
    player.style.setProperty('--breath-dur', v.breathDurS.toFixed(2) + 's');
    player.style.setProperty('--blink-d', v.blinkDelayS.toFixed(2) + 's');
    player.style.setProperty('--blink-dur', v.blinkDurS.toFixed(2) + 's');
    player.style.setProperty('--dust-d', v.dustDelayMs + 'ms');
    player.style.setProperty('--dust-s', v.dustScale.toFixed(3));
  });
}

let arenaIdleTimer = null;
let arenaGestureTimer = null;
function clearArenaIdle() {
  if (arenaIdleTimer) clearTimeout(arenaIdleTimer);
  arenaIdleTimer = null;
  if (arenaGestureTimer) clearTimeout(arenaGestureTimer);
  arenaGestureTimer = null;
  arenaPlayers().forEach((p) => p.classList.remove(...ARENA_IDLE_GESTURES));
  const crowd = els.arena && els.arena.querySelector('.crowd');
  if (crowd) crowd.classList.remove('crowd-wave');
}
/* Gestos ociosos: só na espera, sem pausa, partida em andamento e
   tela do jogo visível — nunca durante tração/fim nem distraindo. */
function scheduleArenaIdle() {
  if (!els.arena || arenaIdleTimer) return;
  const pick = arenaIdlePick(Math.random, arenaPlayers().length || 6);
  arenaIdleTimer = setTimeout(() => {
    arenaIdleTimer = null;
    const canGesture = els.arena.dataset.state === 'idle' && !state.paused &&
      !state.matchOver && !els.gameScreen.hidden &&
      (typeof document === 'undefined' || !document.hidden);
    if (canGesture) {
      const players = arenaPlayers();
      const player = players[pick.playerIndex];
      if (player) {
        player.classList.add(pick.gesture);
        arenaGestureTimer = setTimeout(() => {
          arenaGestureTimer = null;
          player.classList.remove(pick.gesture);
        }, 1900);
      }
      if (pick.crowdWave) {
        const crowd = els.arena.querySelector('.crowd');
        if (crowd) {
          crowd.classList.add('crowd-wave');
          setTimeout(() => crowd.classList.remove('crowd-wave'), 1700);
        }
      }
    }
    if (els.arena.dataset.state === 'idle') scheduleArenaIdle();
  }, pick.nextDelayMs);
}

let arenaMomentTimer = null;
let arenaReliefTimer = null;
function setArenaMoment(moment, side) {
  if (!els.arena) return;
  if (arenaMomentTimer) clearTimeout(arenaMomentTimer);
  arenaMomentTimer = null;
  if (arenaReliefTimer) clearTimeout(arenaReliefTimer);
  arenaReliefTimer = null;
  delete els.arena.dataset.relief;
  /* Nova rodada/partida: variação nova para cada boneco (na espera
     inicial, só aplica se ainda não houver variação, para a
     respiração não reiniciar a cada retorno à espera). */
  if (moment === 'pull' || moment === 'final') applyArenaVariation();
  else if (moment === 'idle') {
    const first = arenaPlayers()[0];
    if (first && !first.style.getPropertyValue('--pd')) applyArenaVariation();
  }
  if (moment === 'pull') {
    /* expressão variante sorteada + escorregão ocasional de um
       boneco do time que perdeu terreno */
    els.arena.dataset.faceVariant = Math.random() < 0.45 ? 'puff' : 'teeth';
    arenaPlayers().forEach((p) => p.classList.remove('slipping'));
    if (side && Math.random() < 0.38) {
      const losers = Array.from(els.arena.querySelectorAll(
        side === 'blue' ? '.tug-team-red .player' : '.tug-team-blue .player'));
      if (losers.length) {
        losers[Math.floor(Math.random() * losers.length)].classList.add('slipping');
      }
    }
  } else if (moment === 'idle') {
    els.arena.dataset.faceVariant = Math.random() < 0.4 ? 'puff' : 'teeth';
  }
  els.arena.dataset.state = moment;
  if (side) els.arena.dataset.side = side;
  else delete els.arena.dataset.side;
  if (moment === 'idle') {
    scheduleArenaIdle();
  } else {
    clearArenaIdle();
  }
  if (moment !== 'idle' && moment !== 'final') {
    arenaMomentTimer = setTimeout(() => {
      arenaMomentTimer = null;
      if (state.paused) { setArenaMoment(moment, side); return; }
      els.arena.dataset.state = 'idle';
      delete els.arena.dataset.side;
      arenaPlayers().forEach((p) => p.classList.remove('slipping'));
      /* alívio breve de quem acabou de puxar, metade das vezes */
      if (moment === 'pull' && side && Math.random() < 0.5) {
        els.arena.dataset.relief = side;
        arenaReliefTimer = setTimeout(() => {
          arenaReliefTimer = null;
          delete els.arena.dataset.relief;
        }, 750);
      }
      scheduleArenaIdle();
    }, 980);
  }
}

function updateRope() {
  const view = arenaStateFor(state.rope, ROPE_LIMIT);
  els.rope.style.setProperty('--rope-x', view.offsetPercent + '%');
  els.rope.style.setProperty('--pull', String(view.rope));
  if (els.arena) {
    els.arena.style.setProperty('--rope-x', view.offsetPercent + '%');
    els.arena.dataset.tie = String(view.tie);
    els.arena.dataset.nearWin = String(view.nearWin);
    if (view.leader) els.arena.dataset.leader = view.leader;
    else delete els.arena.dataset.leader;
  }
}

/* ---------------- ajuste automático de texto (auto-fit) ----------------
   Perguntas e alternativas longas (comuns nas lições da arquitetura
   pedagógica) precisam caber inteiras no card: sem rolagem interna
   e sem vazar. Ao renderizar a rodada — e ao redimensionar, abrir a
   explicação ou carregar as fontes — medimos cada card e reduzimos
   a fonte só o necessário, a partir do tamanho ideal do CSS.
   A pergunta usa o mesmo tamanho nos dois painéis e as alternativas
   usam o menor tamanho comum da rodada: equilíbrio visual entre os
   lados, ninguém lê com letra maior que o colega. */
const FIT_FLOOR_PX = { question: 12, option: 11.5, boolean: 15 };
const FIT_ABSOLUTE_MIN_PX = 8.5;

function fitOverflows(el) {
  return el.scrollHeight > el.clientHeight + 1 ||
    el.scrollWidth > el.clientWidth + 1;
}

/* Maior fonte (px) entre o piso e o ideal que cabe no card.
   Busca binária com poucas medições; se nem o piso couber (texto
   extremo), desce até o mínimo absoluto antes de qualquer corte —
   o card nunca corta silenciosamente nem mostra barra de rolagem. */
function measureFitSize(el, idealPx, floorPx) {
  el.style.fontSize = idealPx + 'px';
  if (!fitOverflows(el)) return idealPx;
  let lo = floorPx;
  let hi = idealPx;
  let best = floorPx;
  el.style.fontSize = floorPx + 'px';
  if (fitOverflows(el)) {
    lo = FIT_ABSOLUTE_MIN_PX;
    hi = floorPx;
    best = FIT_ABSOLUTE_MIN_PX;
  }
  for (let i = 0; i < 8 && hi - lo > 0.4; i++) {
    const mid = (lo + hi) / 2;
    el.style.fontSize = mid + 'px';
    if (fitOverflows(el)) {
      hi = mid;
    } else {
      best = mid;
      lo = mid;
    }
  }
  return best;
}

function fitCommonSize(elements, floorPx) {
  if (!elements.length) return;
  /* Limpa o ajuste anterior e lê o tamanho ideal do CSS de uma vez
     (leituras agrupadas, sem intercalar escrita/leitura à toa). */
  elements.forEach((el) => { el.style.fontSize = ''; });
  const ideals = elements.map((el) => parseFloat(getComputedStyle(el).fontSize) || floorPx);
  let size = Math.min.apply(null, elements.map((el, i) =>
    measureFitSize(el, ideals[i], floorPx)));
  elements.forEach((el) => { el.style.fontSize = size + 'px'; });
  /* Rede de segurança: se algo ainda vazar (ex.: a caixa da pergunta
     encolheu e tirou altura das alternativas), reduz em passos
     curtos até caber — nunca deixa scroll nem vazamento. */
  let guard = 0;
  while (size > FIT_ABSOLUTE_MIN_PX && guard < 24 &&
         elements.some((el) => fitOverflows(el))) {
    size = Math.max(FIT_ABSOLUTE_MIN_PX, size - 0.5);
    elements.forEach((el) => { el.style.fontSize = size + 'px'; });
    guard += 1;
  }
}

function fitRoundCards() {
  if (els.gameScreen.hidden || !state.questions.length) return;
  const blue = panelEls('blue');
  const red = panelEls('red');
  /* Texto longo em tela pequena: arena/resultado saem de cena e os
     paddings encolhem (CSS .long-text) para os painéis ganharem
     altura; o piso de fonte também baixa um pouco nesses tamanhos. */
  const round = currentRound();
  const roundQuestions = round.shared ? [round.blue] : [round.blue, round.red];
  const longText = roundQuestions.some((q) => q.question.length > 130 ||
    q.options.some((option) => option.length > 55));
  els.gameScreen.classList.toggle('long-text', longText);
  const smallScreen = window.innerWidth <= 720 || window.innerHeight <= 540;
  const floors = smallScreen
    ? { question: 10, option: 9, boolean: 13 }
    : FIT_FLOOR_PX;
  /* Pergunta primeiro: a altura dela define quanto sobra para as
     alternativas (redistribuição de altura antes de encolher letra).
     Se nem assim couber, a pergunta ganha uma fração maior do
     painel (.question-tall) e medimos de novo. */
  els.gameScreen.classList.remove('question-tall');
  const questionEls = round.shared && els.sharedQuestion
    ? [els.sharedQuestion]
    : [blue.question, red.question];
  fitCommonSize(questionEls, floors.question);
  if (questionEls.some((el) => fitOverflows(el))) {
    els.gameScreen.classList.add('question-tall');
    fitCommonSize(questionEls, floors.question);
  }
  const buttons = Array.from(blue.options.querySelectorAll('.option-btn'))
    .concat(Array.from(red.options.querySelectorAll('.option-btn')));
  const isBoolean = blue.options.classList.contains('options-boolean') &&
    red.options.classList.contains('options-boolean');
  fitCommonSize(buttons, isBoolean ? floors.boolean : floors.option);
}

let fitResizeTimer = null;
window.addEventListener('resize', () => {
  if (fitResizeTimer) clearTimeout(fitResizeTimer);
  fitResizeTimer = setTimeout(fitRoundCards, 120);
});
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => fitRoundCards()).catch(() => {});
}

function updateMatchPointBadge() {
  if (!els.matchPointBadge) return;
  const mpSide = detectMatchPointSide(state.rope, ROPE_LIMIT);
  if (!mpSide) {
    els.matchPointBadge.hidden = true;
    els.matchPointBadge.textContent = '';
    els.matchPointBadge.className = 'match-point-badge';
    return;
  }
  els.matchPointBadge.hidden = false;
  els.matchPointBadge.className = 'match-point-badge match-point-' + mpSide;
  els.matchPointBadge.textContent = 'Ponto de vitória: ' + state.teamNames[mpSide] + ' a 1 puxada da meta!';
}

function renderRound() {
  stopSpeech();
  setArenaMoment('idle');
  const round = currentRound();
  state.roundOver = false;
  state.wrongBySide = { blue: new Set(), red: new Set() };
  state.lockUntil = { blue: 0, red: 0 };
  state.timeLeft = state.timePerRound;
  state.roundStartedAt = Date.now();
  state.pausedAt = 0;
  state.pausedAccumMs = 0;
  state.lastTickSecond = null;

  const golden = isGoldenRound();
  els.roundLabel.textContent = 'Rodada ' + (state.index + 1) + ' de ' + state.rounds.length;
  els.goldenBadge.hidden = !golden;
  updateMatchPointBadge();
  const mpSide = detectMatchPointSide(state.rope, ROPE_LIMIT);
  els.roundResult.textContent = golden
    ? 'Pergunta dourada! Quem acertar puxa a corda em dobro.'
    : (mpSide ? 'Atenção: ' + state.teamNames[mpSide] + ' está a 1 puxada da vitória!' : '');
  els.explanationBox.hidden = true;
  els.gameScreen.classList.remove('has-explanation');
  updateScoreboard();
  updateTimer();
  playSound(golden ? 'goldenStart' : 'roundStart');

  els.gameScreen.classList.toggle('mode-mesma', round.shared);
  els.gameScreen.classList.toggle('mode-diferentes', !round.shared);
  if (els.sharedQuestion) {
    els.sharedQuestion.hidden = !round.shared;
    els.sharedQuestion.textContent = '';
    if (round.shared) {
      const sharedText = document.createElement('span');
      sharedText.className = 'fit-text';
      sharedText.textContent = round.blue.question;
      els.sharedQuestion.appendChild(sharedText);
      els.sharedQuestion.classList.toggle('question-long', round.blue.question.length > 150);
    }
  }
  if (round.shared && state.questionMode === 'diferentes') {
    els.roundResult.textContent = 'Última pergunta: comando unificado para os dois times.';
  }
  const blueOrder = shuffledIndices(round.blue.options.length);
  const redOrder = shuffledIndices(round.red.options.length,
    round.shared ? blueOrder : null);
  renderPanel('blue', round.blue, blueOrder, round.shared);
  renderPanel('red', round.red, redOrder, round.shared);
  fitRoundCards();

  stopTimers();
  state.timerId = setInterval(tickTimer, 100);
  state.lockId = setInterval(tickLocks, 100);
}

function renderPanel(side, q, order, shared) {
  const { question, options, lock } = panelEls(side);
  question.textContent = '';
  question.hidden = Boolean(shared);
  if (!shared) {
    const questionText = document.createElement('span');
    questionText.className = 'fit-text';
    questionText.textContent = q.question;
    question.appendChild(questionText);
    question.classList.toggle('question-long', q.question.length > 150);
  }
  lock.hidden = true;
  options.innerHTML = '';
  options.className = 'options ' + (q.type === 'boolean' ? 'options-boolean' : 'options-multiple');
  order.forEach((optionIndex, slotIndex) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.dataset.slotIndex = String(slotIndex);
    if (q.type === 'boolean') {
      btn.dataset.mark = optionIndex === 0 ? 'V' : 'F';
    }
    const keyBadgeText = optionKeyLabel(side, slotIndex);
    if (keyBadgeText) {
      const kbd = document.createElement('kbd');
      kbd.className = 'option-key';
      kbd.setAttribute('aria-hidden', 'true');
      kbd.textContent = keyBadgeText;
      btn.appendChild(kbd);
    }
    const optionText = document.createElement('span');
    optionText.className = 'option-text';
    optionText.textContent = q.options[optionIndex];
    btn.appendChild(optionText);
    btn.dataset.optionIndex = String(optionIndex);
    btn.setAttribute('aria-label', state.teamNames[side] +
      (keyBadgeText ? ' (tecla ' + keyBadgeText + '): ' : ': ') + q.options[optionIndex]);
    btn.addEventListener('click', () => answer(side, optionIndex, btn));
    options.appendChild(btn);
  });
}

function updateTimer() {
  const pct = Math.max(0, Math.min(100, (state.timeLeft / state.timePerRound) * 100));
  els.timerBar.style.width = pct + '%';
  const lowTime = state.timeLeft <= 5 && !state.roundOver;
  els.timerBar.classList.toggle('low', lowTime);
  els.timerLabel.classList.toggle('low', lowTime);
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
  const sec = Math.ceil(state.timeLeft);
  if (sec >= 1 && sec <= 5 && sec !== state.lastTickSecond) {
    state.lastTickSecond = sec;
    playSound(sec === 1 ? 'tickFinal' : 'tick');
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

  const q = questionForSide(side);

  if (optionIndex === q.correctIndex) {
    const otherSide = side === 'blue' ? 'red' : 'blue';
    const preMatchPoint = detectMatchPointSide(state.rope, ROPE_LIMIT);
    const heroSave = preMatchPoint === otherSide;
    const reactionMs = Math.max(100, Date.now() - state.roundStartedAt - state.pausedAccumMs);
    const golden = isGoldenRound();
    state.streaks[side] += 1;
    const streakBonus = state.streaks[side] % 3 === 0;
    const pull = (golden ? 2 : 1) + (streakBonus ? 1 : 0);
    state.scores[side] += golden ? 20 : 10;
    state.rope += side === 'blue' ? -pull : pull;
    state.rope = Math.max(-ROPE_LIMIT, Math.min(ROPE_LIMIT, state.rope));
    const postMatchPoint = detectMatchPointSide(state.rope, ROPE_LIMIT);
    if (heroSave) playSound('heroSave');
    else if (golden) playSound('golden');
    else if (streakBonus) playSound('combo');
    else playSound('correct');
    if (postMatchPoint === side && preMatchPoint !== side) {
      setTimeout(() => playSound('matchPoint'), 260);
    }
    updateRope();
    updateMatchPointBadge();
    setArenaMoment('pull', side);
    updateScoreboard();

    const secText = (reactionMs / 1000).toFixed(1).replace('.', ',') + 's';
    let msg = state.teamNames[side] + ' acertou em ' + secText + ' e puxou a corda' + (golden ? ' em dobro' : '') + '!';
    if (heroSave) msg = 'Defesa heroica! ' + msg;
    if (streakBonus) msg += ' Sequência de ' + state.streaks[side] + ' acertos: puxada extra!';
    finishRound(side, 'correct', msg, { reactionMs, heroSave, pull });
  } else {
    state.wrongBySide[side].add(optionIndex);
    state.streaks[side] = 0;
    state.lockUntil[side] = Date.now() + LOCK_MS;
    btn.classList.add('wrong');
    btn.disabled = true;
    const { options } = panelEls(side);
    options.querySelectorAll('.option-btn').forEach((b) => { b.disabled = true; });
    playSound('wrong');
    setArenaMoment('stumble', side);
    updateScoreboard();
    els.roundResult.textContent = state.teamNames[side] + ' errou e ficou travado por 3 segundos. O outro time continua!';
    tickLocks();
  }
}

function revealCorrect() {
  ['blue', 'red'].forEach((side) => {
    const q = questionForSide(side);
    const { options, lock } = panelEls(side);
    lock.hidden = true;
    options.querySelectorAll('.option-btn').forEach((btn) => {
      btn.disabled = true;
      if (Number(btn.dataset.optionIndex) === q.correctIndex) btn.classList.add('correct');
    });
  });
}

function finishRound(winner, reason, message, extra) {
  if (state.roundOver) return;
  stopSpeech();
  if (!winner) setArenaMoment('idle');
  state.roundOver = true;
  const meta = extra || {};
  const hadWrongAttempt = state.wrongBySide.blue.size > 0 || state.wrongBySide.red.size > 0;
  state.results[state.index] = {
    winner,
    reason,
    reactionMs: Number.isFinite(meta.reactionMs) ? meta.reactionMs : null,
    heroSave: Boolean(meta.heroSave),
    hadWrongAttempt
  };
  state.ropeHistory.push(state.rope);
  if (!winner) { state.streaks.blue = 0; state.streaks.red = 0; }
  revealCorrect();
  updateScoreboard();
  updateTimer();
  state.matchOver = Math.abs(state.rope) >= ROPE_LIMIT || state.index >= state.rounds.length - 1;

  const round = currentRound();
  if (!state.explanationBetweenRounds) {
    /* Jogo dinâmico (padrão): sem faixa de explicação. Só o
       retorno rápido — quem acertou, ✓/✕ nas alternativas e a
       animação da arena — e a próxima rodada entra sozinha.
       As explicações continuam na mediação e na revisão final. */
    if (message) els.roundResult.textContent = message;
    else if (reason === 'timeout') {
      els.roundResult.textContent = round.shared
        ? 'O tempo acabou! A resposta certa era: ' + round.blue.options[round.blue.correctIndex]
        : 'O tempo acabou sem acerto.';
    } else if (reason === 'skip') {
      els.roundResult.textContent = round.shared
        ? 'Pergunta pulada. A resposta certa era: ' + round.blue.options[round.blue.correctIndex]
        : 'Rodada pulada.';
    }
    els.explanationBox.hidden = true;
    els.gameScreen.classList.remove('has-explanation');
    scheduleAutoAdvance();
    return;
  }
  if (round.shared) {
    const q = round.blue;
    const correctText = q.options[q.correctIndex];
    if (message) els.roundResult.textContent = message;
    else if (reason === 'timeout') els.roundResult.textContent = 'O tempo acabou! A resposta certa era: ' + correctText;
    else if (reason === 'skip') els.roundResult.textContent = 'Pergunta pulada. A resposta certa era: ' + correctText;
    els.explanationTitle.textContent = 'Resposta certa: ' + correctText;
    els.explanationText.textContent = q.explanation || 'Conversem rapidinho sobre por que essa é a resposta certa.';
    if (els.explanationPair) { els.explanationPair.hidden = true; els.explanationPair.innerHTML = ''; }
  } else {
    /* Perguntas diferentes: a turma toda aprende com as duas —
       quem acertou, a correta de cada lado e as duas explicações. */
    if (message) els.roundResult.textContent = message;
    else if (reason === 'timeout') els.roundResult.textContent = 'O tempo acabou sem acerto — vejam as duas respostas certas abaixo.';
    else if (reason === 'skip') els.roundResult.textContent = 'Rodada pulada — vejam as duas respostas certas abaixo.';
    els.explanationTitle.textContent = winner
      ? state.teamNames[winner] + ' acertou a sua pergunta e puxou a corda!'
      : 'As duas respostas certas';
    els.explanationText.textContent = '';
    if (els.explanationPair) {
      els.explanationPair.innerHTML = '';
      ['blue', 'red'].forEach((side) => {
        const q = questionForSide(side);
        const block = document.createElement('div');
        block.className = 'explanation-side explanation-side-' + side;
        const head = document.createElement('strong');
        head.textContent = state.teamNames[side] +
          (winner === side ? ' ✓ acertou' : '') + ': ' + q.options[q.correctIndex];
        const questionEl = document.createElement('span');
        questionEl.className = 'explanation-side-question';
        questionEl.textContent = q.question;
        const text = document.createElement('span');
        text.textContent = q.explanation || 'Conversem rapidinho sobre por que essa é a resposta certa.';
        block.append(head, questionEl, text);
        els.explanationPair.appendChild(block);
      });
      els.explanationPair.hidden = false;
    }
  }
  els.explanationBox.hidden = false;
  els.gameScreen.classList.add('has-explanation');
  /* A faixa de explicação encolhe os painéis: reajusta a fonte
     para pergunta/alternativas continuarem cabendo inteiras. */
  fitRoundCards();

  els.nextBtn.textContent = state.matchOver ? 'Ver o resultado' : 'Próxima rodada';
  els.nextBtn.focus({ preventScroll: true });
}

/* Avanço automático sem explicação entre rodadas: ~1,8s de
   retorno rápido (acerto, ✓/✕, arena) e a próxima rodada entra
   sozinha; no fim, direto para a tela final. Pausar congela a
   contagem; encerrar cancela. */
const AUTO_ADVANCE_MS = 1800;

function clearAutoAdvance() {
  if (state.advanceTimerId) clearTimeout(state.advanceTimerId);
  state.advanceTimerId = null;
  state.advanceDeadline = 0;
  state.advanceRemainingMs = 0;
}

function scheduleAutoAdvance(delayMs) {
  clearAutoAdvance();
  const delay = typeof delayMs === 'number' ? delayMs : AUTO_ADVANCE_MS;
  state.advanceRemainingMs = delay;
  if (state.paused) return; // a contagem começa ao continuar
  state.advanceDeadline = Date.now() + delay;
  state.advanceTimerId = setTimeout(advanceAfterRound, delay);
}

function advanceAfterRound() {
  state.advanceTimerId = null;
  state.advanceDeadline = 0;
  state.advanceRemainingMs = 0;
  if (els.gameScreen.hidden || !state.roundOver || state.paused) return;
  if (state.matchOver) { endGame(); return; }
  state.index += 1;
  renderRound();
}

function stopTimers() {
  if (state.timerId) clearInterval(state.timerId);
  if (state.lockId) clearInterval(state.lockId);
  state.timerId = null;
  state.lockId = null;
  clearAutoAdvance();
}

/* ---------------- controles do professor ---------------- */

function togglePause(force) {
  const wasPaused = state.paused;
  state.paused = typeof force === 'boolean' ? force : !state.paused;
  if (state.paused && !wasPaused) {
    state.pausedAt = Date.now();
    stopSpeech();
  } else if (!state.paused && wasPaused && state.pausedAt) {
    state.pausedAccumMs += Math.max(0, Date.now() - state.pausedAt);
    state.pausedAt = 0;
  }
  els.pauseOverlay.hidden = !state.paused;
  els.gameScreen.classList.toggle('is-paused', state.paused);
  els.pauseBtn.textContent = state.paused ? 'Continuar' : 'Pausar';
  if (state.paused && state.advanceTimerId) {
    /* congela o avanço automático guardando o tempo restante */
    state.advanceRemainingMs = Math.max(0, state.advanceDeadline - Date.now());
    clearTimeout(state.advanceTimerId);
    state.advanceTimerId = null;
    state.advanceDeadline = 0;
  } else if (!state.paused && state.roundOver &&
             !state.explanationBetweenRounds && state.advanceRemainingMs > 0 &&
             !state.advanceTimerId) {
    scheduleAutoAdvance(state.advanceRemainingMs);
  }
  if (state.paused) {
    els.resumeBtn.focus({ preventScroll: true });
  } else if (wasPaused && !els.gameScreen.hidden) {
    els.pauseBtn.focus({ preventScroll: true });
    fitRoundCards();
  }
}

function triggerSideSlot(side, slot) {
  if (els.gameScreen.hidden || state.roundOver || state.paused) return false;
  const { options } = panelEls(side);
  const btn = options && options.querySelector('.option-btn[data-slot-index="' + slot + '"]');
  if (!btn || btn.disabled) return false;
  btn.classList.add('key-pressed');
  setTimeout(() => btn.classList.remove('key-pressed'), 160);
  answer(side, Number(btn.dataset.optionIndex), btn);
  return true;
}

/* Tela cheia (Fullscreen API) + bloqueio de suspensão (Wake Lock) */
let activeWakeLock = null;

async function acquireWakeLock() {
  if (!('wakeLock' in navigator) || !navigator.wakeLock || activeWakeLock) return;
  if (document.visibilityState !== 'visible' || els.gameScreen.hidden) return;
  try {
    activeWakeLock = await navigator.wakeLock.request('screen');
    activeWakeLock.addEventListener('release', () => { activeWakeLock = null; });
  } catch (e) { activeWakeLock = null; }
}

function releaseWakeLock() {
  if (!activeWakeLock) return;
  try { activeWakeLock.release(); } catch (e) { /* ignora */ }
  activeWakeLock = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !els.gameScreen.hidden) {
    acquireWakeLock();
  }
});

function updateFullscreenBtn() {
  if (!els.fullscreenBtn) return;
  const isFull = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  els.fullscreenBtn.textContent = isFull ? 'Sair da tela cheia' : 'Tela cheia';
  els.fullscreenBtn.setAttribute('aria-pressed', String(isFull));
}

async function toggleFullscreen() {
  const docEl = document.documentElement;
  const isFull = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  try {
    if (isFull) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } else if (docEl.requestFullscreen) {
      await docEl.requestFullscreen();
    } else if (docEl.webkitRequestFullscreen) {
      docEl.webkitRequestFullscreen();
    }
  } catch (e) { /* navegador bloqueou tela cheia */ }
  updateFullscreenBtn();
  setTimeout(fitRoundCards, 140);
}

if (els.fullscreenBtn) {
  if (!document.fullscreenEnabled && !document.webkitFullscreenEnabled) {
    els.fullscreenBtn.hidden = true;
  }
  els.fullscreenBtn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => { updateFullscreenBtn(); fitRoundCards(); });
  document.addEventListener('webkitfullscreenchange', () => { updateFullscreenBtn(); fitRoundCards(); });
}

/* Suporte a 2 controles USB / buzzers (Gamepad API: 0 = Azul, 1 = Vermelho) */
let gamepadRafId = null;
const prevGamepadPressed = { 0: [false, false, false, false], 1: [false, false, false, false] };

function pollGamepads() {
  gamepadRafId = null;
  if (els.gameScreen.hidden || typeof navigator.getGamepads !== 'function') return;
  let pads = [];
  try { pads = Array.from(navigator.getGamepads() || []); } catch (e) { return; }
  let anyConnected = false;
  [0, 1].forEach((padIndex) => {
    const pad = pads[padIndex];
    if (!pad || !pad.connected) {
      prevGamepadPressed[padIndex] = [false, false, false, false];
      return;
    }
    anyConnected = true;
    const side = padIndex === 0 ? 'blue' : 'red';
    for (let slot = 0; slot < 4; slot++) {
      const btn = pad.buttons && pad.buttons[slot];
      const pressed = Boolean(btn && (btn.pressed || btn.value > 0.65));
      if (pressed && !prevGamepadPressed[padIndex][slot]) {
        triggerSideSlot(side, slot);
      }
      prevGamepadPressed[padIndex][slot] = pressed;
    }
  });
  if (anyConnected && !els.gameScreen.hidden) {
    gamepadRafId = requestAnimationFrame(pollGamepads);
  }
}

function ensureGamepadLoop() {
  if (gamepadRafId || els.gameScreen.hidden || typeof navigator.getGamepads !== 'function') return;
  gamepadRafId = requestAnimationFrame(pollGamepads);
}

window.addEventListener('gamepadconnected', (event) => {
  ensureGamepadLoop();
  if (!els.gameScreen.hidden && event && event.gamepad) {
    const sideName = event.gamepad.index === 0 ? state.teamNames.blue : state.teamNames.red;
    els.roundResult.textContent = 'Controle USB conectado para ' + sideName + '!';
  }
});

els.pauseBtn.addEventListener('click', () => togglePause());
els.resumeBtn.addEventListener('click', () => togglePause(false));
document.addEventListener('keydown', (event) => {
  if (els.gameScreen.hidden || !els.profileOverlay.hidden) return;
  const action = resolveClassroomKeyAction({
    key: event.key,
    code: event.code,
    ctrlKey: event.ctrlKey,
    altKey: event.altKey,
    metaKey: event.metaKey,
    repeat: event.repeat,
    targetTag: event.target && event.target.tagName,
    isContentEditable: Boolean(event.target && event.target.isContentEditable)
  });
  if (!action) return;
  if (action.type === 'pause') {
    event.preventDefault();
    togglePause();
  } else if (action.type === 'fullscreen') {
    event.preventDefault();
    toggleFullscreen();
  } else if (action.type === 'speak') {
    event.preventDefault();
    if (typeof speakCurrentRound === 'function') speakCurrentRound();
  } else if (action.type === 'mute') {
    event.preventDefault();
    els.muteBtn.click();
  } else if (action.type === 'advance') {
    if (state.roundOver && !els.explanationBox.hidden && !state.paused && !action.isButtonTarget) {
      event.preventDefault();
      els.nextBtn.click();
    }
  } else if (action.type === 'answer') {
    if (!state.roundOver && !state.paused) {
      event.preventDefault();
      triggerSideSlot(action.side, action.slot);
    }
  }
});
els.skipBtn.addEventListener('click', () => {
  if (!state.roundOver && !state.paused) finishRound(null, 'skip');
});
els.endBtn.addEventListener('click', () => {
  state.endedEarly = true;
  endGame();
});
els.nextBtn.addEventListener('click', () => {
  clearAutoAdvance();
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
  const lessonParts = [
    state.topic ? 'Tema: ' + state.topic : '',
    state.content ? 'Conteúdo principal: ' + state.content : '',
    'Dificuldade: ' + difficultyMixLabel(state.difficulties)
  ].filter(Boolean);
  if (lessonParts.length) detail += ' ' + lessonParts.join(' · ') + '.';
  els.finalDetail.textContent = detail;

  setArenaMoment('final', winner || undefined);
  renderMatchEndStats();
  renderReview();
  showScreen('end');
  if (winner) {
    playSound('win');
    launchConfetti(winner);
  }
}

function renderMatchEndStats() {
  if (!els.matchHighlights || !els.ropeChartWrap || !els.ropeChartBox) return;
  const stats = summarizeMatchStats(state.results, state.ropeHistory, state.teamNames, ROPE_LIMIT);
  els.matchHighlights.innerHTML = '';
  const badges = [];

  if (stats.fastest) {
    const sec = (stats.fastest.reactionMs / 1000).toFixed(1).replace('.', ',') + 's';
    badges.push({
      label: 'Resposta relâmpago',
      value: stats.fastest.teamName + ' · ' + sec,
      sub: 'Rodada ' + stats.fastest.roundNumber,
      tone: stats.fastest.side
    });
  }
  if (stats.bestStreak && stats.bestStreak.count >= 2) {
    badges.push({
      label: 'Maior sequência',
      value: (stats.bestStreak.tied ? 'Empate · ' : stats.bestStreak.teamName + ' · ') +
        stats.bestStreak.count + ' seguidas',
      sub: stats.bestStreak.count >= 3 ? 'Com puxada bônus!' : 'Ritmo forte',
      tone: stats.bestStreak.tied ? 'gold' : stats.bestStreak.side
    });
  }
  if (stats.played > 0) {
    const pct = Math.round((stats.answered / stats.played) * 100);
    const dramaParts = [];
    if (stats.leadChanges > 0) dramaParts.push(stats.leadChanges + (stats.leadChanges === 1 ? ' virada' : ' viradas'));
    if (stats.heroSaves > 0) dramaParts.push(stats.heroSaves + (stats.heroSaves === 1 ? ' defesa heroica' : ' defesas heroicas'));
    badges.push({
      label: 'Aproveitamento da turma',
      value: stats.answered + ' de ' + stats.played + ' rodadas (' + pct + '%)',
      sub: dramaParts.length ? dramaParts.join(' · ') : (stats.needsReviewRounds.length
        ? stats.needsReviewRounds.length + ' para reforçar na revisão abaixo'
        : 'Aproveitamento impecável!'),
      tone: 'gold'
    });
  }

  badges.forEach((b) => {
    const card = document.createElement('div');
    card.className = 'highlight-badge highlight-' + b.tone;
    const lbl = document.createElement('span');
    lbl.className = 'highlight-label';
    lbl.textContent = b.label;
    const val = document.createElement('strong');
    val.className = 'highlight-value';
    val.textContent = b.value;
    const sub = document.createElement('small');
    sub.className = 'highlight-sub';
    sub.textContent = b.sub;
    card.append(lbl, val, sub);
    els.matchHighlights.appendChild(card);
  });
  els.matchHighlights.hidden = badges.length === 0;

  els.ropeChartBox.innerHTML = '';
  if (stats.chart.points.length >= 2) {
    const ns = 'http://www.w3.org/2000/svg';
    const { width, height, midY, padX, padY, points } = stats.chart;
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('class', 'rope-chart-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Gráfico de evolução da corda ao longo das rodadas');

    const blueZone = document.createElementNS(ns, 'rect');
    blueZone.setAttribute('x', String(padX));
    blueZone.setAttribute('y', String(padY));
    blueZone.setAttribute('width', String(width - padX * 2));
    blueZone.setAttribute('height', String((height - padY * 2) / 2));
    blueZone.setAttribute('fill', 'rgba(47, 123, 255, 0.14)');
    blueZone.setAttribute('rx', '6');

    const redZone = document.createElementNS(ns, 'rect');
    redZone.setAttribute('x', String(padX));
    redZone.setAttribute('y', String(midY));
    redZone.setAttribute('width', String(width - padX * 2));
    redZone.setAttribute('height', String((height - padY * 2) / 2));
    redZone.setAttribute('fill', 'rgba(240, 68, 56, 0.14)');
    redZone.setAttribute('rx', '6');

    const centerLine = document.createElementNS(ns, 'line');
    centerLine.setAttribute('x1', String(padX));
    centerLine.setAttribute('x2', String(width - padX));
    centerLine.setAttribute('y1', String(midY));
    centerLine.setAttribute('y2', String(midY));
    centerLine.setAttribute('stroke', 'rgba(255,255,255,0.45)');
    centerLine.setAttribute('stroke-dasharray', '5 5');
    centerLine.setAttribute('stroke-width', '1.5');

    const poly = document.createElementNS(ns, 'polyline');
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', '#f5b301');
    poly.setAttribute('stroke-width', '3.2');
    poly.setAttribute('stroke-linecap', 'round');
    poly.setAttribute('stroke-linejoin', 'round');
    poly.setAttribute('points', points.map((p) => p.x + ',' + p.y).join(' '));

    svg.append(blueZone, redZone, centerLine, poly);
    points.forEach((p) => {
      const dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('cx', String(p.x));
      dot.setAttribute('cy', String(p.y));
      dot.setAttribute('r', p.index === points.length - 1 ? '5' : '3.6');
      dot.setAttribute('fill', p.rope < 0 ? '#5ea1ff' : (p.rope > 0 ? '#ff7b72' : '#ffe08a'));
      dot.setAttribute('stroke', '#0d183f');
      dot.setAttribute('stroke-width', '1.5');
      svg.appendChild(dot);
    });
    els.ropeChartBox.appendChild(svg);
    els.ropeChartWrap.hidden = false;
  } else {
    els.ropeChartWrap.hidden = true;
  }
}

function renderReview() {
  const title = lessonTitle(state.topic, state.content);
  els.reviewLead.textContent = (title
    ? 'Revisão de “' + title + '”: '
    : '') +
    'aqui estão as explicações de cada pergunta — passem por elas juntos se quiserem, é aqui que o conteúdo fixa.';
  els.reviewList.innerHTML = '';
  const appendReviewItem = (q, status) => {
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
    const statusEl = document.createElement('span');
    statusEl.className = 'review-e';
    statusEl.textContent = status;
    li.append(question, answerEl, explanation, statusEl);
    const level = validDifficulty(q.difficulty);
    if (level) {
      const levelEl = document.createElement('span');
      levelEl.className = 'review-e review-category';
      levelEl.textContent = 'Nível: ' + DIFFICULTY_LABELS[level] + '.';
      li.appendChild(levelEl);
    }
    // Categoria pedagógica só na revisão do professor e só quando a
    // pergunta gerada por IA a tiver; nunca durante a partida.
    const categoryLabel = PEDAGOGICAL_CATEGORY_LABELS[q.category];
    if (categoryLabel) {
      const categoryEl = document.createElement('span');
      categoryEl.className = 'review-e review-category';
      categoryEl.textContent = 'Tipo de prática: ' + categoryLabel + '.';
      li.appendChild(categoryEl);
    }
    els.reviewList.appendChild(li);
  };
  state.rounds.forEach((round, i) => {
    const result = state.results[i];
    const roundStatus = (side) => {
      if (!result) return 'Não jogada nesta partida.';
      if (result.winner) {
        return side && result.winner !== side
          ? 'Pergunta do ' + state.teamNames[side] + ' — o ponto foi do ' +
            state.teamNames[result.winner] + ', que acertou a dele primeiro.'
          : 'Ponto do ' + state.teamNames[result.winner] + '.';
      }
      if (result.reason === 'timeout') return 'O tempo acabou sem acerto.';
      if (result.reason === 'skip') return 'Rodada pulada pelo professor.';
      return '';
    };
    if (round.shared) {
      appendReviewItem(round.blue, roundStatus(null));
    } else {
      appendReviewItem(round.blue,
        'Pergunta do ' + state.teamNames.blue + '. ' + roundStatus('blue'));
      appendReviewItem(round.red,
        'Pergunta do ' + state.teamNames.red + '. ' + roundStatus('red'));
    }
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
  // Troca de lados: os times mudam de lado e a cor fica no lado.
  // Com nomes personalizados, eles acompanham o time; com os nomes
  // padrão, "Time Azul" continua no painel azul (idem vermelho).
  if (!isDefaultTeamPair(state.teamNames.blue, state.teamNames.red)) {
    const tmp = state.teamNames.blue;
    state.teamNames.blue = state.teamNames.red;
    state.teamNames.red = tmp;
  }
  normalizeTeamNames();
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

if (els.printSummaryBtn) {
  els.printSummaryBtn.addEventListener('click', () => window.print());
}

/* ---------------- conexão, PWA e início ---------------- */

function updateConnection() {
  const online = navigator.onLine;
  els.connectionBadge.textContent = online ? 'Online' : 'Offline';
  els.connectionBadge.className = 'connection-badge ' + (online ? 'online' : 'offline');
  els.offlineNotice.hidden = online;
  els.generateBtn.disabled = !online;
  els.generateBtnText.textContent = !online
    ? 'Gerar com IA (precisa de internet)'
    : aiConfigured === false
      ? 'Gerar partida com IA (ainda não configurada)'
      : 'Gerar partida com IA';
  els.importSheetBtn.disabled = !online;
  els.importSheetBtn.textContent = online
    ? 'Baixar e salvar para jogar offline'
    : 'Baixar do Sheets (precisa de internet)';
  renderBanks();
  renderConnections();
}

window.addEventListener('online', () => {
  updateConnection();
  checkAiConfig();
  if (!profileLocked()) sheetSync.syncAllAuto('online');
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
  if (due && !profileLocked()) sheetSync.syncAllAuto('visibility');
});

setInterval(() => {
  if (navigator.onLine && !profileLocked()) sheetSync.syncAllAuto('periodic');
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
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {
      /* sem service worker o jogo online continua funcionando;
         o modo offline completo depende dele */
    });
  });
}

/*
 * "Criar uma planilha nova": abre o modelo hospedado em /api/modelo
 * no visualizador do Google. Ao escolher "Abrir com Planilhas
 * Google" lá, a cópia fica salva no Drive da conta logada, com nome
 * padrão e estrutura pronta. Em localhost/file o Google não alcança
 * o arquivo, então avisamos e oferecemos o download do modelo.
 */
function setupCreateSheetLink() {
  if (!els.createSheetLink) return;
  const viewerUrl = googleViewerTemplateUrl(window.location);
  if (viewerUrl) {
    els.createSheetLink.href = viewerUrl;
    els.createSheetLink.addEventListener('click', () => {
      if (els.createSheetStatus) {
        els.createSheetStatus.textContent =
          'Abrindo o modelo no visualizador do Google… Lá, clique em “Abrir com Planilhas Google” ' +
          'para a cópia ficar salva no seu Drive. Depois compartilhe como “Qualquer pessoa com o link” ' +
          '(Leitor) e cole o link aqui embaixo para conectar.';
        els.createSheetStatus.className = 'status';
      }
    });
    return;
  }
  els.createSheetLink.href = '#';
  els.createSheetLink.setAttribute('aria-disabled', 'true');
  els.createSheetLink.title =
    'Neste endereço (local) o Google não alcança o modelo hospedado. Use “Baixar modelo de planilha”.';
  els.createSheetLink.addEventListener('click', (event) => {
    event.preventDefault();
    if (els.createSheetStatus) {
      els.createSheetStatus.textContent =
        'Aqui (endereço local) o Google não consegue buscar o modelo hospedado no site. ' +
        'Use o botão “Baixar modelo de planilha” ao lado e envie o arquivo ao Google Drive — ' +
        'ou abra o jogo pelo link público da Vercel para criar a planilha direto no seu Drive.';
      els.createSheetStatus.className = 'status error';
    }
    if (els.downloadTemplateBtn) els.downloadTemplateBtn.focus();
  });
}

/*
 * Baixa a planilha formatada já preenchida com as perguntas de um
 * banco salvo, para o professor editar fora do jogo e reenviar.
 * Arquivo enviado volta com o nome original (sem "(1)"), então o
 * reenvio atualiza os mesmos bancos em vez de duplicar.
 */
function downloadBankForEditing(bank) {
  try {
    const rows = bankToSheetRows(bank);
    if (!rows.length) {
      setBankStatus('Este banco não tem perguntas para baixar.', 'error');
      return;
    }
    const bytes = buildBankWorkbookBytesLocal(rows, {
      helpRows: [
        ['Como editar este banco', ''],
        ['O que é este arquivo', 'É a planilha do banco “' + bank.name + '”, gerada pelo jogo já preenchida com as perguntas salvas neste aparelho, na mesma estrutura do modelo formatado.'],
        ['Editar', 'Altere, apague ou acrescente perguntas na aba Perguntas (uma pergunta por linha). Não apague a primeira linha, com os nomes das colunas. As colunas Dificuldade, Tipo e Resposta correta têm listinha para escolher.'],
        ['Atualizar no jogo', bank.origin === 'arquivo'
          ? 'Salve mantendo o mesmo nome de arquivo e envie de volta no cartão “Enviar planilha do aparelho” do jogo: os bancos deste arquivo são atualizados, sem duplicar.'
          : 'Envie o arquivo editado no cartão “Enviar planilha do aparelho” do jogo: ele entra como banco de “Arquivo enviado”.'],
        ['Atenção', 'Quem tiver este arquivo consegue ver as perguntas e as respostas. Não coloque dados pessoais de alunos na planilha.']
      ]
    });
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const fileName = bankExportFileName(bank);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setBankStatus(
      'Planilha do banco “' + bank.name + '” baixada (' + fileName + '), já preenchida. ' +
      (bank.origin === 'arquivo'
        ? 'Edite, salve com o mesmo nome e envie de volta no cartão “Enviar planilha do aparelho” para atualizar este banco.'
        : (bank.origin === 'ia'
          ? 'Edite e envie o arquivo no cartão “Enviar planilha do aparelho”: ele entra como banco de “Arquivo enviado” (o banco gerado com IA continua na lista até você apagá-lo).'
          : 'É uma cópia: para mudar o banco sincronizado, edite a planilha no Google Sheets. Reenviar este arquivo cria um banco de “Arquivo enviado”, sem alterar a planilha conectada.'))
    );
  } catch (e) {
    setBankStatus('Não consegui gerar a planilha deste banco neste navegador. Tente de novo ou baixe o modelo formatado nas configurações da planilha.', 'error');
  }
}

/* Baixa o modelo formatado (.xlsx gerado aqui mesmo, sem internet). */
function downloadTemplateWorkbook() {
  try {
    const bytes = buildTemplateWorkbookBytesLocal();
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
if (els.heroQuickDemoBtn) els.heroQuickDemoBtn.addEventListener('click', startDemo);
els.aiAlertBankBtn.addEventListener('click', () => {
  hideAiAlert();
  openBanksTabAndScroll();
});
els.aiAlertCloseBtn.addEventListener('click', () => {
  hideAiAlert();
  els.generateBtn.focus();
});
els.muteBtn.addEventListener('click', () => {
  muted = !muted;
  try { profileStorageSet(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignora */ }
  updateMuteBtn();
});

els.reviewApproveAllBtn.addEventListener('click', () => {
  if (!reviewDraft) return;
  const result = approveAllReviewItems(reviewDraft.items);
  reviewDraft.items = result.items;
  persistReviewDraft();
  renderMediationReview();
  if (result.invalidIndices.length) {
    setReviewStatus(
      result.approvedCount + ' questões aprovadas. ' + result.invalidIndices.length +
      ' ficaram de fora por problema de preenchimento (questão ' +
      result.invalidIndices.map((i) => i + 1).join(', ') +
      ') — corrija e aprove, ou exclua.', 'error');
    const firstInvalid = els.reviewMediationList.querySelector(
      '[data-review-index="' + result.invalidIndices[0] + '"]');
    if (firstInvalid) firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } else {
    setReviewStatus('Todas as ' + result.approvedCount +
      ' questões foram aprovadas. Agora é aprovar e iniciar, salvar sem jogar ' +
      'ou levar as aprovadas para a planilha.');
  }
});
els.reviewStartBtn.addEventListener('click', startApprovedGame);
els.reviewSaveBtn.addEventListener('click', saveApprovedWithoutPlaying);
els.reviewDiscardBtn.addEventListener('click', discardReview);
els.reviewCopyTsvBtn.addEventListener('click', copyApprovedTsv);
els.reviewDownloadXlsxBtn.addEventListener('click', downloadApprovedXlsx);
els.reviewMergeBtn.addEventListener('click', mergeApprovedIntoLocalBank);
els.reviewMergeSelect.addEventListener('change', refreshReviewChrome);


/* ---------------- perfis de professor: interface ----------------
   Trocar de perfil recarrega a experiência daquele professor
   (bancos, planilha padrão, rascunhos, mediação, som) sem
   misturar com a do anterior. Durante partida/mediação a troca
   fica bloqueada; a sincronização automática só roda para o
   perfil ativo e destravado. */

let pendingPinProfileId = null;
let editingProfileId = null;

function setProfileStatus(text, kind) {
  if (!els.profileStatus) return;
  els.profileStatus.textContent = text || '';
  els.profileStatus.className = 'status' + (kind ? ' ' + kind : '');
}

function profileSwitchBlocked() {
  return !els.gameScreen.hidden || !els.reviewScreen.hidden;
}

function renderProfileChrome() {
  const profile = activeProfile();
  if (!profile) return;
  els.profileAvatar.textContent = profileInitial(profile.name);
  els.profileAvatar.style.background = profile.color;
  els.profileBtnText.textContent = profile.name === 'Meu perfil'
    ? 'Meu perfil · Trocar'
    : 'Olá, ' + profile.name + ' · Trocar';
  els.profileBtn.setAttribute('aria-label',
    'Perfil ativo: ' + profile.name + '. Trocar de professor');
  const unnamed = profile.name === 'Meu perfil';
  els.profileWelcome.hidden = !unnamed;
  if (unnamed) {
    els.profileWelcomeTitle.textContent = 'Olá!';
    els.profileWelcomeText.textContent =
      'Este é o seu espaço pessoal neste aparelho: suas questões, bancos, ' +
      'planilha e escolhas ficam separados dos outros professores. ' +
      'Dê seu nome ao perfil para reconhecer de quem é — e crie perfis ' +
      'para os colegas que usam este mesmo computador.';
  }
}

function renderProfileColors(selected) {
  els.profileColorRow.innerHTML = '';
  PROFILE_COLORS.forEach((color) => {
    const label = document.createElement('label');
    label.className = 'profile-color';
    label.style.background = color;
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'profileColor';
    input.value = color;
    input.checked = color === (selected || PROFILE_COLORS[0]);
    input.setAttribute('aria-label', 'Cor ' + color);
    label.appendChild(input);
    els.profileColorRow.appendChild(label);
  });
}

function selectedProfileColor() {
  const checked = els.profileColorRow.querySelector('input[name="profileColor"]:checked');
  return checked ? checked.value : PROFILE_COLORS[0];
}

function renderProfileList() {
  els.profileList.innerHTML = '';
  const blocked = profileSwitchBlocked();
  profiles.forEach((profile) => {
    const li = document.createElement('li');
    li.className = 'profile-item' + (profile.id === activeProfileId ? ' active' : '');

    const avatar = document.createElement('span');
    avatar.className = 'profile-avatar large';
    avatar.style.background = profile.color;
    avatar.textContent = profileInitial(profile.name);
    avatar.setAttribute('aria-hidden', 'true');

    const info = document.createElement('div');
    info.className = 'profile-item-info';
    const name = document.createElement('strong');
    name.textContent = profile.name;
    const meta = document.createElement('small');
    const bits = [];
    if (profile.id === activeProfileId) bits.push(profileLocked() ? 'ativo · travado por PIN' : 'perfil ativo');
    if (profile.pinHash) bits.push('com PIN');
    bits.push(profile.accountId ? 'conta vinculada' : 'perfil local, sem login');
    meta.textContent = bits.join(' · ');
    info.append(name, meta);

    const actions = document.createElement('div');
    actions.className = 'profile-item-actions';
    const isActiveUnlocked = profile.id === activeProfileId && !profileLocked();
    if (!isActiveUnlocked) {
      const use = document.createElement('button');
      use.type = 'button';
      use.className = 'secondary-btn';
      use.textContent = profile.id === activeProfileId ? 'Abrir com PIN' : 'Usar este perfil';
      use.disabled = blocked && profile.id !== activeProfileId;
      use.title = use.disabled
        ? 'Termine a partida/mediação para trocar de perfil.'
        : '';
      use.addEventListener('click', () => requestSwitchProfile(profile));
      actions.appendChild(use);
    }
    const canManage = !profile.pinHash || isActiveUnlocked;
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'ghost-btn';
    edit.textContent = 'Editar';
    edit.disabled = !canManage;
    edit.title = canManage ? '' : 'Abra este perfil com o PIN para editar.';
    edit.addEventListener('click', () => startEditProfile(profile));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'ghost-btn danger';
    del.textContent = 'Excluir';
    del.disabled = !canManage || blocked;
    del.title = !canManage
      ? 'Abra este perfil com o PIN para excluir.'
      : (blocked ? 'Termine a partida/mediação para excluir perfis.' : '');
    del.addEventListener('click', () => deleteProfile(profile));
    actions.append(edit, del);

    li.append(avatar, info, actions);
    els.profileList.appendChild(li);
  });
  if (blocked) {
    setProfileStatus(
      'Você está no meio de uma partida/mediação: a troca de perfil fica ' +
      'bloqueada até terminar, para nada se misturar entre professores.', 'error');
  }
}

function openProfileOverlay() {
  renderProfileList();
  renderProfileColors(editingProfileId
    ? (profiles.find((p) => p.id === editingProfileId) || {}).color
    : PROFILE_COLORS[profiles.length % PROFILE_COLORS.length]);
  els.profileCloseBtn.hidden = profileLocked();
  els.profileOverlay.hidden = false;
  if (profileLocked()) {
    const profile = activeProfile();
    pendingPinProfileId = profile.id;
    els.profilePinText.innerHTML = '';
    const strong = document.createElement('strong');
    strong.textContent = 'O perfil “' + profile.name + '” tem PIN.';
    els.profilePinText.append(strong,
      document.createTextNode(' Digite os 4 dígitos para abrir o seu espaço — ou escolha outro perfil abaixo.'));
    els.profilePinBox.hidden = false;
    els.profilePinInput.value = '';
    els.profilePinInput.focus();
  }
}

function closeProfileOverlay() {
  if (profileLocked()) return; // travado: só abre com PIN ou trocando de perfil
  els.profileOverlay.hidden = true;
  pendingPinProfileId = null;
  els.profilePinBox.hidden = true;
}

function resetSetupFields() {
  els.topicInput.value = '';
  els.contentInput.value = '';
  els.gradeSelect.value = '4º ao 5º ano (9–11 anos)';
  setDifficultyLevels(['media']);
  els.countSelect.value = '10';
  els.timeSelect.value = '30';
  els.blueNameInput.value = 'Time Azul';
  els.redNameInput.value = 'Time Vermelho';
  if (els.modeDifferentInput) els.modeDifferentInput.checked = true;
  if (els.modeSameInput) els.modeSameInput.checked = false;
  if (els.explanationOffInput) els.explanationOffInput.checked = true;
  if (els.explanationOnInput) els.explanationOnInput.checked = false;
  if (els.accessCodeInput) els.accessCodeInput.value = '';
  setCharacterPack('classico');
  updateQuestionModeHint();
  updateExplanationHint();
  updatePackHint();
}

/* Entra na experiência do perfil ativo: som, rascunho, bancos,
   planilhas e mediação daquele professor — e só dele. */
function enterProfileExperience() {
  try { muted = profileStorageGet(MUTE_KEY) === '1'; } catch (e) { muted = false; }
  updateMuteBtn();
  resetSetupFields();
  loadCustomImages();
  applyArenaVisualStyle(profileStorageGet(VISUAL_STYLE_KEY) || 'hd', { skipSave: true });
  if (els.accessCodeInput) {
    els.accessCodeInput.value = profileStorageGet(ACCESS_CODE_KEY) || '';
  }
  restoreSetupDraft();
  applyCharacterPack(selectedCharacterPack());
  updatePackHint();
  connectionsCache = null;
  loadConnections();
  updateConnection();
  renderProfileChrome();
  const restored = loadReviewDraft();
  if (restored) {
    openReview(restored, { restored: true });
  } else {
    reviewDraft = null;
    showScreen('setup');
  }
  setTimeout(() => {
    if (navigator.onLine && !profileLocked()) sheetSync.syncAllAuto('open');
  }, 1200);
}

function doSwitchProfile(profile) {
  if (!profileLocked()) saveSetupDraft(); // guarda o rascunho de quem sai
  reviewDraft = null; // a mediação de quem sai já está persistida no perfil dele
  reviewSavedSignature = '';
  activeProfileId = profile.id;
  unlockedProfileId = profile.id;
  connectionsCache = null;
  saveProfiles();
  els.profileOverlay.hidden = true;
  els.profilePinBox.hidden = true;
  pendingPinProfileId = null;
  enterProfileExperience();
  setStatus('Olá, ' + profile.name + '! Este é o seu espaço pessoal neste aparelho.');
}

function requestSwitchProfile(profile) {
  if (profile.id === activeProfileId && !profileLocked()) {
    closeProfileOverlay();
    return;
  }
  if (profile.id !== activeProfileId && profileSwitchBlocked()) {
    setProfileStatus(
      'Termine a partida/mediação antes de trocar de perfil, para as ' +
      'questões de um professor não se misturarem com as do outro.', 'error');
    return;
  }
  if (typeof sheetSync !== 'undefined' && sheetSync.anySyncing()) {
    setProfileStatus(
      'Uma planilha está sincronizando agora. Espere terminar para trocar ' +
      'de perfil, assim nada é salvo no espaço errado.', 'error');
    return;
  }
  if (profile.pinHash) {
    pendingPinProfileId = profile.id;
    els.profilePinText.innerHTML = '';
    const strong = document.createElement('strong');
    strong.textContent = 'O perfil “' + profile.name + '” tem PIN.';
    els.profilePinText.append(strong,
      document.createTextNode(' Digite os 4 dígitos para abrir.'));
    els.profilePinBox.hidden = false;
    els.profilePinInput.value = '';
    setProfileStatus('');
    els.profilePinInput.focus();
    els.profilePinBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  doSwitchProfile(profile);
}

function submitProfilePin() {
  const profile = profiles.find((p) => p.id === pendingPinProfileId);
  if (!profile) return;
  if (!verifyPin(profile, els.profilePinInput.value.trim())) {
    setProfileStatus('PIN incorreto. Confira os 4 dígitos e tente de novo.', 'error');
    els.profilePinInput.value = '';
    els.profilePinInput.focus();
    return;
  }
  doSwitchProfile(profile);
}

function startEditProfile(profile) {
  editingProfileId = profile.id;
  els.profileFormTitle.textContent = 'Editar perfil';
  els.profileSaveBtn.textContent = 'Salvar perfil';
  els.profileNameInput.value = profile.name === 'Meu perfil' ? '' : profile.name;
  els.profileNameInput.placeholder = 'Ex.: Prof. Willians';
  els.profileNewPinInput.value = '';
  els.profileNewPinInput.placeholder = profile.pinHash ? 'Manter PIN atual' : 'Sem PIN';
  els.profileRemovePinWrap.hidden = !profile.pinHash;
  els.profileRemovePin.checked = false;
  els.profileCancelEditBtn.hidden = false;
  renderProfileColors(profile.color);
  setProfileStatus('');
  els.profileNameInput.focus();
  els.profileForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function resetProfileForm() {
  editingProfileId = null;
  els.profileFormTitle.textContent = 'Criar perfil de professor';
  els.profileSaveBtn.textContent = 'Criar perfil';
  els.profileNameInput.value = '';
  els.profileNewPinInput.value = '';
  els.profileNewPinInput.placeholder = 'Sem PIN';
  els.profileRemovePinWrap.hidden = true;
  els.profileRemovePin.checked = false;
  els.profileCancelEditBtn.hidden = true;
  renderProfileColors(PROFILE_COLORS[profiles.length % PROFILE_COLORS.length]);
}

function handleProfileForm(event) {
  event.preventDefault();
  const name = els.profileNameInput.value.trim().slice(0, 40);
  const pin = els.profileNewPinInput.value.trim();
  if (!name) {
    setProfileStatus('Dê um nome ao perfil (ex.: Prof. Willians).', 'error');
    els.profileNameInput.focus();
    return;
  }
  if (pin && !/^\d{4}$/.test(pin)) {
    setProfileStatus('O PIN precisa ter exatamente 4 dígitos, ou deixe o campo vazio para não usar PIN.', 'error');
    els.profileNewPinInput.focus();
    return;
  }

  if (editingProfileId) {
    const profile = profiles.find((p) => p.id === editingProfileId);
    if (!profile) { resetProfileForm(); return; }
    profile.name = name;
    profile.color = selectedProfileColor();
    if (els.profileRemovePin.checked) {
      profile.pinSalt = '';
      profile.pinHash = '';
    } else if (pin) {
      profile.pinSalt = newPinSalt();
      profile.pinHash = hashPin(pin, profile.pinSalt);
    }
    saveProfiles();
    resetProfileForm();
    renderProfileChrome();
    renderProfileList();
    setProfileStatus('Perfil “' + name + '” salvo.');
    return;
  }

  if (profiles.length >= MAX_PROFILES) {
    setProfileStatus('Este aparelho já tem ' + MAX_PROFILES +
      ' perfis. Exclua um perfil que não é mais usado para criar outro.', 'error');
    return;
  }
  const profile = createProfileRecord(
    name, selectedProfileColor(), newProfileId(), new Date().toISOString());
  if (pin) {
    profile.pinSalt = newPinSalt();
    profile.pinHash = hashPin(pin, profile.pinSalt);
  }
  profiles.push(profile);
  saveProfiles();
  resetProfileForm();
  if (profileSwitchBlocked()) {
    renderProfileList();
    setProfileStatus('Perfil “' + name + '” criado. Termine a partida/mediação ' +
      'para trocar para ele.');
    return;
  }
  doSwitchProfile(profile);
}

function deleteProfile(profile) {
  if (profileSwitchBlocked()) {
    setProfileStatus('Termine a partida/mediação antes de excluir perfis.', 'error');
    return;
  }
  if (typeof sheetSync !== 'undefined' && sheetSync.anySyncing()) {
    setProfileStatus('Uma planilha está sincronizando agora. Espere terminar para excluir.', 'error');
    return;
  }
  const confirmed = window.confirm(
    'Excluir o perfil “' + profile.name + '” deste aparelho?\n\n' +
    'Isso apaga SÓ os dados deste perfil: questões mediadas, bancos, ' +
    'planilhas conectadas, rascunhos e preferências dele. Os outros ' +
    'perfis e os bancos prontos não são afetados. Não dá para desfazer.');
  if (!confirmed) return;
  const typed = window.prompt(
    'Para confirmar, digite o nome do perfil exatamente como está: ' + profile.name);
  if (!typed || typed.trim().toLowerCase() !== profile.name.trim().toLowerCase()) {
    setProfileStatus('Exclusão cancelada: o nome digitado não confere.', 'error');
    return;
  }
  const wasActive = profile.id === activeProfileId;
  deleteProfileData(localStorage, profile.id, PROFILE_DATA_KEYS);
  profiles = profiles.filter((p) => p.id !== profile.id);
  if (editingProfileId === profile.id) resetProfileForm();
  if (!profiles.length) {
    const first = createProfileRecord(
      'Meu perfil', PROFILE_COLORS[0], newProfileId(), new Date().toISOString());
    profiles = [first];
  }
  if (wasActive) {
    const next = profiles[0];
    activeProfileId = next.id;
    unlockedProfileId = null;
    connectionsCache = null;
    reviewDraft = null;
    saveProfiles();
    renderProfileChrome();
    if (next.pinHash) {
      resetSetupFields();
      updateConnection();
      openProfileOverlay();
      setProfileStatus('Perfil excluído. O perfil ativo agora é “' + next.name +
        '”, que tem PIN.');
      return;
    }
    els.profileOverlay.hidden = true;
    enterProfileExperience();
    setStatus('Perfil excluído. Você está no perfil “' + next.name + '”.');
    return;
  }
  saveProfiles();
  renderProfileList();
  setProfileStatus('Perfil “' + profile.name + '” e os dados dele foram excluídos deste aparelho.');
}

els.profileBtn.addEventListener('click', openProfileOverlay);
if (els.profileQuickBtn) els.profileQuickBtn.addEventListener('click', openProfileOverlay);
els.profileWelcomeBtn.addEventListener('click', () => {
  openProfileOverlay();
  const profile = activeProfile();
  if (profile) startEditProfile(profile);
});
els.profileCloseBtn.addEventListener('click', closeProfileOverlay);
els.profileOverlay.addEventListener('click', (event) => {
  if (event.target === els.profileOverlay) closeProfileOverlay();
});
els.profilePinBtn.addEventListener('click', submitProfilePin);
els.profilePinInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') { event.preventDefault(); submitProfilePin(); }
});
els.profilePinCancelBtn.addEventListener('click', () => {
  pendingPinProfileId = null;
  els.profilePinBox.hidden = true;
  setProfileStatus('');
});
els.profileForm.addEventListener('submit', handleProfileForm);
els.profileCancelEditBtn.addEventListener('click', () => {
  resetProfileForm();
  setProfileStatus('');
});


setupDraftPersistence();
initHeroArenaPreview();
initSetupTabsAndSummaries();
renderIdeas();
setupCreateSheetLink();
setupUploadDropZone();
renderProfileChrome();
renderProfileColors(PROFILE_COLORS[profiles.length % PROFILE_COLORS.length]);
checkAiConfig();
if (profileLocked()) {
  /* Perfil ativo com PIN: nada do espaço pessoal é lido, exibido ou
     sincronizado até abrir com o PIN (ou trocar de perfil). */
  updateConnection();
  openProfileOverlay();
} else {
  /* Entra na experiência do perfil ativo; revisão interrompida
     (recarregou, fechou a aba) reabre a mediação daquele professor. */
  enterProfileExperience();
}
