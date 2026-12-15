const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:794,height:1123}});const er=[];p.on('pageerror',e=>er.push(e.message));p.on('requestfailed',r=>er.push('falhou '+r.url().slice(-60)));
await p.goto('file://'+__dirname+'/catalogo.html');await p.waitForTimeout(2500);
await p.pdf({path:'catalogo.pdf',format:'A4',printBackground:true,preferCSSPageSize:true});
for(let i=0;i<6;i++){await p.evaluate(i=>document.querySelectorAll('.pg')[i].scrollIntoView(),i);await p.screenshot({path:`pg${i+1}.png`})}
console.log('erros',er);await b.close()})();
