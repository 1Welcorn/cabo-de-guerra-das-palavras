// Função serverless da Vercel: gera as perguntas do jogo.
//
// Como funciona:
// 1. (Opcional) Se houver TAVILY_API_KEY ou BRAVE_SEARCH_API_KEY, busca
//    fontes sobre o tema e o conteúdo principal na web e passa
//    trechos + URLs para o modelo. O tema é o cenário da lição; o
//    conteúdo é o alvo principal de aprendizagem, trabalhado por
//    assimilação contextualizada (significado/uso em contexto, com
//    prática de forma apenas como consolidação minoritária).
//    Sem chave de busca, o modelo gera a partir do próprio conhecimento
//    e "sources" volta vazio — nenhuma URL é inventada.
// 2. Gera as perguntas com um provedor de IA: Meta/Muse
//    (MODEL_API_KEY, ou o alias META_API_KEY), OpenAI (OPENAI_API_KEY)
//    ou Gemini (GEMINI_API_KEY). Sem AI_PROVIDER, a ordem padrão é
//    OpenAI -> Gemini -> Meta, para não mudar o comportamento de quem
//    já tinha chave antiga cadastrada; AI_PROVIDER=meta|openai|gemini
//    força a escolha entre as chaves cadastradas.
// 3. Valida e normaliza o JSON do modelo antes de devolver ao navegador.
//
// As chaves ficam só no servidor (variáveis de ambiente da Vercel) e
// nunca são enviadas ao cliente. Sem nenhuma chave de IA, responde
// 503 com código NO_AI_KEY e o frontend explica o motivo e oferece
// o modo demonstração/banco offline. GET devolve apenas
// { aiConfigured: boolean } para o frontend avisar antes do clique,
// sem revelar chave nem provedor.

const SEARCH_TIMEOUT_MS = 12000;
const MODEL_TIMEOUT_MS = 45000;

const DIFFICULTY_LABEL = {
  facil: 'fácil (perguntas diretas, vocabulário simples)',
  media: 'média (exige atenção e um pouco de raciocínio)',
  dificil: 'difícil (desafiadora, mas justa para a turma indicada)'
};

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function sendError(res, status, code, message) {
  send(res, status, { ok: false, error: { code, message } });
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
  const difficulty = ['facil', 'media', 'dificil'].includes(body.difficulty) ? body.difficulty : 'media';

  const count = Number(body.count ?? 10);
  if (!Number.isInteger(count) || count < 4 || count > 20) {
    return { error: 'O número de perguntas deve ser um inteiro entre 4 e 20.' };
  }

  const timePerRound = Number(body.timePerRound ?? 30);
  if (!Number.isFinite(timePerRound) || timePerRound < 10 || timePerRound > 120) {
    return { error: 'O tempo por rodada deve ficar entre 10 e 120 segundos.' };
  }

  return { value: { topic, content, grade, difficulty, count, timePerRound } };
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
  const lines = [
    'Você é um professor criando perguntas para um jogo educacional de cabo de guerra em sala de aula.',
    ''
  ];

  if (input.topic) lines.push('Tema da atividade (cenário/contexto da lição): ' + input.topic);
  if (input.content) {
    lines.push('Conteúdo principal (alvo principal de aprendizagem): ' + input.content);
  }
  lines.push(
    'Turma/faixa etária: ' + input.grade,
    'Dificuldade: ' + DIFFICULTY_LABEL[input.difficulty],
    'Quantidade de perguntas: exatamente ' + input.count,
    '',
    'Regras:',
    '- Escreva em português brasileiro. Se o tema ou o conteúdo envolver aprender outro idioma (ex.: animais em inglês ou Present Perfect), as palavras/perguntas podem estar nesse idioma, mas as explicações devem ficar em português.',
    '- Misture os tipos: cerca de ' + booleanCount + ' perguntas de verdadeiro ou falso (type "boolean") e o restante de múltipla escolha (type "multiple") com exatamente 4 alternativas.',
    '- Cada pergunta deve ter uma única resposta correta, alternativas plausíveis (sem pegadinhas injustas) e linguagem adequada à turma.',
    '- Não repita perguntas nem o mesmo fato/exemplo duas vezes.',
    '- A explicação (explanation) deve ser curta (1 ou 2 frases), ensinar o conteúdo e poder ser lida em voz alta para a turma.',
    '- Não invente fatos: se não tiver certeza de algo, escolha outro aspecto seguro do tema/conteúdo.'
  );

  if (input.content) {
    const minContentQuestions = Math.ceil(input.count * 0.75);
    const maxOtherQuestions = input.count - minContentQuestions;
    // Forma isolada é consolidação, não o método: no máximo cerca de
    // 1/4 da partida (10 perguntas -> no máximo 2 só de forma).
    const maxFormOnlyQuestions = Math.max(1, Math.floor(input.count / 4));
    const minMeaningUseQuestions = Math.max(
      1,
      minContentQuestions - maxFormOnlyQuestions
    );
    lines.push(
      '',
      'Prioridade pedagógica obrigatória — assimilação contextualizada:',
      '- O conteúdo principal é o alvo da lição: pelo menos ' + minContentQuestions + ' das ' + input.count +
        ' perguntas devem avaliar diretamente esse conteúdo. Para acertar, o aluno precisa compreender/aplicar o conteúdo — não apenas lembrar um fato do cenário.',
      '- O conteúdo deve ser aprendido por assimilação contextualizada: exposição e uso em situações significativas, com práticas variadas de significado e uso. Não reduza a lição a decorar uma regra, definição, fórmula ou forma isolada.',
      '- Organize as perguntas, na ordem do JSON, como uma mini-sequência de aprendizagem com dificuldade crescente suave: (1) exposição/compreensão em contexto — mini-situações e frases/exemplos completos e corretos para entender o que o conteúdo comunica ou como ele funciona; (2) percepção/contraste (noticing) — o que muda no significado, nas pistas do contexto ou no resultado quando o conteúdo muda; (3) uso guiado — aplicar o conteúdo em situações novas e significativas; (4) só então alguma prática de forma, preferencialmente na segunda metade, como consolidação.',
      '- Limite de forma isolada: no máximo ' + maxFormOnlyQuestions + ' das ' + input.count +
        ' perguntas podem ser só de forma/erro isolado (por exemplo, escolher apenas entre has/have + particípio, corrigir um erro gramatical solto, repetir uma definição ou aplicar uma fórmula sem situação). Essas perguntas são bem-vindas como parte da prática, mas não podem dominar nem ser a única metodologia.',
      '- Maioria de significado/uso: pelo menos ' + minMeaningUseQuestions + ' das perguntas de conteúdo devem ser tarefas contextualizadas de significado/uso, em que entender a situação e a intenção é necessário para acertar — não basta reconhecer a forma correta.',
      '- Varie as tarefas dentro de múltipla escolha e verdadeiro/falso, conforme o conteúdo pedir: interpretar o que uma frase/situação comunica; escolher a frase/exemplo adequado para uma situação ou objetivo; completar um diálogo ou mini-texto com a opção que faz sentido no contexto; relacionar uma ideia ao exemplo certo; identificar a pista/marcador de contexto; julgar verdadeiro/falso sobre o significado de uma frase; escolher uma continuação coerente; transformar uma ideia escolhendo entre frases/exemplos completos; aplicar o conceito numa situação nova.',
      '- Se o conteúdo for gramatical (como Present Perfect), trabalhe primeiro o significado e o uso em contexto — por exemplo, experiência de vida, resultado presente, ação recente e período não terminado, com ever/never/already/yet/just/for/since quando pertinentes — e não só a morfologia (have/has + particípio). Para outros conteúdos (vocabulário, frações, ciências etc.), use exemplos e contraexemplos significativos e aplicação em situações, não só definição/fórmula isolada.',
      '- As alternativas erradas devem incluir distratores de significado: opções possíveis na forma, mas inadequadas à situação, à intenção ou às pistas do contexto, para o aluno precisar entender o contexto. Também pode haver erros típicos de forma/conceito (como “has went” ou uma concepção equivocada frequente), sem transformar todos os distratores em erro de forma.',
      '- Cada explicação deve conectar forma + significado + contexto em 1 ou 2 frases: o que a frase/exemplo comunica naquela situação e por que esse conteúdo/estrutura serve para isso. Mesmo numa pergunta de forma, explique também o sentido, não só a regra.',
      '- Evite repetir o mesmo molde (por exemplo, várias lacunas idênticas só trocando o verbo ou o número). Varie sujeitos, situações e tipos de tarefa, mas reaproveite vocabulário, personagens/situações e ideias ao longo da partida para criar familiaridade e favorecer a assimilação.'
    );
    if (input.topic) {
      lines.push(
        '- Use o tema como cenário: situações, vocabulário e exemplos do tema devem servir para praticar o conteúdo principal. Não transforme a partida num quiz de fatos sobre o tema com o conteúdo apenas enfeitando as frases.',
        '- No máximo ' + maxOtherQuestions + ' pergunta(s) pode(m) avaliar principalmente um fato do tema; mesmo essa(s), quando possível, deve(m) reforçar o conteúdo principal na formulação ou na explicação.'
      );
    } else {
      lines.push(
        '- Nenhum tema foi informado: use contextos variados, familiares e adequados à turma para praticar o conteúdo principal, sem depender de um único cenário.'
      );
    }
  } else if (input.topic) {
    lines.push(
      '- Como nenhum conteúdo principal separado foi informado, avalie a compreensão do tema da atividade, variando aspectos e exemplos em vez de repetir o mesmo fato.'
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
    '{"questions":[{"question":"...","type":"multiple","options":["...","...","...","..."],"correctIndex":0,"explanation":"..."},' +
      '{"question":"...","type":"boolean","options":["Verdadeiro","Falso"],"correctIndex":0,"explanation":"..."}]}',
    'correctIndex é o índice (começando em 0) da alternativa correta em options.'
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

/* Chamada estilo OpenAI (chat/completions), usada por OpenAI e Meta. */
async function callChatCompletions({ provider, url, apiKey, model, prompt, jsonMode }) {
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
  }, MODEL_TIMEOUT_MS);
  if (!response.ok) throw providerError(response.status);
  const data = await response.json();
  const text = data && data.choices && data.choices[0] && data.choices[0].message
    ? data.choices[0].message.content
    : '';
  return { provider, model, text: typeof text === 'string' ? text : '' };
}

async function callOpenAI(prompt, apiKey) {
  return callChatCompletions({
    provider: 'openai',
    url: 'https://api.openai.com/v1/chat/completions',
    apiKey,
    model: cleanText(process.env.OPENAI_MODEL, 80) || 'gpt-4o-mini',
    prompt,
    jsonMode: true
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
async function callMeta(prompt, apiKey) {
  return callChatCompletions({
    provider: 'meta',
    url: 'https://api.meta.ai/v1/chat/completions',
    apiKey,
    model: cleanText(process.env.MUSE_MODEL, 80) || 'muse-spark-1.3',
    prompt,
    jsonMode: false
  });
}

async function callGemini(prompt, apiKey) {
  const model = cleanText(process.env.GEMINI_MODEL, 80) || 'gemini-2.5-flash';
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
  }, MODEL_TIMEOUT_MS);
  if (!response.ok) throw providerError(response.status);
  const data = await response.json();
  const parts = data && data.candidates && data.candidates[0] &&
    data.candidates[0].content && Array.isArray(data.candidates[0].content.parts)
    ? data.candidates[0].content.parts
    : [];
  const text = parts.map((p) => (typeof p.text === 'string' ? p.text : '')).join('');
  return { provider: 'gemini', model, text };
}

function providerError(status) {
  const err = new Error('provider error');
  err.providerStatus = status;
  return err;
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

function normalizeQuestion(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const question = cleanText(raw.question, 320);
  if (question.length < 3) return null;
  const explanation = cleanText(raw.explanation, 500);
  const type = raw.type === 'boolean' ? 'boolean' : 'multiple';

  if (type === 'boolean') {
    const options = ['Verdadeiro', 'Falso'];
    const correctIndex = resolveCorrectIndex(raw, options);
    if (correctIndex === -1) return null;
    return { question, type, options, correctIndex, explanation };
  }

  if (!Array.isArray(raw.options)) return null;
  const options = raw.options.map((o) => cleanText(o, 140)).filter(Boolean);
  if (options.length < 3 || options.length > 4) return null;
  const unique = new Set(options.map((o) => o.toLowerCase()));
  if (unique.size !== options.length) return null;
  const correctIndex = resolveCorrectIndex(raw, options);
  if (correctIndex === -1) return null;
  return { question, type, options, correctIndex, explanation };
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

/* ---------------- handler ---------------- */

export default async function handler(req, res) {
  if (req.method === 'GET') {
    return send(res, 200, {
      ok: true,
      aiConfigured: pickProvider(aiKeys()) !== null
    });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Use POST para gerar uma partida.');
  }

  let body;
  try {
    body = await readBody(req);
  } catch (err) {
    return sendError(res, 400, 'INVALID_JSON', 'O corpo da requisição não é um JSON válido.');
  }

  const { value: input, error } = validateInput(body);
  if (error) return sendError(res, 400, 'INVALID_INPUT', error);

  const keys = aiKeys();
  const provider = pickProvider(keys);
  if (!provider) {
    return sendError(
      res, 503, 'NO_AI_KEY',
      'Nenhuma chave de IA está configurada no servidor. Configure MODEL_API_KEY (Meta/Muse, chave criada em dev.meta.ai), OPENAI_API_KEY ou GEMINI_API_KEY nas variáveis de ambiente da Vercel e faça redeploy.'
    );
  }

  const sources = await searchSources(input);
  const prompt = buildPrompt(input, sources);

  let result;
  try {
    result = provider === 'meta'
      ? await callMeta(prompt, keys.meta)
      : provider === 'openai'
        ? await callOpenAI(prompt, keys.openai)
        : await callGemini(prompt, keys.gemini);
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return sendError(res, 504, 'AI_TIMEOUT', 'A IA demorou demais para responder. Tente de novo em instantes.');
    }
    // Mensagem segura: sem detalhes internos nem chaves.
    return sendError(
      res, 502, 'AI_PROVIDER_ERROR',
      'O provedor de IA não conseguiu gerar as perguntas agora. Confira se a chave e o modelo configurados estão corretos e tente de novo.'
    );
  }

  const questions = normalizeQuestions(parseModelJson(result.text), input.count);
  const minimum = Math.max(4, Math.ceil(input.count / 2));
  if (questions.length < minimum) {
    return sendError(
      res, 502, 'AI_BAD_RESPONSE',
      'A IA devolveu perguntas incompletas para esta atividade. Tente deixar o tema ou o conteúdo um pouco mais específico, ou gere de novo.'
    );
  }

  return send(res, 200, {
    ok: true,
    topic: input.topic,
    content: input.content,
    title: lessonTitle(input.topic, input.content),
    grade: input.grade,
    difficulty: input.difficulty,
    provider: result.provider,
    searched: sources.length > 0,
    // Só devolve fontes reais da busca; nunca URLs inventadas pelo modelo.
    sources: sources.map(({ title, url }) => ({ title, url })),
    questions
  });
}
