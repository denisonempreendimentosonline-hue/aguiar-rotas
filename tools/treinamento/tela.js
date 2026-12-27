// Abre a Rota ou o CRM com os dados inventados, no relógio do treinamento.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const RAIZ = path.resolve(__dirname, '../..'), ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const QUANDO = new Date('2027-01-21T09:40:00-03:00'); // quinta-feira, Zona Sul
const MT = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json' };
const servir = () => new Promise(ok => { const s = http.createServer((q, r) => { const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0])); const g = fs.existsSync(f) && fs.statSync(f).isDirectory() ? path.join(f, 'index.html') : f; if (!g.startsWith(RAIZ) || !fs.existsSync(g)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': MT[g.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(g).pipe(r) }).listen(0, () => ok(s)) });
async function abrir(app, { w = 390, h = 640, quando = QUANDO, semLogin = false } = {}) {
  const srv = await servir(), base = 'http://localhost:' + srv.address().port;
  const px = process.env.HTTPS_PROXY || process.env.https_proxy;
  const b = await chromium.launch(px ? { env: { ...process.env, LANGUAGE: 'pt_BR', LANG: 'pt_BR.UTF-8' }, args: ['--lang=pt-BR'], proxy: { server: px, bypass: 'localhost,127.0.0.1' } } : {});
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Maceio', colorScheme: 'dark', permissions: ['geolocation', 'notifications'], geolocation: { latitude: -10.9245, longitude: -37.0790 }, serviceWorkers: 'block', ignoreHTTPSErrors: true });
  const p = await c.newPage(); p.on('pageerror', e => console.log('ERRO na página:', e.message)); p.on('dialog', d => d.accept());
  await p.clock.install({ time: quando });
  await p.addInitScript(`window.__ROTEIRO=${ler('docs/roteiro.json')};window.__FERIADOS=${ler('docs/feriados.json')};window.__SEM_LOGIN=${semLogin};`);
  await p.addInitScript(() => { let onde = { latitude: -10.9245, longitude: -37.0790, accuracy: 8 }; const cbs = {}; let n = 0; const po = () => ({ coords: onde, timestamp: Date.now() });
    Object.defineProperty(navigator, 'geolocation', { value: { watchPosition: cb => { cbs[++n] = cb; setTimeout(() => cb(po()), 50); return n }, clearWatch: i => { delete cbs[i] }, getCurrentPosition: cb => setTimeout(() => cb(po()), 50) } });
    window.__gps = (latitude, longitude) => { onde = { ...onde, latitude, longitude }; Object.values(cbs).forEach(cb => cb(po())) } });
  await p.addInitScript(ler('tools/treinamento/dados.js')); await p.addInitScript(() => { try { Object.defineProperty(Notification, 'permission', { get: () => 'default' }) } catch (e) { } });
  await p.route('**/rota/supabase.js*', r => r.fulfill({ contentType: 'text/javascript', body: ler('tools/treinamento/banco.js') }));
  await p.route('**/supabase-js@*/**', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await p.route('**/crm/app.js*', r => r.fulfill({ contentType: 'text/javascript', body: ler('crm/app.js').replace('function demoData(){', 'function demoData(){if(window.__demoCRM)return window.__demoCRM();').replace('waDemoDados=waDemo()', 'waDemoDados=window.__demoWA(waDemo(),WA)').replace('Mande uma mensagem pronta ou convide pelo seu WhatsApp. Quando', 'Mande uma mensagem pronta. Quando') }));
  await p.route('**/*.supabase.co/**', r => r.abort());
  await p.goto(base + '/' + (app === 'rota' ? 'rota' : 'crm') + '/');
  if (app !== 'rota') { await p.waitForTimeout(1500); await p.evaluate(() => document.getElementById('gateDemo').click()); await p.addStyleTag({ content: '#demoBar{display:none!important}' + (app === 'whatsapp' ? '#toast,#waConv,[data-cw]{display:none!important}' : '') }) }
  await p.waitForTimeout(2500); await p.evaluate(() => document.fonts.ready);
  return { p, fechar: async () => { await b.close(); srv.close() } };
}
module.exports = { abrir, RAIZ };
