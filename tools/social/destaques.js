// Stories que ficam dentro dos destaques do Instagram (1080x1920), com o Titi 3D.
// Uso: node tools/social/destaques.js
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..');
const b=(f,m)=>`data:${m};base64,`+fs.readFileSync(path.join(R,f)).toString('base64');
const css=`@font-face{font-family:M;src:url(${b('tools/social/fontes/montserrat.woff2','font/woff2')});font-weight:500 900}
@font-face{font-family:C;src:url(${b('tools/social/fontes/cinzel.woff2','font/woff2')});font-weight:600 700}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1920px;position:relative;overflow:hidden;font-family:M;color:#fff;background:radial-gradient(circle at 60% 38%,#2F6BEF 0,#1D47B4 38%,#0B1F55 82%,#08173F)}
.p{position:absolute;left:90px;right:90px}.selo{display:inline-block;background:#F5C445;color:#0B1F45;font-weight:800;font-size:38px;letter-spacing:1px;padding:16px 34px;border-radius:50px}
h1{font-weight:900;font-size:96px;line-height:1.08}b{color:#F5C445}img{display:block}
.balao{background:#fff;color:#0B1F45;border-radius:40px;padding:42px 48px;font-weight:600;font-size:44px;line-height:1.38}.balao b{color:#1D4FD7}
.i{display:flex;gap:34px;margin-bottom:50px}.n{flex:none;width:84px;height:84px;border-radius:50%;background:#F5C445;color:#0B1F45;font-weight:900;font-size:44px;display:grid;place-items:center}
.i h2{font-size:50px;font-weight:800;margin-bottom:8px}.i p{font-size:40px;line-height:1.35;font-weight:500}
.m{display:flex;align-items:center;gap:22px;font:700 46px C;color:#F5C445;letter-spacing:2px}.m img{width:120px}`;
const marca=`<div class="p m" style="bottom:130px;justify-content:center"><img src="${b('loja/aguia.png','image/png')}">AGUIAR</div>`;
const t=p=>b(`midia/titi3d/recorte/${p}.png`,'image/png');
const S={
'destaque-titi':`<div class="p" style="top:260px"><span class="selo">OI, TUDO BEM?</span><h1 style="margin-top:38px">Eu sou o <b>Titi!</b></h1></div>
<img src="${t('oi')}" style="position:absolute;width:860px;left:110px;top:510px"><div class="p balao" style="top:1320px">Sou o entregador da Aguiar. Aqui eu conto <b>curiosidades</b> e dou <b>dicas</b> para o seu comércio!</div>${marca}`,
'produtos-6-como-pedir':`<div class="p" style="top:260px"><span class="selo">COMO PEDIR</span><h1 style="margin:38px 0 60px">Gostou? <b><br>É fácil pedir</b></h1>
<div class="i"><div class="n">1</div><div><h2>Pelo site</h2><p>Escolha os produtos e pague por Pix ou cartão. O link está na bio.</p></div></div>
<div class="i"><div class="n">2</div><div><h2>Na visita</h2><p>O representante passa na sua região. O dia do seu bairro está no site.</p></div></div>
<div class="i"><div class="n">3</div><div><h2>Dúvidas?</h2><p>Chama no direct!</p></div></div></div>
<img src="${t('oi')}" style="position:absolute;width:500px;right:80px;top:1215px">${marca}`};
(async()=>{const n=await chromium.launch(),g=await n.newPage({viewport:{width:1080,height:1920}});
for(const k in S){await g.setContent(`<meta charset=utf8><style>${css}</style>${S[k]}`);await g.evaluate(()=>document.fonts.ready);await g.screenshot({path:path.join(R,`midia/insta/s-${k}.jpg`),type:'jpeg',quality:92})}
await n.close()})();
