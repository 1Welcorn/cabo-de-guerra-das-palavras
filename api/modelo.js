// Função serverless da Vercel: hospeda o modelo de planilha formatado.
//
// GET /api/modelo devolve o mesmo .xlsx do botão "Baixar modelo de
// planilha" (gerado em memória a partir de ../modelo-planilha.js, a
// fonte única do modelo — nenhum binário no repositório), mas com o
// nome padrão "Banco de Perguntas — Cabo de Guerra das Palavras.xlsx".
//
// É esse endereço público que o botão "Criar uma planilha nova" abre
// no visualizador do Google (docs.google.com/viewer?url=.../api/modelo).
// Ao escolher "Abrir com Planilhas Google" lá, a cópia fica salva no
// Drive da conta logada, já nomeada e com a estrutura pronta para
// popular — sem login no jogo e sem Google Cloud/OAuth.
//
// O Content-Disposition é "inline" (não "attachment") para o
// visualizador conseguir buscar e exibir o arquivo, e o filename*
// em UTF-8 carrega o nome padrão com acentos e travessão.

import { createHash } from 'node:crypto';
// modelo-planilha.js é um script clássico compartilhado com o
// navegador (para o app também abrir via file:// e offline); ele
// publica a API em globalThis.CaboTemplateModel.
import '../modelo-planilha.js';

const {
  TEMPLATE_DEFAULT_FILENAME,
  buildTemplateWorkbookBytes
} = globalThis.CaboTemplateModel;

const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Geração determinística: gera uma vez por instância e reaproveita.
let cachedBody = null;
let cachedEtag = null;

function templateBody() {
  if (!cachedBody) {
    cachedBody = Buffer.from(buildTemplateWorkbookBytes());
    cachedEtag = '"' + createHash('sha256').update(cachedBody).digest('hex') + '"';
  }
  return cachedBody;
}

// RFC 5987: filename* com UTF-8 percent-encoded (inclui ' ( ) * !,
// que encodeURIComponent deixaria passar).
function contentDisposition(filename) {
  const fallback = filename
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '-')
    .replace(/"/g, '');
  const encoded = encodeURIComponent(filename)
    .replace(/['()*!]/g, (ch) => '%' + ch.charCodeAt(0).toString(16).toUpperCase());
  return 'inline; filename="' + fallback + '"; filename*=UTF-8\'\'' + encoded;
}

function sendJsonError(res, status, code, message) {
  const payload = JSON.stringify({ ok: false, error: { code, message } });
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  res.end(payload);
}

export default function handler(req, res) {
  const method = String((req && req.method) || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return sendJsonError(
      res, 405, 'METHOD_NOT_ALLOWED',
      'Use GET para baixar o modelo de planilha.'
    );
  }

  const body = templateBody();

  res.statusCode = 200;
  res.setHeader('Content-Type', XLSX_CONTENT_TYPE);
  res.setHeader('Content-Disposition', contentDisposition(TEMPLATE_DEFAULT_FILENAME));
  res.setHeader('Content-Length', body.length);
  // Modelo muda raramente; cache público de 1 hora é suficiente e
  // evita servir modelo velho por muito tempo após uma atualização.
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  res.setHeader('ETag', cachedEtag);
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const ifNoneMatch = req && req.headers &&
    (req.headers['if-none-match'] || req.headers['If-None-Match']);
  if (ifNoneMatch && String(ifNoneMatch).split(',').map((tag) => tag.trim()).includes(cachedEtag)) {
    res.statusCode = 304;
    if (typeof res.removeHeader === 'function') res.removeHeader('Content-Length');
    return res.end();
  }

  if (method === 'HEAD') return res.end();
  return res.end(body);
}
