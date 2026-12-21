const {chromium}=require('playwright');const D=process.argv[2];
(async()=>{const b=await chromium.launch({args:['--lang=pt-BR']});const p=await (await b.newContext({viewport:{width:1280,height:1150},deviceScaleFactor:2,locale:'pt-BR',colorScheme:'dark'})).newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/supabase\.co/,r=>r.abort());await p.goto('http://localhost:8765/crm/index.html');await p.waitForTimeout(1500);await p.click('#gateDemo');await p.waitForTimeout(800);
await p.evaluate(()=>{const st=document.createElement('style');st.textContent='.hl{outline:4px solid #E8AF3D!important;outline-offset:4px;box-shadow:0 0 0 10px rgba(232,175,61,.25)!important;border-radius:12px}';document.head.appendChild(st)});
const hl=s=>p.evaluate(s=>{document.querySelectorAll('.hl').forEach(e=>e.classList.remove('hl'));if(s)document.querySelectorAll(s).forEach(e=>e.classList.add('hl'))},s);
await p.evaluate(()=>irPara('atend'));await p.waitForTimeout(1000);
// lista e contadores
await hl('.wa-ks');await p.evaluate(()=>{const b=document.querySelector('[data-v="pend"]');b&&b.click()});await p.waitForTimeout(500);await hl('.wa-ks');
await p.evaluate(()=>{['atend','pend','conc'].forEach(v=>{const b=document.querySelector('[data-v="'+v+'"]');b&&b.classList.add('hl')})});
await p.screenshot({path:D+'/w-lista.png'});
// conversa com ferramentas (rola até o fim da área do chat)
await hl(null);await p.evaluate(()=>document.querySelectorAll('#waLista [data-c]')[3].click());await p.waitForTimeout(900);
await p.evaluate(()=>{const c=document.querySelector('#waCat');if(c){c.classList.add('hl');c.scrollIntoView({block:'center'})}});
await p.evaluate(()=>{[...document.querySelectorAll('button')].filter(b=>/Vincular|Concluir atendimento/.test(b.textContent)).forEach(b=>b.classList.add('hl'))});await p.waitForTimeout(300);
await p.screenshot({path:D+'/w-chat.png'});
// catálogo (abre o diálogo do botão Catálogo)
await hl(null);await p.evaluate(()=>{const c=document.querySelector('#waCat');c&&c.click()});await p.waitForTimeout(800);await p.screenshot({path:D+'/w-catalogo.png'});
await p.keyboard.press('Escape');await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close())});
// quadro do funil
await p.evaluate(()=>irPara('atend'));await p.waitForTimeout(600);await p.evaluate(()=>{const b=document.querySelector('[data-v="quadro"]');b&&b.click()});await p.waitForTimeout(900);
await p.evaluate(()=>{const e=document.querySelector('.wa-kb,[class*="kanban"],#waQuadro');e&&e.scrollIntoView({block:'start'});window.scrollBy(0,-160)});await p.waitForTimeout(300);await p.screenshot({path:D+'/w-quadro.png'});
// avisos no celular
await p.evaluate(()=>{const b=document.querySelector('[data-v="lista"]');b&&b.click()});await p.waitForTimeout(700);
await p.evaluate(()=>{const e=document.getElementById('waPushBox');if(e){e.classList.add('hl');e.scrollIntoView({block:'center'})}});await p.waitForTimeout(400);await p.screenshot({path:D+'/w-avisos.png'});
console.log('erros',errs);await b.close()})();
