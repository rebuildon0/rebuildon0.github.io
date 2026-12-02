/* TECTRA ブラウザ版：画面からの /api/* を、この PC のブラウザ内の計算エンジンへ渡す。
   ほかの通信（画面のファイル・ライブラリ）は通常どおり。データを外へ送らない。 */
'use strict';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin || !u.pathname.startsWith('/api/')) return;
  e.respondWith(forward(e, u));
});

async function pickClient(e) {
  if (e.clientId) {
    const c = await self.clients.get(e.clientId);
    if (c) return c;
  }
  const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: false });
  return all.find(c => c.frameType === 'top-level' && c.visibilityState === 'visible') || all.find(c => c.frameType === 'top-level') || all[0];
}

async function forward(e, u) {
  const client = await pickClient(e);
  if (!client) return new Response('TECTRA の画面が開いていません。ページを開き直してください。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const method = e.request.method;
  const body = method === 'GET' || method === 'HEAD' ? null : await e.request.arrayBuffer();
  const headers = [];
  e.request.headers.forEach((v, k) => headers.push([k, v]));
  const ch = new MessageChannel();
  const answer = new Promise(res => { ch.port1.onmessage = ev => res(ev.data); });
  client.postMessage({ type: 'tectra-api', method, url: u.pathname + u.search, headers, body }, body ? [ch.port2, body] : [ch.port2]);
  const r = await answer;
  if (!r || r.error) {
    return new Response(JSON.stringify({ error: (r && r.error) || 'TECTRA の計算エンジンが応答しません' }),
      { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
  const noBody = [101, 204, 205, 304].includes(r.status);
  return new Response(noBody ? null : r.body, { status: r.status, headers: r.headers });
}
