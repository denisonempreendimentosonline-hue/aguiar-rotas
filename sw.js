// Cache antigo da Rota (quando ela ficava na raiz). Agora a Rota tem o próprio em rota/sw.js.
// Este arquivo só limpa o cache velho e se desliga.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>{const m=/^aguiar-v(\d+)$/.exec(x);return m&&+m[1]<=21}).map(x=>caches.delete(x)))).then(()=>self.registration.unregister()))});
