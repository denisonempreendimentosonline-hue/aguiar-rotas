const C='aguiar-v49';const ARQ=['./','index.html','app.js','supabase.js','geo.js','importar.js','../config.js','manifest.webmanifest','../logo.jpg','icon-192.png','icon-512.png','icon-180.png','icon-64.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(ARQ.map(u=>new Request(u,{cache:'no-cache'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^aguiar-v\d+$/.test(x)&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// Cópia guardada: a mesma, a mesma sem o ?v=, e a página inicial só para navegação (nunca no lugar de um script)
const guardada=async r=>{const c=await caches.open(C);return await c.match(r)||await c.match(r,{ignoreSearch:true})||(r.mode==='navigate'?c.match('index.html'):undefined)};
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
const rede=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r});
// Sinal fraco: depois de 5 segundos abre com a cópia guardada, se houver
const lento=new Promise(ok=>setTimeout(ok,5000)).then(()=>guardada(e.request)).then(r=>r||rede);
e.respondWith(Promise.race([rede,lento]).catch(()=>guardada(e.request).then(r=>r||Response.error())))});
