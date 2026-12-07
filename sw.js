// Service worker: rede primeiro, cache como reserva (funciona sem internet e atualiza sozinho ao subir arquivos novos)
const V = 'confinamento-v3';
const SHELL = ['./', 'manejo', 'gestao', 'index.html', 'operacional.js', 'simulacao.js', 'suporte.js', 'vet.js', '/manifest-manejo.json', '/manifest-gestao.json', '/icons/icon-192.png', '/icons/icon-512.png',
  // módulos do Firebase: guardados na instalação para o app abrir sem internet logo na primeira vez
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js', 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js', 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  // mesma origem + módulos do Firebase (gstatic) ficam em cache para abrir sem internet
  if (u.origin !== location.origin && u.hostname !== 'www.gstatic.com') return;
  // rede primeiro, mas com limite de tempo: com internet fraca (fazenda) usa a cópia guardada em vez de travar em tela branca
  const rede = fetch(e.request, e.request.mode === 'navigate' ? { cache: 'no-store' } : undefined)
    .then(r => {
      if (r && r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); }
      return r;
    });
  const limite = new Promise((_, no) => setTimeout(() => no(new Error('lento')), 4000));
  e.respondWith(
    caches.match(e.request).then(guard =>
      guard
        ? Promise.race([rede, limite]).catch(() => guard)
        : rede.catch(() => caches.match('index.html'))
    )
  );
});
