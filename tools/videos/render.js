const {chromium}=require('playwright');const fs=require('fs');const D=process.argv[2];
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1080,height:1920},deviceScaleFactor:1})).newPage();
const n=JSON.parse(fs.readFileSync(D+'/slides.json')).length;
for(let i=0;i<n;i++){const f=String(i).padStart(2,'0');await p.goto('file://'+D+'/slide'+f+'.html');await p.waitForTimeout(250);await p.screenshot({path:D+'/slide'+f+'.png'})}
await b.close()})();
