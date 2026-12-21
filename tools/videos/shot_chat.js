const {chromium}=require('playwright');const D=process.argv[2];
(async()=>{const b=await chromium.launch({args:['--lang=pt-BR']});const p=await (await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:2,locale:'pt-BR',colorScheme:'dark'})).newPage();
await p.route(/supabase\.co/,r=>r.abort());await p.goto('http://localhost:8765/crm/index.html');await p.waitForTimeout(1500);await p.click('#gateDemo');await p.waitForTimeout(800);
await p.evaluate(()=>irPara('atend'));await p.waitForTimeout(1000);
const all=await p.evaluate(()=>[...document.querySelectorAll('[data-v]')].filter(e=>e.closest('#atend,#v-atend,main')).map(e=>e.dataset.v).join(','));console.log(all);
for(const f of ['pend','atend','todas','conc']){await p.evaluate(f=>{const b=[...document.querySelectorAll('[data-v="'+f+'"]')][0];b&&b.click()},f);await p.waitForTimeout(400);
 const n=await p.evaluate(()=>{const e=[...document.querySelectorAll('#waLista [data-c]')];e.forEach(x=>console.log(x.dataset.c));return e.length});
 for(let i=0;i<n;i++){await p.evaluate(i=>document.querySelectorAll('#waLista [data-c]')[i].click(),i);await p.waitForTimeout(900);const m=await p.evaluate(()=>document.querySelectorAll('.wa-msg,.bal,[class*="bal"]').length);console.log(f,i,m);if(true){await p.screenshot({path:D+'/c-chat-'+f+i+'.png'})}}}
await b.close()})();
