// Função serverless da Vercel: gera as perguntas do jogo.
//
// Como funciona:
// 1. (Opcional) Se houver TAVILY_API_KEY ou BRAVE_SEARCH_API_KEY, busca
//    fontes sobre o tema e o conteúdo principal na web e passa
//    trechos + URLs para o modelo. O tema é o cenário da lição; o
//    conteúdo é o alvo principal de aprendizagem. A geração segue
//    uma arquitetura pedagógica de assimilação contextualizada:
//    compreensão em contexto, forma-significado-função, aplicação
//    comunicativa, padrões/inferência e pouca verificação explícita,
//    em progressão cognitiva e com feedback como intervenção.
//    Sem chave de busca, o modelo gera a partir do próprio conhecimento
//    e "sources" volta vazio — nenhuma URL é inventada.
// 2. Gera as perguntas com um provedor de IA: Meta/Muse
//    (MODEL_API_KEY, ou o alias META_API_KEY), OpenAI (OPENAI_API_KEY)
//    ou Gemini (GEMINI_API_KEY). Sem AI_PROVIDER, a ordem padrão é
//    OpenAI -> Gemini -> Meta, para não mudar o comportamento de quem
//    já tinha chave antiga cadastrada; AI_PROVIDER=meta|openai|gemini
//    força a escolha entre as chaves cadastradas. Sem provedor forçado,
//    se o primeiro recusar por chave/cota/modelo/instabilidade, tenta
//    os próximos configurados dentro do orçamento de tempo; o erro
//    final volta classificado (código + provedor + modelo + status
//    HTTP), sem chave nem corpo bruto do provedor. No Gemini, sem
//    GEMINI_MODEL forçado, um modelo não encontrado (404) tenta os
//    próximos modelos estáveis da lista GEMINI_MODELS abaixo.
// 3. Valida e normaliza o JSON do modelo, confere a qualidade
//    pedagógica estrutural (diversidade de categorias, repetições,
//    explicações) e, só se houver problema objetivo importante,
//    pede UMA rodada de reparo ao mesmo provedor antes de devolver
//    o melhor conjunto válido ao navegador.
//
// As chaves ficam só no servidor (variáveis de ambiente da Vercel) e
// nunca são enviadas ao cliente. Sem nenhuma chave de IA, responde
// 503 com código NO_AI_KEY e o frontend explica o motivo e oferece
// o modo demonstração/banco offline. GET devolve apenas
// { aiConfigured: boolean } para o frontend avisar antes do clique,
// sem revelar chave nem provedor.

import { createHash, timingSafeEqual } from 'node:crypto';

let metric = () => {};
try {
  const vf = await import('@vercel/functions');
  if (vf && typeof vf.metric === 'function') metric = vf.metric;
} catch {
  // Sem @vercel/functions instalado localmente (ex.: node --test zero-install): no-op seguro.
}

const SEARCH_TIMEOUT_MS = 12000;
const MODEL_TIMEOUT_MS = 45000;

/*
 * Dificuldade mesclável: o professor marca 1, 2 ou os 3 níveis e a
 * partida mistura os marcados em quantidades equilibradas (resto
 * para os mais fáceis). Cada questão gerada carrega seu nível no
 * campo "difficulty". Cliente antigo, de dificuldade única,
 * continua funcionando (difficulty vira lista de um nível).
 */
const DIFFICULTY_LEVELS = ['facil', 'media', 'dificil'];
const DIFFICULTY_NAMES = { facil: 'Fácil', media: 'Média', dificil: 'Difícil' };
const DIFFICULTY_PLURALS = { facil: 'fáceis', media: 'médias', dificil: 'difíceis' };
const DIFFICULTY_GUIDANCE = {
  facil: 'reconhecimento e compreensão direta: contexto familiar e generoso em pistas, uma ideia por vez, vocabulário simples para a turma, distratores claramente diferentes para quem compreendeu o básico, pouca autonomia exigida — quem ainda está começando consegue entrar no jogo e aprender pelo contexto',
  media: 'compreensão com atenção e um passo de raciocínio: relacionar pistas, comparar alternativas parecidas, distratores plausíveis baseados em erros frequentes, alguma autonomia para decidir pelo significado/uso — exige pensar, mas as pistas da questão sustentam a resposta',
  dificil: 'inferência, transferência e autonomia: situação nova ou menos familiar, combinar duas informações, distratores fortes (possíveis na forma, inadequados no significado/situação), menos pistas óbvias — desafiadora, mas justa e defensável para a turma indicada, nunca obscura nem dependente de detalhe decorado'
};

function validDifficulty(value) {
  if (typeof value !== 'string') return '';
  const key = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (key.startsWith('facil') || key === 'easy') return 'facil';
  if (key.startsWith('dificil') || key === 'hard') return 'dificil';
  if (key.startsWith('medi') || key === 'medium') return 'media';
  return '';
}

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

/* Quantidades equilibradas por nível; resto para os mais fáceis. */
function difficultyMixCounts(count, levels) {
  const list = normalizeDifficultyList(levels);
  const total = Math.max(0, Math.floor(Number(count) || 0));
  const base = Math.floor(total / list.length);
  let rest = total - base * list.length;
  const counts = { facil: 0, media: 0, dificil: 0 };
  list.forEach((level) => {
    counts[level] = base + (rest > 0 ? 1 : 0);
    if (rest > 0) rest -= 1;
  });
  return counts;
}

function difficultyCountsText(counts) {
  return DIFFICULTY_LEVELS
    .filter((level) => counts && counts[level] > 0)
    .map((level) => counts[level] + ' ' + DIFFICULTY_PLURALS[level])
    .join(' + ');
}

/*
 * Arquitetura pedagógica: cada questão gerada recebe uma categoria
 * interna (metadado para validação e para a revisão do professor;
 * não é terminologia mostrada ao estudante durante a partida).
 * A distribuição é uma referência flexível — compreensão em contexto
 * predomina e a verificação explícita é a menor parte.
 */
const PEDAGOGICAL_CATEGORIES = [
  {
    id: 'compreensao_contextualizada',
    share: 0.35,
    label: 'Compreensão em contexto',
    guidance: 'ler/ouvir um mini-texto, diálogo ou situação e compreender o que acontece, expondo o aluno ao conteúdo de forma natural e recorrente'
  },
  {
    id: 'forma_significado_funcao',
    share: 0.25,
    label: 'Forma, significado e função',
    guidance: 'associar a forma do conteúdo ao significado/função que ela cumpre na situação (Structured Input: a pista de forma ajuda a decidir o sentido)'
  },
  {
    id: 'aplicacao_comunicativa',
    share: 0.15,
    label: 'Aplicação em situação',
    guidance: 'usar o conteúdo para resolver uma situação, alcançar um objetivo comunicativo ou transferir o aprendido para um contexto novo'
  },
  {
    id: 'padroes_inferencia',
    share: 0.15,
    label: 'Padrões e inferência',
    guidance: 'comparar exemplos, perceber semelhanças/diferenças, inferir uma relação ou descobrir um padrão a partir das evidências'
  },
  {
    id: 'verificacao_explicita',
    share: 0.10,
    label: 'Verificação explícita',
    guidance: 'verificar diretamente uma regra, forma, definição ou procedimento, como consolidação — nunca como método único'
  }
];
const CATEGORY_IDS = new Set(PEDAGOGICAL_CATEGORIES.map((c) => c.id));

/*
 * Converte as proporções em contagens concretas pelo método do
 * maior resto, somando exatamente a quantidade pedida.
 * Ex.: 4 -> 1/1/1/1/0; 10 -> 4/3/1/1/1; 12 -> 4/3/2/2/1;
 * 20 -> 7/5/3/3/2 (na ordem de PEDAGOGICAL_CATEGORIES).
 */
function categoryTargets(count) {
  const raw = PEDAGOGICAL_CATEGORIES.map((c) => count * c.share);
  const targets = raw.map((value) => Math.floor(value));
  let remaining = count - targets.reduce((sum, value) => sum + value, 0);
  const byRemainder = raw
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const item of byRemainder) {
    if (remaining <= 0) break;
    targets[item.index] += 1;
    remaining -= 1;
  }
  const result = {};
  PEDAGOGICAL_CATEGORIES.forEach((category, index) => {
    result[category.id] = targets[index];
  });
  return result;
}

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function sendError(res, status, code, message, details) {
  const error = { code, message };
  if (details && typeof details === 'object') Object.assign(error, details);
  send(res, status, { ok: false, error });
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body);
  }
  // Fallback: lê o corpo da requisição (fora da Vercel / testes locais).
  if (typeof req.on === 'function') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const text = Buffer.concat(chunks).toString('utf8').trim();
    return text ? JSON.parse(text) : {};
  }
  return {};
}

function cleanText(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function lessonTitle(topic, content) {
  const cleanTopic = cleanText(topic, 120);
  const cleanContent = cleanText(content, 120);
  if (cleanTopic && cleanContent &&
      cleanTopic.toLocaleLowerCase('pt-BR') !== cleanContent.toLocaleLowerCase('pt-BR')) {
    return cleanTopic + ' — ' + cleanContent;
  }
  return cleanTopic || cleanContent;
}

function validateInput(body) {
  if (!body || typeof body !== 'object') return { error: 'Envie os dados da partida em JSON.' };

  const topic = cleanText(body.topic ?? body.subject, 120);
  const content = cleanText(
    body.content ?? body.learningTarget ?? body.conteudo ?? body['conteúdo'],
    120
  );
  if (topic && topic.length < 2) {
    return { error: 'O tema da atividade precisa ter pelo menos 2 caracteres — ou deixe o campo vazio e informe só o conteúdo principal.' };
  }
  if (content && content.length < 2) {
    return { error: 'O conteúdo principal precisa ter pelo menos 2 caracteres — ou deixe o campo vazio e informe só o tema.' };
  }
  if (!topic && !content) {
    return { error: 'Informe pelo menos o tema da atividade ou o conteúdo principal que os alunos devem aprender. Ex.: tema “Sistema Solar” e conteúdo “Present Perfect”.' };
  }

  const grade = cleanText(body.grade, 60) || 'ensino fundamental';
  /* Dificuldade mesclável (difficulties) com retrocompatibilidade:
     cliente antigo manda só difficulty e vira mistura de um nível. */
  const difficulties = normalizeDifficultyList(
    Array.isArray(body.difficulties) && body.difficulties.length
      ? body.difficulties
      : body.difficulty);
  const difficulty = difficulties[0];

  const count = Number(body.count ?? 10);
  if (!Number.isInteger(count) || count < 4 || count > 20) {
    return { error: 'O número de perguntas deve ser um inteiro entre 4 e 20.' };
  }

  const timePerRound = Number(body.timePerRound ?? 30);
  if (!Number.isFinite(timePerRound) || timePerRound < 10 || timePerRound > 120) {
    return { error: 'O tempo por rodada deve ficar entre 10 e 120 segundos.' };
  }

  return { value: { topic, content, grade, difficulty, difficulties, count, timePerRound } };
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------- busca de fontes (opcional) ---------------- */

function sanitizeSource(title, url, snippet) {
  const cleanUrl = cleanText(url, 500);
  if (!/^https?:\/\//i.test(cleanUrl)) return null;
  return {
    title: cleanText(title, 160) || cleanUrl,
    url: cleanUrl,
    snippet: cleanText(snippet, 600)
  };
}

async function searchTavily(query, apiKey) {
  const response = await fetchWithTimeout('https://api.tavily.com/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + apiKey
    },
    body: JSON.stringify({
      query,
      search_depth: 'basic',
      max_results: 5,
      include_answer: false
    })
  }, SEARCH_TIMEOUT_MS);
  if (!response.ok) throw new Error('search failed');
  const data = await response.json();
  const results = Array.isArray(data.results) ? data.results : [];
  return results
    .map((r) => sanitizeSource(r.title, r.url, r.content))
    .filter(Boolean)
    .slice(0, 5);
}

async function searchBrave(query, apiKey) {
  const url = 'https://api.search.brave.com/res/v1/web/search?q=' +
    encodeURIComponent(query) + '&count=5&search_lang=pt-br';
  const response = await fetchWithTimeout(url, {
    headers: {
      Accept: 'application/json',
      'X-Subscription-Token': apiKey
    }
  }, SEARCH_TIMEOUT_MS);
  if (!response.ok) throw new Error('search failed');
  const data = await response.json();
  const results = data && data.web && Array.isArray(data.web.results) ? data.web.results : [];
  return results
    .map((r) => sanitizeSource(r.title, r.url, r.description))
    .filter(Boolean)
    .slice(0, 5);
}

async function searchSources(input) {
  const queries = [];
  if (input.content) {
    queries.push(input.content + ' conteúdo educacional explicação exemplos ' + input.grade);
  }
  if (input.topic) {
    queries.push(input.topic + ' conteúdo educacional vocabulário fatos ' + input.grade);
  }
  if (!queries.length) return [];

  const searchOne = async (query) => {
    try {
      if (process.env.TAVILY_API_KEY) return await searchTavily(query, process.env.TAVILY_API_KEY);
      if (process.env.BRAVE_SEARCH_API_KEY) return await searchBrave(query, process.env.BRAVE_SEARCH_API_KEY);
    } catch (err) {
      // Busca é opcional: se uma consulta falhar, a outra ainda pode
      // trazer fontes; se as duas falharem, gera sem fontes.
      return [];
    }
    return [];
  };

  const groups = await Promise.all(queries.map(searchOne));
  const seen = new Set();
  const sources = [];
  for (const source of groups.flat()) {
    if (!source || seen.has(source.url)) continue;
    seen.add(source.url);
    sources.push(source);
    if (sources.length >= 5) break;
  }
  return sources;
}

/* ---------------- prompt e provedores de IA ---------------- */

function buildPrompt(input, sources) {
  const booleanCount = input.count >= 8 ? Math.max(2, Math.round(input.count / 4)) : 1;
  const targets = categoryTargets(input.count);
  const target = input.content || input.topic;
  const lines = [
    'Você é um professor criando uma partida para um jogo educacional de cabo de guerra em sala de aula.',
    'Princípio norteador: o estudante não precisa saber tudo para jogar; ele também deve aprender jogando. A partida é um ambiente de aprendizagem, prática, assimilação, consolidação e avaliação formativa — não apenas uma prova gamificada.',
    ''
  ];

  if (input.topic) lines.push('Tema da atividade (universo/contexto significativo da lição): ' + input.topic);
  if (input.content) {
    lines.push('Conteúdo principal (conhecimento/habilidade a desenvolver): ' + input.content);
  }
  const difficultyCounts = difficultyMixCounts(input.count, input.difficulties);
  lines.push(
    'Turma/faixa etária: ' + input.grade,
    'Dificuldade (mistura escolhida pelo professor): ' +
      input.difficulties.map((level) => DIFFICULTY_NAMES[level]).join(' + ') +
      ' — exatamente ' + difficultyCountsText(difficultyCounts) +
      ' (total ' + input.count + ').',
    'Quantidade de perguntas: exatamente ' + input.count,
    '',
    'Níveis de dificuldade nesta partida (o nível muda a demanda cognitiva, os distratores e a autonomia exigida — não é só texto mais longo):'
  );
  for (const level of input.difficulties) {
    lines.push(
      '  • ' + difficultyCounts[level] + ' pergunta(s) com difficulty "' + level +
      '" (' + DIFFICULTY_NAMES[level] + '): ' + DIFFICULTY_GUIDANCE[level] + '.'
    );
  }
  lines.push(
    '- Distribua os níveis ao longo da ordem do JSON em progressão gradual: a partida começa mais leve (níveis mais fáceis marcados predominam no início) e endurece aos poucos, sem blocos rígidos de um nível só e sem começar pelo nível mais difícil marcado. A mistura de níveis convive com a distribuição pedagógica abaixo: nível e categoria são dimensões diferentes da mesma pergunta.',
    ''
  );
  lines.push(
    'Regras gerais:',
    '- Escreva em português brasileiro. Se o tema ou o conteúdo envolver aprender outro idioma (ex.: animais em inglês ou Present Perfect), os textos/perguntas podem estar nesse idioma, mas as explicações devem ficar em português.',
    '- Misture os tipos: cerca de ' + booleanCount + ' perguntas de verdadeiro ou falso (type "boolean") e o restante de múltipla escolha (type "multiple") com exatamente 4 alternativas.',
    '- Cada pergunta deve ter uma única resposta defensável, linguagem adequada à turma e suporte contextual suficiente para funcionar sozinha, mesmo se o professor pular alguma rodada.',
    '- Não repita perguntas, fatos, exemplos nem o mesmo molde só trocando uma palavra ou número.',
    '- Não invente fatos: se não tiver certeza de algo, escolha outro aspecto seguro do tema/conteúdo.',
    '- Não use terminologia pedagógica técnica nas perguntas nem nas explicações para os estudantes; os fundamentos abaixo orientam a sua criação, não viram conteúdo da partida.',
    '',
    'Arquitetura pedagógica obrigatória — assimilação contextualizada:',
    '- Fundamentos internos da geração: Focus on Form (atenção à forma dentro de contextos significativos), Input Flood (exposição recorrente e significativa ao conteúdo ao longo da partida), Structured Input (associação entre forma e significado), aprendizagem implícita e indutiva (perceber padrões a partir de exemplos), abordagem comunicativa, aprendizagem contextualizada e avaliação formativa (cada rodada ensina e revela o que ainda falta).',
    '- O alvo de aprendizagem é “' + target + '”. Ele deve aparecer de maneira pedagogicamente intencional em toda a questão: enunciados, mini-textos, diálogos, situações-problema, alternativas, explicações e exemplos complementares. Questões de compreensão não podem usar o alvo apenas como decoração: compreender/assimilar/aplicar o alvo precisa fazer parte do caminho para responder.',
    '- Não reduza a partida a testar regras, completar lacunas ou identificar a estrutura correta. O estudante também assimila por leitura, interpretação, exposição recorrente, percepção de padrões e compreensão de situações contextualizadas.',
    '- Distribuição pedagógica intencional (referência flexível, adaptável à disciplina, ao conteúdo e ao nível, mas mire estes números nesta partida):'
  );

  for (const category of PEDAGOGICAL_CATEGORIES) {
    lines.push(
      '  • ' + targets[category.id] + ' de ' + input.count + ' — category "' + category.id +
      '" (' + category.label + '): ' + category.guidance + '.'
    );
  }

  lines.push(
    '- A verificação explícita é a menor parte: mire ' + targets.verificacao_explicita +
      ' pergunta(s) e, mesmo adaptando, não passe de cerca de 20% da partida. Perguntas só de forma/regra são bem-vindas como consolidação, nunca como única metodologia.',
    '- Progressão cognitiva na ordem do JSON, com dificuldade crescente suave: (1) familiarização e exposição inicial; (2) reconhecimento; (3) compreensão; (4) associação e interpretação; (5) inferência e descoberta de padrões; (6) aplicação; (7) consolidação e transferência para um contexto novo. Não pressupor domínio prévio: as primeiras perguntas devem ensinar pelo contexto quem ainda sabe pouco, reaproveitando vocabulário, personagens, situações e ideias para criar familiaridade.',
    '- Varie as tarefas dentro de múltipla escolha e verdadeiro/falso, conforme a natureza do conhecimento: interpretar um mini-texto/diálogo; escolher a frase/exemplo adequado a uma situação ou objetivo; completar um diálogo pelo sentido; relacionar ideia e exemplo; identificar pista/marcador de contexto; julgar o significado de uma afirmação; escolher continuação coerente; comparar exemplos e inferir o padrão; aplicar o conceito numa situação nova; resolver um problema contextualizado. Distinga memorização, compreensão, interpretação, raciocínio, aplicação e resolução de problemas — não apenas troque palavras dentro de modelos fixos.',
    '- Adapte as estratégias à disciplina e à natureza do conteúdo: em línguas, forma-significado-função e uso comunicativo; em Matemática, relações, representações, estimativa e resolução de problemas em contexto; em Ciências, observação, evidências, causa-efeito e modelos; em História/Geografia, fontes, tempo, espaço, causas e consequências; em Português, leitura, sentido, gênero e uso da língua; em Educação Digital/Robótica, lógica, sequências, testes e depuração em situações concretas. O mesmo princípio vale para qualquer componente curricular.',
    '- Se o conteúdo for gramatical (como Present Perfect), trabalhe o significado e o uso em contexto — experiência de vida, resultado presente, ação recente, período não terminado, ever/never/already/yet/just/for/since quando pertinentes — e não só a morfologia (have/has + particípio). As alternativas também devem usar a estrutura trabalhada sempre que pertinente, para o aluno continuar exposto a ela ao comparar opções.',
    '- Alternativas incorretas com intencionalidade pedagógica: baseie os distratores em erros frequentes, interpretações equivocadas e dificuldades reais; inclua opções possíveis na forma, mas inadequadas ao significado, à situação ou às pistas. Evite ambiguidade, erros involuntários, respostas previsíveis, “todas as anteriores” e opções evidentemente absurdas.',
    '- Feedback como intervenção pedagógica: cada explanation deve ser breve (1 ou 2 frases), acessível e capaz de dizer por que a resposta está certa, esclarecer o equívoco mais provável, reforçar o conteúdo principal ligando forma, significado e contexto, e acrescentar um pequeno conhecimento quando pertinente — sem travar o ritmo do jogo nem virar uma aula longa.',
    '- Antes de responder, faça uma autorrevisão silenciosa do conjunto: alinhamento ao alvo, coerência com o contexto, diversidade metodológica perto da distribuição, adequação ao nível, correção conceitual/factual/linguística, clareza, ausência de ambiguidade, qualidade das alternativas e dos feedbacks, progressão cognitiva, repetições e potencial real de aprendizagem. Corrija o que não passar.'
  );

  if (input.content && input.topic) {
    const minContentQuestions = Math.ceil(input.count * 0.75);
    const maxOtherQuestions = input.count - minContentQuestions;
    lines.push(
      '- Relação tema x conteúdo: o tema é o cenário significativo e o conteúdo é o alvo. Pelo menos ' +
        minContentQuestions + ' das ' + input.count +
        ' perguntas devem desenvolver diretamente o conteúdo principal dentro do tema; no máximo ' +
        maxOtherQuestions + ' pode(m) avaliar principalmente um fato do tema e, mesmo essa(s), deve(m) reforçar o conteúdo na formulação, nas alternativas ou no feedback. Não vire um quiz de fatos do tema com o conteúdo enfeitando as frases.'
    );
  } else if (input.content) {
    lines.push(
      '- Nenhum tema foi informado: use contextos variados, familiares e adequados à turma para desenvolver o conteúdo principal, sem depender de um único cenário.'
    );
  } else if (input.topic) {
    lines.push(
      '- Nenhum conteúdo principal separado foi informado: trate a compreensão do tema como alvo de aprendizagem, com a mesma diversidade metodológica e progressão, variando aspectos e exemplos em vez de repetir o mesmo fato.'
    );
  }

  if (sources.length) {
    lines.push(
      '',
      'Baseie as perguntas nestas fontes buscadas na web (use os trechos; não invente URLs):'
    );
    sources.forEach((source, i) => {
      lines.push('Fonte ' + (i + 1) + ': ' + source.title + ' (' + source.url + ')');
      if (source.snippet) lines.push('Trecho: ' + source.snippet);
    });
  }

  lines.push(
    '',
    'Responda SOMENTE com JSON válido, sem markdown e sem texto fora do JSON, neste formato:',
    '{"questions":[{"question":"...","type":"multiple","category":"compreensao_contextualizada","difficulty":"' + input.difficulties[0] + '","options":["...","...","...","..."],"correctIndex":0,"explanation":"..."},' +
      '{"question":"...","type":"boolean","category":"padroes_inferencia","difficulty":"' + input.difficulties[input.difficulties.length - 1] + '","options":["Verdadeiro","Falso"],"correctIndex":0,"explanation":"..."}]}',
    'correctIndex é o índice (começando em 0) da alternativa correta em options.',
    'category é um metadado interno obrigatório de cada pergunta e deve ser exatamente um destes valores: ' +
      PEDAGOGICAL_CATEGORIES.map((c) => '"' + c.id + '"').join(', ') +
      '. Classifique pela intenção pedagógica principal da pergunta, sem mencionar a categoria no texto da questão.',
    'difficulty é um metadado obrigatório de cada pergunta e deve ser exatamente um dos níveis marcados (' +
      input.difficulties.map((level) => '"' + level + '"').join(', ') +
      '), respeitando as quantidades exatas pedidas acima (' +
      difficultyCountsText(difficultyCounts) + '). Não use nível não marcado.'
  );

  return lines.join('\n');
}

function envKey(name) {
  const value = process.env[name];
  return typeof value === 'string' ? value.trim() : '';
}

/*
 * Chaves de IA cadastradas, por provedor. A Meta Model API usa a
 * variável convencional MODEL_API_KEY; META_API_KEY é aceita como
 * alias para quem cadastrar com esse nome.
 */
function aiKeys() {
  return {
    meta: envKey('MODEL_API_KEY') || envKey('META_API_KEY'),
    openai: envKey('OPENAI_API_KEY'),
    gemini: envKey('GEMINI_API_KEY')
  };
}

/*
 * Escolhe o provedor: AI_PROVIDER=meta|openai|gemini força a escolha
 * (se aquela chave estiver cadastrada); valor inválido ou provedor
 * sem chave cai na ordem padrão OpenAI -> Gemini -> Meta, que
 * preserva o comportamento de quem já usava OpenAI/Gemini.
 * Retorna null se nenhuma chave estiver cadastrada.
 */
function pickProvider(keys) {
  const wanted = cleanText(process.env.AI_PROVIDER, 20).toLowerCase();
  if (['meta', 'openai', 'gemini'].includes(wanted) && keys[wanted]) return wanted;
  if (keys.openai) return 'openai';
  if (keys.gemini) return 'gemini';
  if (keys.meta) return 'meta';
  return null;
}

/*
 * Ordem de tentativa: AI_PROVIDER válido e com chave força UM
 * provedor só (sem fallback — quem forçou quer aquele). Sem forçar,
 * tenta na ordem padrão todos os configurados: se o primeiro recusar
 * por chave inválida, cota, modelo inexistente ou instabilidade, o
 * próximo pode salvar a aula. O erro não é mascarado: a resposta de
 * sucesso informa provider e fallbackFrom, e a de erro lista todas
 * as tentativas.
 */
function providerOrder(keys) {
  const wanted = cleanText(process.env.AI_PROVIDER, 20).toLowerCase();
  if (['meta', 'openai', 'gemini'].includes(wanted) && keys[wanted]) return [wanted];
  return ['openai', 'gemini', 'meta'].filter((name) => keys[name]);
}

/*
 * Classifica o erro do provedor sem repassar o corpo bruto (que pode
 * trazer detalhes da conta). O texto do provedor é lido só para
 * distinguir cota/faturamento de limite temporário e modelo
 * inexistente de chave inválida; nada dele volta ao navegador.
 */
function classifyProviderError(status, detailText) {
  const text = String(detailText || '').toLowerCase();
  const quota = /quota|billing|insufficient|credit|payment|exceeded your current/.test(text);
  const model = /model.*(not found|does not exist|invalid|unsupported)|invalid model|unknown model/.test(text);
  if (status === 429) return quota ? 'AI_QUOTA_EXCEEDED' : 'AI_RATE_LIMITED';
  if (status === 401) return 'AI_KEY_INVALID';
  if (status === 403) {
    if (quota) return 'AI_QUOTA_EXCEEDED';
    if (model) return 'AI_MODEL_NOT_FOUND';
    return 'AI_KEY_INVALID';
  }
  if (status === 404) return 'AI_MODEL_NOT_FOUND';
  if (status === 400) return model ? 'AI_MODEL_NOT_FOUND' : 'AI_BAD_REQUEST';
  if (status === 408 || status === 504) return 'AI_TIMEOUT';
  if (status >= 500) return 'AI_PROVIDER_UNAVAILABLE';
  return 'AI_PROVIDER_ERROR';
}

const PROVIDER_ERROR_MESSAGE = {
  AI_KEY_INVALID: 'O provedor recusou a chave de IA configurada (inválida, revogada ou sem permissão).',
  AI_QUOTA_EXCEEDED: 'A cota ou o faturamento da conta do provedor de IA acabou ou foi recusado.',
  AI_RATE_LIMITED: 'O provedor de IA limitou as chamadas agora (muitas em pouco tempo).',
  AI_MODEL_NOT_FOUND: 'O modelo de IA configurado não foi encontrado ou não está disponível para esta chave.',
  AI_BAD_REQUEST: 'O provedor de IA recusou o pedido de geração como inválido.',
  AI_PROVIDER_UNAVAILABLE: 'O provedor de IA está instável ou fora do ar agora.',
  AI_TIMEOUT: 'A IA demorou demais para responder.',
  AI_PROVIDER_ERROR: 'O provedor de IA não conseguiu gerar as perguntas agora.'
};

// Erros em que outro provedor configurado pode salvar a geração.
const FALLBACK_CODES = new Set([
  'AI_KEY_INVALID', 'AI_QUOTA_EXCEEDED', 'AI_RATE_LIMITED',
  'AI_MODEL_NOT_FOUND', 'AI_PROVIDER_UNAVAILABLE', 'AI_TIMEOUT'
]);

async function providerErrorFromResponse(provider, response, model) {
  let detail = '';
  try {
    const raw = await response.text();
    // Só campos de classificação, limitados; nunca devolvidos ao cliente.
    try {
      const parsed = JSON.parse(raw);
      const err = (parsed && (parsed.error || parsed)) || {};
      detail = [err.code, err.type, err.status, err.message]
        .filter((v) => typeof v === 'string').join(' ').slice(0, 500);
    } catch (e) {
      detail = String(raw || '').slice(0, 500);
    }
  } catch (e) { /* corpo ilegível: classifica só pelo status */ }
  return providerError(provider, response.status, detail, model);
}

/* Chamada estilo OpenAI (chat/completions), usada por OpenAI e Meta. */
async function callChatCompletions({ provider, url, apiKey, model, prompt, jsonMode, timeoutMs }) {
  const body = {
    model,
    temperature: 0.7,
    messages: [
      { role: 'system', content: 'Você gera perguntas educacionais e responde apenas com JSON válido.' },
      { role: 'user', content: prompt }
    ]
  };
  if (jsonMode) body.response_format = { type: 'json_object' };
  const response = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + apiKey
    },
    body: JSON.stringify(body)
  }, timeoutMs || MODEL_TIMEOUT_MS);
  if (!response.ok) throw await providerErrorFromResponse(provider, response, model);
  const data = await response.json();
  const text = data && data.choices && data.choices[0] && data.choices[0].message
    ? data.choices[0].message.content
    : '';
  return { provider, model, text: typeof text === 'string' ? text : '' };
}

async function callOpenAI(prompt, apiKey, timeoutMs) {
  return callChatCompletions({
    provider: 'openai',
    url: 'https://api.openai.com/v1/chat/completions',
    apiKey,
    model: cleanText(process.env.OPENAI_MODEL, 80) || 'gpt-4o-mini',
    prompt,
    jsonMode: true,
    timeoutMs
  });
}

/*
 * Meta Model API (modelos Muse): API compatível com a da OpenAI em
 * https://api.meta.ai/v1, com a chave criada em dev.meta.ai
 * (aba API keys). Modelo padrão muse-spark-1.3 (Standard: conteúdo
 * não usado para treino); MUSE_MODEL troca o modelo — por exemplo
 * muse-spark-1.3-contributor, mais barato, mas cujo conteúdo pode
 * ser usado para treino. Sem response_format: o prompt já pede JSON
 * puro e o parser abaixo valida/normaliza a resposta.
 */
async function callMeta(prompt, apiKey, timeoutMs) {
  return callChatCompletions({
    provider: 'meta',
    url: 'https://api.meta.ai/v1/chat/completions',
    apiKey,
    model: cleanText(process.env.MUSE_MODEL, 80) || 'muse-spark-1.3',
    prompt,
    jsonMode: false,
    timeoutMs
  });
}

/*
 * Modelos estáveis do Gemini, em ordem de preferência. O padrão é o
 * gemini-3.5-flash-lite (estável, barato e com faixa gratuita provável
 * para chaves novas). Modelos antigos podem sair do ar ou ficar sem
 * acesso para chaves novas (foi o que aconteceu com o gemini-2.5-flash
 * em dez/2026: HTTP 404 mesmo com chave válida), então, sem
 * GEMINI_MODEL forçado, um "modelo não encontrado" tenta os próximos
 * da lista dentro do mesmo orçamento de tempo — o 404 volta rápido,
 * então cada tentativa pode usar o tempo restante inteiro. Se
 * GEMINI_MODEL estiver definido, só ele é tentado: quem forçou um
 * modelo quer exatamente aquele, sem troca silenciosa.
 */
const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite'
];

async function callGeminiModel(prompt, apiKey, model, timeoutMs) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) + ':generateContent';
  const response = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json'
      }
    })
  }, timeoutMs || MODEL_TIMEOUT_MS);
  if (!response.ok) throw await providerErrorFromResponse('gemini', response, model);
  const data = await response.json();
  const parts = data && data.candidates && data.candidates[0] &&
    data.candidates[0].content && Array.isArray(data.candidates[0].content.parts)
    ? data.candidates[0].content.parts
    : [];
  const text = parts.map((part) => (typeof part.text === 'string' ? part.text : '')).join('');
  return { provider: 'gemini', model, text };
}

async function callGemini(prompt, apiKey, timeoutMs, preferredModel) {
  const forcedModel = cleanText(process.env.GEMINI_MODEL, 80);
  // preferredModel (reparo de qualidade) reutiliza o modelo que já
  // gerou a primeira versão, sem repetir a lista de fallback.
  const models = forcedModel
    ? [forcedModel]
    : (preferredModel ? [preferredModel] : GEMINI_MODELS);
  const budgetMs = timeoutMs || MODEL_TIMEOUT_MS;
  const deadline = Date.now() + budgetMs;
  const modelAttempts = [];
  let lastError = null;
  for (const model of models) {
    const remaining = deadline - Date.now();
    if (modelAttempts.length && remaining < 1000) break;
    try {
      const result = await callGeminiModel(
        prompt, apiKey, model, Math.max(1000, remaining)
      );
      // Não mascara a troca: quem chamou sabe qual modelo gerou e
      // quais foram recusados antes dele.
      result.modelFallbackFrom = modelAttempts;
      return result;
    } catch (err) {
      lastError = err;
      const diagnosis = diagnoseProviderFailure('gemini', err);
      modelAttempts.push(diagnosis);
      // Só "modelo não encontrado" tenta o próximo modelo; chave,
      // cota, limite e instabilidade não se resolvem trocando o nome.
      if (diagnosis.code !== 'AI_MODEL_NOT_FOUND') break;
    }
  }
  if (lastError) {
    lastError.modelAttempts = modelAttempts;
    throw lastError;
  }
  throw providerError('gemini', 404, 'model not found', models[0]);
}

function providerError(provider, status, detailText, model) {
  const err = new Error('provider error');
  err.provider = provider;
  err.providerStatus = status;
  err.code = classifyProviderError(status, detailText);
  if (model) err.model = cleanText(model, 80);
  return err;
}

/* Normaliza qualquer falha de chamada (HTTP, timeout, rede) num
   diagnóstico seguro: código, provedor e status — sem segredo. */
function diagnoseProviderFailure(provider, err) {
  const model = err && err.model ? cleanText(err.model, 80) : '';
  const withModel = (diagnosis) => (model ? { ...diagnosis, model } : diagnosis);
  if (err && err.code && PROVIDER_ERROR_MESSAGE[err.code]) {
    return withModel({ provider, code: err.code, providerStatus: err.providerStatus || null });
  }
  if (err && err.name === 'AbortError') {
    return withModel({ provider, code: 'AI_TIMEOUT', providerStatus: null });
  }
  return withModel({ provider, code: 'AI_PROVIDER_UNAVAILABLE', providerStatus: null });
}

function callProvider(provider, prompt, keys, timeoutMs, preferredModel) {
  if (provider === 'meta') return callMeta(prompt, keys.meta, timeoutMs);
  if (provider === 'openai') return callOpenAI(prompt, keys.openai, timeoutMs);
  return callGemini(prompt, keys.gemini, timeoutMs, preferredModel);
}

/* ---------------- validação/normalização ---------------- */

function parseModelJson(text) {
  if (!text) return null;
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch (err) {
    return null;
  }
}

function resolveCorrectIndex(raw, options) {
  if (Number.isInteger(raw.correctIndex) && raw.correctIndex >= 0 && raw.correctIndex < options.length) {
    return raw.correctIndex;
  }
  const answer = raw.correctAnswer;
  if (typeof answer === 'boolean') return answer ? 0 : 1;
  if (typeof answer === 'string') {
    const normalized = answer.trim().toLowerCase();
    const byText = options.findIndex((o) => o.trim().toLowerCase() === normalized);
    if (byText !== -1) return byText;
    if (normalized === 'verdadeiro' || normalized === 'true') return 0;
    if (normalized === 'falso' || normalized === 'false') return 1;
    const letter = 'abcd'.indexOf(normalized);
    if (letter !== -1 && letter < options.length) return letter;
  }
  if (Number.isInteger(answer) && answer >= 0 && answer < options.length) return answer;
  return -1;
}

/*
 * Categoria pedagógica interna: preservada quando válida (aceita
 * variações de acento/espaço e alguns rótulos em português) e
 * omitida quando ausente/inválida — partidas salvas antigas e
 * bancos de planilha/upload, que não têm categoria, seguem válidos.
 */
function normalizeCategory(rawCategory) {
  if (typeof rawCategory !== 'string') return '';
  const key = rawCategory
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (CATEGORY_IDS.has(key)) return key;
  const aliases = {
    compreensao: 'compreensao_contextualizada',
    compreensao_em_contexto: 'compreensao_contextualizada',
    forma_significado: 'forma_significado_funcao',
    associacao_forma_significado_funcao: 'forma_significado_funcao',
    aplicacao: 'aplicacao_comunicativa',
    aplicacao_em_situacao: 'aplicacao_comunicativa',
    situacoes_comunicativas: 'aplicacao_comunicativa',
    padroes: 'padroes_inferencia',
    inferencia: 'padroes_inferencia',
    descoberta_de_padroes: 'padroes_inferencia',
    verificacao: 'verificacao_explicita',
    regra_explicita: 'verificacao_explicita',
    forma_isolada: 'verificacao_explicita'
  };
  return aliases[key] || '';
}

function normalizeQuestion(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const question = cleanText(raw.question, 320);
  if (question.length < 3) return null;
  const explanation = cleanText(raw.explanation, 500);
  const category = normalizeCategory(raw.category ?? raw.categoria);
  const difficulty = validDifficulty(raw.difficulty ?? raw.dificuldade ?? raw.nivel);
  const type = raw.type === 'boolean' ? 'boolean' : 'multiple';
  const base = { question, type, explanation };
  if (category) base.category = category;
  if (difficulty) base.difficulty = difficulty;

  if (type === 'boolean') {
    const options = ['Verdadeiro', 'Falso'];
    const correctIndex = resolveCorrectIndex(raw, options);
    if (correctIndex === -1) return null;
    return { ...base, options, correctIndex };
  }

  if (!Array.isArray(raw.options)) return null;
  const options = raw.options.map((o) => cleanText(o, 140)).filter(Boolean);
  if (options.length < 3 || options.length > 4) return null;
  const unique = new Set(options.map((o) => o.toLowerCase()));
  if (unique.size !== options.length) return null;
  const correctIndex = resolveCorrectIndex(raw, options);
  if (correctIndex === -1) return null;
  return { ...base, options, correctIndex };
}

function normalizeQuestions(parsed, requestedCount) {
  const rawList = parsed && Array.isArray(parsed.questions) ? parsed.questions : [];
  const seen = new Set();
  const questions = [];
  for (const raw of rawList) {
    const q = normalizeQuestion(raw);
    if (!q) continue;
    const key = q.question.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    questions.push(q);
    if (questions.length >= requestedCount) break;
  }
  return questions;
}

/* ------------- controle de qualidade pedagógica ------------- */

/*
 * Verificação estrutural/pedagógica do conjunto gerado. Não é uma
 * verificação factual perfeita: ela detecta problemas objetivos
 * (quantidade, repetições, alternativas problemáticas, explicações
 * fracas, diversidade metodológica fora do alvo) e, se houver
 * problema importante, o handler pede UMA rodada de reparo ao
 * mesmo provedor. A correção conceitual continua dependendo da
 * autorrevisão pedida no prompt, das fontes (quando houver) e da
 * revisão do professor.
 */
function normalizedWords(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

function questionSimilarity(a, b) {
  const setA = new Set(normalizedWords(a));
  const setB = new Set(normalizedWords(b));
  if (!setA.size || !setB.size) return 0;
  let common = 0;
  for (const word of setA) if (setB.has(word)) common += 1;
  return common / Math.max(setA.size, setB.size);
}

function categoryCounts(questions) {
  const counts = {};
  for (const category of PEDAGOGICAL_CATEGORIES) counts[category.id] = 0;
  for (const q of questions) {
    if (q.category && CATEGORY_IDS.has(q.category)) counts[q.category] += 1;
  }
  return counts;
}

function difficultyCountsOf(questions) {
  const counts = { facil: 0, media: 0, dificil: 0, semNivel: 0 };
  for (const q of questions) {
    const level = validDifficulty(q.difficulty);
    if (level) counts[level] += 1;
    else counts.semNivel += 1;
  }
  return counts;
}

/*
 * Se mesmo após o reparo faltar nível em alguma questão, completa
 * pelo maior déficit em relação às contagens pedidas, para o
 * cliente sempre receber o nível de cada questão (mediação/banco).
 */
function fillMissingDifficulties(questions, input) {
  const targets = difficultyMixCounts(input.count, input.difficulties);
  const counts = difficultyCountsOf(questions);
  for (const q of questions) {
    if (validDifficulty(q.difficulty)) continue;
    let best = input.difficulties[0];
    let bestDeficit = -Infinity;
    for (const level of input.difficulties) {
      const deficit = targets[level] - counts[level];
      if (deficit > bestDeficit) { bestDeficit = deficit; best = level; }
    }
    q.difficulty = best;
    counts[best] += 1;
  }
  return questions;
}

function assessQuestions(questions, input) {
  const issues = [];
  let penalty = 0;
  const count = questions.length;
  const targets = categoryTargets(input.count);
  const counts = categoryCounts(questions);
  const difficultyTargets = difficultyMixCounts(input.count, input.difficulties);
  const difficultyCounts = difficultyCountsOf(questions);
  const categorized = Object.values(counts).reduce((sum, value) => sum + value, 0);

  if (count < input.count) {
    issues.push('foram entregues ' + count + ' perguntas válidas, mas foram pedidas ' + input.count);
    penalty += 4 + (input.count - count);
  }

  let nearDuplicates = 0;
  for (let i = 0; i < count; i += 1) {
    for (let j = i + 1; j < count; j += 1) {
      if (questionSimilarity(questions[i].question, questions[j].question) >= 0.85) {
        nearDuplicates += 1;
      }
    }
  }
  if (nearDuplicates) {
    issues.push('há ' + nearDuplicates + ' par(es) de perguntas repetidas ou quase idênticas');
    penalty += nearDuplicates * 3;
  }

  let weakExplanations = 0;
  let problematicOptions = 0;
  for (const q of questions) {
    const words = normalizedWords(q.explanation).length;
    if (!q.explanation || q.explanation.length < 25 || words < 4) weakExplanations += 1;
    const normalizedOptions = q.options.map((o) => normalizedWords(o).join(' '));
    if (new Set(normalizedOptions).size !== normalizedOptions.length) problematicOptions += 1;
    if (q.options.some((o) => /todas as (anteriores|alternativas)|nenhuma das anteriores/i.test(o))) {
      problematicOptions += 1;
    }
  }
  if (weakExplanations) {
    issues.push(weakExplanations + ' explicação(ões) ausente(s) ou fraca(s) demais para funcionar como feedback pedagógico');
    penalty += weakExplanations * 2;
  }
  if (problematicOptions) {
    issues.push('há alternativas duplicadas ou do tipo “todas/nenhuma das anteriores”');
    penalty += problematicOptions * 3;
  }

  if (count >= 8) {
    const correctPositions = new Set(questions.map((q) => q.correctIndex));
    if (correctPositions.size === 1) {
      issues.push('a resposta certa está sempre na mesma posição das alternativas');
      penalty += 3;
    }
  }

  if (count >= 4) {
    if (categorized < Math.ceil(count * 0.8)) {
      issues.push('faltam categorias pedagógicas válidas em parte das perguntas (' + categorized + ' de ' + count + ' classificadas)');
      penalty += 4;
    }
    if (counts.compreensao_contextualizada === 0) {
      issues.push('não há nenhuma pergunta de compreensão contextualizada');
      penalty += 5;
    }
    const explicitCeiling = Math.max(targets.verificacao_explicita + 1, Math.ceil(input.count * 0.2));
    if (counts.verificacao_explicita > explicitCeiling) {
      issues.push('verificação explícita dominando: ' + counts.verificacao_explicita +
        ' perguntas (alvo ' + targets.verificacao_explicita + ', teto flexível ' + explicitCeiling + ')');
      penalty += 5 + (counts.verificacao_explicita - explicitCeiling);
    }
    const presentCategories = Object.values(counts).filter((value) => value > 0).length;
    if (input.count >= 10 && presentCategories < 4) {
      issues.push('diversidade metodológica baixa: só ' + presentCategories + ' categorias presentes');
      penalty += 4;
    }
    const deviation = PEDAGOGICAL_CATEGORIES.reduce(
      (sum, category) => sum + Math.abs(counts[category.id] - targets[category.id]),
      0
    );
    const deviationLimit = Math.max(4, Math.ceil(input.count * 0.6));
    if (deviation > deviationLimit) {
      issues.push('distribuição de categorias longe do alvo pedagógico (desvio ' + deviation +
        '; alvo ' + PEDAGOGICAL_CATEGORIES.map((c) => c.id + '=' + targets[c.id]).join(', ') + ')');
      penalty += Math.ceil(deviation / 2);
    }
    // Progressão: verificação explícita concentrada no começo enfraquece
    // a exposição inicial; é um problema menor, mas entra no reparo
    // se ele já for necessário por outro motivo.
    const firstThird = Math.max(1, Math.floor(count / 3));
    const earlyExplicit = questions
      .slice(0, firstThird)
      .filter((q) => q.category === 'verificacao_explicita').length;
    if (earlyExplicit >= 2) {
      issues.push('verificação explícita concentrada logo no início, antes da exposição/compreensão');
      penalty += 2;
    }

    /* Mistura de dificuldades: quantidades exatas foram pedidas;
       desvio pequeno é tolerado, fugir muito pede reparo. Nível
       não marcado ou nível faltando conta como desvio. */
    if (difficultyCounts.semNivel > 0) {
      issues.push('faltam níveis de dificuldade válidos em ' +
        difficultyCounts.semNivel + ' pergunta(s) (campo difficulty)');
      penalty += difficultyCounts.semNivel >= 3 ? 5 : 2;
    }
    const difficultyDeviation = DIFFICULTY_LEVELS.reduce(
      (sum, level) => sum + Math.abs(difficultyCounts[level] - difficultyTargets[level]),
      0
    );
    const difficultyDeviationLimit = Math.max(2, Math.ceil(input.count * 0.3));
    if (difficultyDeviation > difficultyDeviationLimit) {
      issues.push('mistura de dificuldades longe do pedido (veio ' +
        (difficultyCountsText(difficultyCounts) || 'sem níveis') +
        '; pedido ' + difficultyCountsText(difficultyTargets) + ')');
      penalty += 5 + Math.ceil(difficultyDeviation / 2);
    }
    // Progressão: começar pelo nível mais difícil marcado, sem
    // nenhum do mais fácil marcado no primeiro terço, quebra o
    // "começa leve e endurece aos poucos".
    if (input.difficulties.length > 1 && count >= 6) {
      const easiest = input.difficulties[0];
      const hardest = input.difficulties[input.difficulties.length - 1];
      const firstLevel = validDifficulty(questions[0].difficulty);
      const earlyEasiest = questions
        .slice(0, firstThird)
        .filter((q) => validDifficulty(q.difficulty) === easiest).length;
      if (firstLevel === hardest && earlyEasiest === 0) {
        issues.push('a partida começa pelo nível mais difícil marcado, sem aquecimento nos níveis mais leves');
        penalty += 2;
      }
    }
  }

  return { issues, penalty, counts, targets, difficultyCounts, difficultyTargets };
}

function buildRepairPrompt(input, questions, assessment) {
  const targets = assessment.targets;
  const difficultyTargets = assessment.difficultyTargets ||
    difficultyMixCounts(input.count, input.difficulties);
  return [
    'Você é um revisor pedagógico de uma partida de jogo educacional. A primeira versão das perguntas reprovou no controle de qualidade pelos motivos abaixo. Devolva o conjunto COMPLETO corrigido, mantendo o que já está bom e reescrevendo o que for necessário.',
    '',
    input.topic ? 'Tema da atividade (contexto): ' + input.topic : '',
    input.content ? 'Conteúdo principal (alvo de aprendizagem): ' + input.content : '',
    'Turma/faixa etária: ' + input.grade,
    'Dificuldade (mistura escolhida pelo professor): ' +
      input.difficulties.map((level) => DIFFICULTY_NAMES[level]).join(' + ') +
      ' — exatamente ' + difficultyCountsText(difficultyTargets) + '.',
    'Quantidade de perguntas: exatamente ' + input.count,
    '',
    'Problemas detectados:',
    ...assessment.issues.map((issue) => '- ' + issue),
    '',
    'Distribuição pedagógica alvo (categorias internas, sem mostrar terminologia técnica aos estudantes):',
    ...PEDAGOGICAL_CATEGORIES.map((category) =>
      '- ' + targets[category.id] + ' de ' + input.count + ' — category "' + category.id +
      '" (' + category.label + '): ' + category.guidance + '.'),
    '',
    'Níveis de dificuldade (quantidades exatas; o nível muda demanda cognitiva, distratores e autonomia — não é só texto mais longo):',
    ...input.difficulties.map((level) =>
      '- ' + difficultyTargets[level] + ' pergunta(s) com difficulty "' + level +
      '" (' + DIFFICULTY_NAMES[level] + '): ' + DIFFICULTY_GUIDANCE[level] + '.'),
    '',
    'Exigências da versão corrigida:',
    '- Princípio norteador: o estudante não precisa saber tudo para jogar; ele também aprende jogando. Assimilação contextualizada, com exposição recorrente, associação forma-significado, descoberta de padrões, aplicação em situações e avaliação formativa.',
    '- Progressão cognitiva na ordem das perguntas: familiarização/exposição, reconhecimento, compreensão, associação/interpretação, inferência/padrões, aplicação, consolidação/transferência. Verificação explícita é minoria e preferencialmente na segunda metade. Os níveis de dificuldade também progridem: começa mais leve e endurece aos poucos, sem blocos rígidos e sem começar pelo nível mais difícil marcado.',
    '- O conteúdo-alvo aparece intencionalmente em enunciados, mini-textos, diálogos, situações, alternativas e feedbacks — nunca só como decoração.',
    '- Distratores baseados em erros e interpretações equivocadas reais; sem ambiguidade, sem alternativas absurdas ou duplicadas, sem “todas/nenhuma das anteriores”, sem repetir perguntas ou moldes.',
    '- Cada explanation é feedback breve e acessível: por que a resposta está certa, qual equívoco provável ela esclarece e como forma, significado e contexto se ligam.',
    '- Adapte as estratégias à disciplina e à natureza do conteúdo; não apenas troque palavras em modelos fixos.',
    '- Português brasileiro; se o conteúdo envolver outro idioma, textos nesse idioma e explicações em português.',
    '- Misture múltipla escolha (4 alternativas) e verdadeiro/falso, com uma única resposta defensável por pergunta.',
    '',
    'Perguntas da primeira versão (JSON):',
    JSON.stringify({ questions }),
    '',
    'Responda SOMENTE com JSON válido, sem markdown, no formato:',
    '{"questions":[{"question":"...","type":"multiple","category":"compreensao_contextualizada","difficulty":"' + input.difficulties[0] + '","options":["...","...","...","..."],"correctIndex":0,"explanation":"..."}]}',
    'category deve ser exatamente um destes valores: ' +
      PEDAGOGICAL_CATEGORIES.map((c) => '"' + c.id + '"').join(', ') + '.',
    'difficulty deve ser exatamente um dos níveis marcados (' +
      input.difficulties.map((level) => '"' + level + '"').join(', ') +
      '), nas quantidades exatas pedidas (' +
      difficultyCountsText(difficultyTargets) + ').'
  ].filter(Boolean).join('\n');
}

/* ---------------- segurança e proteção de cota ---------------- */

function headerValue(req, name) {
  const headers = (req && req.headers) || {};
  const val = headers[name] ?? headers[name.toLowerCase()] ?? headers[name.toUpperCase()];
  return Array.isArray(val) ? String(val[0] || '') : String(val || '');
}

/*
 * Proteção contra abuso cross-site: bloqueia POST vindo de outro
 * domínio (Sec-Fetch-Site: cross-site ou Origin diferente do Host).
 * Requisições same-origin e testes sem Origin continuam aceitos.
 */
function verifyRequestOrigin(req) {
  const secFetchSite = headerValue(req, 'sec-fetch-site').trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return { ok: false, reason: 'cross-site' };
  }
  const origin = headerValue(req, 'origin').trim();
  if (!origin) return { ok: true };
  if (origin === 'null') return { ok: false, reason: 'null-origin' };
  let originHost = '';
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return { ok: false, reason: 'invalid-origin' };
  }
  const forwardedHost = headerValue(req, 'x-forwarded-host').split(',')[0].trim().toLowerCase();
  const host = forwardedHost || headerValue(req, 'host').trim().toLowerCase();
  if (host && originHost !== host) {
    return { ok: false, reason: 'origin-mismatch' };
  }
  return { ok: true };
}

/*
 * Código opcional do professor (TEACHER_ACCESS_CODE): se definido nas
 * variáveis de ambiente da Vercel, exige o mesmo código no cabeçalho
 * X-Teacher-Access-Code (ou body.accessCode), comparado em tempo
 * constante via SHA-256 + timingSafeEqual. Se vazio, não exige nada.
 */
function verifyTeacherAccessCode(expectedCode, providedCode) {
  const expected = typeof expectedCode === 'string' ? expectedCode.trim() : '';
  if (!expected) return true;
  const provided = typeof providedCode === 'string' ? providedCode.trim() : '';
  if (!provided) return false;
  const hashA = createHash('sha256').update(expected, 'utf8').digest();
  const hashB = createHash('sha256').update(provided, 'utf8').digest();
  return timingSafeEqual(hashA, hashB);
}

/*
 * Rate limit leve por IP na instância (janela deslizante de 60s),
 * evitando loops acidentais ou scripts esgotando créditos da IA.
 */
function createRateLimiter({ windowMs = 60000, maxEntries = 1000 } = {}) {
  const buckets = new Map();
  return function check(ip, maxPerWindow, now = Date.now()) {
    const limit = Number(maxPerWindow);
    if (!Number.isFinite(limit) || limit <= 0) return { allowed: true, remaining: Infinity, retryAfterSec: 0 };
    const key = String(ip || 'unknown').slice(0, 120);
    const cutoff = now - windowMs;
    if (buckets.size > maxEntries) {
      for (const [k, timestamps] of buckets) {
        const fresh = timestamps.filter((t) => t > cutoff);
        if (fresh.length) buckets.set(k, fresh);
        else buckets.delete(k);
      }
      if (buckets.size > maxEntries) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== undefined) buckets.delete(oldestKey);
      }
    }
    const recent = (buckets.get(key) || []).filter((t) => t > cutoff);
    if (recent.length >= limit) {
      buckets.set(key, recent);
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      return { allowed: false, remaining: 0, retryAfterSec };
    }
    recent.push(now);
    buckets.set(key, recent);
    return { allowed: true, remaining: Math.max(0, limit - recent.length), retryAfterSec: 0 };
  };
}

function clientIpFromRequest(req) {
  const xff = headerValue(req, 'x-forwarded-for').split(',')[0].trim();
  if (xff) return xff;
  const realIp = headerValue(req, 'x-real-ip').trim();
  if (realIp) return realIp;
  return (req && req.socket && req.socket.remoteAddress) || 'local';
}

const defaultRateLimiter = createRateLimiter({ windowMs: 60000, maxEntries: 1000 });

function configuredRateLimitPerMin() {
  const raw = envKey('AI_RATE_LIMIT_PER_MIN');
  if (!raw) return 12;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 12;
}

function emitGenerationMetrics(outcome, providerName, startedAtMs) {
  try {
    const safeProvider = providerName || 'none';
    metric('ai_generation.completed', 1, { outcome, provider: safeProvider });
    metric('ai_generation.duration_ms', Math.max(0, Date.now() - startedAtMs), { outcome });
  } catch {
    // Métricas nunca interrompem a resposta ao professor.
  }
}

/* ---------------- handler ---------------- */

// Orçamento total da geração (busca + modelo + eventual reparo),
// abaixo do timeout de 75s do navegador. O reparo só acontece se
// ainda houver tempo razoável; senão, entrega o conjunto original.
const GENERATION_BUDGET_MS = 68000;
const MIN_REPAIR_TIME_MS = 8000;

export {
  verifyRequestOrigin,
  verifyTeacherAccessCode,
  createRateLimiter,
  validateInput,
  normalizeQuestions,
  assessQuestions,
  difficultyMixCounts,
  categoryTargets
};

export default async function handler(req, res) {
  const requiredAccessCode = envKey('TEACHER_ACCESS_CODE');
  if (req.method === 'GET') {
    return send(res, 200, {
      ok: true,
      aiConfigured: pickProvider(aiKeys()) !== null,
      accessCodeRequired: Boolean(requiredAccessCode)
    });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Use POST para gerar uma partida.');
  }

  const handlerStartedAt = Date.now();
  const originCheck = verifyRequestOrigin(req);
  if (!originCheck.ok) {
    emitGenerationMetrics('blocked', 'none', handlerStartedAt);
    return sendError(
      res, 403, 'FORBIDDEN_ORIGIN',
      'Pedido recusado por proteção de origem. Gere a partida diretamente pela página oficial do jogo.'
    );
  }

  let body;
  try {
    body = await readBody(req);
  } catch (err) {
    emitGenerationMetrics('invalid_input', 'none', handlerStartedAt);
    return sendError(res, 400, 'INVALID_JSON', 'O corpo da requisição não é um JSON válido.');
  }

  const providedCode = headerValue(req, 'x-teacher-access-code') ||
    (body && typeof body.accessCode === 'string' ? body.accessCode : '');
  if (!verifyTeacherAccessCode(requiredAccessCode, providedCode)) {
    emitGenerationMetrics('blocked', 'none', handlerStartedAt);
    return sendError(
      res, 401, 'ACCESS_CODE_REQUIRED',
      'Informe o código de acesso do professor configurado neste site para gerar partidas com IA.'
    );
  }

  const rateCheck = defaultRateLimiter(clientIpFromRequest(req), configuredRateLimitPerMin());
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
    emitGenerationMetrics('blocked', 'none', handlerStartedAt);
    return sendError(
      res, 429, 'RATE_LIMITED',
      'Muitas gerações em sequência neste endereço. Aguarde ' + rateCheck.retryAfterSec + 's e tente novamente.',
      { retryAfterSec: rateCheck.retryAfterSec }
    );
  }

  const { value: input, error } = validateInput(body);
  if (error) {
    emitGenerationMetrics('invalid_input', 'none', handlerStartedAt);
    return sendError(res, 400, 'INVALID_INPUT', error);
  }

  const keys = aiKeys();
  const providers = providerOrder(keys);
  let provider = providers[0] || null;
  if (!provider) {
    emitGenerationMetrics('no_key', 'none', handlerStartedAt);
    return sendError(
      res, 503, 'NO_AI_KEY',
      'Nenhuma chave de IA está configurada no servidor. Configure MODEL_API_KEY (Meta/Muse, chave criada em dev.meta.ai), OPENAI_API_KEY ou GEMINI_API_KEY nas variáveis de ambiente da Vercel e faça redeploy.'
    );
  }

  const startedAt = Date.now();
  const remainingMs = () => GENERATION_BUDGET_MS - (Date.now() - startedAt);

  const sources = await searchSources(input);
  const prompt = buildPrompt(input, sources);

  /*
   * Tentativas por provedor: sem AI_PROVIDER forçado, uma recusa por
   * chave/cota/modelo/instabilidade tenta o próximo configurado,
   * sempre dentro do orçamento total (cada tentativa recebe o tempo
   * restante dividido entre as que ainda faltam, com teto por chamada).
   * Pedido inválido (400) não tenta outro: o pedido é o mesmo.
   */
  let result = null;
  const attempts = [];
  for (let i = 0; i < providers.length; i++) {
    const candidate = providers[i];
    const left = providers.length - i;
    const slice = Math.floor(remainingMs() / left);
    try {
      result = await callProvider(
        candidate, prompt, keys,
        Math.max(5000, Math.min(MODEL_TIMEOUT_MS, slice))
      );
      provider = candidate;
      break;
    } catch (err) {
      const diagnosis = diagnoseProviderFailure(candidate, err);
      // Gemini sem modelo forçado pode ter tentado vários modelos:
      // cada tentativa entra no diagnóstico, com o nome do modelo.
      if (err && Array.isArray(err.modelAttempts) && err.modelAttempts.length) {
        attempts.push(...err.modelAttempts);
      } else {
        attempts.push(diagnosis);
      }
      const canFallback = FALLBACK_CODES.has(diagnosis.code) &&
        i < providers.length - 1 && remainingMs() >= MIN_REPAIR_TIME_MS;
      if (!canFallback) break;
    }
  }
  if (!result) {
    const first = attempts[0] || { provider, code: 'AI_PROVIDER_ERROR', providerStatus: null };
    const httpStatus = first.code === 'AI_TIMEOUT' ? 504 : 502;
    emitGenerationMetrics('provider_error', first.provider, handlerStartedAt);
    // Diagnóstico seguro: código, provedor e status de cada tentativa.
    // Sem chave, sem corpo bruto do provedor, sem detalhe da conta.
    return sendError(
      res, httpStatus, first.code,
      PROVIDER_ERROR_MESSAGE[first.code] || PROVIDER_ERROR_MESSAGE.AI_PROVIDER_ERROR,
      {
        provider: first.provider,
        providerStatus: first.providerStatus,
        model: first.model || null,
        attempts
      }
    );
  }

  let questions = normalizeQuestions(parseModelJson(result.text), input.count);
  const minimum = Math.max(4, Math.ceil(input.count / 2));
  let assessment = assessQuestions(questions, input);
  let repaired = false;

  /*
   * Controle de qualidade: uma única rodada de reparo, só quando há
   * problema objetivo importante (conjunto incompleto, diversidade
   * muito fora do alvo, repetições, explicações fracas etc.) e tempo
   * suficiente. Se o reparo falhar ou não melhorar, fica o conjunto
   * original válido — o reparo nunca derruba uma partida jogável.
   */
  const needsRepair = questions.length < minimum || assessment.penalty >= 5;
  if (needsRepair && remainingMs() >= MIN_REPAIR_TIME_MS) {
    try {
      const repairResult = await callProvider(
        provider,
        buildRepairPrompt(input, questions, assessment),
        keys,
        Math.max(5000, Math.min(MODEL_TIMEOUT_MS, remainingMs())),
        result.model
      );
      const repairedQuestions = normalizeQuestions(
        parseModelJson(repairResult.text), input.count
      );
      const repairedAssessment = assessQuestions(repairedQuestions, input);
      const improves =
        repairedQuestions.length >= minimum &&
        (questions.length < minimum ||
          repairedAssessment.penalty < assessment.penalty ||
          (repairedAssessment.penalty === assessment.penalty &&
            repairedQuestions.length > questions.length));
      if (improves) {
        questions = repairedQuestions;
        assessment = repairedAssessment;
        repaired = true;
      }
    } catch (err) {
      // Reparo é opcional: mantém o conjunto original.
    }
  }

  if (questions.length < minimum) {
    emitGenerationMetrics('provider_error', result.provider, handlerStartedAt);
    return sendError(
      res, 502, 'AI_BAD_RESPONSE',
      'A IA devolveu perguntas incompletas para esta atividade. Tente deixar o tema ou o conteúdo um pouco mais específico, ou gere de novo.'
    );
  }

  fillMissingDifficulties(questions, input);
  assessment = assessQuestions(questions, input);
  emitGenerationMetrics(repaired ? 'repaired' : 'success', result.provider, handlerStartedAt);

  return send(res, 200, {
    ok: true,
    topic: input.topic,
    content: input.content,
    title: lessonTitle(input.topic, input.content),
    grade: input.grade,
    difficulty: input.difficulty,
    difficulties: input.difficulties,
    provider: result.provider,
    model: result.model || null,
    // Se o primeiro provedor recusou e outro gerou, diz quais foram —
    // o dono precisa saber que há uma chave/cota para corrigir.
    fallbackFrom: attempts,
    // Idem para modelo do Gemini: se o padrão não existia para a
    // chave e outro modelo gerou, a partida avisa qual foi usado.
    modelFallbackFrom: Array.isArray(result.modelFallbackFrom)
      ? result.modelFallbackFrom : [],
    searched: sources.length > 0,
    // Metadados para o professor/sistema (não aparecem ao estudante
    // durante a partida): se houve reparo e como ficou a diversidade.
    quality: {
      repaired,
      categories: assessment.counts,
      categoryTargets: assessment.targets,
      difficulties: assessment.difficultyCounts,
      difficultyTargets: assessment.difficultyTargets
    },
    // Só devolve fontes reais da busca; nunca URLs inventadas pelo modelo.
    sources: sources.map(({ title, url }) => ({ title, url })),
    questions
  });
}
