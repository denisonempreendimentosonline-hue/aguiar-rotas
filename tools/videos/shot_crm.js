const {chromium,devices}=require('playwright');const D=process.argv[2];
(async()=>{const b=await chromium.launch({args:['--lang=pt-BR']});const ctx=await b.newContext({...devices['Pixel 7'],locale:'pt-BR',colorScheme:'dark'});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/supabase\.co/,r=>r.abort());
await p.goto('http://localhost:8765/crm/index.html');await p.waitForTimeout(1500);await p.click('#gateDemo');await p.waitForTimeout(1000);
await p.evaluate(()=>{const st=document.createElement('style');st.textContent='.hl{outline:4px solid #E8AF3D!important;outline-offset:4px;box-shadow:0 0 0 10px rgba(232,175,61,.25)!important;border-radius:12px}';document.head.appendChild(st)});
const shot=async(n,sel,hl)=>{await p.evaluate(([s,h])=>{document.querySelectorAll('.hl').forEach(e=>e.classList.remove('hl'));const e=document.querySelector(s);if(h)e.classList.add('hl');window.scrollTo(0,e.getBoundingClientRect().top+scrollY-140)},[sel,hl]);await p.waitForTimeout(400);await p.screenshot({path:D+'/'+n+'.png'})};
await p.evaluate(()=>irPara('fin'));await p.waitForTimeout(600);
await shot('c-fin-filtro','#fpBox',true);
await p.click('#fpC [data-v="prox"]');await p.waitForTimeout(300);await shot('c-fin-prev','#fpPrev',true);
await p.click('#fpC [data-v="mes"]');await p.waitForTimeout(300);
await p.evaluate(()=>irPara('atend'));await p.waitForTimeout(1200);await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:D+'/c-atend.png'});
const ids=await p.evaluate(()=>[...document.querySelectorAll('#waLista [data-c]')].map(e=>e.dataset.c));console.log(ids);
for(const [i,f] of [[0,'atend'],[1,'pend']]){await p.evaluate(()=>irPara('atend'));await p.waitForTimeout(800);const fb=await p.$(`[data-v="${f}"]`);if(fb){await fb.click();await p.waitForTimeout(500)}const e=await p.$('#waLista [data-c]');if(e){await e.click();await p.waitForTimeout(1200);await p.screenshot({path:D+'/c-chat'+(i?'2':'')+'.png'})}}
await p.evaluate(()=>irPara('pedidos'));await p.waitForTimeout(800);const nf=await p.$('#pdNfPortal');if(nf)await shot('c-ped-nf','#pdNfPortal',true);else{await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:D+'/c-ped-nf.png'})}
console.log('erros',errs);await b.close()})();
