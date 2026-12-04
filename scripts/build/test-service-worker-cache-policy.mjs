#!/usr/bin/env node

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const PROJECT_ROOT = path.resolve(path.dirname(SCRIPT_PATH), '..', '..');
const listeners = new Map();
let lastFetchRequest = null;
let networkResponse = new Response('ok');
const imageEntries = new Map();
const imageCache = {
  match: async (key) => imageEntries.get(key)?.clone(),
  put: async (key, response) => imageEntries.set(key, response),
  keys: async () => []
};

const workerGlobal = {
  location: { href: 'https://lufel.net/sw.js?h=test-worker-hash' },
  addEventListener(type, handler) {
    listeners.set(type, handler);
  }
};

const context = vm.createContext({
  self: workerGlobal,
  location: { origin: 'https://lufel.net' },
  URL,
  Request,
  Response,
  Map,
  Promise,
  console,
  setTimeout,
  clearTimeout,
  caches: {
    open: async () => imageCache,
    keys: async () => []
  },
  fetch: async (request) => {
    lastFetchRequest = request;
    return networkResponse.clone();
  }
});

vm.runInContext(fs.readFileSync(path.join(PROJECT_ROOT, 'sw.js'), 'utf8'), context);
const fetchHandler = listeners.get('fetch');
assert.equal(typeof fetchHandler, 'function');

function dispatch(url, background = []) {
  let responsePromise;
  fetchHandler({
    request: new Request(url),
    respondWith(value) {
      responsePromise = Promise.resolve(value);
    },
    waitUntil(promise) { background.push(promise); }
  });
  return responsePromise;
}

assert.equal(
  dispatch('https://lufel.net/assets/css/default/common.css?h=0123456789abcdef'),
  undefined,
  'Content-hashed CSS must bypass service-worker revalidation'
);
assert.equal(
  dispatch('https://lufel.net/assets/js/nav.js?h=0123456789abcdef'),
  undefined,
  'Content-hashed JS must bypass service-worker revalidation'
);
assert.equal(
  dispatch('https://lufel.net/data/character_info.js?h=0123456789abcdef'),
  undefined,
  'Content-hashed data must bypass service-worker revalidation'
);

const legacyResponse = dispatch('https://lufel.net/assets/js/nav.js?v=5.0.6');
assert.ok(legacyResponse instanceof Promise, 'Legacy version URLs must still be revalidated');
await legacyResponse;
assert.equal(lastFetchRequest.cache, 'no-cache');

assert.equal(
  dispatch('https://lufel.net/kr/character/'),
  undefined,
  'HTML navigation must remain browser-managed'
);

console.log('Verified content-hashed assets bypass SW revalidation.');
console.log('Verified legacy versioned assets retain the no-cache fallback.');

function markBasic(response) {
  Object.defineProperty(response, 'type', { value: 'basic' });
  const clone = response.clone.bind(response);
  response.clone = () => markBasic(clone());
  return response;
}

function imageResponse(body, contentType = 'image/webp') {
  return markBasic(new Response(body, { headers: { 'Content-Type': contentType } }));
}

const imageUrl = 'https://lufel.net/assets/img/example.webp';
imageEntries.set(imageUrl, imageResponse('broken bytes'));
networkResponse = imageResponse('fresh bytes');
const background = [];
const repaired = await dispatch(imageUrl + '?v=old&__lufel_img_retry=1', background);
assert.equal(await repaired.text(), 'fresh bytes');
assert.equal(lastFetchRequest.cache, 'reload');
await Promise.all(background);
assert.deepEqual([...imageEntries.keys()], [imageUrl]);
lastFetchRequest = null;
assert.equal(await (await dispatch(imageUrl)).text(), 'fresh bytes');
assert.equal(lastFetchRequest, null, 'A repaired cache entry should still be a cache hit');

const invalidUrl = 'https://lufel.net/assets/img/invalid.webp';
imageEntries.set(invalidUrl, imageResponse('<html>unexpected</html>', 'text/html'));
networkResponse = imageResponse('real image');
const recovery = [];
assert.equal(await (await dispatch(invalidUrl, recovery)).text(), 'real image');
await Promise.all(recovery);
assert.equal(lastFetchRequest.cache, 'no-cache');
lastFetchRequest = null;
assert.equal(await (await dispatch(invalidUrl)).text(), 'real image');
assert.equal(lastFetchRequest, null, 'A fresh network fill must not immediately revalidate');
networkResponse = imageResponse('<html>unexpected</html>', 'text/html');
const failed = [];
await dispatch(imageUrl + '?__lufel_img_retry=2', failed);
await Promise.all(failed);
assert.equal(await imageEntries.get(imageUrl).text(), 'fresh bytes');
console.log('Verified image retries bypass stale cache, repair the original key, and reject non-image cache entries.');
