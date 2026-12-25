#!/usr/bin/env node
// Oficina do agente de Instagram da Aguiar. Lê o roteiro da semana e gera artes, Reels, stories e o arquivo de agendamento.
// Uso: node tools/social/gerar.js <roteiro.json> [--so=<id>] [--sem-video] [--ramo=<branch>]
// Saída: midia/insta/auto/<semana>/  (veja SEMPRE a folha.jpg antes de agendar)
const fs=require('fs'),path=require('path'),os=require('os'),{execFileSync:X}=require('child_process'),{pathToFileURL}=require('url');
const {chromium}=require('playwright');
const RAIZ=path.resolve(__dirname,'../..'),arg=process.argv.slice(2),op=k=>(arg.find(a=>a.startsWith('--'+k+'='))||'').split('=').slice(1).join('=');
const R=JSON.parse(fs.readFileSync(arg.find(a=>!a.startsWith('--')),'utf8'));
const so=op('so'),semVideo=arg.includes('--sem-video'),FPS=30;
const ramo=op('ramo')||X('git',['-C',RAIZ,'rev-parse','--abbrev-ref','HEAD']).toString().trim();
const dir=path.join(RAIZ,'midia/insta/auto',R.semana),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ig-'));
const RAW=`https://raw.githubusercontent.com/denisonempreendimentosonline-hue/aguiar-rotas/${ramo}/midia/insta/auto/${R.semana}/`;
const erros=[],avisos=[];

async function confere(){
  const cfg=fs.readFileSync(path.join(RAIZ,'config.js'),'utf8'),u=cfg.match(/supabaseUrl:'([^']+)'/)[1],k=cfg.match(/supabaseKey:'([^']+)'/)[1];
  // curl respeita o proxy do ambiente; o fetch do Node nem sempre
  const ps=JSON.parse(X('curl',['-sf','--max-time','30',u+'/rest/v1/loja_produtos?select=nome,foto_url,disponivel','-H','apikey: '+k,'-H','Authorization: Bearer '+k]));
  const at=new Map(ps.map(p=>[(p.foto_url||'').split('/').pop().split('.')[0],p])),ids=new Set();
  for(const p of R.posts){
    const e=m=>erros.push(p.id+': '+m),tela=p.cenas||p.laminas||[],tudo=JSON.stringify(tela)+' '+p.legenda;
    if(!/^[a-z0-9-]+$/.test(p.id)||ids.has(p.id))e('id inválido ou repetido');ids.add(p.id);
    if(!['carrossel','imagem','reel','story'].includes(p.tipo))e('tipo inválido');
    if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(p.quando))e('"quando" deve ser AAAA-MM-DDTHH:MM (hora de Brasília)');
    else if(new Date(p.quando+':00-03:00')<Date.now())e('data no passado');
    if(p.tipo==='carrossel'&&(tela.length<3||tela.length>10))e('carrossel precisa de 3 a 10 lâminas');
    if(['imagem','story'].includes(p.tipo)&&tela.length!==1)e('imagem e story têm 1 lâmina');
    if(p.rede&&(p.rede!=='linkedin'||p.tipo!=='imagem'))e('LinkedIn aceita só tipo imagem');
    if(p.rede){for(const d of tela)d.corp=true;
      if(tela.some(d=>d.titi||d.meme||d.balao))e('LinkedIn é corporativo: sem Titi, balão ou meme');
      if(/quiz|\bmeme|kkk|😂|🤣/i.test(tudo))e('LinkedIn é corporativo: sem quiz, meme ou piada')}
    for(const d of tela)if(d.meme&&d.meme.length!==2)e('meme tem 2 quadros');
    if(p.tipo==='story'){if(p.legenda)e('story não tem legenda');p.legenda=''}
    if(p.tipo==='reel'){const s=tela.reduce((a,c)=>a+c.seg,0);if(!(s>=8&&s<=35))e(`Reels com ${s}s: use de 8 a 35`)}
    const h=(p.legenda.match(/#[\p{L}\d_]+/gu)||[]).length;if(p.tipo!=='story'&&(p.rede?h<1||h>3:h<3||h>6))e(h+' hashtags: use de '+(p.rede?'1 a 3':'3 a 6'));
    if(p.legenda.length>(p.rede?1500:900))e('legenda longa demais');
    if(/R\$|\bpre[çc]o de custo|promo[çc][ãa]o|gr[áa]tis|desconto|menor pre[çc]o|garantid/i.test(tudo))e('fala de preço, promoção ou promessa: não pode');
    if(/\bnatal|natalin|papai noel|🎄|🎅/i.test(tudo))e('não citar Natal (decisão do Denison): use "boas festas"');
    if(/voa(?! alto)|350 ?g/i.test(tudo))e('slogan incompleto ("que voa alto") ou peso errado');
    for(const f of new Set(tela.flatMap(d=>[...(d.fotos||[]),...[...(d.opcoes||[]),...(d.meme||[])].map(o=>o.foto).filter(Boolean)]))){
      const x=at.get(f);if(!x)e(`foto "${f}" não é de produto ativo no site`);else if(x.disponivel===false)avisos.push(`${p.id}: ${x.nome} está em falta hoje`);
    }
  }
}
const url=pathToFileURL(path.join(__dirname,'modelo.html')).href;
async function pagina(b,h){const p=await b.newPage({viewport:{width:1080,height:h}});await p.goto(url);return p}
const foto=(p,f)=>p.screenshot({path:f,type:'jpeg',quality:92});

(async()=>{
  await confere();
  if(erros.length){console.error('CORRIJA:\n- '+erros.join('\n- '));process.exit(1)}
  fs.mkdirSync(dir,{recursive:true});
  const posts=R.posts.filter(p=>!so||p.id===so),b=await chromium.launch(),folha=[];
  for(const p of posts){
    let capa,ultimo;
    if(p.tipo!=='reel'){
      const st=p.tipo==='story',g=await pagina(b,st?1920:1350);
      for(const [i,d] of p.laminas.entries()){
        if(d.pronta){const f=path.join(dir,`${p.id}-${i+1}.jpg`);fs.copyFileSync(path.join(RAIZ,d.pronta),f);folha.push(f);capa??=f;continue}
        erros.push(...await g.evaluate(([d,i,s])=>mostraLamina(d,i,s),[d,`${p.id} lâmina ${i+1}`,st]));
        const f=path.join(dir,`${p.id}-${i+1}.jpg`);await foto(g,f);folha.push(f);capa??=f;
      }
      await g.close();
    }else{
      const g=await pagina(b,1920),r=await g.evaluate(([c,i])=>montaReel(c,i),[p.cenas,p.id]);erros.push(...r.pb);
      for(const [i,t] of r.fins.entries()){await g.evaluate(t=>setT(t),t);const f=path.join(tmp,`${p.id}-c${i}.jpg`);await foto(g,f);folha.push(f);if(!i){capa=path.join(dir,p.id+'-capa.jpg');fs.copyFileSync(f,capa)}}
      await g.close();
      if(!semVideo&&!erros.length){
        const n=Math.round(r.len*FPS),W=Math.min(4,os.cpus().length),q=path.join(tmp,p.id);fs.mkdirSync(q);
        await Promise.all([...Array(W)].map(async(_,w)=>{const bb=await chromium.launch(),g=await pagina(bb,1920);await g.evaluate(([c,i])=>montaReel(c,i),[p.cenas,p.id]);
          for(let i=Math.floor(n*w/W);i<Math.floor(n*(w+1)/W);i++){await g.evaluate(t=>setT(t),i/FPS);await foto(g,path.join(q,String(i).padStart(5,'0')+'.jpg'))}await bb.close()}));
        const wav=path.join(tmp,p.id+'.wav');
        X('python3',[path.join(RAIZ,'tools/trilha_forro.py'),String(r.len),wav,String(p.musica||1),String(p.tom||0)],{cwd:tmp});
        X('ffmpeg',['-v','error','-y','-framerate',FPS,'-i',path.join(q,'%05d.jpg'),'-i',wav,'-c:v','libx264','-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',path.join(dir,p.id+'.mp4')].map(String));
        fs.rmSync(q,{recursive:true});
      }
    }
    if(p.story){const g=await pagina(b,1920);await g.evaluate(([c,r])=>mostraStory(c,r),[pathToFileURL(capa).href,p.tipo==='reel']);const f=path.join(dir,p.id+'-story.jpg');await foto(g,f);folha.push(f);await g.close()}
  }
  // folha de conferência
  const g=await b.newPage({viewport:{width:1560,height:400}});
  await g.goto(url);await g.setContent('<body style="margin:0;background:#222;display:flex;flex-wrap:wrap;gap:12px;padding:12px">'+folha.map(f=>`<img style="height:560px" src="data:image/jpeg;base64,${fs.readFileSync(f,'base64')}">`).join(''));
  await g.screenshot({path:path.join(dir,'folha.jpg'),type:'jpeg',quality:80,fullPage:true});await b.close();
  // pedidos prontos para o Metricool (createScheduledPost)
  const ag=[];
  const li=[];
  for(const p of R.posts){
    if(p.rede==='linkedin'){li.push({id:p.id,quando:p.quando,texto:p.legenda,imagem:`${RAW}${p.id}-1.jpg`});continue}
    const mk=(quando,o)=>({blogId:'8664115',date:quando+':00-03:00',info:{autoPublish:true,draft:false,providers:[{network:'instagram'}],publicationDate:{dateTime:quando+':00',timezone:'America/Sao_Paulo'},...o}});
    ag.push(mk(p.quando,p.tipo==='reel'?{text:p.legenda,media:[RAW+p.id+'.mp4'],videoThumbnailUrl:RAW+p.id+'-capa.jpg',instagramData:{type:'REEL',showReelOnFeed:true}}:{text:p.legenda,media:p.laminas.map((_,i)=>`${RAW}${p.id}-${i+1}.jpg`),instagramData:{type:p.tipo==='story'?'STORY':'POST'}}));
    if(p.story)ag.push(mk(p.story,{text:'',media:[RAW+p.id+'-story.jpg'],instagramData:{type:'STORY'}}));
  }
  fs.writeFileSync(path.join(dir,'agendar.json'),JSON.stringify(ag,null,1));if(li.length)fs.writeFileSync(path.join(dir,'linkedin.json'),JSON.stringify(li,null,1));fs.rmSync(tmp,{recursive:true,force:true});
  avisos.forEach(a=>console.log('AVISO '+a));
  if(erros.length){console.error('CORRIJA:\n- '+erros.join('\n- '));process.exit(1)}
  console.log(`Pronto: ${dir} (${ag.length} agendamentos no Instagram, ${li.length} posts do LinkedIn). Confira folha.jpg.`);
})().catch(e=>{console.error(e);process.exit(1)});
