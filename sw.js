'use strict';

/*
 * Service worker do Cabo de Guerra das Palavras.
 *
 * Para publicar uma atualização do app, incremente CACHE_VERSION E a
 * versão (?v=...) dos assets no index.html, sempre juntas: HTML, CSS
 * e JS precisam ser da mesma versão. Misturar HTML novo com CSS/JS
 * antigos já produziu um visual híbrido (fundo claro com arena nova).
 *
 * Estratégia (anti-mistura):
 * - instalação: precache do app shell com URLs versionadas;
 * - navegação: network-first, fallback para o index em cache (offline);
 * - arquivos do próprio site (CSS/JS/ícone/manifesto/CSV):
 *   network-first — online, sempre a versão que o servidor entrega
 *   junto com o HTML; offline, fallback para o cache com match EXATO
 *   da URL (sem ignoreSearch: CSS de outra versão nunca é servido
 *   para um HTML novo);
 * - ativação: apaga todos os caches de versões anteriores;
 * - NUNCA cacheia /api/* (generate, modelo) nem respostas de outros domínios
 *   (Google Sheets). O banco baixado da planilha é salvo explicitamente
 *   pelo app em localStorage, não aqui.
 */
const CACHE_VERSION = 'v36-cabeca-rigida-hd-1';
const CACHE_NAME = 'cabo-de-guerra-' + CACHE_VERSION;
const APP_SHELL = [
  './',
  'index.html',
  'styles.css?v=' + CACHE_VERSION,
  'app.js?v=' + CACHE_VERSION,
  'modelo-planilha.js?v=' + CACHE_VERSION,
  'assets/arena-hd.js?v=' + CACHE_VERSION,
  'assets/arena-3d.js?v=' + CACHE_VERSION,
  'assets/arena/stadium.webp',
  'assets/characters/classico-blue.webp',
  'assets/characters/classico-red.webp',
  'manifest.webmanifest?v=' + CACHE_VERSION,
  'icon.svg?v=' + CACHE_VERSION,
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
        .catch(() => caches.match('index.html')
          .then((cached) => cached || caches.match('./')))
    );
    return;
  }

  // Network-first com fallback exato: online nunca serve asset de
  // versão antiga; offline serve só a URL idêntica à pedida (a
  // versionada que o HTML em cache referencia e que foi precacheada).
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        }
        return caches.match(request).then((cached) => cached || response);
      })
      .catch(() => caches.match(request).then((cached) => {
        if (cached) return cached;
        throw new Error('offline e sem cache para ' + url.pathname);
      }))
  );
});
