const {chromium}=require('playwright');const fs=require('fs');const D=process.argv[2];
(async()=>{const b=await chromium.launch({args:['--lang=pt-BR']});const {devices}=require('playwright');const ctx=await b.newContext({...devices['Pixel 7'],locale:'pt-BR',colorScheme:'dark'});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/supabase-js/,r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(D+'/mock.js','utf8')}));
await p.route(/supabase\.co|tile|openstreetmap/,r=>r.abort());
await p.goto('http://localhost:8765/rota/index.html');await p.waitForTimeout(2500);
await p.evaluate(()=>{document.getElementById('splash')?.classList.add('off');const st=document.createElement('style');st.textContent='.hl{outline:4px solid #E8AF3D!important;outline-offset:4px;box-shadow:0 0 0 10px rgba(232,175,61,.25)!important;border-radius:12px}';document.head.appendChild(st)});await p.waitForTimeout(500);
const hl=async(sel)=>p.evaluate(s=>{document.querySelectorAll('.hl').forEach(e=>e.classList.remove('hl'));if(s){const e=document.querySelector(s);e.classList.add('hl');e.scrollIntoView({block:'center'})}},sel);
const shot=async n=>{await p.waitForTimeout(400);await p.screenshot({path:D+'/'+n+'.png'})};
// paradas por bairro
await p.evaluate(()=>{const s=document.getElementById('stops');window.scrollTo(0,s.getBoundingClientRect().top+scrollY-70)});await shot('r-paradas');
await p.evaluate(()=>window.scrollBy(0,700));await shot('r-paradas2');
// venda: pergunta da nota
await p.evaluate(()=>abrirChegada('c0',false));await p.waitForTimeout(400);await p.click('#dArr [data-r="venda"]');await p.waitForTimeout(300);
await p.click('#aNf [data-nf="1"]');await hl('#aNf');await shot('r-venda-nf');
await p.evaluate(()=>document.getElementById('dArr').close());
// aba notas
await p.click('nav [data-v="notas"]');await p.waitForTimeout(600);await hl(null);await p.evaluate(()=>scrollTo(0,0));
await hl('#nfList .nfc');await p.evaluate(()=>document.querySelector('#nfList [data-nfa]').classList.add('hl'));await p.evaluate(()=>scrollTo(0,document.getElementById('nfFil').getBoundingClientRect().top+scrollY-120));await shot('r-notas');
await hl('#nfPortal');await p.evaluate(()=>scrollTo(0,0));await p.evaluate(()=>document.getElementById('nfFxNota').classList.add('hl'));await shot('r-firefox');
await p.evaluate(()=>document.querySelectorAll('.hl').forEach(e=>e.classList.remove('hl')));
await p.click('#nfList [data-nfa]');await p.waitForTimeout(500);await hl('#nfCampos');await p.evaluate(()=>document.querySelector('#dNf .in').scrollTop=0);await shot('r-nf-dados');
await p.evaluate(()=>{document.querySelectorAll('.hl').forEach(e=>e.classList.remove('hl'));const e=document.getElementById('nfItens');e.classList.add('hl');e.scrollIntoView({block:'start'})});await shot('r-nf-prod');
await p.fill('#nfNum','1025');await hl('#nfEmit');await p.evaluate(()=>{['nfNum','nfPdf'].forEach(i=>document.getElementById(i).classList.add('hl'))});await shot('r-nf-emitir');
await hl('#nfEnv');await shot('r-nf-enviar');
await p.evaluate(()=>document.getElementById('dNf').close());
const fil=await p.evaluate(()=>[...document.querySelectorAll('#nfFil button')].map(b=>b.textContent));console.log(fil);
await p.evaluate(()=>[...document.querySelectorAll('#nfFil button')].find(b=>/Enviad/.test(b.textContent)).click());await p.waitForTimeout(400);
await p.evaluate(()=>[...document.querySelectorAll('#nfFil button')].find(b=>/Enviad/.test(b.textContent)).classList.add('hl'));await p.evaluate(()=>scrollTo(0,document.getElementById('nfFil').getBoundingClientRect().top+scrollY-120));await shot('r-enviadas');
console.log('erros',errs);await b.close()})();
