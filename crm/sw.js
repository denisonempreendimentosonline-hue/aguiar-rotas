const C='aguiar-crm-v54';const ARQ=['./','index.html','app.js','corretor.js','corretor.txt','manifest.webmanifest','logo.jpg','icon-192.png','icon-64.png','icon-180.png','icon-512.png','aguia.png','fundo-aguia.png','badge-96.png','pesquisa.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(ARQ)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('aguiar-crm-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html'))))});
// Avisos de mensagem nova do WhatsApp (Web Push) e número no ícone
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(_){d={b:e.data&&e.data.text()}}
const t=d.t||'Aguiar CRM',n=+d.n||0;const nav=self.navigator;
e.waitUntil(Promise.all([self.registration.showNotification(t,{body:d.b||'Mensagem nova no WhatsApp',icon:'icon-192.png',badge:'badge-96.png',tag:d.c||'aguiar',renotify:true,data:{c:d.c||''}}),
nav&&nav.setAppBadge?(n>0?nav.setAppBadge(n):nav.clearAppBadge()).catch(()=>{}):null]))});
self.addEventListener('notificationclick',e=>{e.notification.close();const c=(e.notification.data||{}).c||'';
const alvo=new URL('./?'+(c?'conv='+encodeURIComponent(c):'')+'#atend',self.registration.scope).href;
e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const w=l.find(x=>x.url.startsWith(self.registration.scope));
if(w){w.postMessage({conv:c});return w.focus()}return clients.openWindow(alvo)}))});
