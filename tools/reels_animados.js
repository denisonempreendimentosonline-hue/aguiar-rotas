#!/usr/bin/env node
// Gera os Reels de tools/reels_animados.html. Uso: node tools/reels_animados.js <saida> <pasta dos mp4 com a trilha> [--fotos] nome...
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync:X}=require('child_process'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
const [sai,som,...resto]=process.argv.slice(2),fotos=resto.includes('--fotos'),FPS=30,FATOR=1.35,CAPA={rota:7.6,quiz:3.7,pov:7.8,caju:2.6,erros:6,tupi:8.4}; // instante da capa
const abre=async n=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1920}});await p.goto(pathToFileURL(path.join(__dirname,'reels_animados.html')).href+'?r='+n);
 await p.evaluate(async()=>{await Promise.all(['900 40px Montserrat','500 40px Montserrat','700 40px Cinzel'].map(x=>document.fonts.load(x)));await Promise.all([...document.images].map(i=>i.decode()))});return [b,p]};
(async()=>{fs.mkdirSync(sai,{recursive:true});for(const n of resto.filter(x=>!x.startsWith('--'))){
 const [b,p]=await abre(n),len=await p.evaluate(()=>LEN),tira=(p,t,f)=>p.evaluate(t=>setT(t),t).then(()=>p.screenshot({path:f,type:'jpeg',quality:92}));
 await tira(p,CAPA[n]||1.9,path.join(sai,`reel-${n}-capa.jpg`));
 if(fotos){for(const [i,k] of [.35,.62,.99].entries())await tira(p,len*k,path.join(sai,`previa-${n}-${i}.jpg`));await b.close();continue}
 await b.close();const q=fs.mkdtempSync(path.join(os.tmpdir(),'reel-')),N=Math.round(len*FATOR*FPS),W=4;
 await Promise.all([...Array(W)].map(async(_,w)=>{const [b,p]=await abre(n);for(let i=Math.floor(N*w/W);i<Math.floor(N*(w+1)/W);i++)await tira(p,i/FPS/FATOR,path.join(q,String(i).padStart(5,'0')+'.jpg'));await b.close()}));
 X('ffmpeg',['-v','error','-y','-framerate',FPS,'-i',path.join(q,'%05d.jpg'),'-i',path.join(som,`reel-${n}.mp4`),'-map','0:v','-map','1:a','-c:v','libx264','-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-c:a','copy','-shortest','-movflags','+faststart',path.join(sai,`reel-${n}.mp4`)].map(String));
 fs.rmSync(q,{recursive:true});console.log(n,N/FPS+'s')}})().catch(e=>{console.error(e);process.exit(1)});
