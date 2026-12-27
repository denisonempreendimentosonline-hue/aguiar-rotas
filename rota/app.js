{
'use strict';
const DN=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const RES={prosp:'Prospecção registrada',venda:'Houve venda',sem_venda:'Sem venda',fechado:'Fechado / ausente',pulou:'Pulou hoje',nao_vis:'Não visitado'};
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const hoje=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const hora=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())};
const brl=v=>'R$ '+(+v||0).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const num=(v,d=1)=>(+v||0).toFixed(d).replace('.',',');
const diasDesde=iso=>{if(!iso)return null;const[y,m,d]=iso.split('-').map(Number);return Math.floor((new Date().setHours(0,0,0,0)-new Date(y,m-1,d))/864e5)};
const fmtData=iso=>iso?iso.split('-').reverse().join('/'):'';
const DNL=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
const dowISO=iso=>{const[y,m,d]=iso.split('-').map(Number);return new Date(y,m-1,d).getDay()};
let dataReg=hoje(),recentes={},trocaReg=false;const passado=()=>dataReg!==hoje();
const rotuloData=()=>'rota de '+DNL[dowISO(dataReg)]+', '+fmtData(dataReg);

let produtos=[],carrinho={},freqCli={},notas=[],nfFiltro='pendente',nfAberta=null;
let clientes=[],cfg={nome:'Ponto de partida',lat:null,lng:null,volta:true,vel:25,par:10,consumo:10,preco:6.84,raio:100,inativoDias:180},dia={kmIni:null,kmFim:null,gpsKm:0,res:{}};
// Sábado e domingo não têm rota: o app abre na segunda-feira que vem (versão 47)
const diaAbre=()=>{const h=new Date().getDay();return h===0||h===6?1:h};
let diaSem=diaAbre();
let prospects=[],oppAberto=false,rotas={},editRota=false,filtro='ativos',editId=null,ordem=[],arrId=null,pos=null,watchId=null,lastFix=null,avisados=new Set(),wake=null;

// ---------- utilidades de geo
function parseLoc(t){const m=String(t||'').match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);if(!m)return null;const lat=+m[1],lng=+m[2];return Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null}
function parseDias(t){const s=String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');if(/todos|diario/.test(s))return[1,2,3,4,5,6];const r=[];['dom','seg','ter','qua','qui','sex','sab'].forEach((d,i)=>{if(s.includes(d))r.push(i)});return r}
const reta=(a,b)=>{const R=6371,r=x=>x*Math.PI/180,dl=r(b.lat-a.lat),dg=r(b.lng-a.lng);const h=Math.sin(dl/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dg/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
const hav=(a,b)=>reta(a,b)*1.35;
const hasLoc=c=>c&&typeof c.lat==='number'&&typeof c.lng==='number';
const addr=c=>c.end&&c.end.replace(/[\s,]/g,'').length>3?[c.end,c.bairro,(c.cidade||'Aracaju')+' - SE'].filter(Boolean).join(', '):[c.nome,c.bairro,(c.cidade||'Aracaju')+' - SE'].filter(Boolean).join(', ');
const dest=c=>c.aprox||!hasLoc(c)?encodeURIComponent(addr(c)):c.lat+','+c.lng;
const wazeUrl=c=>'https://waze.com/ul?'+(c.aprox||!hasLoc(c)?'q='+encodeURIComponent(addr(c)):'ll='+c.lat+','+c.lng)+'&navigate=yes';
const gmapsUrl=c=>'https://www.google.com/maps/dir/?api=1&destination='+dest(c);
const ativo=c=>c.status!=='inativo';

function otimizar(pts,start,volta,fim){
  if(!pts.length)return[];
  let rest=pts.slice(),cur=start||rest[0],out=[];
  while(rest.length){let bi=0,bd=1e9;rest.forEach((p,i)=>{const d=hav(cur,p);if(d<bd){bd=d;bi=i}});cur=rest.splice(bi,1)[0];out.push(cur)}
  const seq=o=>{const s=start?[start,...o]:o.slice();if(fim)s.push(fim);else if(start&&volta)s.push(start);return s};
  const len=s=>{let t=0;for(let i=1;i<s.length;i++)t+=hav(s[i-1],s[i]);return t};
  let best=len(seq(out)),imp=true,guard=0;
  while(imp&&guard++<60){imp=false;for(let i=0;i<out.length-1;i++)for(let k=i+1;k<out.length;k++){const c=out.slice(0,i).concat(out.slice(i,k+1).reverse(),out.slice(k+1));const l=len(seq(c));if(l<best-1e-6){best=l;out=c;imp=true}}}
  return out;
}

// Rota por bairro (versão 32): primeiro decide a ordem dos bairros (pelo centro de cada um), depois faz todos os clientes
// de um bairro antes de passar ao próximo. Dentro do bairro, a última parada fica do lado do bairro seguinte.
const bairroKey=c=>{const b=String(c.bairro||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'').replace(/ss/g,'c');return b?b+'|'+String(c.cidade||'aracaju').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]/g,''):'_'+c.id};
function porBairro(pts,start,volta){
  if(pts.length<3)return otimizar(pts,start,volta);
  const g=new Map();pts.forEach(p=>{const k=bairroKey(p);if(!g.has(k))g.set(k,[]);g.get(k).push(p)});
  if(g.size<2)return otimizar(pts,start,volta);
  // centro do bairro: mediana dos pontos (um ponto errado não arrasta o bairro para longe)
  const med=a=>{a=a.slice().sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2};
  const grupos=[...g.values()].map(l=>({l,lat:med(l.map(p=>p.lat)),lng:med(l.map(p=>p.lng))}));
  const ordG=otimizar(grupos,start,volta);
  // com volta para casa, o sentido da volta não muda o km: começa pelo bairro mais perto de casa
  if(start&&volta&&ordG.length>1&&hav(start,ordG[ordG.length-1])<hav(start,ordG[0]))ordG.reverse();
  let cur=start||null,out=[];
  ordG.forEach((gr,i)=>{const prox=ordG[i+1]||(volta&&start?start:null);const o=otimizar(gr.l,cur||gr,false,prox);out=out.concat(o);cur=o[o.length-1]});
  return out;
}

// ---------- armazenamento: Supabase (app publicado) ou local (prévia)
const CONF=window.AGUIAR_CONFIG||{};
let sb=null;
if(CONF.supabaseUrl&&CONF.supabaseKey&&window.supabase)sb=window.supabase.createClient(CONF.supabaseUrl,CONF.supabaseKey);
const LS='aguiar-v2';
// ---------- fila de envio (versão 48): toda visita, cliente, oportunidade e rota montada é guardada primeiro no celular e só sai da fila quando o banco confirma.
// fila[k] = {b: última cópia do banco em que a mudança se baseou (texto ou null), d: como está no celular, env: última tentativa}. k = 'tabela|id'. Cada item tem a própria chave no localStorage.
// Ao enviar, lê o banco e junta campo a campo (juntar): só vai o que mudou neste celular. Assim, sem sinal ou com dois celulares, um não apaga o outro.
const comBanco=!!(CONF.supabaseUrl&&CONF.supabaseKey),FL='aguiar-fila:',LB='aguiar-base',ESP=6000;
const isoDia=id=>/^\d{4}-\d{2}-\d{2}$/.test(id),chv=(t,id)=>t+'|'+id,parK=k=>{const i=k.indexOf('|');return[k.slice(0,i),k.slice(i+1)]},copia=x=>JSON.parse(JSON.stringify(x));
const canon=x=>x==null?'null':Array.isArray(x)?'['+x.map(canon).join(',')+']':typeof x==='object'?'{'+Object.keys(x).filter(k=>x[k]!=null).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
let fila={},base={},nfFila={},filaFalhou=false,enviando=null,carregou=false;
function juntar(b,l,s,ehDia){
  const semB=!b;b=b||{};l=l||{};s=s||{};const o={...s};
  for(const k of new Set([...Object.keys(b),...Object.keys(l)])){
    if(ehDia&&(k==='res'||k==='receb')){
      const r={...(s[k]||{})},bb=b[k]||{},ll=l[k]||{};
      for(const c of new Set([...Object.keys(bb),...Object.keys(ll)])){
        if(canon(bb[c])===canon(ll[c]))continue;
        if(ll[c]===undefined)delete r[c];
        else if(ll[c].r==='nao_vis'&&ll[c].auto&&r[c])continue; // "não visitado" automático nunca apaga uma visita marcada em outro celular
        else r[c]=ll[c]}
      if(l[k]||s[k])o[k]=r;
    }else if(ehDia&&(k==='gpsKm'||k==='kmEstim')){
      const S=+s[k]||0,L=+l[k]||0,B=+b[k]||0;if(L!==B)o[k]=semB?Math.max(S,L):S===L?L:Math.max(0,S+L-B);
    }else if(canon(b[k])!==canon(l[k])){if(l[k]===undefined)delete o[k];else o[k]=l[k]}
  }
  return o;
}
const poeFila=k=>{try{if(fila[k])localStorage.setItem(FL+k,JSON.stringify(fila[k]));else localStorage.removeItem(FL+k)}catch(e){}};
const poeNf=()=>{try{Object.keys(nfFila).length?localStorage.setItem('aguiar-fila-nf',JSON.stringify(nfFila)):localStorage.removeItem('aguiar-fila-nf')}catch(e){}};
// A base dos dias fica gravada; a dos clientes, oportunidades e rotas é a própria cópia do celular
function poeBase(k,v){base[k]=v==null?null:JSON.stringify(v);if(k.startsWith('dias|')&&isoDia(k.slice(5)))try{const o={};Object.keys(base).filter(x=>x.startsWith('dias|')&&isoDia(x.slice(5))&&base[x]).sort().slice(-20).forEach(x=>{o[x]=base[x]});localStorage.setItem(LB,JSON.stringify(o))}catch(e){}}
const lerBase=k=>base[k]?JSON.parse(base[k]):null;
function lerFila(){try{for(let i=0;i<localStorage.length;i++){const n=localStorage.key(i);if(n.startsWith(FL))try{fila[n.slice(FL.length)]=JSON.parse(localStorage.getItem(n))}catch(e){}}
  base=JSON.parse(localStorage.getItem(LB)||'{}')||{};nfFila=JSON.parse(localStorage.getItem('aguiar-fila-nf')||'{}')||{}}catch(e){}}
const nFila=()=>Object.keys(fila).length+Object.keys(nfFila).length;
const nVisitas=()=>Object.keys(fila).reduce((n,k)=>{const[t,id]=parK(k);if(t!=='dias'||!isoDia(id))return n;const b=(JSON.parse(fila[k].b||'null')||{}).res||{},l=fila[k].d.res||{};return n+[...new Set([...Object.keys(b),...Object.keys(l)])].filter(c=>canon(b[c])!==canon(l[c])).length},0);
// Chegou uma cópia do banco: junta com o que ainda não foi enviado e devolve o que vai para a tela
function recebe(t,id,srv){const k=chv(t,id),p=fila[k],d=srv?copia(srv):{};
  if(p){if(p.env&&srv&&canon(srv)===p.env.m)p.b=p.env.s;const j=juntar(JSON.parse(p.b||'null'),p.d,d,isoDia(id));p.d=copia(j);p.b=srv?JSON.stringify(srv):null;delete p.env;poeFila(k);poeBase(k,srv);return j}
  poeBase(k,srv);return d}
// Linhas do banco + o que foi criado aqui e ainda não subiu. Quem foi excluído no banco sai da fila
function recebeLista(t,rows){const l=rows.map(r=>({...recebe(t,r.id,{...r.data,id:r.id}),id:r.id})),tem=new Set(rows.map(r=>r.id));
  Object.keys(fila).forEach(k=>{const[a,id]=parK(k);if(a!==t||tem.has(id))return;if(fila[k].b){delete fila[k];poeFila(k)}else l.push(copia(fila[k].d))});return l}
function naTela(t,id){if(t==='clientes')return clientes.find(x=>x.id===id);if(t==='prospects')return prospects.find(x=>x.id===id);if(!isoDia(id))return rotas[id.slice(5)];return id===dataReg?dia:recentes[id]}
function guarda(t,id,d){
  if(!comBanco)return Promise.resolve(true);
  const k=chv(t,id),p=fila[k];if(p)p.d=copia(d);else fila[k]={b:base[k]||null,d:copia(d)};poeFila(k);
  return Promise.race([envia(),new Promise(r=>setTimeout(()=>r(false),ESP))]).then(ok=>{if(!ok&&nFila()){filaFalhou=true;mostraFila()}return ok});
}
// Sem sessão o banco responde vazio, sem erro. Vazio assim não pode virar "dia sem vendas" nem "cliente excluído"
async function exigeSessao(){const{data}=await sb.auth.getSession();if(!data||!data.session)throw new Error('sem sessão')}
const prazoRede=q=>typeof AbortSignal!=='undefined'&&AbortSignal.timeout?q.abortSignal(AbortSignal.timeout(20000)):q;
async function enviaUm(k){
  const p=fila[k],[t,id]=parK(k),ehDia=t==='dias'&&isoDia(id);
  const{data:row,error}=await prazoRede(sb.from(t).select('data').eq('id',id)).maybeSingle();if(error)throw error;
  if(fila[k]!==p)return;
  const srv=row?(t==='dias'?row.data:{...row.data,id}):null;
  if(!srv)await exigeSessao();if(fila[k]!==p)return;
  if(!srv&&p.b&&t!=='dias'){delete fila[k];poeFila(k);return} // foi excluído no banco
  if(p.env&&srv&&canon(srv)===p.env.m)p.b=p.env.s; // a tentativa anterior chegou, só a resposta se perdeu
  const env=copia(p.d),m=juntar(JSON.parse(p.b||'null'),env,srv,ehDia);
  p.env={s:JSON.stringify(env),m:canon(m)};poeFila(k);
  if(!srv||canon(srv)!==canon(m)){const{error:e2}=await prazoRede(sb.from(t).upsert({id,data:m,...(t==='clientes'?{updated_at:new Date().toISOString()}:{})}));if(e2)throw e2}
  if(fila[k]!==p)return;
  poeBase(k,m);
  if(canon(p.d)===canon(env))delete fila[k];else{p.d=juntar(env,p.d,m,ehDia);p.b=JSON.stringify(m);delete p.env}
  poeFila(k);
  const doc=naTela(t,id);if(!doc)return;
  const novo=juntar(env,doc,m,ehDia);if(canon(novo)===canon(doc))return;
  Object.keys(doc).forEach(x=>{if(!(x in novo)&&doc[x]!=null)delete doc[x]});Object.assign(doc,copia(novo));if(ehDia&&!doc.res)doc.res={};
  return true;
}
function envia(){
  if(!nFila())return Promise.resolve(true);if(!sb)return Promise.resolve(false);
  if(enviando)return enviando.then(()=>nFila()?envia():true,()=>false);
  enviando=(async()=>{
    let mudou=false,erro=null;
    try{await exigeSessao();
      const ord=k=>k.startsWith('clientes|')?0:k.startsWith('dias|')?2:1; // cliente antes da visita: o banco só cria a venda se o cliente existir
      for(const k of Object.keys(fila).sort((a,b)=>ord(a)-ord(b)))if(fila[k])try{if(await enviaUm(k))mudou=true}catch(e){erro=e}
      for(const v of Object.keys(nfFila)){if(fila['dias|'+v.slice(0,10)])continue;const st=nfFila[v];
        const{error}=await prazoRede(sb.from('crm_pedidos').update({nf_status:st}).eq('visita_id',v).in('nf_status',['pendente','dispensada']));if(error)erro=error;else if(nfFila[v]===st){delete nfFila[v];poeNf()}}
    }catch(e){erro=e}
    enviando=null;filaFalhou=!!erro;cacheSave();mostraFila();if(mudou)render();
    if(erro){console.warn('fila de envio',erro);throw erro}
  })();
  return enviando.then(()=>nFila()?envia():true,()=>false);
}
function mostraFila(){
  const b=$('filaBar');if(!b)return;const n=nFila(),v=nVisitas(),mostra=n>0&&filaFalhou;b.hidden=!mostra;
  if(mostra){$('filaTxt').innerHTML=`<b>Falta enviar${v?' '+v+(v===1?' visita':' visitas'):' uma alteração'}.</b> Está guardado neste celular e vai sozinho quando o sinal voltar.`;$('status').textContent='Falta enviar'}
  else if(carregou)$('status').textContent='Sincronizado';
}
let tentando=false;
async function tentaDeNovo(){
  if(!sb||tentando||$('app').hidden||arr)return;tentando=true;
  try{const havia=filaFalhou&&nFila();
    if(!carregou){try{await store.load();await store.loadRecentes();$('status').textContent='Sincronizado';fillCfg();render();carregarNotas();carregarAbertos();carregarMetas(true)}catch(e){}}
    if(nFila()){const ok=await envia();if(ok&&havia){toast('Sinal de volta: <b>tudo foi enviado</b>.',5000);atualizaProdutos();carregarNotas()}}
  }finally{tentando=false}
}
setInterval(()=>{if(!carregou||nFila())tentaDeNovo()},20000);
window.addEventListener('online',()=>tentaDeNovo());
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(!carregou||nFila()))tentaDeNovo()});
const cacheSave=()=>{try{localStorage.setItem(LS,JSON.stringify({clientes,prospects,cfg,rotas,produtos,dias:passado()?{}:{[hoje()]:dia}}))}catch(e){}};
const diaVazio=()=>({kmIni:null,kmFim:null,gpsKm:0,res:{}});
// Dia sem leitura do banco: o que falta enviar, senão a última cópia do banco, senão vazio (vazio e sem base: ao salvar, só acrescenta)
const diaGuardado=iso=>{const k='dias|'+iso;return fila[k]?copia(fila[k].d):lerBase(k)};
const cacheLoad=()=>{lerFila();try{const d=JSON.parse(localStorage.getItem(LS)||'null');if(d){clientes=d.clientes||[];cfg={...cfg,...d.cfg};dia={...dia,...((d.dias||{})[hoje()]||{})};rotas=d.rotas||{};prospects=d.prospects||[];produtos=d.produtos||[]}
  if(!comBanco)return;
  const g=diaGuardado(hoje());if(g)dia={...diaVazio(),...g};
  for(const[t,l]of[['clientes',clientes],['prospects',prospects]]){l.forEach((x,i)=>{const p=fila[chv(t,x.id)];if(p)l[i]=copia(p.d);else base[chv(t,x.id)]=JSON.stringify(x)});
    Object.keys(fila).forEach(k=>{const[a,id]=parK(k);if(a===t&&!l.some(x=>x.id===id))l.push(copia(fila[k].d))})}
  Object.keys(rotas).forEach(i=>{const k='dias|rota-'+i;if(!fila[k])base[k]=JSON.stringify(rotas[i])});
  Object.keys(fila).forEach(k=>{if(k.startsWith('dias|rota-'))rotas[k.slice(10)]=copia(fila[k].d)});
}catch(e){}};
const store={
  async load(){
    if(!comBanco){cacheLoad();if(!clientes.length){try{const r=await fetch('clientes.json');if(r.ok){clientes=await r.json();cacheSave()}}catch(e){}}if(!prospects.length){try{const r=await fetch('prospects.json');if(r.ok){prospects=await r.json();cacheSave()}}catch(e){}}return}
    if(!sb)throw new Error('sem conexão');
    await exigeSessao();
    const iso=dataReg,[a,b,c,d,e]=await Promise.all([sb.from('clientes').select('id,data'),sb.from('config').select('data').eq('id','geral').maybeSingle(),sb.from('dias').select('data').eq('id',iso).maybeSingle(),sb.from('dias').select('id,data').gte('id','rota-'+hoje()).lt('id','rota-9'),sb.from('prospects').select('id,data')]);
    const er=[a,b,c,d,e].find(x=>x.error);if(er)throw er.error;await exigeSessao(); // faltou uma parte: fica com a cópia do celular, nunca com o dia vazio
    clientes=recebeLista('clientes',a.data);
    if(b.data)cfg={...cfg,...b.data.data};
    if(iso===dataReg)dia={...diaVazio(),...recebe('dias',iso,c.data?c.data.data:null)};
    const rt={};(d.data||[]).forEach(x=>{rt[x.id.slice(5)]=recebe('dias',x.id,x.data)});Object.keys(fila).forEach(k=>{if(k.startsWith('dias|rota-')&&!rt[k.slice(10)])rt[k.slice(10)]=copia(fila[k].d)});rotas=rt;
    prospects=recebeLista('prospects',e.data||[]);
    carregou=true;
    try{const em=await sb.from('config').select('data').eq('id','empresa').maybeSingle();if(em.data)empresa=em.data.data||{}}catch(err){}
    try{const pr=await sb.from('crm_produtos').select('id,nome,unidade,preco,custo,ncm,estoque,distribuidor_id').eq('ativo',true).order('nome');if(!pr.error)produtos=pr.data||[]}catch(err){}
    cacheSave();
  },
  // saveCliente, saveProspect, saveRota e saveDia devolvem true (o banco confirmou) ou false (guardado no celular, vai sozinho depois)
  async saveCliente(c){const i=clientes.findIndex(x=>x.id===c.id);if(i<0)clientes.push(c);else clientes[i]=c;cacheSave();return guarda('clientes',c.id,c)},
  async saveMany(list){list.forEach(c=>{const i=clientes.findIndex(x=>x.id===c.id);if(i<0)clientes.push(c);else clientes[i]=c});cacheSave();if(sb){for(let i=0;i<list.length;i+=200){const{error}=await sb.from('clientes').upsert(list.slice(i,i+200).map(c=>({id:c.id,data:c,updated_at:new Date().toISOString()})));if(error)throw error}list.forEach(c=>{const k=chv('clientes',c.id);delete fila[k];poeFila(k);poeBase(k,c)})}else if(comBanco)throw new Error('sem conexão')},
  async delCliente(id){if(!sb&&comBanco)throw new Error('sem conexão');if(sb){const{error}=await sb.from('clientes').delete().eq('id',id);if(error)throw error}clientes=clientes.filter(c=>c.id!==id);const k=chv('clientes',id);delete fila[k];poeFila(k);cacheSave()},
  async saveCfg(){cacheSave();if(sb){const{error}=await sb.from('config').upsert({id:'geral',data:cfg});if(error)throw error}},
  async saveProspect(p){const i=prospects.findIndex(x=>x.id===p.id);if(i<0)prospects.push(p);else prospects[i]=p;cacheSave();return guarda('prospects',p.id,p)},
  async saveRota(dt){cacheSave();return guarda('dias','rota-'+dt,rotas[dt]||{})},
  async saveDia(){if(!passado()&&!modoNoite&&isHojeSel()&&ordem.length)dia.plano=planoIds();cacheSave();if(passado())recentes[dataReg]=dia;return guarda('dias',dataReg,dia)},
  async loadRecentes(){if(!sb)return;const o=new Date();o.setDate(o.getDate()-14);const ini=o.getFullYear()+'-'+pad(o.getMonth()+1)+'-'+pad(o.getDate());const{data,error}=await sb.from('dias').select('id,data').gte('id',ini).lt('id',hoje());if(error)throw error;await exigeSessao();const n={};(data||[]).forEach(x=>{if(x.id===dataReg){n[x.id]=dia;return}const d=recebe('dias',x.id,x.data);if(d.res&&Object.keys(d.res).length)n[x.id]=d});Object.keys(fila).forEach(k=>{const i=k.slice(5);if(k.startsWith('dias|')&&isoDia(i)&&i>=ini&&i<hoje()&&!n[i])n[i]=copia(fila[k].d)});recentes=n},
  async loadDia(){const iso=dataReg;
    if(!comBanco){let d={};if(!passado()){try{d=(JSON.parse(localStorage.getItem(LS)||'{}').dias||{})[hoje()]||{}}catch(e){}}dia={...diaVazio(),...d};return}
    dia={...diaVazio(),...(diaGuardado(iso)||{})}; // sem internet, nunca fica na tela o dia que estava aberto antes
    if(!sb)throw new Error('sem conexão');
    const{data,error}=await sb.from('dias').select('data').eq('id',iso).maybeSingle();if(error)throw error;await exigeSessao();
    if(iso===dataReg)dia={...diaVazio(),...recebe('dias',iso,data?data.data:null)}}
};
const falha=e=>toast('Não foi possível salvar agora. Confira a internet e tente de novo.'+(e&&e.message?' ('+e.message+')':''));

// ---------- toast
let tt;function toast(html,ms=3500){const t=$('toast');t.innerHTML=html;t.style.display='block';clearTimeout(tt);tt=setTimeout(()=>t.style.display='none',ms)}

// ---------- regiões (config geral.regioes)
const nrm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const nci=s=>nrm(s).replace(/^nossasenhora/,'nsra').replace(/^nsenhora/,'nsra');
// Roteiro por zona, de 15 em 15 dias (versão 36): config geral.roteiro = {inicio (segunda), semanas, regioes}.
// Antes do início vale a lista antiga (geral.regioes). A semana do ciclo sai da data: 1 e 3 = Zona Sul, 2 e 4 = Zona Norte e Centro.
// Em cada região, "semanas" diz quando ela roda; "alt" são cidades que só entram em algumas dessas semanas (Lagarto e Estância se alternam).
const rotNovo=()=>cfg.roteiro&&Array.isArray(cfg.roteiro.regioes)?cfg.roteiro:null;
const regioesEm=iso=>{const t=rotNovo();return t&&iso>=t.inicio?t.regioes:Array.isArray(cfg.regioes)?cfg.regioes:[]};
const regioes=()=>regioesEm(dataSel());
const semCiclo=iso=>{const t=rotNovo();return t&&iso>=t.inicio?Math.floor(Math.round((new Date(iso+'T12:00')-new Date(t.inicio+'T12:00'))/864e5)/7)%(+t.semanas||2)+1:0};
const naSemana=(o,iso)=>!o.semanas||o.semanas.includes(semCiclo(iso));
const altDe=(r,c)=>{const ci=nci(c.cidade);return ci.length>=4?(r.alt||[]).find(a=>a.cidades.some(x=>nci(x).startsWith(ci)))||null:null};
const nomeReg=(r,iso)=>r.nome+(r.alt||[]).filter(a=>naSemana(a,iso)).map(a=>' e '+a.nome).join('');
const zonaEm=iso=>{const r=regioesEm(iso).find(x=>x.zona&&naSemana(x,iso));return r?r.zona:''};
function regiaoDe(c,rs=regioes()){
  if(c.noite)return null; // só atende à noite: não entra em nenhuma rota do dia
  const ci=nci(c.cidade),b=nrm(c.bairro);
  for(const r of rs){if(ci.length>=4&&ci!=='aracaju'&&(r.cidades||[]).some(x=>nci(x).startsWith(ci)))return r}
  if(b&&(!ci||ci==='aracaju'))for(const r of rs){if((r.bairros||[]).some(x=>nrm(x)===b))return r}
  return c.regiao?rs.find(x=>x.id===c.regiao)||null:null;
}
// Dias livres (versão 39, pedido do Denison): sábado, domingo e feriado não têm rota. Feriados e folgas em config geral.feriados = {'AAAA-MM-DD':'nome'} (false = vai trabalhar).
// Só vale de 26/12/2026 em diante, para não mexer no histórico.
const livre=iso=>{if(iso<'2026-12-26')return'';const w=dowISO(iso),f=(cfg.feriados||{})[iso];return f?String(f):w===0?'domingo':w===6?'sábado':''};
// Folga ou feriado de segunda a sexta. A meta desse dia passa para o próximo dia de trabalho e vai acumulando (versão 45). Mesma regra no CRM.
const semTrab=iso=>{const w=dowISO(iso),f=(cfg.feriados||{})[iso];return w>0&&w<6&&f?String(f):''};
const ehFolga=iso=>/^folga/i.test(semTrab(iso));
const acumMeta=iso=>{let n=0;for(let i=1;i<60;i++){const x=isoAdd(iso,-i),w=dowISO(x);if(w===0||w===6)continue;if(!semTrab(x))break;n++}return n};
const metaDia=iso=>{const w=dowISO(iso);return w===0||w===6||semTrab(iso)?0:(+(metas&&metas.dia)||0)*(1+acumMeta(iso))};
const proxTrab=iso=>{for(let i=1;i<60;i++){const x=isoAdd(iso,i),w=dowISO(x);if(w>0&&w<6&&!semTrab(x))return x}return''};
const passaMeta=iso=>{const x=proxTrab(iso),m=x&&metaDia(x);return m?`A meta deste dia passa para ${DNL[dowISO(x)]}, ${dm(x)}, que fica com <b>${brl(m)}</b>.`:''};
const proxReg=(r,iso)=>{for(let i=1;i<190;i++){const x=isoAdd(iso,i);if(!livre(x)&&+r.dia===dowISO(x)&&naSemana(r,x))return x}return''};
const regBruta=iso=>regioesEm(iso).find(r=>r.tipo==='semana'&&+r.dia===dowISO(iso)&&naSemana(r,iso))||null;
const noDia=(c,d,iso=dataDia(d))=>{if(c.noite||livre(iso))return false;const r=regiaoDe(c,regioesEm(iso));if(!r)return(c.dias||[]).includes(d);if(r.tipo!=='semana'||+r.dia!==d||!naSemana(r,iso))return false;const a=altDe(r,c);return !a||naSemana(a,iso)};
const regDoDia=d=>{const iso=dataDia(d);if(livre(iso))return null;return regioesEm(iso).find(r=>r.tipo==='semana'&&+r.dia===d&&naSemana(r,iso))||null};
const rotRegiao=(r,c)=>r?(r.tipo==='semana'?DN[r.dia]+(r.semanas?' de '+(c&&altDe(r,c)?'30 em 30':'15 em 15')+' dias':''):r.semDia?'sem dia fixo':'a cada '+(r.cada||15)+' dias'):'';
let ultVis={};
async function carregarUltVis(){if(!sb)return;try{const o=new Date();o.setDate(o.getDate()-90);const{data}=await sb.from('crm_visitas').select('cliente_id,data').neq('resultado','nao_vis').gte('data',o.getFullYear()+'-'+pad(o.getMonth()+1)+'-'+pad(o.getDate()));const m={};(data||[]).forEach(v=>{if(!m[v.cliente_id]||v.data>m[v.cliente_id])m[v.cliente_id]=v.data});ultVis=m;render()}catch(e){}}
function ultRegiao(r){let u=null;clientes.forEach(c=>{if(ativo(c)&&regiaoDe(c)===r){const d=ultVis[c.id]||(dia.res[c.id]&&isHojeSel()?hoje():null);if(d&&(!u||d>u))u=d}});return u}
const diasAte=iso=>iso?Math.round((new Date(hoje()+'T12:00')-new Date(iso+'T12:00'))/864e5):null;

// ---------- rota
function dataDia(s){if(passado()&&s===dowISO(dataReg))return dataReg;const d=new Date();d.setDate(d.getDate()+((s-d.getDay()+7)%7));return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function dataSel(){return passado()?dataReg:dataDia(diaSem)}
// Rota da noite (versão 41): fica em rotas[data].noite, separada da rota do dia. Com modoNoite ligado, a tela inteira mostra e muda só ela.
let modoNoite=false;
const custom=()=>{const r=rotas[dataSel()]||{};return modoNoite?{...(r.noite||{}),soProsp:true}:r};
const nNoite=iso=>{const n=(rotas[iso]||{}).noite;return n?(n.prosp||[]).filter(id=>prospects.some(p=>p.id===id)).length+(n.extra||[]).filter(id=>clientes.some(c=>c.id===id)).length:0};
function rotaDoDia(){
  const cu=custom(),fora=new Set(cu.fora||[]),extra=new Set(cu.extra||[]),rTroca=cu.regiao&&regioes().find(r=>r.id===cu.regiao);
  const doDia=clientes.filter(c=>!fora.has(c.id)&&((!cu.soProsp&&ativo(c)&&(rTroca?regiaoDe(c)===rTroca:noDia(c,diaSem)))||extra.has(c.id))).sort((a,b)=>String(a.nome).localeCompare(b.nome));
  const pp=(cu.prosp||[]).map(id=>prospects.find(p=>p.id===id)).filter(Boolean).map(p=>locProsp({...p,_p:true}));doDia.push(...pp);
  const start=hasLoc(cfg)?cfg:null;
  const feitos=doDia.filter(c=>dia.res[c.id]&&isHojeSel()),pend=doDia.filter(c=>!(dia.res[c.id]&&isHojeSel()));
  feitos.sort((a,b)=>String(dia.res[a.id].h).localeCompare(dia.res[b.id].h));
  const de=feitos.filter(hasLoc).length?feitos.filter(hasLoc).pop():start;
  let ord;
  if(cu.ordem){const m=new Map(pend.map(c=>[c.id,c]));const fix=cu.ordem.map(id=>m.get(id)).filter(Boolean);const resto=pend.filter(c=>!cu.ordem.includes(c.id));ord=fix.concat(porBairro(resto.filter(hasLoc),fix.filter(hasLoc).pop()||de,cfg.volta),resto.filter(c=>!hasLoc(c)))}
  else ord=porBairro(pend.filter(hasLoc),de,cfg.volta).concat(pend.filter(c=>!hasLoc(c)));
  ordem=feitos.concat(ord);
  return{sem:pend.filter(c=>!hasLoc(c)),start,fora:clientes.filter(c=>fora.has(c.id))};
}
const isHojeSel=()=>passado()||new Date().getDay()===diaSem;
const proxima=()=>ordem.find(c=>!dia.res[c.id]);

function kmPlano(start){let km=0;const s=ordem.filter(hasLoc);const seq=start?[start,...s]:s.slice();if(start&&cfg.volta&&s.length)seq.push(start);for(let i=1;i<seq.length;i++)km+=hav(seq[i-1],seq[i]);return km}

function renderDias(){
  $('days').innerHTML=[1,2,3,4,5,6].map(d=>{const n=clientes.filter(c=>ativo(c)&&noDia(c,d)).length;const st=semTrab(dataDia(d));return `<button class="chip${st?' folga':''}" data-d="${d}" aria-pressed="${d===diaSem}">${DN[d]}${d===new Date().getDay()?' (hoje)':''}<small>${st?(ehFolga(dataDia(d))?'FOLGA':'FERIADO'):livre(dataDia(d))&&!n?'livre':n}</small></button>`}).join('');
}

function ctlData(){
  if(passado())return `<div class="warn row sp" style="border-left-color:#c0392b"><span><b>Preenchendo a ${rotuloData()}.</b> O que você marcar aqui fica registrado nesse dia, e o resumo sai com essa data.</span><button class="btn pri" data-hoje="1">Voltar para hoje</button></div>`;
  const o=new Date();o.setDate(o.getDate()-1);const ontem=o.getFullYear()+'-'+pad(o.getMonth()+1)+'-'+pad(o.getDate());
  return `<div class="row" style="margin:6px 0;gap:8px;align-items:center"><span class="note" style="margin:0">Faltou preencher algum dia?</span><input type="date" class="dReg" max="${ontem}" aria-label="Escolher o dia que faltou preencher" style="width:auto;min-height:40px"></div>`;
}
async function setData(iso){
  if(!iso||iso>hoje())return;
  if(iso!==hoje()&&watchId!=null)stopGps();
  dataReg=iso;editRota=false;modoNoite=false;avisados=new Set();
  diaSem=passado()?dowISO(iso):diaAbre();
  let leu=true;try{await store.loadDia()}catch(e){leu=false}
  render();window.scrollTo(0,0);
  if(!leu)toast('Sem internet: mostrando a última cópia deste dia. O que você marcar fica guardado e vai depois.',7000);
  else if(passado())toast('Agora você está preenchendo a '+rotuloData()+'.',5000);
}
function render(){
  if(arr){arrRender=true;return}
  renderDias();$('regbox').innerHTML=ctlData();$('rdata').innerHTML=ctlData();
  const{sem,start,fora}=rotaDoDia();renderCtl(fora);
  const km=kmPlano(start),litros=km/(+cfg.consumo||10),custo=litros*(+cfg.preco||0);
  const min=Math.round(km/(+cfg.vel||25)*60+ordem.length*(+cfg.par||10));
  const nf=ordem.filter(c=>dia.res[c.id]&&dia.res[c.id].r!=='nao_vis').length,vendas=ordem.filter(c=>dia.res[c.id]&&dia.res[c.id].r==='venda');
  renderKm();
  $('kpis').innerHTML=`<div><b>${ordem.length}</b><span>paradas ${modoNoite?'à noite':'na '+DN[diaSem].toLowerCase()}</span></div><div><b>${num(km)} km</b><span>${Math.floor(min/60)}h${pad(min%60)} estimados (${ordem.length} paradas × ${+cfg.par||10} min + trânsito)</span></div><div><b>${brl(custo)}</b><span>gasolina: ${num(km)} km ÷ ${num(+cfg.consumo||10)} km/l = ${num(litros)} litros</span></div><div><b>${nf}/${ordem.length}</b><span>${isHojeSel()?vendas.length+' com venda hoje':'visitadas'}</span></div>`;
  let w='';
  if(!start)w+=`<div class="warn">Cadastre o ponto de partida em Ajustes para a rota começar dele.</div>`;
  if(sem.length&&!editRota)w+=`<div class="warn">${sem.length} cliente(s) sem endereço nem bairro ficaram no fim: ${sem.map(c=>esc(c.nome)).join(', ')}. Toque em Editar para completar.</div>`;
  if(!passado()&&new Date().getDay()!==diaSem)w+=`<div class="warn">Você está vendo o roteiro de ${DN[diaSem].toLowerCase()}. Os resultados das visitas ficam registrados na data de hoje. Para preencher um dia que já passou, escolha a data em "Faltou preencher algum dia?".</div>`;
  if(!passado())regioes().filter(r=>r.tipo==='interior'&&!r.semDia).forEach(r=>{const u=ultRegiao(r),du=diasAte(u);if(u&&du>=(+r.cada||15)&&clientes.some(c=>ativo(c)&&regiaoDe(c)===r))w+=`<div class="warn">Rota <b>${esc(r.nome)}</b>: última visita há ${du} dias. Para fazer hoje, toque em "Trocar região".</div>`});
  $('rwarn').innerHTML=w;
  renderEstoque();renderProspBox();renderIncBox();
  $('ordHint').innerHTML=!editRota&&pendIds().length>1?`<p class="note" style="margin:10px 0 6px">Para mudar a ordem, <b>segure o botão ⇅ e arraste</b>, ou só toque nele para escolher o lugar.</p>${custom().ordem?'<button class="btn" id="bOrdApp" style="margin-bottom:8px">Voltar para a ordem do app</button>':''}`:'';
  renderGps();
  const nx=proxima();
  $('stops').innerHTML=ordem.length?ordem.map((c,i)=>{
    const r=dia.res[c.id],tel=String(c.tel||'').replace(/\D/g,'').replace(/^0/,''),isNx=nx&&c.id===nx.id;
    if(c._p)return `<li data-sid="${r?'':esc(c.id)}" class="stop prosp${r?' done':isNx?' next':''}">${numPar(c,i,r)}<div><div class="pbadge">Prospecção · ainda não é cliente</div><div class="nm">${esc(c.nome)} <span class="tag g">${esc(c.tipo||'Comércio')}</span>${isNx?' <span class="tag g">próxima</span>':''}</div><div class="sub">${esc([c.end,c.bairro,c.cidade&&c.cidade!=='Aracaju'?c.cidade:''].filter(Boolean).join(' · '))}${horaTx(c)?'<br>'+horaTx(c):''}</div><div>${r?`<span class="tag ok">${esc(PST[r.s]||'Visitado')} · ${esc(r.h)}</span>`:''}${veioDe(c.id)?`<span class="tag g">era de ${esc(diaCurto(veioDe(c.id)))}</span>`:''}</div>${editRota&&!r?`<div class="acts"><button class="btn" data-up="${esc(c.id)}">▲ Subir</button><button class="btn" data-down="${esc(c.id)}">▼ Descer</button><button class="btn" data-fora="${esc(c.id)}">Tirar desta rota</button></div>`:''}<div class="acts"${editRota?' hidden':''}>${r?`${r.r==='venda'?`<button class="btn" data-imp="${esc(c.id)}">Imprimir pedido</button>`:''}<button class="btn" data-undo="${esc(c.id)}">Desfazer</button>`:`<button class="btn${isNx?' pri':''}" data-pv="${esc(c.id)}">Cheguei</button>`}<a class="btn dark" href="${wazeUrl(c)}" target="_blank" rel="noopener">Waze</a><a class="btn" href="${gmapsUrl(c)}" target="_blank" rel="noopener">Maps</a>${tel?`<a class="btn" ${zapA(tel,c.nome)}>WhatsApp</a>`:''}${!r&&!modoNoite&&!passado()?`<button class="btn" data-passa="${esc(c.id)}">Outro dia</button>`:''}</div></div></li>`;
    const dsc=diasDesde(c.ultVenda);
    const ep=entPend(c.id),dv=devido(c.id);const tags=(dv>0?`<span class="tag" style="border-color:var(--gold);color:var(--gold)">em aberto ${brl(dv)}</span>`:'')+(ep?`<span class="tag" style="border-color:var(--blue);color:var(--blue)">levar pedido ${ep.numero} do site (já pago)</span>`:'')+(veioDe(c.id)?`<span class="tag g">era de ${esc(diaCurto(veioDe(c.id)))}</span>`:'')+(c.aprox?'<span class="tag">local aproximado</span>':'')+(dsc!=null&&dsc>=60?`<span class="tag g">${dsc} dias sem comprar</span>`:'');
    const res=r?`<span class="tag ${r.r==='venda'?'ok':'no'}">${esc(RES[r.r])}${r.v?' · '+brl(r.v):''}${r.f?' · '+esc(FNOME[r.f]||r.f):''} · ${esc(r.h)}</span>`:'';
    return `<li data-sid="${r?'':esc(c.id)}" class="stop${r?' done'+(r.r==='venda'?'':' miss'):isNx?' next':''}">${numPar(c,i,r)}<div><div class="nm">${esc(c.nome)}${isNx?' <span class="tag g">próxima</span>':''}</div><div class="sub">${esc([c.end,c.bairro,c.cidade&&c.cidade!=='Aracaju'?c.cidade:''].filter(Boolean).join(' · '))}${c.obs?'<br>'+esc(c.obs):''}</div><div>${res}${tags}</div>${editRota&&!r?`<div class="acts"><button class="btn" data-up="${esc(c.id)}" aria-label="Subir">▲ Subir</button><button class="btn" data-down="${esc(c.id)}" aria-label="Descer">▼ Descer</button><button class="btn" data-fora="${esc(c.id)}">Tirar desta rota</button></div>`:''}<div class="acts"${editRota?' hidden':''}>${r?`${r.r==='venda'?`<button class="btn" data-imp="${esc(c.id)}">Imprimir pedido</button>`:''}<button class="btn" data-undo="${esc(c.id)}">Desfazer</button>`:`<button class="btn${isNx?' pri':''}" data-arr="${esc(c.id)}">Cheguei</button>`}<a class="btn dark" href="${wazeUrl(c)}" target="_blank" rel="noopener">Waze</a><a class="btn" href="${gmapsUrl(c)}" target="_blank" rel="noopener">Maps</a>${tel?`<a class="btn" ${zapA(tel,c.nome)}>WhatsApp</a>`:''}${!r&&!modoNoite&&!passado()?`<button class="btn" data-passa="${esc(c.id)}">Outro dia</button>`:''}<button class="btn" data-ed="${esc(c.id)}">Editar</button></div></div></li>`}).join(''):livre(dataSel())&&!passado()?`<li class="empty">Dia livre, sem visitas (${esc(livre(dataSel()))}).</li>`:`<li class="empty">Nenhum cliente ativo marcado para ${DN[diaSem].toLowerCase()}. Marque os dias de visita na ficha de cada cliente.</li>`;
  const pts=ordem.filter(c=>hasLoc(c)&&!dia.res[c.id]),f=p=>p===cfg||p===pos?p.lat+','+p.lng:dest(p);let gm='';
  if(pts.length){const o=pos&&isHojeSel()?pos:start;const all=o?[o,...pts]:pts.slice();if(start&&cfg.volta)all.push(start);let parts=[],i=0;while(i<all.length-1){const ch=all.slice(i,i+10);parts.push(ch);i+=ch.length-1}
    gm=parts.map((p,k)=>{const a=p[0],d=p[p.length-1],wp=p.slice(1,-1).map(f).join('%7C');return `<a class="btn pri" href="https://www.google.com/maps/dir/?api=1&origin=${f(a)}&destination=${f(d)}${wp?'&waypoints='+wp:''}&travelmode=driving" target="_blank" rel="noopener">${parts.length>1?'Trecho '+(k+1)+' no Google Maps':'Rota inteira no Google Maps'}</a>`}).join('')}
  $('gm').innerHTML=gm;
  renderSite();carregarEntregas();
  renderOpp();draw();renderLista();renderResumo();renderNeg();
}

// ---------- entregas de pedidos do site
let siteEnt=[],siteKey='',siteAt=0,siteLoad=false,remPed=null;
const DNX=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const isoAdd=(iso,n)=>{const[y,m,d]=iso.split('-').map(Number);const o=new Date(y,m-1,d+n);return o.getFullYear()+'-'+pad(o.getMonth()+1)+'-'+pad(o.getDate())};
const dm=iso=>iso?iso.split('-').reverse().slice(0,2).join('/'):'';
// WhatsApp do cliente: sempre a conversa no Atendimento do CRM (número da Aguiar), nunca o WhatsApp de quem está com o celular (versão 49, decisão do Denison).
// Os dados vão depois do # para não saírem do aparelho. o: x=texto pronto, m=aviso da Meta fora das 24 h, v=dados do aviso, p=pedido, nota=1 manda o PDF
const urlZap=(t,n,o)=>'../crm/#zap='+encodeURIComponent(JSON.stringify({t:telZap(t),n:n||'',...o})).replace(/'/g,'%27');
const zapA=(t,n,o)=>`href="${urlZap(t,n,o)}" target="aguiar-crm"`;
const abreZap=(t,n,o)=>window.open(urlZap(t,n,o),'aguiar-crm');
const telZap=t=>{t=String(t||'').replace(/\D/g,'').replace(/^0/,'');return t?(t.length<=11?'55'+t:t):''};
async function carregarEntregas(force){
  if(!sb||siteLoad)return;const d=dataSel(),k=d+'|'+hoje();
  if(!force&&k===siteKey&&Date.now()-siteAt<60000)return;
  siteLoad=true;siteKey=k;siteAt=Date.now();
  try{const{data,error}=await sb.from('crm_pedidos').select('id,numero,cliente_id,contato,total,pag_metodo,pag_status,status,entrega_prevista,entrega_original,crm_pedido_itens(descricao,qtd)').eq('origem','site').in('status',['confirmado','entregue']).gte('entrega_prevista',d===hoje()?isoAdd(d,-30):d).lte('entrega_prevista',d).order('numero');
    if(error)throw error;
    siteEnt=(data||[]).filter(x=>x.entrega_prevista===d||(d===hoje()&&x.status==='confirmado'));siteKey=k;siteAt=Date.now();
  }catch(e){console.warn('entregas',e)}
  siteLoad=false;render();
}
const entPend=id=>siteEnt.find(x=>x.cliente_id===id&&x.status==='confirmado');
// ---------- contas em aberto do cliente (pagou a anterior e levou outra)
let abertos={},recF='',recSel={},recAntigo=false,contasRec=null;
const FREC={dinheiro:'Dinheiro',pix:'Pix',cartao:'Cartão',transf:'Transferência'};
const devido=id=>(abertos[id]||[]).reduce((s,x)=>s+(+x.valor||0),0);
async function carregarAbertos(){if(!sb)return;try{const{data,error}=await sb.from('crm_financeiro').select('id,cliente_id,valor,vencimento,descricao').eq('tipo','receber').is('pago_em',null).not('cliente_id','is',null).order('vencimento');if(error)throw error;const m={};(data||[]).forEach(x=>(m[x.cliente_id]=m[x.cliente_id]||[]).push(x));abertos=m;render();if($('dArr').open&&arrId)renderDeve()}catch(e){console.warn('abertos',e)}}
function iniDeve(){recF='';recAntigo=false;recSel={};renderDeve()} // nenhuma conta vem marcada: só baixa o que ele tocar (versão 45)
function renderDeve(){
  const id=arrId,l=abertos[id]||[],rc=((dia.receb||{})[id])||[];let h='';
  if(rc.length)h+=`<p class="note" style="margin:6px 0;color:var(--ok,#1d6b3a)"><b>Recebido hoje deste cliente: ${brl(rc.reduce((s,x)=>s+(+x.v||0),0))}</b> (${rc.map(x=>esc(FREC[x.f]||x.f)).join(', ')})</p>`;
  if(!l.length&&!recAntigo){$('aDeve').innerHTML=h+(sb?`<button type="button" class="btn" id="rcAnt" style="min-height:36px;font-size:14px">Ele pagou uma conta antiga? Registrar</button>`:'');return}
  const sel=l.filter(x=>recSel[x.id]).reduce((s,x)=>s+(+x.valor||0),0);
  h+=`<div class="warn deve">`+(l.length&&!recAntigo?`<b>Conta em aberto: ${brl(devido(id))}</b><div>${l.map(x=>{const at=x.vencimento<dataReg;return`<label class="ck"><input type="checkbox" data-rs="${esc(x.id)}"${recSel[x.id]?' checked':''}><span>${brl(+x.valor)} · ${esc(x.descricao||'Conta')}<br><small style="color:${at?'var(--bad,#c0392b)':'var(--mute)'}">${at?'venceu':'vence'} em ${fmtData(x.vencimento)}</small></span></label>`}).join('')}</div><p class="note" style="margin:4px 0 0">Marque só a conta que ele pagou.</p>`:'<b>Conta antiga (de antes do app)</b>'+(l.length?`<p class="note" style="margin:4px 0 0">Registra só o valor digitado aqui. ${l.length>1?'As contas em aberto dele, que somam':'A conta em aberto dele, de'} <b>${brl(devido(id))}</b>, ${l.length>1?'continuam':'continua'} em aberto.</p>`:''))
    +(recAntigo?`<label for="rcVal">Quanto ele pagou? (R$)</label><input id="rcVal" type="number" step="0.01" inputmode="decimal" placeholder="R$">`:'')
    +`<label>Como ele pagou a conta?</label><div class="pg" id="rcPag">${Object.entries(FREC).map(([k,n])=>`<button type="button" class="btn${recF===k?' on':''}" data-rf="${k}">${n}</button>`).join('')}</div>`
    +`<button type="button" class="btn pri" id="rcOk" style="width:100%">Registrar pagamento${sel>0&&!recAntigo?' de '+brl(sel):''}</button>`
    +(l.length&&!recAntigo?`<p style="margin:6px 0 0"><button type="button" class="btn" id="rcAnt" style="min-height:34px;font-size:13px">Pagou outra conta que não está aqui?</button></p>`:'')
    +(recAntigo?`<p style="margin:6px 0 0"><button type="button" class="btn" id="rcCancel" style="min-height:34px;font-size:13px">Cancelar</button></p>`:'')
    +`<p class="note" id="rcMsg" style="margin:6px 0 0">Depois, se ele levou mercadoria nova, toque em "Houve venda" normalmente.</p></div>`;
  $('aDeve').innerHTML=h+'';
}
async function contaDaForma(fm){if(!contasRec){const{data}=await sb.from('crm_contas').select('id,formas,ordem,ativo').eq('ativo',true).order('ordem');contasRec=data||[]}const c=contasRec.find(x=>(x.formas||[]).includes(fm));return c?c.id:null}
async function receberAgora(){
  const id=arrId,l=abertos[id]||[];if(!sb||!id)return;
  const sel=recAntigo?[]:l.filter(x=>recSel[x.id]),v=recAntigo?+String($('rcVal')?.value||'').replace(',','.')||0:0;
  if(!sel.length&&!(v>0)){$('rcMsg').textContent=recAntigo?'Digite quanto ele pagou.':'Marque a conta que ele pagou.';return}
  if(!recF){$('rcMsg').textContent='Escolha como ele pagou a conta.';return}
  const fm=FREC[recF],tp=v>0?v:sel.reduce((s,x)=>s+(+x.valor||0),0),fica=Math.round((devido(id)-(v>0?0:tp))*100)/100;
  if(!confirm(`Registrar ${brl(tp)} (${fm})${v>0?' de uma conta antiga':''}?\n${fica>0?'Continua em aberto: '+brl(fica)+'.':'Ele fica sem conta em aberto.'}`))return;
  $('rcOk').disabled=true;$('rcMsg').textContent='Registrando…';
  try{const conta=await contaDaForma(fm);let tot=0;const ob='Recebido no Rota em '+fmtData(dataReg);
    for(const x of sel){const{error}=await sb.from('crm_financeiro').update({pago_em:dataReg,valor_pago:+x.valor,forma:fm,conta_id:conta,obs:ob}).eq('id',x.id);if(error)throw error;tot+=+x.valor}
    if(v>0){const{error}=await sb.from('crm_financeiro').insert({tipo:'receber',descricao:'Conta anterior paga na visita de '+fmtData(dataReg).slice(0,5),categoria:'Vendas',cliente_id:id,valor:v,vencimento:dataReg,pago_em:dataReg,valor_pago:v,forma:fm,conta_id:conta,obs:ob+' (conta de antes do app)'});if(error)throw error;tot+=v}
    dia.receb=dia.receb||{};(dia.receb[id]=dia.receb[id]||[]).push({v:Math.round(tot*100)/100,f:recF,h:hora()});
    try{await store.saveDia()}catch(e){}
    const c=clientes.find(x=>x.id===id);toast(`Pagamento de <b>${brl(tot)}</b> (${esc(fm)}) registrado${c?' para '+esc(c.nome):''}. Saiu das Cobranças no CRM.`,7000);
    if(recF==='dinheiro')contasCRM=null;
    recF='';recAntigo=false;recSel={};await carregarAbertos();renderDeve();
  }catch(e){$('rcOk').disabled=false;$('rcMsg').textContent='Não consegui registrar. Confira a internet e tente de novo.';falha(e)}
}
$('aDeve').addEventListener('click',e=>{const t=e.target;
  if(t.closest('#rcAnt')){recAntigo=true;renderDeve();setTimeout(()=>$('rcVal')&&$('rcVal').focus(),50);return}
  if(t.closest('#rcCancel')){recAntigo=false;renderDeve();return}
  const f=t.closest('[data-rf]');if(f){recF=f.dataset.rf;document.querySelectorAll('#rcPag [data-rf]').forEach(b=>b.classList.toggle('on',b.dataset.rf===recF));$('rcMsg').textContent='';return}
  if(t.closest('#rcOk')){receberAgora();return}});
$('aDeve').addEventListener('change',e=>{const k=e.target.closest('[data-rs]');if(k){recSel[k.dataset.rs]=k.checked;renderDeve()}});

function renderSite(){
  const box=$('siteEnt');if(!box)return;
  if(!siteEnt.length){box.innerHTML='';return}
  const pend=siteEnt.filter(x=>x.status==='confirmado'),carga={};
  pend.forEach(x=>(x.crm_pedido_itens||[]).forEach(i=>{carga[i.descricao]=(carga[i.descricao]||0)+(+i.qtd)}));
  const ks=Object.keys(carga).sort();
  let h=ks.length?`<div class="carga"><b>Para carregar${dataSel()===hoje()?' hoje':' em '+dm(dataSel())}</b> · pedidos do site<br>${ks.map(n=>`${esc(n)}: <b>${+carga[n]}</b>`).join(' · ')}</div>`:'';
  h+=siteEnt.map(x=>{const c=x.contato||{},cli=clientes.find(k=>k.id===x.cliente_id),nome=cli?cli.nome:c.nome,end=cli?[cli.end,cli.bairro].filter(Boolean).join(' · '):[c.end,c.bairro].filter(Boolean).join(' · '),tel=telZap(c.tel||(cli&&cli.tel)),ok=x.status==='entregue',atr=!ok&&x.entrega_prevista<dataSel();
    const pg=x.pag_status==='pago'?'Pago '+(x.pag_metodo==='pix'?'no Pix':'no cartão'):'Confirmado';
    return `<div class="sent${ok?' ent':''}"><div class="hd"><span>Entrega do site · nº ${x.numero}</span><span class="tag ok">${ok?'Entregue':esc(pg)}</span></div>
    <div style="font-weight:700;margin-top:6px">${esc(nome||'Cliente')}</div><div class="sub">${esc(end)}</div>
    <div class="it">${(x.crm_pedido_itens||[]).map(i=>`${+i.qtd}× ${esc(i.descricao)}`).join(' · ')} · <b>${brl(x.total)}</b></div>
    ${atr?`<div><span class="tag no">atrasada · era para ${dm(x.entrega_prevista)}</span></div>`:x.entrega_original?`<div><span class="tag g">remarcada · era ${dm(x.entrega_original)}</span></div>`:''}
    <div class="acts">${ok?`<button class="btn" data-se-volta="${x.id}">Desfazer</button>`:`<button class="btn pri" data-se-ok="${x.id}">Entregue</button><button class="btn" data-se-rem="${x.id}">Remarcar</button>`}${tel?`<a class="btn" ${zapA(tel,nome)}>WhatsApp</a>`:''}${!cli&&c.end?`<a class="btn dark" href="https://waze.com/ul?q=${encodeURIComponent([c.end,c.bairro,'Aracaju'].filter(Boolean).join(', '))}" target="_blank" rel="noopener">Waze</a>`:''}</div></div>`}).join('');
  box.innerHTML=h;
}
async function setEntrega(id,campos,msg){
  try{const{error}=await sb.from('crm_pedidos').update(campos).eq('id',id);if(error)throw error;toast(msg);await carregarEntregas(true)}catch(e){falha(e)}
}
$('siteEnt').addEventListener('click',e=>{
  const ok=e.target.closest('[data-se-ok]'),vt=e.target.closest('[data-se-volta]'),rm=e.target.closest('[data-se-rem]');
  if(ok)setEntrega(ok.dataset.seOk,{status:'entregue'},'Entrega marcada como feita.');
  if(vt)setEntrega(vt.dataset.seVolta,{status:'confirmado'},'Entrega voltou para pendente.');
  if(rm){remPed=siteEnt.find(x=>x.id===rm.dataset.seRem);if(!remPed)return;
    const base=hoje()>remPed.entrega_prevista?hoje():remPed.entrega_prevista,ops=[];let i=1;
    while(ops.length<6&&i<20){const d=isoAdd(base,i++);if(!livre(d)&&dowISO(d)!==0)ops.push(d)}
    $('remNome').textContent='Pedido nº '+remPed.numero+' · '+((remPed.contato||{}).nome||'')+' · hoje marcada para '+DNX[dowISO(remPed.entrega_prevista)]+' '+dm(remPed.entrega_prevista);
    $('remDias').innerHTML=ops.map(d=>`<button class="chip" data-rd2="${d}" aria-pressed="false">${DN[dowISO(d)]} ${dm(d)}</button>`).join('');
    $('remData').value='';$('remData').min=hoje();$('dRem').showModal()}
});
$('remDias').addEventListener('click',e=>{const b=e.target.closest('[data-rd2]');if(!b)return;$('remDias').querySelectorAll('[data-rd2]').forEach(x=>x.setAttribute('aria-pressed',x===b));$('remData').value=b.dataset.rd2});
$('remCan').addEventListener('click',()=>$('dRem').close());
$('remOk').addEventListener('click',async()=>{
  const d=$('remData').value,x=remPed;if(!x)return;
  if(!d||d<hoje()){toast('Escolha o novo dia da entrega.');return}
  $('dRem').close();
  if($('remAvisa').checked){const cl=clientes.find(k=>k.id===x.cliente_id),t=telZap((x.contato||{}).tel||(cl&&cl.tel)),n=(cl&&cl.nome)||(x.contato||{}).nome||'',qd=DNL[dowISO(d)]+', '+dm(d);
    if(t)abreZap(t,n,{x:`Olá! Aqui é da Aguiar. A entrega do seu pedido nº ${x.numero} ficou para ${qd}. Qualquer coisa, é só chamar.`,m:'aguiar_entrega_remarcada',v:[n,'@pedido',qd],p:x.id})}
  await setEntrega(x.id,{entrega_prevista:d},'Entrega remarcada para '+DNX[dowISO(d)]+', '+dm(d)+'.');
});

const svg=$('map');
function draw(){
  const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;
  const start=hasLoc(cfg)?cfg:null,pts=ordem.filter(hasLoc),all=(start?[start,...pts]:pts).concat(pos?[pos]:[]);
  if(!pts.length&&!start){svg.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle" fill="currentColor" opacity=".6" font-size="15">Sem paradas com localização</text>`;return}
  const k=Math.cos(all[0].lat*Math.PI/180),xs=all.map(p=>p.lng*k),ys=all.map(p=>-p.lat);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),m=30;
  const sc=Math.min((W-2*m)/((x1-x0)||1e-3),(H-2*m)/((y1-y0)||1e-3));
  const ox=(W-(x1-x0)*sc)/2,oy=(H-(y1-y0)*sc)/2,P=p=>[ox+(p.lng*k-x0)*sc,oy+(-p.lat-y0)*sc];
  const seq=start?[start,...pts]:pts.slice();if(start&&cfg.volta&&pts.length)seq.push(start);
  let g='';for(let i=1;i<8;i++){g+=`<line x1="${W*i/8}" y1="0" x2="${W*i/8}" y2="${H}" stroke="currentColor" opacity=".05"/><line x1="0" y1="${H*i/8}" x2="${W}" y2="${H*i/8}" stroke="currentColor" opacity=".05"/>`}
  if(seq.length>1)g+=`<polyline class="route" points="${seq.map(p=>P(p).join(',')).join(' ')}" fill="none" stroke="#E8AF3D" stroke-width="3.5" stroke-linejoin="round"/>`;
  if(start){const[x,y]=P(start);g+=`<rect x="${x-11}" y="${y-11}" width="22" height="22" rx="4" fill="#081A3C" stroke="#E8AF3D" stroke-width="2"/><text x="${x}" y="${y+4.5}" text-anchor="middle" font-size="12" font-weight="700" fill="#E8AF3D">P</text>`}
  const nx=proxima();
  pts.forEach(p=>{const[x,y]=P(p),r=dia.res[p.id],isN=nx&&nx.id===p.id;if(p._p){g+=`<rect x="${x-12}" y="${y-12}" width="24" height="24" rx="12" fill="${r?'#1d6b3a':'var(--bg)'}" stroke="#E8AF3D" stroke-width="3" stroke-dasharray="4 3"/><text x="${x}" y="${y+4.5}" text-anchor="middle" font-size="12" font-weight="700" fill="${r?'#fff':'currentColor'}">${ordem.indexOf(p)+1}</text>`;return}const fill=r?(r.r==='venda'?'#1d6b3a':'#7a8296'):isN?'#E8AF3D':'var(--bg)';g+=`<circle cx="${x}" cy="${y}" r="${isN?15:13}" fill="${fill}" stroke="${isN?'#081A3C':'currentColor'}" stroke-width="2"/><text x="${x}" y="${y+4.5}" text-anchor="middle" font-size="12" font-weight="700" fill="${r?'#fff':isN?'#081A3C':'currentColor'}">${ordem.indexOf(p)+1}</text>`});
  if(pos){const[x,y]=P(pos);g+=`<circle cx="${x}" cy="${y}" r="9" fill="#2f7cf6" stroke="#fff" stroke-width="3"/>`}
  svg.innerHTML=g;
}
const ro=new ResizeObserver(draw);ro.observe($('fig'));

// ---------- personalizar a rota do dia
// Quadro da semana: qual zona é, o que vem na próxima e o roteiro completo do ciclo, com as datas
let semAberto=false,proxAberto=false,proxCache={k:'',l:[]};
// Resumo dos próximos 5 dias de rota (versão 47): região, bairros na ordem, paradas, km e tempo, com a mesma conta da tela do dia
function proxRotas(){
  const k=hoje()+JSON.stringify([rotas,cfg,Object.keys(dia.res||{})])+clientes.map(c=>[c.id,c.status,c.bairro,c.cidade,c.lat,c.lng,c.noite,c.regiao,c.dias]).join('|')+prospects.length;
  if(proxCache.k===k)return proxCache.l;
  const d0=diaSem,o0=ordem,m0=modoNoite,l=[];modoNoite=false;
  try{for(const d of [1,2,3,4,5]){diaSem=d;const iso=dataDia(d),lv=livre(iso),{start}=rotaDoDia(),cu=custom(),g=cu.regiao&&regioes().find(x=>x.id===cu.regiao)||regDoDia(d),km=kmPlano(start);
    l.push({d,iso,lv,nome:g?nomeReg(g,iso):'',n:ordem.length,km,min:Math.round(km/(+cfg.vel||25)*60+ordem.length*(+cfg.par||10)),bairros:[...new Set(ordem.map(c=>c.bairro||c.cidade).filter(Boolean))]})}}
  finally{diaSem=d0;ordem=o0;modoNoite=m0}
  l.sort((a,b)=>a.iso<b.iso?-1:1);proxCache={k,l};return l;
}
const linhasProx=()=>proxRotas().map(x=>`<button type="button" class="prx${x.d===diaSem?' on':''}" data-ir="${x.d}"><b>${DN[x.d]} ${dm(x.iso)}</b><span>${x.lv?`<span class="tag no">${ehFolga(x.iso)?'FOLGA':'FERIADO'}</span> ${ehFolga(x.iso)?'':esc(x.lv)}`:`<b>${esc(x.nome||'Sem região')}</b>`}${x.n?`<small>${x.n} parada${x.n>1?'s':''} · ${num(x.km)} km · cerca de ${Math.floor(x.min/60)}h${pad(x.min%60)}</small><small>${esc(x.bairros.join(', '))}</small>`:x.lv?'':'<small>Nenhum cliente neste dia</small>'}</span></button>`).join('');
function boxSemana(){
  const t=rotNovo();if(!t)return'';
  const fds=!passado()&&dowISO(hoje())%6===0,iso=fds?dataDia(1):dataSel(),seg=somaDias(iso,-((dowISO(iso)+6)%7)),z=zonaEm(iso),ini=z?seg:t.inicio,at=clientes.filter(ativo);
  const sem=[...Array(+t.semanas||2)].map((_,k)=>{const s=somaDias(ini,k*7);
    return`<p style="margin:12px 0 4px"><b>${esc(zonaEm(s))}</b> · ${dm(s)} a ${dm(somaDias(s,4))}</p>`+[1,2,3,4,5].map(d=>{const x=somaDias(s,d-1),r=t.regioes.find(q=>q.tipo==='semana'&&+q.dia===d&&naSemana(q,x));if(livre(x))return`<div class="note" style="margin:2px 0"><b>${DN[d]} ${dm(x)}</b> <span class="tag no">${ehFolga(x)?'FOLGA':'FERIADO'}</span>${ehFolga(x)?'':esc(livre(x))}</div>`;return r?`<div class="note" style="margin:2px 0"><b>${DN[d]} ${dm(x)}</b> ${esc(nomeReg(r,x))} · ${at.filter(c=>noDia(c,d,x)).length} cliente(s)</div>`:''}).join('')}).join('');
  return`<div class="box" id="semBox" style="margin:8px 0;padding:12px 14px">${z?`<b>${fds?'Semana que vem':'Semana'}${fds?': ':' da '}${esc(z)}</b> <span class="note" style="margin:0">(${dm(seg)} a ${dm(somaDias(seg,4))}). Na outra semana: ${esc(zonaEm(somaDias(seg,7)))}.</span>`:`<b>Roteiro novo a partir de ${dm(t.inicio)}</b> <span class="note" style="margin:0">Uma semana na ${esc(zonaEm(t.inicio))}, a outra na ${esc(zonaEm(somaDias(t.inicio,7)))}. Até lá, vale o roteiro de sempre.</span>`}${passado()?'':fds?`<div class="prxs">${linhasProx()}</div>`:`<details id="prxDet"${proxAberto?' open':''} style="margin-top:6px"><summary style="cursor:pointer;min-height:32px">Ver os próximos dias de rota</summary><div class="prxs">${proxAberto?linhasProx():''}</div></details>`}<details id="semDet"${semAberto?' open':''} style="margin-top:6px"><summary style="cursor:pointer;min-height:32px">Ver as próximas semanas</summary>${sem}</details></div>`;
}
document.addEventListener('toggle',e=>{if(e.target.id==='semDet')semAberto=e.target.open;
  if(e.target.id==='prxDet'&&proxAberto!==e.target.open){proxAberto=e.target.open;if(proxAberto)e.target.querySelector('.prxs').innerHTML=linhasProx()}},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-ir]');if(!b)return;modoNoite=false;editRota=false;diaSem=+b.dataset.ir;render();$('days').scrollIntoView({block:'start'})});
function boxLivre(){
  const iso=dataSel(),l=livre(iso),fer=!!semTrab(iso),ps=passado();if(!l||(ps&&!fer))return'';
  const fg=ehFolga(iso),r=fer&&!ps?regBruta(iso):null,n=r?clientes.filter(c=>ativo(c)&&regiaoDe(c)===r&&(a=>!a||naSemana(a,iso))(altDe(r,c))).length:0,px=r?proxReg(r,iso):'';
  if(!fer)return`<div class="box" id="livBox" style="margin:8px 0;padding:12px 14px;border-left:4px solid var(--gold)"><b>Fim de semana: dia livre, sem rota.</b></div>`;
  return`<div class="folgaBox" id="livBox"><div class="fgT">${fg?'FOLGA':'FERIADO'}</div><b>${DNL[dowISO(iso)]}, ${dm(iso)}${fg?'':' · '+esc(l)}</b><p>${fg?'Vale só para este dia. Na próxima semana a rota volta ao normal.':'Comércio fechado, sem rota. O sistema marca o feriado sozinho.'}</p>${passaMeta(iso)?`<p>${passaMeta(iso)}</p>`:''}${r&&n?`<p>Seria ${esc(nomeReg(r,iso))} (${n} cliente(s)). A próxima passagem lá é ${DNL[dowISO(px)]}, ${dm(px)}. Para adiantar alguém, escolha outro dia e toque em "Incluir um cliente na rota".</p>`:''}<button class="btn" id="bTrab" style="margin-top:8px">${fg?'Tirar a folga':ps?'Trabalhei neste dia':'Vou trabalhar neste dia'}</button></div>`;
}
const setFolga=async(iso,v)=>{try{await saveCfgKeys({feriados:{...(cfg.feriados||{}),[iso]:v}})}catch(e){falha(e)}render();renderMetas()};
function renderCtl(fora){
  const cu=custom(),tem=!!(cu.ordem||(cu.fora||[]).length||(cu.extra||[]).length),dn=DN[diaSem].toLowerCase(),dt=dataSel().split('-').reverse().slice(0,2).join('/');
  $('livTop').innerHTML=modoNoite?'':boxLivre();
  if(modoNoite&&!editRota){$('rctl').innerHTML=ordem.length?`<div class="row" style="margin:8px 0"><button class="btn" id="bEdit">Personalizar a rota da noite (${dt})</button></div>`:'';return}
  const rD=regDoDia(diaSem),rT=cu.regiao&&regioes().find(r=>r.id===cu.regiao),rA=rT||rD;
  const linhaReg=modoNoite?'':boxSemana()+(regioes().length?`<div class="box" style="margin:8px 0;padding:12px 14px"><div class="row sp" style="gap:8px;flex-wrap:wrap"><span>Região de ${dn}: <b>${rA?esc(nomeReg(rA,dataSel())):'nenhuma'}</b>${rT?' <span class="tag g">trocada só neste dia</span>':''}</span><span class="row" style="gap:6px">${rT?`<button class="btn" id="bRegVolta">Voltar para ${rD?esc(rD.nome):'a do dia'}</button>`:''}<button class="btn pri" id="bReg">Trocar região</button></span></div>${trocaReg?`<div class="regs" style="margin-top:10px">${regioes().map(r=>{const n=clientes.filter(c=>ativo(c)&&regiaoDe(c)===r).length,u=ultRegiao(r),du=diasAte(u);return`<button class="btn reg${r===rA?' on':''}" data-reg="${esc(r.id)}"><b>${esc(r.nome)}</b><small>${rotRegiao(r)}${r.zona?' · '+esc(r.zona):''} · ${n} cliente(s)${r.tipo==='interior'?' · '+(u?'última visita há '+du+' dia(s)':'sem visita registrada'):''}</small></button>`}).join('')}</div><p class="note">A troca vale só para ${dn}, ${dt}. A rota do dia é refeita com os clientes da região escolhida, organizados pelo mais perto.</p>`:''}</div>`:'');
  if(!editRota){$('rctl').innerHTML=linhaReg+`<div class="row" style="margin:8px 0"><button class="btn" id="bEdit">Personalizar rota de ${dn} (${dt})</button>${tem?`<span class="tag g">rota personalizada</span><button class="btn" id="bReset">Voltar à sugestão do app</button>`:''}${dataSel()>='2026-12-26'&&!livre(dataSel())?`<button class="btn" id="bFolga">${passado()?'Foi folga neste dia':'Folga neste dia'}</button>`:''}</div>`;return}
  const nos=new Set(ordem.map(c=>c.id));
  $('rctl').innerHTML=`<div class="box"><b>Personalizando a rota ${modoNoite?'da noite':'de '+dn}, ${dt}.</b> Suba, desça ou tire paradas. Para mudar de vez os dias de um cliente, use Editar na ficha dele.
  <label for="addCli">Adicionar cliente nesta rota</label><div class="row"><input id="addCli" list="dlCli" placeholder="Digite o nome do cliente" style="flex:1"><button class="btn pri" id="bAdd">Adicionar</button></div>
  <datalist id="dlCli">${clientes.filter(c=>!nos.has(c.id)).sort((a,b)=>String(a.nome).localeCompare(b.nome)).map(c=>`<option value="${esc(c.nome)}${c.cod?' · '+esc(c.cod):''}">`).join('')}</datalist>
  ${fora.length?`<p class="note">Fora desta rota: ${fora.map(c=>`${esc(c.nome)} <button class="btn" style="min-height:32px;padding:0 8px" data-volta="${esc(c.id)}">voltar</button>`).join(' ')}</p>`:''}
  <div class="row" style="margin-top:10px"><button class="btn" id="bOtim">Reorganizar pelo mais perto</button><button class="btn dark" id="bFim">Concluir</button></div></div>`;
}
async function mudaRota(fn){const dt=dataSel(),tudo=rotas[dt]||{},cu={...(modoNoite?tudo.noite||{}:tudo)};fn(cu);rotas[dt]=modoNoite?{...tudo,noite:cu}:cu;render();try{await store.saveRota(dt)}catch(e){falha(e)}}
const pendIds=()=>ordem.filter(c=>!(dia.res[c.id]&&isHojeSel())).map(c=>c.id);
document.addEventListener('click',e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.id==='bReg'){trocaReg=!trocaReg;render();return}
  if(t.dataset.reg){const id=t.dataset.reg,r=regioes().find(x=>x.id===id),rD=regDoDia(diaSem);trocaReg=false;mudaRota(cu=>{delete cu.ordem;limpaDia(cu);if(rD&&rD.id===id)delete cu.regiao;else cu.regiao=id});if(r)toast('Rota de '+DN[diaSem].toLowerCase()+' trocada para <b>'+esc(r.nome)+'</b>.');return}
  if(t.id==='bRegVolta'){mudaRota(cu=>{delete cu.regiao;delete cu.ordem;limpaDia(cu)});return}
  if(t.id==='bTrab'){setFolga(dataSel(),false);toast('Certo: os clientes deste dia voltaram para a rota, e a meta voltou ao normal.');return}
  if(t.id==='bFolga'){const d=dataSel();
    if(isHojeSel()&&Object.keys(dia.res||{}).length){toast('Este dia já tem visita marcada, então conta como dia trabalhado.',5000);return}
    if(confirm(`Marcar ${DNL[dowISO(d)]}, ${dm(d)}, como folga? Vale só para este dia. Os clientes ficam para a próxima passagem e a meta passa para o próximo dia de trabalho.`)){setFolga(d,'Folga').then(()=>scrollTo({top:0,behavior:'smooth'}));toast('Folga marcada, só neste dia.')}return}
  if(t.id==='bEdit'){editRota=true;render();return}
  if(t.id==='bFim'){editRota=false;render();toast('Rota salva.');return}
  if(t.id==='bReset'){mudaRota(cu=>{delete cu.ordem;limpaDia(cu)});return}
  if(t.id==='bOtim'){mudaRota(cu=>{delete cu.ordem});return}
  if(t.id==='bAdd'){const v=$('addCli').value.trim().toLowerCase();if(!v)return;const c=clientes.find(c=>(c.nome+(c.cod?' · '+c.cod:'')).toLowerCase()===v)||clientes.find(c=>c.nome.toLowerCase().includes(v.split(' · ')[0]));if(!c){toast('Cliente não encontrado.');return}
    mudaRota(cu=>{cu.extra=[...new Set([...(cu.extra||[]),c.id])];cu.fora=(cu.fora||[]).filter(x=>x!==c.id);cu.ordem=[...pendIds().filter(x=>x!==c.id),c.id]});toast(esc(c.nome)+' entrou no fim da rota.');return}
  if(t.dataset.volta){const id=t.dataset.volta,onde=foiPara(id,dataSel());if(onde&&!modoNoite){passar([id],onde,dataSel());return}mudaRota(cu=>{cu.fora=(cu.fora||[]).filter(x=>x!==id);if(cu.ordem)cu.ordem=[...cu.ordem,id]});return}
  if(t.dataset.fora){const id=t.dataset.fora;mudaRota(cu=>{cu.prosp=(cu.prosp||[]).filter(x=>x!==id);cu.fora=[...new Set([...(cu.fora||[]),id])];cu.extra=(cu.extra||[]).filter(x=>x!==id);if(cu.veio){cu.veio={...cu.veio};delete cu.veio[id]}cu.ordem=pendIds().filter(x=>x!==id)});return}
  if(t.dataset.up||t.dataset.down){const id=t.dataset.up||t.dataset.down,ids=pendIds(),i=ids.indexOf(id),j=t.dataset.up?i-1:i+1;if(i<0||j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];mudaRota(cu=>{cu.ordem=ids});return}
});
$('days').addEventListener('click',()=>{editRota=false},true);


// ---------- trocar a ordem das paradas direto na lista (versão 37): arrastar pelo ⇅ ou tocar e escolher o lugar
const numPar=(c,i,r)=>`<div class="numc"><div class="num">${i+1}</div>${r||editRota||ordem.length<2?'':`<button class="btn grip" data-mv="${esc(c.id)}" aria-label="Mudar a ordem de ${esc(c.nome)}">⇅</button>`}</div>`;
const pendLis=()=>[...$('stops').querySelectorAll('li[data-sid]')].filter(l=>l.dataset.sid);
function moveOrdem(id,pos){const ids=pendIds(),i=ids.indexOf(id);if(i<0)return;ids.splice(i,1);ids.splice(Math.max(0,Math.min(pos,ids.length)),0,id);
  mudaRota(cu=>{cu.ordem=ids});
  const c=ordem.find(x=>x.id===id);toast(`<b>${esc(c.nome)}</b> agora é a parada ${ordem.indexOf(c)+1}.`)}
// Durante o arraste a lista encolhe (só os nomes) e a tela não é redesenhada; quem anda no HTML são as outras paradas, nunca a arrastada (senão o celular solta o dedo).
let arr=null,arrRender=false,arrFim=0;
$('stops').addEventListener('pointerdown',e=>{const g=e.target.closest('[data-mv]');if(!g||arr||(e.button||0)>0)return;
  const li=g.closest('li');arr={id:g.dataset.mv,li,pid:e.pointerId,y0:e.clientY,y:e.clientY,on:false}});
function arrPasso(){
  if(!arr||!arr.on)return;const li=arr.li,bot=innerHeight;
  const v=arr.y<110?-(110-arr.y)/7:arr.y>bot-110?(arr.y-bot+110)/7:0;if(v)scrollBy(0,v);
  li.style.transform='';const alvo=arr.y-arr.pega;let top=li.getBoundingClientRect().top;
  for(;;){const l=pendLis(),i=l.indexOf(li),a=l[i-1],b=l[i+1];
    if(a&&alvo<a.getBoundingClientRect().top+a.offsetHeight/2)li.after(a);
    else if(b&&alvo+li.offsetHeight>b.getBoundingClientRect().top+b.offsetHeight/2&&alvo>top)li.before(b);
    else break;top=li.getBoundingClientRect().top}
  li.style.transform=`translateY(${alvo-top}px)`;
  const feitas=ordem.length-pendLis().length;pendLis().forEach((l,i)=>{l.querySelector('.num').textContent=feitas+i+1});
  arr.raf=requestAnimationFrame(arrPasso)}
document.addEventListener('pointermove',e=>{if(!arr||e.pointerId!==arr.pid)return;arr.y=e.clientY;
  if(!arr.on&&Math.abs(arr.y-arr.y0)>8){const t=arr.li.getBoundingClientRect().top;arr.on=true;$('stops').classList.add('ordenando');arr.li.classList.add('arrasta');
    scrollBy(0,arr.li.getBoundingClientRect().top-t);arr.pega=Math.min(arr.y0-t,arr.li.offsetHeight-6);arrPasso()}
  if(arr.on)e.preventDefault()},{passive:false});
function arrSolta(e,vale){if(!arr||e.pointerId!==arr.pid)return;const a=arr;cancelAnimationFrame(a.raf);
  if(!a.on){arr=null;if(arrRender){arrRender=false;setTimeout(render,0)}return}
  const pos=pendLis().indexOf(a.li),muda=vale&&pos!==pendIds().indexOf(a.id);
  arr=null;arrRender=false;arrFim=Date.now();$('stops').classList.remove('ordenando');
  if(muda)moveOrdem(a.id,pos);else render();
  const li=pendLis().find(l=>l.dataset.sid===a.id);if(li){li.scrollIntoView({block:'center'});li.classList.add('flash');setTimeout(()=>li.classList.remove('flash'),2600)}}
document.addEventListener('pointerup',e=>arrSolta(e,true));
document.addEventListener('pointercancel',e=>arrSolta(e,false));
let ordId='';
$('stops').addEventListener('click',e=>{const g=e.target.closest('[data-mv]');if(!g||Date.now()-arrFim<400)return;
  ordId=g.dataset.mv;const ids=pendIds(),i=ids.indexOf(ordId),c=ordem.find(x=>x.id===ordId),fe=ordem.length-ids.length;if(!c)return;
  $('ordTit').textContent=c.nome;$('ordSub').textContent=`Agora é a parada ${fe+i+1} de ${ordem.length}. Toque no lugar em que você quer passar nele:`;
  $('ordOps').innerHTML=(i>0?'<button class="btn pri" data-ordp="0">Ser a próxima parada</button>':'')+(i<ids.length-1?`<button class="btn" data-ordp="${ids.length-1}">Deixar por último</button>`:'')+
    ids.map((x,k)=>{if(k===i)return'';const o=ordem.find(q=>q.id===x);return`<button class="btn ordl" data-ordp="${k}"><b>${fe+k+1}</b> ${k<i?'antes':'depois'} de ${esc(o.nome)}</button>`}).join('');
  $('dOrd').showModal()});
$('dOrd').addEventListener('click',e=>{const b=e.target.closest('[data-ordp]');if(b){$('dOrd').close();moveOrdem(ordId,+b.dataset.ordp)}else if(e.target.id==='ordCan'||e.target===$('dOrd'))$('dOrd').close()});
$('ordHint').addEventListener('click',e=>{if(e.target.id==='bOrdApp'){mudaRota(cu=>{delete cu.ordem});toast('A lista voltou para a ordem do app.')}});

// ---------- incluir um cliente de outra rota no dia (fácil, sem entrar em "Personalizar")
const naRotaHoje=id=>!passado()&&new Date().getDay()===diaSem&&ordem.some(c=>c.id===id);
function renderIncBox(){
  const bx=$('incBox');if(!bx)return;
  if(editRota){bx.innerHTML='';return}
  const dn=isHojeSel()&&!passado()?'de hoje':passado()?'desse dia':'de '+DNL[diaSem];
  bx.innerHTML=`<button class="btn dark big incBt" data-inc-abrir="1"><span class="plus" aria-hidden="true">+</span>Incluir um cliente na rota ${dn}</button><p class="note" style="margin-top:4px">Cliente de outra região pediu? Toque aqui, procure pelo nome e ele entra na rota ${dn}.</p>${passado()||modoNoite?'':`<button class="btn dark big incBt" data-adi-abrir="1"><span class="plus" aria-hidden="true">»</span>Adiantar a rota de outro dia</button><p class="note" style="margin-top:4px">Sobrou tempo? Traga a rota inteira de terça, quarta ou outro dia para a rota ${dn}. Para mandar um cliente para outro dia, toque em <b>Outro dia</b> na parada dele.</p>${avisoFoi()}`}`;
}
let incBusca='';
function abrirIncCli(){incBusca='';$('icBusca').value='';renderIncCli();$('dIncCli').showModal();setTimeout(()=>$('icBusca').focus(),50)}
function renderIncCli(){
  const dn=isHojeSel()&&!passado()?'de hoje':passado()?'desse dia':'de '+DNL[diaSem];$('icTit').textContent='Incluir cliente na rota '+dn;
  const q=normN(incBusca),naRota=new Set(ordem.map(c=>c.id));
  if(q.length<2){$('icLista').innerHTML='<p class="note">Digite pelo menos 2 letras do nome, do bairro ou o código do cliente.</p>';return}
  const l=clientes.filter(c=>normN([c.nome,c.bairro,c.cidade,c.cod].join(' ')).includes(q)).sort((a,b)=>(ativo(b)-ativo(a))||String(a.nome).localeCompare(String(b.nome))).slice(0,30);
  $('icLista').innerHTML=l.length?l.map(c=>{const r=regiaoDe(c),dentro=naRota.has(c.id),feito=dia.res[c.id]&&isHojeSel();
    return`<div class="icI"><div><b>${esc(c.nome)}</b>${ativo(c)?'':' <span class="tag no">inativo</span>'}<br><small>${esc([c.end,c.bairro,c.cidade&&c.cidade!=='Aracaju'?c.cidade:''].filter(Boolean).join(' · '))}${r?' · rota de '+esc(rotRegiao(r,c)):''}</small></div>
    ${dentro?`<div class="acts"><span class="tag ok">${feito?'já visitado':'já está na rota'}</span>${feito?'':`<button class="btn pri" data-ic-agora="${esc(c.id)}">Ir agora</button>`}</div>`:`<div class="acts"><button class="btn pri" data-ic-agora="${esc(c.id)}">Incluir e ir agora</button><button class="btn" data-ic-add="${esc(c.id)}">Incluir no caminho</button></div>`}</div>`}).join(''):'<div class="empty">Nenhum cliente com esse nome. Confira a escrita ou cadastre em Clientes, Novo cliente.</div>';
}
async function incluirNaRota(id,agora){
  const c=clientes.find(x=>x.id===id);if(!c)return;
  await mudaRota(cu=>{cu.extra=[...new Set([...(cu.extra||[]),id])];cu.fora=(cu.fora||[]).filter(x=>x!==id);
    const pend=pendIds().filter(x=>x!==id);if(agora)cu.ordem=[id,...pend];else if(cu.ordem)cu.ordem=[...pend,id]});
  if(c.status==='inativo'){c.status='ativo';store.saveCliente(c).catch(()=>{})}
  const n=ordem.findIndex(x=>x.id===id)+1;
  toast(`<b>${esc(c.nome)}</b> entrou na rota${agora?' como a próxima parada':' (parada '+n+')'}. Quando chegar lá, toque em <b>Cheguei</b>.`,7000);
  setTimeout(()=>{const b=document.querySelector(`#stops [data-arr="${CSS.escape(id)}"]`);const li=b&&b.closest('li');if(li){li.scrollIntoView({behavior:'smooth',block:'center'});li.classList.add('flash');setTimeout(()=>li.classList.remove('flash'),2600)}},300);
}
$('icBusca').addEventListener('input',e=>{incBusca=e.target.value;renderIncCli()});
$('dIncCli').addEventListener('click',async e=>{
  const a=e.target.closest('[data-ic-agora]'),b=e.target.closest('[data-ic-add]');
  if(e.target.id==='icCan'){$('dIncCli').close();return}
  if(!a&&!b)return;$('dIncCli').close();document.querySelector('.tabs [data-v="rota"]').click();editRota=false;
  const id=(a||b).dataset[a?'icAgora':'icAdd'];
  if(a&&ordem.some(x=>x.id===id)){await mudaRota(cu=>{cu.ordem=[id,...pendIds().filter(x=>x!==id)]});toast('Pronto: é a próxima parada.');return}
  await incluirNaRota(id,!!a);
});
document.addEventListener('click',async e=>{
  if(e.target.closest('[data-inc-abrir]')){abrirIncCli();return}
  const b=e.target.closest('[data-inc-cli]');if(!b)return;
  if(passado())await setData(hoje());
  modoNoite=false;const hj=new Date().getDay();diaSem=hj||1;editRota=false;render();
  document.querySelector('.tabs [data-v="rota"]').click();await incluirNaRota(b.dataset.incCli,false);
});
// ---------- passar cliente para outro dia e adiantar a rota inteira de outro dia (versão 49, pedido do Denison)
// Vale só para aquela data: o roteiro normal do cliente não muda. Fica em rotas[data]: 'fora' no dia de onde saiu, 'extra' (ou 'prosp') no dia para onde foi
// e veio={id:data de origem}, para mostrar de onde veio e para trazer de volta.
const diaCurto=iso=>iso===hoje()?'hoje':DN[dowISO(iso)].toLowerCase()+' '+dm(iso);
const diaLongo=iso=>iso===hoje()?'hoje':DNL[dowISO(iso)]+', '+dm(iso);
const veioDe=id=>modoNoite?'':((rotas[dataSel()]||{}).veio||{})[id]||'';
const estaEm=(cu,id)=>(cu.extra||[]).includes(id)||(cu.prosp||[]).includes(id);
const foiPara=(id,iso)=>Object.keys(rotas).filter(d=>d>=hoje()&&d!==iso&&(rotas[d].veio||{})[id]===iso&&estaEm(rotas[d],id)).sort()[0]||'';
const marcado=id=>Object.keys(rotas).filter(d=>d>=hoje()&&(rotas[d].extra||[]).includes(id)).sort()[0]||'';
// Trocar a região ou voltar para a rota original não pode sumir com quem foi passado de um dia para o outro
function limpaDia(cu){const iso=dataSel(),v=cu.veio||{};cu.extra=(cu.extra||[]).filter(id=>v[id]);cu.fora=(cu.fora||[]).filter(id=>foiPara(id,iso))}
// Clientes de um dia qualquer, na ordem de visita, sem mexer na tela
function rotaEm(iso){const cu=rotas[iso]||{},fora=new Set(cu.fora||[]),ex=new Set(cu.extra||[]),rT=cu.regiao&&regioes().find(r=>r.id===cu.regiao);
  let l=clientes.filter(c=>!fora.has(c.id)&&((!cu.soProsp&&ativo(c)&&(rT?regiaoDe(c)===rT:noDia(c,dowISO(iso),iso)))||ex.has(c.id)));
  l=l.concat((cu.prosp||[]).map(id=>prospects.find(p=>p.id===id)).filter(Boolean).map(p=>locProsp({...p,_p:true})));
  if(iso===hoje()&&!passado())l=l.filter(c=>!dia.res[c.id]);
  const o=porBairro(l.filter(hasLoc),hasLoc(cfg)?cfg:null,cfg.volta).concat(l.filter(c=>!hasLoc(c)));
  return cu.ordem?[...cu.ordem.map(id=>o.find(c=>c.id===id)).filter(Boolean),...o.filter(c=>!cu.ordem.includes(c.id))]:o}
const regEm=iso=>{const cu=rotas[iso]||{},r=cu.regiao&&regioes().find(x=>x.id===cu.regiao)||(livre(iso)?null:regBruta(iso));return r?nomeReg(r,iso):''};
const diasRota=(fora,n)=>{const l=[];for(let i=0;i<40&&l.length<n;i++){const d=isoAdd(hoje(),i);if(d!==fora&&!livre(d))l.push(d)}return l};
// Pedido do site já pago vai junto com o cliente. Devolve o que mudou, para o Desfazer
async function pedidosVao(ids,de,para){if(!sb||!de)return[];
  let q=sb.from('crm_pedidos').select('id,cliente_id,entrega_prevista').eq('origem','site').eq('status','confirmado').in('cliente_id',ids);
  const{data,error}=await(de===hoje()?q.gte('entrega_prevista',isoAdd(de,-30)).lte('entrega_prevista',de):q.eq('entrega_prevista',de));if(error)throw error;
  const l=(data||[]).filter(x=>x.entrega_prevista!==para);
  for(const x of l){const{error}=await sb.from('crm_pedidos').update({entrega_prevista:para}).eq('id',x.id);if(error)throw error}
  return l}
async function gravaRotas(ds){for(const d of ds)try{await store.saveRota(d)}catch(e){falha(e)}
  if(ds.includes(hoje())&&!passado()&&dia.plano&&isHojeSel()&&!modoNoite)try{await store.saveDia()}catch(e){}} // o plano do dia não pode marcar como "não visitado" quem foi para outro dia
let passaDesf=null;
// de vazio = o cliente não estava em nenhuma rota. fim = lista de paradas para pôr na frente (adiantar)
async function passar(ids,de,para,fim){
  ids=ids.filter(id=>!(para===hoje()&&!passado()&&dia.res[id]));if(!ids.length||de===para)return;
  const st=new Set(ids),antes={},ds=[de,para].filter(Boolean),ehP=id=>!clientes.some(c=>c.id===id);ds.forEach(d=>{antes[d]=rotas[d]?copia(rotas[d]):null});
  const veio={...((rotas[de]||{}).veio||{})},ped=ids.filter(id=>!ehP(id));
  if(de){const cu={...(rotas[de]||{})},sai=l=>(l||[]).filter(x=>!st.has(x));cu.extra=sai(cu.extra);cu.prosp=sai(cu.prosp);if(cu.ordem)cu.ordem=sai(cu.ordem);
    cu.fora=[...new Set([...(cu.fora||[]),...ped])];const v={...veio};ids.forEach(id=>delete v[id]);cu.veio=v;rotas[de]=cu}
  const pj=rotaEm(para).map(c=>c.id),cu={...(rotas[para]||{})},v={...(cu.veio||{})};
  ids.forEach(id=>{const o=veio[id]||de;if(o&&o!==para)v[id]=o;else delete v[id]});
  cu.veio=v;cu.fora=(cu.fora||[]).filter(x=>!st.has(x));
  cu.extra=[...new Set([...(cu.extra||[]),...ped])];cu.prosp=[...new Set([...(cu.prosp||[]),...ids.filter(ehP)])];
  if(fim||cu.ordem)cu.ordem=[...(fim||pj).filter(x=>!st.has(x)),...ids];
  rotas[para]=cu;render();
  const nm=ids.length===1?(clientes.find(c=>c.id===ids[0])||prospects.find(p=>p.id===ids[0])||{}).nome:ids.length+' clientes';
  const eu=passaDesf={antes,ped:[],para},fr=`<b>${esc(nm)}</b> ${fim?(ids.length>1?'entraram':'entrou')+` na rota de <b>${esc(diaLongo(para))}</b>, depois das paradas que já estavam.`:(ids.length>1?'passaram':'passou')+` para <b>${esc(diaLongo(para))}</b>.`}`,bt=' <button type="button" class="btn" data-passa-desf="1" style="margin-left:6px;min-height:40px">Desfazer</button>';
  toast(fr+bt,9000);await gravaRotas(ds);
  if(ped.length&&de)try{const l=await pedidosVao(ped,de,para);if(l.length){eu.ped=l;if(passaDesf===eu)toast(fr+` A entrega do pedido do site foi junto.`+bt,9000);await carregarEntregas(true)}}
    catch(e){if(ped.some(entPend))toast('A rota mudou, mas a entrega do pedido do site ficou no dia antigo. Toque em <b>Remarcar</b> no pedido.',9000)}
}
async function passaDesfaz(){const x=passaDesf;if(!x)return;passaDesf=null;$('toast').style.display='none';
  Object.keys(x.antes).forEach(d=>{rotas[d]=x.antes[d]||{}});render();await gravaRotas(Object.keys(x.antes));
  try{for(const p of x.ped){const{error}=await sb.from('crm_pedidos').update({entrega_prevista:p.entrega_prevista}).eq('id',p.id);if(error)throw error}if(x.ped.length)await carregarEntregas(true)}catch(e){falha(e)}
  toast('Desfeito: voltou como estava.')}
// Aviso no dia de onde saíram clientes, com o caminho de volta
function foram(){const iso=dataSel(),m={};((rotas[iso]||{}).fora||[]).forEach(id=>{const d=foiPara(id,iso);if(d)(m[d]=m[d]||[]).push(id)});
  Object.keys(rotas).forEach(d=>{if(d>=hoje()&&d!==iso)(rotas[d].prosp||[]).forEach(id=>{if((rotas[d].veio||{})[id]===iso)(m[d]=m[d]||[]).push(id)})});
  if(m[hoje()]&&!passado()){m[hoje()]=m[hoje()].filter(id=>!dia.res[id]);if(!m[hoje()].length)delete m[hoje()]}return m}
function avisoFoi(){const m=foram();return Object.keys(m).sort().map(d=>`<div class="warn row sp" style="margin-top:8px"><span><b>${m[d].length} ${m[d].length>1?'clientes desta rota foram':'cliente desta rota foi'} para ${esc(diaLongo(d))}.</b></span><button class="btn" data-traz="${d}">Trazer de volta</button></div>`).join('')}
let pasId='',pasDe='';
function abrePassa(id,de){const c=clientes.find(x=>x.id===id)||prospects.find(x=>x.id===id);if(!c)return;pasId=id;pasDe=de;
  const ep=entPend(id),cp=clientes.includes(c);let nat='';if(cp&&!c.noite)for(let i=1;i<45&&!nat;i++){const d=isoAdd(de||hoje(),i);if(d>hoje()&&noDia(c,dowISO(d),d))nat=d}
  $('pasTit').textContent=c.nome;$('pasSub').innerHTML=(de?`Está na rota de <b>${esc(diaLongo(de))}</b>. `:'')+'Para qual dia ele vai? Vale só desta vez: o dia normal dele não muda.'+(nat?` A próxima passagem normal é <b>${esc(diaLongo(nat))}</b>.`:'')+(ep?` <b>O pedido nº ${ep.numero} do site vai junto.</b>`:'');
  $('pasOps').innerHTML=diasRota(de,9).map(d=>{const l=rotaEm(d),ja=l.some(x=>x.id===id);return`<button type="button" class="prx" data-pas="${d}"${ja&&!de?' disabled':''}><b>${DN[dowISO(d)]} ${dm(d)}</b><span><b>${d===hoje()?'Hoje · ':''}${esc(regEm(d)||'Sem região')}</b><small>${ja?'já está neste dia':l.length+' parada'+(l.length===1?'':'s')}</small></span></button>`}).join('');
  $('pasData').value='';$('pasData').min=hoje();$('dPassa').showModal();$('dPassa').scrollTop=0}
$('dPassa').addEventListener('click',e=>{const b=e.target.closest('[data-pas]');if(e.target.id==='pasCan'||e.target===$('dPassa')){$('dPassa').close();return}if(b){$('dPassa').close();passar([pasId],pasDe,b.dataset.pas)}});
$('pasOk').onclick=()=>{const d=$('pasData').value;if(!d||d<hoje()){toast('Escolha uma data de hoje em diante.');return}if(d===pasDe){toast('Ele já está neste dia.');return}
  if(livre(d)&&!confirm(diaLongo(d)+' é dia livre ('+livre(d)+'). Colocar assim mesmo?'))return;$('dPassa').close();passar([pasId],pasDe,d)};
// Adiantar: escolhe o dia, confere os clientes e traz para a rota que está na tela
let adiDe='',adiSel=new Set();
function abreAdi(){adiDe='';const para=dataSel();$('adiTit').textContent='Adiantar a rota de outro dia';
  $('adiSub').innerHTML=`De qual dia você quer trazer os clientes para a rota de <b>${esc(diaLongo(para))}</b>?`;
  const l=diasRota(para,10).filter(d=>d>para||d===hoje()).map(d=>[d,rotaEm(d)]);
  $('adiOps').innerHTML=l.map(([d,r])=>`<button type="button" class="prx" data-adi="${d}"${r.length?'':' disabled'}><b>${DN[dowISO(d)]} ${dm(d)}</b><span><b>${esc(regEm(d)||'Sem região')}</b><small>${r.length?r.length+' cliente'+(r.length>1?'s':'')+' · '+esc([...new Set(r.map(c=>c.bairro||c.cidade).filter(Boolean))].join(', ')):'nenhum cliente neste dia'}</small></span></button>`).join('');
  $('adiOk').hidden=true;$('adiVolta').hidden=true;$('adiPe').className='acts';if(!$('dAdi').open)$('dAdi').showModal();$('dAdi').scrollTop=0}
function adiBt(){const n=adiSel.size;$('adiOk').disabled=!n;$('adiOk').textContent=n?`Trazer ${n} cliente${n>1?'s':''} para ${dataSel()===hoje()?'hoje':DNL[dowISO(dataSel())]}`:'Marque pelo menos um'}
function adiLista(d){adiDe=d;const r=rotaEm(d);adiSel=new Set(r.map(c=>c.id));$('adiTit').textContent='Rota de '+diaLongo(d);
  $('adiSub').innerHTML=`Já vai todo mundo marcado. Desmarque quem deve continuar em ${esc(DNL[dowISO(d)])}. Eles entram <b>depois</b> das paradas que você já tem.`;
  $('adiOps').innerHTML=`<div class="row" style="gap:6px;margin:4px 0"><button type="button" class="btn" data-adi-t="1">Marcar todos</button><button type="button" class="btn" data-adi-t="0">Desmarcar</button></div>`+r.map(c=>`<label class="psi"><input type="checkbox" data-adc="${esc(c.id)}" checked><span><b>${esc(c.nome)}</b>${c._p?' <span class="tag g">prospecção</span>':''}<br><small>${esc([c.end,c.bairro].filter(Boolean).join(' · '))}</small></span></label>`).join('');
  $('adiOk').hidden=false;$('adiVolta').hidden=false;$('adiPe').className='acts fixo';adiBt();$('dAdi').scrollTop=0}
$('dAdi').addEventListener('change',e=>{const k=e.target.closest('[data-adc]');if(k){k.checked?adiSel.add(k.dataset.adc):adiSel.delete(k.dataset.adc);adiBt()}});
$('dAdi').addEventListener('click',async e=>{const b=e.target.closest('[data-adi]'),t=e.target.closest('[data-adi-t]');
  if(e.target.id==='adiCan'||e.target===$('dAdi')){$('dAdi').close();return}
  if(e.target.id==='adiVolta'){abreAdi();return}
  if(b){adiLista(b.dataset.adi);return}
  if(t){const on=t.dataset.adiT==='1';adiSel=new Set();$('adiOps').querySelectorAll('[data-adc]').forEach(k=>{k.checked=on;if(on)adiSel.add(k.dataset.adc)});adiBt();return}
  if(e.target.id==='adiOk'){const ids=rotaEm(adiDe).map(c=>c.id).filter(id=>adiSel.has(id));if(!ids.length)return;$('dAdi').close();await passar(ids,adiDe,dataSel(),pendIds())}});
document.addEventListener('click',e=>{const q=a=>e.target.closest('['+a+']');let b;
  if(q('data-passa-desf')){passaDesfaz();return}
  if(q('data-adi-abrir')){abreAdi();return}
  if((b=q('data-traz'))){const d=b.dataset.traz,ids=foram()[d]||[];if(ids.length&&confirm('Trazer de volta '+(ids.length>1?'os '+ids.length+' clientes':'este cliente')+' para '+diaLongo(dataSel())+'?'))passar(ids,d,dataSel());return}
  if((b=q('data-passa'))){abrePassa(b.dataset.passa,dataSel());return}
  if((b=q('data-passa-cli'))){const id=b.dataset.passaCli;abrePassa(id,naRotaHoje(id)&&!modoNoite?hoje():marcado(id))}});
// ---------- oportunidades de novos clientes
const PST={novo:'Ainda não visitado',interessado:'Interessado',sem_interesse:'Sem interesse',cliente:'Virou cliente'};
const normN=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
function jaCliente(p){const n=normN(p.nome);return clientes.some(c=>normN(c.nome)===n)}
function oppsDaRota(){
  const st=ordem.filter(hasLoc).filter(c=>!c.aprox||true);if(!st.length)return[];
  const out=[];const naRota=new Set(ordem.map(c=>c.id));prospects.forEach(p=>{if(naRota.has(p.id)||!!p.noite!==modoNoite||!hasLoc(p)||p.status==='cliente'||p.status==='sem_interesse'||jaCliente(p))return;let best=null,bd=1e9;st.forEach(c=>{const d=reta(p,c);if(d<bd){bd=d;best=c}});if(bd<=1.0)out.push({p,c:best,d:bd})});
  return out.sort((a,b)=>ordem.indexOf(a.c)-ordem.indexOf(b.c)||a.d-b.d);
}
function cartaoOpp(p,extra){const tel=String(p.tel||'').replace(/\D/g,'');return `<div class="cl"><div><div class="nm">${esc(p.nome)} <span class="tag g">${esc(p.tipo||'Comércio')}</span>${p.desde&&diasDesde(p.desde)<=5?' <span class="tag ok">novo</span>':''}</div><div class="sub">${esc([p.end,p.bairro,p.cidade&&p.cidade!=='Aracaju'?p.cidade:''].filter(Boolean).join(' · '))}${horaTx(p)?'<br>'+horaTx(p):''}${extra?'<br>'+extra:''}</div><div><span class="tag${p.status==='interessado'?' ok':''}">${esc(PST[p.status||'novo'])}</span>${p.obs?'<span class="sub"> '+esc(p.obs)+'</span>':''}</div><div class="acts"><a class="btn dark" href="${wazeUrl(p)}" target="_blank" rel="noopener">Waze</a>${tel?`<a class="btn" ${zapA(tel,p.nome)}>WhatsApp</a><a class="btn" href="tel:${tel}">Ligar</a>`:''}<button class="btn pri" data-inc="${esc(p.id)}">Incluir na rota</button><button class="btn" data-pv="${esc(p.id)}">Visitei</button></div></div></div>`}
function renderOpp(){
  const o=oppsDaRota();
  $('opp').innerHTML=o.length?`<details class="box" ${oppAberto?'open':''} id="oppD"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:700">Oportunidades nesta rota: ${o.length} comércio(s) perto das suas paradas</summary><p class="note">Mercadinhos, mercearias, restaurantes e outros comércios que ainda não são clientes, a menos de 1 km de alguma parada de hoje.</p>${o.map(x=>cartaoOpp(x.p,`perto da parada ${ordem.indexOf(x.c)+1} (${esc(x.c.nome)}) · ${x.d<1?Math.round(x.d*1000)+' m':num(x.d)+' km'}`)).join('')}</details>`:'';
  const d=$('oppD');if(d)d.addEventListener('toggle',()=>oppAberto=d.open);
}
let negF='abertos';
function renderNeg(){
  const lb={abertos:'Em aberto',interessado:'Interessados',cliente:'Viraram cliente',sem_interesse:'Sem interesse',todos:'Todos'};
  const ok=p=>negF==='todos'||(negF==='abertos'?!['cliente','sem_interesse'].includes(p.status)&&!jaCliente(p):p.status===negF);
  $('negF').innerHTML=Object.keys(lb).map(k=>`<button class="chip" data-nf="${k}" aria-pressed="${negF===k}">${lb[k]}<small>${prospects.filter(p=>negF===k?ok(p):(k==='todos'||(k==='abertos'?!['cliente','sem_interesse'].includes(p.status)&&!jaCliente(p):p.status===k))).length}</small></button>`).join('');
  const q=$('negBusca').value.toLowerCase().trim();
  const l=prospects.filter(ok).filter(p=>!q||(p.nome+' '+p.bairro+' '+(p.tipo||'')).toLowerCase().includes(q)).sort((a,b)=>String(a.bairro).localeCompare(b.bairro)||String(a.nome).localeCompare(b.nome));
  $('negL').innerHTML=l.length?l.map(p=>cartaoOpp(p,p.visita?'Visitado em '+fmtData(p.visita):'')).join(''):'<div class="empty">Nenhuma oportunidade neste filtro.</div>';
}
let pvId=null;
function marcaPv(p){if(ordem.some(c=>c.id===p.id)&&isHojeSel()){dia.res[p.id]={r:'prosp',s:p.status,h:hora()};store.saveDia().catch(()=>{})}}
function abrirPv(id){const p=prospects.find(x=>x.id===id);if(!p)return;pvId=id;$('pvNome').textContent=p.nome;$('pvEnd').textContent=[p.end,p.bairro].filter(Boolean).join(' · ');$('pvObs').value=p.obs||'';$('pvDias').innerHTML=[1,2,3,4,5,6].map(d=>`<label><input type="checkbox" value="${d}"${d===diaSem?' checked':''}>${DN[d]}</label>`).join('');$('pvCli').hidden=true;$('pvDiasW').hidden=!!p.noite;$('pvNoite').hidden=!p.noite;$('dPv').showModal()}
document.querySelector('#dPv .res').addEventListener('click',async e=>{const b=e.target.closest('[data-ps]');if(!b)return;const p={...prospects.find(x=>x.id===pvId)};
  if(b.dataset.ps==='cliente'){$('pvCli').hidden=false;return}
  p.status=b.dataset.ps;p.visita=dataReg;p.obs=$('pvObs').value.trim();$('dPv').close();marcaPv(p);try{await store.saveProspect(p);toast('Registrado.');render()}catch(err){falha(err)}});
$('pvOk').onclick=async()=>{const p={...prospects.find(x=>x.id===pvId)};p.status='cliente';p.visita=dataReg;p.obs=$('pvObs').value.trim();
  const c={id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),nome:p.nome,end:p.end,bairro:p.bairro,cidade:p.cidade||'Aracaju',tel:p.tel||'',obs:p.obs||'',status:'ativo',dias:p.noite?[]:[...document.querySelectorAll('#pvDias input:checked')].map(i=>+i.value),...(p.noite?{noite:true}:{}),...(p.horas?{horas:p.horas}:{}),...(p.tipo?{segmento:p.tipo}:{}),lat:p.lat,lng:p.lng,aprox:false,origem:'prospeccao'};
  $('dPv').close();marcaPv(p);try{await store.saveCliente(c);await store.saveProspect(p);toast(esc(c.nome)+' agora é cliente e entrou na rota.');render()}catch(err){falha(err)}};
$('pvCan').onclick=()=>$('dPv').close();
$('negBusca').addEventListener('input',renderNeg);
$('negF').addEventListener('click',e=>{const b=e.target.closest('[data-nf]');if(b){negF=b.dataset.nf;renderNeg()}});
$('bNovaOpp').onclick=()=>{$('npNome').value='';$('npEnd').value='';$('npBairro').value='';$('npTel').value='';$('npTipo').value='Mercadinho';$('npNoite').checked=false;$('npLoc').value='';$('dNp').showModal()};
$('npAqui').onclick=()=>navigator.geolocation&&navigator.geolocation.getCurrentPosition(p=>{$('npLoc').value=p.coords.latitude.toFixed(6)+', '+p.coords.longitude.toFixed(6)},()=>toast('Não consegui pegar o GPS.'),{enableHighAccuracy:true,timeout:20000});
$('npCan').onclick=()=>$('dNp').close();
$('fNp').addEventListener('submit',async e=>{e.preventDefault();let loc=parseLoc($('npLoc').value);if(!loc&&window.AGUIAR_APROX){const a=window.AGUIAR_APROX({nome:$('npNome').value,bairro:$('npBairro').value,cidade:'Aracaju'});if(a.lat!=null)loc=a}
  const p={id:'p'+Date.now().toString(36),nome:$('npNome').value.trim(),end:$('npEnd').value.trim(),bairro:$('npBairro').value.trim(),cidade:'Aracaju',tel:$('npTel').value.trim(),tipo:$('npTipo').value,...($('npNoite').checked?{noite:true}:{}),lat:loc?loc.lat:null,lng:loc?loc.lng:null,status:'novo',fonte:'cadastrado no app'};
  if(!p.nome)return;$('dNp').close();try{await store.saveProspect(p);toast('Oportunidade salva.');render()}catch(err){falha(err)}});

let incId=null;
function abrirInc(id){const p=prospects.find(x=>x.id===id);if(!p)return;incId=id;$('incNome').textContent=p.nome;const hj=new Date().getDay();
  $('incDias').innerHTML=[1,2,3,4,5,6].filter(d=>d===hj||!livre(dataDia(d))).map(d=>`<button class="chip" data-incd="${d}">${DN[d]}${d===hj?' (hoje)':''}</button>`).join('');$('dInc').showModal()}
$('incDias').addEventListener('click',async e=>{const b=e.target.closest('[data-incd]');if(!b)return;const id=incId;$('dInc').close();diaSem=+b.dataset.incd;editRota=false;modoNoite=!!(prospects.find(p=>p.id===id)||{}).noite;
  await mudaRota(cu=>{cu.prosp=[...new Set([...(cu.prosp||[]),id])];if(cu.ordem)cu.ordem=[...cu.ordem,id]});
  document.querySelector('.tabs [data-v="rota"]').click();toast('Prospecção incluída na rota de '+DN[diaSem].toLowerCase()+'. Use Personalizar rota para mudar a posição.',6000)});
$('incCan').onclick=()=>$('dInc').close();

// ---------- salvar só alguns campos do config geral (mescla com o que está no banco)
async function saveCfgKeys(o){Object.assign(cfg,o);cacheSave();if(!sb)return;const{data,error:e1}=await sb.from('config').select('data').eq('id','geral').maybeSingle();if(e1)throw e1;const{error}=await sb.from('config').upsert({id:'geral',data:{...((data&&data.data)||{}),...o}});if(error)throw error}

// ---------- estoque acabando
let giro={},fornec={};
async function carregarGiro(){
  if(!sb)return;
  try{const ini=isoAdd(hoje(),-30);
    const{data,error}=await sb.from('crm_pedido_itens').select('produto_id,qtd,crm_pedidos!inner(data,status)').gte('crm_pedidos.data',ini).in('crm_pedidos.status',['confirmado','entregue']);
    if(!error){const g={};(data||[]).forEach(i=>{if(i.produto_id)g[i.produto_id]=(g[i.produto_id]||0)+(+i.qtd||0)});giro=g}
    const f=await sb.from('crm_distribuidores').select('id,nome,telefone');if(!f.error){fornec={};(f.data||[]).forEach(d=>fornec[d.id]=d)}
  }catch(e){}
  render();
}
const porDia=p=>(giro[p.id]||0)/30;
// limite: o que foi definido para o produto; senão o maior entre o aviso geral (5) e uma semana de venda
function estLim(p){const m=(cfg.estoqueMin||{})[p.id];if(m!=null&&m!=='')return +m;return Math.max(cfg.estoqueAviso??5,Math.ceil(porDia(p)*7))}
const acabando=()=>produtos.filter(p=>p.estoque!=null&&+p.estoque<=estLim(p)).sort((a,b)=>(+a.estoque)-(+b.estoque)||String(a.nome).localeCompare(b.nome));
const jaPedido=p=>{const m=(cfg.estoquePedido||{})[p.id];return m&&+p.estoque<=+m.est?m:null};
const unid=(p,n)=>esc(p.unidade?p.unidade+(n===1?'':(/[aeiou]$/i.test(p.unidade)?'s':'es')):'un.');
function linhaEst(p){const e=+p.estoque,d=porDia(p),dura=d>0?Math.floor(e/d):null;return e<=0?'<b style="color:var(--bad)">acabou</b>':`restam <b>${e}</b> ${unid(p,e)}${dura!=null?' · dá para uns '+dura+' dia(s) de venda':''}`}
function textoPedidoEst(l){return 'Aguiar Representações: estoque acabando.\n'+l.map(p=>'- '+p.nome+': '+(+p.estoque<=0?'acabou':'restam '+(+p.estoque)+' '+(p.unidade||'un.'))+((fornec[p.distribuidor_id]||{}).nome?' (fornecedor: '+fornec[p.distribuidor_id].nome+')':'')).join('\n')}
let estAberto=null,estVer=false;
// "Lembrar mais tarde": o quadro vira uma linha por 1 hora e depois volta aberto
const SNZ='aguiar-estsoneca',SNZ_MIN=60;
const soneca=()=>{try{return +localStorage.getItem(SNZ)||0}catch(e){return 0}};
const setSoneca=t=>{try{t?localStorage.setItem(SNZ,String(t)):localStorage.removeItem(SNZ)}catch(e){}};
setInterval(()=>{const t=soneca();if(t&&Date.now()>=t){setSoneca(0);estAberto=null;estVer=false;render();if(acabando().some(p=>!jaPedido(p)))toast('<b>Lembrete:</b> tem produto acabando no estoque. Veja no topo da aba Rota.',8000)}},60000);
function renderEstoque(){
  const bx=$('estBox');if(!bx)return;
  const l=acabando();if(!l.length||passado()){bx.innerHTML='';return}
  const novos=l.filter(p=>!jaPedido(p)),sn=soneca();
  if(!estVer&&(sn>Date.now()||!novos.length)){const hv=new Date(sn);
    bx.innerHTML=`<div class="estMini"><span class="ic" aria-hidden="true">!</span><span>${novos.length?`<b>${novos.length} produto(s) acabando</b> · lembro de novo às ${pad(hv.getHours())}:${pad(hv.getMinutes())}`:`<b>${l.length} produto(s) com estoque baixo</b> · todos já pedidos`}</span><button class="btn" data-est-ver="1">Ver</button></div>`;return}
  const ab=estVer||(estAberto??novos.length>0);
  bx.innerHTML=`<details class="estq" id="estD"${ab?' open':''}><summary><span class="ic" aria-hidden="true">!</span><span><b>Estoque acabando: ${l.length} produto(s)</b><br><small>${novos.length?'Fale com o fornecedor para repor.':'Todos já foram pedidos ao fornecedor.'}</small></span></summary>
  ${l.map(p=>{const f=fornec[p.distribuidor_id],t=f&&telZap(f.telefone),jp=jaPedido(p);return`<div class="eq"><div><div class="nm">${esc(p.nome)}</div><div class="sub">${linhaEst(p)}${f?' · fornecedor: '+esc(f.nome):''}</div>${jp?`<span class="tag ok">${esc(txtPed(p,jp))}</span>`:''}</div><div class="acts" style="margin-top:0">${t?`<a class="btn" href="https://wa.me/${t}?text=${encodeURIComponent('Olá! Aqui é da Aguiar Representações. Preciso repor '+p.nome+'. Pode me passar o prazo e o valor?')}" target="_blank" rel="noopener">WhatsApp do fornecedor</a>`:''}${jp?`<button class="btn" data-estdes="${esc(p.id)}">Desfazer</button>`:`<button class="btn pri" data-estped="${esc(p.id)}">Já pedi</button>`}</div></div>`}).join('')}
  <div class="acts"><a class="btn dark" href="https://wa.me/?text=${encodeURIComponent(textoPedidoEst(novos.length?novos:l))}" target="_blank" rel="noopener">Mandar a lista no WhatsApp</a>${novos.length?'<button class="btn" data-est-depois="1">Lembrar mais tarde (1 hora)</button>':''}${estVer?'<button class="btn" data-est-fechar="1">Fechar</button>':''}</div>
  <p class="note">O aviso aparece quando sobra ${cfg.estoqueAviso??5} ou menos (muda em Ajustes), ou menos do que dá para uma semana de venda. Some sozinho quando o estoque for reposto no CRM.</p></details>`;
  $('estD').addEventListener('toggle',e=>estAberto=e.target.open);
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-est-ver]')){estVer=true;render();return}
  if(e.target.closest('[data-est-fechar]')){estVer=false;render();return}
  if(e.target.closest('[data-est-depois]')){setSoneca(Date.now()+SNZ_MIN*6e4);estVer=false;render();const h=new Date(soneca());toast('Combinado. Lembro de novo às '+pad(h.getHours())+':'+pad(h.getMinutes())+'.');return}
});
document.addEventListener('click',async e=>{
  const a=e.target.closest('[data-estped]'),d=e.target.closest('[data-estdes]');if(!a&&!d)return;
  const id=(a||d).dataset[a?'estped':'estdes'],p=produtos.find(x=>x.id===id);if(!p)return;
  if(a){abrirPed(p);return}
  const jp=(cfg.estoquePedido||{})[id],fins=jp?(jp.fins||(jp.fin?[jp.fin]:[])):[];if(fins.length&&!confirm('Desfazer o pedido de '+p.nome+'? O lançamento de '+brl(jp.v)+' some também do Financeiro do CRM.'))return;
  const m={...(cfg.estoquePedido||{})};delete m[id];
  try{if(fins.length&&sb){const{error}=await sb.from('crm_financeiro').delete().in('id',fins);if(error)throw error}
    await saveCfgKeys({estoquePedido:m});render();toast('Desfeito.')}catch(err){falha(err)}
});
// ---------- "Já pedi": data do pedido, quantidade, previsão de chegada e custo (vai para o CRM)
const unP=(p,n)=>p.unidade?p.unidade+(n===1?'':(/[aeiou]$/i.test(p.unidade)?'s':'es')):'un.';
const txtPed=(p,jp)=>'pedido em '+fmtData(jp.em).slice(0,5)+(jp.q?' · '+jp.q+' '+unP(p,jp.q):'')+(jp.chega?' · chega '+fmtData(jp.chega).slice(0,5):'')+(jp.v?' · '+brl(jp.v)+(jp.pg?' '+PGF[jp.pg]+(jp.np>1?' '+jp.np+'x':''):''):'');
// formas de pagar o fornecedor: no pedido (já pago), na entrega, a prazo (uma data) ou duplicata (parcelas)
const PGF={pedido:'pago no pedido',entrega:'pago na entrega',prazo:'a prazo',dup:'duplicata'};
function parcelasForn(v,pg,em,chega,venc,dias){
  const base=chega||em;
  if(pg==='pedido')return[{valor:v,vencimento:em,pago:true}];
  if(pg==='entrega')return[{valor:v,vencimento:base}];
  if(pg==='prazo')return[{valor:v,vencimento:venc||base}];
  const ds=(String(dias||'').match(/\d+/g)||['28']).map(Number).filter(n=>n>=0&&n<=400).slice(0,12);const n=ds.length||1,c=Math.floor(v*100/n)/100;
  return ds.map((d,k)=>({valor:k<n-1?c:Math.round((v-c*(n-1))*100)/100,vencimento:isoAdd(base,d),parcela:(k+1)+'/'+n}));
}
let pedProd=null,pedPg='entrega';
function setPedPg(pg){pedPg=pg;document.querySelectorAll('#pdPg [data-pg]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.pg===pg));$('pdDeW').hidden=pg!=='pedido';$('pdPzW').hidden=pg!=='prazo';$('pdDupW').hidden=pg!=='dup';pedConta()}
function abrirPed(p){
  pedProd=p;
  $('pdTit').textContent='Pedido ao fornecedor: '+p.nome;
  const f=fornec[p.distribuidor_id];
  $('pdSub').innerHTML=`Estoque agora: <b>${+p.estoque}</b> ${unid(p,+p.estoque)}${f?' · fornecedor: '+esc(f.nome):''}`;
  $('pdData').value=hoje();$('pdChega').value=isoAdd(hoje(),3);$('pdVenc').value=isoAdd(hoje(),33);
  const sug=Math.max(1,Math.ceil(porDia(p)*14)-Math.max(0,+p.estoque||0));
  $('pdQtd').value=sug>1?sug:'';$('pdQtdL').textContent='Quantidade pedida ('+(p.unidade||'un.')+')';
  $('pdCu').value=+p.custo>0?(+p.custo).toFixed(2):'';$('pdVal').value='';
  $('pdMsg').textContent='Fica anotado aqui e vai para o CRM: em Notas de entrada (pedidos ao fornecedor) e no Financeiro, como compra de mercadoria.';
  setPedPg('entrega');$('dPed').showModal();
}
function pedConta(){const q=+$('pdQtd').value||0,cu=+$('pdCu').value||0,ce=q*cu,v=+$('pdVal').value||0;
  $('pdKp').innerHTML=`<div><b>${ce>0?brl(ce):'–'}</b><span>custo estimado${q&&cu?' ('+q+' × '+brl(cu)+')':''}</span></div><div><b>${v>0?brl(v):ce>0?brl(ce):'–'}</b><span>valor gasto${v>0&&ce>0&&Math.abs(v-ce)>0.009?' · '+(v>ce?brl(v-ce)+' a mais':brl(ce-v)+' a menos'):''}</span></div>`;
  if(pedPg==='dup'){const vt=v||ce,ps=parcelasForn(vt,'dup',$('pdData').value||hoje(),$('pdChega').value,null,$('pdDias').value);$('pdParc').innerHTML=vt>0?ps.map(x=>`${x.parcela}: <b>${brl(x.valor)}</b> vence ${fmtData(x.vencimento)}`).join('<br>'):'Digite a quantidade e o custo, ou o valor gasto, para ver as parcelas.'}}
['pdQtd','pdCu','pdVal','pdDias','pdChega','pdData'].forEach(id=>$(id).addEventListener('input',pedConta));
$('pdPg').addEventListener('click',e=>{const b=e.target.closest('[data-pg]');if(b)setPedPg(b.dataset.pg)});
$('pdCan').onclick=()=>$('dPed').close();
$('fPed').addEventListener('submit',async e=>{e.preventDefault();const p=pedProd;if(!p)return;
  const q=+$('pdQtd').value||0;if(q<=0){$('pdMsg').textContent='Digite quantos foram pedidos.';return}
  const em=$('pdData').value||hoje(),chega=$('pdChega').value||null,cu=+$('pdCu').value||0,ce=Math.round(q*cu*100)/100,v=Math.round((+$('pdVal').value||ce)*100)/100;
  if(pedPg==='prazo'&&!$('pdVenc').value){$('pdMsg').textContent='Escolha o dia do vencimento.';return}
  const ps=v>0?parcelasForn(v,pedPg,em,chega,$('pdVenc').value,$('pdDias').value):[];
  const reg={em,est:+p.estoque,q,chega,cu:cu||null,ce:ce||null,v:v||null,pg:pedPg,venc:ps.length?ps[ps.length-1].vencimento:null,np:ps.length};
  $('pdOk').disabled=true;
  try{
    if(sb&&ps.length){
      if(!contasCRM){try{const{data}=await sb.rpc('crm_saldos');contasCRM=data||[]}catch(x){}}
      const de=pedPg==='pedido'?contaPorChave($('pdDe').value):null,g='pf'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
      const obs='estoque-pedido:'+JSON.stringify({g,p:p.id,q,u:p.unidade||'un.',em,chega,cu:cu||null,ce:ce||null,pg:pedPg});
      const{data,error}=await sb.from('crm_financeiro').insert(ps.map(x=>({tipo:'pagar',descricao:'Pedido ao fornecedor · '+p.nome+' · '+q+' '+unP(p,q),categoria:'Compra de mercadoria',distribuidor_id:p.distribuidor_id||null,parcela:x.parcela||null,valor:x.valor,vencimento:x.vencimento,pago_em:x.pago?em:null,valor_pago:x.pago?x.valor:null,conta_id:de?de.id:null,obs}))).select('id');
      if(error)throw error;reg.fins=(data||[]).map(x=>x.id);reg.g=g;contasCRM=null;
    }
    const m={...(cfg.estoquePedido||{}),[p.id]:reg};await saveCfgKeys({estoquePedido:m});
    $('dPed').close();render();toast('Anotado: '+esc(p.nome)+', '+q+' '+esc(unP(p,q))+(v>0?' · '+brl(v)+' ('+PGF[pedPg]+(ps.length>1?' em '+ps.length+'x':'')+')':'')+(chega?' · chega '+fmtData(chega).slice(0,5):'')+'. Já está no CRM.',6000);
  }catch(err){falha(err)}finally{$('pdOk').disabled=false}
});
function avisaEstoque(ids){const l=acabando().filter(p=>ids.includes(p.id));if(!l.length)return;setTimeout(()=>toast('<b>Atenção ao estoque:</b> '+l.map(p=>esc(p.nome)+' ('+(+p.estoque<=0?'acabou':'restam '+(+p.estoque))+')').join(', ')+'. Hora de pedir ao fornecedor.',9000),9500)}
function avisoEstoqueDia(){const l=acabando().filter(p=>!jaPedido(p));if(!l.length||passado()||soneca()>Date.now())return;const k='aguiar-estaviso';try{if(localStorage.getItem(k)===hoje())return;localStorage.setItem(k,hoje())}catch(e){}
  setTimeout(()=>toast('<b>'+l.length+' produto(s) acabando no estoque.</b> Veja a lista no topo da aba Rota e fale com o fornecedor.',8000),2500)}

// ---------- dia de prospecção (captar novos clientes)
function locProsp(p){if(hasLoc(p)||!window.AGUIAR_APROX)return p;const a=window.AGUIAR_APROX({nome:p.nome,bairro:p.bairro,cidade:p.cidade||'Aracaju'});return a&&a.lat!=null?{...p,lat:a.lat,lng:a.lng,aprox:true}:p}
const prospAberto=p=>!['cliente','sem_interesse'].includes(p.status)&&!jaCliente(p);
// horário pesquisado do comércio: horas = 7 textos, de domingo a sábado ('' = fechado); sem o campo = não sabemos
const horaDe=(p,iso)=>Array.isArray(p.horas)?String(p.horas[dowISO(iso)]||''):null;
const horaTx=p=>{const h=horaDe(p,dataSel());return h===null?'':h?'abre '+esc(h.replace(/-/g,' às ').replace(/, /g,' e ')):'<b>costuma fechar '+(dowISO(dataSel())%6?'na ':'no ')+DNL[dowISO(dataSel())]+'</b>'};
const ehRest=p=>/restaurante|bar|lanchonete/i.test(p.tipo||'');
const ehHotel=p=>/hotel|pousada|hostel/i.test(p.tipo||'');const grupoP=p=>ehHotel(p)?'hotel':ehRest(p)?'rest':'merc';
const regProsp=p=>{if(p.noite)return'noite';const r=regiaoDe(p);return r?r.id:'outros'};
// vendas dos últimos dias de rota (sem contar hoje)
function vendasFracas(){
  const ds=Object.keys(recentes).filter(k=>k<hoje()&&k>=corteR()&&reais(recentes[k])).sort();if(ds.length<2)return null;
  const st=k=>{const rs=Object.values(recentes[k].res||{}).filter(x=>x.r!=='nao_vis'&&x.r!=='prosp'),v=rs.filter(x=>x.r==='venda');return{vis:rs.length,ven:v.length,tot:v.reduce((s,x)=>s+(+x.v||0),0)}};
  const ult=ds.slice(-3).map(st),ant=ds.slice(0,-3).map(st);
  const vis=ult.reduce((s,x)=>s+x.vis,0),ven=ult.reduce((s,x)=>s+x.ven,0),tot=ult.reduce((s,x)=>s+x.tot,0);if(!vis)return null;
  const conv=ven/vis,mU=tot/ult.length,mA=ant.length>=2?ant.reduce((s,x)=>s+x.tot,0)/ant.length:null;
  const caiu=mA&&mA>0&&mU<mA*0.6;
  if(conv>=0.35&&!caiu)return null;
  return{dias:ult.length,vis,ven,conv,caiu,mU,mA};
}
function renderProspBox(){
  const bx=$('prospBox');if(!bx)return;
  if(passado()||editRota){bx.innerHTML='';return}
  const nn=nNoite(dataSel()),hj=dataSel()===hoje();
  const aba=nn||modoNoite?`<div class="noiteTab" role="group" aria-label="Qual rota mostrar"><button class="btn" data-noite="0" aria-pressed="${!modoNoite}">Rota do dia</button><button class="btn" data-noite="1" aria-pressed="${modoNoite}">Rota da noite (${nn})</button></div>`:'';
  if(modoNoite){bx.innerHTML=aba+`<div class="prospOn"><div><b>Rota da noite: ${hj?'hoje':DNL[dowISO(dataSel())]+', '+dm(dataSel())}</b><br><small>Bares e restaurantes da Orla. A rota do dia continua guardada, sem mudar nada.</small></div><div class="acts" style="margin-top:0"><button class="btn" data-noite-abrir="1">Trocar lugares</button><button class="btn" id="bNoiteFim">Cancelar rota da noite</button></div></div>`;return}
  const cu=custom();
  if(cu.soProsp){const r=regioes().find(x=>x.id===cu.prospReg);bx.innerHTML=aba+`<div class="prospOn"><div><b>Dia de prospecção${r?': '+esc(r.nome):cu.prospReg==='outros'?': outros bairros':''}</b><br><small>${(cu.prosp||[]).length} comércio(s) que ainda não são clientes. Em cada um, toque em Cheguei e marque como foi.</small></div><div class="acts" style="margin-top:0"><button class="btn" data-prosp-abrir="1">Trocar comércios</button><button class="btn" id="bProspFim">Voltar à rota normal</button></div></div>`;return}
  const f=vendasFracas(),n=prospects.filter(p=>prospAberto(p)&&!p.noite).length,qn=nn?0:listaNoite().length;
  if(f)bx.innerHTML=aba+`<div class="prospSug"><div><b>As vendas andaram fracas.</b> ${f.caiu?`Nos últimos ${f.dias} dias de rota a média foi de ${brl(f.mU)} por dia, contra ${brl(f.mA)} antes.`:`Nos últimos ${f.dias} dias de rota, ${f.ven} de ${f.vis} visitas tiveram venda (${Math.round(f.conv*100)}%).`} Que tal tirar um dia para captar clientes novos?</div><button class="btn pri" data-prosp-abrir="1">Vamos prospectar</button></div>`;
  else bx.innerHTML=aba+`<div class="row" style="margin:6px 0"><button class="btn" data-prosp-abrir="1">Dia de prospecção: captar novos clientes</button><span class="note" style="margin:0">${n} comércio(s) na lista para visitar</span></div>`;
  if(qn)bx.insertAdjacentHTML('beforeend',`<div class="row" style="margin:6px 0"><button class="btn" data-noite-abrir="1">Rota da noite: bares e restaurantes da Orla</button><span class="note" style="margin:0">${qn} lugares, quando você quiser</span></div>`);
}
let psDia=null,psReg=null,psSel=new Set(),psTipo='';
const cliNoite=()=>clientes.filter(c=>c.noite&&ativo(c));
const listaNoite=()=>[...cliNoite().map(c=>({...c,_c:true})),...prospects.filter(p=>p.noite&&prospAberto(p))];
const proxDias=()=>psReg==='noite'?[...Array(7)].map((_,i)=>isoAdd(hoje(),i)):proxDiasUteis();
const ORDN={'ótima':0,'muito boa':1,'boa':2};
// sugestão: aberto nesse dia (e, de dia, aberto antes das 16h); à noite, os 10 mais bem avaliados
const abreCedo=(p,iso)=>{const h=horaDe(p,iso);return h===null||(h!==''&&(h==='24 horas'||h.slice(0,5)<'16:00'))};
// na BR Sul, Lagarto e Estância se alternam: sugere só as cidades da passagem daquele dia
const cidadeDaVez=p=>{const rs=regioesEm(psDia),rg=regiaoDe(p,rs),a=rg&&altDe(rg,p);return !a||naSemana(rg,psDia)===false||naSemana(a,psDia)};
const sugere=()=>{if(psReg==='noite'){const l=listaNoite().filter(p=>horaDe(p,psDia)!=='');return new Set([...l.filter(p=>p._c),...l.filter(p=>!p._c).sort((a,b)=>(ORDN[a.nota]??3)-(ORDN[b.nota]??3))].slice(0,10).map(p=>p.id))}
  return new Set(listaProsp().filter(p=>abreCedo(p,psDia)&&cidadeDaVez(p)).slice(0,15).map(p=>p.id))};
const listaProsp=()=>(psReg==='noite'?listaNoite():prospects.filter(p=>prospAberto(p)&&regProsp(p)===psReg)).filter(p=>!psTipo||grupoP(p)===psTipo).sort((a,b)=>String(a.cidade||'').localeCompare(String(b.cidade||''))||String(a.bairro).localeCompare(String(b.bairro))||String(a.nome).localeCompare(String(b.nome)));
function abrirNoite(){
  psReg='noite';psTipo='';psDia=dataSel();if(!proxDias().includes(psDia)||(dowISO(hoje())===0&&!nNoite(psDia)))psDia=hoje(); // no domingo o app abre na segunda
  const n=(rotas[psDia]||{}).noite||{};
  psSel=new Set([...(n.extra||[]),...(n.prosp||[])]);if(!psSel.size)psSel=sugere();renderProsp();$('dProsp').showModal();
}
function proxDiasUteis(){const out=[];let i=0;while(out.length<6&&i<20){const d=isoAdd(hoje(),i++);if(!livre(d)&&dowISO(d)!==0)out.push(d)}return out}
function abrirProsp(){
  const cu=custom();psTipo='';psReg=null;psDia=proxDiasUteis().includes(dataSel())?dataSel():proxDiasUteis()[0];
  psReg=cu.soProsp?cu.prospReg:null;psSel=new Set(cu.soProsp?cu.prosp||[]:[]);$('psSo').checked=true;renderProsp();$('dProsp').showModal();
}
const txMontar=()=>psReg==='noite'?'Montar a rota da noite com '+psSel.size+' lugar(es)':'Montar a rota com '+psSel.size+' comércio(s)';
function renderProsp(){
  const noite=psReg==='noite';
  $('psTit').textContent=noite?'Rota da noite':'Dia de prospecção';
  $('psExp').textContent=noite?'Bares e restaurantes da Orla de Atalaia. Faça quando quiser, inclusive no fim de semana e no feriado. A rota do dia não muda. Muitos abrem entre 16h e 18h: chegue no começo, antes de encher.':'Escolha o dia e a região. Aparecem os comércios que ainda não compram da Aguiar, trazidos pela pesquisa automática de 5 em 5 dias ou anotados por você.';
  $('psRegW').hidden=noite;$('psSoW').hidden=noite;
  $('psDias').innerHTML=proxDias().map(d=>`<button class="chip" data-psd="${d}" aria-pressed="${d===psDia}">${d===hoje()?'Hoje':DN[dowISO(d)]+' '+dm(d)}</button>`).join('');
  const ab=prospects.filter(p=>prospAberto(p)&&!p.noite),cnt={};ab.forEach(p=>{const k=regProsp(p);cnt[k]=(cnt[k]||0)+1});
  const regs=[...regioes().map(r=>({id:r.id,nome:r.nome,sub:rotRegiao(r)})),...(cnt.outros?[{id:'outros',nome:'Outros bairros',sub:'fora das regiões da rota'}]:[])];
  $('psRegs').innerHTML=regs.map(r=>`<button class="btn reg${r.id===psReg?' on':''}" data-psr="${esc(r.id)}"><b>${esc(r.nome)}</b><small>${esc(r.sub)} · ${cnt[r.id]||0} comércio(s) novo(s)</small></button>`).join('');
  const box=$('psLista');
  if(!psReg){box.innerHTML='<p class="note">Escolha a região acima para ver os comércios que ainda não compram da Aguiar.</p>';$('psOk').hidden=true;return}
  const l=listaProsp();
  const pedido=(cfg.prospPedidos||[]).some(x=>x.regiao===psReg&&diasDesde(x.em)<=10);
  const pedir=psReg==='outros'||noite?'':`<div class="row sp" style="margin-top:10px"><span class="note" style="margin:0">${pedido?'Já pedido: a próxima pesquisa automática (de 5 em 5 dias) vai trazer mais comércios desta região.':'Quer mais opções nesta região? A pesquisa automática de 5 em 5 dias pode priorizar ela.'}</span>${pedido?'':'<button class="btn" id="psPedir">Pedir mais comércios desta região</button>'}</div>`;
  if(!l.length&&psTipo){psTipo='';toast('Não há desse tipo nesta região.');return renderProsp()}
  if(!l.length){box.innerHTML=`<div class="empty">Ainda não há comércios novos cadastrados nesta região. Anote os que você vir na rua em Novos negócios.</div>${pedir}`;$('psOk').hidden=true;return}
  let bai='';
  const chips=noite?'':`<div class="days" style="flex-wrap:wrap">${[['','Todos'],['merc','Mercadinhos'],['rest','Restaurantes e bares'],['hotel','Hotéis e pousadas']].map(([k,t])=>`<button class="chip" data-pst="${k}" aria-pressed="${psTipo===k}">${t}</button>`).join('')}</div>`;
  const hr=p=>{const h=horaDe(p,psDia);return h===null?'':h?' · abre '+esc(h.replace(/-/g,' às ').replace(/, /g,' e ')):' · <b>costuma fechar nesse dia</b>'};
  box.innerHTML=chips+`<div class="row sp" style="margin:6px 0"><b>${l.length} comércio(s)</b><span class="row" style="gap:6px"><button class="btn" id="psTodos">Marcar todos</button><button class="btn" id="psNenhum">Desmarcar</button></span></div>`+l.map(p=>{const h=p.bairro+'|'+p.cidade!==bai?`<h3>${p.cidade&&p.cidade!=='Aracaju'?esc(p.cidade)+(p.bairro?' · '+esc(p.bairro):''):esc(p.bairro||'Sem bairro')}</h3>`:'';bai=p.bairro+'|'+p.cidade;const tel=telZap(p.tel);
    return h+`<label class="psi"><input type="checkbox" data-psp="${esc(p.id)}"${psSel.has(p.id)?' checked':''}><span><b>${esc(p.nome)}</b> <span class="tag g">${esc(p.tipo||p.segmento||'Comércio')}</span>${p._c?'<span class="tag ok">já é cliente</span>':''}${p.nota==='ótima'?'<span class="tag">avaliação ótima</span>':''}${!p._c&&p.desde&&diasDesde(p.desde)<=5?'<span class="tag ok">novo na lista</span>':''}${p.status==='interessado'?'<span class="tag ok">interessado</span>':''}<br><small>${esc(p.end||'endereço não informado')}${hr(p)}${p.tel?' · '+esc(p.tel):''}${p.visita?' · visitado em '+fmtData(p.visita):''}${p.obs?' · '+esc(p.obs):''}</small>${tel?`<br><a class="lk" ${zapA(tel,p.nome)}>WhatsApp</a> · <a class="lk" href="tel:${tel}">Ligar</a>`:''}</span></label>`}).join('')+pedir;
  $('psOk').hidden=false;$('psOk').textContent=txMontar();$('psOk').disabled=!psSel.size;
  if(!psSel.size)box.insertAdjacentHTML('afterbegin','<p class="note">Até '+(noite?10:15)+' por '+(noite?'noite':'dia')+' costuma dar certo. Marque os que quer visitar.</p>');
}
$('dProsp').addEventListener('click',async e=>{
  const d=e.target.closest('[data-psd]'),r=e.target.closest('[data-psr]'),tp=e.target.closest('[data-pst]');
  if(d){psDia=d.dataset.psd;if(psReg==='noite'){const n=(rotas[psDia]||{}).noite||{};psSel=new Set([...(n.extra||[]),...(n.prosp||[])]);if(!psSel.size)psSel=sugere()}renderProsp();return}
  if(tp){psTipo=tp.dataset.pst;psSel=sugere();renderProsp();return}
  if(r){psReg=r.dataset.psr;psTipo='';psSel=sugere();renderProsp();return}
  if(e.target.id==='psTodos'){$('psLista').querySelectorAll('[data-psp]').forEach(i=>psSel.add(i.dataset.psp));renderProsp();return}
  if(e.target.id==='psNenhum'){psSel.clear();renderProsp();return}
  if(e.target.id==='psPedir'){const l=(cfg.prospPedidos||[]).filter(x=>x.regiao!==psReg&&diasDesde(x.em)<=30);l.push({regiao:psReg,em:hoje()});try{await saveCfgKeys({prospPedidos:l});toast('Pedido anotado. A próxima pesquisa automática vai buscar mais comércios nesta região.',6000);renderProsp()}catch(err){falha(err)}return}
  if(e.target.id==='psCan')$('dProsp').close();
});
$('psLista').addEventListener('change',e=>{const i=e.target.closest('[data-psp]');if(!i)return;if(i.checked)psSel.add(i.dataset.psp);else psSel.delete(i.dataset.psp);$('psOk').textContent=txMontar();$('psOk').disabled=!psSel.size});
$('psOk').addEventListener('click',async()=>{
  const noite=psReg==='noite',ex=noite?[...psSel].filter(id=>clientes.some(c=>c.id===id)):[];
  const ids=[...psSel].filter(id=>prospects.some(p=>p.id===id));if(!ids.length&&!ex.length)return;
  $('dProsp').close();if(passado())await setData(hoje());
  modoNoite=noite;
  if(noite){diaSem=dowISO(psDia);editRota=false;await mudaRota(cu=>{delete cu.ordem;cu.prosp=ids;cu.extra=ex;cu.fora=[]});document.querySelector('.tabs [data-v="rota"]').click();
    toast('Rota da noite '+(psDia===hoje()?'de hoje':'de '+DNL[dowISO(psDia)])+' montada com <b>'+(ids.length+ex.length)+' lugar(es)</b>. A rota do dia continua igual.',7000);return}
  diaSem=dowISO(psDia);editRota=false;const so=$('psSo').checked;
  await mudaRota(cu=>{delete cu.ordem;cu.prosp=ids;cu.prospReg=psReg;if(so){cu.soProsp=true;limpaDia(cu)}else delete cu.soProsp});
  document.querySelector('.tabs [data-v="rota"]').click();
  toast((psDia===hoje()?'Rota de hoje':'Rota de '+DNL[dowISO(psDia)])+' montada com <b>'+ids.length+' comércio(s)</b> para prospectar'+(so?'':' junto com os clientes do dia')+'. Boa sorte!',7000);
});
document.addEventListener('click',e=>{
  if(e.target.closest('[data-noite-abrir]')){abrirNoite();return}
  const nt=e.target.closest('[data-noite]');if(nt){modoNoite=nt.dataset.noite==='1';editRota=false;render();return}
  if(e.target.id==='bNoiteFim'){if(!confirm('Cancelar a rota da noite deste dia? O que você já marcou nas visitas continua guardado.'))return;mudaRota(cu=>{cu.prosp=[];cu.extra=[];cu.fora=[];delete cu.ordem}).then(()=>{});modoNoite=false;if(diaSem===0)diaSem=1;render();return}
  if(e.target.closest('[data-prosp-abrir]')){modoNoite=false;abrirProsp();return}
  if(e.target.id==='bProspFim')mudaRota(cu=>{delete cu.soProsp;delete cu.prospReg;delete cu.ordem;cu.prosp=[]});
});

// ---------- GPS: chegada automática e km rodados
function renderGps(){
  let h;
  if(!isHojeSel()||passado())h='';
  else if(watchId!=null)h=`<div class="box row sp"><span><b>Rota em andamento${dia.autoIni?' (iniciada automaticamente às '+esc(dia.inicio)+')':''}.</b> GPS ligado · ${num(dia.gpsKm||0)} km rodados hoje${dia.kmEstim?' · '+num(dia.kmEstim)+' km estimados':''}</span><button class="btn" id="bStop">Pausar GPS</button></div>`;
  else if('geolocation' in navigator)h=`<div class="box row sp"><span>Ligue o GPS para o app avisar quando você chegar em cada cliente e contar os km rodados.</span><button class="btn pri" id="bStart">Iniciar rota de hoje</button></div>`;
  else h=`<p class="note">GPS indisponível neste aparelho: use o botão Cheguei em cada parada.</p>`;
  $('gpsbox').innerHTML=h;
}
const FATOR=1.35; // reta x fator = estimativa de km por rua
let lastMove=Date.now(),lastReg=0;
function estimaTrecho(a,b){if(!a||!b||a.lat==null||b.lat==null)return 0;const k=reta(a,b)*FATOR;return k>0.05&&k<80?k:0}
function addEstim(km,motivo){if(!km)return;dia.gpsKm=(dia.gpsKm||0)+km;dia.kmEstim=(dia.kmEstim||0)+km;(dia.estimNotas=dia.estimNotas||[]).push(motivo+': '+num(km)+' km')}
function autoInicio(c){
  if(passado()||!isHojeSel()||dia.inicio||watchId!=null)return;
  const n=new Date(),tarde=n.getHours()*60+n.getMinutes()>=18*60+30;
  dia.inicio=hora();dia.autoIni=true;
  const ponto=pos||(hasLoc(c)?{lat:c.lat,lng:c.lng}:null);
  if(hasLoc(cfg)&&ponto)addEstim(estimaTrecho({lat:cfg.lat,lng:cfg.lng},ponto),'Casa até '+(c.nome||'a 1ª parada'));
  if(ponto)lastFix={...ponto,acc:0};
  if(tarde){dia.semGps=true;dia.ultPonto=ponto;store.saveDia().catch(()=>{});return}
  startGps();
  toast('Você esqueceu de iniciar a rota, então eu iniciei agora. Contei '+num(dia.kmEstim||0)+' km de casa até aqui.',7000);
}
const FIM_EXP=18*60;
const reais=d=>Object.values((d&&d.res)||{}).filter(x=>x.r!=='nao_vis').length;
function planoIds(){return ordem.filter(c=>clientes.some(k=>k.id===c.id)).map(c=>c.id)}
function marcaNaoVis(d,ids){let n=0;d.res=d.res||{};(ids||[]).forEach(id=>{if(!d.res[id]&&clientes.some(c=>c.id===id)){d.res[id]={r:'nao_vis',h:'18:00',auto:true};n++}});d.fechado=true;return n}
function fechaExpediente(){
  if(passado()||!isHojeSel()||dia.fechado||!reais(dia))return;
  const n=new Date();if(n.getHours()*60+n.getMinutes()<FIM_EXP)return;
  const q=marcaNaoVis(dia,modoNoite?dia.plano||[]:planoIds());
  store.saveDia().catch(()=>{});render();
  if(q)toast('Expediente encerrado às 18h: '+q+' cliente(s) sem marcação ficaram como <b>Não visitado</b>. Se visitou algum, toque em Desfazer nele e registre.',9000);
}
async function fechaDiasAnteriores(){
  if(!sb)return;
  for(const iso of Object.keys(recentes)){const d=recentes[iso];if(d.fechado||!reais(d)||!Array.isArray(d.plano))continue;
    marcaNaoVis(d,d.plano);await guarda('dias',iso,d)}
}
function fimExp(){const n=new Date();return !passado()&&(n.getHours()*60+n.getMinutes()>=FIM_EXP||!!dia.fim)}
function renderKm(){
  const bx=$('kmBox');if(!bx)return;
  if(bx.contains(document.activeElement))return;
  if(passado()||!isHojeSel()){bx.innerHTML='';return}
  const kr=kmReal(),fim=fimExp(),teve=reais(dia)>0||!!dia.inicio;
  const precisa=fim&&teve&&!dia.kmOk&&!(+dia.kmIni&&+dia.kmFim);
  const gps=dia.gpsKm>0.1;
  let info;
  if(+dia.kmIni&&+dia.kmFim&&+dia.kmFim>+dia.kmIni)info=`Km pelo painel: <b>${num(dia.kmFim-dia.kmIni)} km</b>.`;
  else if(gps)info=`O GPS marcou <b>${num(dia.gpsKm)} km</b> até agora.`;
  else info='O GPS ainda não marcou a quilometragem de hoje.';
  let topo='';
  if(precisa)topo=gps?`<div class="row sp" style="gap:8px;margin-bottom:8px"><span><b>Fim do expediente.</b> O GPS marcou ${num(dia.gpsKm)} km hoje. Está certo?</span><button class="btn pri" id="kmOkB">Está certo</button></div><p class="note" style="margin:0 0 6px">Se não estiver, digite o km do painel abaixo.</p>`
    :`<p style="margin:0 0 8px"><b>Fim do expediente.</b> Não consegui medir a quilometragem de hoje. Digite o km do painel do carro na saída e na volta.</p>`;
  bx.innerHTML=`<details class="box" id="kmD" ${precisa?'open':''} ${precisa?'style="border-left:4px solid #E8AF3D"':''}><summary style="cursor:pointer;min-height:40px;display:flex;align-items:center;font-weight:700">Quilometragem do dia${kr?' · '+num(kr.km)+' km ('+kr.fonte+')':''}</summary>
    ${topo}${precisa?'':`<p class="note" style="margin:0 0 8px">${info} Se o GPS falhar, você pode anotar o km do painel aqui, na saída e na volta.</p>`}
    <div class="two"><div><label for="kmIni2">Km do painel na saída</label><input id="kmIni2" type="number" inputmode="numeric" placeholder="Ex.: 85230" value="${dia.kmIni??''}"></div>
    <div><label for="kmFim2">Km do painel na volta</label><input id="kmFim2" type="number" inputmode="numeric" placeholder="Ex.: 85312" value="${dia.kmFim??''}"></div></div>
    <p class="note" id="kmMsg2" style="margin:6px 0 0"></p></details>`;
  const ok=$('kmOkB');if(ok)ok.onclick=()=>{dia.kmOk=true;store.saveDia().catch(falha);bx.innerHTML='';renderKm();toast('Quilometragem confirmada: '+num(dia.gpsKm)+' km.')};
  ['kmIni2','kmFim2'].forEach(id=>{const el=$(id);el.oninput=()=>{const k=id==='kmIni2'?'kmIni':'kmFim';dia[k]=el.value?+el.value:null;clearTimeout(kmT2);kmT2=setTimeout(()=>{
    const a=+dia.kmIni,b=+dia.kmFim,m=$('kmMsg2');
    if(a&&b&&b<=a){if(m)m.textContent='O km da volta precisa ser maior que o da saída.';return}
    if(a&&b){dia.kmOk=true;if(m)m.textContent='Salvo: '+num(b-a)+' km rodados.'}else if(m)m.textContent='Salvo.';
    store.saveDia().catch(falha);
  },900)};el.onblur=()=>setTimeout(()=>{if(!$('kmBox').contains(document.activeElement))render()},1200)});
}
let kmT2;
function checaFimDia(){
  fechaExpediente();
  if(passado()||!isHojeSel()||!dia.inicio||dia.fim)return;
  const n=new Date(),min=n.getHours()*60+n.getMinutes();if(min<18*60+30)return;
  const parado=Date.now()-lastMove>20*60*1000&&Date.now()-lastReg>20*60*1000;
  if(watchId!=null&&!parado)return;
  if(watchId!=null)stopGps();
  dia.fim=hora();dia.autoFim=true;
  if(cfg.volta&&hasLoc(cfg)&&dia.semGps&&dia.ultPonto)addEstim(estimaTrecho(dia.ultPonto,{lat:cfg.lat,lng:cfg.lng}),'Volta para casa');
  store.saveDia().catch(()=>{});render();
  toast('Rota pausada automaticamente às '+dia.fim+' (sem movimento depois das 18h30).',7000);
}
setInterval(checaFimDia,60*1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checaFimDia()});
function startGps(){
  if(!('geolocation' in navigator))return;
  if(!dia.inicio&&!passado()){dia.inicio=hora();store.saveDia().catch(()=>{})}
  if(dia.fim&&!dia.autoFim)dia.fim=null;
  watchId=navigator.geolocation.watchPosition(onPos,e=>{toast(e.code===1?'O GPS foi bloqueado. Libere a localização para este app nas configurações do celular.':'Não consegui pegar o GPS agora.',6000);dia.semGps=true;stopGps()},{enableHighAccuracy:true,maximumAge:5000,timeout:30000});
  try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(l=>wake=l).catch(()=>{})}catch(e){}
  render();
}
function stopGps(){if(watchId!=null)navigator.geolocation.clearWatch(watchId);if(watchId!=null&&!passado()){dia.pausa=hora();store.saveDia().catch(()=>{})}watchId=null;try{wake&&wake.release()}catch(e){}wake=null;render()}
let gpsSalvo=0;
function onPos(p){
  const c={lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy};pos=c;
  if(c.acc<=50){if(lastFix){const d=reta(lastFix,c);if(d>=0.025&&d<2){dia.gpsKm=(dia.gpsKm||0)+d;lastFix=c;lastMove=Date.now()}else if(d>=2)lastFix=c}else lastFix=c}
  if((dia.gpsKm||0)-gpsSalvo>=0.3){gpsSalvo=dia.gpsKm;store.saveDia().catch(()=>{})}
  checaChegada();
  draw();renderGps();
}
function checaChegada(){
  if(!pos||!isHojeSel()||passado())return;
  const pend=ordem.filter(c=>hasLoc(c)&&!dia.res[c.id]);let perto=null,dmin=1e9;
  pend.forEach(c=>{const d=reta(pos,c)*1000;if(d<dmin){dmin=d;perto=c}});
  if(!perto){$('near').innerHTML='';return}
  const lim=perto.aprox?350:(+cfg.raio||100);
  if(dmin<=lim){
    if(!perto.aprox&&!avisados.has(perto.id)&&!$('dArr').open){avisados.add(perto.id);try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}abrirChegada(perto.id,true)}
    else if(perto.aprox&&!$('dArr').open)$('near').innerHTML=`<div class="warn row sp"><span>Você está perto de <b>${esc(perto.nome)}</b>. Já chegou?</span><button class="btn pri" data-arr="${esc(perto.id)}">Cheguei</button></div>`;
  }else $('near').innerHTML='';
}

// ---------- chegada e resultado
function abrirChegada(id,auto){
  if(!clientes.some(x=>x.id===id)&&prospects.some(x=>x.id===id)){abrirPv(id);return}
  const c=clientes.find(x=>x.id===id);if(!c)return;arrId=id;
  const n=ordem.indexOf(c)+1;
  $('aPre').textContent=(auto?'Você chegou na parada ':'Parada ')+n;
  $('aNome').textContent=c.nome;$('aEnd').textContent=[c.end,c.bairro,c.cidade].filter(Boolean).join(' · ');
  $('aVenda').hidden=true;$('aValor').value='';$('aObs').value='';carrinho={};freqCli={};$('aBusca').value='';carregarFreq(c.id);renderProds();atualizaProdutos().then(renderProds);pagF='';pagVenc=somaDias(dataReg,+c.prazo>0?+c.prazo:7);marcaPag();nfR=c.semNota?'0':c.nfOk?'1':'';marcaNf();ajR='';marcaAj();syncValor();
  $('aSaveW').hidden=!pos;$('aSave').checked=!!(pos&&(c.aprox||!hasLoc(c)));
  iniDeve();
  $('near').innerHTML='';$('dArr').showModal();
}
let pagF='',pagVenc='',nfR='',ajR='',empresa={};
function marcaNf(){document.querySelectorAll('#aNf [data-nf]').forEach(b=>b.setAttribute('aria-checked',b.dataset.nf===nfR));$('aNfNote').textContent=nfR==='1'?'A venda vai para a aba Notas (aqui e no CRM) para emitir.':nfR==='0'?'Não vai para a fila de notas. Fica guardado para as próximas vendas dele.':''}
function marcaAj(){document.querySelectorAll('#aAj [data-aj]').forEach(b=>b.setAttribute('aria-checked',b.dataset.aj===ajR));const d=difCarr();$('aAjNote').textContent=ajR==='1'?(Math.abs(d)<0.005?'Digite o preço cobrado em cada produto marcado.':(d<0?'Desconto de '+brl(-d)+' sobre a tabela.':'Acréscimo de '+brl(d)+' sobre a tabela.')):ajR==='0'?'Vale o preço da tabela.':''}
$('aAj').addEventListener('click',e=>{const b=e.target.closest('[data-aj]');if(!b)return;ajR=b.dataset.aj;if(ajR==='0')Object.values(carrinho).forEach(it=>{delete it.pc});recalcCarr();marcaAj();renderProds();$('aPagMsg').textContent=''});
$('aNf').addEventListener('click',e=>{const b=e.target.closest('[data-nf]');if(!b)return;nfR=b.dataset.nf;marcaNf();$('aPagMsg').textContent=''});
const FNOME={dinheiro:'Dinheiro',cartao:'Cartão',pix:'Pix',boleto:'Boleto',fiado:'A prazo'};
const somaDias=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
const difDias=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
const comPrazo=f=>f==='boleto'||f==='fiado';
function marcaPag(){document.querySelectorAll('#aPag [data-f]').forEach(b=>b.setAttribute('aria-checked',b.dataset.f===pagF));const pz=pagVenc?difDias(dataReg,pagVenc):null;document.querySelectorAll('#aPrazo [data-p]').forEach(b=>b.classList.toggle('on',+b.dataset.p===pz));$('aBol').hidden=!comPrazo(pagF);$('aBolNote').hidden=pagF!=='boleto';$('aVencL').textContent=pagF==='boleto'?'Vencimento do boleto':'Quando vai pagar?';$('aVData').min=dataReg;if($('aVData').value!==pagVenc)$('aVData').value=pagVenc;$('aVenc').textContent=pagVenc?'Vence em '+fmtData(pagVenc)+' ('+pz+' dia'+(pz===1?'':'s')+'). Vai para Cobranças no CRM.':'';$('aPagMsg').textContent=''}
$('aPag').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;pagF=b.dataset.f;marcaPag()});
$('aPrazo').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b)return;pagVenc=somaDias(dataReg,+b.dataset.p);marcaPag()});
$('aVData').addEventListener('change',()=>{pagVenc=$('aVData').value||'';marcaPag()});
async function registrar(r,valor){
  const c=clientes.find(x=>x.id===arrId);if(!c)return;
  if(r==='venda'){
    const its0=Object.values(carrinho).filter(x=>x.q>0);
    if(produtos.length&&!its0.length){$('aPagMsg').textContent='Marque os produtos que ele levou e a quantidade.';return}
    if(its0.length&&!ajR){$('aPagMsg').textContent='Responda se houve desconto ou acréscimo no preço.';return}
    if(its0.some(x=>!(x.pu>0))){$('aPagMsg').textContent='Tem produto sem preço. Digite o preço por unidade dele.';return}
    if(!(valor>0)){$('aPagMsg').textContent='Informe o valor da venda.';return}
    if(!pagF){$('aPagMsg').textContent='Escolha como o cliente pagou.';return}
    if(comPrazo(pagF)&&!(pagVenc&&difDias(dataReg,pagVenc)>=0)){$('aPagMsg').textContent='Escolha a data em que ele vai pagar.';return}
    if(!nfR){$('aPagMsg').textContent='Responda se esse cliente emite nota fiscal.';return}
  }
  if(!passado()&&isHojeSel()&&r!=='pulou'){
    if(!dia.inicio&&watchId==null)autoInicio(c);
    else if(watchId==null&&dia.ultPonto&&hasLoc(c)){dia.semGps=true;addEstim(estimaTrecho(dia.ultPonto,c),'Até '+c.nome)}
    if(hasLoc(c))dia.ultPonto={lat:c.lat,lng:c.lng};lastReg=Date.now();
  }
  const pg=r==='venda'&&pagF?{f:pagF,...(comPrazo(pagF)?{pz:difDias(dataReg,pagVenc)}:{})}:{};
  const its=r==='venda'?Object.entries(carrinho).filter(([,x])=>x.q>0).map(([id,x])=>{const pr=produtos.find(p=>p.id===id)||{};return{p:id,n:pr.nome||'',q:x.q,pu:x.pu,...(x.pt&&Math.abs(x.pt-x.pu)>0.004?{pt:x.pt}:{})}}):[];
  if(its.length)pg.it=its;
  const dif=r==='venda'?Math.round(difCarr()*100)/100:0;if(dif)pg.aj=dif;
  const obsU=$('aObs').value.trim(),obsT=[obsU,dif<0?'Desconto de '+brl(-dif)+' sobre a tabela':dif>0?'Acréscimo de '+brl(dif)+' sobre a tabela':''].filter(Boolean).join(' · ');
  dia.res[c.id]={r,h:hora(),...(passado()?{pd:hoje()}:{}),...(valor?{v:valor}:{}),...pg,...(obsT?{obs:obsT}:{})};
  if(r==='venda'){if(!c.ultVenda||dataReg>=c.ultVenda)c.ultVenda=dataReg;if(valor)c.ultValor=valor}
  let mudouCli=r==='venda';
  if(r==='venda'){c.semNota=nfR==='0';c.nfOk=true}
  if($('aSave').checked&&pos){c.lat=+pos.lat.toFixed(6);c.lng=+pos.lng.toFixed(6);c.aprox=false;mudouCli=true}
  $('dArr').close();render();
  const resumo=r==='venda'?'Venda de <b>'+brl(valor)+'</b>'+(its.length?' · '+its.map(i=>i.q+'× '+esc(i.n)).join(', '):'')+' · '+(nfR==='1'?'foi para Notas':'sem nota')+'. ':'';
  let foi=true;
  try{if(r==='venda'&&comBanco){nfFila[dataReg+':'+c.id]=nfR==='1'?'pendente':'dispensada';poeNf()}
    if(mudouCli)store.saveCliente(c);foi=await store.saveDia();
    if(r==='venda'){setTimeout(carregarNotas,800);if(pg.it)setTimeout(()=>atualizaProdutos().then(()=>avisaEstoque(pg.it.map(i=>i.p))),800)}}catch(e){falha(e)}
  if(r==='venda')abrirImp(c.id);
  const nx=proxima();
  const reg=foi?'Registrado.':'<b>Sem sinal: ficou guardado no celular</b> e vai sozinho quando a internet voltar.';
  toast(resumo+(nx?`${reg} Próxima parada: <b>${esc(nx.nome)}</b> <a class="btn pri" style="margin-left:8px" href="${wazeUrl(nx)}" target="_blank" rel="noopener">Ir</a>`:reg+' Todas as paradas '+(passado()?'desse dia':'de hoje')+' foram visitadas.'),9000);
}
document.querySelector('#dArr .res').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(!b)return;if(b.dataset.r==='venda'){$('aVenda').hidden=false;$('aValor').focus();return}registrar(b.dataset.r)});
$('aOk').onclick=()=>registrar('venda',+$('aValor').value||0);

// ---------- produtos na venda
async function atualizaProdutos(){if(!sb)return;try{const pr=await sb.from('crm_produtos').select('id,nome,unidade,preco,custo,ncm,estoque,distribuidor_id').eq('ativo',true).order('nome');if(!pr.error){produtos=pr.data||[];cacheSave()}}catch(e){}}
async function carregarFreq(cid){
  if(!sb)return;
  try{const{data}=await sb.from('crm_pedidos').select('crm_pedido_itens(produto_id,qtd)').eq('cliente_id',cid).order('data',{ascending:false}).limit(15);
    const f={};(data||[]).forEach(p=>(p.crm_pedido_itens||[]).forEach(i=>{if(i.produto_id)f[i.produto_id]=(f[i.produto_id]||0)+1}));freqCli=f;renderProds()}catch(e){}
}
// Só varejo desde 25/12/2026: o mesmo preço em qualquer quantidade
const precoPara=(p,pm)=>+p.preco||pm||0;
const resumoCarr=()=>{const n=Object.values(carrinho).filter(x=>x.q>0).length;return n?`${n} produto(s) · total ${brl(totCarr())}`:''};
const totCarr=()=>Object.values(carrinho).reduce((s,x)=>s+x.q*x.pu,0);
const difCarr=()=>Object.values(carrinho).filter(x=>x.q>0&&x.pt>0).reduce((s,x)=>s+x.q*(x.pu-x.pt),0);
function recalcIt(id){const it=carrinho[id],p=produtos.find(x=>x.id===id);if(!it||!p)return;it.pt=precoPara(p,it.pm);it.pu=ajR==='1'&&it.pc>0?it.pc:it.pt}
function recalcCarr(){Object.keys(carrinho).forEach(recalcIt);syncValor()}
function renderProds(){
  if(!produtos.length){$('aProds').innerHTML='<div class="empty" style="padding:14px">Nenhum produto no catálogo ainda. Cadastre os produtos no CRM. Por enquanto, digite só o valor da venda.</div>';$('aBusca').hidden=true;$('aProdTot').textContent='';return}
  $('aBusca').hidden=false;
  const q=$('aBusca').value.toLowerCase().trim();
  const l=produtos.filter(p=>!q||p.nome.toLowerCase().includes(q)).sort((a,b)=>((carrinho[b.id]?.q>0)-(carrinho[a.id]?.q>0))||((freqCli[b.id]||0)-(freqCli[a.id]||0))||a.nome.localeCompare(b.nome));
  $('aProds').innerHTML=l.map(p=>{const it=carrinho[p.id]||{q:0,pu:+p.preco||0};const est=p.estoque==null?null:+p.estoque;
    return`<div class="pr${it.q>0?' on':''}"><div><div class="nm" style="font-size:15px">${esc(p.nome)}${freqCli[p.id]?' <span class="tag g">costuma levar</span>':''}</div>${!(+p.preco>0)&&it.q>0?`<small>Sem preço no cadastro. Preço por unidade:</small><input class="pu" type="number" step="0.01" inputmode="decimal" placeholder="R$" value="${it.pm||''}" data-pu="${esc(p.id)}" aria-label="Preço por unidade de ${esc(p.nome)}">`:''}${ajR==='1'&&it.q>0&&it.pt>0?`<div class="pc"><small>Preço cobrado:</small><input type="number" step="0.01" inputmode="decimal" value="${(it.pc>0?it.pc:it.pt).toFixed(2)}" data-pc="${esc(p.id)}" aria-label="Preço cobrado por unidade de ${esc(p.nome)}"><small data-pcd="${esc(p.id)}">${pcTxt(it)}</small></div>`:''}<small>${+p.preco>0||it.pu>0?brl(it.pu):'sem preço'}${p.unidade?' / '+esc(p.unidade):''}${it.q>0&&it.pu>0?' · '+brl(it.q*it.pu):''}</small>${est==null?'':`<small style="color:${est-it.q<0?'var(--bad)':est-it.q<=3?'var(--gold)':'var(--mute)'}">Estoque: ${est}${it.q?' → fica '+(est-it.q):''}${est-it.q<0?' (não tem tudo isso)':''}</small>`}</div><div class="qt"><button type="button" data-m="${esc(p.id)}" aria-label="Menos ${esc(p.nome)}">–</button><input type="number" inputmode="numeric" min="0" value="${it.q||''}" placeholder="0" data-q="${esc(p.id)}" aria-label="Quantidade de ${esc(p.nome)}"><button type="button" data-p="${esc(p.id)}" aria-label="Mais ${esc(p.nome)}">+</button></div></div>`}).join('')||'<div class="empty" style="padding:14px">Nenhum produto com esse nome.</div>';
  $('aProdTot').textContent=resumoCarr();
}
function setQ(id,q){const p=produtos.find(x=>x.id===id);if(!p)return;const it=carrinho[id]||{q:0,pu:+p.preco||0};it.q=Math.max(0,Math.round(q||0));carrinho[id]=it;recalcIt(id);syncValor();marcaAj();renderProds()}
function syncValor(){const t=totCarr(),n=Object.values(carrinho).some(x=>x.q>0);if(n){$('aValor').value=t>0?t.toFixed(2):'';$('aValor').readOnly=true;$('aValNote').textContent='O valor é a soma dos produtos marcados.'}else{$('aValor').readOnly=false;$('aValNote').textContent=''}}
function setPu(id,v){const it=carrinho[id];if(!it)return;it.pm=Math.max(0,+String(v).replace(',','.')||0);recalcIt(id);syncValor();marcaAj();$('aProdTot').textContent=resumoCarr()}
function setPc(id,v){const it=carrinho[id];if(!it)return;const n=+String(v).replace(',','.');it.pc=n>0?n:undefined;recalcIt(id);syncValor();marcaAj();$('aProdTot').textContent=resumoCarr();const sp=document.querySelector('[data-pcd="'+CSS.escape(id)+'"]');if(sp)sp.innerHTML=pcTxt(it)}
const pcTxt=it=>{const d=it.pc>0&&it.pt>0?it.pc-it.pt:0;return Math.abs(d)<0.005?'tabela '+brl(it.pt||0):(d<0?'<span style="color:var(--ok,#1d6b3a)">desconto '+brl(-d)+'/un</span>':'<span style="color:var(--gold)">acréscimo '+brl(d)+'/un</span>')+' · tabela '+brl(it.pt)};
$('aProds').addEventListener('click',e=>{const m=e.target.closest('[data-m]'),pl=e.target.closest('[data-p]');if(m)setQ(m.dataset.m,(carrinho[m.dataset.m]?.q||0)-1);if(pl)setQ(pl.dataset.p,(carrinho[pl.dataset.p]?.q||0)+1)});
$('aProds').addEventListener('change',e=>{const i=e.target.closest('[data-q]');if(i)setQ(i.dataset.q,+i.value);const u=e.target.closest('[data-pu]');if(u){setPu(u.dataset.pu,u.value);renderProds()}const pc=e.target.closest('[data-pc]');if(pc){setPc(pc.dataset.pc,pc.value);renderProds()}});
$('aProds').addEventListener('input',e=>{const u=e.target.closest('[data-pu]');if(u)setPu(u.dataset.pu,u.value);const c=e.target.closest('[data-pc]');if(c)setPc(c.dataset.pc,c.value)});
$('aBusca').addEventListener('input',renderProds);

// ---------- notas fiscais
// Dados da Aguiar para copiar na nota (config id 'empresa'). O que não foi salvo ainda usa o padrão
const EMPC=[['cnpj','CNPJ'],['ie','Inscrição estadual'],['razao_social','Nome / razão social'],['cep','CEP'],['end','Endereço'],['num','Número'],['bairro','Bairro'],['cidade','Cidade'],['uf','Estado (UF)'],['tel','Telefone'],['email','E-mail'],['nat','Natureza da operação'],['cfop','CFOP']];
const EMPP={end:'Rua Argentina',num:'576',nat:'Venda de mercadoria'};
const EMPDIG=['cnpj','ie','cep','tel'];
const empV=(e,k)=>e[k]??EMPP[k]??'';
const empFalta=e=>[!empV(e,'ie')&&'inscrição estadual',(!e.razao_social||/ [A-Z]\./.test(e.razao_social))&&'nome completo (razão social)',!empV(e,'cep')&&'CEP'].filter(Boolean);
const NFST={pendente:'Pendente',emitida:'Falta enviar',enviada:'Enviada',dispensada:'Sem nota'};
// Abre o portal da Sefaz no Firefox (no Chrome do celular o PDF da nota não baixa)
function linkFirefox(u){const ua=navigator.userAgent||'';
  if(/Android/i.test(ua)&&!/Firefox/i.test(ua))return'intent://'+u.replace(/^https?:\/\//,'')+'#Intent;scheme=https;package=org.mozilla.firefox;S.browser_fallback_url='+encodeURIComponent('https://play.google.com/store/apps/details?id=org.mozilla.firefox')+';end';
  if(/iPhone|iPad|iPod/i.test(ua)&&!/FxiOS/i.test(ua))return'firefox://open-url?url='+encodeURIComponent(u);
  return u}
function nfLink(){const u=cfg.nfUrl||'https://www.sefaz.se.gov.br/SitePages/servico_frame.aspx',fx=linkFirefox(u),a=$('nfPortal');a.href=fx;a.textContent=fx===u?'Abrir a Nota Avulsa da Sefaz':'Abrir a Nota Avulsa no Firefox';$('nfFxNota').hidden=fx===u&&!/Firefox|FxiOS/i.test(navigator.userAgent);$('nfOutro').href=u;$('nfOutro').target='_blank';$('nfOutro').rel='noopener'}
$('nfPortal').addEventListener('click',e=>{const h=$('nfPortal').href;if(/^(intent|firefox):/.test(h)){e.preventDefault();location.href=h}});
async function carregarNotas(){
  if(!sb){$('nfList').innerHTML='<div class="empty">As notas aparecem aqui quando o app está conectado.</div>';return}
  $('nfList').innerHTML='<p class="note">Carregando…</p>';
  try{const{data,error}=await sb.from('crm_pedidos').select('id,numero,data,total,forma_pagamento,nf_status,nf_numero,nf_em,nf_arquivo,nf_enviada_em,cliente_id,crm_pedido_itens(descricao,qtd,preco,produto_id,crm_produtos(ncm,unidade))').in('nf_status',['pendente','emitida','enviada']).gte('data',new Date(Date.now()-400*864e5).toISOString().slice(0,10)).order('data',{ascending:false}).order('numero',{ascending:false});
    if(error)throw error;notas=[...(data||[]),...await notasAntigas()];renderNotas()}catch(e){$('nfList').innerHTML='<div class="empty">Não consegui carregar as notas agora.</div>'}
}
// Notas emitidas antes do sistema (config 'notas_antigas'): só arquivo, não são venda e não entram no faturamento
async function notasAntigas(){try{const{data}=await sb.from('config').select('data').eq('id','notas_antigas').maybeSingle();
  return Object.entries((data&&data.data)||{}).map(([n,a])=>({id:'ant-'+n,antiga:true,nf_status:'enviada',nf_numero:n,nf_em:a.data,data:a.data,total:a.total,cliente_id:a.cliente_id,nf_arquivo:a.arq}))}catch(e){return[]}}
const nfSemPdf=x=>x.nf_status!=='pendente'&&!x.nf_arquivo;
// PDFs já baixados nesta abertura: o compartilhar do celular precisa do arquivo pronto na hora do toque
const nfBlob={};
async function baixaNota(x){const a=x.nf_arquivo;if(nfBlob[a])return nfBlob[a];const{data,error}=await sb.storage.from('notas').download(a);if(error)throw error;
  const ext=(a.split('.').pop()||'pdf').toLowerCase();return nfBlob[a]=new File([data],'nota-fiscal'+(x.nf_numero?'-'+soDig(x.nf_numero):'')+'.'+ext,{type:data.type||(ext==='pdf'?'application/pdf':'image/jpeg')})}
async function verNota(x){const w=window.open('','_blank');
  try{const{data,error}=await sb.storage.from('notas').createSignedUrl(x.nf_arquivo,3600);if(error)throw error;if(w)w.location.href=data.signedUrl;else location.href=data.signedUrl}catch(e){if(w)w.close();falha(e)}}
// Enviadas = arquivo: por mês e dia de emissão, com o mês mais novo aberto e busca por cliente
const NFMES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const nfDia=x=>x.nf_em||(x.nf_enviada_em||'').slice(0,10)||x.data,nfNorm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const nfAb={};
function nfArquivo(l){
  const nm=x=>(clientes.find(k=>k.id===x.cliente_id)||{}).nome||'Cliente',q=nfNorm($('nfBusca').value.trim());
  const v=l.filter(x=>!q||nfNorm(nm(x)+' '+(x.nf_numero||'')).includes(q)).sort((a,b)=>nfDia(b).localeCompare(nfDia(a))||nm(a).localeCompare(nm(b)));
  if(!v.length)return'<div class="empty">Nenhuma nota enviada com esse nome.</div>';
  const ms={};v.forEach(x=>(ms[nfDia(x).slice(0,7)]??=[]).push(x));
  return Object.keys(ms).sort().reverse().map((m,i)=>{const g=ms[m];let d='';
    return`<details class="nfm" data-m="${m}" ${q||(nfAb[m]??i===0)?'open':''}><summary><b>${NFMES[+m.slice(5)-1]} ${m.slice(0,4)}</b><span class="sub">${g.length} nota${g.length>1?'s':''} · ${brl(g.reduce((t,x)=>t+(+x.total||0),0))}</span></summary>${g.map(x=>{const k=nfDia(x),h=k!==d?`<div class="nfd">${fmtData(k)}</div>`:'';d=k;
      return h+`<div class="nfl"><button type="button" class="nfn" data-nfa="${esc(x.id)}"><b>${esc(nm(x))}</b><span class="sub">${brl(x.total)}${x.nf_numero?' · nota nº '+esc(x.nf_numero):''}${x.antiga?' · nota antiga':''}</span></button>${x.nf_arquivo?`<button class="btn" data-nfv="${esc(x.id)}" aria-label="Ver a nota de ${esc(nm(x))}">Ver</button>`:`<button class="btn" data-nfa="${esc(x.id)}">Falta o PDF</button>`}</div>`}).join('')}</details>`}).join('');
}
$('nfBusca').oninput=()=>renderNotas();
// guarda quais meses a pessoa abriu ou fechou (na busca todos ficam abertos)
$('nfList').addEventListener('click',e=>{const s=e.target.closest('.nfm>summary');if(s&&!$('nfBusca').value.trim())nfAb[s.parentNode.dataset.m]=!s.parentNode.open});
function renderNotas(){
  renderEmp();
  const n={pendente:0,emitida:0,enviada:0};notas.forEach(x=>n[x.nf_status]++);
  const pend=n.pendente+n.emitida;$('nfCount').hidden=!pend;$('nfCount').textContent=pend;
  $('nfFil').innerHTML=[['pendente','Para emitir'],['emitida','Falta enviar'],['enviada','Enviadas']].map(([k,l])=>`<button class="chip" data-nf="${k}" aria-pressed="${nfFiltro===k}">${l}<small>${n[k]}</small></button>`).join('');
  const l=notas.filter(x=>x.nf_status===nfFiltro);$('nfBuscaW').hidden=nfFiltro!=='enviada'||!l.length;
  if(nfFiltro==='enviada'&&l.length)$('nfList').innerHTML=nfArquivo(l);
  else $('nfList').innerHTML=l.length?l.map(x=>{const c=clientes.find(k=>k.id===x.cliente_id)||{};const it=x.crm_pedido_itens||[];
    return`<div class="nfc"><div class="row sp"><div><div class="nm">${esc(c.nome||'Cliente')}</div><div class="sub">${fmtData(x.data)} · ${brl(x.total)}${x.forma_pagamento?' · '+esc(x.forma_pagamento):''}${x.nf_numero?' · nota nº '+esc(x.nf_numero):''}</div></div>${nfSemPdf(x)?'<span class="tag no">falta guardar o PDF</span>':`<span class="tag ${x.nf_status==='enviada'?'ok':'g'}">${NFST[x.nf_status]}${x.nf_status==='enviada'&&x.nf_enviada_em?' em '+fmtData(x.nf_enviada_em.slice(0,10)):''}</span>`}</div>
    <div class="sub" style="margin-top:4px">${it.length?esc(it.map(i=>(+i.qtd)+'× '+i.descricao).join(', ')):'<span class="tag no">sem produtos: complete antes de emitir</span>'}${c.cnpj?'':' <span class="tag no">cliente sem CNPJ</span>'}</div>
    <div class="acts">${x.nf_status==='pendente'?`<button class="btn pri" data-nfa="${esc(x.id)}">Dados para a nota</button>`:nfSemPdf(x)?`<button class="btn pri" data-nfa="${esc(x.id)}">Guardar o PDF da nota</button>`:`<button class="btn" data-nfv="${esc(x.id)}">Ver a nota</button><button class="btn ${x.nf_status==='emitida'?'pri':''}" data-nfe="${esc(x.id)}">${x.nf_status==='emitida'?'Enviar ao cliente':'Enviar de novo'}</button><button class="btn" data-nfa="${esc(x.id)}">Detalhes</button>`}</div></div>`}).join(''):`<div class="empty">${nfFiltro==='pendente'?'Nenhuma nota para emitir. Tudo em dia.':'Nada por aqui.'}</div>`;
  notas.filter(x=>x.nf_status==='emitida'&&x.nf_arquivo).slice(0,6).forEach(x=>baixaNota(x).catch(()=>{}));
}
$('nfFil').addEventListener('click',e=>{const b=e.target.closest('[data-nf]');if(!b)return;nfFiltro=b.dataset.nf;renderNotas()});
$('nfAtual').onclick=carregarNotas;
const soDig=v=>String(v||'').replace(/\D/g,'');
const fmtNum=v=>(+v||0).toFixed(2).replace('.',',');
// A palavra "Copiar" vem do CSS (.cpb): não existe como texto, então nunca vai junto quando a pessoa seleciona com o dedo
function campo(rot,val){return val?`<div class="cp" data-cp="${esc(val)}"><div><b>${esc(rot)}</b><span class="cpv">${esc(val)}</span></div><button class="btn cpb" type="button" aria-label="Copiar ${esc(rot)}"></button></div>`:''}
const empCampos=()=>EMPC.map(([k,l])=>campo(l,EMPDIG.includes(k)?soDig(empV(empresa,k)):empV(empresa,k))).join('');
function empAviso(){const f=empFalta(empresa);return f.length?`<p class="warn">Falta preencher: ${f.join(', ')}. Está no certificado do MEI (CCMEI) ou no cadastro da Sefaz.</p>`:empresa.conferido?'':'<p class="warn">Confira estes dados uma vez com o certificado do MEI e toque em Salvar.</p>'}
function renderEmp(){$('nfEmpC').innerHTML=empCampos()+empAviso();$('nfEmpC2').innerHTML=empCampos()+empAviso()}
$('nfEmpEd').onclick=()=>{$('empCampos').innerHTML=EMPC.map(([k,l])=>`<label for="emp_${k}">${l}</label><input id="emp_${k}" value="${esc(empV(empresa,k))}"${k==='cfop'?' placeholder="Confirme com o contador ou a Sefaz"':''}${EMPDIG.includes(k)?' inputmode="numeric"':''}>`).join('');$('dEmp').showModal()};
$('empFech').onclick=()=>$('dEmp').close();
$('fEmp').onsubmit=async e=>{e.preventDefault();const o={conferido:hoje()};EMPC.forEach(([k])=>o[k]=$('emp_'+k).value.trim());
  try{if(!sb)throw new Error('Sem conexão');const{data,error:e1}=await sb.from('config').select('data').eq('id','empresa').maybeSingle();if(e1)throw e1;
    const novo={...((data&&data.data)||{}),...o};const{error}=await sb.from('config').upsert({id:'empresa',data:novo});if(error)throw error;
    empresa=novo;$('dEmp').close();renderEmp();toast('Dados da Aguiar salvos.')}catch(err){falha(err)}};
$('nfList').addEventListener('click',e=>{const b=e.target.closest('[data-nfa]');if(!b)return;const x=notas.find(n=>n.id===b.dataset.nfa);if(x)x.antiga?verNota(x):abrirNota(x)});
$('nfList').addEventListener('click',e=>{const v=e.target.closest('[data-nfv]'),m=e.target.closest('[data-nfe]');if(v)verNota(notas.find(n=>n.id===v.dataset.nfv));if(m)enviarNota(notas.find(n=>n.id===m.dataset.nfe),m)});
function abrirNota(x){
  nfAberta=x;const c=clientes.find(k=>k.id===x.cliente_id)||{};
  $('nfNome').textContent=c.nome||'Cliente';$('nfSub').textContent='Venda de '+fmtData(x.data)+' · '+brl(x.total);
  $('nfCampos').innerHTML=campo('CNPJ / CPF',soDig(c.cnpj))+campo('Inscrição estadual',soDig(c.ie))+campo('Nome',c.nome)+campo('CEP',soDig(c.cep))+campo('Endereço',c.end)+campo('Bairro',c.bairro)+campo('Cidade',c.cidade||'Aracaju')+campo('Telefone',soDig(c.tel))+campo('E-mail',c.email)+(c.cnpj?'':'<p class="warn">Este cliente está sem CNPJ. Cadastre na ficha dele (aba Clientes, Editar).</p>');
  const it=x.crm_pedido_itens||[];
  $('nfItens').innerHTML=it.length?it.map(i=>`<div class="nfc" style="padding:8px 10px">${campo('Produto',i.descricao)}${campo('NCM',i.crm_produtos?.ncm||'')}${campo('Quantidade',String(+i.qtd))}${campo('Unidade',i.crm_produtos?.unidade||'')}${campo('Valor unitário',fmtNum(i.preco))}${campo('Valor total',fmtNum(i.qtd*i.preco))}</div>`).join('')+campo('Total da nota',fmtNum(x.total)):'<p class="warn">Esta venda foi registrada só com o valor ('+brl(x.total)+'). Informe os produtos no portal.</p>'+campo('Total',fmtNum(x.total));
  $('nfNum').value=x.nf_numero||'';$('nfPdf').value='';nfQuadro(x);
  renderEmp();$('nfEmp2').open=false;if(!$('dNf').open)$('dNf').showModal();$('dNf').scrollTop=0;
}
// Copia de verdade ou avisa: tenta o jeito novo e, se o navegador recusar, o antigo (o campo escondido fica dentro da janela aberta)
async function copiaTexto(t,perto){try{await navigator.clipboard.writeText(t);return true}catch(e){}
  const x=document.createElement('textarea');x.value=t;x.readOnly=true;x.style.cssText='position:fixed;top:0;left:0;opacity:0;font-size:16px';((perto&&perto.closest('dialog'))||document.body).appendChild(x);
  let ok=false;try{x.focus({preventScroll:true});x.select();x.setSelectionRange(0,t.length);ok=document.execCommand('copy')}catch(e){}x.remove();return ok}
const copiaCampo=async e=>{const b=e.target.closest('[data-cp]');if(!b)return;if(await copiaTexto(b.dataset.cp,b)){b.classList.add('ok');toast('Copiado: <b>'+esc(b.dataset.cp)+'</b>',2500)}else toast('Não consegui copiar. Segure o dedo no texto para copiar.')};
$('dNf').addEventListener('click',copiaCampo);$('nfEmpC').addEventListener('click',copiaCampo);
$('nfFech').onclick=()=>$('dNf').close();
// Quadro do PDF: depois de emitida, vem primeiro; antes, fica no fim, depois dos dados
function nfQuadro(x){
  const pend=x.nf_status==='pendente',tem=!!x.nf_arquivo,q=$('nfBox');
  if(pend)$('nfDados').after(q);else $('nfDados').before(q);
  $('nfDados').open=pend;
  $('nfArq').innerHTML=tem?`<b>✓ Nota guardada na plataforma</b><br>Venda em ${fmtData(x.data)}${x.nf_em?' · emitida em '+fmtData(x.nf_em):''}${x.nf_enviada_em&&x.nf_status==='enviada'?' · enviada em '+fmtData(x.nf_enviada_em.slice(0,10)):x.nf_status==='emitida'?' · falta enviar ao cliente':''}`:pend?'<b>Já emitiu na Sefaz?</b><br>Escolha o PDF que você baixou. Ele fica guardado aqui e a venda passa para "Falta enviar".':'<b>Falta o PDF desta nota</b><br>Ela foi marcada como emitida, mas o arquivo não foi guardado. Escolha o PDF para guardar.';
  $('nfEm').value=x.nf_em||hoje();$('nfEm').max=hoje();$('nfTem').hidden=!tem;$('nfEnv').textContent=x.nf_status==='enviada'?'Enviar de novo':'Enviar ao cliente';
  $('nfEsc').textContent=tem?'Trocar o PDF':'Escolher o PDF da nota';$('nfEsc').className='btn'+(tem?'':' pri');
  $('nfJa').hidden=!(tem&&x.nf_status==='emitida');$('nfVolta').hidden=x.nf_status!=='emitida';
  $('nfDisp').hidden=!pend;$('nfNunca').hidden=!pend;
  if(tem)baixaNota(x).catch(()=>{});
}
$('nfEsc').onclick=()=>$('nfPdf').click();
// Escolheu o arquivo: guarda na hora, sem depender de outro botão
$('nfPdf').onchange=async()=>{const x=nfAberta,f=$('nfPdf').files[0],b=$('nfEsc');if(!x||!f)return;
  const ext=(f.name.split('.').pop()||'').toLowerCase(),pdf=f.type==='application/pdf'||ext==='pdf';
  if(!f.size||!(pdf||/^image\//.test(f.type))){toast('Esse arquivo não é um PDF nem uma foto. Escolha o PDF da nota.',5000);$('nfPdf').value='';return}
  b.disabled=true;b.textContent='Guardando…';
  try{const nome=x.id+'/nota-'+Date.now()+'.'+(pdf?'pdf':ext||'jpg');
    const{error}=await sb.storage.from('notas').upload(nome,f,{contentType:pdf?'application/pdf':f.type});if(error)throw error;
    await atualizaNota(x,{nf_arquivo:nome,nf_numero:$('nfNum').value.trim()||null,nf_em:$('nfEm').value||hoje(),...(x.nf_status==='pendente'?{nf_status:'emitida'}:{})});
    nfFiltro=x.nf_status;renderNotas();toast('Nota guardada.')}
  catch(e){toast('A nota NÃO foi guardada. Confira a internet e escolha o arquivo de novo.',7000)}
  finally{b.disabled=false;$('nfPdf').value='';if(nfAberta===x){nfQuadro(x);if(x.nf_arquivo)$('dNf').scrollTop=0}}};
$('nfNum').onchange=async()=>{const x=nfAberta;if(!x)return;try{await atualizaNota(x,{nf_numero:$('nfNum').value.trim()||null});renderNotas()}catch(e){falha(e)}};
$('nfEm').onchange=async()=>{const x=nfAberta,v=$('nfEm').value;if(!x||x.nf_status==='pendente')return;if(!v||v>hoje()){toast('Confira a data de emissão: ela não pode ficar vazia nem no futuro.');$('nfEm').value=x.nf_em||hoje();return}try{await atualizaNota(x,{nf_em:v});nfQuadro(x);renderNotas();toast('Data de emissão salva.')}catch(e){falha(e)}};
$('nfVer').onclick=()=>nfAberta&&verNota(nfAberta);
$('nfJa').onclick=async()=>{const x=nfAberta;if(!x)return;try{await atualizaNota(x,{nf_status:'enviada',nf_enviada_em:new Date().toISOString()});$('dNf').close();renderNotas();toast('Marcada como enviada.')}catch(e){falha(e)}};
$('nfVolta').onclick=async()=>{const x=nfAberta;if(!x||!confirm('Voltar esta venda para "Para emitir"? O PDF sai desta venda.'))return;try{await atualizaNota(x,{nf_status:'pendente',nf_arquivo:null,nf_numero:null,nf_em:null});$('dNf').close();renderNotas();toast('Voltou para "Para emitir".')}catch(e){falha(e)}};
async function atualizaNota(x,campos){const{error}=await sb.from('crm_pedidos').update(campos).eq('id',x.id);if(error)throw error;Object.assign(x,campos)}
$('nfNunca').onclick=async()=>{const x=nfAberta;if(!x)return;const c=clientes.find(k=>k.id===x.cliente_id);
  try{if(c)await store.saveCliente({...c,semNota:true});const pend=notas.filter(n=>n.cliente_id===x.cliente_id&&n.nf_status==='pendente');for(const n of pend)await atualizaNota(n,{nf_status:'dispensada'});notas=notas.filter(n=>!pend.includes(n));$('dNf').close();renderNotas();toast((c?esc(c.nome):'Cliente')+' marcado como cliente que não emite nota. As próximas vendas dele já entram como "Sem nota".',6000)}catch(e){falha(e)}};
$('nfDisp').onclick=async()=>{const x=nfAberta;if(!x)return;try{await atualizaNota(x,{nf_status:'dispensada'});notas=notas.filter(n=>n!==x);$('dNf').close();renderNotas();toast('Venda marcada como sem nota.')}catch(e){falha(e)}};
// A nota sai pelo WhatsApp da Aguiar: o Atendimento abre a conversa com o PDF pronto para conferir e enviar, e lá mesmo a venda vira "Enviada"
function enviarNota(x){if(!x||!x.nf_arquivo)return;const c=clientes.find(k=>k.id===x.cliente_id)||{};
  if(!telZap(c.tel)){toast('Este cliente está sem telefone no cadastro. Coloque o WhatsApp dele em Clientes, Editar.',6000);return}
  abreZap(c.tel,c.nome,{nota:1,p:x.id,m:'aguiar_nota_fiscal',v:[c.nome,'@pedido']});nfFora=true}
let nfFora=false;document.addEventListener('visibilitychange',()=>{if(!document.hidden&&nfFora){nfFora=false;if($('dNf').open)$('dNf').close();carregarNotas()}});
$('nfEnv').onclick=()=>enviarNota(nfAberta);
$('aCan').onclick=()=>$('dArr').close();

// ---------- clientes
function filtrados(){
  const q=$('busca').value.toLowerCase().trim();
  return clientes.filter(c=>{
    if(filtro==='ativos'&&!ativo(c))return false;if(filtro==='inativos'&&ativo(c))return false;
    if(filtro==='semlocal'&&!(c.aprox||!hasLoc(c)))return false;if(filtro==='semdia'&&(regiaoDe(c)||(c.dias||[]).length))return false;
    return !q||(c.nome+' '+(c.bairro||'')+' '+(c.cidade||'')+' '+(c.cod||'')+' '+(c.end||'')).toLowerCase().includes(q)}).sort((a,b)=>String(a.nome).localeCompare(b.nome));
}
function renderLista(){
  const n={ativos:clientes.filter(ativo).length,inativos:clientes.filter(c=>!ativo(c)).length,semlocal:clientes.filter(c=>c.aprox||!hasLoc(c)).length,semdia:clientes.filter(c=>ativo(c)&&!regiaoDe(c)&&!(c.dias||[]).length).length,todos:clientes.length};
  const lb={ativos:'Ativos',inativos:'Inativos',semlocal:'Sem local exato',semdia:'Sem região',todos:'Todos'};
  $('filtros').innerHTML=Object.keys(lb).map(k=>`<button class="chip" data-f="${k}" aria-pressed="${filtro===k}">${lb[k]}<small>${n[k]}</small></button>`).join('');
  const l=filtrados();
  $('lista').innerHTML=l.length?l.slice(0,400).map(c=>{const dsc=diasDesde(c.ultVenda);return `<div class="cl"><div><div class="nm">${esc(c.nome)}</div><div class="sub">${c.cod?'Cód. '+esc(c.cod)+' · ':''}${esc([c.end,c.bairro,c.cidade].filter(Boolean).join(' · '))}</div><div>${regiaoDe(c)?`<span class="tag">${rotRegiao(regiaoDe(c),c)} · ${esc(regiaoDe(c).nome)}</span>`:(c.dias||[]).map(d=>`<span class="tag">${DN[d]}</span>`).join('')}${ativo(c)?'':'<span class="tag no">inativo</span>'}${dsc!=null?`<span class="tag ${dsc>=60?'g':''}">última compra há ${dsc} dias</span>`:''}${marcado(c.id)>hoje()?`<span class="tag g">marcado para ${esc(diaCurto(marcado(c.id)))}</span>`:''}${c.aprox?'<span class="tag">local aproximado</span>':''}${!hasLoc(c)?'<span class="tag no">sem localização</span>':''}${regiaoDe(c)||(c.dias||[]).length?'':'<span class="tag no">sem região</span>'}</div></div><div class="row" style="gap:6px;justify-content:flex-end">${ativo(c)?(naRotaHoje(c.id)?'<span class="tag ok">na rota de hoje</span>':`<button class="btn dark" data-inc-cli="${esc(c.id)}">Incluir hoje</button>`)+`<button class="btn" data-passa-cli="${esc(c.id)}">Outro dia</button>`:''}<button class="btn" data-ed="${esc(c.id)}">Editar</button></div></div>`}).join(''):`<div class="empty" style="margin-top:12px">${clientes.length?'Nenhum cliente neste filtro.':'Nenhum cliente cadastrado ainda.'}</div>`;
}
$('fDias').innerHTML=[1,2,3,4,5,6].map(d=>`<label><input type="checkbox" value="${d}">${DN[d]}</label>`).join('');
function mostraReg(){const r=regiaoDe({bairro:$('fBairro').value,cidade:$('fCid').value});$('fReg').innerHTML=r?`Região: <b>${esc(r.nome)}</b> (${rotRegiao(r)}). O dia de visita vem da região.`:'Bairro fora das regiões cadastradas: marque os dias de visita abaixo.'}
$('fBairro').addEventListener('input',mostraReg);$('fCid').addEventListener('input',mostraReg);
function abrir(c){
  editId=c?c.id:null;$('dTit').textContent=c?'Editar cliente':'Novo cliente';
  $('fCnpj').value=c?.cnpj||'';$('fIe').value=c?.ie||'';$('fEmail').value=c?.email||'';$('fNome').value=c?.nome||'';$('fEnd').value=c?.end||'';$('fBairro').value=c?.bairro||'';$('fCid').value=c?.cidade||'';$('fTel').value=c?.tel||'';
  mostraReg();$('fLoc').value=hasLoc(c)&&!c.aprox?c.lat+', '+c.lng:'';$('fObs').value=c?.obs||'';$('fStatus').value=c?.status||'ativo';$('fSemNota').checked=!!c?.semNota;$('fNoite').checked=!!c?.noite;
  $('fLocNote').textContent=c&&c.aprox?'Hoje este cliente está no centro do bairro. Salve o local exato quando estiver lá, ou cole as coordenadas do Google Maps.':'';
  $('fUlt').textContent=c&&c.ultVenda?fmtData(c.ultVenda)+(c.ultValor?' · '+brl(c.ultValor):'')+' ('+diasDesde(c.ultVenda)+' dias)':'Sem registro';
  $('fVer').href='https://www.google.com/maps/search/?api=1&query='+(c?dest(c):'Aracaju');
  document.querySelectorAll('#fDias input').forEach(i=>i.checked=(c?.dias||[]).includes(+i.value));
  $('fDel').hidden=!c;$('fDel').dataset.c='';$('fDel').textContent='Excluir';$('dlg').showModal();
}
$('fAqui').onclick=()=>{if(!('geolocation' in navigator)){toast('GPS indisponível neste aparelho.');return}$('fAqui').textContent='Pegando localização…';navigator.geolocation.getCurrentPosition(p=>{$('fLoc').value=p.coords.latitude.toFixed(6)+', '+p.coords.longitude.toFixed(6);$('fAqui').textContent='Localização capturada ('+Math.round(p.coords.accuracy)+' m de precisão)'},()=>{$('fAqui').textContent='Estou no cliente: usar minha localização';toast('Não consegui pegar o GPS. Libere a localização para este app.')},{enableHighAccuracy:true,timeout:20000})};
$('fCan').onclick=()=>$('dlg').close();
$('fDel').onclick=()=>{if($('fDel').dataset.c!=='1'){$('fDel').dataset.c='1';$('fDel').textContent='Confirmar exclusão';return}store.delCliente(editId).then(render).catch(falha);$('dlg').close()};
$('fCli').addEventListener('submit',e=>{e.preventDefault();
  const old=clientes.find(x=>x.id===editId)||{},loc=parseLoc($('fLoc').value);
  const c={...old,id:editId||'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),nome:$('fNome').value.trim(),end:$('fEnd').value.trim(),bairro:$('fBairro').value.trim(),cidade:$('fCid').value.trim(),tel:$('fTel').value.trim(),cnpj:$('fCnpj').value.trim(),ie:$('fIe').value.trim(),email:$('fEmail').value.trim(),obs:$('fObs').value.trim(),status:$('fStatus').value,semNota:$('fSemNota').checked,noite:$('fNoite').checked,dias:[...document.querySelectorAll('#fDias input:checked')].map(i=>+i.value)};
  if(loc){c.lat=loc.lat;c.lng=loc.lng;c.aprox=false}else if(!hasLoc(old)||old.aprox){const ap=window.AGUIAR_APROX?window.AGUIAR_APROX({nome:c.nome,bairro:c.bairro,cidade:c.cidade||'Aracaju'}):null;if(ap&&ap.lat!=null){c.lat=ap.lat;c.lng=ap.lng;c.aprox=true;if(!c.dias.length&&ap.dia)c.dias=[ap.dia]}else if(!old.id){c.lat=null;c.lng=null;c.aprox=false}}
  {const r=regiaoDe({...c,regiao:null});if(r){c.regiao=r.id;c.dias=r.tipo==='semana'?[+r.dia]:[]}else delete c.regiao}
  if(c.noite)c.dias=[];else delete c.noite;
  if(!c.nome)return;$('dlg').close();store.saveCliente(c).then(ok=>{toast(ok?'Cliente salvo.':'Sem sinal: o cliente ficou guardado no celular e vai sozinho quando a internet voltar.');render()}).catch(falha)});
$('bNovo').onclick=()=>abrir(null);
$('busca').addEventListener('input',renderLista);
$('filtros').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){filtro=b.dataset.f;renderLista()}});
$('bImp').onclick=()=>{$('impCliMsg').textContent='';$('impPrev').innerHTML='';$('impOk').hidden=true;$('fArq').value='';$('dImpCli').showModal()};
$('iCan').onclick=()=>$('dImpCli').close();
$('fImp').addEventListener('submit',async e=>{e.preventDefault();const ls=$('tImp').value.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);const novos=[];
  for(const l of ls){const f=l.split(/\t|;/).map(x=>x.trim());if(!f[0]||/^nome$/i.test(f[0]))continue;const loc=parseLoc(f[4]||'');novos.push({id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),nome:f[0],end:f[1]||'',bairro:f[2]||'',tel:f[3]||'',obs:'',status:'ativo',dias:parseDias(f[5]||''),lat:loc?loc.lat:null,lng:loc?loc.lng:null,aprox:false})}
  try{await store.saveMany(novos);$('impCliMsg').textContent=novos.length+' cliente(s) importado(s).';$('tImp').value='';render();setTimeout(()=>$('dImpCli').close(),900)}catch(err){falha(err)}});

// ---------- resumo do dia
function kmReal(){const a=+dia.kmIni,b=+dia.kmFim;if(a&&b&&b>a)return{km:b-a,fonte:'painel do carro'};if(dia.gpsKm>0.1)return{km:dia.gpsKm,fonte:'GPS'};return null}
const totDia=d=>{const cs=Object.entries(d.res||{}).filter(([id,x])=>x.r!=='nao_vis'&&clientes.some(c=>c.id===id));const v=cs.filter(([,x])=>x.r==='venda');return{n:cs.length,nv:v.length,tot:v.reduce((s,[,x])=>s+(+x.v||0),0)}};
const rotDia=iso=>'rota de '+DNL[dowISO(iso)]+', '+fmtData(iso);
function lancadosHoje(){return Object.keys(recentes).sort().map(iso=>{const its=Object.entries(recentes[iso].res||{}).filter(([id,x])=>x.pd===hoje()&&clientes.some(c=>c.id===id));return{iso,its}}).filter(x=>x.its.length)}
function textoLancados(){const l=lancadosHoje();if(!l.length)return'';return'\n\n*Lançado hoje de dias anteriores*\n'+l.map(({iso,its})=>{const v=its.filter(([,x])=>x.r==='venda');return`_${rotDia(iso).replace(/^r/,'R')}_ · ${its.length} visita(s), ${v.length} venda(s) (${brl(v.reduce((s,[,x])=>s+(+x.v||0),0))})\n`+its.map(([id,x])=>`${clientes.find(c=>c.id===id).nome}: ${RES[x.r]}${x.v?' '+brl(x.v):''}`).join('\n')}).join('\n\n')}
// Metas (versão 44): config.metas = {padrao, meses, semana, dia, inicio}. Conta os pedidos confirmados e entregues do mesmo banco do CRM.
let metas=null,mvPed=[],metaEm=0,dezDias=null,dezAberto=false;
const corteR=()=>{const i=metas&&metas.inicio;return i&&hoje()>=i?i:''};
async function carregarMetas(ja){
  if(!sb||(!ja&&Date.now()-metaEm<60000))return;metaEm=Date.now();
  try{const h=hoje(),seg=isoAdd(h,-((dowISO(h)+6)%7)),mes=h.slice(0,8)+'01',ini=seg<mes?seg:mes;
    const[a,b]=await Promise.all([sb.from('config').select('data').eq('id','metas').maybeSingle(),sb.from('crm_pedidos').select('data,total,status').gte('data',ini).in('status',['confirmado','entregue'])]);
    if(a.error||b.error)throw a.error||b.error;metas=(a.data&&a.data.data)||{};mvPed=b.data||[];renderMetas();renderDiasResumo()}catch(e){console.warn('metas',e)}
}
function renderMetas(){
  const h=hoje(),o=metas;if(!o){return}
  const c=corteR(),mx=(a,b)=>a>b?a:b,soma=(a,b)=>mvPed.filter(p=>p.data>=a&&p.data<=b).reduce((s,p)=>s+(+p.total||0),0);
  // a venda marcada agora aparece na hora, mesmo antes de o pedido chegar ao banco
  const hj=Math.max(soma(h,h),passado()?0:totDia(dia).tot),ont=isoAdd(h,-1),ate=a=>soma(mx(a,c),ont)+hj;
  const sg=isoAdd(h,-((dowISO(h)+6)%7)),md=metaDia(h),na=acumMeta(h),st=semTrab(h),fs=[0,6].includes(dowISO(h)),px=proxTrab(h);
  // semana: soma o que veio de folga da semana anterior e tira o que passou para a próxima
  const mSem=+o.semana?Math.max(0,+o.semana+(+o.dia||0)*(acumMeta(sg)-acumMeta(isoAdd(sg,7)))):0;
  const l=[['Hoje',hj,md],['Esta semana',ate(sg),mSem],['Este mês',ate(h.slice(0,8)+'01'),+((o.meses||{})[h.slice(0,7)]??o.padrao)]].filter(x=>x[2]>0);
  const bar=([t,v,m])=>`<div class="mt"><div class="row sp"><b>${t}</b><span><b>${brl(v)}</b> de ${brl(m)}</span></div><div class="mtb"><i class="${v>=m?'ok':''}" style="width:${Math.min(100,v/m*100)}%"></i></div><small>${v>=m?'Meta batida!':'Faltam '+brl(m-v)}${t==='Hoje'&&na?` · ${brl(+o.dia)} de hoje + ${brl(na*o.dia)} de ${na} dia(s) sem trabalho`:''}</small></div>`;
  const mes=h.slice(0,8),fg=Object.keys(cfg.feriados||{}).filter(k=>k.startsWith(mes)&&semTrab(k)).sort();
  const semM=+o.dia&&!md?`<p style="margin:8px 0">${st?`<span class="tag no">${ehFolga(h)?'FOLGA':'FERIADO'}</span> `:''}Hoje não tem meta. ${px?`${DNL[dowISO(px)].replace(/^./,c=>c.toUpperCase())}, ${dm(px)}: <b>${brl(metaDia(px))}</b>.`:''}</p>`:'';
  const reg=fg.length?`<p class="note">Folgas e feriados do mês: ${fg.map(k=>`<b>${dm(k)}</b> ${esc(semTrab(k))}`).join(' · ')}</p>`:'';
  const r=$('metaRes'),x=$('metaBox');if(r)r.innerHTML=l.length?`<div class="box"><h3 style="margin-top:0">Metas de venda</h3>${semM}${l.map(bar).join('')}${reg}</div>`:'';
  if(x){const ab=x.querySelector('details')?.open;x.innerHTML=l.length&&!passado()?`<details class="box"${ab?' open':''}><summary>${md?`Meta de hoje: ${brl(hj)} de ${brl(md)}`:st?(ehFolga(h)?'Hoje é folga: sem meta':'Hoje é feriado: sem meta'):'Fim de semana: sem meta hoje'}</summary>${semM}${l.map(bar).join('')}${reg}</details>`:'';if(!+o.dia)x.innerHTML=''}
}
// Dias guardados antes do início para valer
function boxDez(){
  const i=metas&&metas.inicio;if(!i||!sb)return'';
  const l=dezDias&&Object.keys(dezDias).sort().reverse();
  return`<details class="box" id="dezD"${dezAberto?' open':''}><summary>Dezembro guardado</summary>${!l?'<p class="note">Carregando…</p>':l.length?`<p class="note">Total: <b>${brl(l.reduce((s,k)=>s+totDia(dezDias[k]).tot,0))}</b>. Toque em um dia para ver o resumo dele.</p>${l.map(k=>{const t=totDia(dezDias[k]);return`<div class="row sp" style="margin-top:8px;flex-wrap:nowrap"><span><b>${DN[dowISO(k)]} ${fmtData(k).slice(0,5)}: ${brl(t.tot)}</b><br><small>${t.n} visita(s), ${t.nv} com venda</small></span><button class="btn" data-rd="${k}">Ver</button></div>`}).join('')}`:'<p class="note">Nenhum dia registrado.</p>'}</details>`;
}
async function abreDez(){
  const i=metas.inicio,b=isoAdd(i,-1);
  try{const{data,error}=await sb.from('dias').select('id,data').gte('id',b.slice(0,8)+'01').lte('id',b);if(error)throw error;dezDias={};(data||[]).forEach(x=>{if(x.data&&Object.keys(x.data.res||{}).length)dezDias[x.id]=x.data});renderDiasResumo()}
  catch(e){toast('Não deu para abrir dezembro agora. Confira a internet.');dezAberto=false;renderDiasResumo()}
}
document.addEventListener('toggle',e=>{if(e.target.id!=='dezD'||e.target.open===dezAberto)return;dezAberto=e.target.open;if(dezAberto)abreDez()},true);
function renderDiasResumo(){
  const ds=Object.keys(recentes).filter(k=>k>=corteR()).sort().reverse().slice(0,7);
  let h=`<div class="days" style="margin:6px 0"><button class="chip" data-rd="${hoje()}" aria-pressed="${!passado()}">Hoje</button>${ds.map(iso=>`<button class="chip" data-rd="${iso}" aria-pressed="${dataReg===iso}">${DN[dowISO(iso)]} ${fmtData(iso).slice(0,5)}<small>${totDia(recentes[iso]).n}</small></button>`).join('')}</div>`;
  const l=lancadosHoje();
  if(!passado()&&l.length)h+=`<div class="box"><b>Lançado hoje de dias anteriores</b>${l.map(({iso,its})=>{const v=its.filter(([,x])=>x.r==='venda');return`<div class="row sp" style="margin-top:8px"><span>${esc(rotDia(iso).replace(/^r/,'R'))}: ${its.length} visita(s), ${v.length} com venda, ${brl(v.reduce((s,[,x])=>s+(+x.v||0),0))}</span><button class="btn" data-rd="${iso}">Ver</button></div>`}).join('')}<p class="note">Isso também vai no fim do resumo de hoje enviado pelo WhatsApp.</p></div>`;
  $('rdias').innerHTML=h+boxDez();
}
function textoResumo(){
  const ids=Object.keys(dia.res),todos=ids.map(id=>[clientes.find(c=>c.id===id),dia.res[id]]).filter(x=>x[0]).sort((a,b)=>a[1].h.localeCompare(b[1].h)),cs=todos.filter(x=>x[1].r!=='nao_vis'),nv=todos.filter(x=>x[1].r==='nao_vis');
  const v=cs.filter(x=>x[1].r==='venda'),tot=v.reduce((s,x)=>s+(+x[1].v||0),0),kr=kmReal();
  const l=kr?kr.km/(+cfg.consumo||10):0;
  return{cs,v,tot,kr,l,nv,txt:`*Aguiar · Resumo da ${rotuloData()}*\n`+(passado()?`(preenchido em ${fmtData(hoje())})\n`:'')+`Visitas: ${cs.length}\nCom venda: ${v.length} (${brl(tot)})\nSem venda/fechado: ${cs.length-v.length}\n`+(Object.keys(dia.receb||{}).length?`Recebido de contas anteriores: ${brl(Object.values(dia.receb).flat().reduce((s,x)=>s+(+x.v||0),0))}\n`:'')+(nv.length?`Não visitados: ${nv.length} (sem marcação até as 18h)\n`:'')+(kr?`Km rodados: ${num(kr.km)} (${kr.fonte})\nGasolina: ${num(l)} L · ${brl(l*cfg.preco)}\n`:'')+'\n'+cs.map(x=>`${x[1].h} ${x[0].nome}: ${RES[x[1].r]}${x[1].v?' '+brl(x[1].v):''}${x[1].f?' ('+(FNOME[x[1].f]||x[1].f)+')':''}`).join('\n')+(passado()?'':textoLancados())};
}
let contasCRM=null;
async function caixa(){
  const din=Object.values(dia.res||{}).filter(x=>x.r==='venda'&&x.f==='dinheiro').reduce((s,x)=>s+(+x.v||0),0);const dinRec=Object.values(dia.receb||{}).flat().filter(x=>x.f==='dinheiro').reduce((s,x)=>s+(+x.v||0),0);
  const em=contasCRM&&contasCRM.find(c=>/m[ãa]os/i.test(c.nome)),cx=contasCRM&&contasCRM.find(c=>/caixa/i.test(c.nome));
  $('ckp').innerHTML=`<div><b>${brl(din+dinRec)}</b><span>em dinheiro hoje</span></div><div><b>${em?brl(+em.saldo):'–'}</b><span>em mãos agora</span></div><div><b>${cx?brl(+cx.saldo):'–'}</b><span>na Caixa agora</span></div>`;
  if(cx&&+cx.saldo>0&&document.activeElement!==$('trfVal')&&!$('trfVal').value)$('trfVal').placeholder='Ex.: '+(+cx.saldo).toFixed(2);
  if(!sb){$('depMsg').textContent='Disponível quando o app estiver conectado.';return}
  if(!contasCRM){try{const{data,error}=await sb.rpc('crm_saldos');if(error)throw error;contasCRM=data||[];caixa()}catch(e){$('depMsg').textContent='Não consegui ler as contas do CRM agora.'}}
}
// limites do mês: pró-labore (config.financeiro.prolabore) e tipos de despesa da empresa (config.financeiro.limites)
async function retiradas(){
  if(!sb){$('retInfo').textContent='Disponível quando o app estiver conectado.';$('limEmp').innerHTML='';return}
  try{const ym=dataReg.slice(0,7),nm=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][+ym.slice(5)-1];
    const[a,b]=await Promise.all([sb.from('config').select('data').eq('id','financeiro').maybeSingle(),sb.from('crm_financeiro').select('categoria,valor,valor_pago').eq('tipo','pagar').gte('pago_em',ym+'-01').lte('pago_em',ym+'-'+pad(new Date(+ym.slice(0,4),+ym.slice(5),0).getDate()))]);
    if(a.error||b.error)throw a.error||b.error;
    const cf=(a.data&&a.data.data)||{},gasto=f=>(b.data||[]).filter(f).reduce((s,x)=>s+(+(x.valor_pago??x.valor)||0),0);
    const bar=(t,us,l)=>{const p=Math.min(100,us/l*100),r=l-us;return`<div style="margin:8px 0"><div class="row sp"><b>${esc(t)}</b><span${r<0?' style="color:var(--bad);font-weight:700"':''}>${r>=0?'restam '+brl(r):brl(-r)+' acima'}</span></div><div style="height:10px;border-radius:6px;background:var(--line);overflow:hidden;margin:4px 0"><i style="display:block;height:100%;width:${p}%;background:${r<0?'var(--bad)':p>80?'var(--gold)':'var(--blue)'}"></i></div><span class="sub">${brl(us)} de ${brl(l)}</span></div>`};
    const lim=+((cf.prolabore||{}).valor)||0,usado=gasto(x=>SAI_PES.includes(x.categoria));
    $('retInfo').innerHTML=lim>0?bar('Pró-labore de '+nm,usado,lim):`Retirado em ${nm}: <b>${brl(usado)}</b>. O limite mensal é definido no CRM.`;
    const ls=Object.entries(cf.limites||{}).filter(([,v])=>+v>0);
    $('limEmp').innerHTML=ls.length?`<b>Limites da empresa em ${nm}</b>`+ls.map(([c,v])=>bar((SAI_CAT.find(o=>o[0]===c)||[0,c])[1],gasto(x=>x.categoria===c),+v)).join(''):''}
  catch(e){$('retInfo').textContent='';$('limEmp').innerHTML=''}
}
$('bDep').onclick=async()=>{
  const v=+$('depVal').value||0;if(v<=0){$('depMsg').textContent='Digite o valor depositado.';return}
  if(!sb){$('depMsg').textContent='Sem conexão com o CRM.';return}
  if(!contasCRM){try{const{data}=await sb.rpc('crm_saldos');contasCRM=data||[]}catch(e){}}
  const em=(contasCRM||[]).find(c=>/m[ãa]os/i.test(c.nome)),cx=(contasCRM||[]).find(c=>/caixa/i.test(c.nome));
  if(!em||!cx){$('depMsg').textContent='Contas "Dinheiro em mãos" e "Caixa" não encontradas no CRM.';return}
  $('bDep').disabled=true;
  try{const{error}=await sb.from('crm_transferencias').insert({de_conta:em.id,para_conta:cx.id,valor:v,data:dataReg,obs:'Depósito registrado no Rota'});if(error)throw error;
    $('depVal').value='';contasCRM=null;toast('Depósito de '+brl(v)+' registrado na Caixa'+(passado()?' no dia '+fmtData(dataReg):'')+'.');await caixa();$('depMsg').textContent='Registrado. Já aparece no Financeiro do CRM.'}
  catch(e){falha(e)}finally{$('bDep').disabled=false}
};
$('bTrf').onclick=async()=>{
  const v=+$('trfVal').value||0;if(v<=0){$('trfMsg').textContent='Digite o valor que passou para o Inter.';return}
  if(!sb){$('trfMsg').textContent='Sem conexão com o CRM.';return}
  if(!contasCRM){try{const{data}=await sb.rpc('crm_saldos');contasCRM=data||[]}catch(e){}}
  const cx=(contasCRM||[]).find(c=>/caixa/i.test(c.nome)),it=(contasCRM||[]).find(c=>/inter/i.test(c.nome));
  if(!cx||!it){$('trfMsg').textContent='Contas "Caixa" e "Banco Inter" não encontradas no CRM.';return}
  $('bTrf').disabled=true;
  try{const{error}=await sb.from('crm_transferencias').insert({de_conta:cx.id,para_conta:it.id,valor:v,data:dataReg,obs:'Caixa → Inter registrado no Rota'});if(error)throw error;
    $('trfVal').value='';contasCRM=null;toast('Transferência de '+brl(v)+' da Caixa para o Inter registrada'+(passado()?' no dia '+fmtData(dataReg):'')+'.');await caixa();$('trfMsg').textContent='Registrado. Já aparece no Financeiro do CRM.'}
  catch(e){falha(e)}finally{$('bTrf').disabled=false}
};
const contaPorChave=k=>(contasCRM||[]).find(c=>k==='maos'?/m[ãa]os/i.test(c.nome):k==='caixa'?/caixa/i.test(c.nome):/inter/i.test(c.nome));
// ---------- saídas: despesa da empresa ou uso pessoal (pró-labore), paga ou a pagar (crm_financeiro, tipo pagar)
const SAI_CAT=[['Combustível','Gasolina'],['Compra de mercadoria','Compra de mercadoria'],['Manutenção do carro','Manutenção do carro'],['Alimentação','Almoço'],['Taxas da maquininha','Taxa da maquininha'],['Telefone/internet','Celular/internet'],['Impostos','Impostos (DAS)'],['Outros','Outro']];
const SAI_MOT=[['Contas fixas da casa','Contas da casa'],['Mercado e compras','Mercado'],['Imprevisto','Imprevisto'],['Outro','Outro']];
const SAI_COLS='id,descricao,categoria,valor,valor_pago,vencimento,pago_em,forma,conta_id,parcela,obs',SAI_PES=['Pró-labore','Retirada pessoal'];
// saída ligada a pedido ao fornecedor ou nota de entrada: tipo e obs são do sistema
const saiTec=f=>/^(estoque-pedido:|compra:)/.test(String((f&&f.obs)||''));
const saiPes=f=>SAI_PES.includes(f.categoria);
const saiPart=f=>{const d=String(f.descricao||'');return d.startsWith('Retirada para casa')?{m:d.split(' · ')[1]||'Outro',t:d.split(' · ').slice(2).join(' · ')}:{m:'Outro',t:d}};
const saiNome=f=>saiPes(f)?(saiPart(f).t||saiPart(f).m):(f.descricao||f.categoria||'Despesa');
const saiVal=f=>+(f.pago_em?(f.valor_pago??f.valor):f.valor)||0;
let sai={pes:false,pago:true,cat:'Combustível',mot:'Contas fixas da casa',ed:null},saiDR='',saiL={};
const saiChips=(id,k)=>document.querySelectorAll('#'+id+' [data-k]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.k===k));
function pintaSai(){
  const ed=sai.ed,at=sai.pes?sai.mot:sai.cat,ops=(sai.pes?SAI_MOT:SAI_CAT).slice();if(!ops.some(o=>o[0]===at))ops.push([at,at]);
  saiChips('saiD',sai.pes?'pes':'emp');saiChips('saiP',sai.pago?'pago':'ab');
  $('saiCat').innerHTML=ops.map(([k,l])=>`<button type="button" class="chip" data-k="${esc(k)}" aria-pressed="${k===at}">${esc(l)}</button>`).join('');
  $('saiCatW').hidden=saiTec(ed);$('retInfo').hidden=!sai.pes;$('limEmp').hidden=sai.pes;
  document.querySelectorAll('#saiD [data-k]').forEach(b=>b.disabled=saiTec(ed));
  $('saiDataL').textContent=sai.pago?'Pago em':'Vence em';$('saiDeL').textContent=sai.pago?'Saiu de':'Vai sair de';
  $('saiRepW').hidden=sai.pago||!!ed;$('bSaiX').hidden=!ed;
  $('saiTit').textContent=ed?'Editar: '+saiNome(ed):'Lançar saída de dinheiro';
  $('bSai').textContent=ed?'Salvar':sai.pago?'Registrar saída':'Lançar conta a pagar';
}
function contasSai(v){
  const el=$('saiDe'),b=[['maos','Dinheiro em mãos'],['inter','Banco Inter'],['caixa','Caixa'],['','Não sei ainda']];
  if(v&&!b.some(x=>x[0]===v)){const c=(contasCRM||[]).find(x=>x.id===v),k=['maos','inter','caixa'].find(k=>(contaPorChave(k)||{}).id===v);if(k)v=k;else b.push([v,c?c.nome:'Outra conta'])}
  el.innerHTML=b.map(([k,l])=>`<option value="${esc(k)}">${esc(l)}</option>`).join('');el.value=v||'';
}
const carregaContas=async()=>{if(!contasCRM){try{const{data}=await sb.rpc('crm_saldos');contasCRM=data||null}catch(e){}}};
function limpaSai(){sai={...sai,ed:null,pago:true};['saiVal','saiDesc','saiForma'].forEach(i=>$(i).value='');$('saiRep').value='1';$('saiData').value=dataReg;contasSai('maos');pintaSai()}
async function editaSai(f,pagar){
  await carregaContas();const p=saiPart(f),pes=saiPes(f);
  sai={pes,pago:pagar||!!f.pago_em,cat:pes?'Combustível':f.categoria||'Outros',mot:pes?p.m:'Contas fixas da casa',ed:f};
  $('saiVal').value=saiVal(f);$('saiDesc').value=pes?p.t:f.descricao||'';$('saiForma').value=f.forma||'';
  $('saiData').value=sai.pago?f.pago_em||dataReg:f.vencimento;contasSai(f.conta_id||'');pintaSai();
  $('saiMsg').textContent=pagar?'Confira o valor, a data e de onde saiu, e toque em Salvar.':'Mude o que precisar e toque em Salvar.';
  $('saiBox').scrollIntoView({block:'start',behavior:'smooth'});
}
$('saiD').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b||b.disabled)return;sai.pes=b.dataset.k==='pes';pintaSai()});
$('saiCat').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;sai[sai.pes?'mot':'cat']=b.dataset.k;pintaSai()});
$('saiP').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;sai.pago=b.dataset.k==='pago';const f=sai.ed;$('saiData').value=sai.pago?(f&&f.pago_em)||dataReg:f?f.vencimento:$('saiData').value;pintaSai()});
$('bSaiX').onclick=()=>{limpaSai();$('saiMsg').textContent='Edição cancelada.'};
const maisMes=(iso,n)=>{const[y,m,d]=iso.split('-').map(Number),u=new Date(y,m-1+n+1,0);return u.getFullYear()+'-'+pad(u.getMonth()+1)+'-'+pad(Math.min(d,u.getDate()))};
async function atualizaSai(){contasCRM=null;gasMes=null;await saidasDia();await renderGas();await retiradas();await caixa()}
$('bSai').onclick=async()=>{
  const v=+$('saiVal').value||0,d=$('saiData').value||dataReg,f=sai.ed,tec=saiTec(f),msg=t=>$('saiMsg').textContent=t;
  if(v<=0)return msg('Digite o valor.');if(!sb)return msg('Sem conexão com o CRM.');
  await carregaContas();
  const k=$('saiDe').value,de=!k?null:['maos','inter','caixa'].includes(k)?contaPorChave(k):{id:k};
  if(sai.pago&&!de)return msg(k?'Não consegui ler as contas agora. Tente de novo.':'Escolha de onde o dinheiro saiu.');
  const tx=$('saiDesc').value.trim(),rot=((sai.pes?SAI_MOT:SAI_CAT).find(o=>o[0]===(sai.pes?sai.mot:sai.cat))||[0,sai.cat])[1];
  const o={tipo:'pagar',categoria:tec?f.categoria:sai.pes?(f&&saiPes(f)?f.categoria:'Pró-labore'):sai.cat,
    descricao:sai.pes?'Retirada para casa · '+sai.mot+(tx?' · '+tx.replace(/\s*·\s*/g,', '):''):tx||rot,
    valor:tec&&sai.pago?+f.valor:v,valor_pago:sai.pago?v:null,pago_em:sai.pago?d:null,
    vencimento:!sai.pago?d:!f||(f.pago_em&&f.pago_em===f.vencimento)?d:f.vencimento,
    forma:$('saiForma').value||null,conta_id:de?de.id:null};
  $('bSai').disabled=true;
  try{
    let error;
    if(f)({error}=await sb.from('crm_financeiro').update(o).eq('id',f.id));
    else{const rep=sai.pago?1:Math.max(1,Math.min(36,parseInt($('saiRep').value)||1));
      ({error}=await sb.from('crm_financeiro').insert(Array.from({length:rep},(_,i)=>({...o,vencimento:maisMes(o.vencimento,i),parcela:rep>1?(i+1)+'/'+rep:null,obs:'Registrado no Rota'}))))}
    if(error)throw error;
    toast((f?'Salvo: ':sai.pago?'Saída registrada: ':'Conta a pagar lançada: ')+brl(v)+' · '+esc(tx||rot)+(sai.pago?'':' · vence '+fmtData(d))+'.');
    limpaSai();msg('Pronto. Já aparece no Financeiro do CRM.');await atualizaSai()}
  catch(e){falha(e)}finally{$('bSai').disabled=false}
};
async function saidasDia(){
  const el=$('saidasDia'),ap=$('aPagar');if(!sb){el.innerHTML=ap.innerHTML='';return}
  try{const[a,b]=await Promise.all([sb.from('crm_financeiro').select(SAI_COLS).eq('tipo','pagar').eq('pago_em',dataReg).order('id'),sb.from('crm_financeiro').select(SAI_COLS).eq('tipo','pagar').is('pago_em',null).order('vencimento')]);
    if(a.error||b.error)throw a.error||b.error;
    const pg=a.data||[],ab=b.data||[],h=hoje(),som=l=>brl(l.reduce((s,x)=>s+saiVal(x),0));saiL={};[...pg,...ab].forEach(x=>saiL[x.id]=x);
    const bt=(k,id,t)=>`<button class="btn" style="min-height:40px;padding:0 10px" data-${k}="${esc(id)}">${t}</button>`;
    const li=x=>`<div style="padding:8px 0;border-top:1px solid var(--line)"><div class="row sp"><span>${esc(saiNome(x))}${x.parcela?' · '+esc(x.parcela):''}<br><span class="sub">${saiPes(x)?'Pessoal':'Empresa'}${x.forma?' · '+esc(x.forma):''}${x.pago_em?'':x.vencimento<h?' · <b style="color:var(--bad)">venceu '+fmtData(x.vencimento)+'</b>':x.vencimento===h?' · <b style="color:var(--bad)">vence hoje</b>':' · vence '+fmtData(x.vencimento)}</span></span><b>${brl(saiVal(x))}</b></div><div class="row" style="gap:6px;margin-top:6px">${x.pago_em?'':bt('dspg',x.id,'Paguei')}${bt('dsed',x.id,'Editar')}${saiTec(x)?'':bt('dsdel',x.id,'Apagar')}</div></div>`;
    ap.innerHTML=`<h4 style="margin:14px 0 2px">Contas a pagar: ${som(ab)}</h4>`+(ab.length?`<p class="note" style="margin:0 0 6px">Empresa ${som(ab.filter(x=>!saiPes(x)))} · Pessoal ${som(ab.filter(saiPes))}</p>`+ab.slice(0,5).map(li).join('')+(ab.length>5?`<details><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">Ver mais ${ab.length-5}</summary>${ab.slice(5).map(li).join('')}</details>`:''):'<p class="note">Nenhuma conta em aberto.</p>');
    el.innerHTML=pg.length?`<h4 style="margin:14px 0 4px">Saídas ${passado()?'de '+fmtData(dataReg):'de hoje'}: ${som(pg)}</h4>`+pg.map(li).join(''):`<p class="note">Nenhuma saída registrada ${passado()?'em '+fmtData(dataReg):'hoje'}.</p>`;
  }catch(e){el.innerHTML='';ap.innerHTML='<p class="note">Não consegui ler as contas agora.</p>'}
}
$('saiBox').addEventListener('click',async e=>{const b=e.target.closest('[data-dsdel],[data-dsed],[data-dspg]');if(!b)return;const D=b.dataset;
  if(D.dsed||D.dspg){const f=saiL[D.dsed||D.dspg];if(f)editaSai(f,!!D.dspg);return}
  if(!confirm('Apagar esta saída? Ela some também do CRM.'))return;
  try{const{error}=await sb.from('crm_financeiro').delete().eq('id',D.dsdel);if(error)throw error;if(sai.ed&&sai.ed.id===D.dsdel)limpaSai();toast('Saída apagada.');await atualizaSai()}catch(x){falha(x)}});
// ---------- gasolina: o que vale é o valor pago no posto (abastecimento). O km serve para comparar e prever.
const kmDe=d=>{const a=+d.kmIni,b=+d.kmFim;if(a&&b&&b>a)return b-a;return d.gpsKm>0.1?+d.gpsKm:0};
let gasMes=null,gasMesKey='';
async function carregaGasMes(force){
  const ym=dataReg.slice(0,7);if(!sb||(!force&&gasMesKey===ym&&gasMes))return;gasMesKey=ym;
  try{const[a,b]=await Promise.all([sb.from('dias').select('id,data').gte('id',ym+'-01').lte('id',ym+'-31'),sb.from('crm_financeiro').select('id,valor,valor_pago,pago_em,descricao').eq('tipo','pagar').eq('categoria','Combustível').gte('pago_em',ym+'-01').lte('pago_em',ym+'-31')]);
    const km={};(a.data||[]).forEach(x=>{const k=kmDe(x.data||{});if(k>0)km[x.id]=k});
    gasMes={ym,km,ab:(b.data||[]).map(f=>({v:+(f.valor_pago??f.valor)||0,d:f.pago_em,l:+((String(f.descricao||'').match(/([\d,.]+) L/)||[])[1]||'0').replace(',','.')||0}))};
  }catch(e){gasMes=null}
}
const diasUteisMes=ym=>{const[y,m]=ym.split('-').map(Number),n=new Date(y,m,0).getDate();let c=0;for(let d=1;d<=n;d++){const w=new Date(y,m-1,d).getDay();if(w>0&&w<6&&!livre(ym+'-'+pad(d)))c++}return c};
async function renderGas(){
  const el=$('gasBox');if(!el)return;
  const kr=kmReal(),cons=+cfg.consumo||10,pl=+cfg.preco||0,est=kr?kr.km/cons*pl:0;
  await carregaGasMes();
  if(el.contains(document.activeElement)&&document.activeElement.tagName!=='BUTTON')return;
  const keep={abVal:$('abVal')?.value||'',abLit:$('abLit')?.value||'',abDe:$('abDe')?.value||'maos',abMsg:$('abMsg')?.textContent||''};
  let mes='';
  if(gasMes){const km={...gasMes.km};const k0=kmDe(dia);if(k0>0)km[dataReg]=k0;else delete km[dataReg];
    const kmT=Object.values(km).reduce((s,x)=>s+x,0),nd=Object.keys(km).length,pago=gasMes.ab.reduce((s,x)=>s+x.v,0),lit=gasMes.ab.reduce((s,x)=>s+x.l,0),estM=kmT/cons*pl;
    const nm=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][+gasMes.ym.slice(5)-1];
    const prev=nd?estM/nd*diasUteisMes(gasMes.ym):0,dif=pago-estM;
    mes=`<div class="kpis" style="margin:10px 0 4px"><div><b>${brl(pago)}</b><span>abastecido em ${nm}${gasMes.ab.length?' ('+gasMes.ab.length+'x)':''}</span></div><div><b>${num(kmT,0)} km</b><span>rodados em ${nd} dia(s)</span></div><div><b>${brl(estM)}</b><span>o que os km gastariam</span></div><div><b>${prev>0?brl(prev):'–'}</b><span>previsão do mês (pelos km)</span></div></div>
    <p class="note" style="margin-top:4px">${pago>0&&estM>0?(Math.abs(dif)<estM*0.1?'Abastecido e km estão batendo.':dif>0?`Abasteceu ${brl(dif)} a mais do que os km pedem: pode ter sobrado no tanque, ou o carro está fazendo menos de ${num(cons)} km/l.`:`Abasteceu ${brl(-dif)} a menos do que os km pedem: provavelmente o tanque está mais vazio, logo vem abastecimento.`):''}${lit>0&&kmT>0&&nd>=5?` Consumo real no mês: cerca de <b>${num(kmT/lit)} km/l</b>.`:''} A previsão usa a média por dia de rota × ${diasUteisMes(gasMes.ym)} dias úteis.</p>`}
  el.innerHTML=`<div style="margin-top:8px;padding-top:10px;border-top:1px solid var(--line)"><h4 style="margin:0 0 4px">Gasolina</h4>
  <p class="note" style="margin:0">${kr?`Pelos km ${passado()?'do dia':'de hoje'}: ${num(kr.km)} km ÷ ${num(cons)} km/l = ${num(kr.km/cons)} L ≈ <b>${brl(est)}</b> (litro a ${brl(pl)}).`:'Preencha o km do painel para comparar o gasto com o abastecimento.'}</p>
  <div class="two" style="margin-top:8px"><div><label for="abVal">Abasteci: valor pago (R$)</label><input id="abVal" type="number" step="0.01" inputmode="decimal" placeholder="Ex.: 150"></div>
  <div><label for="abLit">Litros (opcional)</label><input id="abLit" type="number" step="0.01" inputmode="decimal" placeholder="Ex.: 23,5"></div></div>
  <div class="two"><div><label for="abDe">Pagou com</label><select id="abDe"><option value="maos">Dinheiro em mãos</option><option value="inter">Banco Inter</option><option value="caixa">Caixa</option></select></div>
  <div style="align-self:end"><button class="btn dark big" id="bAb">Registrar abastecimento${passado()?' de '+fmtData(dataReg).slice(0,5):''}</button></div></div>
  <p class="note" id="abMsg">Entra no Financeiro do CRM como despesa da empresa (Combustível). Com os litros, o app atualiza o preço do litro sozinho.</p>${mes}</div>`;
  $('abVal').value=keep.abVal;$('abLit').value=keep.abLit;$('abDe').value=keep.abDe;if(keep.abMsg)$('abMsg').textContent=keep.abMsg;
}
document.addEventListener('click',async e=>{const b=e.target.closest('#bAb');if(!b)return;
  const v=+$('abVal').value||0,l=+$('abLit').value||0;if(v<=0){$('abMsg').textContent='Digite quanto pagou no posto.';return}
  if(!sb){$('abMsg').textContent='Sem conexão com o CRM.';return}
  if(!contasCRM){try{const{data}=await sb.rpc('crm_saldos');contasCRM=data||[]}catch(x){}}
  const de=contaPorChave($('abDe').value),pl=l>0?Math.round(v/l*100)/100:0;
  b.disabled=true;
  try{const{error}=await sb.from('crm_financeiro').insert({tipo:'pagar',descricao:'Abastecimento'+(l>0?' · '+num(l,2)+' L a '+brl(pl):''),categoria:'Combustível',valor:v,vencimento:dataReg,pago_em:dataReg,valor_pago:v,conta_id:de?de.id:null,obs:'Registrado no Rota'});if(error)throw error;
    if(pl>2&&pl<20&&Math.abs(pl-(+cfg.preco||0))>0.009){cfg.preco=pl;try{await saveCfgKeys({preco:pl})}catch(x){}}
    $('abVal').value='';$('abLit').value='';$('abMsg').textContent='Registrado. Já aparece no Financeiro do CRM.';contasCRM=null;gasMes=null;toast('Abastecimento de '+brl(v)+' registrado'+(passado()?' no dia '+fmtData(dataReg):'')+(pl?' · litro a '+brl(pl):'')+'.');await carregaGasMes(true);await renderGas();await saidasDia();await retiradas();await caixa()}
  catch(x){falha(x)}finally{b.disabled=false}});
function renderResumo(){
  caixa();retiradas();renderDiasResumo();carregarMetas();renderMetas();saidasDia();renderGas();
  const dd=passado()?' de '+fmtData(dataReg).slice(0,5):'';if(saiDR!==dataReg){saiDR=dataReg;if(!sai.ed)limpaSai()}$('bDep').textContent='Depositei na Caixa'+dd;$('bTrf').textContent='Transferi da Caixa para o Inter'+dd;
  const r=textoResumo();$('rTit').textContent=passado()?'Resumo da '+rotuloData():'Resumo de hoje, '+fmtData(hoje());
  $('rk').innerHTML=`<div><b>${r.cs.length}</b><span>visitas</span></div><div><b>${r.v.length}</b><span>com venda</span></div><div><b>${brl(r.tot)}</b><span>vendido</span></div><div><b>${r.kr?num(r.kr.km)+' km':'–'}</b><span>${r.kr?brl(r.l*cfg.preco)+' de gasolina':'km rodados'}</span></div>`;
  if(document.activeElement!==$('kmIni'))$('kmIni').value=dia.kmIni??'';if(document.activeElement!==$('kmFim'))$('kmFim').value=dia.kmFim??'';
  $('kmNote').textContent=(dia.gpsKm>0.1?'GPS marcou '+num(dia.gpsKm)+' km '+(passado()?'nesse dia':'hoje')+(dia.kmEstim?' (inclui '+num(dia.kmEstim)+' km estimados: '+(dia.estimNotas||[]).join('; ')+')':'')+'. ':'')+(dia.autoIni?'Rota iniciada automaticamente às '+dia.inicio+'. ':'')+(dia.autoFim?'Pausada automaticamente às '+dia.fim+'. ':'')+'O km do painel é o número mais exato. Se ficar em branco, o app usa o do GPS.';
  $('rList').innerHTML=r.cs.length?`<table><thead><tr><th>Hora</th><th>Cliente</th><th>Resultado</th><th class="n">Valor</th></tr></thead><tbody>${r.cs.map(x=>`<tr><td>${esc(x[1].h)}</td><td>${esc(x[0].nome)}${x[1].obs?'<br><span class="sub">'+esc(x[1].obs)+'</span>':''}</td><td>${esc(RES[x[1].r])}${x[1].f?'<br><span class="sub">'+esc(FNOME[x[1].f]||x[1].f)+'</span>':''}</td><td class="n">${x[1].v?brl(x[1].v):''}</td></tr>`).join('')}</tbody></table>`:'<div class="empty">Nenhuma visita registrada '+(passado()?'nesse dia':'hoje')+'.</div>';
  if(r.nv.length)$('rList').insertAdjacentHTML('beforeend',`<p class="note" style="margin-top:10px"><b>Não visitados (${r.nv.length}):</b> ${r.nv.map(x=>esc(x[0].nome)).join(', ')}. Ficaram sem marcação até as 18h e não contam como visita.</p>`);
  $('bWpp').href='https://wa.me/?text='+encodeURIComponent(r.txt);
}
let kmT;['kmIni','kmFim'].forEach(id=>$(id).addEventListener('input',()=>{dia[id]=$(id).value?+$(id).value:null;clearTimeout(kmT);kmT=setTimeout(()=>{store.saveDia().catch(falha);renderResumo()},800)}));
$('bCopy').onclick=()=>{navigator.clipboard.writeText(textoResumo().txt).then(()=>toast('Resumo copiado.'),()=>toast('Não consegui copiar.'))};

// ---------- ajustes
function fillCfg(){$('cNome').value=cfg.nome||'';$('cLoc').value=hasLoc(cfg)?cfg.lat+', '+cfg.lng:'';$('cVel').value=cfg.vel;$('cPar').value=cfg.par;$('cVolta').checked=!!cfg.volta;$('cCons').value=cfg.consumo;$('cPreco').value=cfg.preco;$('cRaio').value=cfg.raio;$('cIna').value=cfg.inativoDias;$('cNfUrl').value=cfg.nfUrl||'';$('cEstAv').value=cfg.estoqueAviso??5;nfLink()}
$('fCfg').addEventListener('submit',e=>{e.preventDefault();const l=parseLoc($('cLoc').value);cfg={...cfg,nome:$('cNome').value.trim()||'Ponto de partida',lat:l?l.lat:null,lng:l?l.lng:null,vel:+$('cVel').value||25,par:+$('cPar').value||10,volta:$('cVolta').checked,consumo:+$('cCons').value||10,preco:+$('cPreco').value||6.84,raio:+$('cRaio').value||100,nfUrl:/^https:\/\//.test($('cNfUrl').value.trim())?$('cNfUrl').value.trim():'',estoqueAviso:$('cEstAv').value===''?5:Math.max(0,+$('cEstAv').value)};store.saveCfg().then(()=>{toast('Ajustes salvos.');render()}).catch(falha)});
$('cAqui').onclick=()=>navigator.geolocation&&navigator.geolocation.getCurrentPosition(p=>{$('cLoc').value=p.coords.latitude.toFixed(6)+', '+p.coords.longitude.toFixed(6)},()=>toast('Não consegui pegar o GPS.'),{enableHighAccuracy:true,timeout:20000});
$('bIna').onclick=async()=>{const n=+$('cIna').value||180;cfg.inativoDias=n;const alvo=clientes.filter(c=>ativo(c)&&c.ultVenda&&diasDesde(c.ultVenda)>n).map(c=>({...c,status:'inativo'}));try{await store.saveMany(alvo);await store.saveCfg();toast(alvo.length+' cliente(s) marcados como inativos.');render()}catch(e){falha(e)}};

// ---------- eventos gerais
document.querySelector('.tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;document.querySelectorAll('.tabs button').forEach(x=>x.setAttribute('aria-selected',x===b));['rota','clientes','negocios','resumo','notas','ajustes'].forEach(v=>$('v-'+v).hidden=v!==b.dataset.v);if(b.dataset.v==='notas'){nfLink();carregarNotas()}if(b.dataset.v==='rota')requestAnimationFrame(draw);window.scrollTo(0,0)});
$('days').addEventListener('click',async e=>{const b=e.target.closest('[data-d]');if(b){modoNoite=false;const d=+b.dataset.d;if(passado())await setData(hoje());diaSem=d;render()}});
document.addEventListener('change',e=>{if(e.target.classList.contains('dReg')&&e.target.value)setData(e.target.value)});
document.addEventListener('click',e=>{if(e.target.closest('[data-hoje]'))setData(hoje());const rd=e.target.closest('[data-rd]');if(rd)setData(rd.dataset.rd)});
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-arr]');if(a){abrirChegada(a.dataset.arr,false);return}
  const inc=e.target.closest('[data-inc]');if(inc){abrirInc(inc.dataset.inc);return}
  const pv=e.target.closest('[data-pv]');if(pv){abrirPv(pv.dataset.pv);return}
  const ed=e.target.closest('[data-ed]');if(ed){abrir(clientes.find(c=>c.id===ed.dataset.ed));return}
  const ip=e.target.closest('[data-imp]');if(ip){abrirImp(ip.dataset.imp);return}
  const u=e.target.closest('[data-undo]');if(u){delete dia.res[u.dataset.undo];avisados.delete(u.dataset.undo);render();store.saveDia().catch(falha);return}
  if(e.target.id==='bStart')startGps();if(e.target.id==='bStop')stopGps();
});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&watchId!=null&&!wake)try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(l=>wake=l).catch(()=>{})}catch(e){}});

// ---------- login e início
const sp=$('splash');setTimeout(()=>sp.classList.add('off'),1500);sp.addEventListener('click',()=>sp.classList.add('off'));
async function entrar(){
  $('v-login').hidden=true;$('app').hidden=false;$('status').textContent='Carregando…';
  cacheLoad();fillCfg();render();
  try{await store.load();$('status').textContent=comBanco?'Sincronizado':'Prévia: dados só neste aparelho'}catch(e){$('status').textContent='Sem internet: mostrando a última cópia'}
  if(nFila())envia();
  if(!passado()&&new Date().getHours()>=16&&nNoite(hoje())){modoNoite=true;diaSem=new Date().getDay()}
  else if(new Date().getDay()===6&&!passado()&&(Object.keys(dia.res||{}).length||rotas[hoje()]))diaSem=6; // sábado com visita marcada ou rota montada
  carregarNotas();carregarUltVis();carregarGiro();carregarAbertos();carregarMetas(true);
  try{await store.loadRecentes();await fechaDiasAnteriores()}catch(e){}
  fillCfg();render();fechaExpediente();avisoEstoqueDia();
}
// Já entrou neste celular antes? Sem internet o login não se renova, mas o app abre com a cópia guardada
const jaEntrou=()=>{try{return Object.keys(localStorage).some(k=>/^sb-.+-auth-token$/.test(k))}catch(e){return false}};
async function iniciar(){
  if(!comBanco){$('who').textContent='Modo prévia, sem login.';$('bSair').hidden=true;return entrar()}
  if(!sb){$('who').textContent='Sem internet · versão 49';if(jaEntrou())return entrar();$('v-login').hidden=false;$('lMsg').textContent='Sem internet. Feche e abra o app quando o sinal voltar.';return}
  if(CONF.google)$('bGoogle').hidden=false;
  let ses=null;const tinha=jaEntrou();
  try{const r=await Promise.race([sb.auth.getSession(),...(tinha?[new Promise(ok=>setTimeout(()=>ok(null),5000))]:[])]);ses=r&&r.data&&r.data.session}catch(e){}
  if(ses||(tinha&&jaEntrou())){$('who').textContent=(ses?'Conectado como '+ses.user.email:'Sem internet')+' · versão 49';await entrar();if(!clientes.length&&carregou)toast('Seu e-mail ainda não foi liberado para ver os clientes. Fale com o Denison.');return}
  $('v-login').hidden=false;
}
let criando=false;const volta=location.origin+location.pathname;
$('lModo').onclick=e=>{e.preventDefault();criando=!criando;$('lModo').textContent=criando?'Já tenho senha: entrar':'Primeiro acesso? Criar minha senha';document.querySelector('#fLogin .btn').textContent=criando?'Criar senha':'Entrar';$('lSenha').autocomplete=criando?'new-password':'current-password';$('lMsg').textContent=criando?'Use o e-mail liberado e escolha uma senha de pelo menos 6 caracteres.':''};
$('lEsq').onclick=async e=>{e.preventDefault();const em=$('lEmail').value.trim();if(!em){$('lMsg').textContent='Digite seu e-mail acima e toque em "Esqueci a senha" de novo.';return}const{error}=await sb.auth.resetPasswordForEmail(em,{redirectTo:volta});$('lMsg').textContent=error?'Não deu para enviar agora. Tente de novo em alguns minutos.':'Enviamos um link para '+em+'. Abra o e-mail e toque no link para criar uma nova senha.'};
sb&&sb.auth.onAuthStateChange(async(ev)=>{if(ev==='PASSWORD_RECOVERY'){const n=prompt('Digite a nova senha (mínimo 6 caracteres):');if(n&&n.length>=6){const{error}=await sb.auth.updateUser({password:n});alert(error?'Não foi possível trocar a senha.':'Senha trocada!');location.replace(volta)}}});
$('fLogin').addEventListener('submit',async e=>{e.preventDefault();const em=$('lEmail').value.trim(),pw=$('lSenha').value;
  if(criando){if(pw.length<6){$('lMsg').textContent='A senha precisa ter pelo menos 6 caracteres.';return}$('lMsg').textContent='Criando…';const{data,error}=await sb.auth.signUp({email:em,password:pw,options:{emailRedirectTo:volta}});if(error){$('lMsg').textContent=/registered|exists/i.test(error.message)?'Esse e-mail já tem senha. Use "Já tenho senha: entrar" ou "Esqueci a senha".':'Não foi possível criar: '+error.message;return}if(data.session)return location.reload();$('lMsg').textContent='Pronto! Enviamos um e-mail de confirmação para '+em+'. Abra, toque no link e depois entre aqui com sua senha.';return}
  $('lMsg').textContent='Entrando…';const{error}=await sb.auth.signInWithPassword({email:em,password:pw});if(error){$('lMsg').textContent=/confirm/i.test(error.message)?'Confirme seu e-mail primeiro (veja a caixa de entrada do Gmail).':'E-mail ou senha incorretos.';return}location.reload()});
$('bGoogle').onclick=()=>sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});
$('bSair').onclick=async()=>{if(nFila()&&!(await envia())&&!confirm('Ainda falta enviar visitas deste celular. Elas ficam guardadas aqui e só vão para o CRM quando você entrar de novo. Sair mesmo assim?'))return;if(sb)await sb.auth.signOut();try{localStorage.removeItem(LS);localStorage.removeItem(LB)}catch(e){}location.reload()};
// Waze: abre direto o aplicativo instalado (Android: intent do Chrome; iPhone: waze://), com o site como reserva
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="https://waze.com/ul"]');if(!a)return;const ua=navigator.userAgent,qs=a.href.split('?')[1]||'';
  if(/Android/i.test(ua)){e.preventDefault();location.href='intent://?'+qs+'#Intent;scheme=waze;package=com.waze;S.browser_fallback_url='+encodeURIComponent(a.href)+';end'}
  else if(/iPhone|iPad|iPod/i.test(ua)){e.preventDefault();const t=setTimeout(()=>{location.href=a.href},1600);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(t)},{once:true});location.href='waze://?'+qs}},true);
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
window.AGUIAR_APP={get clientes(){return clientes},get cfg(){return cfg},store,render,toast,parseDias,parseLoc,diasDesde};
iniciar();

// ---------- impressão do pedido (impressora térmica 58 mm)
const IMPW=32;
const semAc=t=>String(t??'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\x20-\x7E]/g,'');
const brlP=v=>'R$ '+(+v||0).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const lr=(a,b)=>{a=semAc(a);b=semAc(b);const n=IMPW-b.length-1;return(a.length>n?a.slice(0,n):a).padEnd(n,' ')+' '+b};
const quebra=t=>{t=semAc(t);const o=[];let l='';t.split(/\s+/).forEach(w=>{if((l+' '+w).trim().length>IMPW){if(l)o.push(l);l=w.slice(0,IMPW)}else l=(l+' '+w).trim()});if(l)o.push(l);return o};
const centro=t=>{t=semAc(t).slice(0,IMPW);return' '.repeat(Math.max(0,Math.floor((IMPW-t.length)/2)))+t};
let impAtual=null,impCli=null;
function pedidoLinhas(cid){
  const c=clientes.find(x=>x.id===cid),r=dia.res[cid];if(!c||!r)return null;
  const T='-'.repeat(IMPW),L=[];
  const nomeEmp=empresa.nome_comercial||empresa.nome_fantasia_receita||'Aguiar Representacoes';
  L.push({t:centro(nomeEmp),b:1});
  if(empresa.cnpj)L.push({t:centro('CNPJ '+empresa.cnpj)});
  if(empresa.cidade)L.push({t:centro([empresa.cidade,empresa.uf].filter(Boolean).join('/'))});
  L.push({t:T},{t:centro('PEDIDO DE VENDA'),b:1},{t:lr(fmtData(dataReg),r.h||'')},{t:T});
  quebra('Cliente: '+c.nome).forEach(t=>L.push({t}));
  if(c.cnpj||c.doc)L.push({t:semAc('CNPJ/CPF: '+(c.cnpj||c.doc))});
  quebra([c.end,c.bairro,c.cidade].filter(Boolean).join(' - ')).forEach(t=>L.push({t}));
  L.push({t:T});
  const its=r.it||[];let tab=0;
  its.forEach(i=>{quebra(i.q+' x '+i.n).forEach(t=>L.push({t}));L.push({t:lr('  '+brlP(i.pu)+' cada',brlP(i.q*i.pu))});const de=i.pt>i.pu;if(de){L.push({t:semAc('  (tabela '+brlP(i.pt)+')')})}tab+=i.q*(de?i.pt:i.pu)});
  if(!its.length)L.push({t:'Venda sem itens detalhados'});
  L.push({t:T});
  const desc=Math.round((tab-(+r.v||0))*100)/100;if(r.aj&&desc>=0.01){L.push({t:lr('Valor de tabela',brlP(tab))});L.push({t:lr('Desconto','- '+brlP(desc))})}
  L.push({t:lr('TOTAL',brlP(r.v)),b:1});
  const fp=FNOME[r.f]||r.f||'';
  if(fp){let t='Pagamento: '+fp;if(comPrazo(r.f)&&r.pz!=null){const d=new Date(dataReg+'T12:00:00');d.setDate(d.getDate()+(+r.pz));t+=' venc. '+d.toLocaleDateString('pt-BR')}quebra(t).forEach(t=>L.push({t}))}
  ((dia.receb||{})[cid]||[]).forEach(x=>L.push({t:lr('Pago conta anterior',brlP(x.v))},{t:semAc('  ('+(FREC[x.f]||x.f)+')')}));
  L.push({t:semAc('Nota fiscal: '+(c.semNota?'nao':'sim, sera emitida'))});
  const ou=(r.obs||'').split(' · ').filter(x=>!/^(Desconto|Acréscimo) de /.test(x)).join(' · ');
  if(ou)quebra('Obs: '+ou).forEach(t=>L.push({t}));
  L.push({t:''},{t:''},{t:'_'.repeat(IMPW)},{t:centro('Assinatura do cliente')},{t:''},{t:centro('Obrigado pela preferencia!')});
  return L;
}
function escpos(L){
  const b=[0x1B,0x40,0x1B,0x74,0x00];
  L.forEach(l=>{b.push(0x1B,0x45,l.b?1:0);for(const ch of l.t)b.push(ch.charCodeAt(0)&0x7F);b.push(0x0A)});
  b.push(0x1B,0x45,0,0x1B,0x64,4,0x1D,0x56,0x42,0x00);
  return new Uint8Array(b);
}
const impModo=()=>{try{return localStorage.getItem('aguiar-impmodo')||''}catch(e){return''}};
function marcaImpModo(){const m=impModo();$('impBt').textContent=m==='rawbt'?'Imprimir pedido (app RawBT)':'Imprimir pedido (Bluetooth)';$('impRaw').hidden=m==='rawbt';$('impBt2').hidden=m!=='rawbt'}
function abrirImp(cid){
  const L=pedidoLinhas(cid);if(!L)return;impAtual=L;impCli=clientes.find(c=>c.id===cid)||prospects.find(c=>c.id===cid)||null;$('impZap').hidden=!(impCli&&telZap(impCli.tel));
  $('impPre').textContent=L.map(l=>l.t).join('\n');$('impMsg').textContent='';
  $('impBt').disabled=false;marcaImpModo();
  try{$('dImp').showModal()}catch(e){}
}
const BLE_SV=['000018f0-0000-1000-8000-00805f9b34fb','e7810a71-73ae-499d-8c15-faa9aef0c3f2','49535343-fe7d-4ae5-8fa9-9fafd205e455','0000ff00-0000-1000-8000-00805f9b34fb','0000fee7-0000-1000-8000-00805f9b34fb','0000ae30-0000-1000-8000-00805f9b34fb','0000ffe0-0000-1000-8000-00805f9b34fb','0000ff10-0000-1000-8000-00805f9b34fb'];
let impDev=null,impCh=null;
async function bleCh(){
  if(impCh&&impDev&&impDev.gatt.connected)return impCh;
  if(!impDev&&navigator.bluetooth.getDevices){try{const ds=await navigator.bluetooth.getDevices();impDev=ds.find(d=>d.id===localStorage.getItem('aguiar-imp'))||null}catch(e){}}
  if(impDev){try{await impDev.gatt.connect()}catch(e){impDev=null}}
  if(!impDev){impDev=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:BLE_SV});try{localStorage.setItem('aguiar-imp',impDev.id)}catch(e){}}
  const srv=impDev.gatt.connected?impDev.gatt:await impDev.gatt.connect();
  for(const u of BLE_SV){let sv;try{sv=await srv.getPrimaryService(u)}catch(e){continue}
    const cs=await sv.getCharacteristics();const ch=cs.find(x=>x.properties.writeWithoutResponse||x.properties.write);if(ch){impCh=ch;return ch}}
  throw Object.assign(new Error('sem-servico'),{code:'sem-servico'});
}
async function bleEnvia(ch,bytes,tam){
  for(let i=0;i<bytes.length;i+=tam){const part=bytes.slice(i,i+tam);
    if(ch.properties.writeWithoutResponse&&ch.writeValueWithoutResponse)await ch.writeValueWithoutResponse(part);else await ch.writeValue(part);
    await new Promise(r=>setTimeout(r,25))}
}
$('impBt').onclick=()=>impModo()==='rawbt'?imprimeRaw(impAtual,$('impMsg')):imprimeBle(impAtual,$('impMsg'),$('impBt'));
$('impBt2').onclick=()=>imprimeBle(impAtual,$('impMsg'),$('impBt2'));
async function imprimeBle(L,m,bt){
  if(!L)return;
  if(!navigator.bluetooth){m.innerHTML='Este celular não deixa o app falar direto com a impressora (precisa ser o <b>Chrome no Android</b>). Use o <b>app RawBT</b>: veja o passo a passo abaixo.';return}
  bt.disabled=true;m.textContent='Conectando na impressora… Se aparecer uma lista, toque no nome da impressora e em Parear.';
  try{const ch=await bleCh();m.textContent='Imprimindo…';const by=escpos(L);
    try{await bleEnvia(ch,by,100)}catch(e){await bleEnvia(ch,by,20)}
    m.textContent='Enviado para a impressora.';toast('Enviado para a impressora.');try{localStorage.setItem('aguiar-impmodo','ble')}catch(x){}}
  catch(e){impCh=null;
    if(e&&e.name==='NotFoundError')m.innerHTML='A impressora não apareceu na lista (ou nenhuma foi escolhida). Se ela estava ligada e não apareceu, ela usa o Bluetooth comum: use o <b>app RawBT</b> (passo a passo abaixo).';
    else if(e&&e.code==='sem-servico'){impDev=null;try{localStorage.removeItem('aguiar-imp')}catch(x){}m.innerHTML='Essa impressora usa o Bluetooth comum, que o navegador não acessa direto. Use o botão <b>Imprimir pelo app RawBT</b> (instale o RawBT na Play Store e pareie a impressora nele uma vez).'}
    else m.textContent='Não consegui imprimir: '+((e&&e.message)||e)+'. Confira se a impressora está ligada e perto do celular.'}
  finally{bt.disabled=false}
}
function imprimeRaw(L,m){if(!L)return;const by=escpos(L);let s='';by.forEach(x=>s+=String.fromCharCode(x));
  try{localStorage.setItem('aguiar-impmodo','rawbt')}catch(e){}
  location.href='intent:base64,'+btoa(s)+'#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;S.browser_fallback_url='+encodeURIComponent('https://play.google.com/store/apps/details?id=ru.a402d.rawbtprinter')+';end;';
  m.innerHTML='Abrindo o app RawBT… Se abrir a Play Store, instale o RawBT, pareie a impressora nele uma vez e tente de novo.'}
$('impRaw').onclick=()=>imprimeRaw(impAtual,$('impMsg'));
// teste em Ajustes
const linhasTeste=()=>[{t:centro('Aguiar Representacoes'),b:1},{t:centro('TESTE DE IMPRESSORA')},{t:'-'.repeat(IMPW)},{t:'Se voce esta lendo isto,'},{t:'a impressora esta funcionando.'},{t:lr('Data',fmtData(hoje())+' '+hora())},{t:''}];
$('tImpBle').onclick=()=>imprimeBle(linhasTeste(),$('tImpMsg'),$('tImpBle'));
$('tImpRaw').onclick=()=>imprimeRaw(linhasTeste(),$('tImpMsg'));
$('impZap').onclick=()=>{if(impAtual&&impCli)abreZap(impCli.tel,impCli.nome,{x:impAtual.map(l=>l.t).filter(t=>!/^_+$/.test(t)&&!/Assinatura do cliente/.test(t)).map(t=>t.trim()).join('\n').trim()})};
$('impShare').onclick=async()=>{if(!impAtual)return;const t=impAtual.map(l=>l.t).join('\n');
  if(navigator.share){try{await navigator.share({title:'Pedido',text:t});return}catch(e){if(e&&e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(t);$('impMsg').textContent='Pedido copiado. Cole no app da impressora.'}catch(e){$('impMsg').textContent='Não consegui copiar.'}};
$('impFech').onclick=()=>$('dImp').close();
}