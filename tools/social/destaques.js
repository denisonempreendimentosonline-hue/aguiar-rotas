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
// Os quatro abaixo seguem o visual clássico (azul-marinho e dourado). Dias da rota: docs/roteiro.json (de 15 em 15 dias).
const css2=`body{background:radial-gradient(circle at 50% 30%,#17357F 0,#0D1F55 50%,#060F2E)}
.k{font:700 32px M;letter-spacing:6px;color:#E3B54A;display:flex;align-items:center;gap:26px}.k:after{content:'';flex:1;height:2px;background:#E3B54A80}
h1{font:700 64px/1.14 C;color:#F0C75E;margin:34px 0 0}h1 i{font-style:normal;color:#fff}
.c{background:#ffffff12;border-left:7px solid #E3B54A;border-radius:18px;padding:26px 36px;margin-top:24px;display:flex;gap:32px;align-items:center}
.c .d{flex:none;width:122px;text-align:center;background:#E3B54A;color:#0B1F45;font:700 38px C;border-radius:14px;padding:18px 0}.c .o{width:92px;border-radius:50%;height:92px;padding:0;display:grid;place-items:center;font-size:44px}
.c h2{font-size:46px;font-weight:800;margin-bottom:8px}.c p{font-size:39px;line-height:1.34;font-weight:600}
.g{border:3px dashed #E3B54A90;border-radius:18px;padding:24px 34px;margin-top:28px;font-size:36px;line-height:1.38;font-weight:600}.g b{color:#F0C75E}`;
const cl=h=>`<style>${css2}</style><div class="p" style="top:225px">${h}</div>${marca}`;
const dias=(z,l,g)=>cl(`<div class="k">ONDE ATENDEMOS</div><h1>${z}<br><i>de 15 em 15 dias</i></h1><div style="height:14px"></div>`+l.map(([d,t])=>`<div class="c"><div class="d">${d}</div><p>${t}</p></div>`).join('')+`<div class="g">${g}</div>`);
S['destaque-onde-atendemos']=dias('Zona Sul',[['SEG','Luzia, Médici, Inácio Barbosa e Jardins'],['TER','São Cristóvão e Itaporanga. Lagarto e Estância a cada 30 dias'],['QUA','Farolândia, Aeroporto, Aruana, Santa Maria e 17 de Março'],['QUI','Orlando Dantas, São Conrado e Augusto Franco'],['SEX','Ponto Novo, Castelo Branco, Suíça e Jabotiana']],'<b>Uma semana na Zona Sul, a outra na Zona Norte e Centro.</b> Veja a próxima tela.');
S['destaque-onde-atendemos-2']=dias('Zona Norte e Centro',[['SEG','América e Novo Paraíso'],['TER','Siqueira Campos, Getúlio Vargas e Cirurgia'],['QUA','Bugio, Olaria, Veneza e Socorro'],['QUI','Santos Dumont, Palestina e Cidade Nova'],['SEX','Centro, São José, Santo Antônio, Industrial e 18 do Forte']],'<b>Não achou o seu bairro?</b> Veja a data da próxima entrega no site. O link está na bio.');
S['destaque-como-funciona']=cl(`<div class="k">COMO FUNCIONA</div><h1>Atendimento de perto<br><i>na sua região</i></h1><div style="height:40px"></div>`+[['A gente vai até você','O representante passa no seu bairro de 15 em 15 dias, em dia certo.'],['Pedido na hora','A mercadoria já fica no seu comércio.'],['Pague como preferir','Pix, cartão, dinheiro ou boleto.'],['Precisou antes?','Peça pelo site, a qualquer hora. O link está na bio.']].map(([a,x],n)=>`<div class="c"><div class="d o">${n+1}</div><div><h2>${a}</h2><p style="font-weight:500">${x}</p></div></div>`).join(''));
S['destaque-quem-somos']=`<style>${css2}</style><div class="p" style="top:250px"><div class="k">QUEM SOMOS</div></div><div class="p" style="top:430px;text-align:center"><img src="${b('loja/aguia.png','image/png')}" style="width:600px;margin:0 auto"><h1 style="font-size:120px;margin-top:40px;letter-spacing:4px">Aguiar</h1><div style="font-weight:600;font-size:36px;letter-spacing:14px;color:#F0C75E">REPRESENTAÇÕES</div><p style="font-size:46px;line-height:1.45;font-weight:500;margin-top:70px">Doces, paçocas e biscoito de goma para o comércio de <b style="color:#fff">Aracaju e do interior de Sergipe</b>, <br>com visita de 15 em 15 dias.</p><p style="font:700 44px C;color:#F0C75E;margin-top:60px">Representação que voa alto</p></div>`;
(async()=>{const n=await chromium.launch(),g=await n.newPage({viewport:{width:1080,height:1920}});
for(const k in S){await g.setContent(`<meta charset=utf8><style>${css}</style>${S[k]}`);await g.evaluate(()=>document.fonts.ready);await g.screenshot({path:path.join(R,`midia/insta/s-${k}.jpg`),type:'jpeg',quality:92})}
await n.close()})();
