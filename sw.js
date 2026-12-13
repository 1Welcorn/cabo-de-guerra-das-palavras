'use strict';

/*
 * Service worker do Cabo de Guerra das Palavras.
 *
 * Para publicar uma atualização do app, incremente CACHE_VERSION.
 * Estratégia:
 * - instalação: precache do app shell (HTML, CSS, JS — incluindo
 *   modelo-planilha.js, a fonte única do modelo .xlsx formatado —,
 *   manifesto, ícone e modelo CSV alternativo);
 * - navegação: network-first, com fallback para o index em cache (abre offline);
 * - arquivos do próprio site: cache-first com atualização em segundo plano
 *   (stale-while-revalidate);
 * - NUNCA cacheia /api/* (generate, modelo) nem respostas de outros domínios
 *   (Google Sheets). O banco baixado da planilha é salvo explicitamente
 *   pelo app em localStorage, não aqui.
 */
const CACHE_VERSION = 'v12-assimilacao-contextualizada-1';
const CACHE_NAME = 'cabo-de-guerra-' + CACHE_VERSION;
const APP_SHELL = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'modelo-planilha.js',
  'manifest.webmanifest',
  'icon.svg',
  'modelo-banco-perguntas.csv'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // APIs do próprio site (IA, modelo) e qualquer outro domínio
  // (incl. Google Sheets e o visualizador do Google): sempre rede, sem cache.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('index.html', { ignoreSearch: true })
          .then((cached) => cached || caches.match('./', { ignoreSearch: true })))
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
