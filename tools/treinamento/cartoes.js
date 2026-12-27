// node cartoes.js rota|crm|whatsapp -> fundo, abertura, listas, capítulos e fim do vídeo (saida/<app>/c-*.png, 720x1280)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const app = process.argv[2], R = require('./roteiro-' + app + '.js'), D = path.join(__dirname, 'saida', app), b64 = f => fs.readFileSync(path.join(__dirname, '../..', f)).toString('base64');
const css = `@font-face{font-family:Cinzel;src:url(data:font/woff2;base64,${b64('tools/social/fontes/cinzel.woff2')});font-weight:400 900}@font-face{font-family:Mont;src:url(data:font/woff2;base64,${b64('tools/social/fontes/montserrat.woff2')});font-weight:100 900}
*{box-sizing:border-box;margin:0}body{width:720px;height:1280px;font-family:Mont;color:#fff;background:radial-gradient(900px 700px at 50% 30%,#12295c 0,#0a1734 55%,#060e22 100%);overflow:hidden;position:relative}
.m{position:absolute;inset:0 0 170px;padding:0 60px;display:flex;flex-direction:column;justify-content:center}.c{align-items:center;text-align:center}
.logo{width:290px;height:290px;border-radius:44px;box-shadow:0 0 0 2px #d9a94155,0 30px 80px #0009}.k{color:#e8b84a;font-weight:700;letter-spacing:.2em;font-size:23px;text-transform:uppercase}
h1{font-family:Cinzel;font-weight:700;font-size:78px;line-height:1.08;margin:16px 0 18px;color:#fff}h2{font-weight:800;font-size:54px;line-height:1.12;margin:0 0 44px;text-wrap:balance}.s{font-size:31px;line-height:1.4;color:#c9d5ef;font-weight:500;text-wrap:balance}
ol{list-style:none;padding:0;display:grid;gap:22px}li{display:flex;gap:24px;align-items:center;background:#13285a;border-radius:24px;padding:24px 26px;font-size:32px;line-height:1.28;font-weight:600}li i{font-style:normal;flex:none;width:58px;height:58px;border-radius:50%;background:#e8b84a;color:#0a1734;font-weight:800;font-size:30px;display:grid;place-items:center}li.o{opacity:.0}li.p{background:#0f2049;color:#c3cfeb}li.p i{background:#7c6a3c}
.n{font-family:Cinzel;font-size:170px;line-height:1;color:#e8b84a;font-weight:700}.r{width:90px;height:5px;border-radius:3px;background:#e8b84a;margin:26px 0}.d{margin-top:34px;font-size:27px;line-height:1.4;color:#f3d48b;font-weight:600}`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 720, height: 1280 } }), logo = `data:image/jpeg;base64,${b64('logo.jpg')}`;
  const tira = async (nome, h) => { await p.setContent(`<style>${css}</style>${h}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(60); await p.screenshot({ path: path.join(D, nome + '.png') }) };
  await tira('c-fundo', ''); let i = 0, k = 0;
  for (const cap of R.caps) { k++;
    await tira('c-cap' + k, `<div class="m"><div class="n">${k}</div><div class="r"></div><h2 style="font-size:62px;margin:0">${cap.t}</h2></div>`);
    for (const f of cap.b) { const c = f.cartao; if (c) {
      if (c.tipo === 'abre') await tira(`c-${i}-0`, `<div class="m c"><img class="logo" src="${logo}"><div class="k" style="margin-top:54px">Treinamento</div><h1>${R.nome}</h1><div class="s">${R.sub}</div></div>`);
      else if (c.tipo === 'fim') await tira(`c-${i}-0`, `<div class="m c"><img class="logo" src="${logo}"><h1 style="font-size:62px;margin-top:50px">Bom trabalho!</h1><div class="s">${c.d}</div><div class="k" style="margin-top:44px;font-size:20px;letter-spacing:.1em">Representação que voa alto</div></div>`);
      else for (let q = 0; q <= c.i.length; q++) await tira(`c-${i}-${q}`, `<div class="m"><h2>${c.t}</h2><ol>${c.i.map((t, j) => `<li class="${j >= q ? 'o' : j < q - 1 ? 'p' : ''}"><i>${j + 1}</i>${t}</li>`).join('')}</ol>${c.d ? `<div class="d" style="opacity:${q === c.i.length ? 1 : 0}">${c.d}</div>` : ''}</div>`) } i++ } }
  await b.close(); fs.writeFileSync(path.join(D, 'caps.json'), JSON.stringify({ nome: R.nome, caps: R.caps.map(c => c.t) }));
})();
