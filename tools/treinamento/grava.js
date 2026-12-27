// node grava.js rota|crm|whatsapp  ->  saida/<app>/linha.json + imagens: executa o roteiro no aplicativo de verdade e fotografa cada passo
const { abrir } = require('./tela.js'), fs = require('fs'), path = require('path');
const app = process.argv[2], R = require('./roteiro-' + app + '.js'), OUT = path.join(process.env.SAIDA || path.join(__dirname, 'saida'), app); fs.mkdirSync(OUT, { recursive: true }); fs.readdirSync(OUT).filter(f => /^t\d+\.jpg$/.test(f)).forEach(f => fs.unlinkSync(path.join(OUT, f)));
const CAB = { rota: 112, crm: 104, whatsapp: 60 }[app];
(async () => {
  let S = await abrir(app, { semLogin: !!R.login }), p = S.p, n = 0, erros = 0; const linha = [], fotos = {};
  const tira = async () => { const f = `t${String(++n).padStart(4, '0')}.jpg`; await p.screenshot({ path: path.join(OUT, f), type: 'jpeg', quality: 93 }); return f };
  // 'txt=Texto', 'escopo >> txt=Texto' ou seletor CSS; '#2' no fim = o segundo
  const acha = s => p.evaluateHandle(s => { let raiz = document.querySelector('dialog[open]') || document, k = 0; const m = s.match(/ #(\d)$/); if (m) { k = m[1] - 1; s = s.replace(m[0], '') } if (s.includes(' >> ')) { const a = s.split(' >> '); raiz = document.querySelector(a[0]); s = a[1] } if (!raiz) return null;
    const vis = e => e.getClientRects().length; if (s.startsWith('txt=')) { const t = s.slice(4); const l = [...raiz.querySelectorAll('button,a,summary,label,h2,h3,b,td,small,span,p,div')].filter(e => vis(e) && (e.innerText || '').trim().startsWith(t)); const b = l.filter(e => /^(BUTTON|A|SUMMARY|LABEL)$/.test(e.tagName)); return (b.length ? b : l.filter(e => !l.some(x => x !== e && e.contains(x))))[k] || null }
    return [...raiz.querySelectorAll(s)].filter(vis)[k] || [...document.querySelectorAll(s)].filter(vis)[k] || null }, s);
  const ret = h => h.evaluate(e => { if (e.tagName !== 'BUTTON' && e.closest('dialog,form')) { const c = e.closest('label,.f,.fld,.campo'); if (c && c.querySelectorAll('input,select,textarea').length === 1) e = c; else { const n = e.nextElementSibling; if (n && /^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName)) { const a = e.getBoundingClientRect(), b = n.getBoundingClientRect(); return [Math.min(a.left, b.left), a.top, Math.max(a.right, b.right) - Math.min(a.left, b.left), b.bottom - a.top] } } } const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height] });
  const rola = async h => { // rola até o elemento ficar no meio da tela, guardando os quadros do movimento
    const alvo = await h.evaluate((e, CAB) => { let s = e.parentElement; const H = innerHeight; const rolaX = []; for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (/auto|scroll/.test(c.overflowX) && x.scrollWidth > x.clientWidth + 4) { const r = e.getBoundingClientRect(), q = x.getBoundingClientRect(); if (r.width < q.width && (r.left < q.left + 8 || r.right > q.right - 8)) x.scrollLeft += r.left - q.left - (q.width - r.width) / 2 } }
      while (s && s !== document.body && s !== document.documentElement) { const c = getComputedStyle(s); if (/auto|scroll/.test(c.overflowY) && s.scrollHeight > s.clientHeight + 4) break; s = s.parentElement } if (!s || s === document.body) s = document.scrollingElement; window.__s = s;
      if (e.closest('header,.top,aside.top')) return [s.scrollTop, s.scrollTop];
      const r = e.getBoundingClientRect(), dentro = s === document.scrollingElement, top = dentro ? CAB : s.getBoundingClientRect().top, bot = dentro ? H : Math.min(H, s.getBoundingClientRect().bottom), vh = bot - top;
      if (r.top >= top + 8 && r.bottom <= bot - 8 && r.height < vh) return [s.scrollTop, s.scrollTop];
      const y = r.height > vh - 24 ? r.top - top - 12 : r.top - top - (vh - r.height) / 2; return [s.scrollTop, Math.max(0, Math.min(s.scrollHeight - s.clientHeight, s.scrollTop + y))] }, CAB);
    const [a, b] = alvo; if (Math.abs(a - b) < 3) return []; const q = [], N = 11; for (let i = 1; i <= N; i++) { const t = i / N, z = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; await p.evaluate(y => { window.__s.scrollTo({ top: y, behavior: 'instant' }) }, a + (b - a) * z); if (i === N) await p.waitForTimeout(120); q.push(await tira()) } return q };
  const tampa = r => { const x = Math.max(4, r[0]), y = Math.max(4, r[1]); return [x, y, Math.min(386, r[0] + r[2]) - x, Math.min(636, r[1] + r[3]) - y] };
  // no CRM, destacar um título destaca o quadro inteiro que ele nomeia
  const quadro = h => h.evaluateHandle(e => { const w = e.tagName !== 'BUTTON' && e.closest('.wa-b,.wz-cx,.wz-dl li,.wa-nt,.kb-h'); if (w) return w; if (/^(BUTTON|A|SELECT|INPUT|LABEL)$/.test(e.tagName)) return e; const c = e.closest('.kc,li.bm,#limEmp,tr.res,.col,.box'); if (c && (/^(H3|SPAN|B|TD|SUMMARY)$/.test(e.tagName))) return c; if (e.closest('dialog,#dlg')) return e.tagName !== 'H3' && e.innerText.startsWith('Comprou') ? e.parentElement : e; return e.tagName === 'H3' && e.nextElementSibling ? e.nextElementSibling : e });
  const faz = async c => { const [k, s, v] = c; const ev = { k };
    if (k === 'sem') { await S.fechar(); S = await abrir(app, { semLogin: false }); p = S.p; ev.img = await tira(); return ev }
    if (k === 'x') { ev.img = await tira(); return ev }
    if (k === 'topo') { await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(150); ev.img = await tira(); return ev }
    if (k === 'fecha') { await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await p.waitForTimeout(250); ev.img = await tira(); return ev }
    if (k === 'js') { await p.evaluate(s); await p.waitForTimeout(v || 400); ev.img = await tira(); return ev }
    if (k === 'gps') { await p.evaluate(a => window.__gps(...a), [s, v]); await p.waitForTimeout(700); ev.img = await tira(); return ev }
    if (k === 'some') { await p.waitForTimeout(100); await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.style.display = 'none' }); ev.img = await tira(); return ev }
    if (k === 'foto') { // enquadra todos os pontos numerados, fotografa e volta a tela para onde estava
      const hs = []; for (const q of v || []) { let h = (await acha(q)).asElement(); if (h && app !== 'rota') h = (await quadro(h)).asElement(); if (!h) { console.log('  foto: não achei', q); erros++ } hs.push(h) }
      const mede = async () => { const o = []; for (const h of hs) o.push(h ? await ret(h) : null); return o }; let rs = await mede(); const ok = rs.filter(Boolean);
      const volta = await hs.find(Boolean).evaluate((e, [a, b, CAB]) => { if (e.closest('header,.top,.tabs')) return 0; let s = e.parentElement; while (s && s !== document.body && s !== document.documentElement) { const c = getComputedStyle(s); if (/auto|scroll/.test(c.overflowY) && s.scrollHeight > s.clientHeight + 4) break; s = s.parentElement } if (!s || s === document.body) s = document.scrollingElement; window.__f = s; const d = s === document.scrollingElement, top = (d ? CAB : s.getBoundingClientRect().top + 64) + 14, bot = (d ? innerHeight : s.getBoundingClientRect().bottom) - 12; if (a >= top && b <= bot) return 0; const y = s.scrollTop; const alt = Math.min(b - a, bot - top); s.scrollTo({ top: y + a - top - (bot - top - alt) / 2, behavior: 'instant' }); window.__y = y; return 1 }, [Math.min(...ok.map(r => r[1])), Math.max(...ok.map(r => r[1] + r[3])), CAB]);
      if (volta) { await p.waitForTimeout(150); rs = await mede() } rs.forEach((r, i) => { if (r && (r[1] < (app === 'whatsapp' ? 4 : 40) || r[1] + Math.min(r[3], 60) > 638) && !/tabs/.test(v[i])) console.log('  foto', s, 'fora:', v[i], r.map(Math.round)) });
      fotos[s] = { img: await tira(), rs: rs.map(r => r && tampa(r)) }; if (volta) { await p.evaluate(() => window.__f.scrollTo({ top: window.__y, behavior: 'instant' })); await p.waitForTimeout(100) } return null }
    let h = (await acha(s)).asElement(); if (!h) { console.log(`  [${linha.length}] não achei: ${s}`); erros++; ev.img = await tira(); return ev }
    if (k === 'v' && app !== 'rota') h = (await quadro(h)).asElement();
    ev.rola = await rola(h); ev.antes = ev.rola.length ? ev.rola[ev.rola.length - 1] : await tira();
    if (k === 'r') { ev.img = ev.antes; return ev }
    if (!(await h.evaluate(e => e.isConnected))) h = (await acha(s)).asElement(); // a tela pode ter sido redesenhada durante a rolagem
    ev.r = tampa(await ret(h)); if (ev.r[2] < 5 || ev.r[3] < 5) { await p.waitForTimeout(400); h = (await acha(s)).asElement(); await rola(h); ev.antes = await tira(); ev.r = tampa(await ret(h)) }
    if (ev.r[2] < 5 || ev.r[3] < 5) { console.log('  fora da tela:', s, ev.r); erros++ }
    if (k === 'v') { ev.img = ev.antes; return ev }
    if (k === 't') { await h.evaluate(e => e.click()); await p.waitForTimeout(v || 450); ev.img = await tira(); return ev }
    if (k === 'e') { ev.dig = []; await h.evaluate(e => { e.focus({ preventScroll: true }); if (e.tagName !== 'SELECT') e.value = '' }); if (await h.evaluate(e => e.tagName === 'SELECT')) { await h.evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })) }, v); } else for (let i = 1; i <= v.length; i++) { await h.evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })) }, v.slice(0, i)); if (i % (v.length > 14 ? 3 : 1) === 0) ev.dig.push(await tira()) }
      await h.evaluate(e => e.dispatchEvent(new Event('change', { bubbles: true }))).catch(() => { }); await p.waitForTimeout(200); ev.r2 = tampa(await ret(h)); ev.img = await tira(); return ev }
    throw Error('comando ' + k) };
  for (const cap of R.caps) for (const b of cap.b) {
    const L = { cap: cap.t, n: b.n, ev: [] }; if (b.cartao) L.cartao = b.cartao;
    for (const g of b.s || []) { const G = []; for (const c of Array.isArray(g[0]) ? g : [g]) { const e = await faz(c); if (e) G.push(e) } L.ev.push(G) }
    if (!b.cartao && !L.ev.flat().length) L.fica = 1; linha.push(L) }
  fs.writeFileSync(path.join(OUT, 'linha.json'), JSON.stringify({ linha, fotos }, null, 0)); console.log(app, linha.length, 'falas,', n, 'imagens,', erros, 'erro(s)'); await S.fechar(); process.exit(erros ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2) });
