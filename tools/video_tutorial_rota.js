const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,timezoneId:'America/Maceio',locale:'pt-BR'});
const p=await ctx.newPage();const fs=require('fs');fs.rmSync(__dirname+'/frames',{recursive:true,force:true});fs.mkdirSync(__dirname+'/frames');
const frames=[];const marks=[];const DUR=JSON.parse(fs.readFileSync(__dirname+'/dur.json'));
const cdp=await ctx.newCDPSession(p);let nf=0;
cdp.on('Page.screencastFrame',async f=>{const n=nf++;const fn=__dirname+'/frames/'+String(n).padStart(5,'0')+'.jpg';fs.writeFileSync(fn,Buffer.from(f.data,'base64'));frames.push({fn,t:Date.now()/1000});try{await cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId})}catch(e){}});
let segIni=0,segI=-1;
async function seg(i){if(segI>=0){const fim=segIni+DUR[segI]+0.5;const falta=fim-Date.now()/1000;if(falta>0)await p.waitForTimeout(falta*1000)}segI=i;segIni=Date.now()/1000;marks.push({i,t:segIni})}
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('**/supabase.min.js',r=>r.fulfill({path:__dirname+'/mock.js',contentType:'text/javascript'}));
await p.route(/fonts\./,r=>r.abort());
await p.addInitScript(()=>{localStorage.setItem('aguiar-estsoneca',String(Date.now()+36e5));localStorage.setItem('aguiar-estaviso',new Date().toISOString().slice(0,10));
 window.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=`#vcap{position:fixed;inset:auto 10px 18px 10px;margin:0;width:auto;height:auto;overflow:visible;z-index:9999;background:rgba(6,15,36,.94);color:#fff;border:2px solid #E8AF3D;border-radius:16px;padding:14px 16px;font:600 19px/1.35 Inter,system-ui;box-shadow:0 8px 30px rgba(0,0,0,.45);transition:opacity .3s}#vcap small{display:block;font-weight:400;font-size:16px;color:#F3DDA6;margin-top:4px}#vcap b{color:#E8AF3D}
 #vcard{position:fixed;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;border:0;z-index:10000;background:linear-gradient(160deg,#0B1F45,#060F24);color:#fff;display:grid;place-items:center;text-align:center;padding:30px;font:600 26px/1.3 Inter,system-ui}#vcard h1{font:700 30px/1.2 Cinzel,Georgia,serif;color:#E8AF3D;margin:14px 0}#vcard p{font-weight:400;font-size:19px;color:#F3DDA6}#vcard img{width:110px;border-radius:20px}
 [popover]{color:inherit}.vtap{position:fixed;inset:auto;padding:0;overflow:visible;z-index:9998;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;border:4px solid #E8AF3D;background:rgba(232,175,61,.35);pointer-events:none;animation:vt .9s ease-out forwards}@keyframes vt{0%{transform:scale(.4);opacity:1}100%{transform:scale(1.5);opacity:0}}
 .vring{outline:4px solid #E8AF3D!important;outline-offset:3px;border-radius:10px}`;document.head.appendChild(st)});});
const W=ms=>p.waitForTimeout(ms);
const cap=(t,s)=>p.evaluate(([t,s])=>{let d=document.getElementById('vcap');if(!d){d=document.createElement('div');d.id='vcap';d.popover='manual';document.body.appendChild(d)}try{d.hidePopover()}catch(e){}if(t)d.showPopover();d.innerHTML=t?t+(s?'<small>'+s+'</small>':''):'';},[t,s||'']);
const card=(h)=>p.evaluate(h=>{let d=document.getElementById('vcard');if(!h){d&&d.remove();return}if(!d){d=document.createElement('div');d.id='vcard';d.popover='manual';document.body.appendChild(d)}d.innerHTML=h;try{d.hidePopover()}catch(e){}d.showPopover()},h);
const ring=async(sel,on=true)=>p.evaluate(([s,on])=>{const e=document.querySelector(s);if(e)e.classList.toggle('vring',on)},[sel,on]);
async function tap(sel,{wait=700,noclick=false}={}){const el=p.locator(sel).first();await el.scrollIntoViewIfNeeded();await W(250);const bb=await el.boundingBox();
 await p.evaluate(([x,y])=>{const d=document.createElement('div');d.className='vtap';d.popover='manual';d.style.left=x+'px';d.style.top=y+'px';document.body.appendChild(d);d.showPopover();const c=document.getElementById('vcap');if(c&&c.matches(':popover-open')){c.hidePopover();c.showPopover()}setTimeout(()=>d.remove(),1000)},[bb.x+bb.width/2,bb.y+bb.height/2]);
 await W(450);if(!noclick)await el.click();await W(120);await p.evaluate(()=>{const c=document.getElementById('vcap');if(c&&c.matches(':popover-open')){c.hidePopover();c.showPopover()}});await W(wait)}
await p.goto('http://localhost:8765/rota/');await W(400);await cdp.send('Page.startScreencast',{format:'jpeg',quality:90,maxWidth:780,maxHeight:1688,everyNthFrame:1});await W(300);
await seg(0);await card(`<div><img src="../icon-192.png" alt=""><h1>App Rota · versão 23</h1>Como incluir um cliente de outra rota no dia<p>e como imprimir o pedido</p></div>`);await seg(1);await card('');
await p.evaluate(()=>{document.getElementById('splash').classList.add('off')});await W(600);
await cap('Um cliente de <b>outra região</b> fez pedido hoje?','A rota de hoje é a do Centro, mas o Supermercado Bom Preço, da Farolândia, pediu.');await seg(2);
await p.locator('#incBox').scrollIntoViewIfNeeded();await ring('#incBox .incBt');
await cap('<b>1.</b> Na aba Rota, toque no botão azul<br>“+ Incluir um cliente na rota de hoje”');await W(3500);await ring('#incBox .incBt',false);
await tap('#incBox .incBt',{wait:600});
await seg(3);await cap('<b>2.</b> Digite parte do nome do cliente','Também dá para procurar pelo bairro.');
await p.locator('#icBusca').pressSequentially('bom pre',{delay:180});await seg(4);
await cap('<b>3.</b> Escolha:','<b>Incluir e ir agora</b>: vira a próxima parada.<br><b>Incluir no caminho</b>: o app encaixa perto de onde você vai passar.');await W(9500);
await tap('[data-ic-agora="c4"]',{wait:400});
await seg(5);await cap('<b>4.</b> Pronto! Ele já está na rota de hoje','É só ir até lá e tocar em <b>Cheguei</b>.');await W(5200);
await tap('#stops [data-arr="c4"]',{wait:700});
await seg(6);await cap('<b>5.</b> Registre a venda como sempre','Houve venda, produtos, desconto, nota e forma de pagamento.');await W(1500);
await tap('#dArr [data-r="venda"]',{wait:500});
await tap('#aProds [data-p="x1"]',{wait:300});await tap('#aProds [data-p="x1"]',{wait:300});await tap('#aProds [data-p="x3"]',{wait:400});
await tap('[data-aj="0"]',{wait:300});await tap('[data-nf="1"]',{wait:300});await tap('[data-f="pix"]',{wait:500});
await tap('#aOk',{wait:1200});
await seg(7);await cap('<b>6.</b> Depois de confirmar, aparece o pedido pronto para imprimir','Ligue a impressora e toque em <b>Imprimir pedido</b>. Na primeira vez, escolha o nome da impressora na lista e toque em Parear.');
await p.evaluate(()=>document.querySelector('#toast').style.display='none');await W(3000);
await p.locator('#impBt').scrollIntoViewIfNeeded();await ring('#impBt');await W(3500);await ring('#impBt',false);
await tap('#impBt',{noclick:true,wait:500});
await seg(8);await tap('#dImp .ajuda summary',{wait:500});await p.locator('#dImp .ajuda ol').scrollIntoViewIfNeeded();
await cap('<b>7.</b> Não imprimiu? Toque em “Veja o passo a passo”','Se a impressora não aparece na lista, ela usa o Bluetooth comum: instale o app grátis <b>RawBT</b> e use “Imprimir pelo app RawBT”.');
await seg(9);await cap('<b>Atenção:</b> a maquininha de cartão não imprime o pedido','Precisa ser uma impressora térmica de 58 mm.');
await seg(10);await tap('#impFech',{wait:500});
await cap('<b>8.</b> Dá para testar a impressora sem fazer venda','Aba <b>Ajustes</b> → <b>Impressora</b> → <b>Imprimir um teste</b>.');
await p.evaluate(()=>window.scrollTo(0,0));await tap('.tabs [data-v="ajustes"]',{wait:500});
await p.locator('#tImpBle').scrollIntoViewIfNeeded();await p.evaluate(()=>window.scrollBy(0,140));await ring('#tImpBle');await ring('#tImpRaw');await W(3500);await ring('#tImpBle',false);await ring('#tImpRaw',false);
await seg(11);await cap('<b>Outro jeito de incluir:</b> pela aba Clientes','Procure o cliente e toque em <b>Incluir hoje</b>.');
await p.evaluate(()=>window.scrollTo(0,0));await tap('.tabs [data-v="clientes"]',{wait:400});
await p.locator('#busca').pressSequentially('maria',{delay:160});await W(1200);
await tap('[data-inc-cli="c5"]',{wait:1500});
await seg(12);await cap('');await card(`<div><img src="../icon-192.png" alt=""><h1>Pronto!</h1>Cliente de outra rota: botão azul na aba Rota<p>Impressora: teste em Ajustes antes de sair<br><br>Dúvidas? Fale com o Denison.</p><p style="font-size:12px;opacity:.6;margin-top:40px">Voz: Piper, edresson (TTS-Portuguese-Corpus, CC BY 4.0)</p></div>`);await seg(-1);await W(800);
await cdp.send('Page.stopScreencast');const tEnd=Date.now()/1000;fs.writeFileSync(__dirname+'/sync.json',JSON.stringify({frames:frames.map(f=>[f.fn,f.t]),marks,tEnd}));console.log('errs',errs,'frames',frames.length);await ctx.close();await b.close();})();
