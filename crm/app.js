{
'use strict';
// ================= base =================
const PID='rnkbibcxpojvisygxqnp', SRV='Supabase';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const isoD=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const hoje=()=>isoD(new Date());
const addDias=(iso,n)=>{const[y,m,d]=iso.split('-').map(Number);return isoD(new Date(y,m-1,d+n))};
const addMes=(iso,n)=>{const[y,m,d]=iso.split('-').map(Number);const x=new Date(y,m-1+n,1);const ult=new Date(x.getFullYear(),x.getMonth()+1,0).getDate();x.setDate(Math.min(d,ult));return isoD(x)};
const diasEntre=(a,b)=>{if(!a||!b)return null;const p=s=>{const[y,m,d]=s.slice(0,10).split('-').map(Number);return new Date(y,m-1,d)};return Math.round((p(b)-p(a))/864e5)};
const fd=iso=>iso?iso.slice(0,10).split('-').reverse().join('/'):'';
const nd=n=>n+(Math.abs(n)===1?' dia':' dias');
const fdc=iso=>iso?iso.slice(8,10)+'/'+iso.slice(5,7):'';
const brl=v=>'R$ '+(+v||0).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const brlK=v=>{v=+v||0;return Math.abs(v)>=10000?'R$ '+(v/1000).toFixed(1).replace('.',',')+' mil':brl(v)};
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const num=v=>{const n=parseFloat(String(v??'').replace(/\./g,'').replace(',','.'));return isFinite(n)?n:null};
const numIn=v=>{const s=String(v??'').trim();if(!s)return null;const n=s.includes(',')?num(s):parseFloat(s);return isFinite(n)?n:null};
const tel=t=>String(t||'').replace(/\D/g,'').replace(/^0/,'');
// Botão que abre a conversa do cliente no Atendimento, pelo número da Aguiar (nunca o WhatsApp de quem está usando). m = aviso ou promoção da Meta, se já passou de 24 h
const zapBt=(t,nome,rot,cls,m)=>tel(t)?`<button type="button" class="btn ${cls}" data-zap="${esc(tel(t))}" data-zn="${esc(nome||'')}"${m?` data-zm="${m}"`:''}${/^</.test(rot)?' aria-label="Conversar no WhatsApp da Aguiar" title="Conversar no WhatsApp da Aguiar"':''}>${rot}</button>`:'';
let tt;function toast(m,ms=3500){const t=$('toast');t.textContent=m;t.style.display='block';clearTimeout(tt);tt=setTimeout(()=>t.style.display='none',ms)}

// ================= dados (Supabase pelo conector do Claude) =================
let mcp=null;
const L=v=>v===null||v===undefined||v===''?'null':typeof v==='number'?(isFinite(v)?String(v):'null'):typeof v==='boolean'?String(v):"'"+String(v).replace(/'/g,"''")+"'";
const J=o=>L(JSON.stringify(o))+'::jsonb';
function unwrap(p){
  let t=p;
  if(t&&typeof t==='object'){if('result' in t)t=t.result;else if(Array.isArray(t.content))t=t.content.map(c=>c.text||'').join('');else return t}
  t=String(t??'');
  if(/^\s*\{\s*"result"/.test(t)){try{t=JSON.parse(t).result}catch(e){}}
  const fim=t.lastIndexOf('</untrusted-data-');
  if(fim<0){const tt=t.trim();if(tt.startsWith('[')||tt.startsWith('{'))return JSON.parse(tt);throw new Error(t.slice(0,300))}
  const tag=t.slice(fim+2,t.indexOf('>',fim));const ini=t.lastIndexOf('<'+tag+'>',fim);
  const corpo=t.slice(ini+tag.length+2,fim).trim();
  return JSON.parse(corpo||'[]');
}
// App próprio (fora do claude.ai): entra com e-mail e senha e fala com o banco pela função crm_sql
let sb=null;const APP=!window.claude;
async function sql(q){
  if(sb){
    const{data,error}=await sb.rpc('crm_sql',{q});
    if(error){const m=String(error.message||'');const e=new Error(m);
      e.code=/acesso negado/i.test(m)||error.code==='42501'?'sem_acesso':/JWT|token|session/i.test(m)||error.code==='PGRST301'?'sessao':'tool_error';
      if(/fetch|network|Failed/i.test(m))e.code='rede';throw e}
    return Array.isArray(data)?data:[];
  }
  if(!mcp)throw new Error('sem conexão');
  const r=await mcp.callTool(SRV,'execute_sql',{project_id:PID,query:q},{cache:false});
  return unwrap(r.payload??r);
}
const one=async q=>{const r=await sql(q);return r&&r[0]?r[0]:null};
function errMsg(e){
  const c=e&&e.code;
  if(c==='sem_acesso')return'Este e-mail não está na lista de usuários autorizados da Aguiar.';
  if(c==='sessao')return'Sua sessão expirou. Entre de novo com e-mail e senha.';
  if(c==='rede')return'Sem internet agora. Confira a conexão e tente de novo.';
  if(c==='needs_reauth')return'A conexão com o Supabase expirou. Reconecte em claude.ai, Configurações, Conectores.';
  if(c==='server_not_connected')return'O conector Supabase não está ligado nesta conta. Adicione em claude.ai, Configurações, Conectores.';
  if(c==='not_in_manifest'||c==='approval_required'||c==='consent_required')return'O CRM precisa da sua permissão para usar o conector Supabase. Toque em "Tentar de novo" e escolha Permitir no aviso que aparecer.';
  if(c==='response_too_large')return'Os dados vieram grandes demais para esta página.';
  if(c==='capability_disabled'||c==='not_granted'||c==='capability_removed')return'Esta visualização não permite usar conectores. Abra o CRM pela lista de Artefatos no claude.ai.';
  if(c==='blocked_by_policy')return'O conector Supabase não está disponível para esta página.';
  if(c==='held_export')return e.message||'Os conectores não funcionam nesta visualização.';
  if(c==='tool_error')return'O banco recusou a operação: '+String(e.message||'').slice(0,200);
  return'Não foi possível falar com o banco agora'+(e&&e.message?' ('+String(e.message).slice(0,160)+')':'')+'.';
}

function demoData(){const h=new Date(),iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');const ago=n=>{const d=new Date();d.setDate(d.getDate()-n);return iso(d)};
const bai=['Siqueira Campos','Centro','Getúlio Vargas','Santa Maria','Castelo Branco','Industrial'];
const cli=[];for(let i=1;i<=40;i++)cli.push({id:'vm'+i,cod:i,nome:['Mercadinho','Mercearia','Bomboniere','Padaria'][i%4]+' '+['São José','Boa Vista','Dois Irmãos','Central','Bom Preço'][i%5]+' '+i,bairro:bai[i%6],cidade:'Aracaju',tel:'7999'+(100000+i),status:i%9===0?'inativo':'ativo',ultVenda:ago((i*7)%120),ultValor:50+i*11,dias:[1+i%5]});
const dist=[{id:'d1',nome:'Distribuidora Doce Sergipe',situacao:'parceiro',comissao_pct:5,prazo_pagamento_dias:28,pedido_minimo:300,cidade:'Aracaju'},{id:'d2',nome:'Florestal Alimentos',situacao:'oportunidade',linha:'Balas, pirulitos, chocolates',site:'https://florestal.com.br/representante-comercial/',fonte:'Pesquisa dez/2026'},{id:'d3',nome:'Docile',situacao:'contato',linha:'Gelatinas e marshmallow'}];
const prod=[{id:'p1',nome:'Pirulito Pop 50un',unidade:'cx',preco:18.9,custo:13,estoque:2,ativo:true,no_site:true,distribuidor_id:'d1',categoria:'Pirulitos'},{id:'p2',nome:'Bala de goma 1kg',unidade:'pct',preco:24.5,custo:17,ativo:true,no_site:true,distribuidor_id:'d1',categoria:'Gomas e gelatinas'}];
const ped=[];let n=1;for(let m=0;m<6;m++)for(let k=0;k<6+m;k++){const d=new Date();d.setMonth(d.getMonth()-m);d.setDate(1+((k*4)%26));if(d>h)continue;ped.push({id:'o'+n,numero:n++,cliente_id:'vm'+(1+(k*3+m)%40),distribuidor_id:k%2?'d1':null,data:iso(d),status:'entregue',origem:k%3?'crm':'rota',total:120+k*35+m*20,desconto:0})}
const fin=[];ped.slice(0,14).forEach((p,i)=>fin.push({id:'f'+i,tipo:'receber',descricao:'Pedido de cliente',cliente_id:p.cliente_id,pedido_id:p.id,valor:p.total,vencimento:ago(10-i*3),pago_em:i%4===0?ago(1):null,forma:'Boleto'}));
fin.push({id:'g1',tipo:'pagar',descricao:'Gasolina',categoria:'Combustível',valor:280,vencimento:ago(-3)},{id:'g2',tipo:'pagar',descricao:'Telefone',categoria:'Telefone/internet',valor:60,vencimento:ago(-12)});
const pro=[{id:'x1',nome:'Supermercado São Miguel',tipo:'Supermercado',bairro:'Siqueira Campos',status:'novo'},{id:'x2',nome:'Bomboniere Alegria',tipo:'Bomboniere',bairro:'Centro',status:'interessado',etapa:'proposta',prox:'levar amostras'},{id:'x3',nome:'Cantina Escola Modelo',tipo:'Escola/cantina',status:'interessado'}];
const tar=[{id:'t1',titulo:'Levar amostras de pirulito',cliente_id:'vm3',vence_em:ago(0),prioridade:'alta',feita:false},{id:'t2',titulo:'Levar tabela nova',vence_em:ago(-2),prioridade:'normal',feita:false}];
const vis=[{id:'v1',cliente_id:'vm3',data:ago(0),hora:'10:52',resultado:'sem_venda'},{id:'v2',cliente_id:'vm3',data:ago(7),hora:'09:10',resultado:'venda',valor:150}];
const contas=[{id:'k1',nome:'Dinheiro em mãos',tipo:'dinheiro',formas:['Dinheiro'],saldo_inicial:0,saldo_inicial_em:ago(30),ativo:true,ordem:1},{id:'k2',nome:'Caixa',tipo:'banco',formas:[],saldo_inicial:1800,saldo_inicial_em:ago(30),ativo:true,ordem:2},{id:'k3',nome:'SumUp',tipo:'maquininha',formas:['Cartão'],saldo_inicial:900,saldo_inicial_em:ago(30),integracao:'sumup',ativo:true,ordem:3},{id:'k4',nome:'Mercado Pago',tipo:'online',formas:[],saldo_inicial:0,saldo_inicial_em:ago(30),integracao:'mercadopago',ativo:true,ordem:4},{id:'k5',nome:'Banco Inter',tipo:'banco',formas:['Pix','Boleto','Transferência'],saldo_inicial:3200,saldo_inicial_em:ago(30),integracao:'inter',ativo:true,ordem:5}];
fin.forEach((f,i)=>{if(f.pago_em)f.conta_id=['k1','k3','k5'][i%3]});
fin.push({id:'g3',tipo:'pagar',descricao:'Compra de mercadoria',categoria:'Compra de mercadoria',valor:2400,vencimento:ago(-20)});
const transf=[{id:'t1',de_conta:'k1',para_conta:'k2',valor:300,data:ago(2),obs:'depósito'}];
ped.filter(p=>p.origem==='rota').forEach(p=>{fin.forEach(f=>{if(f.pedido_id===p.id)f.pedido_id=null})});
const itens=ped.map((p,i)=>({p:p.id,pr:i%3===0?null:prod[i%2].id,d:i%3===0?'Doce de leite (sem custo)':prod[i%2].nome,q:Math.max(1,Math.round(p.total/prod[i%2].preco)),v:+p.total}));
fin.push({id:'pf1',tipo:'pagar',descricao:'Pedido ao fornecedor · Pirulito Pop · 12 caixas',categoria:'Compra de mercadoria',valor:250,vencimento:ago(-3),obs:'estoque-pedido:'+JSON.stringify({p:'p1',q:12,u:'caixa',em:ago(1),chega:ago(-3),cu:20,ce:240})});
fin.push(...[1,2,3].map(k=>({id:'pd'+k,tipo:'pagar',descricao:'Pedido ao fornecedor · Bala Goma · 30 pct',categoria:'Compra de mercadoria',parcela:k+'/3',valor:120,vencimento:ago(-20-7*k),pago_em:k===1?ago(0):null,valor_pago:k===1?120:null,obs:'estoque-pedido:'+JSON.stringify({g:'gdemo',p:'p2',q:30,u:'pct',em:ago(2),chega:ago(-2),cu:12,ce:360,pg:'dup'})})));
fin.push({id:'g4',tipo:'pagar',descricao:'Taxas da maquininha',categoria:'Taxas da maquininha',valor:45,vencimento:ago(2)},{id:'g5',tipo:'pagar',descricao:'Retirada para casa · Contas fixas da casa · conta de luz e farmácia',categoria:'Pró-labore',valor:150,vencimento:ago(1),pago_em:ago(1),valor_pago:150});
const compras=[{id:'nf1',distribuidor_id:'d1',fornecedor_nome:'Distribuidora Doce Sergipe',numero:'1842',serie:'1',entrada:ago(3),emissao:ago(4),origem:'xml',valor_produtos:780,frete:20,desconto:0,icms:93.6,icms_st:42,ipi:0,total:842,itens:[{n:1,produto_id:'p1',descricao:'PIRULITO POP CX 6X50UN',codigo_forn:'PP50',ncm:'17049020',unidade_nf:'CX',qtd_nf:5,fator:6,qtd:30,valor_total:420,icms:50.4,icms_st:24,ipi:0,custo_unit:15.13,entrou:true},{n:2,produto_id:'p2',descricao:'BALA GOMA 1KG',codigo_forn:'BG1',unidade_nf:'PCT',qtd_nf:20,fator:1,qtd:20,valor_total:360,icms:43.2,icms_st:18,ipi:0,custo_unit:19.4,entrou:true}]}];
fin.push({id:'g6',tipo:'pagar',descricao:'Nota nº 1842 · Distribuidora Doce Sergipe',categoria:'Compra de mercadoria',distribuidor_id:'d1',parcela:'1/1',valor:842,vencimento:ago(-25),obs:'compra:nf1'});
return {cli,pro,dist,prod,ped,fin,tar,int:[],vis,contas,transf,itens,meta:{padrao:2500},fincfg:{margem_media:30,prolabore:{valor:3000},limites:{'Alimentação':300,'Combustível':800,'Manutenção do carro':500}},compras,ccfg:{},avar:{
  a1:{p:'p1',q:2,un:'emb',te:2,cu:15.13,v:30.26,em:ago(0),mot:'Quebrado ou amassado',compra:'nf1',d:'d1',st:'pend'},
  a2:{p:'p2',q:3,un:'emb',te:0,cu:19.4,v:58.2,em:ago(0),mot:'Embalagem aberta ou rasgada',obs:'Caixa de baixo',compra:'nf1',d:'d1',st:'desconto',res:{em:ago(0),desc:40}}}};
}
let DEMO=false;
let S={cli:[],pro:[],dist:[],prod:[],ped:[],fin:[],tar:[],int:[],vis:[],contas:[],transf:[],itens:[],meta:{},fincfg:{},compras:[],ccfg:{},avar:{},nfant:{}},carregado=null;
const Q={
  cli:"select coalesce(json_agg(data||jsonb_build_object('id',id)),'[]') x from clientes",
  pro:"select coalesce(json_agg(data||jsonb_build_object('id',id)),'[]') x from prospects",
  dist:"select coalesce(json_agg(d order by nome),'[]') x from crm_distribuidores d",
  prod:"select coalesce(json_agg(p order by nome),'[]') x from crm_produtos p",
  ped:"select coalesce(json_agg(p order by data desc, numero desc),'[]') x from crm_pedidos p",
  fin:"select coalesce(json_agg(f order by vencimento),'[]') x from crm_financeiro f",
  tar:"select coalesce(json_agg(t order by feita, vence_em nulls last),'[]') x from crm_tarefas t",
  int:"select coalesce(json_agg(i),'[]') x from (select * from crm_interacoes order by quando desc limit 800) i",
  contas:"select coalesce(json_agg(c order by ordem),'[]') x from crm_contas c",
  transf:"select coalesce(json_agg(t order by data desc, criado_em desc),'[]') x from crm_transferencias t",
  vis:"select coalesce(json_agg(v),'[]') x from (select * from crm_visitas where resultado is distinct from 'nao_vis' order by data desc, hora desc limit 3000) v",
  itens:"select coalesce(json_agg(json_build_object('p',pedido_id,'pr',produto_id,'d',descricao,'q',qtd,'v',subtotal)),'[]') x from crm_pedido_itens",
  fincfg:"select coalesce((select data from config where id='financeiro'),'{}'::jsonb) x",
  geral:"select coalesce((select data from config where id='geral'),'{}'::jsonb) x",
  empresa:"select coalesce((select data from config where id='empresa'),'{}'::jsonb) x",
  meta:"select coalesce((select data from config where id='metas'),'{}'::jsonb) x",
  compras:"select coalesce(json_agg((to_jsonb(c)-'xml')||jsonb_build_object('itens',coalesce((select json_agg(i order by i.n) from crm_compra_itens i where i.compra_id=c.id),'[]'::json)) order by c.entrada desc, c.criado_em desc),'[]') x from crm_compras c",
  ccfg:"select coalesce((select data from config where id='compras'),'{}'::jsonb) x",
  avar:"select coalesce((select data from config where id='avarias'),'{}'::jsonb) x",
  nfant:"select coalesce((select data from config where id='notas_antigas'),'{}'::jsonb) x"
};
async function lerComRetry(q){
  try{return await one(q)}catch(e){if(e&&e.retryable){await new Promise(r=>setTimeout(r,Math.min(e.retryAfterMs||1500,8000)+Math.random()*500));return await one(q)}throw e}
}
async function carregar(keys){
  keys=keys||Object.keys(Q);
  let dados;
  if(DEMO){const d=demoData();dados={};keys.forEach(k=>dados[k]=d[k]??[])}
  else{const r=await lerComRetry(`select json_build_object(${keys.map(k=>`'${k}',(${Q[k]})`).join(',')}) x`);dados=(r&&r.x)||{}}
  keys.forEach(k=>S[k]=dados[k]||[]);
  S.cli.sort((a,b)=>String(a.nome).localeCompare(String(b.nome)));
  carregado=new Date();
  $('status').textContent=(DEMO?'Dados de exemplo · nada é salvo':'Atualizado às '+pad(carregado.getHours())+':'+pad(carregado.getMinutes()));
}
async function salvar(q,keys,msg){
  if(DEMO){toast('Modo de exemplo: nada foi salvo. Conecte ao banco para salvar de verdade.',4500);throw {code:'demo'}}
  try{const r=await sql(q);await carregar(keys);render();if(msg)toast(msg);return r}
  catch(e){toast(errMsg(e),6000);throw e}
}
function ins(t,o,ret='id'){const k=Object.keys(o);return`insert into ${t}(${k.join(',')}) values(${k.map(x=>L(o[x])).join(',')}) returning ${ret}`}
function upd(t,id,o){return`update ${t} set ${Object.keys(o).map(x=>x+'='+L(o[x])).join(',')} where id=${L(id)}`}

// ================= derivados =================
const cliPor=id=>S.cli.find(c=>c.id===id);
const distPor=id=>S.dist.find(d=>d.id===id);
const nomeCli=id=>{const c=cliPor(id);if(c)return c.nome;const p=S.pro.find(x=>x.id===id);return p?p.nome:'—'};
const vendaOk=p=>p.status==='confirmado'||p.status==='entregue';
const aberto=f=>!f.pago_em;
const vencido=f=>aberto(f)&&f.vencimento<hoje();
const ultCompra=c=>c.ultVenda||null;
const diasSem=c=>c.ultVenda?diasEntre(c.ultVenda,hoje()):null;
function faixa(c){
  if(c.status==='inativo')return'inativo';
  const d=diasSem(c);
  if(d===null)return'sem';
  if(d>60)return'risco';
  return'ok';
}
const ETAPAS=[['novo','Novo'],['contato','Primeiro contato'],['interessado','Interessado'],['proposta','Proposta enviada'],['cliente','Virou cliente'],['sem_interesse','Sem interesse']];
const etapa=p=>p.etapa||(p.status==='interessado'?'interessado':p.status==='cliente'?'cliente':p.status==='sem_interesse'?'sem_interesse':'novo');
const statusRota=e=>e==='cliente'?'cliente':e==='sem_interesse'?'sem_interesse':(e==='interessado'||e==='proposta')?'interessado':'novo';
const SIT=[['parceiro','Parceiro ativo'],['oportunidade','Oportunidade'],['contato','Em contato'],['negociando','Negociando'],['descartado','Descartado']];
const STP={orcamento:'Orçamento',confirmado:'Confirmado',entregue:'Entregue',cancelado:'Cancelado'};
const ORI={crm:'CRM',rota:'App Rota',site:'Site'};
const RES={venda:'Venda',sem_venda:'Sem venda',fechado:'Fechado/ausente',pulou:'Pulou',prosp:'Prospecção',nao_vis:'Não visitado'};
const FORMAS=['Pix','Dinheiro','Boleto','Cartão','Transferência','A prazo (fiado)'];
const CAT_PAGAR=['Combustível','Manutenção do carro','Alimentação','Compra de mercadoria','Taxas da maquininha','Aluguel','Telefone/internet','Impostos','Pró-labore','Retirada pessoal','Outros'];

// ================= navegação =================
let zapUrl=null;const zapLe=()=>{const m=/^#zap=(.+)/.exec(location.hash);if(!m)return false;try{zapUrl=JSON.parse(decodeURIComponent(m[1]))}catch(e){}try{history.replaceState(null,'',location.pathname+'#atend')}catch(e){}return true};zapLe();
let view=(location.hash||'').slice(1)||'painel';
const VIEWS=['atend','painel','clientes','funil','dist','pedidos','produtos','compras','fin','cobr','tarefas','dez'];
if(!VIEWS.includes(view))view='painel';
document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>irPara(b.dataset.v)));
// busca geral
{const gi=$('gBusca'),gr=$('gRes');const norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 gi.addEventListener('input',()=>{const q=norm(gi.value.trim());if(q.length<2){gr.hidden=true;return}
  const cs=S.cli.filter(c=>norm([c.nome,c.bairro,c.cod,c.cnpj].join(' ')).includes(q)).slice(0,6).map(c=>({t:c.nome,s:'Cliente · '+(c.bairro||''),f:()=>fichaCliente(c.id)}));
  const ps=S.pro.filter(p=>norm([p.nome,p.bairro].join(' ')).includes(q)).slice(0,3).map(p=>({t:p.nome,s:'Novo cadastro · '+(p.bairro||''),f:()=>dlgProspect(p)}));
  const pd=S.ped.filter(p=>('#'+p.numero)===q||String(p.numero)===q).slice(0,3).map(p=>({t:'Pedido #'+p.numero,s:nomeCli(p.cliente_id)+' · '+brl(p.total),f:()=>dlgPedido(p)}));
  const pr=S.prod.filter(p=>norm([p.nome,p.codigo].join(' ')).includes(q)).slice(0,3).map(p=>({t:p.nome,s:'Produto · '+brl(p.preco),f:()=>dlgProd(p)}));
  const r=[...pd,...cs,...ps,...pr];gr._r=r;
  gr.innerHTML=r.length?r.map((x,i)=>`<button data-i="${i}">${esc(x.t)}<div class="sub">${esc(x.s)}</div></button>`).join(''):'<div class="sub" style="padding:12px 14px">Nada encontrado.</div>';gr.hidden=false;
  gr.querySelectorAll('button').forEach(b=>b.onclick=()=>{gr.hidden=true;gi.value='';r[+b.dataset.i].f()});
 });
 gi.addEventListener('keydown',e=>{if(e.key==='Enter'&&gr._r&&gr._r[0]){gr.hidden=true;gi.value='';gr._r[0].f()}if(e.key==='Escape'){gr.hidden=true}});
 document.addEventListener('click',e=>{if(!e.target.closest('.srch'))gr.hidden=true});

}
const TIT={atend:'Atendimento',painel:'Visão geral',clientes:'Carteira de clientes',funil:'Novos cadastros',dist:'Distribuidores',pedidos:'Pedidos',produtos:'Produtos',compras:'Notas de entrada',fin:'Financeiro',cobr:'Cobranças',tarefas:'Agenda',dez:'Dezembro'};
const DESC={dez:'O que foi lançado antes de o sistema começar para valer. Fica guardado para consulta.',atend:'Conversas do WhatsApp da Aguiar: responda os clientes direto daqui. Pedidos continuam pelo site.',compras:'Mercadoria que chegou dos fornecedores: estoque, custo e impostos de cada nota.',painel:'Como estão as vendas, a meta do mês e o dinheiro. Escolha o período e baixe o relatório.',clientes:'Comércios que já compram da Aguiar. Mesma lista do app Rota.',funil:'Comércios que ainda não compram: oportunidades de novos clientes.',dist:'Fornecedores de quem a Aguiar compra, e novas marcas para representar.',pedidos:'Todas as vendas: as registradas no app Rota, as digitadas aqui e, depois, as do site.',produtos:'Catálogo da Aguiar. É daqui que o site vai puxar os produtos.',fin:'Onde está o dinheiro, o que entra e sai nas próximas semanas, despesas.',cobr:'Clientes que estão devendo: quem cobrar, quanto e há quanto tempo.',tarefas:'Lembretes do Aguiar: visitas, ligações, amostras, retornos.'};
function irPara(v){view=v;WA.cfgOn=false;try{history.replaceState(null,'','#'+v)}catch(e){location.hash=v}render();window.scrollTo(0,0)}
function render(){
  document.body.classList.toggle('wz-on',view==='atend');document.querySelector('meta[name=theme-color]').content=view==='atend'?'#FFFFFF':'#081A3C';waAltura();
  $('pgTit').textContent=TIT[view]||'';$('pgDesc').textContent=DESC[view]||'';
  document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.v===view)));
  VIEWS.forEach(v=>$('v-'+v).hidden=v!==view);
  $('dlCli').innerHTML=S.cli.map(c=>`<option value="${esc(c.nome)}${c.cod?' · '+esc(c.cod):''}">`).join('');
  ({atend:vAtend,painel:vPainel,clientes:vClientes,funil:vFunil,dist:vDist,pedidos:vPedidos,produtos:vProdutos,compras:vCompras,fin:vFin,cobr:vCobr,tarefas:vTarefas,dez:vDez})[view]();
}
const chips=(id,opts,cur)=>`<div class="chips" id="${id}">${opts.map(([v,l])=>`<button class="chip" data-v="${esc(v)}" aria-pressed="${v===cur}">${esc(l)}</button>`).join('')}</div>`;
const onChips=(id,fn)=>{const el=$(id);if(el)el.querySelectorAll('.chip').forEach(b=>b.onclick=()=>fn(b.dataset.v))};

// ================= PAINEL =================
// Início para valer (config.metas.inicio, 01/01/2027): da data em diante os números contam só dali para a frente. O que veio antes fica guardado na aba Dezembro.
const inicioV=()=>String(metaObj().inicio||'');
const corte=()=>{const i=inicioV();return i&&hoje()>=i?i:''};
function vendasMes(ym){return S.ped.filter(p=>vendaOk(p)&&String(p.data).startsWith(ym)).reduce((s,p)=>s+(+p.total||0),0)}
let gPer='mes';
function serieVendas(per){
  const h=hoje(),out=[],c=corte();const soma=(a,b)=>S.ped.filter(p=>vendaOk(p)&&p.data>=a&&p.data<=b).reduce((s,p)=>s+(+p.total||0),0);
  if(per==='dia'){for(let i=29;i>=0;i--){const d=addDias(h,-i);if(d<c)continue;out.push([fdc(d),soma(d,d)])}}
  else if(per==='sem'){for(let i=11;i>=0;i--){const b=addDias(h,-i*7);let a=addDias(b,-6);if(b<c)continue;if(a<c)a=c;out.push([fdc(a),soma(a,b)])}}
  else{const[y,m]=h.split('-').map(Number);for(let i=11;i>=0;i--){const d=new Date(y,m-1-i,1),k=isoD(d).slice(0,7);if(k<c.slice(0,7))continue;out.push([MES[d.getMonth()],vendasMes(k)])}}
  if(out.length===1)out.unshift(['início',0]);
  return out;
}
function curva(pts){if(pts.length<2)return'';let d=`M${pts[0][0]},${pts[0][1]}`;for(let i=1;i<pts.length;i++){const[x0,y0]=pts[i-1],[x1,y1]=pts[i],cx=(x0+x1)/2;d+=` C${cx},${y0} ${cx},${y1} ${x1},${y1}`}return d}
function spark(vals,cor){const W=100,H=36,mx=Math.max(1,...vals),mn=Math.min(0,...vals),r=mx-mn||1;const pts=vals.map((v,i)=>[i/(Math.max(1,vals.length-1))*W,H-4-(v-mn)/r*(H-8)]);const d=curva(pts);const id='g'+Math.random().toString(36).slice(2,7);
  return`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity=".35"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${W},${H} L0,${H} Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${cor}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`}
const pct=(a,b)=>b?Math.round((a-b)/b*100):null;
const dlt=(v,txt)=>v===null?`<span class="dl">${txt&&!/^ vs\./.test(txt)?txt:'sem base de comparação'}</span>`:`<span class="dl"><span class="pill ${v>=0?'up':'down'}">${v>=0?'▲':'▼'} ${Math.abs(v)}%</span>${txt}</span>`;
const ini=n=>String(n||'?').replace(/^[\d.\s]+/,'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'?';
// ================= PAINEL: período, meta, análises e relatório =================
let dP='mes',dA='',dB='';
const MESL=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const DSEM=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const dowI=iso=>{const[y,m,d]=iso.split('-').map(Number);return new Date(y,m-1,d).getDay()};
const mesAntIni=h=>{const[y,m]=h.split('-').map(Number);return isoD(new Date(y,m-2,1))};
const temMesAnt=()=>!corte()||mesAntIni(hoje())>=corte();
function periodo(){
  const h=hoje(),c=corte();let a,b,lb,pa,pb,pl;
  if(c&&dP==='mesant'&&mesAntIni(h)<c)dP='mes';
  const ndias=(x,y)=>Math.round((new Date(y+'T12:00')-new Date(x+'T12:00'))/864e5)+1;
  if(dP==='hoje'){a=b=h;lb='hoje';pa=pb=addDias(h,-7);pl='mesmo dia da semana passada'}
  else if(dP==='7d'){a=addDias(h,-6);b=h;lb='últimos 7 dias';pb=addDias(a,-1);pa=addDias(pb,-6);pl='7 dias anteriores'}
  else if(dP==='mes'){a=h.slice(0,8)+'01';b=h;lb=MESL[+h.slice(5,7)-1];const[y,m]=h.split('-').map(Number);const pm=isoD(new Date(y,m-2,1));pa=pm;pb=pm.slice(0,8)+pad(Math.min(+h.slice(8),new Date(y,m-1,0).getDate()));pl='mesmo período de '+MESL[new Date(y,m-2,1).getMonth()]}
  else if(dP==='mesant'){const[y,m]=h.split('-').map(Number);a=isoD(new Date(y,m-2,1));b=isoD(new Date(y,m-1,0));lb=MESL[new Date(y,m-2,1).getMonth()];pa=isoD(new Date(y,m-3,1));pb=isoD(new Date(y,m-2,0));pl=MESL[new Date(y,m-3,1).getMonth()]}
  else if(dP==='ano'){a=h.slice(0,4)+'-01-01';b=h;lb=h.slice(0,4);pa=(+h.slice(0,4)-1)+'-01-01';pb=(+h.slice(0,4)-1)+h.slice(4);pl='mesmo período de '+(+h.slice(0,4)-1)}
  else{a=dA||addDias(h,-29);b=dB||h;if(a>b)[a,b]=[b,a];lb=fd(a)+' a '+fd(b);const n=ndias(a,b);pb=addDias(a,-1);pa=addDias(pb,-(n-1));pl=n+' dias anteriores'}
  if(c&&dP!=='custom'&&a<c)a=c;
  if(c&&pa<c){pa=pb='';pl=''}
  return{a,b,lb,pa,pb,pl,n:ndias(a,b)};
}
const vendasEntre=(a,b)=>S.ped.filter(p=>vendaOk(p)&&p.data>=a&&p.data<=b);
const somaT=l=>l.reduce((s,p)=>s+(+p.total||0),0);
const chaveCli=p=>p.cliente_id||('s:'+((p.contato&&(p.contato.tel||p.contato.nome))||p.id));
const nomePed=p=>p.cliente_id?nomeCli(p.cliente_id):((p.contato&&p.contato.nome)||'Cliente do site');
const bairroPed=p=>{const c=p.cliente_id&&cliPor(p.cliente_id);const b=(c&&c.bairro)||(p.contato&&p.contato.bairro)||'';return String(b).trim()||'Sem bairro'};
const metaObj=()=>(S.meta&&!Array.isArray(S.meta))?S.meta:{};
const metaDoMes=ym=>{const o=metaObj();const v=(o.meses||{})[ym]??o.padrao;return v?+v:null};
function diasUteis(ym){const[y,m]=ym.split('-').map(Number),n=new Date(y,m,0).getDate(),h=hoje();let tot=0,dec=0;for(let d=1;d<=n;d++){const iso=ym+'-'+pad(d);if(dowI(iso)===0||iso>='2026-12-26'&&(dowI(iso)===6||((S.geral||{}).feriados||{})[iso]))continue;tot++;if(iso<=h)dec++}return{tot,dec,rest:tot-dec}}
function itensDe(peds){const ids=new Set(peds.map(p=>p.id)),r={};(S.itens||[]).forEach(i=>{if(!ids.has(i.p))return;const k=i.d||'Item';(r[k]=r[k]||{q:0,v:0});r[k].q+=+i.q||0;r[k].v+=+i.v||0});return r}
function anel(p,cor){const r=52,c=2*Math.PI*r,v=Math.max(0,Math.min(1,p));return`<svg viewBox="0 0 120 120" class="anel" aria-hidden="true"><circle cx="60" cy="60" r="${r}" fill="none" stroke="rgba(160,185,255,.14)" stroke-width="11"/><circle cx="60" cy="60" r="${r}" fill="none" stroke="${cor}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${c*v} ${c}" transform="rotate(-90 60 60)"/></svg>`}
function hbars(rows,fmt,cor){const mx=Math.max(1,...rows.map(r=>r[1]));return`<div class="hb">${rows.map(r=>`<div class="hr"${r[3]?` ${r[3]}`:''}><span class="hn" title="${esc(r[0])}">${esc(r[0])}${r[2]?`<small>${r[2]}</small>`:''}</span><span class="ht"><i style="width:${Math.max(2,r[1]/mx*100)}%;background:${cor}"></i></span><span class="hv">${fmt(r[1])}</span></div>`).join('')}</div>`}

const barraMeta=(t,v,m)=>`<li class="bm"><div class="row sp"><span>${t}</span><b>${brl(v)} <span class="sub">de ${brl(m)}</span></b></div><div class="bmt"><i style="width:${Math.min(100,v/m*100)}%;background:${v>=m?'#3DDC97':'#3D8BFF'}"></i></div><small>${v>=m?'Meta batida':'Faltam '+brl(m-v)+' · '+Math.round(v/m*100)+'%'}</small></li>`;
const seg=iso=>addDias(iso,-((dowI(iso)+6)%7));
// Folga ou feriado de segunda a sexta: a meta do dia passa para o próximo dia de trabalho e acumula. Mesma regra da Rota (metaDia em rota/app.js).
const semTrab=iso=>{const w=dowI(iso),f=((S.geral||{}).feriados||{})[iso];return w>0&&w<6&&f?String(f):''};
const acumMeta=iso=>{let n=0;for(let i=1;i<60;i++){const x=addDias(iso,-i),w=dowI(x);if(w===0||w===6)continue;if(!semTrab(x))break;n++}return n};
const metaDia=iso=>{const w=dowI(iso);return w===0||w===6||semTrab(iso)?0:(+metaObj().dia||0)*(1+acumMeta(iso))};
const proxTrab=iso=>{for(let i=1;i<60;i++){const x=addDias(iso,i),w=dowI(x);if(w>0&&w<6&&!semTrab(x))return x}return''};
function barrasMeta(ym){
  const o=metaObj(),h=hoje(),c=corte();let s=seg(h);if(s<c)s=c;
  const l=[],md=metaDia(h),na=acumMeta(h),sg=seg(h),st=semTrab(h),px=proxTrab(h);
  if(md)l.push(barraMeta('Hoje'+(na?` <span class="sub">(${brl(+o.dia)} + ${brl(na*o.dia)} de ${na} dia(s) sem trabalho)</span>`:''),somaT(vendasEntre(h,h)),md));
  else if(+o.dia)l.push(`<li class="bm"><div class="row sp"><span>${st?`<span class="tag bad">${/^folga/i.test(st)?'FOLGA':'FERIADO'}</span> `:''}Hoje não tem meta${st&&!/^folga/i.test(st)?' · '+esc(st):''}</span></div>${px?`<small>${fd(px)}: meta de ${brl(metaDia(px))}</small>`:''}</li>`);
  const mS=+o.semana?Math.max(0,+o.semana+(+o.dia||0)*(acumMeta(sg)-acumMeta(addDias(sg,7)))):0;
  if(mS)l.push(barraMeta('Esta semana',somaT(vendasEntre(s,h)),mS));
  const fg=Object.keys((S.geral||{}).feriados||{}).filter(k=>k.startsWith(ym)&&semTrab(k)).sort();
  if(fg.length)l.push(`<li class="bm"><small>Folgas e feriados do mês: ${fg.map(k=>`<b>${fd(k).slice(0,5)}</b> ${esc(semTrab(k))}`).join(' · ')}</small></li>`);
  return l.length?`<ul class="bml">${l.join('')}</ul>`:'';
}
function avisoInicio(){const i=inicioV(),h=hoje();if(!i)return'';
  if(h<i)return`<p class="note" style="margin:-4px 0 12px">Em ${fd(i)} os números começam do zero, para valer. O que foi lançado até lá fica guardado na aba <button class="lnk" data-dez="1">Dezembro</button>.</p>`;
  return h<addDias(i,31)?`<p class="note" style="margin:-4px 0 12px">Contando desde ${fd(i)}. O que veio antes está na aba <button class="lnk" data-dez="1">Dezembro</button>.</p>`:''}
// Lucro: o que se espera com a meta cheia e o que já aconteceu no mês
function boxLucroMeta(){
  const o=metaObj(),alvo=+o.lucro_bruto;if(!alvo||!+o.padrao)return'';
  const h=hoje(),r=resultado(h.slice(0,8)+'01',h),dp=+o.despesas||0,pl=+prolab().valor||0,inv=+o.investir||0;
  const lq=alvo-dp,so=lq-pl-inv,t=v=>v==null?'—':brl(v),neg=v=>v!=null&&v<0?' class="n down"':' class="n"';
  const ln=(n,a,b,cl,sub)=>`<tr class="${cl||''}"><td>${n}${sub?`<div class="sub">${sub}</div>`:''}</td><td${neg(a)}>${t(a)}</td><td${neg(b)}>${t(b)}</td></tr>`;
  const sr=r.ok?r.ll-r.ret:null;
  return`<div class="box dre"><div class="row sp"><h3 style="margin:0">Lucro: onde queremos chegar</h3><button class="btn sm" data-alvo="1">Alterar</button></div>
  <table class="dret"><thead><tr><th></th><th class="n">Com a meta cheia</th><th class="n">${MESL[+h.slice(5,7)-1]} até agora</th></tr></thead><tbody>
  ${ln('Faturamento',+o.padrao,r.fat,'tot')}${ln('Lucro bruto',alvo,r.lb,'res','depois de pagar a mercadoria')}${ln('(−) Despesas da empresa',dp,r.dT,'','almoço, gasolina, carro, imposto, celular')}${ln('= Lucro líquido',lq,r.ll,'res')}
  ${ln('(−) Retirada para a casa',pl,r.ret,'','pró-labore')}${ln('(−) Guardar para investir',inv,null,'',sr==null?'':sr>=inv?'já dá para guardar':'ainda faltam '+brl(inv-Math.max(0,sr)))}${ln('= Sobra',so,sr==null?null:sr-inv,'res big')}
  </tbody></table><p class="note" style="margin-bottom:0">A primeira coluna é estimativa. ${so<0?'<b>Com esses valores a conta não fecha.</b> ':''}Se a empresa deixar de ser MEI, o imposto sobe: atualize as despesas em Alterar.</p></div>`;
}
// Aba Dezembro: tudo o que foi lançado antes do início para valer. Só consulta, nada é apagado.
function vDez(){
  const i=inicioV();if(!i){$('v-dez').innerHTML='<div class="empty">Sem período guardado.</div>';return}
  const b=addDias(i,-1),a=b.slice(0,8)+'01',P={a,b,lb:MESL[+b.slice(5,7)-1]+' de '+b.slice(0,4)};
  const d=dadosRel(a,b),r=d.r,pv=d.pv,k=(l,v,s)=>`<div class="kc"><span class="lb">${l}</span><b>${v}</b><span class="dl">${s||''}</span></div>`;
  const dias={};pv.forEach(p=>{const x=dias[p.data]=dias[p.data]||{v:0,n:0};x.v+=+p.total||0;x.n++});
  const cl=Object.values(d.cli).sort((x,y)=>y.v-x.v),pr=Object.keys(d.pro).sort((x,y)=>d.pro[y].v-d.pro[x].v);
  const peds=S.ped.filter(p=>p.data>=a&&p.data<=b),fn=S.fin.filter(f=>f.pago_em?noPer(f.pago_em,P):noPer(f.vencimento,P)).sort((x,y)=>String(y.pago_em||y.vencimento).localeCompare(String(x.pago_em||x.vencimento)));
  const vis=S.vis.filter(v=>!v.prospect&&v.data>=a&&v.data<=b);
  $('v-dez').innerHTML=`<div class="row sp" style="margin-bottom:10px"><p class="sub" style="margin:0;flex:1 1 260px">${hoje()<i?`O mês ainda está correndo. Em ${fd(i)} ele se fecha aqui e o resto do sistema começa do zero.`:'Mês guardado para consulta. Não entra nas metas nem nos números de agora.'}</p><button class="btn pri" id="dzRel"><i class="ti ti-download" aria-hidden="true"></i> Baixar relatório</button></div>
  <div class="kpis k6">${k('Vendido',brl(d.tot),pv.length+' pedidos')}${k('Lucro bruto',r.ok?brl(r.lb):'—',r.ok?'margem '+pctTxt(r.mb):'falta custo de produto')}${k('Clientes que compraram',cl.length,'')}${k('Ticket médio',brl(pv.length?d.tot/pv.length:0),'por pedido')}${k('Recebido no caixa',brl(d.recT),'pagamentos que entraram')}${k('Visitas',vis.length,vis.filter(v=>v.resultado==='venda').length+' com venda')}</div>
  ${caixaLucro(P,'dez')}
  <div class="dash"><div class="box"><h3>Vendas por dia</h3>${Object.keys(dias).length?hbars(Object.keys(dias).sort().map(x=>[DSEM[dowI(x)]+' '+fd(x).slice(0,5),dias[x].v,dias[x].n+' ped.']),brlK,'linear-gradient(90deg,#2F6FE0,#7FB2FF)'):'<div class="empty">Sem vendas.</div>'}</div>
  <div class="box"><h3>Produtos</h3>${pr.length?hbars(pr.slice(0,16).map(n=>[n,d.pro[n].v,+d.pro[n].q.toFixed(2)+' vendidos']),brlK,'linear-gradient(90deg,#B9821C,#F5C451)'):'<div class="empty">Sem itens.</div>'}</div></div>
  <div class="box"><h3>Clientes</h3>${cl.length?`<div class="scroll"><table class="stack"><thead><tr><th>Cliente</th><th>Bairro</th><th class="n">Pedidos</th><th class="n">Total</th></tr></thead><tbody>${cl.map(c=>`<tr><td data-l="Cliente">${esc(c.n)}</td><td data-l="Bairro">${esc(c.b)}</td><td class="n" data-l="Pedidos">${c.q}</td><td class="n" data-l="Total">${brl(c.v)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Nenhum.</div>'}</div>
  <div class="box"><h3>Pedidos (${peds.length})</h3>${peds.length?`<div class="scroll"><table class="stack"><thead><tr><th>Nº</th><th>Data</th><th>Cliente</th><th>Situação</th><th class="n">Total</th></tr></thead><tbody>${peds.map(p=>`<tr class="click" data-dp="${esc(p.id)}"><td data-l="Nº">#${p.numero}</td><td data-l="Data">${fd(p.data)}</td><td data-l="Cliente">${esc(nomePed(p))}</td><td data-l="Situação">${esc(STP[p.status]||p.status)}</td><td class="n" data-l="Total">${brl(p.total)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Nenhum.</div>'}</div>
  <div class="box"><h3>Dinheiro que entrou e saiu (${fn.length})</h3>${fn.length?`<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Lançamento</th><th>Situação</th><th class="n">Valor</th></tr></thead><tbody>${fn.map(f=>`<tr><td data-l="Data">${fd(f.pago_em||f.vencimento)}</td><td data-l="Lançamento">${esc(f.descricao||f.categoria||'')}${f.cliente_id?`<div class="sub">${esc(nomeCli(f.cliente_id))}</div>`:''}</td><td data-l="Situação">${f.pago_em?(f.tipo==='receber'?'Recebido':'Pago'):'<span class="tag g">Em aberto</span>'}</td><td class="n ${f.tipo==='pagar'?'down':''}" data-l="Valor">${f.tipo==='pagar'?'−':''}${brl(f.valor_pago??f.valor)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Nada lançado.</div>'}<p class="note" style="margin-bottom:0">Conta de dezembro que ficou em aberto continua em Cobranças e no Financeiro até ser paga.</p></div>`;
  const rt=$('v-dez');$('dzRel').onclick=()=>dlgRelatorio(a,b);bindComuns(rt);
  rt.querySelectorAll('[data-mg]').forEach(x=>x.onclick=dlgMargem);
  rt.querySelectorAll('[data-dp]').forEach(x=>x.onclick=()=>dlgPedido(S.ped.find(p=>p.id===x.dataset.dp)));
}

function cardMeta(){
  const h=hoje(),ym=h.slice(0,7),m=+ym.slice(5),meta=metaDoMes(ym),vm=somaT(vendasEntre(ym+'-01',h)),du=diasUteis(ym);
  if(!meta){
    return`<div class="box metabox"><div class="row sp"><h3 style="margin:0">Meta de ${MESL[m-1]}</h3></div><p class="sub" style="margin:8px 0 12px">Defina quanto ele quer vender no mês. O painel mostra se está no ritmo, quanto falta por dia e onde o mês deve fechar.</p><p style="margin:0 0 12px">Vendido até agora: <b>${brl(vm)}</b></p><button class="btn pri" id="mDef"><i class="ti ti-target" aria-hidden="true"></i> Definir meta do mês</button></div>`}
  const p=vm/meta,esper=du.tot?meta*du.dec/du.tot:0,proj=du.dec?vm/du.dec*du.tot:0,falta=Math.max(0,meta-vm),porDia=du.rest?falta/du.rest:falta;
  const st=vm>=meta?['ok','Meta batida','#3DDC97']:vm>=esper?['ok','No ritmo','#3DDC97']:vm>=esper*.85?['g','Um pouco abaixo do ritmo','#F5C451']:['bad','Abaixo do ritmo','#FF6B6B'];
  return`<div class="box metabox"><div class="row sp"><h3 style="margin:0">Meta de ${MESL[m-1]}</h3><button class="btn sm" id="mDef">Alterar meta</button></div>
  <div class="mgrid"><div class="anelw">${anel(p,st[2])}<div class="anelt"><b>${Math.round(p*100)}%</b><span>da meta</span></div></div>
  <div><div class="mv"><b>${brl(vm)}</b> <span class="sub">de ${brl(meta)}</span></div><span class="tag ${st[0]}">${st[1]}</span>
  <ul class="mlist"><li><span>${vm>=meta?'Passou da meta em':'Falta vender'}</span><b>${brl(Math.abs(meta-vm))}</b></li>
  ${vm<meta&&du.rest?`<li><span>Por dia de trabalho até o fim do mês (${du.rest} dias)</span><b>${brl(porDia)}</b></li>`:''}
  <li><span>No ritmo atual, o mês fecha em</span><b class="${proj>=meta?'up':'down'}">${brl(proj)}</b></li>
  <li><span>Dia ${du.dec} de ${du.tot} dias de trabalho</span><b>${Math.round(du.dec/du.tot*100)}%</b></li></ul></div></div>
  ${barrasMeta(ym)}
  <div class="mhist">${(()=>{const[y,mm]=ym.split('-').map(Number);const out=[];for(let i=5;i>=0;i--){const d=new Date(y,mm-1-i,1),k=isoD(d).slice(0,7),v=vendasMes(k),mt=metaDoMes(k);if(k<corte().slice(0,7))continue;out.push([MES[d.getMonth()],v,mt])}const mx=Math.max(1,...out.map(o=>Math.max(o[1],o[2]||0)));return out.map(o=>`<div class="mh"><div class="mhb"><i style="height:${o[1]/mx*100}%;background:${o[2]&&o[1]>=o[2]?'#3DDC97':'#3D8BFF'}"></i>${o[2]?`<u style="bottom:${o[2]/mx*100}%"></u>`:''}</div><span>${o[0]}</span></div>`).join('')})()}</div>
  <p class="note" style="margin:4px 0 0">${corte()?'Meses desde o início. Verde':'Últimos 6 meses. Verde'}: bateu a meta. Traço: a meta do mês.</p></div>`;
}
function dlgMeta(){
  const h=hoje(),ym=h.slice(0,7),[y,m]=ym.split('-').map(Number);
  const ult=[1,2,3].map(i=>isoD(new Date(y,m-1-i,1)).slice(0,7)).filter(k=>k>=corte().slice(0,7)).map(vendasMes).filter(v=>v>0);
  const sug=ult.length?Math.ceil(ult.reduce((s,v)=>s+v,0)/ult.length*1.1/500)*500:0,at=metaDoMes(ym),mo=metaObj(),nm=v=>v?String(v).replace('.',','):'';
  abrirDlg(`${cab('Meta de vendas de '+MESL[m-1],'Quanto ele quer vender no mês')}<form class="in" id="fMeta">
  <label for="mVal">Meta do mês (R$)</label><input id="mVal" inputmode="decimal" required value="${at?String(at).replace('.',','):''}" placeholder="${sug?String(sug):'15000'}">
  <div class="f2"><div><label for="mSem">Meta da semana (R$)</label><input id="mSem" inputmode="decimal" value="${nm(mo.semana)}"></div><div><label for="mDia">Meta do dia (R$)</label><input id="mDia" inputmode="decimal" value="${nm(mo.dia)}"></div>
  <div><label for="mLb">Lucro bruto desejado no mês</label><input id="mLb" inputmode="decimal" value="${nm(mo.lucro_bruto)}"></div><div><label for="mDp">Despesas previstas da empresa</label><input id="mDp" inputmode="decimal" value="${nm(mo.despesas)}"></div>
  <div><label for="mIv">Guardar para investir no mês</label><input id="mIv" inputmode="decimal" value="${nm(mo.investir)}"></div></div>
  ${sug?`<p class="note">Sugestão: <button type="button" class="lnk" id="mSug">${brl(sug)}</button>, que é a média dos últimos ${ult.length} meses (${ult.map(brl).join(', ')}) mais 10%.</p>`:'<p class="note">Ainda não há meses completos de vendas para sugerir um valor.</p>'}
  <label style="display:flex;gap:8px;align-items:center;font-weight:500;margin-top:10px"><input type="checkbox" id="mPad"${!mo.padrao||+mo.padrao===at?' checked':''} style="width:auto;min-height:0"> Usar esse valor também nos próximos meses</label>
  <div class="row" style="justify-content:flex-end;margin-top:14px"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar meta</button></div></form>`);
  if($('mSug'))$('mSug').onclick=()=>{$('mVal').value=String(sug)};
  $('fMeta').onsubmit=async e=>{e.preventDefault();const v=numIn(val('mVal'));if(!v||v<=0){toast('Digite o valor da meta.');return}
    const o=JSON.parse(JSON.stringify(metaObj()));o.meses=o.meses||{};o.meses[ym]=v;if($('mPad').checked)o.padrao=v;
    [['semana','mSem'],['dia','mDia'],['lucro_bruto','mLb'],['despesas','mDp'],['investir','mIv']].forEach(([k,id])=>{o[k]=numIn(val(id))||0});
    try{await salvar(`insert into config(id,data) values ('metas',${J(o)}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`,['meta'],'Meta salva: '+brl(v));fechar()}catch(x){}};
}

function vPainel(){
  const h=hoje(),P=periodo();
  const pv=vendasEntre(P.a,P.b),pp=vendasEntre(P.pa,P.pb),tv=somaT(pv),tp=somaT(pp);
  const nCli=new Set(pv.map(chaveCli)).size,nCliP=new Set(pp.map(chaveCli)).size,tk=pv.length?tv/pv.length:0,tkP=pp.length?tp/pp.length:0;
  const recb=S.fin.filter(f=>f.tipo==='receber'&&f.pago_em&&f.pago_em>=P.a&&f.pago_em<=P.b).reduce((s,f)=>s+(+(f.valor_pago??f.valor)||0),0);
  const vis=S.vis.filter(v=>!v.prospect&&v.data>=P.a&&v.data<=P.b),visV=vis.filter(v=>v.resultado==='venda').length;
  // dia da semana
  const wk=[0,0,0,0,0,0,0],wn=[0,0,0,0,0,0,0];pv.forEach(p=>{const d=dowI(p.data);wk[d]+=+p.total||0;wn[d]++});
  const wOrd=[1,2,3,4,5,6,0].filter(d=>d!==0||wk[0]>0),wMax=Math.max(1,...wk);const wBest=wOrd.reduce((b,d)=>wk[d]>wk[b]?d:b,wOrd[0]);
  // regiões
  const rg={},rgn={};pv.forEach(p=>{const b=bairroPed(p);rg[b]=(rg[b]||0)+(+p.total||0);rgn[b]=(rgn[b]||0)+1});
  const rgL=Object.keys(rg).sort((a,b)=>rg[b]-rg[a]);
  // clientes
  const ct={},cq={},cn={},cid={};pv.forEach(p=>{const k=chaveCli(p);ct[k]=(ct[k]||0)+(+p.total||0);cq[k]=(cq[k]||0)+1;cn[k]=nomePed(p);cid[k]=p.cliente_id});
  const cL=Object.keys(ct).sort((a,b)=>ct[b]-ct[a]);
  const top10=cL.slice(0,10).reduce((s,k)=>s+ct[k],0);
  // produtos
  const it=itensDe(pv),iL=Object.keys(it).sort((a,b)=>it[b].v-it[a].v),semItens=pv.filter(p=>!(S.itens||[]).some(i=>i.p===p.id)).length;
  // financeiro atual
  const sdP=saldos(),disp=S.contas.filter(c=>c.ativo).reduce((s,c)=>s+(sdP[c.id]||0),0),prev=previsao(6);
  const rec=S.fin.filter(f=>f.tipo==='receber'&&aberto(f)),r30=rec.filter(f=>f.vencimento<=addDias(h,30)).reduce((s,f)=>s+(+f.valor||0),0),venc=rec.filter(vencido).reduce((s,f)=>s+(+f.valor||0),0);
  const ativos=S.cli.filter(c=>c.status!=='inativo'),risco=ativos.filter(c=>faixa(c)==='risco');
  const dev={};rec.forEach(f=>{if(f.cliente_id&&vencido(f))dev[f.cliente_id]=1});
  const feed=[...S.vis.filter(v=>!v.prospect).slice(0,40).map(v=>({d:v.data+'T'+(v.hora||'00:00'),ic:v.resultado==='venda'?'o':v.resultado==='sem_venda'?'r':'',i:v.resultado==='venda'?'ti-shopping-bag':'ti-map-pin',t:(RES[v.resultado]||v.resultado)+' · '+nomeCli(v.cliente_id),s:'Visita no app Rota'+(v.valor?' · '+brl(v.valor):''),cli:v.cliente_id})),
    ...S.fin.filter(f=>f.pago_em&&f.tipo==='receber').slice(-40).map(f=>({d:f.pago_em+'T12:00',ic:'g',i:'ti-cash',t:'Recebido '+brl(f.valor_pago??f.valor),s:nomeCli(f.cliente_id)+(f.forma?' · '+f.forma:''),cli:f.cliente_id})),
    ...S.ped.filter(p=>p.origem!=='rota').slice(0,30).map(p=>({d:(p.criado_em||p.data+'T09:00'),ic:'',i:'ti-receipt',t:'Pedido #'+p.numero+' · '+brl(p.total),s:nomePed(p),ped:p.id}))].filter(e=>String(e.d)>=corte()).sort((a,b)=>String(b.d).localeCompare(String(a.d))).slice(0,7);
  const tarH=S.tar.filter(t=>!t.feita&&t.vence_em&&t.vence_em<=h);
  const PER=[['hoje','Hoje'],['7d','7 dias'],['mes','Este mês'],['mesant','Mês passado'],['ano','Este ano'],['custom','Escolher datas']].filter(x=>x[0]!=='mesant'||temMesAnt());
  const kpi=(lb,v,d,ic,extra)=>`<div class="kc"><span class="lb"><i class="ti ${ic}" aria-hidden="true"></i> ${lb}</span><b>${v}</b>${d}${extra||''}</div>`;
  $('v-painel').innerHTML=`
  <div class="fbar"><div class="chips" id="pPer" role="group" aria-label="Período">${PER.map(([v,l])=>`<button class="chip" data-p="${v}" aria-pressed="${v===dP}">${l}</button>`).join('')}</div>
    <div class="row" id="pCus" style="gap:6px;align-items:center"${dP==='custom'?'':' hidden'}><input type="date" id="pA" value="${P.a}" aria-label="De" style="width:auto;min-height:38px"><span class="sub">até</span><input type="date" id="pB" value="${P.b}" aria-label="Até" style="width:auto;min-height:38px"></div>
    <button class="btn pri" id="pRel" style="margin-left:auto"><i class="ti ti-download" aria-hidden="true"></i> Baixar relatório</button></div>
  <p class="sub" style="margin:-4px 0 12px">Mostrando <b style="color:var(--ink)">${esc(P.lb)}</b>${P.pl?' · comparado com '+esc(P.pl):''}</p>${avisoInicio()}
  <div class="dash topo">
    ${cardMeta()}
    <div class="kpis k6 k8">
      ${kpi('Vendido',brl(tv),dlt(pct(tv,tp),' vs. '+brlK(tp)),'ti-coin')}
      ${(()=>{const r=resultado(P.a,P.b),rp=resultado(P.pa,P.pb);return r.ok?kpi('Lucro bruto',brl(r.lb),dlt(rp.ok?pct(r.lb,rp.lb):null,' margem '+pctTxt(r.mb)),'ti-trending-up',r.cmvEst>0.005?'<span class="dl est">estimado em parte</span>':'')+kpi('Lucro líquido',brl(r.ll),`<span class="dl">depois de ${brlK(r.dT)} em despesas</span>`,'ti-pig-money'):kpi('Lucro bruto','—','<span class="dl"><button class="lnk" data-mg="1">definir custos ou margem</button></span>','ti-trending-up')+kpi('Lucro líquido','—','<span class="dl">depende do lucro bruto</span>','ti-pig-money')})()}
      ${kpi('Pedidos',pv.length,dlt(pct(pv.length,pp.length),' vs. '+pp.length),'ti-receipt')}
      ${kpi('Ticket médio',brl(tk),dlt(pct(tk,tkP),' por pedido'),'ti-shopping-cart')}
      ${kpi('Clientes que compraram',nCli,dlt(pct(nCli,nCliP),' vs. '+nCliP),'ti-users')}
      ${kpi('Recebido no caixa',brl(recb),'<span class="dl">pagamentos que entraram</span>','ti-cash')}
      ${kpi('Visitas com venda',vis.length?Math.round(visV/vis.length*100)+'%':'—',`<span class="dl">${visV} de ${vis.length} visitas</span>`,'ti-map-pin')}
    </div>
  </div>
  <div class="dash">
    <div class="box"><div class="row sp" style="margin-bottom:6px"><h3 style="margin:0">Evolução das vendas</h3><div class="seg" role="group" aria-label="Período do gráfico">${[['dia','30 dias'],['sem','Semanas'],['mes','Meses']].map(([v,l])=>`<button data-per="${v}" aria-pressed="${v===gPer}">${l}</button>`).join('')}</div></div>
      <div class="sub" id="vTot"></div><div class="fig"><svg id="vChart" role="img" aria-label="Gráfico de vendas"></svg></div></div>
    <div class="box"><h3>Dias da semana que mais vendem</h3>${pv.length?`<div class="wk">${wOrd.map(d=>`<div class="wc${d===wBest?' best':''}"><span class="wl">${brlK(wk[d]).replace('R$ ','')}</span><div class="wb"><i style="height:${Math.max(2,wk[d]/wMax*100)}%"></i></div><span>${DSEM[d]}</span><small>${wn[d]} ped.</small></div>`).join('')}</div><p class="note" style="margin-bottom:0"><b style="color:var(--ink)">${['domingo','segunda','terça','quarta','quinta','sexta','sábado'][wBest]}</b> é o dia mais forte no período, com ${Math.round(wk[wBest]/(tv||1)*100)}% das vendas.</p>`:'<div class="empty">Sem vendas no período.</div>'}</div>
  </div>
  <div class="dash">
    <div class="box"><div class="row sp"><h3 style="margin:0">Clientes que mais compraram</h3><span class="sub">${cL.length} clientes</span></div>
      ${cL.length?`<div class="scroll"><table class="stack"><thead><tr><th>#</th><th>Cliente</th><th class="n">Pedidos</th><th class="n">Ticket</th><th class="n">Total</th><th class="n">% das vendas</th></tr></thead><tbody>${cL.slice(0,10).map((k,i)=>{const c=cid[k]?cliPor(cid[k]):null;return`<tr${cid[k]?` class="click" data-cli="${esc(cid[k])}"`:''}><td data-l="#">${i+1}</td><td data-l="Cliente"><span class="nm"><span class="av">${esc(ini(cn[k]))}</span><span>${esc(cn[k])}${dev[cid[k]]?' <span class="tag bad">devendo</span>':''}<div class="sub">${esc((c&&c.bairro)||'')}</div></span></span></td><td class="n" data-l="Pedidos">${cq[k]}</td><td class="n" data-l="Ticket">${brl(ct[k]/cq[k])}</td><td class="n" data-l="Total"><b>${brl(ct[k])}</b></td><td class="n" data-l="% das vendas">${Math.round(ct[k]/(tv||1)*100)}%</td></tr>`}).join('')}</tbody></table></div><p class="note" style="margin-bottom:0">Os 10 maiores somam ${Math.round(top10/(tv||1)*100)}% do que foi vendido.${cL.length>10?' Veja todos no relatório.':''}</p>`:'<div class="empty" style="margin-top:10px">Sem vendas no período.</div>'}</div>
    <div class="box"><div class="row sp"><h3 style="margin:0">Regiões que mais compram</h3><span class="sub">${rgL.length} bairros</span></div>
      ${rgL.length?hbars(rgL.slice(0,10).map(b=>[b,rg[b],`${rgn[b]} ped. · ${Math.round(rg[b]/(tv||1)*100)}% das vendas`]),brlK,'linear-gradient(90deg,#2F6FE0,#7FB2FF)'):'<div class="empty" style="margin-top:10px">Sem vendas no período.</div>'}</div>
  </div>
  <div class="dash">
    <div class="box"><div class="row sp"><h3 style="margin:0">Produtos mais vendidos</h3></div>
      ${iL.length?hbars(iL.slice(0,10).map(n=>[n,it[n].v,`${+it[n].q.toFixed(2)} vendidos`]),brlK,'linear-gradient(90deg,#B9821C,#F5C451)'):'<div class="empty" style="margin-top:10px">Os produtos aparecem aqui quando as vendas têm os itens registrados.</div>'}
      ${semItens&&iL.length?`<p class="note" style="margin-bottom:0">${semItens} venda(s) do período foram registradas só com o valor, sem os produtos.</p>`:''}</div>
    <div class="box"><h3>Atividade recente</h3>${feed.length?`<ul class="tl feed">${feed.map(e=>`<li><span class="ic ${e.ic}"><i class="ti ${e.i}" aria-hidden="true"></i></span><span>${e.cli?`<button class="lnk" data-cli="${esc(e.cli)}">${esc(e.t)}</button>`:e.ped?`<button class="lnk" data-ped="${esc(e.ped)}">${esc(e.t)}</button>`:esc(e.t)}<div class="sub">${esc(e.s)}</div></span><span class="sub">${fdc(e.d)}</span></li>`).join('')}</ul>`:'<div class="empty">As visitas do app Rota e os recebimentos aparecem aqui.</div>'}</div>
  </div>
  ${boxLucroMeta()}
  <h3 class="sec">Dinheiro agora</h3>
  <div class="dash">
    <div class="kpis k2">
      <div class="kc"><span class="lb">Dinheiro disponível</span><b class="${disp<0?'down':''}">${brl(disp)}</b><span class="dl">${brl(prev[4]?prev[4].saldo:disp)} previsto em 30 dias</span>${spark([disp,...prev.map(p=>p.saldo)],'#E8AF3D')}</div>
      <div class="kc"><span class="lb">A receber em 30 dias</span><b>${brl(r30)}</b><span class="dl">${venc?`<span class="pill down">${brl(venc)} vencido</span>`:'nada vencido'}</span>${spark(prev.map(p=>p.ent),'#3DDC97')}</div>
    </div>
    <div class="box"><div class="row sp" style="margin-bottom:6px"><h3 style="margin:0">Caixa nas próximas semanas</h3></div>
      <div class="legend"><span><b style="background:var(--blue)"></b>Entra</span><span><b style="background:var(--gold)"></b>Sai</span></div>
      <div class="vb">${(()=>{const mx=Math.max(1,...prev.map(p=>Math.max(p.ent,p.sai)));return prev.map(p=>`<div class="c"><span class="lbl ${p.saldo<0?'down':''}">${brlK(p.saldo).replace('R$ ','')}</span><div class="pair"><i style="height:${p.ent/mx*100}%;background:linear-gradient(180deg,#7FB2FF,#2F6FE0)" title="Entra ${brl(p.ent)}"></i><i style="height:${p.sai/mx*100}%;background:linear-gradient(180deg,#F5C451,#B9821C)" title="Sai ${brl(p.sai)}"></i></div><span>${fdc(p.a)}</span></div>`).join('')})()}</div>
      <p class="note" style="margin-bottom:0">Número acima de cada semana: saldo previsto no fim dela.</p></div>
  </div>
  <div class="dash" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">
    ${boxEstoque()}
    <div class="box"><h3>Para fazer hoje</h3>${tarH.length?`<ul class="tl">${tarH.slice(0,6).map(t=>`<li><span>${t.vence_em<h?'<span class="tag bad">atrasada</span>':'<span class="tag">hoje</span>'}</span><span>${esc(t.titulo)}<div class="sub">${t.cliente_id||t.prospect_id?esc(nomeCli(t.cliente_id||t.prospect_id)):''}</div></span><button class="btn sm" data-tf="${esc(t.id)}">Feita</button></li>`).join('')}</ul>`:'<div class="empty">Nada pendente para hoje.</div>'}</div>
    <div class="box"><h3>Reativar clientes <span class="sub">· ${risco.length} parados há 60+ dias</span></h3>${risco.length?`<ul class="tl">${risco.sort((a,b)=>(+b.ultValor||0)-(+a.ultValor||0)).slice(0,5).map(c=>`<li><span class="tag g">${nd(diasSem(c))}</span><span><button class="lnk" data-cli="${esc(c.id)}">${esc(c.nome)}</button><div class="sub">${esc(c.bairro||'')} · última ${brl(c.ultValor)}</div></span>${zapBt(c.tel,c.nome,'<i class="ti ti-brand-whatsapp" aria-hidden="true"></i>','sm','aguiar_saudade')||'<span></span>'}</li>`).join('')}</ul>`:'<div class="empty">Nenhum cliente parado.</div>'}</div>
    <div class="box"><h3>Carteira</h3><ul class="tl">
      <li><span class="ic"><i class="ti ti-users" aria-hidden="true"></i></span><span>Clientes ativos<div class="sub">${S.cli.length-ativos.length} inativos</div></span><b>${ativos.length}</b></li>
      <li><span class="ic g"><i class="ti ti-percentage" aria-hidden="true"></i></span><span>Comissão no período<div class="sub">pedidos com distribuidor</div></span><b>${brl(pv.reduce((s,p)=>{const pc=p.comissao_pct??(distPor(p.distribuidor_id)||{}).comissao_pct;return s+(+p.total||0)*(+pc||0)/100},0))}</b></li>
      <li><span class="ic"><i class="ti ti-filter" aria-hidden="true"></i></span><span>Novos cadastros no funil<div class="sub">${S.dist.filter(d=>['oportunidade','contato','negociando'].includes(d.situacao)).length} distribuidores em prospecção</div></span><b>${S.pro.filter(p=>!['cliente','sem_interesse'].includes(etapa(p))).length}</b></li>
    </ul></div>
  </div>
  ${APP||DEMO?'<div class="box" id="copBox" style="margin-top:14px"></div>':''}`;
  const root=$('v-painel');
  boxCopia();
  root.querySelectorAll('#pPer [data-p]').forEach(b=>b.onclick=()=>{dP=b.dataset.p;if(dP==='custom'&&!dA){dA=addDias(h,-29);dB=h}vPainel()});
  if($('pA')){$('pA').onchange=()=>{dA=$('pA').value;vPainel()};$('pB').onchange=()=>{dB=$('pB').value;vPainel()}}
  root.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{gPer=b.dataset.per;root.querySelectorAll('.seg button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));desenhaVendas()});
  $('mDef').onclick=dlgMeta;$('pRel').onclick=()=>dlgRelatorio(P.a,P.b);
  root.querySelectorAll('[data-mg]').forEach(b=>b.onclick=dlgMargem);
  desenhaVendas();
  bindComuns(root);
  root.querySelectorAll('tr[data-cli]').forEach(tr=>tr.onclick=()=>fichaCliente(tr.dataset.cli));
}

// ---------- cópia de segurança (27/12): o banco copia tudo às 2h40 (copia.fazer) e daqui se baixa o arquivo, que é a cópia fora do Supabase
let COP=null;
async function boxCopia(){
  const el=$('copBox');if(!el)return;
  const pinta=()=>{const e=$('copBox');if(!e)return;const c=COP,l=c&&c.l||{};
    if(!c){e.innerHTML='<h3>Cópia de segurança</h3><p class="sub">Conferindo…</p>';return}
    if(c.erro){e.innerHTML='<h3>Cópia de segurança</h3><p class="sub">Não consegui conferir a cópia agora.</p>';return}
    if(!c.em){e.innerHTML='<h3>Cópia de segurança</h3><div class="warn">Ainda não existe nenhuma cópia do banco.</div>';return}
    const velha=Date.now()-new Date(c.em)>36*36e5;let bx='';try{bx=localStorage.getItem('aguiar-copia-baixada')||''}catch(_){}
    const nb=bx?diasEntre(bx,hoje()):null;
    e.innerHTML=`<div class="row sp"><h3 style="margin:0">Cópia de segurança</h3><button class="btn pri" id="copBaixa" type="button">Baixar cópia</button></div>
    ${velha?'<div class="warn"><b>A cópia automática está atrasada.</b> Avise o Claude para conferir.</div>':''}
    <p class="sub">Última: <b>${esc(new Date(c.em).toLocaleString('pt-BR',{timeZone:'America/Maceio',dateStyle:'short',timeStyle:'short'}))}</b> · ${+l.clientes||0} clientes, ${+l.crm_pedidos||0} pedidos, ${+l.crm_financeiro||0} lançamentos · ${+c.n||0} cópia(s) guardada(s)</p>
    ${nb==null||nb>=7?`<p><span class="tag g">${nb==null?'Nunca baixada neste aparelho':'Baixada há '+nb+' dias'}</span> Baixe uma vez por semana e guarde no Google Drive.</p>`:`<p class="sub">Baixada neste aparelho ${nb===0?'hoje':nb===1?'ontem':'há '+nb+' dias'}.</p>`}
    <p class="note" style="margin-bottom:0">O arquivo tem dados de clientes e do financeiro: não mande para ninguém. Os PDFs das notas não entram.</p>`;
    $('copBaixa').onclick=baixaCopia};
  pinta();
  if(DEMO){COP={em:new Date().toISOString(),n:12,l:{clientes:S.cli.length,crm_pedidos:S.ped.length,crm_financeiro:S.fin.length}};pinta();return}
  if(COP&&!COP.erro&&Date.now()-COP.lido<6e5)return;
  try{const r=await one('select feita_em em, linhas l, (select count(*) from copia.diaria) n from copia.diaria order by dia desc limit 1');COP={...(r||{}),lido:Date.now()}}catch(e){COP={erro:1}}
  pinta();
}
async function baixaCopia(){
  if(DEMO){toast('Modo de exemplo: não há cópia para baixar.');return}
  const b=$('copBaixa');b.disabled=true;b.textContent='Baixando…';
  try{const r=await one('select dia, feita_em, linhas, dados from copia.diaria order by dia desc limit 1');if(!r||!r.dados)throw new Error('sem cópia');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(r)],{type:'application/json'}));a.download='Copia Aguiar '+r.dia+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
    try{localStorage.setItem('aguiar-copia-baixada',hoje())}catch(_){}
    toast('Cópia baixada. Guarde o arquivo no Google Drive.',6000);
  }catch(e){toast('Não consegui baixar a cópia. Confira a internet e tente de novo.',6000)}
  boxCopia();if($('copBaixa')){$('copBaixa').disabled=false;$('copBaixa').textContent='Baixar cópia'}
}

// ---------- faturamento x lucro
const RETIR=['Pró-labore','Retirada pessoal'];
const margemMedia=()=>{const o=(S.fincfg&&!Array.isArray(S.fincfg))?S.fincfg:{};const v=o.margem_media;return v==null||v===''?null:+v};
function resultado(a,b){
  const pv=vendasEntre(a,b),fat=somaT(pv),mg=margemMedia();
  const its={};(S.itens||[]).forEach(i=>(its[i.p]=its[i.p]||[]).push(i));
  let cmvReal=0,baseReal=0,baseEst=0;
  pv.forEach(p=>{const tot=+p.total||0;let cob=0;(its[p.id]||[]).forEach(i=>{const pr=i.pr&&S.prod.find(x=>x.id===i.pr);if(pr&&+pr.custo>0){cmvReal+=(+i.q||0)*(+pr.custo);cob+=+i.v||0}});cob=Math.min(cob,tot);baseReal+=cob;baseEst+=tot-cob});
  const cmvEst=mg!=null?baseEst*(1-mg/100):0,ok=mg!=null||baseEst<0.005,cmv=cmvReal+cmvEst;
  const desp={};let dT=0,ret=0;
  S.fin.filter(f=>f.tipo==='pagar'&&f.vencimento>=a&&f.vencimento<=b).forEach(f=>{const c=f.categoria||'Outros',v=+f.valor||0;if(c==='Compra de mercadoria')return;if(RETIR.includes(c)){ret+=v;return}desp[c]=(desp[c]||0)+v;dT+=v});
  const lb=ok?fat-cmv:null,ll=ok?lb-dT:null;
  return{fat,cmv,cmvReal,cmvEst,baseReal,baseEst,mg,ok,lb,ll,desp,dT,ret,pedidos:pv.length,mb:ok&&fat?lb/fat:null,ml:ok&&fat?ll/fat:null};
}
const pctTxt=v=>v==null?'':Math.round(v*100)+'%';
function dlgMargem(){
  const mg=margemMedia();
  abrirDlg(`${cab('Margem média de lucro','Usada para estimar o lucro das vendas sem custo cadastrado')}<form class="in" id="fMg">
  <label for="mgVal">De cada R$ 100 vendidos, quanto sobra depois de pagar a mercadoria? (%)</label><input id="mgVal" inputmode="decimal" value="${mg!=null?String(mg).replace('.',','):''}" placeholder="30">
  <p class="note">Exemplo: se ele compra um pote por R$ 70 e vende por R$ 100, a margem é 30%. Enquanto os custos dos produtos não forem cadastrados, o CRM usa esse número para estimar o lucro. Produto com custo cadastrado usa o custo real.</p>
  <div class="row sp" style="margin-top:14px">${mg!=null?'<button type="button" class="btn" id="mgDel">Tirar margem média</button>':'<span></span>'}<div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  const grava=async v=>{const o=JSON.parse(JSON.stringify((S.fincfg&&!Array.isArray(S.fincfg))?S.fincfg:{}));o.margem_media=v;try{await salvar(`insert into config(id,data) values ('financeiro',${J(o)}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`,['fincfg'],v==null?'Margem média retirada':'Margem média: '+v+'%');fechar()}catch(x){}};
  $('fMg').onsubmit=e=>{e.preventDefault();const v=numIn(val('mgVal'));if(v==null||v<=0||v>=100){toast('Digite a margem em %, entre 1 e 99.');return}grava(v)};
  if($('mgDel'))$('mgDel').onclick=()=>grava(null);
}

// ---------- saídas: despesas da empresa e contas pessoais (limite em config.financeiro.prolabore)
const finCfg=()=>(S.fincfg&&!Array.isArray(S.fincfg))?S.fincfg:{};
const prolab=()=>({valor:null,...(finCfg().prolabore||{})});
const diaMes=(ym,d)=>{const[y,m]=ym.split('-').map(Number);const ult=new Date(y,m,0).getDate();return ym+'-'+pad(Math.min(Math.max(1,+d||1),ult))};
const MOTIVOS=['Contas fixas da casa','Mercado e compras','Imprevisto','Outro'];
const retiradasMes=ym=>S.fin.filter(f=>f.tipo==='pagar'&&RETIR.includes(f.categoria)&&f.pago_em&&String(f.pago_em).startsWith(ym)).sort((a,b)=>String(b.pago_em||b.vencimento).localeCompare(String(a.pago_em||a.vencimento)));
// Chave da InfinitePay: vai direto do CRM para o cofre do banco (Vault), sem passar pelo chat nem pelo código.
async function boxSite(){const b=$('ipBox');if(!b)return;
  if(!sb){b.innerHTML=`<h3>Pagamento no site (InfinitePay)</h3><p class="sub">Para salvar a chave da InfinitePay, abra o CRM pelo app próprio (aguiardistribuicao.com.br/crm), com seu e-mail e senha. Por aqui a chave passaria pelo chat.</p>`;return}
  let st=null;try{const{data,error}=await sb.rpc('infinitepay_tem_chave');if(!error)st=data}catch(e){}
  if(!b.isConnected)return; // a tela foi redesenhada enquanto perguntava ao banco
  const tem=st&&st.tem;
  b.innerHTML=`<h3>Pagamento no site (InfinitePay)</h3>${tem?`<p style="margin:0 0 8px"><span class="tag ok">ligado</span> Chave salva${st.em?' em '+new Date(st.em).toLocaleDateString('pt-BR'):''}. O site já aceita Pix e cartão.</p>`:`<p style="margin:0 0 8px"><span class="tag bad">desligado</span> Falta a chave da InfinitePay. Enquanto isso o site mostra "pagamento em ativação".</p>`}
  <p class="note">Pegue a chave no app da InfinitePay: Vendas, Checkout, Configurações, API Keys. Cole abaixo. Ela fica guardada no cofre do banco e não aparece mais aqui.</p>
  <div class="row" style="gap:8px;flex-wrap:wrap"><input id="ipKey" type="password" autocomplete="new-password" spellcheck="false" placeholder="Cole a chave aqui" style="flex:1;min-width:220px"><button class="btn pri" id="ipSalva" type="button">${tem?'Trocar a chave':'Salvar a chave'}</button></div>`;
  $('ipSalva').onclick=async()=>{const k=$('ipKey').value.trim();if(k.length<10){toast('Cole a chave inteira da InfinitePay.');return}
    $('ipSalva').disabled=true;try{const{error}=await sb.rpc('infinitepay_salvar_chave',{k});if(error)throw error;$('ipKey').value='';toast('Chave salva no cofre. Pagamento do site ligado.');boxSite()}catch(e){toast('Não foi possível salvar: '+String(e.message||e).slice(0,120));$('ipSalva').disabled=false}};
}
// Saída ligada a pedido ao fornecedor ou nota de entrada: a obs é usada pelo sistema e não pode mudar.
const saiTec=f=>/^(estoque-pedido:|compra:)/.test(String((f&&f.obs)||''));
const saiPes=f=>RETIR.includes(f.categoria);
const saiVal=f=>+(f.pago_em?(f.valor_pago??f.valor):f.valor)||0;
const saiTxt=f=>saiPes(f)?(retTxt(f)||retMot(f)):String(f.descricao||f.categoria||'Despesa');
// Limites mensais da empresa por tipo de despesa (config.financeiro.limites = {categoria: valor})
const LIM_NOME={'Alimentação':'Almoço','Combustível':'Gasolina','Manutenção do carro':'Manutenção do carro'};
const limites=()=>Object.entries(finCfg().limites||{}).filter(([,v])=>+v>0);
function barLimites(ym){
  const l=limites();if(!l.length)return`<div style="margin:12px 0 0"><button class="btn sm" id="fnLims">Definir limites do mês</button></div>`;
  const doMes=S.fin.filter(f=>f.tipo==='pagar'&&String(f.pago_em||f.vencimento).startsWith(ym));let tL=0,tU=0,tR=0;
  const h=l.map(([c,v])=>{const L0=+v,x=doMes.filter(f=>f.categoria===c),us=x.filter(f=>f.pago_em).reduce((s,f)=>s+saiVal(f),0),fal=x.filter(aberto).reduce((s,f)=>s+saiVal(f),0),r=L0-us;tL+=L0;tU+=us;tR+=Math.max(0,r);const p=Math.min(100,us/L0*100);
    return`<div style="margin:10px 0" data-lim="${esc(c)}"><div class="row sp"><b>${esc(LIM_NOME[c]||c)}</b><span class="${r<0?'down':''}">${r>=0?'restam '+brl(r):brl(-r)+' acima do limite'}</span></div><div style="height:10px;border-radius:6px;background:rgba(147,163,196,.18);overflow:hidden;margin:4px 0"><i style="display:block;height:100%;width:${p}%;background:${r<0?'var(--bad)':p>80?'var(--gold)':'var(--ok)'}"></i></div><div class="sub">${brl(us)} gasto de ${brl(L0)}${fal>0?' · mais '+brl(fal)+' a pagar':''}</div></div>`}).join('');
  return`<div style="margin:12px 0 0" id="limEmp"><p style="margin:0"><b>Limites de ${MES[+ym.slice(5)-1]}</b></p>${h}<p class="sub" style="margin:8px 0">Somando: ${brl(tU)} gasto de ${brl(tL)} estimado. Ainda podem sair ${brl(tR)}.</p><button class="btn sm" id="fnLims">Alterar limites</button></div>`;
}
function dlgLimites(){
  const at=finCfg().limites||{},cs=CAT_PAGAR.filter(c=>c!=='Compra de mercadoria'&&!RETIR.includes(c)).sort((a,b)=>(at[b]>0)-(at[a]>0));
  abrirDlg(`${cab('Limites do mês da empresa','Quanto se espera gastar por mês com cada tipo de despesa')}<form class="in" id="fLs"><div class="f2">${cs.map((c,i)=>`<div><label for="ls${i}">${esc(LIM_NOME[c]||c)} (R$)</label><input id="ls${i}" inputmode="decimal" value="${at[c]>0?String(at[c]).replace('.',','):''}" placeholder="sem limite"></div>`).join('')}</div>
    <p class="note">É uma estimativa: o sistema avisa quando passa, mas não impede de lançar. No dia 1º o contador recomeça. Deixe em branco para não ter limite.</p>
    <div class="row sp" style="margin-top:14px"><span></span><div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  $('fLs').onsubmit=async e=>{e.preventDefault();const o={};cs.forEach((c,i)=>{const v=numIn(val('ls'+i).replace(/\.(?=\d{3}(\D|$))/g,''));if(v>0)o[c]=v});
    try{await salvar(`insert into config(id,data) values ('financeiro',${J({limites:o})}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`,['fincfg'],'Limites salvos');fechar()}catch(x){}};
}
function boxSaidas(P,pes){
  const h=hoje(),ym=h.slice(0,7),som=l=>l.reduce((s,f)=>s+saiVal(f),0);
  const t=S.fin.filter(f=>f.tipo==='pagar'&&saiPes(f)===pes);
  const ab=t.filter(f=>aberto(f)&&(vencido(f)||noPer(f.vencimento,P))).sort((a,b)=>String(a.vencimento).localeCompare(String(b.vencimento)));
  const pg=t.filter(f=>f.pago_em&&noPer(f.pago_em,P)).sort((a,b)=>String(b.pago_em).localeCompare(String(a.pago_em)));
  const vc=ab.filter(vencido);
  const li=f=>`<li><span>${fd(f.pago_em||f.vencimento)}</span><span>${esc(saiTxt(f))}${f.parcela?' · '+esc(f.parcela):''}<div class="sub">${esc([pes?retMot(f):f.categoria,f.forma,(contaPor(f.conta_id)||{}).nome].filter(Boolean).join(' · '))}</div>${f.pago_em?'':vencido(f)?'<span class="tag bad">vencida</span>':f.vencimento===h?'<span class="tag bad">vence hoje</span>':'<span class="tag">a pagar</span>'}</span><span class="n">${brl(saiVal(f))}<div style="margin-top:4px">${f.pago_em?'':`<button class="btn sm" data-fb="${esc(f.id)}">Paguei</button> `}<button class="btn sm" data-fe="${esc(f.id)}">Editar</button></div></span></li>`;
  let lim=pes?'':barLimites(ym);
  if(pes){const L0=+prolab().valor||0,us=som(retiradasMes(ym)),fal=som(t.filter(f=>aberto(f)&&String(f.vencimento)<=ym+'-31')),resta=L0-us,pct=L0>0?Math.min(100,us/L0*100):0,r=resultado(ym+'-01',diaMes(ym,31));
    lim=`<div style="margin:12px 0 0">${L0>0?`<p style="margin:0 0 4px">Limite de ${MES[+ym.slice(5)-1]}: <b class="${resta<0?'down':''}">${resta>=0?brl(resta)+' ainda pode sair':brl(-resta)+' acima do limite'}</b></p><div style="height:10px;border-radius:6px;background:rgba(147,163,196,.18);overflow:hidden"><i style="display:block;height:100%;width:${pct}%;background:${resta<0?'var(--bad)':pct>80?'var(--gold)':'var(--ok)'}"></i></div><p class="sub" style="margin:4px 0 0">${brl(us)} retirado de ${brl(L0)}${fal>0?'. Com '+brl(fal)+' ainda a pagar, '+(resta-fal>=0?'sobram '+brl(resta-fal):'passa '+brl(fal-resta)+' do limite'):''}.</p>`:`<p class="sub" style="margin:0">Sem limite mensal definido.</p>`}
    ${r.ok&&us>0&&r.ll<us?`<p class="down" style="margin:6px 0 0">Este mês já saiu ${brl(us-r.ll)} a mais que o lucro até agora (${brl(r.ll)}).</p>`:''}
    <div class="row" style="gap:6px;margin-top:8px"><button class="btn sm" id="fnLim">${L0>0?'Alterar limite':'Definir limite'}</button><button class="btn sm" id="fnRetRel">Relatório</button></div></div>`}
  return`<div class="box" id="${pes?'bxPes':'bxEmp'}"><div class="row sp"><h3 style="margin:0">${pes?'Contas pessoais (pró-labore)':'Despesas da empresa'}</h3><button class="btn sm pri" data-nova="${pes?'pes':'emp'}">${pes?'Lançar pessoal':'Lançar despesa'}</button></div>
  <p class="sub" style="margin:4px 0 0">${pes?'Dinheiro da empresa usado para a casa. Não é despesa da empresa: sai do lucro.':'Dinheiro da empresa usado para pagar coisas da empresa.'}</p>
  <div class="kpis" style="margin:10px 0;grid-template-columns:repeat(2,minmax(0,1fr))"><div><span>Já pago</span><b>${brl(som(pg))}</b><em>${esc(P.lb)}</em></div><div><span>Ainda vai pagar</span><b class="${vc.length?'down':''}">${brl(som(ab))}</b><em>${vc.length?brl(som(vc))+' já venceu':ab.length+' conta(s)'}</em></div></div>
  ${lim}<div style="height:12px"></div>
  ${ab.length?`<ul class="tl">${ab.map(li).join('')}</ul>`:'<p class="sub">Nada a pagar neste período.</p>'}
  ${pg.length?`<details style="margin-top:8px"${ab.length?'':' open'}><summary style="cursor:pointer;min-height:40px;display:flex;align-items:center"><b>Já pagas (${pg.length})</b></summary><ul class="tl">${pg.map(li).join('')}</ul></details>`:''}</div>`;
}
// Lançar ou editar uma saída: da empresa ou pessoal, paga ou a pagar.
function dlgSaida(f,pes0){
  const n=!f,tec=saiTec(f),h=hoje();f=f||{categoria:pes0?'Pró-labore':'',vencimento:h};
  let pes=saiPes(f),pago=n||!!f.pago_em,mot=n?MOTIVOS[0]:retMot(f);
  const era=!!f.pago_em,cats=[...new Set([...CAT_PAGAR.filter(c=>!RETIR.includes(c)),...(!pes&&f.categoria?[f.categoria]:[])])];
  const mots=[...new Set([...MOTIVOS,...(!n&&pes&&String(f.descricao||'').startsWith('Retirada para casa')?[mot]:[])])];if(!mots.includes(mot))mot='Outro';
  const pr=(id,ops,v)=>`<div class="chips" id="${id}">${ops.map(([k,l])=>`<button type="button" class="chip" data-k="${k}" aria-pressed="${k===v}">${l}</button>`).join('')}</div>`;
  abrirDlg(`${cab(n?'Lançar saída':'Editar saída',tec?'Ligada a um pedido ao fornecedor ou nota de entrada':'Dinheiro que saiu ou vai sair da empresa')}<form class="in" id="fSa">
    ${tec?'':`<label>Esse dinheiro é para quê?</label>${pr('saD',[['emp','Pagar algo da empresa'],['pes','Uso pessoal (pró-labore)']],pes?'pes':'emp')}`}
    <label for="saDesc">Qual foi a despesa?</label><input id="saDesc" maxlength="200" value="${esc(n?'':pes?retTxt(f)||(String(f.descricao||'').startsWith('Retirada para casa')?'':f.descricao):f.descricao)}" placeholder="Ex.: conta de luz, gasolina, boleto da Trentino">
    <div id="saCatW"${tec?' hidden':''}><label for="saCat">Tipo</label><select id="saCat"></select></div>
    <label>Situação</label>${pr('saP',[['pago','Já foi paga'],['ab','Ainda vai pagar']],pago?'pago':'ab')}
    <div class="f2"><div><label for="saVal">Valor (R$)</label><input id="saVal" inputmode="decimal" required value="${n?'':String(saiVal(f)).replace('.',',')}"></div>
    <div><label for="saData" id="saDataL"></label><input id="saData" type="date" required></div>
    <div><label for="saForma">Forma de pagamento</label><select id="saForma"><option value="">Não informada</option>${FORMAS.filter(x=>x!=='A prazo (fiado)'||x===f.forma).map(x=>`<option ${x===f.forma?'selected':''}>${x}</option>`).join('')}</select></div>
    <div><label for="saConta" id="saContaL"></label><select id="saConta">${optContas(f.conta_id)}</select></div>
    <div id="saDiW"><label for="saDi">Fornecedor (opcional)</label><select id="saDi"><option value="">—</option>${S.dist.filter(d=>d.situacao==='parceiro'||d.id===f.distribuidor_id).map(d=>`<option value="${esc(d.id)}" ${d.id===f.distribuidor_id?'selected':''}>${esc(d.nome)}</option>`).join('')}</select></div>
    ${n?'<div id="saRepW"><label for="saRep">Repetir por quantos meses?</label><input id="saRep" inputmode="numeric" value="1"><div class="sub">1 = só esta vez. Cada mês entra com o valor cheio.</div></div>':''}</div>
    ${tec?'':`<label for="saObs">Observação (opcional)</label><input id="saObs" value="${esc(f.obs)}">`}
    <div class="row sp" style="margin-top:14px">${n?'<span></span>':'<button type="button" class="btn" id="saDel">Excluir</button>'}<div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  const pinta=()=>{
    $('saCat').innerHTML=(pes?mots:cats).map(c=>`<option ${c===(pes?mot:f.categoria||'Combustível')?'selected':''}>${esc(c)}</option>`).join('');
    $('saDiW').hidden=pes;
    $('saDataL').textContent=pago?'Pago em':'Vence em';$('saContaL').textContent=pago?'Saiu de':'Vai sair de';if($('saRepW'))$('saRepW').hidden=pago};
  const ligar=(id,fn)=>{const e=$(id);if(e)e.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{e.querySelectorAll('[data-k]').forEach(x=>x.setAttribute('aria-pressed',x===b));fn(b.dataset.k);pinta()})};
  ligar('saD',k=>pes=k==='pes');
  ligar('saP',k=>{pago=k==='pago';$('saData').value=pago?f.pago_em||h:n?$('saData').value:f.vencimento});
  $('saData').value=pago?f.pago_em||h:f.vencimento;pinta();
  $('saCat').onchange=()=>{if(pes)mot=val('saCat');else f={...f,categoria:val('saCat')}};
  $('saForma').onchange=()=>{const c=contaDaForma(val('saForma'));if(c&&!$('saConta').value)$('saConta').value=c};
  $('fSa').onsubmit=async e=>{e.preventDefault();
    const v=numIn(val('saVal')),d=val('saData')||h;if(!v||v<=0){toast('Informe o valor');return}
    if(pago&&!val('saConta')){toast('Escolha de qual conta o dinheiro saiu');return}
    const tx=val('saDesc'),cat=tec?f.categoria:pes?(RETIR.includes(f.categoria)?f.categoria:'Pró-labore'):val('saCat')||'Outros';
    const o={tipo:'pagar',categoria:cat,descricao:pes?'Retirada para casa · '+val('saCat')+(tx?' · '+tx.replace(/\s*·\s*/g,', '):''):tx||cat,
      valor:tec&&pago?+f.valor:v,valor_pago:pago?v:null,pago_em:pago?d:null,
      vencimento:!pago?d:n||(era&&f.pago_em===f.vencimento)?d:f.vencimento,
      forma:val('saForma')||null,conta_id:val('saConta')||null,distribuidor_id:pes?null:val('saDi')||null};
    if(!tec)o.obs=val('saObs')||null;
    try{
      if(n){const rep=pago?1:Math.max(1,Math.min(36,parseInt(val('saRep'))||1)),q=[];for(let i=0;i<rep;i++)q.push(ins('crm_financeiro',{...o,vencimento:addMes(o.vencimento,i),parcela:rep>1?(i+1)+'/'+rep:null}).replace(/ returning id$/,''));await salvar(q.join(';\n'),['fin'],pago?'Saída registrada':'Conta a pagar lançada')}
      else await salvar(upd('crm_financeiro',f.id,o),['fin'],'Saída salva');
      fechar()}catch(x){}};
  if($('saDel'))$('saDel').onclick=async()=>{const b=$('saDel');if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Confirmar exclusão';return}try{await salvar(`delete from crm_financeiro where id=${L(f.id)}`,['fin'],'Saída excluída');fechar()}catch(x){}};
}
// texto da retirada: "Retirada para casa · <motivo> · <em que foi gasto>"
const retMot=f=>{const d=String(f.descricao||'');return d.startsWith('Retirada para casa')?(d.split(' · ')[1]||'Outro'):(d||f.categoria||'Retirada')};
const retTxt=f=>{const d=String(f.descricao||'');return d.startsWith('Retirada para casa')?d.split(' · ').slice(2).join(' · '):''};
function dlgRelRet(){
  const ms=[...new Set(S.fin.filter(f=>f.tipo==='pagar'&&f.pago_em&&RETIR.includes(f.categoria)).map(f=>String(f.pago_em||f.vencimento).slice(0,7)))].sort().reverse();
  const ym=hoje().slice(0,7);if(!ms.includes(ym))ms.unshift(ym);
  const nm=m=>['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][+m.slice(5)-1]+' de '+m.slice(0,4);
  abrirDlg(`${cab('Relatório das retiradas para a casa','Tudo o que saiu da empresa para despesas pessoais (pró-labore)')}<div class="in">
    <label for="rrM">Mês</label><select id="rrM">${ms.map(m=>`<option value="${m}">${nm(m)}</option>`).join('')}<option value="ano">Ano de ${ym.slice(0,4)} inteiro</option></select>
    <div id="rrPrev" style="margin:12px 0"></div>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri" id="rrCsv">Baixar planilha (Excel)</button><button class="btn" id="rrPdf">Imprimir ou salvar em PDF</button><button class="btn" data-x>Fechar</button></div>
    <p class="note" style="margin-bottom:0">Entra o que foi registrado no app Rota ("Retirada para a casa") e aqui no CRM, com o motivo e o que foi escrito em "Em que foi gasto?".</p></div>`);
  const dados=()=>{const m=$('rrM').value,pre=m==='ano'?ym.slice(0,4):m;const l=S.fin.filter(f=>f.tipo==='pagar'&&f.pago_em&&RETIR.includes(f.categoria)&&String(f.pago_em||f.vencimento).startsWith(pre)).sort((a,b)=>String(a.pago_em||a.vencimento).localeCompare(String(b.pago_em||b.vencimento)));
    const v=f=>+(f.valor_pago??f.valor)||0,por={};l.forEach(f=>{const k=retMot(f);por[k]=(por[k]||0)+v(f)});
    return{m,tit:m==='ano'?'Ano de '+pre:nm(m),l,v,por,tot:l.reduce((s,f)=>s+v(f),0),lim:+prolab().valor||0}};
  const prev=()=>{const d=dados();$('rrPrev').innerHTML=`<p style="margin:0"><b style="font-size:22px">${brl(d.tot)}</b> <span class="sub">em ${d.l.length} retirada(s)${d.m!=='ano'&&d.lim>0?' · limite do mês '+brl(d.lim):''}</span></p>${Object.keys(d.por).length?`<p class="sub" style="margin:6px 0 0">${Object.entries(d.por).sort((a,b)=>b[1]-a[1]).map(([k,x])=>esc(k)+' '+brl(x)).join(' · ')}</p>`:''}`};
  $('rrM').onchange=prev;prev();
  $('rrCsv').onclick=()=>{const d=dados();const q=v=>{v=String(v??'');return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};const L2=[];const ln=(...c)=>L2.push(c.map(q).join(';'));
    ln('Retiradas para a casa (pró-labore) - Aguiar Representações');ln('Período',d.tit);ln('Total retirado (R$)',nBR(d.tot));if(d.m!=='ano'&&d.lim>0)ln('Limite do mês (R$)',nBR(d.lim));ln('');
    ln('POR MOTIVO');ln('Motivo','Total (R$)');Object.entries(d.por).sort((a,b)=>b[1]-a[1]).forEach(([k,x])=>ln(k,nBR(x)));ln('');
    ln('TODAS AS RETIRADAS');ln('Data','Motivo','Em que foi gasto','Saiu de','Observação','Valor (R$)');
    d.l.forEach(f=>ln(fd(f.pago_em||f.vencimento),retMot(f),retTxt(f),(contaPor(f.conta_id)||{}).nome||'',f.obs&&f.obs!=='Registrado no Rota'?f.obs:'',nBR(d.v(f))));
    const blob=new Blob(['\ufeff'+L2.join('\r\n')],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Retiradas para a casa '+(d.m==='ano'?ym.slice(0,4):d.m)+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);toast('Planilha baixada.')};
  $('rrPdf').onclick=()=>{const d=dados();fechar();let el=$('relPrint');if(!el){el=document.createElement('div');el.id='relPrint';document.body.appendChild(el)}
    el.innerHTML=`<header><div><h1>Retiradas para a casa (pró-labore)</h1><p>Aguiar Representações · CNPJ 43.684.591/0001-76</p></div><div class="per"><b>${esc(d.tit)}</b><br>gerado em ${fd(hoje())}</div></header>
    <section class="res"><div><span>Total retirado</span><b>${brl(d.tot)}</b></div><div><span>Retiradas</span><b>${d.l.length}</b></div>${d.m!=='ano'&&d.lim>0?`<div><span>Limite do mês</span><b>${brl(d.lim)}</b></div><div><span>${d.lim-d.tot>=0?'Sobrou do limite':'Acima do limite'}</span><b>${brl(Math.abs(d.lim-d.tot))}</b></div>`:''}</section>
    <h2>Por motivo</h2><table><thead><tr><th>Motivo</th><th class="n">Total</th></tr></thead><tbody>${Object.entries(d.por).sort((a,b)=>b[1]-a[1]).map(([k,x])=>`<tr><td>${esc(k)}</td><td class="n">${brl(x)}</td></tr>`).join('')}</tbody></table>
    <h2>Todas as retiradas</h2><table><thead><tr><th>Data</th><th>Motivo</th><th>Em que foi gasto</th><th>Saiu de</th><th class="n">Valor</th></tr></thead><tbody>${d.l.map(f=>`<tr><td>${fd(f.pago_em||f.vencimento)}</td><td>${esc(retMot(f))}</td><td>${esc(retTxt(f))}${f.obs&&f.obs!=='Registrado no Rota'?'<br><small>'+esc(f.obs)+'</small>':''}</td><td>${esc((contaPor(f.conta_id)||{}).nome||'')}</td><td class="n">${brl(d.v(f))}</td></tr>`).join('')||'<tr><td colspan="5">Nenhuma retirada neste período.</td></tr>'}</tbody></table>`;
    document.body.classList.add('imprimindo');const fim=()=>{document.body.classList.remove('imprimindo');window.removeEventListener('afterprint',fim)};window.addEventListener('afterprint',fim);setTimeout(()=>{window.print();setTimeout(fim,1500)},120)};
}
function dlgLimite(){
  const pl=prolab();
  abrirDlg(`${cab('Limite mensal para a casa','Quanto pode sair da empresa por mês para as despesas da casa')}<form class="in" id="fLm">
    <label for="lmV">Valor por mês (R$)</label><input id="lmV" inputmode="decimal" value="${pl.valor!=null?String(pl.valor).replace('.',','):''}" placeholder="Ex.: 3.000">
    <p class="note">Some as contas da casa (água, luz, internet), o mercado e uma folga para imprevistos. Vale para todos os meses, até ser alterado. Cada retirada registrada desconta deste valor, e no dia 1º o contador volta ao valor cheio.</p>
    <div class="row sp" style="margin-top:14px">${pl.valor!=null?'<button type="button" class="btn" id="lmDel">Tirar limite</button>':'<span></span>'}<div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  const grava=async v=>{try{await salvar(`insert into config(id,data) values ('financeiro',${J({prolabore:{valor:v}})}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`,['fincfg'],v==null?'Limite retirado':'Limite mensal para a casa: '+brl(v));fechar()}catch(x){}};
  $('fLm').onsubmit=e=>{e.preventDefault();const t=val('lmV').replace(/\.(?=\d{3}(\D|$))/g,'');const v=numIn(t);if(!v||v<=0){toast('Informe o valor por mês');return}grava(v)};
  if($('lmDel'))$('lmDel').onclick=()=>grava(null);
}
function caixaLucro(P,ctx){
  const r=resultado(P.a,P.b);
  const linha=(t,v,p,cls,sub)=>`<tr class="${cls||''}"><td>${t}${sub?`<div class="sub">${sub}</div>`:''}</td><td class="n">${v}</td><td class="n sub">${p||''}</td></tr>`;
  const est=r.cmvEst>0.005?` · ${brl(r.cmvEst)} estimado pela margem média de ${r.mg}%`:'';
  const aviso=!r.ok?`<div class="warn" style="margin:10px 0">Para calcular o lucro, cadastre o <b>custo</b> de cada produto (aba Produtos) ou defina uma <b>margem média</b> para estimar enquanto isso. <span class="row" style="gap:6px;margin-top:8px"><button class="btn sm pri" data-mg="1">Definir margem média</button><button class="btn sm" data-irp="1">Cadastrar custos</button></span></div>`:'';
  return`<div class="box dre"><div class="row sp"><h3 style="margin:0">Faturamento e lucro · ${esc(P.lb)}</h3>${ctx==='fin'?`<div class="chips" id="fnPer" style="margin:0">${[['mes','Este mês'],['mesant','Mês passado'],['ano','Este ano']].filter(x=>x[0]!=='mesant'||temMesAnt()).map(([v,l])=>`<button class="chip" data-p="${v}" aria-pressed="${v===dP}">${l}</button>`).join('')}</div>`:''}</div>${aviso}
  <table class="dret"><tbody>
  ${linha('Faturamento',brl(r.fat),'100%','tot',r.pedidos+' venda(s) confirmadas ou entregues')}
  ${linha('(−) Custo da mercadoria vendida',r.ok?brl(r.cmv):'—',r.ok&&r.fat?pctTxt(r.cmv/r.fat):'','',r.ok?`${brl(r.cmvReal)} com custo real${est}`:'falta custo ou margem média')}
  ${linha('= Lucro bruto',r.ok?brl(r.lb):'—',r.ok?'margem '+pctTxt(r.mb):'','res')}
  ${linha('(−) Despesas',brl(r.dT),r.ok&&r.fat?pctTxt(r.dT/r.fat):'','',Object.keys(r.desp).length?Object.keys(r.desp).sort((x,y)=>r.desp[y]-r.desp[x]).map(k=>esc(k)+' '+brl(r.desp[k])).join(' · '):'nenhuma despesa lançada no período')}
  ${linha('= Lucro líquido',r.ok?brl(r.ll):'—',r.ok?'margem '+pctTxt(r.ml):'','res big')}
  ${linha('(−) Contas pessoais (pró-labore)',brl(r.ret),'','','pagas e a pagar que vencem no período')}
  ${linha('= Ficou no negócio',r.ok?brl(r.ll-r.ret):'—','','res')}
  </tbody></table>
  <p class="note" style="margin-bottom:0">Compra de mercadoria do fornecedor não entra aqui como despesa: ela já está no custo da mercadoria vendida. Ela aparece no caixa. ${r.ok?`<button class="lnk" data-mg="1">Margem média: ${r.mg!=null?r.mg+'%':'não definida'}</button>`:''}</p></div>`;
}

// ---------- relatório
function dadosRel(a,b){
  const pv=vendasEntre(a,b).slice().sort((x,y)=>String(x.data).localeCompare(String(y.data))||(x.numero-y.numero));
  const its={};(S.itens||[]).forEach(i=>{(its[i.p]=its[i.p]||[]).push(i)});
  const cli={},pro=itensDe(pv),forma={},bai={};
  pv.forEach(p=>{const k=chaveCli(p);cli[k]=cli[k]||{n:nomePed(p),b:bairroPed(p),q:0,v:0};cli[k].q++;cli[k].v+=+p.total||0;const f=p.forma_pagamento||'Não informado';forma[f]=(forma[f]||0)+(+p.total||0);const bb=bairroPed(p);bai[bb]=(bai[bb]||0)+(+p.total||0)});
  const rec=S.fin.filter(f=>f.tipo==='receber'&&f.pago_em&&f.pago_em>=a&&f.pago_em<=b);
  const recF={};rec.forEach(f=>{const k=f.forma||'Outros';recF[k]=(recF[k]||0)+(+(f.valor_pago??f.valor)||0)});
  const tot=somaT(pv),recT=Object.values(recF).reduce((s,v)=>s+v,0);
  return{pv,its,cli,pro,forma,bai,recF,tot,recT,a,b,r:resultado(a,b)};
}
function dlgRelatorio(a,b){
  abrirDlg(`${cab('Baixar relatório','Vendas, clientes, produtos e recebimentos do período escolhido')}<div class="in">
  <div class="f2"><div><label for="rA">De</label><input type="date" id="rA" value="${esc(a)}"></div><div><label for="rB">Até</label><input type="date" id="rB" value="${esc(b)}"></div></div>
  <div class="chips" id="rAt" style="margin-top:8px">${[['mes','Este mês'],['mesant','Mês passado'],['30','Últimos 30 dias'],['ano','Este ano']].map(([v,l])=>`<button type="button" class="chip" data-r="${v}">${l}</button>`).join('')}</div>
  <div class="box" id="rPrev" style="margin-top:12px"></div>
  <div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn" data-x>Fechar</button><button class="btn" id="rCsv"><i class="ti ti-table" aria-hidden="true"></i> Planilha (Excel)</button><button class="btn pri" id="rPdf"><i class="ti ti-file-type-pdf" aria-hidden="true"></i> PDF</button></div>
  <p class="note" style="margin-bottom:0">No PDF, escolha "Salvar como PDF" na janela de impressão.</p></div>`,true);
  const prev=()=>{let x=$('rA').value,y=$('rB').value;if(!x||!y){$('rPrev').innerHTML='<span class="sub">Escolha as duas datas.</span>';return}if(x>y)[x,y]=[y,x];const d=dadosRel(x,y);
    $('rPrev').innerHTML=`<div class="row" style="gap:22px;flex-wrap:wrap"><div><span class="sub">Vendido</span><div style="font:700 22px Inter">${brl(d.tot)}</div></div><div><span class="sub">Pedidos</span><div style="font:700 22px Inter">${d.pv.length}</div></div><div><span class="sub">Clientes</span><div style="font:700 22px Inter">${Object.keys(d.cli).length}</div></div><div><span class="sub">Recebido</span><div style="font:700 22px Inter">${brl(d.recT)}</div></div></div>`};
  const h=hoje(),[y,m]=h.split('-').map(Number);
  $('rAt').querySelectorAll('[data-r]').forEach(bt=>bt.onclick=()=>{const r=bt.dataset.r;if(r==='mes'){$('rA').value=h.slice(0,8)+'01';$('rB').value=h}else if(r==='mesant'){$('rA').value=isoD(new Date(y,m-2,1));$('rB').value=isoD(new Date(y,m-1,0))}else if(r==='30'){$('rA').value=addDias(h,-29);$('rB').value=h}else{$('rA').value=h.slice(0,4)+'-01-01';$('rB').value=h}prev()});
  $('rA').onchange=prev;$('rB').onchange=prev;prev();
  const pega=()=>{let x=$('rA').value,yy=$('rB').value;if(!x||!yy){toast('Escolha as duas datas.');return null}if(x>yy)[x,yy]=[yy,x];return dadosRel(x,yy)};
  $('rCsv').onclick=()=>{const d=pega();if(d)baixarCsv(d)};
  $('rPdf').onclick=()=>{const d=pega();if(d){fechar();imprimirRel(d)}};
}
const nBR=v=>(+v||0).toFixed(2).replace('.',',');
function baixarCsv(d){
  const q=v=>{v=String(v??'');return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const L2=[];const ln=(...c)=>L2.push(c.map(q).join(';'));
  ln('Relatório de vendas - Aguiar Representações');ln('Período',fd(d.a)+' a '+fd(d.b));ln('Total vendido (R$)',nBR(d.tot));ln('Pedidos',d.pv.length);ln('Recebido no período (R$)',nBR(d.recT));if(d.r.ok){ln('Custo da mercadoria (R$)',nBR(d.r.cmv));ln('Lucro bruto (R$)',nBR(d.r.lb));ln('Despesas (R$)',nBR(d.r.dT));ln('Lucro líquido (R$)',nBR(d.r.ll));if(d.r.cmvEst>0.005)ln('Obs.','Parte do custo estimada pela margem média de '+d.r.mg+'%')}ln('');
  ln('VENDAS');ln('Data','Pedido','Cliente','Bairro','Origem','Situação','Forma de pagamento','Produtos','Total (R$)');
  d.pv.forEach(p=>ln(fd(p.data),p.numero,nomePed(p),bairroPed(p),ORI[p.origem]||p.origem,STP[p.status]||p.status,p.forma_pagamento||'',(d.its[p.id]||[]).map(i=>`${+i.q}x ${i.d}`).join(', '),nBR(p.total)));
  ln('');ln('POR CLIENTE');ln('Cliente','Bairro','Pedidos','Total (R$)','% das vendas');
  Object.values(d.cli).sort((a,b)=>b.v-a.v).forEach(c=>ln(c.n,c.b,c.q,nBR(c.v),Math.round(c.v/(d.tot||1)*100)+'%'));
  ln('');ln('POR PRODUTO');ln('Produto','Quantidade','Total (R$)');
  Object.keys(d.pro).sort((a,b)=>d.pro[b].v-d.pro[a].v).forEach(n=>ln(n,String(+d.pro[n].q.toFixed(2)).replace('.',','),nBR(d.pro[n].v)));
  ln('');ln('POR BAIRRO');ln('Bairro','Total (R$)');Object.keys(d.bai).sort((a,b)=>d.bai[b]-d.bai[a]).forEach(k=>ln(k,nBR(d.bai[k])));
  ln('');ln('POR FORMA DE PAGAMENTO (vendas)');ln('Forma','Total (R$)');Object.keys(d.forma).forEach(k=>ln(k,nBR(d.forma[k])));
  ln('');ln('RECEBIDO NO CAIXA NO PERÍODO');ln('Forma','Total (R$)');Object.keys(d.recF).forEach(k=>ln(k,nBR(d.recF[k])));
  const blob=new Blob(['﻿'+L2.join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`Relatorio vendas ${d.a} a ${d.b}.csv`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
  toast('Planilha baixada. Abre no Excel ou no Google Planilhas.');
}
function imprimirRel(d){
  let el=$('relPrint');if(!el){el=document.createElement('div');el.id='relPrint';document.body.appendChild(el)}
  const tb=(cab,rows)=>`<table><thead><tr>${cab.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  el.innerHTML=`<header><div><h1>Relatório de vendas</h1><p>Aguiar Representações · CNPJ 43.684.591/0001-76</p></div><div class="per"><b>${fd(d.a)} a ${fd(d.b)}</b><br>gerado em ${fd(hoje())}</div></header>
  <section class="res"><div><span>Total vendido</span><b>${brl(d.tot)}</b></div><div><span>Pedidos</span><b>${d.pv.length}</b></div><div><span>Ticket médio</span><b>${brl(d.pv.length?d.tot/d.pv.length:0)}</b></div><div><span>Clientes</span><b>${Object.keys(d.cli).length}</b></div><div><span>Recebido no caixa</span><b>${brl(d.recT)}</b></div></section>${d.r.ok?`<section class="res"><div><span>Faturamento</span><b>${brl(d.r.fat)}</b></div><div><span>Custo da mercadoria</span><b>${brl(d.r.cmv)}</b></div><div><span>Lucro bruto</span><b>${brl(d.r.lb)} <small>${pctTxt(d.r.mb)}</small></b></div><div><span>Despesas</span><b>${brl(d.r.dT)}</b></div><div><span>Lucro líquido</span><b>${brl(d.r.ll)} <small>${pctTxt(d.r.ml)}</small></b></div></section>${d.r.cmvEst>0.005?`<p style="color:#666;margin:0 0 8px">Parte do custo foi estimada pela margem média de ${d.r.mg}%.</p>`:''}`:''}
  <h2>Clientes</h2>${tb(['Cliente','Bairro','Pedidos','Total','%'],Object.values(d.cli).sort((a,b)=>b.v-a.v).map(c=>`<tr><td>${esc(c.n)}</td><td>${esc(c.b)}</td><td class="n">${c.q}</td><td class="n">${brl(c.v)}</td><td class="n">${Math.round(c.v/(d.tot||1)*100)}%</td></tr>`))}
  <div class="two"><div><h2>Produtos</h2>${Object.keys(d.pro).length?tb(['Produto','Qtd','Total'],Object.keys(d.pro).sort((a,b)=>d.pro[b].v-d.pro[a].v).map(n=>`<tr><td>${esc(n)}</td><td class="n">${+d.pro[n].q.toFixed(2)}</td><td class="n">${brl(d.pro[n].v)}</td></tr>`)):'<p>Vendas sem produtos detalhados.</p>'}</div>
  <div><h2>Bairros</h2>${tb(['Bairro','Total'],Object.keys(d.bai).sort((a,b)=>d.bai[b]-d.bai[a]).map(k=>`<tr><td>${esc(k)}</td><td class="n">${brl(d.bai[k])}</td></tr>`))}
  <h2>Formas de pagamento</h2>${tb(['Forma','Vendido','Recebido'],[...new Set([...Object.keys(d.forma),...Object.keys(d.recF)])].map(k=>`<tr><td>${esc(k)}</td><td class="n">${brl(d.forma[k]||0)}</td><td class="n">${brl(d.recF[k]||0)}</td></tr>`))}</div></div>
  <h2>Todas as vendas</h2>${tb(['Data','Nº','Cliente','Produtos','Pagamento','Total'],d.pv.map(p=>`<tr><td>${fd(p.data)}</td><td>${p.numero}</td><td>${esc(nomePed(p))}<br><small>${esc(bairroPed(p))} · ${esc(ORI[p.origem]||'')}</small></td><td><small>${esc((d.its[p.id]||[]).map(i=>`${+i.q}× ${i.d}`).join(', '))}</small></td><td>${esc(p.forma_pagamento||'')}</td><td class="n">${brl(p.total)}</td></tr>`))}`;
  document.body.classList.add('imprimindo');
  const fim=()=>{document.body.classList.remove('imprimindo');window.removeEventListener('afterprint',fim)};
  window.addEventListener('afterprint',fim);setTimeout(()=>{window.print();setTimeout(fim,1500)},120);
}

let roV=null;
function desenhaVendas(){
  const svg=$('vChart');if(!svg)return;
  const dados=serieVendas(gPer),tot=dados.reduce((s,d)=>s+d[1],0);
  $('vTot').innerHTML=`<b style="font-size:20px;color:var(--ink)">${brl(tot)}</b> ${gPer==='dia'?'nos últimos 30 dias':gPer==='sem'?'nas últimas 12 semanas':'nos últimos 12 meses'}`;
  const draw=()=>{const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;const L=W<520?8:48,R=10,T=14,B=26,mx=Math.max(1,...dados.map(d=>d[1]));
    const nice=(()=>{const p=Math.pow(10,Math.floor(Math.log10(mx)));const s=[1,2,2.5,5,10].map(k=>k*p).find(v=>v*4>=mx)||mx;return s})();const top=nice*4;
    const X=i=>L+i/(dados.length-1)*(W-L-R),Y=v=>T+(1-v/top)*(H-T-B);
    const pts=dados.map((d,i)=>[X(i),Y(d[1])]),c=curva(pts);
    let g='';for(let k=0;k<=4;k++){const v=nice*k,y=Y(v);g+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="rgba(160,185,255,.10)"/>`+(W>=520?`<text x="${L-8}" y="${y+4}" text-anchor="end" fill="#93A3C4" font-size="11">${esc(v>=1000?(v/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil':String(Math.round(v)))}</text>`:'')}
    const step=Math.ceil(dados.length/(W<520?5:12));dados.forEach((d,i)=>{if(i%step===0||i===dados.length-1)g+=`<text x="${X(i)}" y="${H-6}" text-anchor="middle" fill="#93A3C4" font-size="11">${esc(d[0])}</text>`});
    const li=dados.length-1;
    svg.innerHTML=`<defs><linearGradient id="vg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3D8BFF" stop-opacity=".45"/><stop offset="1" stop-color="#3D8BFF" stop-opacity="0"/></linearGradient><filter id="gl" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${g}<path d="${c} L${X(li)},${Y(0)} L${X(0)},${Y(0)} Z" fill="url(#vg)"/><path d="${c}" fill="none" stroke="#7FB2FF" stroke-width="2.5" filter="url(#gl)" stroke-linecap="round"/><circle cx="${pts[li][0]}" cy="${pts[li][1]}" r="5" fill="#E8AF3D" stroke="#060F24" stroke-width="2"/>${dados.map((d,i)=>`<circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="9" fill="transparent"><title>${esc(d[0])}: ${esc(brl(d[1]))}</title></circle>`).join('')}`;
  };
  draw();if(roV)roV.disconnect();roV=new ResizeObserver(draw);roV.observe(svg);
}
function bindComuns(root){
  root.querySelectorAll('[data-dez]').forEach(b=>b.onclick=()=>irPara('dez'));
  root.querySelectorAll('[data-alvo]').forEach(b=>b.onclick=dlgMeta);
  root.querySelectorAll('[data-pg]').forEach(b=>b.onclick=()=>dlgBaixa(S.fin.find(f=>f.id===b.dataset.pg)));
  root.querySelectorAll('button[data-pr]').forEach(b=>b.onclick=()=>dlgProd(S.prod.find(p=>p.id===b.dataset.pr)));
  root.querySelectorAll('[data-tf]').forEach(b=>b.onclick=()=>salvar(`update crm_tarefas set feita=true, feita_em=now() where id=${L(b.dataset.tf)}`,['tar'],'Tarefa concluída'));
  root.querySelectorAll('[data-cli]').forEach(b=>b.onclick=()=>fichaCliente(b.dataset.cli));
  root.querySelectorAll('[data-ped]').forEach(b=>b.onclick=()=>dlgPedido(S.ped.find(p=>p.id===b.dataset.ped)));
}

// ================= CLIENTES =================
let fCli='ativos',bCli='';
const DNC=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
// Roteiro por zona (geral.roteiro, desde 04/01/2027): mesma regra da Rota, ver docs/rota.md
const rotN=()=>S.geral&&S.geral.roteiro&&Array.isArray(S.geral.roteiro.regioes)?S.geral.roteiro:null;
const rotVale=()=>{const t=rotN();return !!t&&hoje()>=t.inicio};
const regs=()=>rotVale()?rotN().regioes:(S.geral&&Array.isArray(S.geral.regioes))?S.geral.regioes:[];
const altCli=(r,c)=>{const ci=normN(c.cidade);return ci.length>=4?(r.alt||[]).find(a=>a.cidades.some(x=>normN(x).startsWith(ci)))||null:null};
const quandoReg=(r,c)=>r.tipo==='semana'?DNC[r.dia]+(r.semanas?', '+(c&&altCli(r,c)?'30 em 30':'15 em 15')+' dias':''):r.semDia?'Sem dia fixo':'15 em 15 dias';
const semRot=iso=>{const t=rotN();return Math.floor(Math.round((new Date(iso+'T12:00')-new Date(t.inicio+'T12:00'))/864e5)/7)%(+t.semanas||2)+1};
const normN=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
function regiaoCli(c,rs=regs()){const ci=normN(c.cidade),b=normN(c.bairro);
  for(const r of rs){if(ci.length>=4&&ci!=='aracaju'&&(r.cidades||[]).some(x=>normN(x).startsWith(ci)))return r}
  if(b&&(!ci||ci==='aracaju'))for(const r of rs){if((r.bairros||[]).some(x=>normN(x)===b))return r}
  return c.regiao?rs.find(x=>x.id===c.regiao)||null:null}
function boxRoteiro(){
  const t=rotN(),rs=t?t.regioes:regs();if(!rs.length)return'';
  const at=S.cli.filter(c=>c.status!=='inativo'),por={};at.forEach(c=>{const r=regiaoCli(c,rs);const k=r?r.id:'_';(por[k]=por[k]||[]).push(c)});
  const sem=por['_']||[];
  const lin=r=>{const l=por[r.id]||[],bs={};l.forEach(c=>{const k=r.tipo==='interior'?(c.cidade||'?'):(c.bairro||'?');bs[k]=(bs[k]||0)+1});
    return`<tr><td style="white-space:nowrap"><b>${r.tipo==='semana'?DNC[r.dia]:quandoReg(r)}</b></td><td><b>${esc(r.nome)}</b>${r.alt?`<div class="sub">Uma vez ${r.alt.map(a=>esc(a.nome)).join(', outra vez ')}</div>`:''}<div class="sub">${Object.entries(bs).sort((a,b)=>b[1]-a[1]).map(([k,n])=>esc(k)+' ('+n+')').join(' · ')||'nenhum cliente ainda'}</div></td><td class="n">${l.length}</td></tr>`};
  return`<details class="box" style="margin:10px 0" open><summary style="cursor:pointer;font-weight:600">Roteiro da semana · ${at.length-sem.length} clientes em ${(n=>n+(n===1?' região':' regiões'))(rs.filter(r=>(por[r.id]||[]).length).length)}</summary>
  <p class="sub" style="margin:6px 0 0">${t?`${rotVale()?`Esta é a semana da <b>${esc((rs.find(r=>r.zona&&r.semanas.includes(semRot(hoje())))||{}).zona||'')}</b>.`:`Vale a partir de <b>${fd(t.inicio)}</b>. Até lá, segue o roteiro antigo.`} Uma semana em cada zona: cada cliente recebe visita de 15 em 15 dias. Na terça da BR, Lagarto e Estância se alternam (30 em 30 dias).`:'Cada dia da semana tem uma região.'} No app da Rota, o Vlamir pode trocar a região de qualquer dia ("Trocar região"), e a rota do dia é refeita com os clientes daquela região. Cliente novo entra na região pelo bairro ou pela cidade.</p>
  <div class="scroll"><table style="margin-top:8px"><thead><tr><th>Dia</th><th>Região e bairros</th><th class="n">Clientes</th></tr></thead><tbody>${[...new Set(rs.filter(r=>r.tipo==='semana').map(r=>r.zona||''))].map(z=>{const l=rs.filter(r=>r.tipo==='semana'&&(r.zona||'')===z).sort((a,b)=>a.dia-b.dia);return(z?`<tr><td colspan="2"><b>Semana da ${esc(z)}</b></td><td class="n"><b>${l.reduce((n,r)=>n+(por[r.id]||[]).length,0)}</b></td></tr>`:'')+l.map(lin).join('')}).join('')}${rs.filter(r=>r.tipo!=='semana').map(lin).join('')}</tbody></table></div>
  ${sem.length?`<p class="warn" style="margin-bottom:0"><b>${sem.length} cliente(s) ativos sem região</b> (sem bairro, ou bairro e cidade fora das regiões). Complete o endereço para entrarem na rota: ${sem.map(c=>`<button class="lnk" data-cli="${esc(c.id)}">${esc(c.nome)}</button>`).join(', ')}.</p>`:''}</details>`;
}
function vClientes(){
  const h=hoje();
  const aRec={};S.fin.filter(f=>f.tipo==='receber'&&aberto(f)&&f.cliente_id).forEach(f=>aRec[f.cliente_id]=(aRec[f.cliente_id]||0)+(+f.valor||0));
  const ym=h.slice(0,7),vMes={};S.ped.filter(p=>vendaOk(p)&&String(p.data).startsWith(ym)).forEach(p=>vMes[p.cliente_id]=(vMes[p.cliente_id]||0)+(+p.total||0));
  let l=S.cli.filter(c=>fCli==='todos'||(fCli==='ativos'&&c.status!=='inativo')||(fCli==='inativos'&&c.status==='inativo')||(fCli==='risco'&&faixa(c)==='risco')||(fCli==='devendo'&&aRec[c.id]));
  const q=bCli.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  if(q)l=l.filter(c=>[c.nome,c.bairro,c.cidade,c.cod,c.cnpj,c.contato,c.obs].join(' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').includes(q));
  const cont=k=>S.cli.filter(c=>k==='ativos'?c.status!=='inativo':k==='inativos'?c.status==='inativo':k==='risco'?faixa(c)==='risco':k==='devendo'?aRec[c.id]:true).length;
  $('v-clientes').innerHTML=`
  <div class="row sp"><h2>Carteira de clientes</h2><button class="btn pri" id="cNovo">Novo cliente</button></div>
  <p class="note">Mesma base do app Rota: o que muda aqui aparece lá, e as visitas de lá aparecem na ficha de cada cliente.</p>
  ${boxRoteiro()}
  ${chips('cF',[['ativos','Ativos ('+cont('ativos')+')'],['risco','Em risco ('+cont('risco')+')'],['devendo','Com conta aberta ('+cont('devendo')+')'],['inativos','Inativos ('+cont('inativos')+')'],['todos','Todos ('+S.cli.length+')']],fCli)}
  <input id="cBusca" placeholder="Buscar por nome, bairro, código, CNPJ ou contato" aria-label="Buscar cliente" value="${esc(bCli)}">
  <div class="scroll" style="margin-top:8px"><table class="stack"><thead><tr><th>Cliente</th><th>Bairro e rota</th><th>Última compra</th><th class="n">Vendas no mês</th><th class="n">A receber</th></tr></thead><tbody>
  ${l.slice(0,400).map(c=>{const d=diasSem(c),fx=faixa(c);return`<tr class="click" data-cli="${esc(c.id)}"><td><button class="lnk">${esc(c.nome)}</button><div class="sub">${esc([c.cod?'Cód. '+c.cod:'',c.segmento||c.obs||''].filter(Boolean).join(' · '))}</div></td><td>${esc(c.bairro||'')}${(()=>{const r=regiaoCli(c);return r?`<div class="sub">${quandoReg(r,c)} · ${esc(r.nome)}</div>`:''})()}</td><td>${c.ultVenda?fd(c.ultVenda)+' <span class="tag '+(fx==='risco'?'bad':fx==='ok'?'ok':'')+'">'+nd(d)+'</span>':'<span class="sub">sem registro</span>'}${c.status==='inativo'?' <span class="tag">inativo</span>':''}</td><td class="n">${vMes[c.id]?brl(vMes[c.id]):''}</td><td class="n">${aRec[c.id]?brl(aRec[c.id]):''}</td></tr>`}).join('')}
  </tbody></table></div>${l.length>400?`<p class="note">Mostrando 400 de ${l.length}. Use a busca para achar os demais.</p>`:''}${!l.length?'<div class="empty">Nenhum cliente neste filtro.</div>':''}`;
  onChips('cF',v=>{fCli=v;vClientes()});
  const bi=$('cBusca');bi.oninput=()=>{bCli=bi.value;const p=bi.selectionStart;vClientes();const n=$('cBusca');n.focus();n.setSelectionRange(p,p)};
  $('cNovo').onclick=()=>dlgCliente(null);
  $('v-clientes').querySelectorAll('[data-cli]').forEach(tr=>tr.onclick=()=>fichaCliente(tr.dataset.cli));
}
function abrirDlg(html,wide){const d=$('dlg');$('dlgBody').innerHTML=html;d.style.width=wide?'min(980px,96vw)':'';if(!d.open)d.showModal();d.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>d.close())}
const fechar=()=>$('dlg').close();
const cab=(t,sub)=>`<div class="dh"><div><h2>${esc(t)}</h2>${sub?`<div class="sub">${sub}</div>`:''}</div><button class="btn sm" data-x type="button">Fechar</button></div>`;
const val=id=>($(id)?.value??'').trim();

function fichaCliente(id){
  const c=cliPor(id);if(!c)return;
  const h=hoje();
  const peds=S.ped.filter(p=>p.cliente_id===id);
  const fins=S.fin.filter(f=>f.cliente_id===id);
  const vis=S.vis.filter(v=>v.cliente_id===id);
  const ints=S.int.filter(i=>i.cliente_id===id);
  const tars=S.tar.filter(t=>t.cliente_id===id&&!t.feita);
  const tl=[...vis.map(v=>({d:v.data+'T'+(v.hora||'00:00'),t:'Visita',x:RES[v.resultado]||v.resultado,v:v.valor,o:v.obs})),
    ...peds.map(p=>({d:p.data+'T23:59',t:'Pedido #'+p.numero,x:STP[p.status]+' · '+ORI[p.origem],v:p.total,ped:p.id})),
    ...ints.map(i=>({d:i.quando,t:i.tipo[0].toUpperCase()+i.tipo.slice(1),x:i.resumo}))].sort((a,b)=>b.d.localeCompare(a.d)).slice(0,60);
  const tot12=peds.filter(p=>vendaOk(p)&&p.data>=addDias(h,-365)).reduce((s,p)=>s+(+p.total||0),0);
  const nP=peds.filter(vendaOk).length;
  const abertoC=fins.filter(f=>f.tipo==='receber'&&aberto(f));
  abrirDlg(`${cab(c.nome,[c.cod?'Cód. '+esc(c.cod):'',esc([c.end,c.bairro,c.cidade].filter(Boolean).join(', '))].filter(Boolean).join(' · '))}
  <div class="in">
    <div class="row">${zapBt(c.tel,c.nome,'WhatsApp '+esc(c.tel),'dark sm')}<button class="btn pri sm" id="fcPed">Novo pedido</button><button class="btn sm" id="fcInt">Registrar contato</button><button class="btn sm" id="fcTar">Criar tarefa</button><button class="btn sm" id="fcEd">Editar dados</button></div>
    <div class="kpis"><div><span>Comprou em 12 meses</span><b>${brlK(tot12)}</b></div><div><span>Ticket médio</span><b>${brlK(nP?peds.filter(vendaOk).reduce((s,p)=>s+(+p.total||0),0)/nP:0)}</b></div><div><span>Última compra</span><b>${c.ultVenda?fd(c.ultVenda):'—'}</b><em>${c.ultVenda?nd(diasSem(c)):''}</em></div><div><span>Em aberto</span><b class="${abertoC.some(vencido)?'down':''}">${brlK(abertoC.reduce((s,f)=>s+(+f.valor||0),0))}</b></div></div>
    ${c.cnpj||c.contato||c.email||c.limite?`<p class="sub">${[c.cnpj&&'CNPJ/CPF '+esc(c.cnpj),c.contato&&'Contato: '+esc(c.contato),c.email&&esc(c.email),c.limite&&'Limite de crédito '+brl(c.limite)].filter(Boolean).join(' · ')}</p>`:''}
    ${tars.length?`<h3>Tarefas abertas</h3><ul class="tl">${tars.map(t=>`<li><span>${t.vence_em?fd(t.vence_em):''}</span><span>${esc(t.titulo)}</span><button class="btn sm" data-tf="${esc(t.id)}">Feita</button></li>`).join('')}</ul>`:''}
    ${abertoC.length?`<h3>Contas em aberto</h3><table><tbody>${abertoC.map(f=>`<tr><td>${esc(f.descricao)}${f.parcela?' · '+esc(f.parcela):''}</td><td>${fd(f.vencimento)} ${vencido(f)?'<span class="tag bad">vencida</span>':''}</td><td class="n">${brl(f.valor)}</td><td><button class="btn sm" data-pg="${esc(f.id)}">Recebido</button></td></tr>`).join('')}</tbody></table>`:''}
    <h3>Histórico</h3>${tl.length?`<ul class="tl">${tl.map(e=>`<li><span>${fd(e.d)}</span><span><b>${esc(e.t)}</b> · ${esc(e.x)}${e.o?'<div class="sub">'+esc(e.o)+'</div>':''}</span><span>${e.ped?`<button class="btn sm" data-ped="${esc(e.ped)}">${brl(e.v)}</button>`:e.v?brl(e.v):''}</span></li>`).join('')}</ul>`:'<div class="empty">Sem histórico ainda. As visitas do app Rota entram aqui sozinhas.</div>'}
  </div>`);
  const d=$('dlg');bindComuns(d);
  $('fcPed').onclick=()=>dlgPedido(null,id);
  $('fcInt').onclick=()=>dlgInteracao(id);
  $('fcTar').onclick=()=>dlgTarefa(null,id);
  $('fcEd').onclick=()=>dlgCliente(c);
}
function dlgCliente(c){
  const n=!c;c=c||{status:'ativo',cidade:'Aracaju'};
  abrirDlg(`${cab(n?'Novo cliente':'Editar '+c.nome)}<form class="in" id="fC">
    <label for="xNome">Nome do estabelecimento</label><input id="xNome" required value="${esc(c.nome)}">
    <div class="f2"><div><label for="xCnpj">CNPJ ou CPF</label><input id="xCnpj" value="${esc(c.cnpj)}"></div><div><label for="xCont">Pessoa de contato</label><input id="xCont" value="${esc(c.contato)}"></div><div><label for="xTel">WhatsApp</label><input id="xTel" inputmode="tel" value="${esc(c.tel)}"></div><div><label for="xMail">E-mail</label><input id="xMail" type="email" value="${esc(c.email)}"></div><div><label for="xIe">Inscrição estadual</label><input id="xIe" inputmode="numeric" value="${esc(c.ie)}"></div></div>
    <label for="xEnd">Endereço</label><input id="xEnd" value="${esc(c.end)}">
    <div class="f2"><div><label for="xBai">Bairro</label><input id="xBai" value="${esc(c.bairro)}"></div><div><label for="xCid">Cidade</label><input id="xCid" value="${esc(c.cidade)}"></div><div><label for="xSeg">Tipo de comércio</label><input id="xSeg" list="dlSeg" value="${esc(c.segmento||c.obs)}"><datalist id="dlSeg"><option>Mercadinho</option><option>Mercearia</option><option>Supermercado</option><option>Bomboniere</option><option>Padaria</option><option>Lanchonete</option><option>Restaurante</option><option>Bar</option><option>Hotel</option><option>Pousada</option><option>Conveniência</option><option>Escola/cantina</option><option>Açougue</option></datalist></div><div><label for="xLim">Limite de crédito (R$)</label><input id="xLim" inputmode="decimal" value="${c.limite??''}"></div><div><label for="xPrazo">Prazo padrão (dias)</label><input id="xPrazo" inputmode="numeric" value="${c.prazo??''}"></div><div><label for="xSt">Situação</label><select id="xSt"><option value="ativo">Ativo</option><option value="inativo" ${c.status==='inativo'?'selected':''}>Inativo (fora da rota)</option></select></div></div>
    <p class="note">Dias de visita, localização no mapa e rota continuam sendo ajustados no app Rota.</p>
    <div class="row sp" style="margin-top:14px"><span></span><div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div>
  </form>`);
  $('fC').onsubmit=async e=>{e.preventDefault();
    const o={nome:val('xNome'),cnpj:val('xCnpj')||null,ie:val('xIe')||null,contato:val('xCont')||null,tel:val('xTel')||null,email:val('xMail')||null,end:val('xEnd')||null,bairro:val('xBai')||null,cidade:val('xCid')||null,segmento:val('xSeg')||null,limite:numIn(val('xLim')),prazo:numIn(val('xPrazo')),status:val('xSt')};
    Object.keys(o).forEach(k=>{if(o[k]===null&&n)delete o[k]});
    try{
      if(n){const id='crm'+Date.now().toString(36);await salvar(`insert into clientes(id,data) values(${L(id)},${J({...o,id,dias:[],aprox:true,desde:hoje()})})`,['cli'],'Cliente cadastrado');fichaCliente(id)}
      else{await salvar(`update clientes set data=data||${J(o)}, updated_at=now() where id=${L(c.id)}`,['cli'],'Dados salvos');fichaCliente(c.id)}
    }catch(e){}
  };
}
function dlgInteracao(cliId,proId){
  abrirDlg(`${cab('Registrar contato',esc(nomeCli(cliId||proId)))}<form class="in" id="fI">
    <label for="iTipo">Tipo</label><select id="iTipo"><option value="whatsapp">WhatsApp</option><option value="ligacao">Ligação</option><option value="visita">Visita</option><option value="reuniao">Reunião</option><option value="email">E-mail</option><option value="nota">Anotação</option></select>
    <label for="iRes">O que foi conversado</label><textarea id="iRes" required></textarea>
    <div class="row sp" style="margin-top:14px"><span></span><div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  $('fI').onsubmit=async e=>{e.preventDefault();try{await salvar(ins('crm_interacoes',{cliente_id:cliId||null,prospect_id:proId||null,tipo:val('iTipo'),resumo:val('iRes')}),['int'],'Contato registrado');cliId?fichaCliente(cliId):fechar()}catch(e){}};
}
function dlgTarefa(t,cliId,proId){
  const n=!t;t=t||{cliente_id:cliId||null,prospect_id:proId||null,vence_em:addDias(hoje(),1),prioridade:'normal'};
  abrirDlg(`${cab(n?'Novo lembrete':'Editar lembrete',t.cliente_id||t.prospect_id?esc(nomeCli(t.cliente_id||t.prospect_id)):'')}<form class="in" id="fT">
    <label for="tTit">O que fazer</label><input id="tTit" required value="${esc(t.titulo)}" placeholder="Ex.: levar amostras de pirulito na quinta">
    <div class="f2"><div><label for="tVen">Para quando</label><input id="tVen" type="date" value="${esc(t.vence_em)}"></div><div><label for="tPri">Prioridade</label><select id="tPri">${['baixa','normal','alta'].map(p=>`<option ${p===t.prioridade?'selected':''}>${p}</option>`).join('')}</select></div>
    ${!t.cliente_id&&!t.prospect_id?`<div><label for="tCli">Cliente (opcional)</label><input id="tCli" list="dlCli"></div>`:''}</div>
    <div class="row sp" style="margin-top:14px">${n?'<span></span>':'<button type="button" class="btn" id="tDel">Excluir</button>'}<div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  $('fT').onsubmit=async e=>{e.preventDefault();
    let cid=t.cliente_id;if($('tCli')&&val('tCli'))cid=acharCli(val('tCli'))?.id||null;
    const o={titulo:val('tTit'),vence_em:val('tVen')||null,prioridade:val('tPri'),cliente_id:cid,prospect_id:t.prospect_id||null};
    try{await salvar(n?ins('crm_tarefas',o):upd('crm_tarefas',t.id,o),['tar'],'Tarefa salva');cliId?fichaCliente(cliId):fechar()}catch(e){}};
  if($('tDel'))$('tDel').onclick=async()=>{try{await salvar(`delete from crm_tarefas where id=${L(t.id)}`,['tar'],'Tarefa excluída');fechar()}catch(e){}};
}
function acharCli(txt){const s=String(txt||'').trim().toLowerCase();if(!s)return null;return S.cli.find(c=>(c.nome+(c.cod?' · '+c.cod:'')).toLowerCase()===s)||S.cli.find(c=>String(c.nome).toLowerCase()===s)||S.cli.find(c=>String(c.nome).toLowerCase().includes(s))}

// ================= FUNIL (novos cadastros) =================
let bFun='';
function vFunil(){
  const q=bFun.toLowerCase();
  const l=S.pro.filter(p=>!q||[p.nome,p.bairro,p.tipo].join(' ').toLowerCase().includes(q));
  const por={};ETAPAS.forEach(([k])=>por[k]=[]);l.forEach(p=>por[etapa(p)].push(p));
  $('v-funil').innerHTML=`<div class="row sp"><h2>Novos cadastros</h2><button class="btn pri" id="nNovo">Nova oportunidade</button></div>
  <p class="note">Comércios que ainda não compram da Aguiar. Os mesmos do app Rota (aba Novos negócios): mude a etapa aqui e ela vale lá também.</p>
  <input id="nBusca" placeholder="Buscar por nome, bairro ou tipo" aria-label="Buscar oportunidade" value="${esc(bFun)}">
  <div class="kan" style="margin-top:10px">${ETAPAS.map(([k,t])=>`<div class="col"><h3>${t}<span class="sub">${por[k].length}</span></h3>${por[k].slice(0,60).map(p=>`<div class="card"><button class="lnk" data-pro="${esc(p.id)}">${esc(p.nome)}</button><div class="sub">${esc([p.tipo,p.bairro].filter(Boolean).join(' · '))}</div>${p.prox?`<div class="sub">Próximo passo: ${esc(p.prox)}</div>`:''}<select data-et="${esc(p.id)}" aria-label="Etapa de ${esc(p.nome)}">${ETAPAS.map(([v,l])=>`<option value="${v}" ${v===k?'selected':''}>${l}</option>`).join('')}</select></div>`).join('')}${por[k].length>60?`<p class="sub">+${por[k].length-60} nesta etapa</p>`:''}</div>`).join('')}</div>`;
  const bi=$('nBusca');bi.oninput=()=>{bFun=bi.value;const p=bi.selectionStart;vFunil();const n=$('nBusca');n.focus();n.setSelectionRange(p,p)};
  $('nNovo').onclick=()=>dlgProspect(null);
  $('v-funil').querySelectorAll('[data-pro]').forEach(b=>b.onclick=()=>dlgProspect(S.pro.find(p=>p.id===b.dataset.pro)));
  $('v-funil').querySelectorAll('[data-et]').forEach(s=>s.onchange=()=>{const p=S.pro.find(x=>x.id===s.dataset.et);if(s.value==='cliente')return converter(p);mudarEtapa(p,s.value)});
}
async function mudarEtapa(p,e){try{await salvar(`update prospects set data=data||${J({etapa:e,status:statusRota(e)})} where id=${L(p.id)}`,['pro'],'Etapa atualizada')}catch(x){}}
function converter(p){
  abrirDlg(`${cab('Cadastrar como cliente',esc(p.nome))}<div class="in"><p>Isto cria o cliente na carteira (e no app Rota) com os dados da oportunidade e marca a oportunidade como convertida.</p><p class="note">Depois, no app Rota, escolha os dias de visita do novo cliente.</p><div class="row" style="justify-content:flex-end"><button class="btn" data-x>Cancelar</button><button class="btn pri" id="cvOk">Cadastrar cliente</button></div></div>`);
  $('cvOk').onclick=async()=>{
    const id='crm'+Date.now().toString(36);
    const c={id,nome:p.nome,end:p.end||null,bairro:p.bairro||null,cidade:p.cidade||'Aracaju',tel:p.tel||null,lat:p.lat??null,lng:p.lng??null,aprox:p.lat==null,segmento:p.tipo||null,obs:p.tipo||null,status:'ativo',dias:[],desde:hoje(),origemProspect:p.id};
    try{await salvar(`insert into clientes(id,data) values(${L(id)},${J(c)}); update prospects set data=data||${J({etapa:'cliente',status:'cliente',clienteId:id})} where id=${L(p.id)}`,['cli','pro'],'Novo cliente na carteira');fichaCliente(id)}catch(e){}
  };
}
function dlgProspect(p){
  const n=!p;p=p||{cidade:'Aracaju',tipo:'Mercadinho'};
  const ints=n?[]:S.int.filter(i=>i.prospect_id===p.id);
  abrirDlg(`${cab(n?'Nova oportunidade':p.nome,n?'':esc(ETAPAS.find(e=>e[0]===etapa(p))[1]))}<form class="in" id="fP">
    ${n?'':`<div class="row" style="margin-bottom:6px">${zapBt(p.tel,p.nome,'WhatsApp','dark sm')}<button type="button" class="btn sm" id="pInt">Registrar contato</button><button type="button" class="btn sm" id="pTar">Criar tarefa</button>${etapa(p)!=='cliente'?'<button type="button" class="btn pri sm" id="pCv">Virou cliente</button>':''}</div>`}
    <label for="pNome">Nome</label><input id="pNome" required value="${esc(p.nome)}">
    <div class="f2"><div><label for="pTipo">Tipo</label><input id="pTipo" list="dlSeg2" value="${esc(p.tipo)}"><datalist id="dlSeg2"><option>Mercadinho</option><option>Mercearia</option><option>Supermercado</option><option>Bomboniere</option><option>Padaria</option><option>Lanchonete</option><option>Restaurante</option><option>Bar</option><option>Hotel</option><option>Pousada</option><option>Conveniência</option><option>Escola/cantina</option></datalist></div><div><label for="pTel">Telefone</label><input id="pTel" inputmode="tel" value="${esc(p.tel)}"></div><div><label for="pBai">Bairro</label><input id="pBai" value="${esc(p.bairro)}"></div><div><label for="pCid">Cidade</label><input id="pCid" value="${esc(p.cidade)}"></div></div>
    <label for="pEnd">Endereço</label><input id="pEnd" value="${esc(p.end)}">
    <div class="f2"><div><label for="pEt">Etapa</label><select id="pEt">${ETAPAS.filter(e=>e[0]!=='cliente'||etapa(p)==='cliente').map(([v,l])=>`<option value="${v}" ${v===etapa(p)?'selected':''}>${l}</option>`).join('')}</select></div><div><label for="pPot">Potencial de compra por mês (R$)</label><input id="pPot" inputmode="decimal" value="${p.potencial??''}"></div></div>
    <label for="pProx">Próximo passo</label><input id="pProx" value="${esc(p.prox)}" placeholder="Ex.: levar amostras na quinta">
    ${ints.length?`<h3>Contatos</h3><ul class="tl">${ints.map(i=>`<li><span>${fd(i.quando)}</span><span><b>${esc(i.tipo)}</b> · ${esc(i.resumo)}</span><span></span></li>`).join('')}</ul>`:''}
    <div class="row sp" style="margin-top:14px"><span class="sub">${p.fonte?'Fonte: '+esc(p.fonte):''}</span><div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  if(!n){$('pInt').onclick=()=>dlgInteracao(null,p.id);$('pTar').onclick=()=>dlgTarefa(null,null,p.id);if($('pCv'))$('pCv').onclick=()=>converter(p)}
  $('fP').onsubmit=async e=>{e.preventDefault();
    const et=val('pEt');
    const o={nome:val('pNome'),tipo:val('pTipo')||null,tel:val('pTel')||null,bairro:val('pBai')||null,cidade:val('pCid')||null,end:val('pEnd')||null,etapa:et,status:statusRota(et),potencial:numIn(val('pPot')),prox:val('pProx')||null};
    try{
      if(n){const id='p'+Date.now().toString(36);await salvar(`insert into prospects(id,data) values(${L(id)},${J({...o,id,desde:hoje(),fonte:'cadastro no CRM'})})`,['pro'],'Oportunidade cadastrada')}
      else await salvar(`update prospects set data=data||${J(o)} where id=${L(p.id)}`,['pro'],'Oportunidade salva');
      fechar();
    }catch(e){}
  };
}

// ================= ESTOQUE ACABANDO (mesma regra do app Rota) =================
const G=()=>(S.geral&&!Array.isArray(S.geral))?S.geral:{};
function giroProd(){const ini=addDias(hoje(),-30),ok=new Set(S.ped.filter(p=>['confirmado','entregue'].includes(p.status)&&String(p.data)>=ini).map(p=>p.id)),g={};(S.itens||[]).forEach(i=>{if(i.pr&&ok.has(i.p))g[i.pr]=(g[i.pr]||0)+(+i.q||0)});return g}
function estLimC(p,g){const m=(G().estoqueMin||{})[p.id];if(m!=null&&m!=='')return +m;return Math.max(G().estoqueAviso??5,Math.ceil((g[p.id]||0)/30*7))}
function acabandoC(){const g=giroProd();return S.prod.filter(p=>p.ativo&&p.estoque!=null&&+p.estoque<=estLimC(p,g)).map(p=>({p,dura:g[p.id]?Math.floor(+p.estoque/(g[p.id]/30)):null,ped:((G().estoquePedido||{})[p.id]&&+p.estoque<=+(G().estoquePedido[p.id].est))?G().estoquePedido[p.id]:null})).sort((a,b)=>(+a.p.estoque)-(+b.p.estoque))}
function boxEstoque(){const l=acabandoC();if(!l.length)return'';
  return `<div class="box" style="border:1.5px solid var(--bad)"><h3>Estoque acabando <span class="sub">· ${l.length} produto(s) · fale com o fornecedor</span></h3><ul class="tl">${l.map(x=>{const d=distPor(x.p.distribuidor_id);return`<li><span>${+x.p.estoque<=0?'<span class="tag bad">acabou</span>':'<span class="tag g">'+(+x.p.estoque)+' '+esc(x.p.unidade||'')+'</span>'}</span><span><button class="lnk" data-pr="${esc(x.p.id)}">${esc(x.p.nome)}</button><div class="sub">${x.dura!=null?'dá para uns '+x.dura+' dia(s) · ':''}${d?'fornecedor: '+esc(d.nome):'sem fornecedor no cadastro'}${x.ped?' · <b>pedido em '+fd(x.ped.em)+(x.ped.q?', '+x.ped.q+' '+esc(x.p.unidade||'un.'):'')+(x.ped.chega?', chega '+fd(x.ped.chega):'')+(x.ped.v?', '+brl(x.ped.v)+(x.ped.pg?' '+(PGF[x.ped.pg]||'')+(x.ped.np>1?' '+x.ped.np+'x':''):''):'')+'</b>':''}</div></span><span class="n"><button class="btn sm" data-pfn="${esc(x.p.id)}">${x.ped?'Novo pedido':'Anotar pedido'}</button></span></li>`}).join('')}</ul><p class="note" style="margin-bottom:0">Aparece quando sobra ${G().estoqueAviso??5} ou menos, ou menos do que uma semana de venda. O Vlamir vê o mesmo aviso no app Rota.</p></div>`}

// ================= DISTRIBUIDORES =================
let fDist='parceiro',fDistT='todos';
const TIPO={industria:'Indústria (para representar)',distribuidor:'Distribuidor',atacado:'Atacado'};
const igUrl=h=>{const u=String(h||'').replace(/^@/,'').trim();return /^[A-Za-z0-9._]{2,40}$/.test(u)?'https://instagram.com/'+u:''};
// Pesquisa de mercado: o Heitor grava crm/pesquisa.json na branch dele a cada 10 dias. A tela usa o mais novo entre a branch e a cópia do site.
const PESQ_URL=['https://raw.githubusercontent.com/denisonempreendimentosonline-hue/aguiar-rotas/claude/heitor-pesquisa/crm/pesquisa.json','pesquisa.json'];
const PDEC={testar:['ok','testar'],cotar:['g','pedir cotação'],observar:['','observar']};
let pesq=null,pesqLendo=false;
async function lerPesq(){
  if(pesqLendo)return;pesqLendo=true;
  const l=await Promise.all(PESQ_URL.map(u=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);return fetch(u,{cache:'no-cache',signal:c.signal}).then(r=>r.ok?r.json():null).catch(()=>null).finally(()=>clearTimeout(t))}));
  pesq=l.filter(x=>x&&Array.isArray(x.rodadas)).sort((a,b)=>String(b.atualizado||'').localeCompare(String(a.atualizado||'')))[0]||{erro:true};
  pesqLendo=false;if(fDist==='pesquisa'&&$('pesqBox'))$('pesqBox').innerHTML=pesqHtml();
}
function pesqHtml(){
  if(!pesq)return'<div class="empty">Abrindo a pesquisa…</div>';
  if(pesq.erro)return'<div class="empty">Não consegui abrir a pesquisa agora. Confira a internet e abra esta aba de novo pelo site aguiardistribuicao.com.br/crm.</div>';
  const lk=(u,t)=>/^https?:\/\//.test(u||'')?`<a href="${esc(u)}" target="_blank" rel="noopener" style="color:inherit">${esc(t)}</a>`:esc(t);
  const li=(t,v)=>v?`<p style="margin:6px 0"><b>${t}</b> ${esc(v)}</p>`:'';
  const item=x=>{const d=PDEC[x.decisao]||PDEC.observar;return`<div class="cob"><div class="cob-h"><b style="font-size:16px">${esc(x.produto)}</b><span class="tag ${d[0]}" style="flex:none">${d[1]}</span></div>
    ${li('Onde já vende:',x.fora)}${li('Em Sergipe:',x.sergipe)}${li('Para quem:',x.quem)}${li('Por que trazer:',x.porque)}${li('Preço:',x.preco)}
    ${(x.onde||[]).length?`<p style="margin:10px 0 2px"><b>Onde comprar</b></p>${x.onde.map(f=>{const n=dg(f.tel);return`<div style="margin:6px 0 10px"><span>${esc([f.nome,f.local].filter(Boolean).join(' · '))}</span>${f.obs?`<div class="sub">${esc(f.obs)}</div>`:''}<div class="row" style="gap:6px;margin-top:4px">${n.length===11?`<a class="btn sm" href="https://wa.me/55${n}" target="_blank" rel="noopener">WhatsApp ${esc(f.tel)}</a>`:f.tel?`<span class="tag">${esc(f.tel)}</span>`:''}${/^https?:\/\//.test(f.site||'')?`<a class="btn sm" href="${esc(f.site)}" target="_blank" rel="noopener">Site</a>`:''}</div></div>`}).join('')}`:''}
    ${li('Cuidado:',x.risco)}${li('Próximo passo:',x.passo)}
    ${(x.fontes||[]).length?`<p class="sub" style="margin:8px 0 0">Fontes: ${x.fontes.map(f=>lk(f.u,f.t)).join(' · ')}</p>`:''}</div>`};
  const rod=r=>`${r.resumo?`<p style="margin:10px 0 12px">${esc(r.resumo)}</p>`:''}<div class="cobl">${(r.itens||[]).map(item).join('')}</div>
    ${(r.descartados||[]).length?`<p class="sub" style="margin:12px 0 4px"><b>Vi e descartei</b></p>${r.descartados.map(d=>`<p class="sub" style="margin:4px 0">${esc(d.produto)}: ${esc(d.motivo)}</p>`).join('')}`:''}`;
  const l=[...pesq.rodadas].sort((a,b)=>String(b.data).localeCompare(String(a.data)));
  if(!l.length)return'<div class="empty">Nenhuma pesquisa ainda.</div>';
  return`<h3 style="margin:14px 0 0">Pesquisa de ${fd(l[0].data)}</h3>${rod(l[0])}
  ${l.slice(1).map(r=>`<details style="margin-top:14px"><summary style="cursor:pointer;min-height:36px">Pesquisa de ${fd(r.data)}</summary>${rod(r)}</details>`).join('')}
  <p class="note">Feita pelo Heitor nos dias 1, 11 e 21, com dados da internet. "Não achei em Sergipe" ainda precisa de confirmação nas visitas. Ninguém foi contatado.</p>`;
}
function vDist(){
  const ym=hoje().slice(0,7);
  const vend={},com={};S.ped.filter(p=>vendaOk(p)&&String(p.data).startsWith(ym)&&p.distribuidor_id).forEach(p=>{vend[p.distribuidor_id]=(vend[p.distribuidor_id]||0)+(+p.total||0);const pc=p.comissao_pct??(distPor(p.distribuidor_id)||{}).comissao_pct;com[p.distribuidor_id]=(com[p.distribuidor_id]||0)+(+p.total||0)*(+pc||0)/100});
  const prosp=['oportunidade','contato','negociando'];
  const grupo=fDist==='parceiro'?['parceiro']:fDist==='prospeccao'?prosp:['descartado'];
  const pri={alta:0,media:1,baixa:2};
  let l=S.dist.filter(d=>grupo.includes(d.situacao));
  if(fDist==='prospeccao'){if(fDistT==='industria')l=l.filter(d=>d.tipo==='industria');if(fDistT==='regiao')l=l.filter(d=>d.tipo!=='industria');if(fDistT==='se')l=l.filter(d=>d.uf==='SE');l.sort((a,b)=>(pri[a.prioridade]??1)-(pri[b.prioridade]??1)||String(a.nome).localeCompare(b.nome))}
  const nP=S.dist.filter(d=>d.situacao==='parceiro').length,nO=S.dist.filter(d=>prosp.includes(d.situacao)).length,nD=S.dist.filter(d=>d.situacao==='descartado').length;
  const ult=S.dist.map(d=>d.verificado_em).filter(Boolean).sort().pop();
  $('v-dist').innerHTML=`<div class="row sp"><h2>Distribuidores</h2><button class="btn pri" id="dNovo"${fDist==='pesquisa'?' hidden':''}>${fDist==='parceiro'?'Novo distribuidor':'Nova oportunidade'}</button></div>
  ${chips('dF',[['parceiro','Parceiros atuais ('+nP+')'],['prospeccao','Oportunidades ('+nO+')'],['descartado','Descartados ('+nD+')'],['pesquisa','Pesquisa de mercado']],fDist)}
  ${fDist==='pesquisa'?'<p class="sub" style="margin:8px 0 0">O que não existe ou é escasso em Sergipe, já vende em outros estados e onde comprar.</p><div id="pesqBox">'+pesqHtml()+'</div>':''}
  ${fDist==='prospeccao'?`<div class="row sp">${chips('dT',[['todos','Todas'],['industria','Indústrias para representar ('+S.dist.filter(d=>prosp.includes(d.situacao)&&d.tipo==='industria').length+')'],['regiao','Fornecedores na região ('+S.dist.filter(d=>prosp.includes(d.situacao)&&d.tipo!=='industria').length+')'],['se','Em Sergipe ('+S.dist.filter(d=>prosp.includes(d.situacao)&&d.uf==='SE').length+')']],fDistT)}<span class="sub">${ult?'Pesquisa atualizada em '+fd(ult)+' · revisada a cada 5 dias':''}</span></div>`:''}
  ${fDist==='pesquisa'?'':l.length?(fDist==='parceiro'?`<div class="scroll"><table class="stack"><thead><tr><th>Distribuidor</th><th class="n">Comissão</th><th>Condições</th><th class="n">Vendido no mês</th><th class="n">Comissão no mês</th></tr></thead><tbody>
  ${l.map(d=>`<tr class="click" data-di="${esc(d.id)}"><td><button class="lnk">${esc(d.nome)}</button><div class="sub">${esc([d.cidade,d.contato,d.telefone].filter(Boolean).join(' · '))}</div></td><td class="n">${(+d.comissao_pct||0).toString().replace('.',',')}%</td><td>${[d.prazo_pagamento_dias?d.prazo_pagamento_dias+' dias':'',d.pedido_minimo?'mín. '+brl(d.pedido_minimo):''].filter(Boolean).join(' · ')}</td><td class="n">${brl(vend[d.id])}</td><td class="n">${brl(com[d.id])}</td></tr>`).join('')}</tbody></table></div>`
  :`<div class="cobl">${l.map(d=>{const ig=igUrl(d.instagram);return`<div class="cob"><div class="cob-h"><span><button class="lnk" data-di="${esc(d.id)}" style="font-size:16px">${esc(d.nome)}</button><div class="sub">${esc([TIPO[d.tipo]||'',[d.cidade,d.uf].filter(Boolean).join(' / ')].filter(Boolean).join(' · '))}</div></span><span class="row" style="gap:6px;justify-content:flex-end"><span class="tag ${d.prioridade==='alta'?'ok':d.prioridade==='baixa'?'':'g'}">prioridade ${esc(d.prioridade||'média').replace('media','média')}</span><span class="tag">${esc((SIT.find(s=>s[0]===d.situacao)||[])[1]||'')}</span></span></div>
    ${d.linha?`<p style="margin:8px 0 4px">${esc(d.linha)}</p>`:''}${d.entrega?`<p class="sub" style="margin:0 0 6px">${esc(d.entrega)}</p>`:''}${d.obs?`<p class="sub" style="margin:0 0 6px">${esc(d.obs)}</p>`:''}
    <div class="row" style="gap:6px;margin-top:6px">${d.telefone?`<span class="tag">${esc(d.telefone)}</span>`:''}${d.email?`<span class="tag">${esc(d.email)}</span>`:''}${ig?`<a class="btn sm" href="${ig}" target="_blank" rel="noopener">Instagram ${esc(d.instagram)}</a>`:''}${/^https:\/\//.test(d.site||'')?`<a class="btn sm" href="${esc(d.site)}" target="_blank" rel="noopener">Site</a>`:''}<button class="btn sm" data-dsit="${esc(d.id)}" data-v="contato">Já contatei</button><button class="btn sm" data-dsit="${esc(d.id)}" data-v="descartado">Descartar</button></div></div>`}).join('')}</div>`)
  :`<div class="empty">${fDist==='parceiro'?'Cadastre os distribuidores de quem a Aguiar pega o material, com a comissão de cada um. Assim o painel mostra quanto você tem a receber de comissão.':'Nenhum registro aqui.'}</div>`}
  ${fDist==='prospeccao'?'<p class="note">Indústrias para representar: marcas que a Aguiar pode passar a vender como representante. Fornecedores na região: distribuidoras e atacados de onde dá para comprar mercadoria com frete curto. Tudo vem de pesquisa na internet: confirme por telefone a área de atuação e as condições.</p>':''}`;
  onChips('dF',v=>{fDist=v;if(v==="pesquisa")lerPesq();vDist();if(v==="pesquisa")$("dF").scrollLeft=9999});onChips('dT',v=>{fDistT=v;vDist()});
  $('dNovo').onclick=()=>dlgDist(null,fDist==='parceiro'?'parceiro':'oportunidade');
  $('v-dist').querySelectorAll('tr[data-di],button[data-di]').forEach(el=>el.onclick=()=>dlgDist(distPor(el.dataset.di)));
  $('v-dist').querySelectorAll('[data-dsit]').forEach(b=>b.onclick=()=>salvar(upd('crm_distribuidores',b.dataset.dsit,{situacao:b.dataset.v}),['dist'],b.dataset.v==='contato'?'Marcado como em contato':'Descartado').catch(()=>{}));
}
function dlgDist(d,sit){
  const n=!d;d=d||{situacao:sit||'parceiro',comissao_pct:0,tipo:'industria',prioridade:'media'};
  const prods=n?[]:S.prod.filter(p=>p.distribuidor_id===d.id);
  abrirDlg(`${cab(n?'Novo distribuidor':d.nome)}<form class="in" id="fD">
    <label for="dNome">Nome</label><input id="dNome" required value="${esc(d.nome)}">
    <div class="f2"><div><label for="dSit">Situação</label><select id="dSit">${SIT.map(([v,l])=>`<option value="${v}" ${v===d.situacao?'selected':''}>${l}</option>`).join('')}</select></div><div><label for="dTipo">Tipo</label><select id="dTipo">${Object.entries(TIPO).map(([v,l])=>`<option value="${v}" ${v===d.tipo?'selected':''}>${l}</option>`).join('')}</select></div><div><label for="dPri">Prioridade</label><select id="dPri">${[['alta','Alta'],['media','Média'],['baixa','Baixa']].map(([v,l])=>`<option value="${v}" ${v===d.prioridade?'selected':''}>${l}</option>`).join('')}</select></div>
    <div><label for="dCid">Cidade</label><input id="dCid" value="${esc(d.cidade)}"></div><div><label for="dUf">UF</label><input id="dUf" maxlength="2" value="${esc(d.uf)}"></div><div><label for="dCnpj">CNPJ</label><input id="dCnpj" value="${esc(d.cnpj)}"></div>
    <div><label for="dCont">Contato</label><input id="dCont" value="${esc(d.contato)}"></div><div><label for="dTel">Telefone</label><input id="dTel" inputmode="tel" value="${esc(d.telefone)}"></div><div><label for="dMail">E-mail</label><input id="dMail" type="email" value="${esc(d.email)}"></div><div><label for="dIg">Instagram</label><input id="dIg" value="${esc(d.instagram)}" placeholder="@perfil"></div></div>
    <label for="dLin">Linha de produtos</label><input id="dLin" value="${esc(d.linha)}" placeholder="Ex.: balas, pirulitos, chocolates">
    <label for="dEnt">Como distribui / atende Sergipe?</label><input id="dEnt" value="${esc(d.entrega)}" placeholder="Ex.: entrega em SE pela transportadora X, pedido mínimo...">
    <div class="f2"><div><label for="dCom">Comissão (%)</label><input id="dCom" inputmode="decimal" value="${d.comissao_pct??''}"></div><div><label for="dPrazo">Prazo de pagamento (dias)</label><input id="dPrazo" inputmode="numeric" value="${d.prazo_pagamento_dias??''}"></div><div><label for="dMin">Pedido mínimo (R$)</label><input id="dMin" inputmode="decimal" value="${d.pedido_minimo??''}"></div></div>
    <label for="dSite">Site</label><input id="dSite" value="${esc(d.site)}" placeholder="https://">
    <label for="dObs">Observações</label><textarea id="dObs">${esc(d.obs)}</textarea>
    ${prods.length?`<h3>Produtos deste distribuidor</h3><p class="sub">${prods.map(p=>esc(p.nome)).join(' · ')}</p>`:''}
    ${d.fonte?`<p class="sub">Fonte: ${esc(d.fonte)}${d.verificado_em?' · verificado em '+fd(d.verificado_em):''}</p>`:''}
    <div class="row sp" style="margin-top:14px">${n?'<span></span>':'<button type="button" class="btn" id="dDel">Excluir</button>'}<div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  $('fD').onsubmit=async e=>{e.preventDefault();
    const site=val('dSite');
    const o={nome:val('dNome'),situacao:val('dSit'),tipo:val('dTipo'),prioridade:val('dPri'),cnpj:val('dCnpj')||null,contato:val('dCont')||null,telefone:val('dTel')||null,email:val('dMail')||null,instagram:val('dIg')||null,cidade:val('dCid')||null,uf:(val('dUf')||'').toUpperCase()||null,linha:val('dLin')||null,entrega:val('dEnt')||null,comissao_pct:numIn(val('dCom'))??0,prazo_pagamento_dias:numIn(val('dPrazo')),pedido_minimo:numIn(val('dMin')),site:site?(/^https?:\/\//.test(site)?site:'https://'+site):null,obs:val('dObs')||null};
    try{await salvar(n?ins('crm_distribuidores',o):upd('crm_distribuidores',d.id,o),['dist'],'Distribuidor salvo');fechar()}catch(e){}};
  if($('dDel'))$('dDel').onclick=async()=>{if($('dDel').dataset.ok!=='1'){$('dDel').dataset.ok='1';$('dDel').textContent='Confirmar exclusão';return}try{await salvar(`delete from crm_distribuidores where id=${L(d.id)}`,['dist','prod','ped'],'Distribuidor excluído');fechar()}catch(e){}};
}

// Notas emitidas antes do sistema (config 'notas_antigas'): só arquivo, não são venda e não entram no faturamento
const nfAntigas=()=>Object.entries((S.nfant&&!Array.isArray(S.nfant))?S.nfant:{}).map(([n,a])=>({...a,n,nf_arquivo:a.arq})).sort((a,b)=>String(b.data).localeCompare(String(a.data)));
// ================= PEDIDOS =================
let fPedM=hoje().slice(0,7),fPedS='todos';
function vPedidos(){
  const meses=[...new Set([hoje().slice(0,7),...S.ped.map(p=>String(p.data).slice(0,7))])].filter(m=>m>=corte().slice(0,7)).sort().reverse().slice(0,12);
  const l=S.ped.filter(p=>fPedS==='nfg'?!!p.nf_arquivo:(fPedS==='nf'||String(p.data).startsWith(fPedM))&&(fPedS==='todos'||(fPedS==='rota'?p.origem==='rota':fPedS==='nf'?(vendaOk(p)&&(p.nf_status==='pendente'||p.nf_status==='emitida')):p.status===fPedS)));
  const nfPend=S.ped.filter(p=>vendaOk(p)&&(p.nf_status==='pendente'||p.nf_status==='emitida')).length;
  const cobr=new Set(S.fin.filter(f=>f.pedido_id).map(f=>f.pedido_id));
  const semCobL=S.ped.filter(p=>vendaOk(p)&&!cobr.has(p.id)&&p.origem==='rota'&&+p.total>0).sort((a,b)=>String(b.data).localeCompare(String(a.data))),semCob=semCobL.length;
  const tot=l.filter(vendaOk).reduce((s,p)=>s+(+p.total||0),0);
  $('v-pedidos').innerHTML=`<div class="row sp"><h2>Pedidos</h2><button class="btn pri" id="pdNovo">Novo pedido</button></div>
  ${semCob?`<div class="warn"><b>${semCob} venda${semCob>1?'s':''} do app Rota sem forma de pagamento.</b> Toque em como o cliente pagou para entrar no financeiro.
    <ul class="tl" style="margin-top:6px">${semCobL.slice(0,8).map(p=>`<li><span>${fd(p.data)}</span><span><button class="lnk" data-ped="${esc(p.id)}">${esc(nomeCli(p.cliente_id))}</button><div class="sub">${brl(p.total)}</div></span><span class="row" style="gap:4px;justify-content:flex-end">${['Dinheiro','Cartão','Pix'].map(f=>`<button class="btn sm" data-qp="${esc(p.id)}" data-f="${f}">${f}</button>`).join('')}<button class="btn sm" data-qp="${esc(p.id)}" data-f="boleto">Boleto</button></span></li>`).join('')}</ul>${semCob>8?`<p class="sub">+${semCob-8} vendas. Use o filtro Vindos da Rota.</p>`:''}</div>`:''}
  <div class="row" style="margin:8px 0"><label for="pdMes" style="margin:0">Mês</label><select id="pdMes" style="width:auto">${meses.map(m=>`<option value="${m}" ${m===fPedM?'selected':''}>${MES[+m.slice(5)-1]}/${m.slice(0,4)}</option>`).join('')}</select><span class="sub">${l.length} pedidos · ${brl(tot)} vendidos</span></div>
  ${nfPend||fPedS==='nf'?`<div class="card" style="margin:8px 0"><div class="row sp"><div><b>Notas fiscais${nfPend?': '+nfPend+' para emitir ou enviar':''}</b><div class="sub">O portal da Sefaz abre no <b>Firefox</b>: no Chrome do celular o PDF da nota não baixa. No Firefox, o PDF vai para a pasta Downloads.</div></div><a class="btn pri" id="pdNfPortal" rel="noopener" target="_blank">Abrir a Nota Avulsa no Firefox</a></div><p class="sub" style="margin-top:6px">Sem o Firefox, abre a Play Store para instalar (grátis). <a href="${esc(nfUrlCrm())}" target="_blank" rel="noopener">Abrir no navegador normal</a></p><div class="row"><button type="button" class="btn sm" id="pdEmp">Dados da Aguiar para copiar</button></div></div>`:''}
  ${chips('pdF',[['todos','Todos'],['orcamento','Orçamentos'],['confirmado','Confirmados'],['entregue','Entregues'],['rota','Vindos da Rota'],['nf','Nota pendente'+(nfPend?' ('+nfPend+')':'')],['nfg','Notas guardadas ('+(S.ped.filter(p=>p.nf_arquivo).length+nfAntigas().length)+')'],['cancelado','Cancelados']],fPedS)}
  ${l.length?`<div class="scroll"><table class="stack"><thead><tr><th>Nº</th><th>Data</th><th>Cliente</th><th>Distribuidor</th><th>Situação</th><th>Pagamento</th><th>Nota fiscal</th><th class="n">Total</th></tr></thead><tbody>${l.map(p=>`<tr class="click" data-ped="${esc(p.id)}"><td>#${p.numero}</td><td>${fd(p.data)}</td><td>${esc(p.cliente_id?nomeCli(p.cliente_id):(p.contato&&p.contato.nome)||'')}${!p.cliente_id&&p.contato?'<div class="sub">'+esc([p.contato.bairro,p.contato.tel].filter(Boolean).join(' · '))+'</div>':''}</td><td>${esc((distPor(p.distribuidor_id)||{}).nome||'')}</td><td><span class="tag ${p.status==='cancelado'?'bad':p.status==='orcamento'?'':'ok'}">${STP[p.status]}</span>${p.origem!=='crm'?'<span class="tag g">'+ORI[p.origem]+'</span>':''}${p.pag_status==='aguardando'?'<span class="tag">aguardando pagamento</span>':p.pag_status==='pago'?'<span class="tag ok">pago no site</span>':''}${p.origem==='site'&&p.entrega_prevista?(p.status==='entregue'?'<span class="tag ok">entregue</span>':'<span class="tag '+(p.entrega_original?'g':'')+'">entrega '+fd(p.entrega_prevista)+(p.entrega_original?' (remarcada)':'')+'</span>'):''}</td><td>${cobr.has(p.id)?esc(p.forma_pagamento||'lançado'):vendaOk(p)?'<span class="tag bad">a definir</span>':''}</td><td>${vendaOk(p)?nfTag(p):''}${p.nf_arquivo?` <button type="button" class="btn sm" data-nfv="${esc(p.id)}">Ver nota</button>`:''}</td><td class="n">${brl(p.total)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Nenhum pedido neste filtro.</div>'}
  ${fPedS==='nfg'&&nfAntigas().length?`<h3>Notas antigas</h3><p class="sub">Emitidas antes de as vendas serem registradas aqui. Ficam só guardadas, não entram no faturamento.</p><div class="scroll"><table class="stack"><thead><tr><th>Nota</th><th>Emitida em</th><th>Cliente</th><th>PDF</th><th class="n">Total</th></tr></thead><tbody>${nfAntigas().map(a=>`<tr><td>nº ${esc(a.n)}</td><td>${fd(a.data)}</td><td>${esc(nomeCli(a.cliente_id))}</td><td><button type="button" class="btn sm" data-nfant="${esc(a.n)}">Ver nota</button></td><td class="n">${brl(a.total)}</td></tr>`).join('')}</tbody></table></div>`:''}`;
  $('pdMes').onchange=e=>{fPedM=e.target.value;vPedidos()};
  onChips('pdF',v=>{fPedS=v;vPedidos()});
  $('pdNovo').onclick=()=>dlgPedido(null);
  if($('pdEmp'))$('pdEmp').onclick=()=>dlgNfDados(null,[]);
  const pnf=$('pdNfPortal');if(pnf){const u=nfUrlCrm(),fx=linkFirefox(u);pnf.href=fx;if(fx===u)pnf.textContent='Abrir a Nota Avulsa da Sefaz';pnf.onclick=e=>{if(/^(intent|firefox):/.test(fx)){e.preventDefault();location.href=fx}}}
  bindComuns($('v-pedidos'));
  $('v-pedidos').querySelectorAll('[data-qp]').forEach(b=>b.onclick=()=>pagRapido(S.ped.find(p=>p.id===b.dataset.qp),b.dataset.f));
  $('v-pedidos').querySelectorAll('[data-nfant]').forEach(b=>b.onclick=()=>verNotaPdf(nfAntigas().find(a=>a.n===b.dataset.nfant)));
  $('v-pedidos').querySelectorAll('[data-nfv]').forEach(b=>b.onclick=e=>{e.stopPropagation();verNotaPdf(S.ped.find(p=>p.id===b.dataset.nfv))});
  $('v-pedidos').querySelectorAll('tr[data-ped]').forEach(tr=>tr.onclick=()=>dlgPedido(S.ped.find(p=>p.id===tr.dataset.ped)));
}
const nfUrlCrm=()=>/^https:\/\//.test(G().nfUrl||'')?G().nfUrl:'https://www.sefaz.se.gov.br/SitePages/servico_frame.aspx';
// Abre o portal da Sefaz no Firefox (no Chrome do celular o PDF da nota não baixa)
function linkFirefox(u){const ua=navigator.userAgent||'';
  if(/Android/i.test(ua)&&!/Firefox/i.test(ua))return'intent://'+u.replace(/^https?:\/\//,'')+'#Intent;scheme=https;package=org.mozilla.firefox;S.browser_fallback_url='+encodeURIComponent('https://play.google.com/store/apps/details?id=org.mozilla.firefox')+';end';
  if(/iPhone|iPad|iPod/i.test(ua)&&!/FxiOS/i.test(ua))return'firefox://open-url?url='+encodeURIComponent(u);
  return u}
const nfTag=p=>({pendente:'<span class="tag bad">pendente</span>',emitida:p.nf_arquivo?'<span class="tag g">emitida, falta enviar</span>':'<span class="tag bad">emitida, falta o PDF</span>',enviada:'<span class="tag ok">enviada'+(p.nf_numero?' nº '+esc(p.nf_numero):'')+'</span>',dispensada:'<span class="sub">sem nota</span>'})[p.nf_status]||'';
// Dados da Aguiar para copiar na nota (config id 'empresa'). O que não foi salvo ainda usa o padrão
const EMPC=[['cnpj','CNPJ'],['ie','Inscrição estadual'],['razao_social','Nome / razão social'],['cep','CEP'],['end','Endereço'],['num','Número'],['bairro','Bairro'],['cidade','Cidade'],['uf','Estado (UF)'],['tel','Telefone'],['email','E-mail'],['nat','Natureza da operação'],['cfop','CFOP']];
const EMPP={end:'Rua Argentina',num:'576',nat:'Venda de mercadoria'};
const EMPDIG=['cnpj','ie','cep','tel'];
const empV=(e,k)=>e[k]??EMPP[k]??'';
const empFalta=e=>[!empV(e,'ie')&&'inscrição estadual',(!e.razao_social||/ [A-Z]\./.test(e.razao_social))&&'nome completo (razão social)',!empV(e,'cep')&&'CEP'].filter(Boolean);
const EMPR=()=>(S.empresa&&!Array.isArray(S.empresa))?S.empresa:{};
// Copia de verdade ou avisa: tenta o jeito novo e, se o navegador recusar, o antigo (o campo escondido fica dentro da janela aberta)
async function copiaTexto(t,perto){try{await navigator.clipboard.writeText(t);return true}catch(e){}
  const x=document.createElement('textarea');x.value=t;x.readOnly=true;x.style.cssText='position:fixed;top:0;left:0;opacity:0;font-size:16px';((perto&&perto.closest('dialog'))||document.body).appendChild(x);
  let ok=false;try{x.focus({preventScroll:true});x.select();x.setSelectionRange(0,t.length);ok=document.execCommand('copy')}catch(e){}x.remove();return ok}
// Tela de copiar: Aguiar, cliente e produtos da nota. "Copiar" vem do CSS (.cpb), para nunca ir junto na seleção
function dlgNfDados(p,linhas){
  const dig=v=>String(v||'').replace(/\D/g,''),num=v=>(+v||0).toFixed(2).replace('.',','),e=EMPR(),f=empFalta(e);
  const cp=(r,v)=>v?`<div class="row sp cp" data-cp="${esc(v)}" style="padding:7px 0;border-bottom:1px solid var(--line);flex-wrap:nowrap"><div style="min-width:0;overflow-wrap:anywhere"><div class="sub">${esc(r)}</div><span class="cpv">${esc(v)}</span></div><button type="button" class="btn sm cpb" aria-label="Copiar ${esc(r)}"></button></div>`:'';
  const ncm=l=>{const pr=S.prod.find(x=>x.id===l.produto_id)||{};if(pr.ncm)return pr.ncm;for(const c of S.compras||[]){const i=(c.itens||[]).find(i=>l.produto_id&&i.produto_id===l.produto_id&&i.ncm);if(i)return i.ncm}return''};
  const c=p?(cliPor(p.cliente_id)||{...(p.contato||{}),cnpj:(p.contato||{}).doc}):null;
  abrirDlg(`${cab(p?'Dados para a nota do pedido #'+p.numero:'Dados da Aguiar','Toque em Copiar e cole no campo da Sefaz')}<div class="in" id="nfCp">
    <details${p?'':' open'}><summary style="cursor:pointer;padding:8px 0"><b>Quem emite: Aguiar</b></summary>${EMPC.map(([k,l])=>cp(l,EMPDIG.includes(k)?dig(empV(e,k)):empV(e,k))).join('')}
      ${f.length?`<div class="warn">Falta preencher: ${f.join(', ')}. Está no certificado do MEI (CCMEI) ou no cadastro da Sefaz.</div>`:e.conferido?'':'<div class="warn">Confira estes dados uma vez com o certificado do MEI e salve.</div>'}
      <button type="button" class="btn sm" id="nfEd" style="margin-top:8px">Completar ou corrigir</button></details>
    ${c?`<h3>Cliente</h3>${cp('CNPJ / CPF',dig(c.cnpj))}${cp('Inscrição estadual',dig(c.ie))}${cp('Nome',c.nome)}${cp('CEP',dig(c.cep))}${cp('Endereço',c.end)}${cp('Bairro',c.bairro)}${cp('Cidade',c.cidade||'Aracaju')}${cp('Telefone',dig(c.tel))}${cp('E-mail',c.email)}${c.cnpj?'':'<div class="warn">Este cliente está sem CNPJ. Complete na ficha dele.</div>'}
    <h3>Produtos</h3>${linhas.length?linhas.map(l=>`<div class="box" style="padding:6px 12px;margin:8px 0">${cp('Produto',l.descricao)}${cp('NCM',ncm(l))}${cp('Quantidade',String(+l.qtd))}${cp('Unidade',(S.prod.find(x=>x.id===l.produto_id)||{}).unidade)}${cp('Valor unitário',num(l.preco))}${cp('Valor total',num(l.qtd*l.preco))}</div>`).join(''):'<div class="warn">Pedido sem produtos detalhados.</div>'}${+p.desconto>0?cp('Desconto',num(p.desconto)):''}${cp('Total da nota',num(p.total))}`:''}</div>`);
  $('nfCp').onclick=async ev=>{const b=ev.target.closest('[data-cp]');if(!b)return;if(await copiaTexto(b.dataset.cp,b)){b.classList.add('ok');toast('Copiado: '+b.dataset.cp)}else toast('Não consegui copiar. Segure o dedo no texto.')};
  $('nfEd').onclick=()=>{abrirDlg(`${cab('Dados da Aguiar','Usados para copiar na nota. Nunca coloque senha aqui.')}<form class="in" id="fEmp"><div class="f2">${EMPC.map(([k,l])=>`<div><label for="emp_${k}">${l}</label><input id="emp_${k}" value="${esc(empV(e,k))}"${k==='cfop'?' placeholder="Confirme com o contador"':''}></div>`).join('')}</div><div class="row" style="margin-top:14px"><button class="btn pri">Salvar</button></div></form>`);
    $('fEmp').onsubmit=async ev=>{ev.preventDefault();const o={conferido:hoje()};EMPC.forEach(([k])=>o[k]=val('emp_'+k));
      try{await salvar(`insert into config(id,data) values('empresa',${J(o)}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`,['empresa'],'Dados da Aguiar salvos');dlgNfDados(p,linhas)}catch(x){}}};
}
// PDF da nota emitida: o mesmo arquivo da Rota (bucket privado 'notas'). Só no CRM do site, que tem login no Supabase
const nfSb=()=>{if(DEMO){toast('Modo de exemplo: sem arquivos.');return null}if(!sb){toast('Abra o CRM pelo site (aguiardistribuicao.com.br/crm) para ver ou guardar o PDF.',6000);return null}return sb};
async function verNotaPdf(p){if(!nfSb())return;const w=window.open('','_blank');
  try{const{data,error}=await sb.storage.from('notas').createSignedUrl(p.nf_arquivo,3600);if(error)throw error;if(w)w.location.href=data.signedUrl;else location.href=data.signedUrl}catch(e){if(w)w.close();toast('Não consegui abrir a nota: '+errMsg(e))}}
function nfBoxPed(id){const p=S.ped.find(x=>x.id===id),q=$('pdNfBox');if(!p||!q)return;
  q.innerHTML=`<h3 style="margin-top:0">Nota fiscal</h3><div>${nfTag(p)}${p.nf_em?` <span class="sub">emitida em ${fd(p.nf_em)}${p.nf_enviada_em?', enviada em '+fd(String(p.nf_enviada_em).slice(0,10)):''}</span>`:''}</div>
    <div class="row" style="margin-top:8px">${p.nf_arquivo?'<button type="button" class="btn sm pri" id="pdNfVer">Ver nota</button>':''}<button type="button" class="btn sm" id="pdNfEsc">${p.nf_arquivo?'Trocar o PDF':'Guardar o PDF da nota'}</button><input type="file" id="pdNfArq" accept="application/pdf,image/*" hidden aria-label="PDF da nota"></div>`;
  if($('pdNfVer'))$('pdNfVer').onclick=()=>verNotaPdf(p);
  $('pdNfEsc').onclick=()=>{if(nfSb())$('pdNfArq').click()};
  $('pdNfArq').onchange=async()=>{const f=$('pdNfArq').files[0];if(!f)return;const ext=(f.name.split('.').pop()||'').toLowerCase(),pdf=f.type==='application/pdf'||ext==='pdf';
    if(!f.size||!(pdf||/^image\//.test(f.type))){toast('Escolha o PDF da nota.');return}
    const b=$('pdNfEsc');b.disabled=true;b.textContent='Guardando…';
    try{const nome=p.id+'/nota-'+Date.now()+'.'+(pdf?'pdf':ext||'jpg');const{error}=await sb.storage.from('notas').upload(nome,f,{contentType:pdf?'application/pdf':f.type});if(error)throw error;
      await salvar(`update crm_pedidos set nf_arquivo=${L(nome)}, nf_em=coalesce(nf_em,${L(hoje())}::date), nf_status=case when nf_status='enviada' then 'enviada' else 'emitida' end where id=${L(p.id)}`,['ped'],'Nota guardada')}
    catch(e){toast('A nota NÃO foi guardada. Tente de novo. '+errMsg(e),7000)}
    nfBoxPed(id)};
}
async function pagRapido(p,f){
  if(!p)return;const c=cliPor(p.cliente_id)||{};const desc='Venda na visita de '+fd(p.data);
  if(f==='fiado'||f==='boleto'){const venc=addDias(p.data,+c.prazo||7),fm=f==='boleto'?'Boleto':'A prazo (fiado)';
    try{await salvar(`update crm_pedidos set forma_pagamento=${L(fm)} where id=${L(p.id)}; `+ins('crm_financeiro',{tipo:'receber',descricao:desc,categoria:'Vendas',cliente_id:p.cliente_id,pedido_id:p.id,valor:+p.total,vencimento:venc,forma:fm}).replace(/ returning id$/,''),['ped','fin'],fm+' lançado, vence '+fd(venc))}catch(x){}return}
  try{await salvar(`update crm_pedidos set forma_pagamento=${L(f)} where id=${L(p.id)}; `+ins('crm_financeiro',{tipo:'receber',descricao:desc,categoria:'Vendas',cliente_id:p.cliente_id,pedido_id:p.id,valor:+p.total,vencimento:p.data,pago_em:p.data,valor_pago:+p.total,forma:f,conta_id:contaDaForma(f)}).replace(/ returning id$/,''),['ped','fin'],'Recebido em '+f.toLowerCase())}catch(x){}
}
async function dlgPedido(p,cliId){
  const n=!p;
  let itens=[];
  if(!n&&!DEMO){try{const r=await one(`select coalesce(json_agg(i),'[]') x from crm_pedido_itens i where pedido_id=${L(p.id)}`);itens=(r&&r.x)||[]}catch(e){toast(errMsg(e))}}
  p=p||{cliente_id:cliId||null,data:hoje(),status:'confirmado',desconto:0,origem:'crm'};
  const cobr=n?[]:S.fin.filter(f=>f.pedido_id===p.id);
  const c=cliPor(p.cliente_id);
  let linhas=itens.map(i=>({produto_id:i.produto_id,descricao:i.descricao,qtd:+i.qtd,preco:+i.preco}));
  if(!linhas.length&&n)linhas=[{produto_id:null,descricao:'',qtd:1,preco:0}];
  const semItensRota=!n&&p.origem==='rota'&&!itens.length;
  abrirDlg(`${cab(n?'Novo pedido':'Pedido #'+p.numero,n?'':ORI[p.origem]+' · '+fd(p.data))}<form class="in" id="fPd">
    <div class="f2"><div><label for="pdCli">Cliente</label><input id="pdCli" list="dlCli" required value="${esc(c?c.nome+(c.cod?' · '+c.cod:''):'')}"></div>
    <div><label for="pdDist">Distribuidor</label><select id="pdDist"><option value="">—</option>${S.dist.filter(d=>d.situacao==='parceiro'||d.id===p.distribuidor_id).map(d=>`<option value="${esc(d.id)}" ${d.id===p.distribuidor_id?'selected':''}>${esc(d.nome)}</option>`).join('')}</select></div>
    <div><label for="pdData">Data</label><input id="pdData" type="date" value="${esc(p.data)}"></div>
    <div><label for="pdSt">Situação</label><select id="pdSt">${Object.entries(STP).map(([v,l])=>`<option value="${v}" ${v===p.status?'selected':''}>${l}</option>`).join('')}</select></div></div>
    ${!n&&p.origem==='site'?`<div class="box" style="margin-top:10px"><h3 style="margin-top:0">Entrega do pedido do site</h3><div class="row" style="gap:8px;align-items:flex-end;flex-wrap:wrap"><div><label for="pdEnt">Entrega prevista</label><input id="pdEnt" type="date" value="${esc(p.entrega_prevista||'')}"></div><button type="button" class="btn" id="pdEntOk">Salvar data</button></div><p class="note">${p.entrega_original?'Remarcada: era '+fd(p.entrega_original)+'. ':''}${p.status==='entregue'?'Entregue'+(p.entregue_em?' em '+fd(String(p.entregue_em).slice(0,10)):'')+'. ':''}Aparece no app Rota no dia da entrega. Pedido feito em ${fd(String(p.criado_em||p.data).slice(0,10))}.</p></div>`:''}
    ${!n&&vendaOk(p)?'<div class="box" id="pdNfBox" style="margin-top:10px"></div>':''}
    <h3>Itens</h3>
    ${semItensRota?`<p class="note">Venda registrada no app Rota com valor de ${brl(p.total)}. Você pode detalhar os itens abaixo; se detalhar, o total passa a ser a soma deles.</p>`:''}
    <div id="pdItens"></div><button type="button" class="btn sm" id="pdAdd" style="margin-top:6px">Adicionar item</button>
    <div class="f2"><div><label for="pdDesc">Desconto (R$)</label><input id="pdDesc" inputmode="decimal" value="${p.desconto||''}"></div><div><label>Total</label><div id="pdTot" style="font:700 24px Inter;margin-top:6px"></div></div></div>
    <h3>Pagamento</h3>
    ${cobr.length?`<table><tbody>${cobr.map(f=>`<tr><td>${esc(f.parcela||f.descricao)}</td><td>${fd(f.vencimento)}</td><td>${f.pago_em?'<span class="tag ok">recebido '+fd(f.pago_em)+'</span>':vencido(f)?'<span class="tag bad">vencida</span>':'em aberto'}</td><td class="n">${brl(f.valor)}</td></tr>`).join('')}</tbody></table><p class="note">Para mudar as parcelas, ajuste na aba Financeiro.</p>`:`
    <div class="f2"><div><label for="pdForma">Forma</label><select id="pdForma">${FORMAS.map(f=>`<option ${f===p.forma_pagamento?'selected':''}>${f}</option>`).join('')}</select></div>
    <div><label for="pdParc">Parcelas</label><input id="pdParc" inputmode="numeric" value="1"></div>
    <div><label for="pdVenc">1º vencimento</label><input id="pdVenc" type="date" value="${addDias(p.data||hoje(),c&&c.prazo?+c.prazo:0)}"></div>
    <div><label for="pdInt">Intervalo (dias)</label><input id="pdInt" inputmode="numeric" value="30"></div></div>
    <div class="row" style="margin-top:8px"><label style="margin:0;font-weight:500;display:flex;gap:8px;align-items:center"><input type="checkbox" id="pdPago" style="width:auto;min-height:0"> Já recebido no ato</label></div>
    <p class="note">Ao salvar um pedido confirmado ou entregue, as parcelas entram em Contas a receber. Orçamentos não geram cobrança.</p>`}
    <label for="pdObs">Observações</label><input id="pdObs" value="${esc(p.obs)}">
    <div class="row sp" style="margin-top:14px">${n?'<span></span>':'<button type="button" class="btn" id="pdDel">Excluir</button>'}<div class="row">${!n?`<button type="button" class="btn" id="pdNota">Dados para a nota</button><button type="button" class="btn" id="pdCopy">Copiar resumo</button>`:''}<button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar pedido</button></div></div>
  </form>`,true);
  if(!n)nfBoxPed(p.id);
  const prodOpts=S.prod.filter(x=>x.ativo).map(x=>`<option value="${esc(x.id)}">${esc(x.nome)}${x.codigo?' ('+esc(x.codigo)+')':''}</option>`).join('');
  const desenhar=()=>{
    $('pdItens').innerHTML=linhas.length?`<table><thead><tr><th>Produto</th><th class="n">Qtd</th><th class="n">Preço</th><th class="n">Subtotal</th><th></th></tr></thead><tbody>${linhas.map((l,i)=>`<tr><td><select data-i="${i}" data-k="produto_id" aria-label="Produto"><option value="">Outro (digitar)</option>${prodOpts}</select>${!l.produto_id?`<input data-i="${i}" data-k="descricao" value="${esc(l.descricao)}" placeholder="Descrição" style="margin-top:4px" aria-label="Descrição">`:''}</td><td style="width:90px"><input data-i="${i}" data-k="qtd" inputmode="decimal" value="${l.qtd}" aria-label="Quantidade"></td><td style="width:120px"><input data-i="${i}" data-k="preco" inputmode="decimal" value="${String(l.preco).replace('.',',')}" aria-label="Preço"></td><td class="n">${brl(l.qtd*l.preco)}</td><td><button type="button" class="btn sm" data-rm="${i}" aria-label="Remover item">×</button></td></tr>`).join('')}</tbody></table>`:'<p class="sub">Sem itens.</p>';
    $('pdItens').querySelectorAll('select[data-k]').forEach(s=>{s.value=linhas[+s.dataset.i].produto_id||'';s.onchange=()=>{const l=linhas[+s.dataset.i],pr=S.prod.find(x=>x.id===s.value);l.produto_id=s.value||null;if(pr){l.descricao=pr.nome;l.preco=+pr.preco||0}desenhar()}});
    $('pdItens').querySelectorAll('input[data-k]').forEach(inp=>inp.onchange=()=>{const l=linhas[+inp.dataset.i],k=inp.dataset.k;l[k]=k==='descricao'?inp.value:(numIn(inp.value)??0);desenhar()});
    $('pdItens').querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{linhas.splice(+b.dataset.rm,1);desenhar()});
    tot();
  };
  const soma=()=>linhas.reduce((s,l)=>s+(+l.qtd||0)*(+l.preco||0),0);
  const tot=()=>{const t=linhas.length&&soma()>0?Math.max(0,soma()-(numIn(val('pdDesc'))||0)):(semItensRota?+p.total:0);$('pdTot').textContent=brl(t);return t};
  desenhar();$('pdDesc').oninput=tot;
  if($('pdEntOk'))$('pdEntOk').onclick=async()=>{const d=val('pdEnt');if(!d){toast('Escolha a data da entrega.');return}try{await salvar(`update crm_pedidos set entrega_prevista=${L(d)} where id=${L(p.id)}`,['ped'],'Entrega marcada para '+fd(d))}catch(e){}};
  $('pdAdd').onclick=()=>{linhas.push({produto_id:null,descricao:'',qtd:1,preco:0});desenhar()};
  if($('pdNota'))$('pdNota').onclick=()=>dlgNfDados(p,linhas.filter(l=>l.descricao||l.produto_id));
  if($('pdCopy'))$('pdCopy').onclick=async()=>{const t=`Pedido #${p.numero} · ${nomeCli(p.cliente_id)} · ${fd(p.data)}\n`+linhas.map(l=>`${l.qtd} x ${l.descricao} = ${brl(l.qtd*l.preco)}`).join('\n')+`\nTotal: ${brl(tot())}`;try{await navigator.clipboard.writeText(t);toast('Resumo copiado')}catch(e){toast('Não foi possível copiar')}};
  if($('pdDel'))$('pdDel').onclick=async()=>{const b=$('pdDel');if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Confirmar exclusão (apaga as parcelas)';return}try{await salvar(`delete from crm_pedidos where id=${L(p.id)}`,['ped','fin'],'Pedido excluído');fechar()}catch(e){}};
  $('fPd').onsubmit=async e=>{e.preventDefault();
    const cl=acharCli(val('pdCli'));if(!cl){toast('Escolha um cliente da lista');return}
    const st=val('pdSt'),dist=val('pdDist')||null,data=val('pdData')||hoje(),desc=numIn(val('pdDesc'))||0;
    const its=linhas.filter(l=>(l.descricao||l.produto_id)&&l.qtd>0).map(l=>({...l,descricao:l.descricao||(S.prod.find(x=>x.id===l.produto_id)||{}).nome||'Item'}));
    if(!its.length&&!semItensRota){toast('Inclua pelo menos um item');return}
    const total=its.length?Math.max(0,its.reduce((s,l)=>s+l.qtd*l.preco,0)-desc):+p.total;
    const forma=$('pdForma')?val('pdForma'):p.forma_pagamento;
    const dPct=(distPor(dist)||{}).comissao_pct;
    let q='with pe as ('+(n?`insert into crm_pedidos(cliente_id,distribuidor_id,data,status,desconto,total,forma_pagamento,obs,comissao_pct) values(${L(cl.id)},${L(dist)},${L(data)},${L(st)},${desc},${total},${L(forma)},${L(val('pdObs')||null)},${L(dPct??null)}) returning id`:`update crm_pedidos set cliente_id=${L(cl.id)},distribuidor_id=${L(dist)},data=${L(data)},status=${L(st)},desconto=${desc},total=${total},forma_pagamento=${L(forma)},obs=${L(val('pdObs')||null)},comissao_pct=coalesce(comissao_pct,${L(dPct??null)}) where id=${L(p.id)} returning id`)+')';
    q+=`, di as (delete from crm_pedido_itens where pedido_id=(select id from pe) and ${n?'false':'true'})`;
    if(its.length)q+=`, ii as (insert into crm_pedido_itens(pedido_id,produto_id,descricao,qtd,preco) select (select id from pe), x.* from (values ${its.map(l=>`(${L(l.produto_id)}::uuid,${L(l.descricao)},${+l.qtd}::numeric,${+l.preco}::numeric)`).join(',')}) x)`;
    if(!cobr.length&&(st==='confirmado'||st==='entregue')&&$('pdParc')){
      const np=Math.max(1,Math.min(24,parseInt(val('pdParc'))||1)),v1=val('pdVenc')||data,iv=Math.max(0,parseInt(val('pdInt'))||30),pago=$('pdPago').checked;
      const base=Math.floor(total/np*100)/100,rows=[];
      for(let i=0;i<np;i++){const v=i===np-1?Math.round((total-base*(np-1))*100)/100:base;const venc=iv%30===0&&iv>0?addMes(v1,i*iv/30):addDias(v1,i*iv);rows.push(`('receber','Pedido de '||${L(cl.nome)},'Vendas',${L(cl.id)},(select id from pe),${L(np>1?(i+1)+'/'+np:null)},${v},${L(venc)}::date,${pago?L(data)+'::date':'null'},${pago?v:'null'},${L(forma)},${pago?L(contaDaForma(forma))+'::uuid':'null'})`)}
      q+=`, fi as (insert into crm_financeiro(tipo,descricao,categoria,cliente_id,pedido_id,parcela,valor,vencimento,pago_em,valor_pago,forma,conta_id) values ${rows.join(',')})`;
    }
    q+=' select id from pe';
    try{await salvar(q,['ped','fin','cli'],'Pedido salvo');fechar()}catch(e){}
  };
}

// ================= PRODUTOS =================
let bProd='',siteUrl=null;const SITE_PADRAO='https://meucatalogo.app/docesaguiar';
function vProdutos(){
  const q=bProd.toLowerCase(),gP=giroProd();
  const l=S.prod.filter(p=>!q||[p.nome,p.codigo,p.categoria,(distPor(p.distribuidor_id)||{}).nome].join(' ').toLowerCase().includes(q));
  const site=siteUrl||SITE_PADRAO;
  $('v-produtos').innerHTML=`<div class="row sp"><h2>Produtos</h2><div class="row"><a class="btn" id="prSite" href="${esc(site)}" target="_blank" rel="noopener"><i class="ti ti-world" aria-hidden="true"></i> Ver site</a><button class="lnk" id="prSiteEd" style="font-size:13px">alterar link</button><button class="btn pri" id="prNovo">Novo produto</button></div></div>
  <p class="note">Catálogo usado nos pedidos. Os marcados "no site" vão para a loja online quando ela for criada.</p>
  <input id="prBusca" placeholder="Buscar produto, código, categoria ou distribuidor" aria-label="Buscar produto" value="${esc(bProd)}">
  ${l.length?`<div class="scroll" style="margin-top:8px"><table class="stack"><thead><tr><th>Produto</th><th>Distribuidor</th><th>Categoria</th><th class="n">Preço</th><th class="n">Margem</th><th class="n">Estoque</th></tr></thead><tbody>${l.map(p=>`<tr class="click" data-pr="${esc(p.id)}"><td><button class="lnk">${esc(p.nome)}</button><div class="sub">${p.codigo?'Cód. '+esc(p.codigo)+' · ':''}${esc(p.unidade)}${p.no_site?' · no site':''}${p.ativo?'':' · <b>inativo</b>'}</div></td><td>${esc((distPor(p.distribuidor_id)||{}).nome||'')}</td><td>${esc(p.categoria||'')}</td><td class="n">${brl(p.preco)}</td><td class="n">${p.custo&&+p.preco?Math.round((p.preco-p.custo)/p.preco*100)+'%':''}</td><td class="n">${p.estoque==null?'<span class="sub">—</span>':+p.estoque<=0?'<span class="tag bad">'+(+p.estoque)+'</span>':+p.estoque<=estLimC(p,gP)?'<span class="tag g">'+(+p.estoque)+'</span>':+p.estoque}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty" style="margin-top:8px">Cadastre os produtos que a Aguiar vende (balas, pirulitos, chocolates, salgadinhos…) para montar pedidos com itens e preços.</div>'}`;
  const bi=$('prBusca');bi.oninput=()=>{bProd=bi.value;const p=bi.selectionStart;vProdutos();const n=$('prBusca');n.focus();n.setSelectionRange(p,p)};
  $('prNovo').onclick=()=>dlgProd(null);
  $('prSiteEd').onclick=()=>{abrirDlg(`${cab('Link do site')}<form class="in" id="fSite"><label for="sUrl">Endereço do site da loja</label><input id="sUrl" type="url" required value="${esc(site)}" placeholder="https://"><p class="note">O botão "Ver site" na aba Produtos abre este endereço. Quando a loja nova estiver no ar, troque aqui pelo endereço dela.</p><div class="row" style="justify-content:flex-end;margin-top:12px"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></form>`);
    $('fSite').onsubmit=async e=>{e.preventDefault();const u=val('sUrl');if(!/^https:\/\//.test(u)){toast('Use um endereço que comece com https://');return}
      try{await salvar(`insert into config(id,data) values ('site',${J({url:u})}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`,['prod'],'Link do site salvo');siteUrl=u;fechar();vProdutos()}catch(x){}}};
  if(siteUrl===null&&!DEMO){siteUrl='';one("select data->>'url' u from config where id='site'").then(r=>{if(r&&r.u){siteUrl=r.u;if(!$('v-produtos').hidden)vProdutos()}}).catch(()=>{})}
  $('v-produtos').querySelectorAll('tr[data-pr]').forEach(tr=>tr.onclick=()=>dlgProd(S.prod.find(p=>p.id===tr.dataset.pr)));
}
function dlgProd(p){
  const n=!p;p=p||{unidade:'cx',ativo:true,no_site:true};
  abrirDlg(`${cab(n?'Novo produto':p.nome)}<form class="in" id="fPr">
    <label for="rNome">Nome</label><input id="rNome" required value="${esc(p.nome)}" placeholder="Ex.: Pirulito Pop 50un">
    <div class="f2"><div><label for="rCod">Código</label><input id="rCod" value="${esc(p.codigo)}"></div><div><label for="rDist">Distribuidor</label><select id="rDist"><option value="">—</option>${S.dist.filter(d=>d.situacao==='parceiro'||d.id===p.distribuidor_id).map(d=>`<option value="${esc(d.id)}" ${d.id===p.distribuidor_id?'selected':''}>${esc(d.nome)}</option>`).join('')}</select></div><div><label for="rCat">Categoria</label><input id="rCat" list="dlCat" value="${esc(p.categoria)}"><datalist id="dlCat"><option>Balas</option><option>Pirulitos</option><option>Chocolates</option><option>Chicletes</option><option>Gomas e gelatinas</option><option>Paçoca e amendoim</option><option>Salgadinhos</option><option>Biscoitos</option><option>Bebidas</option></datalist></div><div><label for="rUn">Unidade</label><input id="rUn" list="dlUn" value="${esc(p.unidade)}"><datalist id="dlUn"><option>un</option><option>cx</option><option>pct</option><option>display</option><option>fardo</option><option>kg</option></datalist></div>
    <div><label for="rPre">Preço de venda (R$)</label><input id="rPre" inputmode="decimal" required value="${p.preco!=null?String(p.preco).replace('.',','):''}"></div><div><label for="rCus">Custo (R$)</label><input id="rCus" inputmode="decimal" value="${p.custo!=null?String(p.custo).replace('.',','):''}"></div><div><label for="rEst">Estoque</label><input id="rEst" inputmode="decimal" value="${p.estoque??''}"></div><div><label for="rMin">Avisar quando sobrar</label><input id="rMin" inputmode="numeric" value="${(G().estoqueMin||{})[p.id]??''}" placeholder="Automático (${G().estoqueAviso??5} ou 1 semana)"></div><div><label for="rUe">Unidades por embalagem</label><input id="rUe" inputmode="numeric" value="${p.un_por_emb??''}" placeholder="Ex.: 20"></div><div><label for="rPeso">Peso</label><input id="rPeso" value="${esc(p.peso)}" placeholder="Ex.: 1,1 kg ou 35 g cada"></div><div><label for="rNcm">NCM (código fiscal da nota)</label><input id="rNcm" inputmode="numeric" maxlength="10" placeholder="Ex.: 17049020" value="${esc(p.ncm)}"></div></div>
    <label for="rDesc">Descrição (aparece no site)</label><textarea id="rDesc">${esc(p.descricao)}</textarea>
    <div class="row" style="gap:18px;margin-top:10px"><label style="margin:0;font-weight:500;display:flex;gap:8px;align-items:center"><input type="checkbox" id="rSite" style="width:auto;min-height:0" ${p.no_site?'checked':''}> Mostrar no site</label><label style="margin:0;font-weight:500;display:flex;gap:8px;align-items:center"><input type="checkbox" id="rAt" style="width:auto;min-height:0" ${p.ativo?'checked':''}> Ativo</label></div>
    <div class="row sp" style="margin-top:14px">${n?'<span></span>':'<div class="row"><button type="button" class="btn" id="rDel">Excluir</button><button type="button" class="btn" data-pfn="'+esc(p.id)+'">Anotar pedido ao fornecedor</button></div>'}<div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  $('fPr').onsubmit=async e=>{e.preventDefault();
    const o={nome:val('rNome'),codigo:val('rCod')||null,distribuidor_id:val('rDist')||null,categoria:val('rCat')||null,unidade:val('rUn')||'un',preco:numIn(val('rPre'))??0,custo:numIn(val('rCus')),estoque:numIn(val('rEst')),descricao:val('rDesc')||null,un_por_emb:numIn(val('rUe')),peso:val('rPeso')||null,ncm:(val('rNcm')||'').replace(/\D/g,'')||null,no_site:$('rSite').checked,ativo:$('rAt').checked};
    const mn=numIn(val('rMin')),mA=(G().estoqueMin||{})[p.id];
    try{await salvar(n?ins('crm_produtos',o):upd('crm_produtos',p.id,o),['prod'],'Produto salvo');
      if(!n&&(mn??null)!==(mA??null))await salvar(`insert into config(id,data) values('geral','{}'::jsonb) on conflict (id) do nothing; update config set data=jsonb_set(coalesce(data,'{}'::jsonb),'{estoqueMin}',${mn==null?`coalesce(data->'estoqueMin','{}'::jsonb)-${L(p.id)}`:`coalesce(data->'estoqueMin','{}'::jsonb)||${J({[p.id]:mn})}`}) where id='geral'`,['geral'],'Aviso de estoque salvo');
      fechar()}catch(e){}};
  if($('rDel'))$('rDel').onclick=async()=>{try{await salvar(`delete from crm_produtos where id=${L(p.id)}`,['prod'],'Produto excluído');fechar()}catch(e){}};
}

// ================= FINANCEIRO =================
let fFinT='receber',fFinS='aberto',fFinM=hoje().slice(0,7);
// período do Financeiro (21/12): hoje, um dia, mês, ano, entre datas ou próximos 30 dias
let fP='mes',fPM=hoje().slice(0,7),fPY=hoje().slice(0,4),fPD=hoje(),fPA='',fPB='';
function perFin(){
  const h=hoje();let a,b,lb;
  if(fP==='hoje'){a=b=h;lb='hoje, '+fd(h)}
  else if(fP==='dia'){a=b=fPD||h;lb='dia '+fd(a)}
  else if(fP==='ano'){a=fPY+'-01-01';b=fPY+'-12-31';lb='ano de '+fPY}
  else if(fP==='entre'){a=fPA||h.slice(0,8)+'01';b=fPB||h;if(a>b)[a,b]=[b,a];lb=fd(a)+' a '+fd(b)}
  else if(fP==='prox'){a=h;b=addDias(h,29);lb='próximos 30 dias ('+fd(a)+' a '+fd(b)+')'}
  else{const[y,m]=fPM.split('-').map(Number);a=fPM+'-01';b=isoD(new Date(y,m,0));lb=MESL[m-1]+' de '+y}
  return{a,b,lb,n:Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5)+1};
}
const noPer=(d,P)=>!!d&&String(d).slice(0,10)>=P.a&&String(d).slice(0,10)<=P.b;
function barPerFin(){
  const h=hoje(),datas=S.fin.flatMap(f=>[f.vencimento,f.pago_em]).filter(Boolean).map(String);
  const prox=[0,1,2,3,4,5,6].map(i=>{const[y,m]=h.split('-').map(Number);return isoD(new Date(y,m-1+i,1)).slice(0,7)});
  const meses=[...new Set([...prox,...datas.map(d=>d.slice(0,7))])].filter(m=>m>=corte().slice(0,7)).sort().reverse().slice(0,30);
  const anos=[...new Set([h.slice(0,4),String(+h.slice(0,4)+1),...datas.map(d=>d.slice(0,4))])].filter(y=>y>=corte().slice(0,4)).sort().reverse();
  const ext=fP==='mes'?`<select id="fpM" style="width:auto;min-height:38px" aria-label="Mês">${meses.map(m=>`<option value="${m}" ${m===fPM?'selected':''}>${MESL[+m.slice(5)-1]} de ${m.slice(0,4)}</option>`).join('')}</select>`
    :fP==='ano'?`<select id="fpY" style="width:auto;min-height:38px" aria-label="Ano">${anos.map(y=>`<option ${y===fPY?'selected':''}>${y}</option>`).join('')}</select>`
    :fP==='dia'?`<input type="date" id="fpD" value="${esc(fPD)}" aria-label="Dia" style="width:auto;min-height:38px">`
    :fP==='entre'?`<input type="date" id="fpA" value="${esc(perFin().a)}" aria-label="De" style="width:auto;min-height:38px"><span class="sub">até</span><input type="date" id="fpB" value="${esc(perFin().b)}" aria-label="Até" style="width:auto;min-height:38px">`:'';
  return`<div class="box" id="fpBox" style="margin:10px 0"><div class="row sp" style="align-items:center;flex-wrap:wrap;gap:8px"><b>Ver o financeiro de:</b>${chips('fpC',[['hoje','Hoje'],['dia','Um dia'],['mes','Mês'],['ano','Ano'],['entre','Entre datas'],['prox','Próximos 30 dias']],fP)}</div>${ext?`<div class="row" style="gap:6px;align-items:center;margin-top:6px">${ext}</div>`:''}<p class="note" style="margin:6px 0 0">Vale para o lucro, os totais, a previsão, os lançamentos e as despesas por categoria abaixo. Mostrando: <b>${esc(perFin().lb)}</b>.</p></div>`;
}
function bindPerFin(){
  onChips('fpC',v=>{fP=v;vFin()});
  const on=(id,fn)=>{const e=$(id);if(e)e.onchange=()=>{fn(e.value);if(e.value)vFin()}};
  on('fpM',v=>fPM=v);on('fpY',v=>fPY=v);on('fpD',v=>fPD=v);on('fpA',v=>{fPA=v;fPB=fPB||perFin().b});on('fpB',v=>{fPB=v;fPA=fPA||perFin().a});
}
const contaPor=id=>S.contas.find(c=>c.id===id);
const contaDaForma=f=>(S.contas.find(c=>c.ativo&&(c.formas||[]).includes(f))||{}).id||null;
function saldos(){
  const r={};S.contas.forEach(c=>r[c.id]=+c.saldo_inicial||0);
  S.fin.forEach(f=>{const c=contaPor(f.conta_id);if(!f.pago_em||!c||f.pago_em<c.saldo_inicial_em)return;const v=+(f.valor_pago??f.valor)||0;r[c.id]+=f.tipo==='receber'?v:-v});
  S.transf.forEach(t=>{const de=contaPor(t.de_conta),pa=contaPor(t.para_conta);if(de&&t.data>=de.saldo_inicial_em)r[de.id]-=+t.valor||0;if(pa&&t.data>=pa.saldo_inicial_em)r[pa.id]+=+t.valor||0});
  return r;
}
function previsao(semanas){
  const h=hoje(),sd=saldos();let saldo=S.contas.filter(c=>c.ativo).reduce((s,c)=>s+(sd[c.id]||0),0);const out=[];
  const rec=S.fin.filter(f=>f.tipo==='receber'&&aberto(f)),pag=S.fin.filter(f=>f.tipo==='pagar'&&aberto(f));
  for(let i=0;i<semanas;i++){const a=addDias(h,i*7),b=addDias(h,i*7+6);const em=f=>i===0?f.vencimento<=b:(f.vencimento>=a&&f.vencimento<=b);
    const ent=rec.filter(em).reduce((s,f)=>s+(+f.valor||0),0),sai=pag.filter(em).reduce((s,f)=>s+(+f.valor||0),0);saldo+=ent-sai;out.push({a,b,ent,sai,saldo})}
  return out;
}
function devedores(){
  const h=hoje(),g={};
  S.fin.filter(f=>f.tipo==='receber'&&aberto(f)&&f.cliente_id).forEach(f=>{const x=g[f.cliente_id]||(g[f.cliente_id]={id:f.cliente_id,total:0,atrasado:0,mais:null,n:0});x.total+=+f.valor||0;x.n++;if(f.vencimento<h)x.atrasado+=+f.valor||0;if(!x.mais||f.vencimento<x.mais)x.mais=f.vencimento});
  return Object.values(g).sort((a,b)=>a.mais.localeCompare(b.mais));
}
function msgCobranca(d){const c=cliPor(d.id)||{};const atras=d.atrasado>0;return `Olá${c.contato?', '+c.contato:''}! Aqui é da Aguiar Representações. ${atras?`Consta em aberto ${brl(d.atrasado)} vencido desde ${fd(d.mais)}`:`Lembrando do valor de ${brl(d.total)} com vencimento em ${fd(d.mais)}`}. Pode me confirmar como prefere acertar (Pix, dinheiro ou cartão)? Obrigado!`}
let fFinD='tudo';
function vFin(){
  const h=hoje(),ym=h.slice(0,7),sd=saldos(),contas=S.contas.filter(c=>c.ativo).sort((a,b)=>a.ordem-b.ordem);
  const total=contas.reduce((s,c)=>s+(sd[c.id]||0),0);
  const prev=previsao(6),pmx=Math.max(1,...prev.map(p=>Math.max(p.ent,p.sai)));
  const dev=devedores(),devT=dev.reduce((s,d)=>s+d.total,0),devA=dev.reduce((s,d)=>s+d.atrasado,0);
  const base=S.fin.filter(f=>f.tipo===fFinT&&(fFinT!=='pagar'||fFinD==='tudo'||saiPes(f)===(fFinD==='pes')));
  const FP=perFin();
  const l=base.filter(f=>fFinS==='aberto'?aberto(f):fFinS==='vencido'?vencido(f):fFinS==='pago'?(!aberto(f)&&noPer(f.pago_em,FP)):fFinS==='todos'?(noPer(f.vencimento,FP)||noPer(f.pago_em,FP)):(aberto(f)&&noPer(f.vencimento,FP))).sort((a,b)=>(fFinS==='pago'?String(b.pago_em).localeCompare(String(a.pago_em)):String(a.vencimento).localeCompare(String(b.vencimento))));
  const vl=f=>+(f.valor_pago??f.valor)||0;
  const recMes=S.fin.filter(f=>f.tipo==='receber'&&noPer(f.pago_em,FP)).reduce((s,f)=>s+vl(f),0);
  const pagMes=S.fin.filter(f=>f.tipo==='pagar'&&noPer(f.pago_em,FP)).reduce((s,f)=>s+vl(f),0);
  const aRec=S.fin.filter(f=>f.tipo==='receber'&&aberto(f)&&noPer(f.vencimento,FP)).reduce((s,f)=>s+(+f.valor||0),0);
  const aPag=S.fin.filter(f=>f.tipo==='pagar'&&aberto(f)&&noPer(f.vencimento,FP)).reduce((s,f)=>s+(+f.valor||0),0);
  const aPes=S.fin.filter(f=>f.tipo==='pagar'&&aberto(f)&&saiPes(f)&&noPer(f.vencimento,FP)).reduce((s,f)=>s+(+f.valor||0),0);
  const atrR=S.fin.filter(f=>f.tipo==='receber'&&vencido(f)).reduce((s,f)=>s+(+f.valor||0),0),atrP=S.fin.filter(f=>f.tipo==='pagar'&&vencido(f)).reduce((s,f)=>s+(+f.valor||0),0);
  const cats={};S.fin.filter(f=>f.tipo==='pagar'&&(f.pago_em?noPer(f.pago_em,FP):noPer(f.vencimento,FP))).forEach(f=>cats[f.categoria||'Outros']=(cats[f.categoria||'Outros']||0)+(f.pago_em?vl(f):+f.valor||0));
  const totL=l.reduce((s,f)=>s+(fFinS==='pago'?vl(f):+f.valor||0),0);
  const cmx=Math.max(1,...Object.values(cats));
  const meses=[...new Set([ym,...S.fin.map(f=>String(f.vencimento).slice(0,7))])].sort().reverse().slice(0,18);
  const emMaos=contas.find(c=>c.tipo==='dinheiro');
  $('v-fin').innerHTML=`<div class="row sp"><h2>Financeiro</h2><div class="row"><button class="btn" id="fnTr">Depositar ou transferir</button><button class="btn" id="fnPag">Lançar saída</button><button class="btn pri" id="fnRec">Nova conta a receber</button></div></div>
  ${barPerFin()}
  <div class="grid2" style="margin:14px 0">${boxSaidas(FP,false)}${boxSaidas(FP,true)}</div>
  ${caixaLucro(perFin(),'finx')}
  <h3>Onde está o dinheiro agora</h3>
  <div class="contas">${contas.map(c=>`<div class="cta"><div class="cth"><span class="sub">${esc(c.nome)}</span><button class="aj" data-cs="${esc(c.id)}" aria-label="Ajustar saldo de ${esc(c.nome)}">ajustar</button></div><b class="${(sd[c.id]||0)<0?'down':''}">${brl(sd[c.id]||0)}</b><span class="sub">${c.tipo==='dinheiro'?((sd[c.id]||0)>0?'depositar na Caixa':'nada em mãos'):c.tipo==='maquininha'?((sd[c.id]||0)>0?'vendas no cartão · transferir ao Inter':'vendas no cartão'):c.integracao==='inter'?'Pix, boleto e site · integração em breve':'depósitos do dinheiro'}</span></div>`).join('')}
  <div class="cta tot"><span class="sub">Total disponível</span><b>${brl(total)}</b><span class="sub">soma das contas</span></div></div>
  <p class="note">Os saldos partem do valor informado em "ajustar" e somam o que foi recebido, pago e transferido depois disso. Ajuste uma vez com o saldo real de cada conta para começar certo.</p>
  <div class="grid2" style="margin-top:6px">
    <div class="box"><h3>Próximas 6 semanas</h3>
      <div class="legend"><span><b style="background:var(--ok)"></b>Entra (fiado a vencer)</span><span><b style="background:var(--bad)"></b>Sai (contas a pagar)</span></div>
      <div class="prev">${prev.map(p=>`<span>${fdc(p.a)}</span><span class="pb"><i style="width:${p.ent/pmx*50}%;background:var(--ok)" title="Entra ${brl(p.ent)}"></i><i style="width:${p.sai/pmx*50}%;background:var(--bad)" title="Sai ${brl(p.sai)}"></i></span><span class="n ${p.saldo<0?'down':''}">${brlK(p.saldo)}</span>`).join('')}</div>
      <p class="note">O número à direita é o saldo previsto no fim de cada semana, partindo do total disponível de hoje. A primeira semana inclui o que já venceu.</p></div>
    <div class="box"><h3>Cobranças</h3><p style="margin:0 0 6px"><b style="font-size:22px">${brl(devT)}</b> <span class="sub">em aberto com clientes</span></p>${devA?`<p class="down" style="margin:0 0 10px">${brl(devA)} em atraso, ${dev.filter(d=>d.atrasado>0).length} cliente(s)</p>`:'<p class="sub" style="margin:0 0 10px">Nada em atraso.</p>'}<button class="btn sm" id="fnCob">Abrir cobranças</button></div>
  </div>
  <div class="box" id="ipBox" style="margin-top:14px"><h3>Pagamento no site (InfinitePay)</h3><p class="sub">Conferindo…</p></div>
  <h3 style="margin-top:18px">Totais · ${esc(FP.lb)}</h3><div class="kpis"><div><span>Recebido</span><b class="up">${brlK(recMes)}</b><em>já entrou</em></div><div><span>Pago</span><b>${brlK(pagMes)}</b><em>já saiu</em></div><div><span>Resultado</span><b class="${recMes-pagMes<0?'down':''}">${brlK(recMes-pagMes)}</b><em>entradas menos saídas realizadas</em></div><div><span>${emMaos?'Dinheiro em mãos':'Em aberto'}</span><b>${emMaos?brl(sd[emMaos.id]||0):brlK(devT)}</b><em>${emMaos?'ainda não depositado':''}</em></div></div>
  <div class="box" id="fpPrev" style="margin-top:12px"><h3 style="margin-top:0">Previsão · ${esc(FP.lb)}</h3><div class="kpis" style="margin:0"><div><span>Vai entrar</span><b class="up">${brlK(aRec)}</b><em>a receber que vence no período</em></div><div><span>Vai sair</span><b>${brlK(aPag)}</b><em>empresa ${brl(aPag-aPes)} · pessoal ${brl(aPes)}</em></div><div><span>Saldo previsto</span><b class="${aRec-aPag<0?'down':''}">${brlK(aRec-aPag)}</b><em>entra menos sai</em></div><div><span>Total disponível + previsto</span><b class="${total+aRec-aPag<0?'down':''}">${brlK(total+aRec-aPag)}</b><em>saldo das contas hoje + saldo previsto</em></div></div>${atrR||atrP?`<p class="note" style="margin:8px 0 0">Fora do período, já vencido e ainda em aberto: ${atrR?'a receber '+brl(atrR):''}${atrR&&atrP?' · ':''}${atrP?'a pagar '+brl(atrP):''}. Veja em "Vencidas".</p>`:''}</div>
  <h3>Lançamentos</h3>
  ${chips('fnT',[['receber','Contas a receber'],['pagar','Contas a pagar']],fFinT)}
  ${fFinT==='pagar'?chips('fnD',[['tudo','Empresa e pessoal'],['emp','Só da empresa'],['pes','Só pessoais']],fFinD):''}
  <div class="row">${chips('fnS',[['aberto','Todas em aberto'],['vencido','Vencidas'],['mes','Vencem no período'],['pago','Pagas no período'],['todos','Tudo do período']],fFinS)}${false?`<select id="fnMes" style="width:auto" aria-label="Mês">${meses.map(m=>`<option value="${m}" ${m===fFinM?'selected':''}>${MES[+m.slice(5)-1]}/${m.slice(0,4)}</option>`).join('')}</select>`:''}</div>
  ${l.length?`<div class="scroll"><table class="stack"><thead><tr><th>Vencimento</th><th>Descrição</th><th>${fFinT==='receber'?'Cliente':'Categoria'}</th><th>Conta</th><th class="n">Valor</th><th></th></tr></thead><tbody>${l.map(f=>`<tr><td>${fd(f.vencimento)} ${vencido(f)?'<span class="tag bad">'+nd(diasEntre(f.vencimento,h))+'</span>':''}</td><td>${esc(f.descricao)}${f.parcela?' · '+esc(f.parcela):''}${f.pago_em?'<div class="sub">pago em '+fd(f.pago_em)+(f.forma?' · '+esc(f.forma):'')+'</div>':''}</td><td>${fFinT==='receber'?(f.cliente_id?`<button class="lnk" data-cli="${esc(f.cliente_id)}">${esc(nomeCli(f.cliente_id))}</button>`:esc((distPor(f.distribuidor_id)||{}).nome||'')):esc(f.categoria||'')}</td><td>${esc((contaPor(f.conta_id)||{}).nome||'')}</td><td class="n">${brl(f.valor)}</td><td class="n">${aberto(f)?`<button class="btn sm" data-pg="${esc(f.id)}">${fFinT==='receber'?'Recebido':'Pago'}</button>`:''} <button class="btn sm" data-fe="${esc(f.id)}">Editar</button></td></tr>`).join('')}</tbody></table></div><p class="sub" style="text-align:right;margin:6px 0 0"><b>${l.length} lançamento(s) · total ${brl(totL)}</b></p>`:'<div class="empty">Nada neste filtro.</div>'}
  <div class="grid2" style="margin-top:18px">
    <div class="box"><h3>Despesas por categoria · ${esc(FP.lb)}</h3>${Object.keys(cats).length?`<div class="bars">${Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="bar" style="grid-template-columns:130px minmax(0,1fr) 96px"><span>${esc(k)}</span><span><i class="r" style="width:${v/cmx*100}%"></i></span><span>${brl(v)}</span></div>`).join('')}</div>`:'<p class="sub">Lance combustível, compra de mercadoria e outras despesas em "Lançar saída" para ver aqui para onde vai o dinheiro e para a previsão ficar completa.</p>'}</div>
    <div class="box"><h3>Últimas transferências</h3>${S.transf.length?`<ul class="tl">${S.transf.slice(0,8).map(t=>`<li><span>${fd(t.data)}</span><span>${esc((contaPor(t.de_conta)||{}).nome||'?')} → ${esc((contaPor(t.para_conta)||{}).nome||'?')}${t.obs?'<div class="sub">'+esc(t.obs)+'</div>':''}</span><span class="n">${brl(t.valor)} <button class="btn sm" data-tx="${esc(t.id)}" aria-label="Excluir transferência">×</button></span></li>`).join('')}</ul>`:'<p class="sub">Depósitos do dinheiro na Caixa e transferências entre contas aparecem aqui. Elas mudam onde o dinheiro está, mas não contam como venda nem como despesa.</p>'}<button class="btn sm" id="fnContas" style="margin-top:8px">Gerenciar contas</button></div>
  </div>`;
  onChips('fnT',v=>{fFinT=v;vFin()});if($('fnD'))onChips('fnD',v=>{fFinD=v;vFin()});onChips('fnS',v=>{fFinS=v;vFin()});
  bindPerFin();
  $('v-fin').querySelectorAll('#fnPer [data-p]').forEach(b=>b.onclick=()=>{dP=b.dataset.p;vFin()});$('v-fin').querySelectorAll('[data-mg]').forEach(b=>b.onclick=dlgMargem);$('v-fin').querySelectorAll('[data-irp]').forEach(b=>b.onclick=()=>irPara('produtos'));
  $('fnPag').onclick=()=>dlgSaida(null,false);$('v-fin').querySelectorAll('[data-nova]').forEach(b=>b.onclick=()=>dlgSaida(null,b.dataset.nova==='pes'));$('fnRec').onclick=()=>dlgFin(null,'receber');$('fnTr').onclick=()=>dlgTransf();$('fnContas').onclick=()=>dlgContas();$('fnCob').onclick=()=>irPara('cobr');$('fnRetRel').onclick=dlgRelRet;$('fnLim').onclick=dlgLimite;$('fnLims').onclick=dlgLimites;boxSite();
  $('v-fin').querySelectorAll('[data-fb]').forEach(b=>b.onclick=()=>dlgBaixa(S.fin.find(f=>f.id===b.dataset.fb)));
  $('v-fin').querySelectorAll('[data-fe]').forEach(b=>b.onclick=()=>{const f=S.fin.find(f=>f.id===b.dataset.fe);if(f)f.tipo==='pagar'?dlgSaida(f):dlgFin(f)});
  $('v-fin').querySelectorAll('[data-cs]').forEach(b=>b.onclick=()=>dlgSaldo(contaPor(b.dataset.cs)));
  $('v-fin').querySelectorAll('[data-tx]').forEach(b=>b.onclick=async()=>{if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Excluir?';return}try{await salvar(`delete from crm_transferencias where id=${L(b.dataset.tx)}`,['transf'],'Transferência excluída')}catch(x){}});
  bindComuns($('v-fin'));
}
const optContas=(sel,filtro)=>`<option value="">—</option>`+S.contas.filter(c=>c.ativo&&(!filtro||filtro(c))).sort((a,b)=>a.ordem-b.ordem).map(c=>`<option value="${esc(c.id)}" ${c.id===sel?'selected':''}>${esc(c.nome)}</option>`).join('');
function dlgBaixa(f){
  if(!f)return;
  const forma=f.forma||'Dinheiro';
  abrirDlg(`${cab(f.tipo==='receber'?'Registrar recebimento':'Registrar pagamento',esc(f.descricao)+(f.parcela?' · '+esc(f.parcela):''))}<form class="in" id="fB">
    <div class="f2"><div><label for="bData">Data</label><input id="bData" type="date" value="${hoje()}"></div><div><label for="bVal">Valor (R$)</label><input id="bVal" inputmode="decimal" value="${String(f.valor).replace('.',',')}"></div><div><label for="bForma">Forma</label><select id="bForma">${FORMAS.filter(x=>x!=='A prazo (fiado)').map(x=>`<option ${x===forma?'selected':''}>${x}</option>`).join('')}</select></div><div><label for="bConta">${f.tipo==='receber'?'Entrou em':'Saiu de'}</label><select id="bConta">${optContas(f.conta_id||contaDaForma(forma))}</select></div></div>
    <div class="row sp" style="margin-top:14px"><span></span><div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Confirmar</button></div></div></form>`);
  $('bForma').onchange=()=>{const c=contaDaForma(val('bForma'));if(c)$('bConta').value=c};
  $('fB').onsubmit=async e=>{e.preventDefault();try{await salvar(upd('crm_financeiro',f.id,{pago_em:val('bData'),valor_pago:numIn(val('bVal'))??+f.valor,forma:val('bForma'),conta_id:val('bConta')||null}),['fin'],f.tipo==='receber'?'Recebimento registrado':'Pagamento registrado');fechar()}catch(x){}};
}
function dlgTransf(){
  const sd=saldos(),em=S.contas.find(c=>c.ativo&&c.tipo==='dinheiro'),cx=S.contas.find(c=>c.ativo&&/^caixa/i.test(c.nome));
  abrirDlg(`${cab('Depositar ou transferir','Muda onde o dinheiro está. Não conta como venda nem despesa.')}<form class="in" id="fTr">
    <div class="f2"><div><label for="trDe">De</label><select id="trDe" required>${optContas(em&&em.id)}</select></div><div><label for="trPara">Para</label><select id="trPara" required>${optContas(cx&&cx.id)}</select></div>
    <div><label for="trVal">Valor (R$)</label><input id="trVal" inputmode="decimal" required value="${em&&sd[em.id]>0?String(Math.round(sd[em.id]*100)/100).replace('.',','):''}"></div><div><label for="trData">Data</label><input id="trData" type="date" value="${hoje()}"></div></div>
    <label for="trObs">Observação</label><input id="trObs" placeholder="Ex.: depósito no caixa eletrônico">
    <label>Atalhos</label><div class="chips" id="trAt"><button type="button" class="chip" data-tr="maos-caixa">Dinheiro em mãos → Caixa</button><button type="button" class="chip" data-tr="caixa-inter">Caixa → Inter</button><button type="button" class="chip" data-tr="maos-inter">Dinheiro em mãos → Inter</button></div>
    <div class="row sp" style="margin-top:14px"><span></span><div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Registrar</button></div></div></form>`);
  const ct=k=>(k==='maos'?em:k==='caixa'?cx:S.contas.find(c=>c.ativo&&c.integracao==='inter')||S.contas.find(c=>c.ativo&&/inter/i.test(c.nome)))||{};
  $('trAt').querySelectorAll('[data-tr]').forEach(b=>b.onclick=()=>{const[a,z]=b.dataset.tr.split('-'),A=ct(a),Z=ct(z);if(A.id)$('trDe').value=A.id;if(Z.id)$('trPara').value=Z.id;$('trVal').value=A.id&&sd[A.id]>0?String(Math.round(sd[A.id]*100)/100).replace('.',','):'';$('trAt').querySelectorAll('[data-tr]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
  $('fTr').onsubmit=async e=>{e.preventDefault();const de=val('trDe'),pa=val('trPara'),v=numIn(val('trVal'));if(!de||!pa||de===pa){toast('Escolha duas contas diferentes');return}if(!v||v<=0){toast('Informe o valor');return}
    try{await salvar(ins('crm_transferencias',{de_conta:de,para_conta:pa,valor:v,data:val('trData')||hoje(),obs:val('trObs')||null}),['transf'],'Transferência registrada');fechar()}catch(x){}};
}
function dlgSaldo(c){
  if(!c)return;const sd=saldos(),atual=sd[c.id]||0;
  abrirDlg(`${cab('Ajustar saldo: '+c.nome)}<form class="in" id="fSd"><p class="sub">Informe quanto tem hoje nesta conta, conferindo no app do banco ou contando o dinheiro. O CRM passa a somar e subtrair a partir daí.</p>
    <label for="sdVal">Saldo real hoje (R$)</label><input id="sdVal" inputmode="decimal" required value="${String(Math.round(atual*100)/100).replace('.',',')}">
    <div class="row sp" style="margin-top:14px"><span class="sub">No CRM hoje: ${brl(atual)}</span><div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  $('fSd').onsubmit=async e=>{e.preventDefault();const v=numIn(val('sdVal'));if(v===null){toast('Informe o valor');return}
    const novo=Math.round(((+c.saldo_inicial||0)+(v-atual))*100)/100;
    try{await salvar(upd('crm_contas',c.id,{saldo_inicial:novo}),['contas'],'Saldo ajustado');fechar()}catch(x){}};
}
function dlgContas(){
  const l=S.contas.slice().sort((a,b)=>a.ordem-b.ordem);
  abrirDlg(`${cab('Contas')}<div class="in"><p class="sub">Cada lugar onde o dinheiro da Aguiar fica. "Formas" diz para qual conta vai, por padrão, um recebimento em dinheiro, cartão, Pix etc. Desative as contas que ele deixar de usar.</p>
    <table><thead><tr><th>Conta</th><th>Formas</th><th>Ativa</th></tr></thead><tbody>${l.map(c=>`<tr><td><input data-cn="${esc(c.id)}" value="${esc(c.nome)}" aria-label="Nome da conta"></td><td>${FORMAS.filter(f=>f!=='A prazo (fiado)').map(f=>`<label style="display:inline-flex;gap:4px;align-items:center;margin:2px 8px 2px 0;font-weight:400;font-size:13px"><input type="checkbox" data-cf="${esc(c.id)}" value="${esc(f)}" style="width:auto;min-height:0" ${(c.formas||[]).includes(f)?'checked':''}>${esc(f)}</label>`).join('')}</td><td><input type="checkbox" data-ca="${esc(c.id)}" style="width:auto;min-height:0" ${c.ativo?'checked':''} aria-label="Conta ativa"></td></tr>`).join('')}</tbody></table>
    <div class="row" style="margin-top:10px"><input id="cNovaN" placeholder="Nova conta, ex.: Nubank" style="max-width:280px"><select id="cNovaT" style="width:auto"><option value="banco">Banco</option><option value="maquininha">Maquininha</option><option value="online">Pagamento online</option><option value="dinheiro">Dinheiro</option></select></div>
    <div class="row sp" style="margin-top:14px"><span></span><div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri" id="cSalvar">Salvar</button></div></div></div>`,true);
  $('cSalvar').onclick=async()=>{
    const q=[];const usadas={};
    l.forEach(c=>{const formas=[...document.querySelectorAll(`[data-cf="${CSS.escape(c.id)}"]:checked`)].map(i=>i.value);formas.forEach(f=>usadas[f]=(usadas[f]||0)+1);
      q.push(`update crm_contas set nome=${L(document.querySelector(`[data-cn="${CSS.escape(c.id)}"]`).value.trim()||c.nome)}, ativo=${document.querySelector(`[data-ca="${CSS.escape(c.id)}"]`).checked}, formas=array[${formas.map(L).join(',')}]::text[] where id=${L(c.id)}`)});
    const rep=Object.entries(usadas).filter(([,n])=>n>1).map(([f])=>f);if(rep.length){toast('Cada forma pode ir para uma conta só: '+rep.join(', '));return}
    if(val('cNovaN'))q.push(`insert into crm_contas(nome,tipo,ordem) values(${L(val('cNovaN'))},${L(val('cNovaT'))},${l.length+1})`);
    try{await salvar(q.join(';\n'),['contas'],'Contas salvas');fechar()}catch(x){}
  };
}
function dlgFin(f,tipo){
  const n=!f;f=f||{tipo,vencimento:hoje(),categoria:tipo==='pagar'?'Combustível':'Vendas'};
  const c=cliPor(f.cliente_id);
  abrirDlg(`${cab(n?(f.tipo==='pagar'?'Nova conta a pagar':'Nova conta a receber'):'Editar lançamento')}<form class="in" id="fF">
    <label for="fDesc">Descrição</label><input id="fDesc" required value="${esc(f.descricao)}" placeholder="${f.tipo==='pagar'?'Ex.: gasolina da semana':'Ex.: comissão Florestal de novembro'}">
    <div class="f2"><div><label for="fVal">Valor (R$)</label><input id="fVal" inputmode="decimal" required value="${f.valor!=null?String(f.valor).replace('.',','):''}"></div><div><label for="fVen">Vencimento</label><input id="fVen" type="date" required value="${esc(f.vencimento)}"></div>
    <div><label for="fCat">Categoria</label><input id="fCat" list="dlFc" value="${esc(f.categoria)}"><datalist id="dlFc">${(f.tipo==='pagar'?CAT_PAGAR:['Vendas','Comissão de distribuidor','Outros']).map(x=>`<option>${x}</option>`).join('')}</datalist></div>
    <div><label for="fForma">Forma</label><select id="fForma"><option value=""></option>${FORMAS.map(x=>`<option ${x===f.forma?'selected':''}>${x}</option>`).join('')}</select></div>
    ${f.tipo==='receber'?`<div><label for="fCli">Cliente</label><input id="fCli" list="dlCli" value="${esc(c?c.nome+(c.cod?' · '+c.cod:''):'')}"></div>`:''}
    <div><label for="fConta">Conta</label><select id="fConta">${optContas(f.conta_id)}</select></div>
    <div><label for="fDi">Distribuidor</label><select id="fDi"><option value="">—</option>${S.dist.filter(d=>d.situacao==='parceiro'||d.id===f.distribuidor_id).map(d=>`<option value="${esc(d.id)}" ${d.id===f.distribuidor_id?'selected':''}>${esc(d.nome)}</option>`).join('')}</select></div>
    ${n?`<div><label for="fRep">Repetir por (meses)</label><input id="fRep" inputmode="numeric" value="1"></div>`:''}</div>
    ${!n&&f.pago_em?`<p class="note">Pago em ${fd(f.pago_em)} (${brl(f.valor_pago??f.valor)}). <button type="button" class="btn sm" id="fEst">Desfazer pagamento</button></p>`:''}
    <label for="fObs">Observações</label><input id="fObs" value="${esc(f.obs)}">
    <div class="row sp" style="margin-top:14px">${n?'<span></span>':'<button type="button" class="btn" id="fDel">Excluir</button>'}<div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  $('fF').onsubmit=async e=>{e.preventDefault();
    const v=numIn(val('fVal'));if(v===null){toast('Informe o valor');return}
    const o={tipo:f.tipo,descricao:val('fDesc'),valor:v,vencimento:val('fVen'),categoria:val('fCat')||null,forma:val('fForma')||null,cliente_id:$('fCli')?(acharCli(val('fCli'))||{}).id||null:f.cliente_id||null,distribuidor_id:val('fDi')||null,conta_id:val('fConta')||null,obs:val('fObs')||null};
    try{
      if(n){const rep=Math.max(1,Math.min(36,parseInt(val('fRep'))||1));const q=[];for(let i=0;i<rep;i++)q.push(ins('crm_financeiro',{...o,vencimento:addMes(o.vencimento,i),parcela:rep>1?(i+1)+'/'+rep:null}).replace(/ returning id$/,''));await salvar(q.join(';\n'),['fin'],'Lançamento salvo')}
      else await salvar(upd('crm_financeiro',f.id,o),['fin'],'Lançamento salvo');
      fechar();
    }catch(x){}
  };
  if($('fEst'))$('fEst').onclick=async()=>{try{await salvar(`update crm_financeiro set pago_em=null, valor_pago=null where id=${L(f.id)}`,['fin'],'Pagamento desfeito');fechar()}catch(x){}};
  if($('fDel'))$('fDel').onclick=async()=>{const b=$('fDel');if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Confirmar exclusão';return}try{await salvar(`delete from crm_financeiro where id=${L(f.id)}`,['fin'],'Lançamento excluído');fechar()}catch(x){}};
}

// ================= COBRANÇAS =================
let fCob='atraso';
function ultCobranca(cid){const i=S.int.find(x=>x.cliente_id===cid&&(x.tipo==='cobranca'||/cobran/i.test(x.resumo||'')));return i?i.quando:null}
function vCobr(){
  const h=hoje(),rec=S.fin.filter(f=>f.tipo==='receber'&&aberto(f)&&f.cliente_id);
  const soma=l=>l.reduce((s,f)=>s+(+f.valor||0),0);
  const atr=rec.filter(vencido),d=f=>diasEntre(f.vencimento,h);
  const b1=atr.filter(f=>d(f)<=7),b2=atr.filter(f=>d(f)>7&&d(f)<=30),b3=atr.filter(f=>d(f)>30),prox=rec.filter(f=>!vencido(f)&&f.vencimento<=addDias(h,7));
  const g={};rec.forEach(f=>{const x=g[f.cliente_id]||(g[f.cliente_id]={id:f.cliente_id,tit:[],total:0,atrasado:0,mais:null,prom:null});x.tit.push(f);x.total+=+f.valor||0;if(vencido(f))x.atrasado+=+f.valor||0;if(!x.mais||f.vencimento<x.mais)x.mais=f.vencimento;if(f.promessa_em&&(!x.prom||f.promessa_em>x.prom))x.prom=f.promessa_em});
  let l=Object.values(g).filter(x=>fCob==='todos'||(fCob==='atraso'?x.atrasado>0:fCob==='semana'?(x.atrasado===0&&x.mais<=addDias(h,7)):fCob==='promessa'?!!x.prom:true));
  l.sort((a,b)=>a.mais.localeCompare(b.mais));
  const nAtr=Object.values(g).filter(x=>x.atrasado>0).length;
  $('v-cobr').innerHTML=`
  <div class="kpis">
    <div class="kc hero"><span class="lb">Em atraso</span><b>${brl(soma(atr))}</b><span class="dl">${nAtr} cliente${nAtr===1?'':'s'} inadimplente${nAtr===1?'':'s'}</span></div>
    <div class="kc"><span class="lb">Atraso de 1 a 7 dias</span><b>${brl(soma(b1))}</b><span class="dl">cobrar agora resolve a maioria</span></div>
    <div class="kc"><span class="lb">8 a 30 dias</span><b class="${b2.length?'down':''}">${brl(soma(b2))}</b><span class="dl">${b2.length} conta${b2.length===1?'':'s'}</span></div>
    <div class="kc"><span class="lb">Mais de 30 dias</span><b class="${b3.length?'down':''}">${brl(soma(b3))}</b><span class="dl">${b3.length?'risco de não receber':'nenhuma'}</span></div>
  </div>
  <div class="row sp"><div class="row">${chips('cbF',[['atraso','Em atraso ('+nAtr+')'],['semana','Vencem em 7 dias ('+Object.values(g).filter(x=>x.atrasado===0&&x.mais<=addDias(h,7)).length+')'],['promessa','Com promessa de pagamento'],['todos','Todos com conta aberta ('+Object.keys(g).length+')']],fCob)}</div><span class="sub">A vencer em 7 dias: ${brl(soma(prox))}</span></div>
  ${l.length?`<div class="cobl">${l.map(x=>{const c=cliPor(x.id)||{},at=x.atrasado>0,uc=ultCobranca(x.id);
    const st=x.prom?(x.prom<h?`<span class="tag bad">Promessa vencida (${fdc(x.prom)})</span>`:`<span class="tag g">Prometeu pagar ${fdc(x.prom)}</span>`):uc?`<span class="tag">Cobrado em ${fdc(uc)}</span>`:at?'<span class="tag bad">Ainda não cobrado</span>':'<span class="tag">A vencer</span>';
    return`<div class="cob"><div class="cob-h"><span class="nm"><span class="av">${esc(ini(c.nome))}</span><span><button class="lnk" data-cli="${esc(x.id)}">${esc(c.nome||'—')}</button><div class="sub">${esc([c.bairro,c.tel].filter(Boolean).join(' · '))}</div></span></span><span class="cob-v"><b class="${at?'down':''}">${brl(x.total)}</b><span class="sub">${at?nd(diasEntre(x.mais,h))+' de atraso':'vence '+fd(x.mais)}</span></span></div>
    <div class="row sp" style="margin-top:8px"><span>${st} <span class="sub">${x.tit.length} conta${x.tit.length>1?'s':''} em aberto</span></span><span class="row" style="gap:6px">${tel(c.tel)?`<button type="button" class="btn sm" data-cob="${esc(x.id)}">Cobrar no WhatsApp</button>`:''}<button class="btn sm" data-prom="${esc(x.id)}">Prometeu pagar</button><button class="btn sm pri" data-rcb="${esc(x.id)}">Recebi</button></span></div></div>`}).join('')}</div>`:`<div class="empty">${fCob==='atraso'?'Nenhum cliente em atraso.':'Nada neste filtro.'}</div>`}
  <p class="note">As contas em aberto vêm das vendas fiado (do app Rota ou do CRM) e das contas a receber lançadas no Financeiro. A cobrança sai pelo WhatsApp da Aguiar: de graça se o cliente escreveu nas últimas 24 h; senão, por um aviso de 3 centavos e meio. Depois de enviar, o CRM anota a data.</p>`;
  onChips('cbF',v=>{fCob=v;vCobr()});
  bindComuns($('v-cobr'));
  $('v-cobr').querySelectorAll('[data-cob]').forEach(a=>a.addEventListener('click',()=>{const x=g[a.dataset.cob],c=cliPor(x.id)||{},at=x.atrasado>0;
    waFalar(c.tel,c.nome,{x:msgCobranca(x),m:at?'aguiar_conta_vencida':'aguiar_cobranca',v:[c.contato||c.nome,brl(at?x.atrasado:x.total),fd(x.mais)],ok:async()=>{await sql(ins('crm_interacoes',{cliente_id:x.id,tipo:'cobranca',resumo:'Cobrança enviada pelo WhatsApp'}));await carregar(['int'])}})}));
  $('v-cobr').querySelectorAll('[data-prom]').forEach(b=>b.onclick=()=>dlgPromessa(g[b.dataset.prom]));
  $('v-cobr').querySelectorAll('[data-rcb]').forEach(b=>b.onclick=()=>{const x=g[b.dataset.rcb];if(x.tit.length===1)dlgBaixa(x.tit[0]);else fichaCliente(x.id)});
}
function dlgPromessa(x){
  if(!x)return;const c=cliPor(x.id)||{};
  abrirDlg(`${cab('Promessa de pagamento',esc(c.nome||''))}<form class="in" id="fPm"><p class="sub">O cliente disse quando vai pagar? Anote a data. Se passar e ele não pagar, o CRM marca como promessa vencida.</p>
    <div class="f2"><div><label for="pmD">Vai pagar em</label><input id="pmD" type="date" required value="${addDias(hoje(),3)}"></div><div><label for="pmObs">Observação</label><input id="pmObs" placeholder="Ex.: paga na sexta, no Pix"></div></div>
    <div class="row sp" style="margin-top:14px"><span></span><div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`);
  $('fPm').onsubmit=async e=>{e.preventDefault();const d=val('pmD');
    try{await salvar(`update crm_financeiro set promessa_em=${L(d)} where id in (${x.tit.map(t=>L(t.id)).join(',')}); `+ins('crm_interacoes',{cliente_id:x.id,tipo:'cobranca',resumo:'Prometeu pagar em '+fd(d)+(val('pmObs')?' · '+val('pmObs'):'')}).replace(/ returning id$/,''),['fin','int'],'Promessa anotada');fechar()}catch(z){}};
}

// ================= TAREFAS =================
let fTar='abertas';
// ================= ATENDIMENTO (WhatsApp Business) =================
// Caixa de entrada do WhatsApp da Aguiar dentro do CRM. As mensagens chegam pela Edge Function "whatsapp"
// (webhook da Meta) e ficam em wa_conversas / wa_mensagens. Responder só funciona no app próprio (login
// do Supabase): no artifact do claude.ai a tela só mostra as conversas.
// Regra do negócio: o WhatsApp é para dúvidas; pedidos são feitos no site (resposta pronta "Pedido pelo site").
const WA_RESP=['Olá! Aqui é da Aguiar Representações. Como posso ajudar?','Os pedidos são feitos pelo nosso site: https://aguiardistribuicao.com.br . Lá você vê os preços, o estoque e o dia de entrega do seu bairro.','O pedido mínimo no site é de R$ 100,00.','Vou verificar e já te retorno.','Obrigado pela preferência! Qualquer dúvida é só chamar.'];
// Modelos (mensagens pagas, depois das 24 h): os textos ficam na Meta; aqui só o nome amigável e o que vai em cada espaço.
const WA_MODT={aguiar_retorno:['Retomar o atendimento',['Nome','Assunto (ex.: a entrega do seu pedido)']],aguiar_entrega:['Aviso de entrega',['Nome','Produto do pedido','Quando (ex.: quinta-feira, 15/01)']],aguiar_entrega_remarcada:['Entrega remarcada',['Nome','Produto do pedido','Novo dia']],aguiar_cobranca:['Lembrete de vencimento',['Nome','Valor','Vencimento']],aguiar_conta_vencida:['Conta vencida',['Nome','Valor','Venceu em']],aguiar_pagamento_recebido:['Pagamento recebido',['Nome','Valor','Data']],aguiar_reposicao:['Hora de repor o estoque',['Nome']],aguiar_visita_rota:['Aviso de visita da rota',['Nome','Quando (ex.: amanhã, segunda-feira, 12/01)']],aguiar_novidade:['Produto novo',['Nome','Produto']],aguiar_pedido_confirmado:['Pedido confirmado',['Nome','Produto do pedido','Valor','Entrega (ex.: quinta-feira, 15/01)']],aguiar_aguardando_pagamento:['Pedido aguardando pagamento',['Nome','Produto do pedido','Valor']],aguiar_entrega_nao_feita:['Passamos e não deu para entregar',['Nome','Produto do pedido']],aguiar_item_em_falta:['Item do pedido em falta',['Nome','Produto do pedido','Produto em falta']],aguiar_nota_fiscal:['Nota fiscal emitida',['Nome','Produto do pedido']],aguiar_boas_vindas:['Boas-vindas com catálogo',['Nome']],aguiar_biscoito_goma:['Biscoito de goma Rio Real',['Nome']],aguiar_pacocas:['Paçocas',['Nome']],aguiar_voltou_estoque:['Produto voltou ao estoque',['Nome','Produto']],aguiar_saudade:['Cliente sumido',['Nome']]};
// Preço da Meta no Brasil por mensagem entregue (tabela em reais, out/2026).
const WA_PRECO={MARKETING:0.3217,UTILITY:0.035};
// Preço por extenso: "R$ 0,035" parecia 35 centavos (pedido do Denison, 26/12).
const waCent=k=>k==='UTILITY'?'3 centavos e meio':'32 centavos';
// Os dois grupos e, dentro deles, os assuntos. Modelo novo que não estiver aqui cai em "Outros".
const WA_GRP={UTILITY:{t:'Avisos',i:'ti-bell',d:'Para quem já tem pedido, conta ou conversa com a Aguiar.',s:[['Pedido e entrega',['aguiar_pedido_confirmado','aguiar_entrega','aguiar_entrega_remarcada','aguiar_entrega_nao_feita','aguiar_item_em_falta','aguiar_nota_fiscal']],['Contas e pagamento',['aguiar_aguardando_pagamento','aguiar_pagamento_recebido','aguiar_cobranca','aguiar_conta_vencida']],['Atendimento',['aguiar_retorno']]]},
  MARKETING:{t:'Promoções',i:'ti-speakerphone',d:'Para convidar o cliente a comprar.',s:[['Chamar para comprar',['aguiar_visita_rota','aguiar_reposicao','aguiar_saudade','aguiar_boas_vindas']],['Falar de um produto',['aguiar_novidade','aguiar_voltou_estoque','aguiar_biscoito_goma','aguiar_pacocas']],['Atendimento',['aguiar_retorno']]]}};
const waCat=m=>m.categoria==='UTILITY'?'UTILITY':'MARKETING';
function waSecoes(l,k){const g=l.filter(m=>waCat(m)===k),ja=new Set();
  const r=WA_GRP[k].s.map(([t,ns])=>[t,ns.map(n=>g.find(m=>m.nome===n)).filter(Boolean)]);r.forEach(x=>x[1].forEach(m=>ja.add(m)));
  r.push(['Outros',g.filter(m=>!ja.has(m))]);return r.filter(x=>x[1].length)}
// Mensagem montada: o que já se sabe em negrito; o que falta aparece como etiqueta amarela com o nome do campo.
const waModRot=(m,i)=>((WA_MODT[m.nome]||[])[1]||[])[i]||'Espaço '+(i+1);
// Pedido do Denison (27/12): falar o produto, não o número do pedido. O texto aprovado diz "o seu pedido {{2}} da Aguiar",
// então o espaço vai preenchido com "de <produto>" e não precisa de nova aprovação da Meta. Só número vai sem o "de".
const waModPed=(m,i)=>waModRot(m,i)==='Produto do pedido';
const waModVal=(m,i,v)=>v&&waModPed(m,i)&&!/^(de |#?\d+$)/i.test(v)?'de '+v:v;
const waJunta=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' e '+l[l.length-1];
const waProdNome=n=>String(n).replace(/\s*\(\d+ ?un\.?\)\s*$/i,'').replace(/\s+/g,' ').trim();
const waPedProd=p=>{const n=[...new Set((S.itens||[]).filter(i=>i.p===p.id&&i.d).map(i=>waProdNome(i.d)))];return n.length>3?n.slice(0,2).join(', ')+' e mais '+(n.length-2)+' produtos':waJunta(n)};
const waModHtml=(m,vs)=>esc(m.texto).replace(/\{\{(\d+)\}\}/g,(_,k)=>{const v=waModVal(m,k-1,(vs||[])[k-1]);return v?`<b>${esc(v)}</b>`:`${waModPed(m,k-1)?'de ':''}<em class="wm-f">${esc(waModRot(m,k-1).replace(/ \(.*/,''))}</em>`}).replace(/\n/g,'<br>');
const waModBal=(m,vs)=>`<div class="wm-b">${waModHtml(m,vs)}${(m.botoes||[]).map(b=>`<span class="wm-bt"><i class="ti ti-external-link" aria-hidden="true"></i>${esc(b)}</span>`).join('')}</div>`;
const waAbas=(l,k)=>`<div class="wm-abas" role="group" aria-label="Tipo de mensagem">${Object.entries(WA_GRP).map(([c,g])=>`<button type="button" class="wm-aba${c==='UTILITY'?'':' wm-pr'}" data-wk="${c}" aria-pressed="${c===k}"><span><i class="ti ${g.i}" aria-hidden="true"></i>${g.t} <small>(${l.filter(m=>waCat(m)===c).length})</small></span><b>${waCent(c)}</b><small>por mensagem</small></button>`).join('')}</div><p class="note wm-d">${WA_GRP[k].d}</p>`;
const waModNome=n=>(WA_MODT[n]||[n])[0];
const waGasto=()=>{const u=WA.uso||{},t=u.modelo||0,ut=u.util||0;return ut*WA_PRECO.UTILITY+(t-ut)*WA_PRECO.MARKETING};
let WA={ok:null,conv:[],msgs:[],ag:[],notas:[],mais:null,vend:null,cham:[],chAba:'',sel:null,filtro:'tudo',busca:'',st:null,cfg:{},carregando:false,mob:'lista',modo:(()=>{try{return localStorage.getItem('aguiar-wamodo')||'lista'}catch(e){return'lista'}})()},waTimer=null;
const waCfg=()=>({pagos:WA.cfg.pagos||{},robo:WA.cfg.robo||{},numero:WA.cfg.numero||'',respostas:(WA.cfg.respostas&&WA.cfg.respostas.length)?WA.cfg.respostas:WA_RESP});
const waTel=t=>{const d=tel(t);if(d.length>=12&&d.startsWith('55')){const n=d.slice(4);return'('+d.slice(2,4)+') '+(n.length===9?n.slice(0,5)+'-'+n.slice(5):n.slice(0,4)+'-'+n.slice(4))}return d};
const waJanela=c=>c&&c.ultima_entrada_em?(Date.now()-Date.parse(c.ultima_entrada_em))<864e5:false;
const waResta=c=>{if(!waJanela(c))return'';const m=Math.max(0,Math.round((864e5-(Date.now()-Date.parse(c.ultima_entrada_em)))/6e4));return m>=60?Math.floor(m/60)+' h':m+' min'};
const waHora=iso=>{if(!iso)return'';const d=new Date(iso),h=new Date();return d.toDateString()===h.toDateString()?pad(d.getHours())+':'+pad(d.getMinutes()):pad(d.getDate())+'/'+pad(d.getMonth()+1)};
const waNome=c=>c.cliente_id&&cliPor(c.cliente_id)?cliPor(c.cliente_id).nome:c.prospect_id&&S.pro.find(p=>p.id===c.prospect_id)?S.pro.find(p=>p.id===c.prospect_id).nome:(c.nome||waTel(c.telefone));
function waDemo(){const m=n=>new Date(Date.now()-n*6e4).toISOString();const c3=S.cli[2]||{},c7=S.cli[6]||{};
  const conv=[{id:'w1',telefone:'5579999100003',nome:'Zé do Mercadinho',cliente_id:c3.id,status:'aberta',ultima_msg:'Tem bolachinha Rio Real 35g pra amanhã?',ultima_em:m(4),ultima_entrada_em:m(4),nao_lidas:2},
   {id:'w2',telefone:'5579988776655',nome:'Padaria Nova Esperança',status:'aberta',ultima_msg:'Vocês entregam no Santa Maria?',ultima_em:m(52),ultima_entrada_em:m(52),nao_lidas:1},
   {id:'w3',telefone:'5579999100007',nome:'Dona Cida',cliente_id:c7.id,status:'resolvida',ultima_msg:'Obrigado pela preferência! Qualquer dúvida é só chamar.',ultima_em:m(60*30),ultima_entrada_em:m(60*31),nao_lidas:0},
   {id:'w4',telefone:'5579988112233',nome:'Mercearia São José',status:'aberta',ultima_msg:'Fiz o pedido no site agora, chega quinta?',ultima_em:m(130),ultima_entrada_em:m(130),nao_lidas:0,etiquetas:['kb:pedido:'+m(125)]},
   {id:'w5',telefone:'5579977445566',nome:'Bar do Tonho',status:'aberta',ultima_msg:'Pix feito ✅',ultima_em:m(60*5),ultima_entrada_em:m(60*5),nao_lidas:1,etiquetas:['kb:pago:'+m(60*4)]},
   {id:'w6',telefone:'5579991234567',nome:'Mercadinho Bom Jesus',status:'aberta',ultima_msg:'Robô: chamou atendente',ultima_em:m(2),ultima_entrada_em:m(3),nao_lidas:2,etiquetas:['robo:atendente:'+m(2)]}];
  const msgs={w1:[{id:'a1',direcao:'in',texto:'Bom dia! Aqui é o Zé',em:m(9),status:'recebida'},{id:'a2',direcao:'out',texto:'Olá! Aqui é da Aguiar Representações. Como posso ajudar?',em:m(8),status:'lida',enviado_por:'vlamir'},{id:'a3',direcao:'in',texto:'Tem bolachinha Rio Real 35g pra amanhã?',em:m(4),status:'recebida'},{id:'a4',direcao:'in',tipo:'image',texto:'foto da prateleira',midia:{id:'x'},em:m(4),status:'recebida'}],
   w6:[{id:'f1',direcao:'in',texto:'Boa tarde, vocês vendem paçoca?',em:m(6),status:'recebida'},{id:'f2',direcao:'out',texto:'Olá, Mercadinho! 👋 Aqui é a *Aguiar Representações*, distribuidora de doces e biscoitos em Aracaju e região.\n\nTe mandei o nosso *catálogo* aqui embaixo. As compras são feitas pelo site, com Pix ou cartão: https://aguiardistribuicao.com.br/loja/',em:m(6),status:'lida',enviado_por:'robo'},{id:'f3',direcao:'out',tipo:'document',texto:'Robô: catálogo em PDF',em:m(6),status:'lida',enviado_por:'robo'},{id:'f4',direcao:'out',tipo:'interactive',texto:'Robô: opções (Comprar no site · Dia da entrega · Falar com atendente)',em:m(6),status:'lida',enviado_por:'robo'},{id:'f5',direcao:'in',tipo:'interactive',texto:'Falar com atendente',em:m(3),status:'recebida'},{id:'f6',direcao:'out',texto:'Certo! Já avisei a nossa equipe e logo um atendente te responde por aqui. 😊',em:m(2),status:'entregue',enviado_por:'robo'}],
   w2:[{id:'b1',direcao:'in',texto:'Vocês entregam no Santa Maria?',em:m(52),status:'recebida'}],
   w3:[{id:'c1',direcao:'in',texto:'Chegou certinho, obrigada',em:m(60*31),status:'recebida'},{id:'c2',direcao:'out',texto:'Obrigado pela preferência! Qualquer dúvida é só chamar.',em:m(60*30),status:'entregue'}]};
  Object.assign(conv[2],{lembrar_em:m(20),lembrar_nota:'Perguntar se quer repor a bolachinha',lembrar_quieto:true,status:'aberta'});Object.assign(conv[4],{lembrar_em:m(-60*24*3),lembrar_quieto:true});
  const ag=[{id:'g1',conversa_id:'w1',quando:m(-60*3),tipo:'texto',texto:'Zé, separei a sua bolachinha. Confirma a quantidade?',cancela_se_responder:true,status:'agendada',criado_por:'vlamir'},
   {id:'g2',conversa_id:'w4',quando:m(-60*30),tipo:'modelo',texto:'Olá, Mercearia São José! O seu pedido de Paçoca Big Rolha da Aguiar Representações sai para entrega amanhã. Qualquer dúvida, responda esta mensagem.',modelo:{nome:'aguiar_entrega',categoria:'UTILITY'},status:'agendada',criado_por:'vlamir'},
   {id:'g3',conversa_id:'w2',quando:m(90),tipo:'texto',texto:'Passamos aí na quinta!',status:'falhou',erro:'Passou de 24 h desde a última mensagem do cliente. Use um aviso ou uma promoção.',criado_por:'vlamir'}];
  // Pedidos do site parados, para a lista "Para chamar"
  if(!S.ped.some(p=>p.id==='sp1')){const it=(id,ds)=>ds.forEach(d=>S.itens.push({p:id,pr:null,d,q:2,v:60}));
    S.ped.push({id:'sp1',numero:901,origem:'site',status:'orcamento',pag_status:'aguardando',data:m(60*50).slice(0,10),criado_em:m(60*50),total:138.5,codigo:'0123456789abcdef0123456789abcdef',contato:{nome:'Mercadinho da Praça',tel:'79998887766',bairro:'Centro'}},
      {id:'sp2',numero:902,origem:'site',status:'orcamento',pag_status:'aguardando',data:m(60*5).slice(0,10),criado_em:m(60*5),total:112,codigo:'fedcba9876543210fedcba9876543210',contato:{nome:'Padaria Nova Esperança',tel:'79988776655',bairro:'Santa Maria'}});
    it('sp1',['Bolachinha de goma Rio Real 35g','Paçoca Big Rolha']);it('sp2',['Paçoca Molecão'])}
  const notas=[{id:'n1',conversa_id:'w1',texto:'Prefere entrega depois das 10h. Falar com a esposa sobre pagamento.',autor:'vlamir',em:m(7)}];
  return{conv,msgs,ag,notas,cham:[]}}

let waDemoDados=null;
async function waCarregar(soLista){
  if(DEMO){if(!waDemoDados)waDemoDados=waDemo();WA.ok=true;WA.conv=waDemoDados.conv;WA.msgs=WA.sel?(waDemoDados.msgs[WA.sel]||[]):[];WA.mais=true;WA.vend=true;WA.cham=waDemoDados.cham;WA.ag=waDemoDados.ag;WA.notas=waDemoDados.notas.filter(n=>n.conversa_id===WA.sel);WA.st={token:true,phone_id:true,app_secret:true,verify_token:true,demo:true};WA.uso={servico:37,modelo:0,util:0};return}
  try{
    const r=await one(`select json_build_object('conv',(select coalesce(json_agg(c order by c.ultima_em desc nulls last),'[]') from (select * from wa_conversas order by ultima_em desc nulls last limit 300) c),'cfg',coalesce((select data from config where id='whatsapp'),'{}'::jsonb),'uso',(select json_build_object('servico',count(*) filter (where tipo<>'template'),'modelo',count(*) filter (where tipo='template'),'util',count(*) filter (where tipo='template' and raw->>'categoria'='UTILITY')) from wa_mensagens where direcao='out' and status<>'falhou' and em>=date_trunc('month',now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')${WA.sel&&!soLista?`,'msgs',(select coalesce(json_agg(m order by m.em),'[]') from (select id,wa_id,direcao,tipo,texto,midia,status,erro,enviado_por,em from wa_mensagens where conversa_id=${L(WA.sel)} order by em desc limit 300) m)`:''}) x`);
    const x=(r&&r.x)||{};WA.ok=true;WA.conv=x.conv||[];WA.cfg=x.cfg||{};WA.uso=x.uso||{};if(x.msgs)WA.msgs=x.msgs;
  }catch(e){if(/wa_conversas|does not exist|não existe/i.test(String(e.message||'')))WA.ok=false;else throw e}
  // Agendadas, anotações e lembretes (27/12): consulta separada, para o atendimento seguir normal se a estrutura não existir.
  if(WA.ok&&WA.mais!==false){try{const x=((await one(`select json_build_object('ag',(select coalesce(json_agg(a order by a.quando),'[]') from (select * from wa_agendadas where status in ('agendada','enviando') or (status='falhou' and criado_em>now()-interval '30 days' and processada_em>now()-interval '7 days') or (status='cancelada' and erro is not null and processada_em>now()-interval '1 day')) a),'notas',(select coalesce(json_agg(n order by n.em),'[]') from wa_notas n where conversa_id=${WA.sel?L(WA.sel):'null'})) x`))||{}).x||{};
    WA.mais=true;WA.ag=x.ag||[];WA.notas=x.notas||[]}catch(e){if(/does not exist|não existe/i.test(String(e.message||'')))WA.mais=false}}
  // "Para chamar" (28/12): quem já foi chamado. Sem a tabela, o botão não aparece.
  if(WA.ok&&WA.vend!==false&&!soLista){try{WA.cham=((await one(`select coalesce(json_agg(json_build_object('tipo',tipo,'alvo',alvo,'como',como,'em',em)),'[]') x from wa_chamadas where em>now()-interval '45 days'`))||{}).x||[];WA.vend=true}catch(e){if(/does not exist|não existe/i.test(String(e.message||'')))WA.vend=false}}
  if(sb&&WA.st===null){try{const{data,error}=await sb.rpc('whatsapp_status');WA.st=error?{}:(data||{})}catch(e){WA.st={}}}
}
async function waFn(body,fn){
  if(DEMO)throw new Error('Modo de exemplo: nada foi enviado.');
  if(!sb)throw new Error('Para responder, abra o CRM pelo app próprio (aguiardistribuicao.com.br/crm) com seu e-mail e senha.');
  const{data,error}=await sb.functions.invoke(fn||'whatsapp',{body});
  if(error){let m=error.message;try{const j=await error.context.json();m=j.erro||m}catch(x){}throw new Error(m)}
  if(data&&data.erro)throw new Error(data.erro);return data;
}
// ===== Quadro (Kanban) do atendimento: a etapa de cada conversa sai sozinha dos dados =====
// 1) conversa: cliente mandou e Em atendimento (as pendentes, esperando resposta, ganham etiqueta);
// 2) pedido do mesmo cliente (pelo vínculo ou pelo telefone do pedido do site), feito desde 7 dias antes
//    da conversa: orçamento/aguardando pagamento = Fez o pedido; pago ou confirmado = Pagou;
//    entrega prevista hoje (ou atrasada) = Na rota; entregue = Entregue;
// 3) conversa resolvida sem pedido aberto = Entregue/resolvido.
// Dá para mover à mão: fica em wa_conversas.etiquetas como 'kb:<etapa>:<data ISO>' e vale até
// acontecer algo mais novo (pedido, pagamento, entrega; ou mensagem nova, se estava em Entregue).
const WA_KB=[['atend','Em atendimento','ti-messages','#3D8BFF'],['pedido','Fez o pedido','ti-receipt','#B98CFF'],['pago','Pagou','ti-cash','#3DDC97'],['rota','Na rota','ti-truck-delivery','#E8AF3D'],['fim','Concluídos','ti-circle-check','#93A3C4']];
const waKbN=e=>(WA_KB.find(k=>k[0]===(e==='novo'?'atend':e))||WA_KB[0]);
const waKbC=c=>{const e=waEtapa(c).e;return e==='atend'&&waPend(c)?['pend','Pendente','ti-bell-ringing','#F5C451']:waKbN(e)};
const waRobo=c=>{const t=(c.etiquetas||[]).find(x=>String(x).startsWith('robo:'));return t?t.split(':')[1]:''};
const WA_ROBO={boas:'robô deu boas-vindas',bairro:'robô: perguntou o bairro',site:'robô mandou o site',mais:'robô: "algo mais?"',menu:'robô mostrou as opções',fim:'robô se despediu',atendente:'pediu atendente'};
const waRoboTag=c=>{const r=waRobo(c);return r?`<span class="wa-et wa-rbt${r==='atendente'?' hot':''}" style="--c:${r==='atendente'?'#FF7A59':'#8FB4FF'}">🤖 ${WA_ROBO[r]||'robô'}</span>`:''};
const waEspera=c=>c.status!=='resolvida'&&!!c.ultima_entrada_em&&(!!waRobo(c)||!c.ultima_em||Date.parse(c.ultima_entrada_em)>=Date.parse(c.ultima_em)-1000);
function waPedido(c){const f8=tel(c.telefone).slice(-8);const base=Date.parse(c.criado_em||c.ultima_entrada_em||c.ultima_em||0)||0,desde=base-7*864e5;
  const l=S.ped.filter(p=>p.status!=='cancelado'&&((c.cliente_id&&p.cliente_id===c.cliente_id)||(f8.length===8&&p.contato&&tel(p.contato.tel).slice(-8)===f8))&&(Date.parse(p.criado_em||p.data)||0)>=desde);
  return l.sort((a,b)=>String(b.criado_em||b.data).localeCompare(String(a.criado_em||a.data)))[0]||null}
function waEtapa(c){const h=hoje(),p=waPedido(c);let auto=null;
  if(p){if(p.status==='entregue'||p.entregue_em)auto={e:'fim',em:p.entregue_em||p.criado_em,p};
    else if(p.pag_status==='pago'||p.status==='confirmado'){auto=p.entrega_prevista&&p.entrega_prevista<=h?{e:'rota',em:p.entrega_prevista+'T06:00:00',p}:{e:'pago',em:p.pago_em||p.criado_em,p}}
    else auto={e:'pedido',em:p.criado_em||p.data,p}}
  const conv={e:c.status==='resolvida'?'fim':'atend',em:c.ultima_em};
  // depois de entregue, mensagem nova do cliente começa um atendimento novo
  if(auto&&auto.e==='fim'&&c.ultima_entrada_em&&Date.parse(c.ultima_entrada_em)>Date.parse(auto.em||0)&&c.status!=='resolvida')auto=null;
  const m=(c.etiquetas||[]).map(x=>/^kb:(\w+):(.+)$/.exec(x)).filter(Boolean).pop();
  if(m){const em=Date.parse(m[2])||0;const novaMsg=c.ultima_entrada_em&&Date.parse(c.ultima_entrada_em)>em;
    if(!(auto&&Date.parse(auto.em||0)>em)&&!(m[1]==='fim'&&novaMsg&&c.status!=='resolvida'))return{e:m[1]==='novo'?'atend':m[1],p:auto&&auto.p||p,manual:true}}
  return auto?{...auto,p:auto.p}:{...conv,p:null}}
async function waMover(c,e){const iso=new Date().toISOString(),tag='kb:'+e+':'+iso;
  const et=(c.etiquetas||[]).filter(x=>!/^kb:/.test(x)).concat(tag);const st=e==='fim'?'resolvida':(c.status==='resolvida'?'aberta':c.status);
  c.etiquetas=et;c.status=st;waRender();
  if(DEMO){toast('Modo de exemplo: movido só nesta tela.');return}
  try{await sql(`update wa_conversas set etiquetas=${L('{'+et.map(x=>'"'+x.replace(/"/g,'')+'"').join(',')+'}')}::text[], status=${L(st)} where id=${L(c.id)}`);toast('Movido para "'+waKbN(e)[1]+'".')}catch(e2){toast(errMsg(e2),6000)}}
function waCor(n){let h=0;for(const ch of String(n))h=(h*31+ch.charCodeAt(0))%360;return`hsl(${h} 55% 42%)`}
const waAv=(n,cls)=>`<span class="av ${cls||''}" style="background:${waCor(n)}">${esc(String(n).replace(/[^\p{L}\p{N} ]/gu,'').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase()||'?')}</span>`;
// ===== Estrutura igual à do WhatsApp (26/12): tela cheia, barra de ferramentas (embaixo no celular, na lateral no computador),
// lista, conversa com clipe, ⚡ respostas prontas e microfone. Tudo que é ferramenta nossa fica na barra, no clipe ou nos ⋮. =====
const waTira=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const waCelu=()=>innerWidth<=900;
// Altura da tela descontando o teclado do celular
function waAltura(){const v=window.visualViewport,r=document.documentElement;if(!v||v.scale>1.05)return;r.style.setProperty('--wh',v.height+'px');if(view==='atend'&&waCelu()&&scrollY)scrollTo(0,0)}
if(window.visualViewport)visualViewport.addEventListener('resize',()=>{const m=$('waMsgs'),fim=m&&m.scrollHeight-m.scrollTop-m.clientHeight<120;waAltura();if(fim)m.scrollTop=m.scrollHeight});
function waNav(){const nv=$('waNav');if(!nv)return;const ag=WA.ag.filter(a=>a.status!=='cancelada').length,fa=WA.ag.some(a=>a.status==='falhou'),pe=WA.conv.filter(waPend).length;
  let ch=0;if(WA.vend){const l=waChLista();ch=l.pedido.length+l.repor.length+l.rota.length}
  const at=WA.cfgOn?'cfg':WA.modo==='quadro'?'quadro':'lista',it=[['lista','ti-message-circle','Conversas',pe,'v'],...(WA.vend?[['chamar','ti-phone-outgoing','Para chamar',ch,'']]:[]),...(WA.mais?[['agenda','ti-calendar-clock','Agendadas',ag,fa?'r':'']]:[]),['quadro','ti-layout-kanban','Funil',0,''],['cfg','ti-settings','Ajustes',0,'']];
  const foco=nv.contains(document.activeElement)&&document.activeElement.dataset.n;
  nv.innerHTML=it.map(([k,i,t,n,c])=>`<button type="button" data-n="${k}"${k===at?' aria-current="page"':''}><span class="wz-ni"><i class="ti ${i}" aria-hidden="true"></i>${n?`<em class="${c}">${n>99?'99+':n}</em>`:''}</span>${t}</button>`).join('');
  nv.querySelectorAll('button').forEach(b=>b.onclick=()=>({lista:()=>{if(WA.cfgOn)waCfgTela(false);waModo('lista')},chamar:()=>waChamar(),agenda:waAgLista,quadro:()=>{if(WA.cfgOn)waCfgTela(false);waModo('quadro')},cfg:()=>waCfgTela(true)})[b.dataset.n]());
  if(foco){const b=nv.querySelector(`[data-n="${foco}"]`);if(b)b.focus()}}
// Menu ⋮ : itens [ícone, texto, função]; null vira uma linha
function waMenu(bt,itens){const velho=document.querySelector('.wz-menu');if(velho){velho.fecha();if(velho.bt===bt)return}
  const m=document.createElement('div'),l=itens.filter((x,i)=>x||itens[i-1]);m.className='wz-menu';m.setAttribute('role','menu');m.bt=bt;
  m.innerHTML=l.map((x,i)=>x?`<button type="button" role="menuitem" data-i="${i}"><i class="ti ${x[0]}" aria-hidden="true"></i>${esc(x[1])}</button>`:'<hr>').join('');
  $('v-atend').append(m);const r=bt.getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight;
  m.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2>innerWidth/2?r.right-w:r.left))+'px';m.style.top=Math.max(8,Math.min(innerHeight-h-8,r.bottom+4))+'px';
  const fora=e=>{if(!m.contains(e.target)&&!bt.contains(e.target))m.fecha()},tecla=e=>{const bs=[...m.querySelectorAll('button')],k=bs.indexOf(document.activeElement);
    if(e.key==='Escape'){m.fecha();bt.focus()}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();bs[(k+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus()}};
  m.fecha=()=>{m.remove();document.removeEventListener('pointerdown',fora,true);document.removeEventListener('keydown',tecla,true)};
  document.addEventListener('pointerdown',fora,true);document.addEventListener('keydown',tecla,true);
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{m.fecha();l[+b.dataset.i][2]()});m.querySelector('button').focus({preventScroll:true})}
// ☰ no celular: as outras partes do CRM (o menu de cima se esconde nesta aba)
function waSecoesCrm(bt){waMenu(bt,[...document.querySelectorAll('.tabs [data-v]')].filter(b=>b.dataset.v!=='atend'&&!b.hidden).map(b=>[[...b.querySelector('i').classList].find(x=>x.startsWith('ti-')),b.textContent.trim(),()=>irPara(b.dataset.v)]))}
function waQuadro(){const box=$('waQuadro');if(!box)return;const q=String(WA.busca||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  let l=WA.conv.slice();if(q)l=l.filter(c=>(waNome(c)+' '+c.telefone).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(q));
  const lim=Date.now()-7*864e5;
  const rol=box.scrollLeft;box.innerHTML=WA_KB.map(([k,nome,ic,cor])=>{let cs=l.map(c=>({c,et:waEtapa(c)})).filter(x=>x.et.e===k);
    let velhos=0;if(k==='fim'){const n0=cs.length;cs=cs.filter(x=>Date.parse(x.c.ultima_em||0)>=lim);velhos=n0-cs.length}
    cs.sort((a,b)=>waPend(b.c)-waPend(a.c)||(b.c.nao_lidas>0)-(a.c.nao_lidas>0)||String(b.c.ultima_em).localeCompare(String(a.c.ultima_em)));
    return`<section class="kb-col" data-k="${k}" style="--c:${cor}"><header><i class="ti ${ic}" aria-hidden="true"></i><b>${nome}</b><em>${cs.length}</em></header><div class="kb-cards">${cs.map(({c,et})=>{const n=waNome(c),p=et.p;
      return`<article class="kb-card${c.id===WA.sel?' sel':''}" draggable="true" data-c="${esc(c.id)}" tabindex="0">
        <div class="kb-h">${waAv(n,'sm')}<div class="kb-n"><b>${esc(n)}</b><small>${waHora(c.ultima_em)}${c.cliente_id?' · cliente':c.prospect_id?' · novo cadastro':''}</small></div>${c.nao_lidas>0?`<em class="kb-nl">${c.nao_lidas}</em>`:''}</div>
        <p class="kb-m">${waPend(c)?'<span class="tag" style="color:var(--warn)">pendente</span> ':''}${esc(c.ultima_msg||'')}</p>
        ${p?`<div class="kb-p"><i class="ti ti-receipt" aria-hidden="true"></i> #${esc(p.numero)} · ${brl(p.total)}${p.entrega_prevista&&k!=='fim'?' · entrega '+fdc(p.entrega_prevista):''}</div>`:''}
        <div class="kb-f"><small>${et.manual?'<i class="ti ti-hand-finger" aria-hidden="true"></i> movido à mão':'<i class="ti ti-bolt" aria-hidden="true"></i> automático'}</small>
        <select class="kb-sel" data-mv="${esc(c.id)}" aria-label="Mover para">${WA_KB.map(([v,t])=>`<option value="${v}"${v===k?' selected':''}>${v===k?'Mover…':t}</option>`).join('')}</select></div></article>`}).join('')||'<div class="kb-vazio">Nada aqui</div>'}
      ${velhos?`<div class="kb-vazio">+ ${velhos} mais antigas (veja em Conversas › Concluídos)</div>`:''}</div></section>`}).join('');
  box.scrollLeft=rol;box.querySelectorAll('.kb-card').forEach(a=>{const abre=ev=>{if(ev.target.closest('select'))return;WA.modo='lista';try{localStorage.setItem('aguiar-wamodo','lista')}catch(e){}waRender();waAbrir(a.dataset.c)};
    a.onclick=abre;a.onkeydown=ev=>{if(ev.key==='Enter')abre(ev)};
    a.ondragstart=ev=>{ev.dataTransfer.setData('text/plain',a.dataset.c);a.classList.add('arr')};a.ondragend=()=>a.classList.remove('arr')});
  box.querySelectorAll('[data-mv]').forEach(sel=>sel.onchange=()=>{const c=WA.conv.find(x=>x.id===sel.dataset.mv);if(c&&sel.value!==waEtapa(c).e)waMover(c,sel.value)});
  box.querySelectorAll('.kb-col').forEach(col=>{col.ondragover=ev=>{ev.preventDefault();col.classList.add('sobre')};col.ondragleave=()=>col.classList.remove('sobre');
    col.ondrop=ev=>{ev.preventDefault();col.classList.remove('sobre');const c=WA.conv.find(x=>x.id===ev.dataTransfer.getData('text/plain'));if(c&&waEtapa(c).e!==col.dataset.k)waMover(c,col.dataset.k)}});
}
function waRender(){waNav();const w=$('v-atend')&&$('v-atend').querySelector('.wa'),qd=$('waQd');if(w)w.hidden=WA.modo!=='lista';if(qd)qd.hidden=WA.modo!=='quadro';
  if(WA.modo==='quadro')waQuadro();else{waFilChips();waLista()}}
function waModo(m){WA.modo=m;try{localStorage.setItem('aguiar-wamodo',m)}catch(e){}waRender()}
// "Tudo" como no WhatsApp, e três listas sem repetir: Pendentes (cliente esperando ou não lida), Em atendimento (já respondemos), Concluídos.
const WA_FIL=[['tudo','Tudo'],['pend','Pendentes'],['atend','Em atendimento'],['conc','Concluídos']];
const waLemb=c=>!!c.lembrar_em&&Date.parse(c.lembrar_em)<=Date.now();
const waPend=c=>waLemb(c)||(c.status!=='resolvida'&&(waEspera(c)||c.nao_lidas>0));
function waFilOk(c,f){return f==='tudo'?true:f==='conc'?c.status==='resolvida'&&!waPend(c):f==='pend'?waPend(c):c.status!=='resolvida'&&!waPend(c)}
function waFilChips(){const el=$('waFil');if(!el)return;const rol=el.scrollLeft;el.outerHTML=`<div class="chips" id="waFil">${WA_FIL.map(([v,l])=>{const n=WA.conv.filter(c=>waFilOk(c,v)).length;return`<button class="chip" data-v="${v}" aria-pressed="${v===WA.filtro}">${l}${n&&v!=='tudo'?` <b class="cn${v==='pend'?' hot':''}">${n}</b>`:''}</button>`}).join('')}</div>`;
  $('waFil').scrollLeft=rol;onChips('waFil',v=>{WA.filtro=v;waFilChips();waLista()})}
// Configurações em tela própria (26/12, pedido do Denison): embaixo das conversas atrapalhava. Cada assunto em uma aba.
const WA_CFA=[['avisos','Avisos no celular','ti-bell'],['robo','Robô','ti-robot'],['prontas','Mensagens prontas','ti-message-2'],['corretor','Corretor','ti-text-spellcheck'],['custo','Custo','ti-coin'],['catalogo','Catálogo','ti-building-store'],['conexao','Conexão','ti-plug-connected']];
function waCfgTela(on,aba){WA.cfgOn=on;if(aba)WA.cfgAba=aba;if(!$('waPag2'))return;$('waPag1').hidden=on;$('waPag2').hidden=!on;waCfgMostra();if(!on)waRender();else waNav()}
function waCfgMostra(){const t=$('waPag2');if(!t)return;if(!WA.cfgAba||!t.querySelector(`#waCfgAbas [data-v="${WA.cfgAba}"]`))WA.cfgAba=APP||DEMO?'avisos':'robo';
  t.querySelectorAll('[data-cs]').forEach(d=>d.hidden=d.dataset.cs!==WA.cfgAba);$('waCfgBox').hidden=['avisos','prontas','corretor'].includes(WA.cfgAba);
  t.querySelectorAll('#waCfgAbas .chip').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===WA.cfgAba)))}
async function vAtend(){
  const el=$('v-atend');
  if(WA.ok===null){el.innerHTML='<p class="sub">Carregando conversas…</p>';try{await waCarregar()}catch(e){el.innerHTML=`<div class="warn">${esc(errMsg(e))}</div>`;return}if(view!=='atend')return}
  const ligado=WA.st&&WA.st.token&&WA.st.phone_id;
  el.innerHTML=`${WA.ok===false?`<div class="warn"><b>Falta ativar no banco.</b> A estrutura do atendimento (conversas e mensagens) ainda não foi criada no Supabase. Peça ao Claude para aplicar o arquivo <code>supabase/migrations/20261219_whatsapp.sql</code>. Para ver como fica, use "Ver com dados de exemplo" na tela de entrada.</div>`:''}
  ${WA.ok&&!ligado&&!DEMO?`<div class="warn"><b>WhatsApp ainda não ligado.</b> As conversas aparecem aqui assim que a conta da Meta for conectada. Toque em Configurações e depois em "Conexão".</div>`:''}
  <div class="wz"><nav class="wz-nav" id="waNav" aria-label="Ferramentas do atendimento"></nav><div class="wz-corpo">
  <div id="waPag1"${WA.cfgOn?' hidden':''}>
  <div class="wa ${WA.mob==='chat'&&WA.sel?'chat':''}">
    <div class="wa-l">
      <header class="wz-h"><button class="wz-ib wz-crm" type="button" aria-label="Outras partes do CRM" title="Outras partes do CRM"><i class="ti ti-menu-2" aria-hidden="true"></i></button><h2>Atendimento</h2><button class="wz-ib" id="waNova" type="button" aria-label="Nova conversa" title="Nova conversa"><i class="ti ti-message-plus" aria-hidden="true"></i></button><button class="wz-ib" id="waLMais" type="button" aria-label="Mais opções" title="Mais opções"><i class="ti ti-dots-vertical" aria-hidden="true"></i></button></header>
      <div class="wz-bus"><i class="ti ti-search" aria-hidden="true"></i><input id="waBusca" type="search" placeholder="Pesquisar nome ou número" aria-label="Pesquisar nome ou número" value="${esc(WA.busca)}" autocomplete="off"></div>
      <div class="chips" id="waFil"></div>
      <div id="waLista" class="wa-lista"></div>
      <button class="wz-fab" type="button" id="waFab" aria-label="Nova conversa"><i class="ti ti-message-plus" aria-hidden="true"></i></button>
    </div>
    <div class="wa-c" id="waChat"></div>
  </div>
  <div id="waQd" class="wz-pg" hidden><header class="wz-h"><button class="wz-ib wz-crm" type="button" aria-label="Outras partes do CRM"><i class="ti ti-menu-2" aria-hidden="true"></i></button><h2>Funil</h2></header>
    <div class="wz-bus"><i class="ti ti-search" aria-hidden="true"></i><input id="waBuscaQ" type="search" placeholder="Pesquisar nome ou número" aria-label="Pesquisar no funil" autocomplete="off"></div>
    <div id="waQuadro" class="kb"></div>
    <details class="wz-exp"><summary>Como o funil funciona</summary><p class="note">O quadro anda sozinho: toda conversa em andamento fica em <b>Em atendimento</b> (as que esperam resposta com a etiqueta amarela <b>pendente</b>), e o pedido do cliente (site, Rota ou CRM) leva para <b>Fez o pedido</b>, <b>Pagou</b>, <b>Na rota</b> e <b>Concluídos</b>. Dá para arrastar (ou usar "Mover…") quando precisar ajustar à mão.</p></details></div></div>
  <div id="waPag2" class="wz-pg"${WA.cfgOn?'':' hidden'}><header class="wz-h"><button class="wz-ib" id="waCfgVolta" type="button" aria-label="Voltar às conversas"><i class="ti ti-arrow-left" aria-hidden="true"></i></button><h2>Ajustes</h2></header><div class="wz-rol">
    <div class="chips wa-cfa" id="waCfgAbas">${WA_CFA.filter(a=>a[0]!=='avisos'||APP||DEMO).map(([v,l,i])=>`<button class="chip" data-v="${v}" type="button"><i class="ti ${i}" aria-hidden="true"></i> ${l}</button>`).join('')}</div>
    ${APP||DEMO?'<div id="waPushBox" data-cs="avisos"></div>':''}<div class="box" id="waRespBox" data-cs="prontas"></div><div class="box" data-cs="corretor"><h3>Corretor de mensagens</h3><p class="note">Enquanto você digita, a frase corrigida aparece em cima da caixa. Só muda se você tocar em <b>Corrigir</b>. Funciona neste aparelho, de graça, e a conversa não sai daqui.</p><label class="wz-lg"><input type="checkbox" id="waCorL"> Mostrar as correções neste aparelho</label></div><div class="box" id="waCfgBox"></div></div></div>
  </div></div>`;
  $('waCorL').checked=waCorOn();$('waCorL').onchange=e=>{try{localStorage.setItem('aguiar-corretor',e.target.checked?'1':'0')}catch(x){}waSugere()};
  $('waCfgVolta').onclick=()=>waCfgTela(false);onChips('waCfgAbas',v=>{WA.cfgAba=v;waCfgMostra()});
  $('waBusca').oninput=e=>{WA.busca=e.target.value;$('waBuscaQ').value=WA.busca;waLista()};$('waBuscaQ').value=WA.busca;
  $('waBuscaQ').oninput=e=>{WA.busca=e.target.value;$('waBusca').value=WA.busca;waQuadro()};
  $('waNova').onclick=$('waFab').onclick=waNova;el.querySelectorAll('.wz-crm').forEach(b=>b.onclick=()=>waSecoesCrm(b));
  $('waLMais').onclick=()=>waMenu($('waLMais'),[['ti-message-plus','Nova conversa',waNova],...(WA.vend?[['ti-phone-outgoing','Para chamar',()=>waChamar()]]:[]),...(WA.mais?[['ti-calendar-clock','Mensagens agendadas',waAgLista]]:[]),['ti-layout-kanban','Funil',()=>waModo('quadro')],null,['ti-message-2','Mensagens prontas',()=>waCfgTela(true,'prontas')],['ti-settings','Ajustes',()=>waCfgTela(true)]]);
  waRender();waChat();waBoxCfg();waBoxResp();waBoxPush();pushBadge();
  clearInterval(waTimer);
  if(WA.ok&&!DEMO)waTimer=setInterval(async()=>{if(view!=='atend'||document.hidden){if(view!=='atend')clearInterval(waTimer);return}
    if(WA.carregando)return;WA.carregando=true;try{await waCarregar();waRender();pushBadge();if(!waChatAtual()&&waMsgSig()!==WA.msgSig)waMsgs()}catch(e){}WA.carregando=false},8000);
}
// Quem falou por último: "Você:" na frente quando a última foi nossa
const waUlt=c=>{const t=String(c.ultima_msg||'').replace(/\s+/g,' ');return!waEspera(c)&&!waRobo(c)&&!/^Robô/.test(t)&&c.ultima_em&&!(c.ultima_entrada_em&&Date.parse(c.ultima_entrada_em)>=Date.parse(c.ultima_em)-1000)?'Você: '+t:t};
const waHoraL=iso=>{if(!iso)return'';const d=new Date(iso),n=Math.round((new Date().setHours(0,0,0,0)-new Date(d).setHours(0,0,0,0))/864e5);return n===1?'ontem':n>1&&n<7?['domingo','segunda','terça','quarta','quinta','sexta','sábado'][d.getDay()]:waHora(iso)};
function waLista(){const box=$('waLista');if(!box)return;const q=waTira(WA.busca).trim();
  // a pesquisa procura em tudo, como no WhatsApp
  let l=q?WA.conv.filter(c=>waTira(waNome(c)+' '+(c.nome||'')+' '+c.telefone).includes(q)):WA.conv.filter(c=>waFilOk(c,WA.filtro));
  l=[...l].sort((a,b)=>waLemb(b)-waLemb(a)||String(b.ultima_em||'').localeCompare(String(a.ultima_em||''))); // lembrete vencido vai para o topo
  const et=(cor,i,t)=>`<span class="wa-et" style="--c:${cor}"><i class="ti ${i}" aria-hidden="true"></i>${t}</span>`,rol=box.scrollTop;
  box.innerHTML=l.length?l.map(c=>{const n=waNome(c),k=waKbC(c),pe=waPend(c);
    const ets=(waLemb(c)?et('#FF9F5A','ti-alarm','Lembrete'):c.lembrar_em?et('var(--mute)','ti-alarm',esc(waQuando(c.lembrar_em))):'')+(WA.ag.some(a=>a.conversa_id===c.id&&a.status==='falhou')?et('var(--bad)','ti-alert-triangle','Agendada não saiu'):'')+(waRobo(c)==='atendente'?et('#FF7A59','ti-hand-stop','Pediu atendente'):'')+(['atend','pend'].includes(k[0])?'':et(k[3],k[2],k[0]==='fim'?'Concluído':k[1]));
    return`<button type="button" class="wa-it${c.id===WA.sel?' sel':''}${c.nao_lidas>0?' nl':''}" data-c="${esc(c.id)}">${waAv(n)}<span class="wa-tx"><span class="wa-l1"><b>${esc(n)}</b><small>${waHoraL(c.ultima_em)}</small></span><span class="wa-l2"><span class="sub">${esc(waUlt(c))}</span>${c.nao_lidas>0?`<em aria-label="${c.nao_lidas} não lidas">${c.nao_lidas}</em>`:pe&&waEspera(c)?'<i class="ti ti-clock-exclamation" title="Cliente esperando resposta"></i>':''}</span>${ets?`<span class="wa-ets">${ets}</span>`:''}</span></button>`}).join(''):`<div class="empty">${WA.conv.length?(q?'Nada encontrado. Para falar com alguém que ainda não tem conversa, toque em "Nova conversa".':'Nenhuma conversa aqui.'):'Nenhuma conversa ainda. Quando um cliente mandar mensagem para o WhatsApp da Aguiar, ela aparece aqui.'}</div>`;
  box.scrollTop=rol;box.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>waAbrir(b.dataset.c));
}
// ===== Avisos no celular (Web Push) e número no ícone do app =====
const pushTem=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const pushIOS=()=>/iP(hone|ad|od)/.test(navigator.userAgent)&&!(matchMedia('(display-mode: standalone)').matches||navigator.standalone);
const pushU8=b=>{b=String(b).replace(/-/g,'+').replace(/_/g,'/');b+='='.repeat((4-b.length%4)%4);return Uint8Array.from(atob(b),c=>c.charCodeAt(0))};
async function pushInsc(){if(!APP||!pushTem())return null;try{const r=await navigator.serviceWorker.getRegistration();return r?await r.pushManager.getSubscription():null}catch(e){return null}}
function pushModo(){try{return localStorage.getItem('aguiar-push')||''}catch(e){return''}}
async function pushLigar(modo){
  if(DEMO){toast('Modo de exemplo: no app de verdade o celular pede permissão e passa a avisar.');return false}
  if(!APP||!sb){toast('Os avisos funcionam no app próprio do CRM (aguiardistribuicao.com.br/crm).',6000);return false}
  if(pushIOS()){toast('No iPhone: toque em Compartilhar › "Adicionar à Tela de Início", abra o CRM pelo ícone novo e ligue os avisos por lá.',9000);return false}
  if(!pushTem()){toast('Este navegador não recebe avisos. No Android use o Chrome; no iPhone, o CRM instalado na tela de início.',8000);return false}
  const p=await Notification.requestPermission();
  if(p!=='granted'){toast('O celular não deixou mostrar avisos. Libere em Configurações › Apps › Chrome › Notificações (ou no cadeado do site) e tente de novo.',9000);return false}
  const reg=await navigator.serviceWorker.ready;
  let pub=waCfg().vapid_pub;if(!pub){const r=await waFn({acao:'push_chave'});pub=r.pub;WA.cfg={...WA.cfg,vapid_pub:pub}}
  let s=await reg.pushManager.getSubscription();
  if(s&&s.options&&s.options.applicationServerKey){const k=new Uint8Array(s.options.applicationServerKey),q=pushU8(pub);if(k.length!==q.length||k.some((v,i)=>v!==q[i])){await s.unsubscribe();s=null}}
  if(!s)s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushU8(pub)});
  const j=s.toJSON(),{data:ss}=await sb.auth.getSession(),em=ss&&ss.session&&ss.session.user.email;
  const ap=(/Android/.test(navigator.userAgent)?'Android':/iP(hone|ad)/.test(navigator.userAgent)?'iPhone':'Computador')+' · '+new Date().toLocaleDateString('pt-BR');
  await sql(`insert into wa_push(email,endpoint,p256dh,auth,modo,aparelho) values (${L(em)},${L(j.endpoint)},${L(j.keys.p256dh)},${L(j.keys.auth)},${L(modo)},${L(ap)}) on conflict (endpoint) do update set email=excluded.email,p256dh=excluded.p256dh,auth=excluded.auth,modo=excluded.modo,aparelho=excluded.aparelho`);
  try{localStorage.setItem('aguiar-push',modo)}catch(e){}
  return true}
async function pushDesligar(){const s=await pushInsc();if(s){try{await sql(`delete from wa_push where endpoint=${L(s.endpoint)}`)}catch(e){}try{await s.unsubscribe()}catch(e){}}
  try{localStorage.removeItem('aguiar-push')}catch(e){}if(navigator.clearAppBadge)navigator.clearAppBadge().catch(()=>{})}
function pushBadge(){if(!APP||!navigator.setAppBadge||!WA.ok)return;const n=WA.conv.filter(waPend).length;(n?navigator.setAppBadge(n):navigator.clearAppBadge()).catch(()=>{})}
async function waBoxPush(){const b=$('waPushBox');if(!b)return;
  const s=DEMO?null:await pushInsc(),on=!!s,m=pushModo()||'todas',neg=pushTem()&&Notification.permission==='denied';
  b.innerHTML=`<div class="wa-push${on?' on':''}"><i class="ti ${on?'ti-bell-check':'ti-bell-ringing'}" aria-hidden="true"></i><div class="wa-push-t">
    <b>${on?'Avisos ligados neste celular':'Receber aviso de mensagem neste celular'}</b>
    <span>${on?(m==='todas'?'Avisa toda mensagem nova de cliente':'Avisa só quando o cliente pede atendente')+'. O número de pendentes aparece no ícone do app.':neg?'Os avisos estão bloqueados neste aparelho: libere as notificações do site nas configurações do celular.':pushIOS()?'No iPhone, primeiro instale o CRM na tela de início (Compartilhar › Adicionar à Tela de Início).':'Como no WhatsApp: chega o aviso e o ícone do CRM mostra quantos clientes esperam resposta.'}</span>
    <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">
      <select id="waPushM" style="width:auto;min-height:34px"><option value="todas"${m==='todas'?' selected':''}>Toda mensagem nova</option><option value="atendente"${m==='atendente'?' selected':''}>Só quando pedir atendente</option></select>
      ${on?`<button class="btn sm" id="waPushT" type="button">Mandar aviso de teste</button><button class="btn sm" id="waPushX" type="button">Desligar</button>`:`<button class="btn sm pri" id="waPushOn" type="button"><i class="ti ti-bell" aria-hidden="true"></i>Ligar avisos</button>`}
    </div></div></div>`;
  const ligar=async()=>{const bt=$('waPushOn');if(bt)bt.disabled=true;try{if(await pushLigar($('waPushM').value)){toast('Pronto! Este celular vai avisar quando chegar mensagem.');await waBoxPush()}}catch(e){toast(errMsg(e),8000)}if(bt)bt.disabled=false};
  if($('waPushOn'))$('waPushOn').onclick=ligar;
  $('waPushM').onchange=()=>{if(on)ligar()};
  if($('waPushX'))$('waPushX').onclick=async()=>{await pushDesligar();toast('Avisos desligados neste celular.');waBoxPush()};
  if($('waPushT'))$('waPushT').onclick=async()=>{const bt=$('waPushT');bt.disabled=true;try{const r=await waFn({acao:'push_teste',endpoint:s.endpoint});toast(r.entregues?'Aviso enviado: deve aparecer em alguns segundos.':'Não chegou ao celular. Toque em Desligar e ligue de novo.',7000)}catch(e){toast(errMsg(e),8000)}bt.disabled=false}}
// Tocar no aviso abre a conversa
function pushAbre(id){if(!id)return;irPara('atend');const t=setInterval(()=>{if(WA.ok!==null&&$('waLista')){clearInterval(t);if(WA.conv.some(c=>c.id===id))waAbrir(id)}},300);setTimeout(()=>clearInterval(t),15000)}
if(APP&&'serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.conv!==undefined)pushAbre(e.data.conv)});
// No celular a conversa ocupa a tela toda, e o botão voltar do aparelho volta para a lista
function waFecha(){WA.mob='lista';const w=$('v-atend').querySelector('.wa');if(w)w.classList.remove('chat')}
addEventListener('popstate',()=>{if(WA.mob==='chat'&&view==='atend'&&waCelu())waFecha()});
async function waAbrir(id){if(WA.cfgOn)waCfgTela(false);if(WA.modo!=='lista')waModo('lista');const w=$('v-atend').querySelector('.wa');if(waCelu()&&!w.classList.contains('chat')&&!(history.state||{}).waChat)try{history.pushState({waChat:1},'',location.href)}catch(e){}
  WA.sel=id;WA.mob='chat';WA.msgs=[];w.classList.add('chat');waLista();waChat();
  try{await waCarregar();waRender();waChatAtual();waMsgs()}catch(e){toast(errMsg(e))}
  const c=WA.conv.find(x=>x.id===id);
  if(c&&c.nao_lidas>0){c.nao_lidas=0;waRender();if(DEMO)return;
    if(sb)waFn({acao:'lida',conversa_id:id}).catch(()=>{});else sql(`update wa_conversas set nao_lidas=0 where id=${L(id)}`).catch(()=>{})}
}
// O chat aberto acompanha o banco: se o cliente escreve e a janela de 24 h abre (ou fecha), ou muda a situação ou o vínculo,
// a caixa de resposta é redesenhada na hora, sem perder o que já estava digitado. Devolve true quando redesenhou.
const waPouco=c=>waJanela(c)&&864e5-(Date.now()-Date.parse(c.ultima_entrada_em))<4*36e5; // faltam menos de 4 h para fechar as 24 h
const waChatSig=c=>c?[c.id,waJanela(c),c.status,c.cliente_id,c.prospect_id,waKbC(c)[0],!!waCfg().pagos.ligado,c.lembrar_em,c.lembrar_nota,waLemb(c),WA.mais,!!c.sem_promo_em,(waParado(c)||{}).id,waPouco(c)].join('|'):'';
function waChatAtual(){const c=WA.conv.find(x=>x.id===WA.sel);if(!c||WA.enviando||!$('waChat'))return false;
  if(waChatSig(c)===WA.chatSig){const r=$('waRest');if(r)r.textContent=waResta(c);return false}
  const t=$('waTxt'),v=t?t.value:'',foco=t&&document.activeElement===t,a=t?t.selectionStart:0,b=t?t.selectionEnd:0;
  waChat();const n=$('waTxt');if(n&&v){n.value=v;n.cresce();if(foco&&!n.disabled){n.focus();n.setSelectionRange(a,b)}}else if(n&&foco&&!n.disabled)n.focus();
  return true}
// Clipe: tudo o que dá para mandar ou anotar nesta conversa. O 4º campo diz se só funciona dentro das 24 h.
const waClipe=(c,jan)=>[['foto','ti-photo','Foto','#7F66FF',1],['camera','ti-camera','Câmera','#FF2E74',1],['doc','ti-file-text','Documento','#5F66CD',1],['cat','ti-building-store','Catálogo','#02A698',0],['prontas','ti-bolt','Mensagens prontas','#FFBC38',1],...(waCfg().pagos.ligado?[['modelo','ti-speakerphone','Aviso ou promoção','#0795DC',0]]:[]),
  ...(WA.mais?[['agendar','ti-calendar-clock','Agendar','#1FA855',0],['lembrar','ti-alarm','Lembrete','#FF8A3D',0],['nota','ti-note','Anotação','#C9A227',0]]:[]),...(jan&&waParado(c)?[['pagar','ti-link','Link de pagar','#009DE2',0]]:[])].filter(x=>(WA.mais||!['foto','camera','doc'].includes(x[0]))&&(x[0]!=='camera'||matchMedia('(pointer:coarse)').matches));
const WA_EMO='😀 😁 😂 😊 😉 😍 🥰 😘 😎 🤔 😅 😢 😱 🙄 😴 🤝 👍 👎 👏 🙏 💪 👋 👌 ✌️ 🤞 ☝️ 👇 👉 ❤️ 💛 💚 💙 🔥 ⭐ ✨ 🎉 🎁 ✅ ❌ ⚠️ ❓ ❗ 📦 🚚 🛒 🏪 💰 💳 🧾 📅 ⏰ 📍 📞 📷 🍪 🍬 🍫 🥜 🍯 🦅'.split(' ');
// O que se sabe do cliente desta conversa (cabeçalho e "Dados do contato")
function waQuem(c){const cli=c.cliente_id&&cliPor(c.cliente_id),pro=c.prospect_id&&S.pro.find(p=>p.id===c.prospect_id);
  return{cli,pro,deve:cli?S.fin.filter(f=>f.tipo==='receber'&&f.cliente_id===cli.id&&aberto(f)).reduce((s,f)=>s+(+f.valor||0),0):0}}
const waAbreFicha=c=>{const{cli,pro}=waQuem(c);if(cli)fichaCliente(cli.id);else if(pro)dlgProspect(pro);else waVincular(c)};
// Tocar no nome abre os dados do contato, como no WhatsApp
function waDados(c){const{cli,pro,deve}=waQuem(c),p=waPedido(c),k=waKbC(c),n=waNome(c),fim=c.status==='resolvida';
  const ac=(id,i,t)=>`<button type="button" data-dc="${id}"><i class="ti ${i}" aria-hidden="true"></i>${t}</button>`,li=(i,t,v)=>`<li><i class="ti ${i}" aria-hidden="true"></i><span>${t}</span><b>${v}</b></li>`;
  abrirDlg(`${cab('Dados do contato')}<div class="in wz-dc"><div class="wz-dt">${waAv(n,'xl')}<h3>${esc(n)}</h3><div class="sub">${esc(waTel(c.telefone))}${c.nome&&c.nome!==n?' · no WhatsApp: '+esc(c.nome):''}</div></div>
    <div class="wz-da">${cli||pro?ac('ficha','ti-id',cli?'Ficha':'Cadastro'):''}${ac('vinc','ti-link',cli||pro?'Trocar vínculo':'Vincular cliente')}${WA.mais?ac('agendar','ti-calendar-clock','Agendar')+ac('lembrar','ti-alarm','Lembrete')+ac('nota','ti-note','Anotação'):''}</div>
    <ul class="wz-dl">${li('ti-progress','Situação',k[1])}${li('ti-user','Cadastro',cli?'Cliente'+(cli.bairro?' · '+esc(cli.bairro):''):pro?'Novo cadastro':'Não vinculado')}${p?li('ti-receipt','Pedido','#'+esc(p.numero)+' · '+brl(p.total)):''}${cli&&cli.ultVenda?li('ti-shopping-bag','Última compra',fd(cli.ultVenda)):''}${cli?li('ti-wallet','Em aberto',deve>0?`<span style="color:var(--bad)">${brl(deve)}</span>`:'nada'):''}${li('ti-clock','Resposta grátis',waJanela(c)?'por mais '+waResta(c):'fechada: passou de 24 h')}</ul>
    <div class="wz-df">${WA.vend?ac('promo',c.sem_promo_em?'ti-speakerphone':'ti-ban',c.sem_promo_em?'Voltar a mandar promoções':'Parar de mandar promoções'):''}${ac('res',fim?'ti-arrow-back-up':'ti-circle-check',fim?'Reabrir atendimento':'Concluir atendimento')}</div></div>`);
  $('dlg').querySelectorAll('[data-dc]').forEach(b=>b.onclick=()=>({ficha:()=>waAbreFicha(c),vinc:()=>waVincular(c),agendar:()=>waAgendar(c),lembrar:()=>waLembrar(c),nota:()=>waNotar(c),promo:()=>{fechar();waPromo(c)},res:()=>{fechar();waResolver(c)}})[b.dataset.dc]())}
// Corretor: enquanto a pessoa digita, aparece em cima da caixa a frase corrigida. Só troca se ela tocar em "Corrigir";
// o X guarda as palavras como certas até fechar o CRM. Liga e desliga em Ajustes › Corretor (vale para este aparelho).
const waCorOn=()=>{try{return localStorage.getItem('aguiar-corretor')!=='0'}catch(e){return true}},waCerto=new Set();
let waSgT=0,waSgN=null,waSabe=null;
function waCorNomes(){if(!waSabe||waSabe.n!==S.cli.length+S.prod.length){waSabe=new Set();waSabe.n=S.cli.length+S.prod.length;
  for(const t of [...S.cli.flatMap(c=>[c.nome,c.bairro]),...S.pro.map(p=>p.nome),...S.prod.map(p=>p.nome),...WA.conv.map(c=>c.nome)])for(const w of String(t||'').toLowerCase().match(/\p{L}{3,}/gu)||[])waSabe.add(w)}return waSabe}
const waCorrige=(t,dig)=>{const n=waCorNomes();return window.AguiarCorretor.corrige(t,{digitando:dig,sabe:w=>waCerto.has(w),nomes:w=>n.has(w)})};
function waSugere(){clearTimeout(waSgT);const T=$('waTxt'),b=$('waSg'),K=window.AguiarCorretor;if(!T||!b||!K)return;if(!T.value.trim()||T.value[0]==='/'||!waCorOn()){b.hidden=true;return}
  if(!K.pronto()){waSgN=waSgN||fetch('corretor.txt').then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{K.carrega(t);waSugere()}).catch(()=>{waSgN=null});return}
  const ve=dig=>{if($('waTxt')!==T)return;const m=$('waMsgs'),fim=m.scrollHeight-m.scrollTop-m.clientHeight<120,r=waCorrige(T.value,dig);b.hidden=!r.trocas.length;if(!r.trocas.length)return;
    b.innerHTML=`<button type="button" class="wz-sgb"><i class="ti ti-text-spellcheck" aria-hidden="true"></i><span>${r.partes.map(([t,x])=>x?`<b>${esc(t)}</b>`:esc(t)).join('')}</span><em>Corrigir</em></button><button type="button" class="wz-ib" aria-label="Está certo assim" title="Está certo assim"><i class="ti ti-x" aria-hidden="true"></i></button>`;
    const[ok,nao]=b.querySelectorAll('button');b.onpointerdown=e=>e.preventDefault(); // o teclado do celular continua aberto
    ok.onclick=()=>{const x=waCorrige(T.value).texto;T.focus();T.select();if(!document.execCommand||!document.execCommand('insertText',false,x))T.value=x;T.setSelectionRange(T.value.length,T.value.length);T.cresce();b.hidden=true};
    nao.onclick=()=>{waCorrige(T.value).trocas.forEach(w=>waCerto.add(w.toLowerCase()));b.hidden=true;T.focus()};if(fim)m.scrollTop=m.scrollHeight};
  // a palavra que ainda está sendo digitada só entra depois de uma pausa
  waSgT=setTimeout(()=>{ve(/[\p{L}]$/u.test(T.value));waSgT=setTimeout(()=>ve(false),1100)},350)}
function waChat(){const box=$('waChat');if(!box)return;const c=WA.conv.find(x=>x.id===WA.sel);WA.chatSig=waChatSig(c);
  if(!c){box.innerHTML=`<div class="wa-vazio"><img src="aguia.png" alt="" onerror="this.remove()"><h3>Atendimento Aguiar</h3><p>Escolha uma conversa ao lado para responder. O reloginho amarelo mostra quem está esperando resposta.</p></div>`;return}
  const{cli,pro,deve}=waQuem(c),jan=waJanela(c),R=waCfg(),fim=c.status==='resolvida',pago=R.pagos.ligado;
  const sub=[cli?'Cliente'+(cli.bairro?' · '+esc(cli.bairro):''):pro?'Novo cadastro':esc(waTel(c.telefone))+' · sem vínculo',deve>0?`<span class="wz-dev">em aberto ${brl(deve)}</span>`:'',c.sem_promo_em?'não quer promoção':''].filter(Boolean).join(' · ');
  box.innerHTML=`<div class="wa-h"><button class="wz-ib wa-volta" id="waVolta" type="button" aria-label="Voltar para a lista"><i class="ti ti-arrow-left" aria-hidden="true"></i></button>
    <button class="wa-hi" id="waHi" type="button" title="Dados do contato">${waAv(waNome(c))}<span><b class="wa-hn">${esc(waNome(c))}</b><span class="wa-ht">${sub}</span></span></button>
    <button class="wz-res" id="waRes" type="button" title="${fim?'Volta para Em atendimento':'Terminou de atender: vai para Concluídos e fica anotado no histórico do cliente'}"><i class="ti ${fim?'ti-arrow-back-up':'ti-check'}" aria-hidden="true"></i>${fim?'Reabrir':'Concluir'}</button>
    <button class="wz-ib" id="waCMais" type="button" aria-label="Mais opções da conversa" title="Mais opções"><i class="ti ti-dots-vertical" aria-hidden="true"></i></button></div>
  ${c.lembrar_em?`<div class="wa-lb${waLemb(c)?' on':''}"><i class="ti ti-alarm" aria-hidden="true"></i><span><b>${waLemb(c)?'Lembrete':'Lembrar '+esc(waQuando(c.lembrar_em))}</b>${c.lembrar_nota?' · '+esc(c.lembrar_nota):''}</span><button class="btn sm" id="waLbOk" type="button">${waLemb(c)?'Feito':'Tirar'}</button><button class="btn sm" id="waLbMd" type="button">Mudar</button></div>`:''}
  <div class="wz-mm"><div class="wa-m" id="waMsgs"></div><button class="wz-fimb" id="waDesce" type="button" aria-label="Ir para a última mensagem" hidden><i class="ti ti-chevron-down" aria-hidden="true"></i></button></div>
  <div class="wa-f">
    ${jan?(waPouco(c)?`<div class="wz-av"><i class="ti ti-clock" aria-hidden="true"></i> Resposta grátis por mais <span id="waRest">${waResta(c)}</span></div>`:''):`<div class="wz-24"><p><b>Passou de 24 h sem o cliente escrever.</b> ${pago?'Mande um aviso ou promoção. Quando ele responder, você volta a escrever de graça.':'As mensagens pagas estão desligadas (Ajustes, Custo). Quando ele escrever, você volta a responder de graça.'}</p></div>`}
    <div class="wz-sg" id="waSg" role="status" hidden></div><div class="wz-pn" id="waPn" hidden></div><input type="file" id="waArq" hidden>
    <div class="wa-lin"><button class="wz-ib" id="waMais" type="button" aria-expanded="false" aria-controls="waPn" aria-label="Anexar e ferramentas" title="Foto, documento, catálogo, agendar, lembrete…"><i class="ti ti-plus" aria-hidden="true"></i></button>
    ${jan?`<div class="wz-cx"><button class="wz-ib wz-emo" id="waEmo" type="button" aria-label="Emojis" title="Emojis"><i class="ti ti-mood-smile" aria-hidden="true"></i></button><textarea id="waTxt" rows="1" placeholder="Mensagem" aria-label="Mensagem" lang="pt-BR" spellcheck="true" autocapitalize="sentences" autocorrect="on"></textarea><button class="wz-ib" id="waRap" type="button" aria-label="Mensagens prontas" title="Mensagens prontas (ou digite /)"><i class="ti ti-bolt" aria-hidden="true"></i></button></div>
    <button class="wz-go" id="waEnv" type="button" aria-label="Enviar"><i class="ti ti-send-2" aria-hidden="true"></i></button>${WA.mais?'<button class="wz-go" id="waMic" type="button" aria-label="Gravar áudio" title="Gravar áudio"><i class="ti ti-microphone" aria-hidden="true"></i></button>':''}`
    :`<div class="wz-fe">${pago?'<button class="btn pri" id="waMod" type="button"><i class="ti ti-speakerphone" aria-hidden="true"></i>Aviso ou promoção</button>':''}</div>`}</div></div>`;
  waMsgs();
  const T=$('waTxt'),pn=$('waPn');
  const cresce=()=>{if(!T)return;T.style.height='auto';T.style.height=Math.min(T.scrollHeight,132)+'px';const tem=!!T.value.trim();if($('waMic')){$('waMic').hidden=tem;$('waEnv').hidden=!tem}waSugere()};
  const poe=(t,junto)=>{if(!T)return;const a=T.selectionStart,b=T.selectionEnd,v=T.value;if(junto){T.value=v.slice(0,a)+t+v.slice(b);T.focus();T.setSelectionRange(a+t.length,a+t.length)}else{T.value=(v.trim()?v.trimEnd()+(t.includes('?pagar=')?'\n':' '):'')+t;T.focus()}cresce()};
  const painel=q=>{const ab=!pn.hidden&&pn.dataset.q===q?'':q||'';pn.hidden=!ab;pn.dataset.q=ab;$('waMais').setAttribute('aria-expanded',String(ab==='clipe'));$('waMais').classList.toggle('on',ab==='clipe');if(!ab)return;const Mm=$('waMsgs'),noFim=Mm.scrollHeight-Mm.scrollTop-Mm.clientHeight<120;if(noFim)requestAnimationFrame(()=>{Mm.scrollTop=Mm.scrollHeight});
    if(ab==='clipe'){pn.innerHTML=`<div class="wz-cl">${waClipe(c,jan).map(([k,i,t,cor,j])=>`<button type="button" data-mn="${k}"${j&&!jan?' data-off':''}><span style="--c:${cor}"><i class="ti ${i}" aria-hidden="true"></i></span>${t}</button>`).join('')}</div>`;
      pn.querySelectorAll('[data-mn]').forEach(b=>b.onclick=()=>{if('off' in b.dataset){toast('Passou de 24 h: isto só sai depois que o cliente escrever de novo. Dá para agendar ou mandar um aviso.',6000);return}
        const k=b.dataset.mn;if(k==='prontas'){painel('prontas');return}painel('');const arq=(ac,cam)=>{const a=$('waArq');a.accept=ac;if(cam)a.setAttribute('capture','environment');else a.removeAttribute('capture');a.click()};
        ({foto:()=>arq('image/*'),camera:()=>arq('image/*',1),doc:()=>arq('application/pdf'),cat:()=>waCatalogo(c,jan),modelo:()=>waModelo(c),agendar:()=>waAgendar(c),lembrar:()=>waLembrar(c),nota:()=>waNotar(c),pagar:()=>poe(waTxPagar(waParado(c)))})[k]()})}
    else if(ab==='emoji'){pn.innerHTML=`<div class="wz-em">${WA_EMO.map(e=>`<button type="button">${e}</button>`).join('')}</div>`;pn.querySelectorAll('button').forEach(b=>b.onclick=()=>poe(b.textContent,1))}
    else prontas()};
  // ⚡ mensagens prontas: texto vai para a caixa; PDF, áudio e foto abrem para conferir antes de mandar. Digitar "/bol" filtra.
  const prontas=()=>{const q=T&&T.value[0]==='/'?waSemAc(T.value.slice(1).trim()):'',l=waProntas().filter(p=>!q||waSemAc([p.t,p.x,p.nome].join(' ')).includes(q));
    pn.innerHTML=`<div class="wz-rp"><div class="wz-rh"><b>Mensagens prontas</b><span><button type="button" class="lnk" id="waRpN"><i class="ti ti-plus" aria-hidden="true"></i> Nova</button><button type="button" class="lnk" id="waRpE">Organizar</button></span></div>${l.map(p=>`<button type="button" data-r="${esc(p.id)}">${waProLin(p)}</button>`).join('')||`<p class="wz-rn">${q?'Nenhuma com "'+esc(q)+'".':'Nenhuma ainda. Toque em Nova para criar a primeira.'}</p>`}</div>`;
    $('waRpE').onclick=()=>waCfgTela(true,'prontas');$('waRpN').onclick=()=>waProEd();
    pn.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const p=waProntas().find(x=>x.id===b.dataset.r);if(!p)return;if(T.value[0]==='/'){T.value='';cresce()}painel('');if(p.tipo)waProManda(c,p);else poe(p.x)})};
  pn.refaz=()=>{if(!pn.hidden&&pn.dataset.q==='prontas')prontas()};
  $('waVolta').onclick=()=>{if((history.state||{}).waChat)history.back();else waFecha()};
  $('waHi').onclick=()=>waDados(c);$('waRes').onclick=()=>waResolver(c);
  $('waCMais').onclick=()=>waMenu($('waCMais'),[['ti-user-circle','Dados do contato',()=>waDados(c)],cli||pro?['ti-id',cli?'Ficha do cliente':'Cadastro',()=>waAbreFicha(c)]:['ti-link','Vincular a um cliente',()=>waVincular(c)],null,...(WA.mais?[['ti-calendar-clock','Agendar mensagem',()=>waAgendar(c)],['ti-alarm','Me lembrar deste cliente',()=>waLembrar(c)],['ti-note','Anotação interna',()=>waNotar(c)],null]:[]),...(WA.vend?[[c.sem_promo_em?'ti-speakerphone':'ti-ban',c.sem_promo_em?'Voltar a mandar promoções':'Parar de mandar promoções',()=>waPromo(c)]]:[]),[fim?'ti-arrow-back-up':'ti-check',fim?'Reabrir atendimento':'Concluir atendimento',()=>waResolver(c)]]);
  if($('waMod'))$('waMod').onclick=()=>waModelo(c);
  if($('waLbOk')){$('waLbOk').onclick=()=>waLembGrava(c,{lembrar_em:null,lembrar_nota:null},'Lembrete tirado.');$('waLbMd').onclick=()=>waLembrar(c)}
  $('waMais').onclick=()=>painel('clipe');$('waArq').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)waFoto(c,f)};
  const M=$('waMsgs');M.onscroll=()=>{$('waDesce').hidden=M.scrollHeight-M.scrollTop-M.clientHeight<200};$('waDesce').onclick=()=>M.scrollTo({top:M.scrollHeight,behavior:'smooth'});M.onclick=()=>{if(!pn.hidden)painel('')};
  if(!T)return;
  $('waRap').onclick=()=>painel('prontas');$('waEmo').onclick=()=>painel('emoji');if($('waMic'))$('waMic').onclick=()=>waAudio(c);
  T.oninput=()=>{cresce();const ab=!pn.hidden&&pn.dataset.q==='prontas';if(T.value[0]==='/'){if(ab)prontas();else painel('prontas')}else if(ab)painel('')};T.cresce=cresce;cresce();
  const env=async()=>{const r1=T.value[0]==='/'&&!pn.hidden&&pn.querySelector('[data-r]');if(r1){r1.click();return}painel('');const t=$('waTxt'),txt=t.value.trim();if(!txt||WA.enviando)return;WA.enviando=true;$('waEnv').disabled=true;
    try{if(DEMO){WA.msgs.push({id:'d'+Date.now(),direcao:'out',texto:txt,em:new Date().toISOString(),status:'enviada'});t.value='';cresce();waMsgs();toast('Modo de exemplo: nada foi enviado de verdade.');return}
      await waFn({acao:'enviar',conversa_id:c.id,texto:txt});t.value='';if(WA.falOk&&WA.falOk.id===c.id){const k=WA.falOk;WA.falOk=null;if(Date.now()-k.em<9e5)try{await k.f()}catch(e){}}if(WA.chEnv&&WA.chEnv.id===c.id){const x=WA.chEnv.x;WA.chEnv=null;try{await waChAnota(x,'gratis')}catch(e){}}await waCarregar();waRender();waChat()}
    catch(e){toast(e.message||String(e),6000)}finally{WA.enviando=false;const b=$('waEnv');if(b)b.disabled=!waJanela(WA.conv.find(x=>x.id===WA.sel)||c)}};
  $('waEnv').onclick=env;
  $('waTxt').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!/Android|iPhone/i.test(navigator.userAgent)){e.preventDefault();env()}});
}
// Catálogo para o WhatsApp: lista de texto montada dos produtos ativos (mesmo banco do site), por categoria,
// com preço e o link do site. Não é pedido: a compra continua no site.
const WA_CATS=['Biscoitos de goma','Paçocas','Pé de moleque e crocantes','Doces de leite e chocolate','Doces de fruta','Temperos'];
function waCatTexto(o){const r=brl;
  const ps=S.prod.filter(p=>p.ativo&&(!o.site||p.no_site)&&(!o.estoque||p.estoque==null||+p.estoque>0));
  const cs=[...new Set(ps.map(p=>p.categoria||'Outros'))].sort((a,b)=>((WA_CATS.indexOf(a)+1)||99)-((WA_CATS.indexOf(b)+1)||99)||a.localeCompare(b));
  const d=new Date();let t=`*Catálogo da Aguiar Representações* 🦅\n_Atualizado em ${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()}_\n`;
  cs.forEach(c=>{t+=`\n*${c}*\n`;ps.filter(p=>(p.categoria||'Outros')===c).sort((a,b)=>a.nome.localeCompare(b.nome)).forEach(p=>{
    const un=p.unidade?' por '+p.unidade:'';const falta=p.estoque!=null&&+p.estoque<=0;
    let l='• '+p.nome;if(o.precos&&+p.preco>0){l+=': '+r(p.preco)+un}
    if(falta)l+=' _(em falta)_';t+=l+'\n'})});
  if(!ps.length)t+='\n(nenhum produto ativo no cadastro)\n';
  t+=`\n🛒 Fotos, estoque e pedido pelo site: ${o.link||'https://aguiardistribuicao.com.br'}\nPedido mínimo: R$ 100,00. A entrega é no dia da rota do seu bairro.`;return t}
function waCatalogo(c,jan){
  abrirDlg(`${cab('Mandar catálogo',esc(waNome(c)))}<div class="in">
    <p class="note">Lista dos produtos ativos do cadastro, por categoria, com o link do site para ver fotos e fazer o pedido. Os preços vêm do mesmo cadastro do site. Dá para mudar o texto antes de mandar.</p>
    <div class="row" style="gap:18px;flex-wrap:wrap">
      <label style="margin:0;font-weight:500;display:flex;gap:8px;align-items:center"><input type="checkbox" id="wcPre" checked style="width:auto;min-height:0"> Com preços</label>
      <label style="margin:0;font-weight:500;display:flex;gap:8px;align-items:center"><input type="checkbox" id="wcSite" checked style="width:auto;min-height:0"> Só os que estão no site</label>
      <label style="margin:0;font-weight:500;display:flex;gap:8px;align-items:center"><input type="checkbox" id="wcEst" style="width:auto;min-height:0"> Esconder os em falta</label></div>
    <label for="wcTxt">Mensagem</label><textarea id="wcTxt" rows="14" style="font-size:13px"></textarea>
    <div class="sub" id="wcTam"></div>
    <div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap">
      ${jan?'<button class="btn pri" id="wcEnv"><i class="ti ti-send" aria-hidden="true"></i>Enviar agora</button><button class="btn" id="wcPor">Pôr na caixa de resposta</button>':'<div class="warn" style="margin:0;flex-basis:100%">Passou de 24 h desde a última mensagem do cliente: o texto livre só sai depois que ele escrever de novo.'+(waCfg().pagos.ligado?' Dá para mandar agora a promoção com o catálogo.':'')+'</div>'}
      ${!jan&&waCfg().pagos.ligado?`<button class="btn pri" id="wcMod"><i class="ti ti-speakerphone" aria-hidden="true"></i>Promoção com o catálogo · ${waCent('MARKETING')}</button>`:''}
      <button class="btn" id="wcCop"><i class="ti ti-copy" aria-hidden="true"></i>Copiar</button></div></div>`);
  const monta=()=>{$('wcTxt').value=waCatTexto({precos:$('wcPre').checked,site:$('wcSite').checked,estoque:$('wcEst').checked});tam()};
  const tam=()=>{const n=$('wcTxt').value.length;$('wcTam').textContent=n+' de 4096 letras'+(n>4096?': grande demais para uma mensagem, desmarque algo ou encurte.':'')};
  ['wcPre','wcSite','wcEst'].forEach(i=>$(i).onchange=monta);$('wcTxt').oninput=tam;monta();
  const txt=()=>$('wcTxt').value.trim();
  if($('wcPor'))$('wcPor').onclick=()=>{const t=$('waTxt');t.value=txt();fechar();t.focus()};
  if($('wcEnv'))$('wcEnv').onclick=async()=>{const t=txt();if(!t)return;if(t.length>4096){toast('Mensagem grande demais (mais de 4096 letras).');return}$('wcEnv').disabled=true;
    try{if(DEMO){WA.msgs.push({id:'d'+Date.now(),direcao:'out',texto:t,em:new Date().toISOString(),status:'enviada'});fechar();waMsgs();toast('Modo de exemplo: nada foi enviado de verdade.');return}
      await waFn({acao:'enviar',conversa_id:c.id,texto:t});fechar();await waCarregar();waLista();waMsgs();toast('Catálogo enviado.')}
    catch(e){toast(e.message||String(e),6000);$('wcEnv').disabled=false}};
  if($('wcMod'))$('wcMod').onclick=()=>waModelo(c,null,null,null,{nome:'aguiar_boas_vindas',vars:[waNome(c)]});
  $('wcCop').onclick=async()=>{try{await navigator.clipboard.writeText(txt());toast('Copiado.')}catch(e){$('wcTxt').select();toast('Selecionei o texto: use Copiar do celular.')}};
}
// ===== Agendar, lembrete, anotação, foto/PDF e áudio (27/12) =====
// Quem manda a agendada é o servidor (relógio do banco, a cada minuto): não precisa deixar o CRM aberto.
const waQuando=iso=>{const d=new Date(iso),dif=Math.round((new Date(d).setHours(0,0,0,0)-new Date().setHours(0,0,0,0))/864e5);
  return(dif===0?'hoje':dif===1?'amanhã':dif===-1?'ontem':['dom','seg','ter','qua','qui','sex','sáb'][d.getDay()]+', '+pad(d.getDate())+'/'+pad(d.getMonth()+1))+' às '+pad(d.getHours())+':'+pad(d.getMinutes())};
// Até quando dá para mandar texto livre (24 h da última mensagem do cliente, com 3 minutos de folga para o relógio)
const waLivreAte=c=>c.ultima_entrada_em?Date.parse(c.ultima_entrada_em)+864e5-18e4:0;
async function waEu(){if(!sb)return DEMO?'você':'crm';try{const{data}=await sb.auth.getSession();return data.session.user.email}catch(e){return'crm'}}
// Campo de dia e hora com atalhos. ler() devolve ISO, ou '' se faltar algo.
function waCampoQ(ini){const d=ini?new Date(ini):null;return`<div class="chips wq" id="wqAt"></div><div class="row" style="gap:8px"><div style="flex:1;min-width:140px"><label for="wqD">Dia</label><input type="date" id="wqD" min="${hoje()}" value="${d?d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()):''}"></div><div style="flex:1;min-width:110px"><label for="wqH">Hora</label><input type="time" id="wqH" value="${d?pad(d.getHours())+':'+pad(d.getMinutes()):''}"></div></div>`}
function waLigaQ(atalhos,muda){const em=(n,h)=>{const d=new Date();d.setDate(d.getDate()+n);d.setHours(h,0,0,0);return d},dw=new Date().getDay(),seg=(8-dw)%7||7;
  const todos={hora:['Daqui a 1 hora',new Date(Date.now()+36e5)],tarde:['Hoje, 17h',em(0,17)],amanha:['Amanhã, 8h',em(1,8)],segunda:['Segunda, 8h',em(seg,8)],tres:['Em 3 dias',em(3,8)],semana:['Em 1 semana',em(7,8)],quinze:['Em 15 dias',em(15,8)]};
  const l=atalhos.filter(k=>todos[k][1]>Date.now()+6e5&&!(k==='segunda'&&seg===1)).map(k=>todos[k]);
  $('wqAt').innerHTML=l.map((x,i)=>`<button type="button" class="chip" data-q="${i}">${x[0]}</button>`).join('');
  $('wqAt').querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const d=l[+b.dataset.q][1];$('wqD').value=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());$('wqH').value=pad(d.getHours())+':'+pad(d.getMinutes());muda()});
  $('wqD').oninput=$('wqH').oninput=muda}
const waLerQ=()=>{const d=val('wqD'),h=val('wqH');if(!d||!h)return'';const x=new Date(d+'T'+h);return isNaN(x)?'':x.toISOString()};
const waQOk=q=>{if(!q){toast('Escolha o dia e a hora.');return false}if(Date.parse(q)<Date.now()+6e4){toast('Esse horário já passou. Escolha um mais à frente.');return false}return true};
// Grava nova agendada ou muda uma que ainda não saiu. Devolve true se deu certo.
async function waAgGrava(c,o,id){try{
    if(DEMO){if(id)Object.assign(waDemoDados.ag.find(a=>a.id===id),o,{status:'agendada',erro:null});else waDemoDados.ag.push({id:'g'+Date.now(),conversa_id:c.id,status:'agendada',criado_por:'você',...o})}
    else if(id){const r=await sql(`update wa_agendadas set quando=${L(o.quando)},tipo=${L(o.tipo)},texto=${L(o.texto)},modelo=${o.modelo?J(o.modelo):'null'},cancela_se_responder=${L(!!o.cancela_se_responder)},status='agendada',erro=null,processada_em=null,criado_em=now() where id=${L(id)} and status in ('agendada','falhou') returning id`);
      if(!r.length)throw new Error('Essa mensagem já saiu ou foi cancelada.')}
    else await sql(`insert into wa_agendadas(conversa_id,quando,tipo,texto,modelo,cancela_se_responder,criado_por) values(${L(c.id)},${L(o.quando)},${L(o.tipo)},${L(o.texto)},${o.modelo?J(o.modelo):'null'},${L(!!o.cancela_se_responder)},${L(await waEu())}) returning id`);
    await waCarregar();waRender();waMsgs();toast((DEMO?'Modo de exemplo: ':'')+'Agendada para '+waQuando(o.quando)+'. Sai sozinha, mesmo com o CRM fechado.',5000);return true}
  catch(e){toast(errMsg(e),6000);return false}}
// Áudio, PDF e foto agendados: tipo 'texto' com modelo {arq,nome,mime,midia,legenda}. O arquivo é uma cópia só desta mensagem (pasta agendadas/), apagada quando sai.
const waAgArq=a=>!!(a&&a.tipo==='texto'&&a.modelo&&a.modelo.arq);
function waAgendar(c,a){const limite=waLivreAte(c),pago=waCfg().pagos.ligado,mod=a&&a.tipo==='modelo',t0=$('waTxt')&&!a?$('waTxt').value.trim():'',tem0=waAgArq(a);
  const d={tipo:tem0?a.modelo.midia:'',x:a?(tem0?a.modelo.legenda||'':a.texto):t0,q:a&&a.status==='agendada'?a.quando:'',canc:!!(a&&a.cancela_se_responder),file:null};
  const guarda=()=>{d.q=waLerQ();if($('waGX'))d.x=$('waGX').value;d.canc=$('waGC').checked};
  const pinta=()=>{const k=d.tipo,velho=tem0&&a.modelo.midia===k&&!d.file,tem=!!d.file||velho,u=d.file&&k!=='pdf'?URL.createObjectURL(d.file):'',pr=k?waProntas().filter(p=>p.tipo===k):[];
  abrirDlg(`${cab(a?'Mudar mensagem agendada':'Agendar mensagem',esc(waNome(c)))}<div class="in">
    ${mod||!(sb||DEMO)?'':`<div class="chips" style="margin:0 0 6px;flex-wrap:wrap;overflow:visible">${Object.entries(WA_PT).map(([t,[n,i]])=>`<button type="button" class="chip" data-gt="${t}" aria-pressed="${t===k}"><i class="ti ${i}" aria-hidden="true"></i> ${n}</button>`).join('')}</div>`}
    ${k?`<div class="wz-pa">${tem?(u?(k==='audio'?`<audio controls src="${u}"></audio>`:`<img class="wa-prev" src="${u}" alt="Foto escolhida">`):`<div class="wa-pdf"><i class="ti ${WA_PT[k][1]}" aria-hidden="true"></i>${k==='pdf'?esc(d.file?d.file.name:a.modelo.nome):k==='audio'?'Áudio guardado':'Foto guardada'}${velho&&k!=='pdf'?`<button type="button" class="btn sm" id="waGV">${k==='audio'?'Ouvir':'Ver'}</button>`:''}</div>`):''}
      ${pr.length?`<select id="waGP" aria-label="Usar uma mensagem pronta"><option value="">Usar uma das prontas…</option>${pr.map(p=>`<option value="${esc(p.id)}">${esc(p.t||p.nome)}</option>`).join('')}</select>`:''}
      <div class="row" style="gap:8px">${k==='audio'?`<button type="button" class="btn" id="waGG"><i class="ti ti-microphone" aria-hidden="true"></i>${tem?'Gravar outro':'Gravar agora'}</button>`:''}<button type="button" class="btn" id="waGE"><i class="ti ti-upload" aria-hidden="true"></i>Escolher ${k==='pdf'?'o PDF':k==='audio'?'um arquivo':'a foto'}</button></div><input type="file" id="waGF" hidden accept="${WA_ACE[k]}"></div>`:''}
    <label>Quando vai sair</label>${waCampoQ(d.q)}
    <div id="waGI" style="margin-top:10px"></div>
    <div id="waGT">${mod?`<label>Mensagem pronta</label><div class="wm-b">${esc(a.texto).replace(/\n/g,'<br>')}</div>`:k==='audio'?'':`<label for="waGX">${k?'Legenda (se quiser)':'Mensagem'}</label><textarea id="waGX" rows="${k?3:5}" maxlength="${k?1024:4096}" placeholder="${k?'':'Escreva a mensagem'}">${esc(d.x)}</textarea>`}</div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:12px;font-weight:500"><input type="checkbox" id="waGC" style="width:auto;min-height:0" ${d.canc?'checked':''}> Não mandar se o cliente escrever antes</label>
    <div class="row" style="margin-top:14px"><button class="btn pri" id="waGO" type="button"></button></div></div>`);
  if(u)$('dlg').addEventListener('close',()=>URL.revokeObjectURL(u),{once:true});
  $('dlg').querySelectorAll('[data-gt]').forEach(b=>b.onclick=()=>{if(b.dataset.gt===d.tipo)return;guarda();d.tipo=b.dataset.gt;d.file=null;pinta()});
  const pega=async f=>{try{d.file=await f();if($('waGO')&&$('dlg').open)pinta()}catch(x){toast(x.message||String(x),7000)}};
  if($('waGE')){$('waGE').onclick=()=>$('waGF').click();$('waGF').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f){guarda();pega(()=>waPega(k,f))}}}
  if($('waGP'))$('waGP').onchange=e=>{const p=pr.find(x=>x.id===e.target.value);if(!p)return;guarda();if(p.x&&!d.x.trim())d.x=p.x;e.target.disabled=true;pega(()=>waProBaixa(p)).finally(()=>{e.target.disabled=false})};
  if($('waGG'))$('waGG').onclick=()=>{guarda();waAudio(c,f=>{if(f)d.file=f;pinta()})};
  if($('waGV'))$('waGV').onclick=async()=>{const b=$('waGV');b.disabled=true;try{const f=await waProBaixa(a.modelo);if($('waGV')!==b)return;const v=URL.createObjectURL(f);$('dlg').addEventListener('close',()=>URL.revokeObjectURL(v),{once:true});b.parentNode.outerHTML=k==='audio'?`<audio controls src="${v}"></audio>`:`<img class="wa-prev" src="${v}" alt="Foto guardada">`}catch(x){toast(x.message||String(x),6000);b.disabled=false}};
  const livre=()=>{const q=waLerQ();return!q||Date.parse(q)<=limite};
  const muda=()=>{const q=waLerQ(),lv=livre(),b=$('waGO');$('waGT').hidden=!mod&&!k&&!lv;b.disabled=!mod&&!lv&&(!pago||!!k);
    $('waGI').innerHTML=mod?`<p class="note">${waCat(a.modelo)==='UTILITY'?'Aviso':'Promoção'}: custa <b>${waCent(waCat(a.modelo))}</b>, só se o cliente receber.</p>`
      :!q?(limite>Date.now()?`<p class="note">${k?WA_PT[k][0]:'Texto livre'}: grátis até <b>${esc(waQuando(limite))}</b> (24 h da última mensagem do cliente). Depois disso, só aviso ou promoção.</p>`:'<p class="note">Este cliente não escreve há mais de 24 h: só dá para agendar aviso ou promoção.</p>')
      :lv?`<p class="note"><i class="ti ti-circle-check" style="color:var(--ok)" aria-hidden="true"></i> Sai <b>${esc(waQuando(q))}</b>, <b>de graça</b>.</p>`
      :`<div class="warn" style="margin:0">Em <b>${esc(waQuando(q))}</b> já terão passado as 24 h da última mensagem do cliente. ${k?`${WA_PT[k][0]} não pode sair nesse horário (regra da Meta).`:pago?'Nesse horário só sai <b>aviso</b> (3 centavos e meio) ou <b>promoção</b> (32 centavos).':'Só sairia mensagem paga, e ela está desligada.'} ${limite>Date.now()+6e5?`Para sair de graça, escolha até <b>${esc(waQuando(limite))}</b>.`:'Outra opção é pôr um <b>lembrete</b>.'}</div>`;
    b.innerHTML=mod||lv||k?`<i class="ti ti-calendar-clock" aria-hidden="true"></i>${a?'Salvar':'Agendar'}`:'Escolher aviso ou promoção'};
  waLigaQ(['hora','tarde','amanha','segunda','semana'],muda);muda();
  $('waGO').onclick=async()=>{const q=waLerQ();if(!waQOk(q))return;guarda();const cancela=d.canc,b=$('waGO');
    if(!mod&&!k&&!livre()){waModelo(c,null,null,{quando:q,cancela,id:a&&a.id});return}
    const leg=d.x.trim();if(k&&!tem){toast(k==='audio'?'Grave ou escolha o áudio.':k==='pdf'?'Escolha o PDF.':'Escolha a foto.');return}
    if(!mod&&!k&&!leg){toast('Escreva a mensagem.');$('waGX').focus();return}
    b.disabled=true;let sobe='',modelo=mod?a.modelo:null,texto=mod?a.texto:leg;
    if(k){const legenda=k==='audio'?'':leg;try{if(d.file)sobe=await waSobe('agendadas',d.file)}catch(x){toast(errMsg(x),6000);b.disabled=false;return}
      modelo={...(d.file?{arq:sobe,nome:d.file.name,mime:d.file.type}:{arq:a.modelo.arq,nome:a.modelo.nome,mime:a.modelo.mime}),midia:k,legenda};
      texto=k==='audio'?'🎤 Áudio':(k==='pdf'?'📄 '+modelo.nome:'📷 Foto')+(legenda?'\n'+legenda:'')}
    if(await waAgGrava(c,{quando:q,tipo:mod?'modelo':'texto',texto,modelo,cancela_se_responder:cancela},a&&a.id)){if(tem0&&a.modelo.arq!==(modelo||{}).arq)waProTira(a.modelo.arq);if(!a&&!k&&$('waTxt')&&$('waTxt').value.trim()===t0)$('waTxt').value='';fechar()}else{if(sobe)waProTira(sobe);b.disabled=false}}};
  pinta()}
function waAgHtml(a,quem){const st=a.status,mod=a.tipo==='modelo';quem=typeof quem==='string'?quem:'';
  return`<div class="wa-ag${st==='falhou'?' ruim':st==='cancelada'?' fora':''}">${quem?`<b>${esc(quem)}</b>`:''}<small><i class="ti ti-${st==='falhou'?'alert-triangle':st==='cancelada'?'x':'calendar-clock'}" aria-hidden="true"></i> ${st==='falhou'?'<b style="color:var(--bad)">Não saiu</b> · era para ':st==='cancelada'?'Cancelada · era para ':st==='enviando'?'Saindo agora · ':'Vai sair '}${esc(waQuando(a.quando))} · ${mod?(waCat(a.modelo||{})==='UTILITY'?'aviso, ':'promoção, ')+waCent(waCat(a.modelo||{})):'grátis'}</small>
    <div>${esc(a.texto).replace(/\n/g,'<br>')}</div>${a.erro?`<small>${esc(a.erro)}</small>`:''}${a.cancela_se_responder&&st==='agendada'?'<small>Não sai se o cliente escrever antes.</small>':''}
    ${st==='agendada'||st==='falhou'?`<div class="row" style="gap:6px"><button class="btn sm" type="button" data-ge="${esc(a.id)}">${st==='falhou'?'Agendar de novo':'Mudar'}</button><button class="btn sm" type="button" data-gx="${esc(a.id)}">${st==='falhou'?'Dispensar':'Cancelar'}</button></div>`:''}</div>`}
function waAgLiga(el,depois){const ach=id=>WA.ag.find(a=>a.id===id);
  el.querySelectorAll('[data-ge]').forEach(b=>b.onclick=()=>{const a=ach(b.dataset.ge),c=a&&WA.conv.find(x=>x.id===a.conversa_id);if(c)waAgendar(c,a);else toast('Conversa não encontrada na lista.')});
  el.querySelectorAll('[data-gx]').forEach(b=>b.onclick=async()=>{const a=ach(b.dataset.gx);if(!a||(a.status==='agendada'&&!confirm('Cancelar esta mensagem agendada?')))return;b.disabled=true;
    try{if(DEMO)waDemoDados.ag=waDemoDados.ag.filter(x=>x.id!==a.id);else{const r=await sql(`update wa_agendadas set status='cancelada',erro=null,processada_em=now() where id=${L(a.id)} and status in ('agendada','falhou') returning id`);if(!r.length)toast('Essa mensagem já tinha saído.');else if(waAgArq(a))waProTira(a.modelo.arq)}
      await waCarregar();waRender();waMsgs();if(depois)depois()}catch(e){toast(errMsg(e),6000);b.disabled=false}})}
function waAgLista(){const l=WA.ag.filter(a=>a.status!=='cancelada').sort((a,b)=>(b.status==='falhou')-(a.status==='falhou')||Date.parse(a.quando)-Date.parse(b.quando));
  abrirDlg(`${cab('Mensagens agendadas','Saem sozinhas na hora marcada, mesmo com o CRM fechado.')}<div class="in wa-agl">${l.map(a=>{const c=WA.conv.find(x=>x.id===a.conversa_id);return waAgHtml(a,c?waNome(c):'Conversa antiga')}).join('')||'<p class="sub">Nenhuma mensagem agendada. Abra uma conversa, toque no <b>+</b> ao lado da caixa de resposta e escolha <b>Agendar</b>.</p>'}</div>`);
  waAgLiga($('dlg'),waAgLista)}
async function waLembGrava(c,o,msg){try{if(DEMO)Object.assign(waDemoDados.conv.find(x=>x.id===c.id)||c,o);else await sql(upd('wa_conversas',c.id,{...o,lembrar_avisado:false}));
    await waCarregar();waRender();waChatAtual();pushBadge();toast(msg);return true}catch(e){toast(errMsg(e),6000);return false}}
function waLembrar(c){
  abrirDlg(`${cab('Me lembre deste cliente',esc(waNome(c)))}<div class="in"><p class="note">Na hora marcada a conversa volta para o topo de Pendentes e chega um aviso no celular. O cliente não recebe nada.</p>
    <label>Quando</label>${waCampoQ(c.lembrar_em&&!waLemb(c)?c.lembrar_em:'')}
    <label for="waLN">Lembrar de quê (se quiser)</label><input id="waLN" maxlength="200" value="${esc(c.lembrar_nota||'')}" placeholder="Ex.: perguntar se chegou certinho" autocomplete="off">
    <label style="display:flex;gap:8px;align-items:center;margin-top:12px;font-weight:500"><input type="checkbox" id="waLQ" style="width:auto;min-height:0" ${c.lembrar_em&&c.lembrar_quieto===false?'':'checked'}> Só se o cliente não escrever até lá</label>
    <div class="row" style="margin-top:14px"><button class="btn pri" id="waLO" type="button"><i class="ti ti-alarm" aria-hidden="true"></i>Salvar lembrete</button></div></div>`);
  waLigaQ(['amanha','segunda','tres','semana','quinze'],()=>{});
  $('waLO').onclick=async()=>{const q=waLerQ();if(!waQOk(q))return;$('waLO').disabled=true;
    if(await waLembGrava(c,{lembrar_em:q,lembrar_nota:val('waLN')||null,lembrar_quieto:$('waLQ').checked},'Combinado: lembro você '+waQuando(q)+'.'))fechar();else $('waLO').disabled=false}}
function waNotar(c){
  abrirDlg(`${cab('Anotação interna',esc(waNome(c)))}<div class="in"><p class="note">Fica em amarelo no meio da conversa. <b>O cliente não vê.</b></p><label for="waNX">Anotação</label><textarea id="waNX" rows="4" maxlength="2000"></textarea>
    <div class="row" style="margin-top:12px"><button class="btn pri" id="waNS" type="button"><i class="ti ti-note" aria-hidden="true"></i>Guardar</button></div></div>`);
  $('waNX').focus();
  $('waNS').onclick=async()=>{const t=val('waNX');if(!t){toast('Escreva a anotação.');return}$('waNS').disabled=true;
    try{if(DEMO)waDemoDados.notas.push({id:'n'+Date.now(),conversa_id:c.id,texto:t,autor:'você',em:new Date().toISOString()});else await sql(`insert into wa_notas(conversa_id,texto,autor) values(${L(c.id)},${L(t)},${L(await waEu())}) returning id`);
      fechar();await waCarregar();waMsgs();$('waMsgs').scrollTop=$('waMsgs').scrollHeight}catch(e){toast(errMsg(e),6000);$('waNS').disabled=false}}}
// Envia arquivo pelo servidor, que confere a janela de 24 h e o limite grátis
async function waMandaArq(c,arq,legenda){
  if(DEMO){const t=arq.type.startsWith('image')?'image':arq.type.startsWith('audio')?'audio':'document';WA.msgs.push({id:'d'+Date.now(),direcao:'out',tipo:t,texto:legenda||null,midia:{id:'x',nome:t==='document'?arq.name:null},em:new Date().toISOString(),status:'enviada'});waMsgs();toast('Modo de exemplo: nada foi enviado de verdade.');return}
  const f=new FormData();f.set('conversa_id',c.id);f.set('legenda',legenda||'');f.set('arquivo',arq,arq.name);await waFn(f);await waCarregar();waRender();waChatAtual();waMsgs()}
// Foto: diminui para no máximo 1600 px e vira JPG (o WhatsApp só aceita JPG e PNG até 5 MB)
async function waReduz(f){let im;try{im=await createImageBitmap(f)}catch(e){throw new Error('Não consegui abrir esta foto. Tente uma em JPG ou PNG.')}
  const k=Math.min(1,1600/Math.max(im.width,im.height)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.width*k));cv.height=Math.max(1,Math.round(im.height*k));
  const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height);x.drawImage(im,0,0,cv.width,cv.height);
  const b=await new Promise(o=>cv.toBlob(o,'image/jpeg',.85));if(!b)throw new Error('Não consegui preparar a foto.');return new File([b],'foto.jpg',{type:'image/jpeg'})}
async function waFoto(c,f){const pdf=f.type==='application/pdf'||/\.pdf$/i.test(f.name);let arq;
  try{if(pdf){if(f.size>16*1048576)throw new Error('PDF grande demais: o limite é 16 MB.');arq=new File([f],f.name,{type:'application/pdf'})}else if(f.type.startsWith('image/'))arq=await waReduz(f);else throw new Error('Mande foto ou PDF.')}catch(e){toast(e.message,6000);return}
  waConfere(c,arq)}
// Mostra o arquivo antes de mandar (escolhido agora ou guardado nas mensagens prontas)
function waConfere(c,arq,legenda,ok){const pdf=arq.type==='application/pdf',som=arq.type.startsWith('audio'),u=pdf?'':URL.createObjectURL(arq);
  abrirDlg(`${cab(pdf?'Mandar PDF':som?'Mandar áudio':'Mandar foto',esc(waNome(c)))}<div class="in">${som?`<div class="wa-rec"><audio controls src="${u}"></audio></div>`:pdf?`<div class="wa-pdf"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>${esc(arq.name)} · ${arq.size>1048576?(arq.size/1048576).toFixed(1).replace('.',',')+' MB':Math.ceil(arq.size/1024)+' KB'}</div>`:`<img class="wa-prev" src="${u}" alt="Foto escolhida">`}
    ${som?'':`<label for="waFL">Legenda (se quiser)</label><textarea id="waFL" rows="${legenda?4:2}" maxlength="1024">${esc(legenda||'')}</textarea>`}<div class="row" style="margin-top:12px"><button class="btn pri" id="waFO" type="button"><i class="ti ti-send" aria-hidden="true"></i>Enviar</button></div></div>`);
  if(u)$('dlg').addEventListener('close',()=>URL.revokeObjectURL(u),{once:true});
  $('waFO').onclick=async()=>{const b=$('waFO');b.disabled=true;b.textContent='Enviando…';try{await waMandaArq(c,arq,val('waFL'));fechar();if(ok&&!DEMO)try{await ok()}catch(e){toast('O arquivo foi, mas não consegui anotar: '+errMsg(e),7000)}}catch(e){toast(e.message||String(e),7000);b.disabled=false;b.textContent='Tentar de novo'}}}
// ===== Mensagens prontas (26/12): textos, PDFs, áudios e fotos que a própria equipe cadastra. =====
// Lista em config 'whatsapp'.prontas: {id,t:título,x:texto ou legenda,tipo:''|'pdf'|'audio'|'foto',arq,nome,mime}. Arquivos no bucket privado
// 'notas', pasta mensagens-prontas/. Enquanto ninguém mexe, valem as antigas (cfg.respostas ou WA_RESP).
const WA_PT={'':['Mensagem','ti-message'],pdf:['PDF','ti-file-type-pdf'],audio:['Áudio','ti-microphone'],foto:['Foto','ti-photo']};
const waSemAc=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const waProntas=()=>Array.isArray(WA.cfg.prontas)?WA.cfg.prontas:waCfg().respostas.map((x,i)=>({id:'r'+i,x}));
const waProLin=p=>`<span class="wz-pl"><i class="ti ${(WA_PT[p.tipo||'']||WA_PT[''])[1]}" aria-hidden="true"></i><span>${p.t||p.tipo?`<b>${esc(p.t||p.nome||WA_PT[p.tipo][0])}</b>`:''}${p.x?`<small>${esc(p.x)}</small>`:''}</span></span>`;
// Lê a lista de novo antes de gravar, para não apagar o que outra pessoa acabou de criar
async function waProGrava(muda){let l=waProntas();
  if(!DEMO){const r=await sql(`select data->'prontas' p from config where id='whatsapp'`);if(r[0]&&Array.isArray(r[0].p))l=r[0].p}
  const prontas=muda(l.map(p=>({...p})));
  if(!DEMO)await sql(`insert into config(id,data) values ('whatsapp',${J({prontas})}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`);
  WA.cfg={...WA.cfg,prontas};waBoxResp();const pn=$('waPn');if(pn&&pn.refaz)pn.refaz()}
const waProTira=arq=>{if(sb&&!DEMO&&arq)sb.storage.from('notas').remove([arq]).catch(()=>{})};
async function waProBaixa(p){let b;if(DEMO)b=(WA.demoArq||{})[p.arq];else{const{data,error}=await sb.storage.from('notas').download(p.arq);if(!error)b=data}
  if(!b)throw new Error('Não consegui abrir este arquivo. Confira a internet ou coloque o arquivo de novo em Organizar.');return new File([b],p.nome||'arquivo',{type:p.mime})}
async function waProManda(c,p){abrirDlg(`${cab(p.t||WA_PT[p.tipo][0],esc(waNome(c)))}<div class="in"><p class="note" id="waPrA">Abrindo o arquivo…</p></div>`);const a=$('waPrA');
  try{const f=await waProBaixa(p);if($('waPrA')===a&&$('dlg').open)waConfere(c,f,p.x)}catch(e){if($('waPrA')===a)a.textContent=e.message||String(e)}}
// Áudio que já existe no aparelho: a Meta só aceita OGG de voz (é o do WhatsApp), MP3, M4A e AAC
async function waSomArq(f){if(f.size>16*1048576)throw new Error('Áudio grande demais: o limite é 16 MB.');const n=f.name.toLowerCase(),t=f.type.split(';')[0],e=(n.match(/\.(\w+)$/)||[])[1]||'',faz=(b,m,x)=>new File([b],n.replace(/\.\w+$/,'')+'.'+x,{type:m});
  if(['ogg','opus','oga'].includes(e)||t==='audio/ogg'||t==='audio/opus'){const c=new TextDecoder('latin1').decode(await f.slice(0,200).arrayBuffer());if(!c.includes('OpusHead'))throw new Error('Este OGG não é áudio de voz do WhatsApp. Use um MP3 ou grave na hora.');return faz(f,'audio/ogg','ogg')}
  if(e==='mp3'||t==='audio/mpeg'||t==='audio/mp3')return faz(f,'audio/mpeg','mp3');
  if(e==='m4a'||['audio/mp4','audio/x-m4a','audio/m4a'].includes(t))return faz(f,'audio/mp4','m4a');
  if(e==='aac'||t==='audio/aac')return faz(f,'audio/aac','aac');
  throw new Error('Este tipo de áudio não é aceito pelo WhatsApp. Use MP3, M4A ou o áudio do próprio WhatsApp, ou grave na hora.')}
// Arquivo escolhido no aparelho, conferido e pronto para guardar
async function waPega(tipo,f){if(tipo==='foto')return waReduz(f);if(tipo==='audio')return waSomArq(f);
  if(f.type!=='application/pdf'&&!/\.pdf$/i.test(f.name))throw new Error('Escolha um arquivo PDF.');if(f.size>16*1048576)throw new Error('PDF grande demais: o limite é 16 MB.');return new File([f],f.name,{type:'application/pdf'})}
const WA_ACE={pdf:'application/pdf',foto:'image/*',audio:'audio/*,.ogg,.opus,.m4a,.mp3,.aac'};
async function waSobe(pasta,f){const n=pasta+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+({'application/pdf':'pdf','image/jpeg':'jpg','audio/ogg':'ogg','audio/mpeg':'mp3','audio/mp4':'m4a','audio/aac':'aac'})[f.type];
  if(DEMO)(WA.demoArq=WA.demoArq||{})[n]=f;else{const{error}=await sb.storage.from('notas').upload(n,f,{contentType:f.type});if(error)throw error}return n}
// Criar ou mudar uma mensagem pronta
function waProEd(p){const novo=!p||!p.id,d={tipo:'',t:'',x:'',...(p||{})},arqOk=!!sb||DEMO;
  const guarda=()=>{if($('waPT'))d.t=val('waPT');if($('waPX'))d.x=val('waPX')};
  const pinta=()=>{let u='';const a=d.tipo,tem=d.file||(d.arq&&d.tipoArq===a);
    if(d.file&&a!=='pdf')u=URL.createObjectURL(d.file);
    abrirDlg(`${cab(novo?'Nova mensagem pronta':'Mudar mensagem pronta')}<div class="in">
      ${arqOk?`<div class="chips" style="margin:0 0 4px;flex-wrap:wrap;overflow:visible">${Object.entries(WA_PT).map(([k,[n,i]])=>`<button type="button" class="chip" data-pt="${k}" aria-pressed="${k===a}"><i class="ti ${i}" aria-hidden="true"></i> ${n}</button>`).join('')}</div>`:''}
      ${a?`<div class="wz-pa">${tem?(a==='pdf'?`<div class="wa-pdf"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>${esc(d.file?d.file.name:d.nome)}</div>`:u?(a==='audio'?`<audio controls src="${u}"></audio>`:`<img class="wa-prev" src="${u}" alt="Foto escolhida">`):`<div class="wa-pdf"><i class="ti ${WA_PT[a][1]}" aria-hidden="true"></i>${a==='audio'?'Áudio guardado':'Foto guardada'}<button type="button" class="btn sm" id="waPV">${a==='audio'?'Ouvir':'Ver'}</button></div>`):''}
        <div class="row" style="gap:8px">${a==='audio'?`<button type="button" class="btn" id="waPG"><i class="ti ti-microphone" aria-hidden="true"></i>${tem?'Gravar outro':'Gravar agora'}</button>`:''}<button type="button" class="btn" id="waPE"><i class="ti ti-upload" aria-hidden="true"></i>${tem&&a!=='audio'?'Trocar':'Escolher'} ${a==='pdf'?'o PDF':a==='audio'?'um arquivo':'a foto'}</button></div>
        <input type="file" id="waPF" hidden accept="${WA_ACE[a]}"></div>`:''}
      <label for="waPT">Nome para achar rápido${a?'':' (se quiser)'}</label><input id="waPT" maxlength="60" autocomplete="off" placeholder="${a==='pdf'?'Ex.: Tabela de janeiro':a==='audio'?'Ex.: Áudio de boas-vindas':a==='foto'?'Ex.: Foto da bolachinha':'Ex.: Horário de entrega'}" value="${esc(d.t||'')}">
      ${a==='audio'?'':`<label for="waPX">${a?'Legenda (se quiser)':'Mensagem'}</label><textarea id="waPX" rows="${a?3:6}" maxlength="${a?1024:4096}" lang="pt-BR" spellcheck="true">${esc(d.x||'')}</textarea>`}
      <div class="row" style="margin-top:12px;gap:8px"><button class="btn pri" id="waPS" type="button">Salvar</button>${novo?'':'<button class="btn" id="waPD" type="button"><i class="ti ti-trash" aria-hidden="true"></i>Apagar</button>'}</div></div>`);
    if(u)$('dlg').addEventListener('close',()=>URL.revokeObjectURL(u),{once:true});
    $('dlg').querySelectorAll('[data-pt]').forEach(b=>b.onclick=()=>{if(b.dataset.pt===d.tipo)return;guarda();d.tipo=b.dataset.pt;d.file=null;pinta()});
    if($('waPE'))$('waPE').onclick=()=>$('waPF').click();
    if($('waPF'))$('waPF').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;guarda();
      try{d.file=await waPega(a,f);pinta()}catch(x){toast(x.message||String(x),7000)}};
    if($('waPG'))$('waPG').onclick=()=>{guarda();waAudio(null,f=>{if(f)d.file=f;pinta()})};
    if($('waPV'))$('waPV').onclick=async()=>{const b=$('waPV');b.disabled=true;guarda();try{const f=await waProBaixa(d);if($('waPV')!==b)return;const v=URL.createObjectURL(f);$('dlg').addEventListener('close',()=>URL.revokeObjectURL(v),{once:true});b.parentNode.outerHTML=a==='audio'?`<audio controls src="${v}"></audio>`:`<img class="wa-prev" src="${v}" alt="Foto guardada">`}catch(x){toast(x.message||String(x),6000);b.disabled=false}};
    if($('waPD'))$('waPD').onclick=async()=>{if(!confirm('Apagar esta mensagem pronta? As que já foram enviadas continuam nas conversas.'))return;$('waPD').disabled=true;try{await waProGrava(l=>l.filter(x=>x.id!==d.id));waProTira(d.arq);fechar();toast('Apagada.')}catch(x){toast(errMsg(x),6000);$('waPD').disabled=false}};
    $('waPS').onclick=async()=>{guarda();
      if(!a&&!d.x){toast('Escreva a mensagem.');return}if(a&&!tem){toast(a==='audio'?'Grave ou escolha o áudio.':a==='pdf'?'Escolha o PDF.':'Escolha a foto.');return}if(a&&!d.t){toast('Dê um nome para achar depois.');$('waPT').focus();return}
      const b=$('waPS');b.disabled=true;b.textContent='Salvando…';let sobe='';const id=d.id||'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
      try{const n={id};if(d.t)n.t=d.t;if(d.x&&a!=='audio')n.x=d.x;
        if(a){n.tipo=a;if(d.file){sobe=await waSobe('mensagens-prontas',d.file);
            Object.assign(n,{arq:sobe,nome:d.file.name,mime:d.file.type})}else Object.assign(n,{arq:d.arq,nome:d.nome,mime:d.mime})}
        await waProGrava(l=>{const i=l.findIndex(x=>x.id===id);if(i<0)return[...l,n];l[i]=n;return l});
        if(d.arq&&d.arq!==n.arq)waProTira(d.arq);fechar();toast(DEMO?'Modo de exemplo: some quando você sair.':'Salvo.')}
      catch(x){if(sobe)waProTira(sobe);toast(errMsg(x),6000);b.disabled=false;b.textContent='Salvar'}}};
  d.tipoArq=d.tipo;pinta()}
// Áudio: grava no navegador. Chrome grava em WebM; a Meta só aceita voz em OGG, então o mesmo som é reembalado aqui.
async function waAudio(c,guarda){ // com guarda, o áudio vai para as mensagens prontas em vez de sair
  if(!navigator.mediaDevices||!window.MediaRecorder){toast('Este navegador não grava áudio.');return}
  const tipo=['audio/ogg;codecs=opus','audio/webm;codecs=opus','audio/mp4'].find(t=>MediaRecorder.isTypeSupported(t));if(!tipo){toast('Este navegador não grava áudio.');return}
  let som;try{som=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}})}catch(e){toast('O microfone não foi liberado. Toque no cadeado do site (ou nas configurações do app) e permita o microfone.',8000);return}
  const gr=new MediaRecorder(som,{mimeType:tipo,audioBitsPerSecond:24000}),ps=[];let ini=Date.now(),arq=null,u='',jogado=false,usa=null,denovo=false;
  const solta=()=>{som.getTracks().forEach(t=>t.stop());clearInterval(tm)};
  abrirDlg(`${cab('Gravar áudio',c?esc(waNome(c)):'Para as mensagens prontas')}<div class="in"><div class="wa-rec on" id="waRc"><span class="sub">Gravando…</span><b id="waRt">0:00</b><button class="btn pri" id="waRp" type="button"><i class="ti ti-player-stop" aria-hidden="true"></i>Parar</button></div></div>`);
  const tm=setInterval(()=>{const s=Math.floor((Date.now()-ini)/1000);if($('waRt'))$('waRt').textContent=Math.floor(s/60)+':'+pad(s%60);if(s>=300&&gr.state==='recording')gr.stop()},250);
  $('dlg').addEventListener('close',()=>{jogado=true;if(gr.state!=='inactive')gr.stop();solta();if(u)URL.revokeObjectURL(u);if(guarda&&!denovo)guarda(usa)},{once:true});
  gr.ondataavailable=e=>{if(e.data.size)ps.push(e.data)};
  gr.onstop=async()=>{solta();if(jogado)return;
    try{let b=new Blob(ps,{type:tipo.split(';')[0]});if(tipo.includes('webm'))b=new Blob([waOgg(new Uint8Array(await b.arrayBuffer()))],{type:'audio/ogg'});
      const m=b.type;arq=new File([b],m==='audio/ogg'?'audio.ogg':'audio.m4a',{type:m});if(jogado)return;u=URL.createObjectURL(b);
      $('waRc').className='wa-rec';$('waRc').innerHTML=`<audio controls src="${u}"></audio><div class="row" style="gap:8px;justify-content:center"><button class="btn" id="waRd" type="button"><i class="ti ti-refresh" aria-hidden="true"></i>Gravar de novo</button><button class="btn pri" id="waRo" type="button"><i class="ti ti-send" aria-hidden="true"></i>${guarda?'Usar este áudio':'Enviar'}</button></div>`;
      $('waRd').onclick=()=>{denovo=true;$('dlg').addEventListener('close',()=>waAudio(c,guarda),{once:true});fechar()};
      $('waRo').onclick=async()=>{if(guarda){usa=arq;fechar();return}const x=$('waRo');x.disabled=true;x.textContent='Enviando…';try{await waMandaArq(c,arq);fechar()}catch(e){toast(e.message||String(e),7000);x.disabled=false;x.textContent='Tentar de novo'}}}
    catch(e){toast('Não consegui preparar o áudio. Tente de novo.',6000);fechar()}};
  $('waRp').onclick=()=>gr.stop();gr.start(500)}
// WebM/Opus → OGG/Opus, sem perder qualidade (só troca a embalagem). Formatos: RFC 3533 (Ogg) e RFC 7845 (Opus no Ogg).
function waOgg(w){let head=null;const pac=[];
  const num=(p,tira)=>{let n=1,m=128;while(n<=8&&!(w[p]&m)){n++;m>>=1}let v=tira?w[p]&(m-1):w[p],cheio=tira&&v===m-1;for(let i=1;i<n;i++){v=v*256+w[p+i];if(w[p+i]!==255)cheio=false}return[v,n,cheio]};
  const abre=new Set([0x18538067,0x1F43B675,0x1654AE6B,0xAE,0xA0]); // Segment, Cluster, Tracks, TrackEntry, BlockGroup
  const anda=(p,f)=>{while(p<f){const[id,a]=num(p),[t,b,semFim]=num(p+a,true);p+=a+b;const e=semFim?f:Math.min(f,p+t);
    if(abre.has(id)){if(semFim){continue}anda(p,e)}
    else if(id===0x63A2)head=w.slice(p,e);
    else if(id===0xA3||id===0xA1){const n=num(p,true)[1];pac.push(w.subarray(p+n+3,e))}
    p=e}};
  anda(0,w.length);if(!pac.length)throw new Error('áudio vazio');
  const txt=t=>new TextEncoder().encode(t);
  if(!head||head.length<19)head=Uint8Array.from([...txt('OpusHead'),1,1,56,1,128,187,0,0,0,0,0]);
  const tab=Uint32Array.from({length:256},(_,i)=>{let r=i<<24;for(let k=0;k<8;k++)r=r&0x80000000?(r<<1)^0x04C11DB7:r<<1;return r>>>0});
  const saida=[],serie=(Math.random()*4294967295)>>>0;let seq=0;
  const pag=(pk,gran,tipo)=>{const seg=[];pk.forEach(x=>{let n=x.length;while(n>=255){seg.push(255);n-=255}seg.push(n)});const g=new Uint8Array(27+seg.length+pk.reduce((n,x)=>n+x.length,0)),d=new DataView(g.buffer);
    g.set(txt('OggS'));g[5]=tipo;d.setUint32(6,gran>>>0,true);d.setUint32(10,Math.floor(gran/4294967296),true);d.setUint32(14,serie,true);d.setUint32(18,seq++,true);g[26]=seg.length;g.set(seg,27);let o=27+seg.length;pk.forEach(x=>{g.set(x,o);o+=x.length});
    let c=0;for(const b of g)c=((c<<8)^tab[((c>>>24)^b)&255])>>>0;d.setUint32(22,c,true);saida.push(g)};
  const dur=x=>{const c=x[0]>>3,q=x[0]&3,f=c<12?[480,960,1920,2880][c&3]:c<16?[480,960][c&1]:[120,240,480,960][c&3];return f*(q===0?1:q===3?x[1]&63:2)};
  pag([head],0,2);const v=txt('Aguiar');pag([Uint8Array.from([...txt('OpusTags'),v.length,0,0,0,...v,0,0,0,0])],0,0);
  let gran=head[10]+head[11]*256,lote=[],seg=0;
  pac.forEach((x,i)=>{const n=Math.floor(x.length/255)+1;if(lote.length&&(seg+n>255||lote.length>=50)){pag(lote,gran,0);lote=[];seg=0}lote.push(x);seg+=n;gran+=dur(x);if(i===pac.length-1)pag(lote,gran,4)});
  return new Blob(saida)}
const WA_ST=Object.fromEntries(Object.entries({enviando:'clock',enviada:'check',entregue:'checks',lida:'checks',falhou:'alert-circle'}).map(([k,i])=>[k,`<i class="ti ti-${i}" aria-hidden="true"></i>`]));
// Texto como no WhatsApp: *negrito*, _itálico_, ~riscado~ e links
const waFmt=t=>esc(t).split(/(https?:\/\/[^\s<]+)/).map((x,i)=>i%2?`<a href="${x}" target="_blank" rel="noopener">${x}</a>`:x.replace(/(^|[\s(])\*(\S(?:[^*\n]*\S)?)\*(?=$|[\s.,;:!?)])/g,'$1<b>$2</b>').replace(/(^|[\s(])_(\S(?:[^_\n]*\S)?)_(?=$|[\s.,;:!?)])/g,'$1<i>$2</i>').replace(/(^|[\s(])~(\S(?:[^~\n]*\S)?)~(?=$|[\s.,;:!?)])/g,'$1<s>$2</s>')).join('').replace(/\n/g,'<br>');
const waDiaN=em=>{const n=Math.round((new Date().setHours(0,0,0,0)-new Date(em).setHours(0,0,0,0))/864e5);return n===0?'Hoje':n===1?'Ontem':new Date(em).toLocaleDateString('pt-BR')};
const waHM=em=>{const d=new Date(em);return pad(d.getHours())+':'+pad(d.getMinutes())};
// Fotos aparecem dentro da conversa (baixadas uma vez só); áudio e vídeo tocam ali mesmo depois do toque.
const waMid=new Map();
async function waBaixa(id){if(DEMO)throw new Error('Modo de exemplo: sem arquivo.');if(!sb)throw new Error('Abra pelo app próprio para ver arquivos.');
  const{data:s}=await sb.auth.getSession(),r=await fetch(window.AGUIAR_CONFIG.supabaseUrl+'/functions/v1/whatsapp',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.session.access_token,apikey:window.AGUIAR_CONFIG.supabaseKey},body:JSON.stringify({acao:'midia',id})});
  if(!r.ok)throw new Error((await r.json().catch(()=>({}))).erro||'Não foi possível baixar');return URL.createObjectURL(await r.blob())}
const waMidHtml=m=>{const id=m.midia&&m.midia.id;if(!id)return'';const u=waMid.get(id),ok=u&&u!=='erro',a=`data-md="${esc(id)}" data-tp="${esc(m.tipo)}"`;
  if(ok&&m.tipo==='image')return`<button class="wz-ft" type="button" ${a} aria-label="Ampliar foto"><img src="${u}" alt="Foto"></button>`;
  if(ok&&m.tipo==='audio')return`<audio class="wz-au" controls src="${u}"></audio>`;if(ok&&m.tipo==='video')return`<video class="wz-vd" controls playsinline src="${u}"></video>`;
  const[i,t]=({image:['photo','Foto'],audio:['player-play','Áudio'],video:['player-play','Vídeo'],sticker:['sticker','Figurinha']})[m.tipo]||['file-text','Documento'];
  return`<button class="wz-md${m.tipo==='image'?' ft':''}" type="button" ${a}${m.tipo==='image'&&!u?' data-auto':''}><i class="ti ti-${i}" aria-hidden="true"></i><span>${m.midia.nome?esc(m.midia.nome):t}</span></button>`};
const waMsgSig=()=>[WA.sel,WA.msgs.length,WA.msgs.map(m=>m.status+(m.erro||'')).join(),WA.notas.map(n=>n.id).join(),WA.ag.filter(a=>a.conversa_id===WA.sel).map(a=>a.id+a.status+a.quando+a.texto).join()].join('|');
function waMsgs(){const box=$('waMsgs');if(!box)return;let dia='',ant='';
  // só desce sozinho se já estava no fim (ou trocou de conversa): não atrapalha quem está lendo o histórico
  const fim=box.dataset.c!==String(WA.sel)||box.scrollHeight-box.scrollTop-box.clientHeight<120,topo=box.scrollTop;box.dataset.c=WA.sel;WA.msgSig=waMsgSig();
  const ags=WA.ag.filter(a=>a.conversa_id===WA.sel),lin=WA.notas.length?[...WA.msgs,...WA.notas.map(n=>({...n,nota:true}))].sort((a,b)=>Date.parse(a.em)-Date.parse(b.em)):WA.msgs;
  box.innerHTML=(lin.length?lin.map(m=>{const d=waDiaN(m.em);let sep='';if(d!==dia){dia=d;ant='';sep=`<div class="wa-dia">${d}</div>`}
    if(m.nota){ant='';return`${sep}<div class="wa-nt"><small><i class="ti ti-note" aria-hidden="true"></i> Anotação interna (o cliente não vê)</small><div>${esc(m.texto).replace(/\n/g,'<br>')}</div><small class="wa-t">${waHM(m.em)}${m.autor?' · '+esc(String(m.autor).split('@')[0]):''} · <button class="lnk" type="button" data-nx="${esc(m.id)}">Apagar</button></small></div>`}
    const rb=m.enviado_por==='robo',lado=m.direcao==='out'?'out':'in',quem=lado+(rb?'r':''),novo=quem!==ant;ant=quem;const pdf=rb&&m.tipo==='document';
    const hora=`<small class="wa-t">${m.enviado_por&&!rb?esc(String(m.enviado_por).split('@')[0])+' · ':''}${waHM(m.em)}${lado==='out'?` <span class="${m.status==='lida'?'lida':''}" role="img" aria-label="${esc(m.status)}" title="${esc(m.status)}">${WA_ST[m.status]||''}</span>`:''}</small>`;
    return`${sep}<div class="wa-b ${lado}${m.status==='falhou'?' err':''}${rb?' robo':''}${novo?' pri1':''}">${rb&&novo?'<small class="wa-rb"><i class="ti ti-robot" aria-hidden="true"></i> Robô</small>':''}${pdf?'<a class="wa-pdf" href="https://aguiardistribuicao.com.br/loja/catalogo-aguiar.pdf" target="_blank" rel="noopener"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>Catálogo Aguiar (PDF)</a>':''}${m.tipo==='template'?'<small class="wa-rb"><i class="ti ti-speakerphone" aria-hidden="true"></i> Mensagem pronta</small>':''}${waMidHtml(m)}${m.texto&&!pdf?`<span class="wa-tt">${waFmt(m.texto)}</span>`:''}${hora}${m.erro?`<small class="wa-er">${esc(m.erro)}</small>`:''}</div>`}).join(''):'<div class="sub" style="margin:auto">Sem mensagens.</div>')+(ags.length?`<div class="wa-dia">Agendadas</div>${ags.map(waAgHtml).join('')}`:'');
  box.scrollTop=fim?box.scrollHeight:topo;waAgLiga(box);
  box.querySelectorAll('.wz-ft img').forEach(i=>i.onload=()=>{if(fim)box.scrollTop=box.scrollHeight});
  box.querySelectorAll('[data-nx]').forEach(b=>b.onclick=async()=>{if(!confirm('Apagar esta anotação?'))return;try{if(DEMO)waDemoDados.notas=waDemoDados.notas.filter(n=>n.id!==b.dataset.nx);else await sql(`delete from wa_notas where id=${L(b.dataset.nx)}`);await waCarregar();waMsgs()}catch(e){toast(errMsg(e),6000)}});
  const mostra=async(b,quieto)=>{const id=b.dataset.md,tp=b.dataset.tp;b.disabled=true;try{const u=await waBaixa(id);waMid.set(id,u);
      if(['image','audio','video'].includes(tp)){const tocando=[...document.querySelectorAll('#waMsgs audio,#waMsgs video')].some(x=>!x.paused);if(!tocando||!quieto)waMsgs()}else window.open(u,'_blank')}
    catch(e){b.disabled=false;if(quieto){waMid.set(id,'erro')}else toast(e.message,5000)}};
  box.querySelectorAll('[data-md]').forEach(b=>b.onclick=()=>{const u=waMid.get(b.dataset.md);if(u&&u!=='erro'){if(b.dataset.tp==='image')abrirDlg(`${cab('Foto')}<div class="in"><img class="wz-zoom" src="${u}" alt="Foto recebida"></div>`,true);else window.open(u,'_blank')}else mostra(b)});
  if(WA.obs)WA.obs.disconnect();
  if(sb&&!DEMO&&'IntersectionObserver' in window){WA.obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){WA.obs.unobserve(e.target);mostra(e.target,true)}}),{root:box});box.querySelectorAll('[data-auto]').forEach(b=>WA.obs.observe(b))}
}
function waVincular(c){
  abrirDlg(`${cab('Vincular conversa',esc(waTel(c.telefone))+(c.nome?' · '+esc(c.nome):''))}<div class="in">
    <label for="waCli">Cliente da carteira</label><input id="waCli" list="dlCli" placeholder="Digite o nome ou o código" autocomplete="off">
    <div class="row" style="margin-top:12px;gap:8px"><button class="btn pri" id="waVOk">Vincular ao cliente</button>${c.cliente_id||c.prospect_id?'<button class="btn" id="waVTira">Tirar vínculo</button>':''}</div>
    <h3 style="margin-top:22px">Ainda não é cliente?</h3><p class="note">Cadastra este contato em Novos cadastros (comércio que ainda não compra).</p>
    <label for="waPNome">Nome do comércio</label><input id="waPNome" value="${esc(c.nome||'')}"><label for="waPBai">Bairro</label><input id="waPBai">
    <div class="row" style="margin-top:12px"><button class="btn" id="waPOk">Cadastrar como novo cadastro</button></div></div>`);
  const grava=async o=>{if(DEMO){Object.assign(c,o);fechar();waLista();waChat();toast('Modo de exemplo: nada foi salvo.');return}
    try{await sql(upd('wa_conversas',c.id,o));Object.assign(c,o);fechar();waLista();waChat();toast('Conversa vinculada.')}catch(e){toast(errMsg(e),6000)}};
  $('waVOk').onclick=()=>{const v=val('waCli'),cod=v.split(' · ').pop();const cl=S.cli.find(x=>x.nome===v.split(' · ')[0]&&(!v.includes(' · ')||String(x.cod)===cod))||S.cli.find(x=>x.nome===v);if(!cl){toast('Escolha um cliente da lista.');return}grava({cliente_id:cl.id,prospect_id:null})};
  if($('waVTira'))$('waVTira').onclick=()=>grava({cliente_id:null,prospect_id:null});
  $('waPOk').onclick=async()=>{const nome=val('waPNome');if(!nome){toast('Digite o nome do comércio.');return}
    if(DEMO){grava({prospect_id:'demo'});return}
    const id='p'+Date.now().toString(36);
    try{await sql(`insert into prospects(id,data) values(${L(id)},${J({id,nome,bairro:val('waPBai')||null,tel:c.telefone,status:'novo',etapa:'contato',desde:hoje(),fonte:'WhatsApp'})})`);await carregar(['pro']);await grava({prospect_id:id,cliente_id:null})}catch(e){toast(errMsg(e),6000)}};
}
async function waResolver(c){const novo=c.status==='resolvida'?'aberta':'resolvida';
  const semKb=(c.etiquetas||[]).filter(x=>!/^kb:/.test(x));
  const lb=novo==='resolvida'&&waLemb(c)?{lembrar_em:null,lembrar_nota:null}:{};
  if(DEMO){Object.assign(c,lb);c.status=novo;c.etiquetas=semKb;waRender();waChat();return}
  try{const q=[upd('wa_conversas',c.id,{status:novo,nao_lidas:0,...lb}),`update wa_conversas set etiquetas=array(select e from unnest(etiquetas) e where e not like 'kb:%') where id=${L(c.id)}`];
    if(novo==='resolvida'&&c.cliente_id)q.push(ins('crm_interacoes',{cliente_id:c.cliente_id,tipo:'whatsapp',resumo:'Atendimento pelo WhatsApp: '+String(c.ultima_msg||'').slice(0,120)}).replace(/ returning id$/,''));
    await sql(q.join(';\n'));Object.assign(c,lb);c.status=novo;c.nao_lidas=0;c.etiquetas=semKb;waRender();waChat();toast(novo==='resolvida'?'Atendimento concluído. Se o cliente mandar mensagem de novo, ele volta sozinho para Pendentes.':'Atendimento reaberto.',5000);if(novo==='resolvida'&&c.cliente_id)carregar(['int']).catch(()=>{})}catch(e){toast(errMsg(e),6000)}}
async function waMods(criar){
  if(DEMO){const A='Aguiar Representações',t=[['aguiar_retorno','UTILITY','Olá, {{1}}! Aqui é da '+A+'. Você falou com a gente sobre {{2}} e queremos concluir o seu atendimento. Pode responder por aqui?'],['aguiar_pedido_confirmado','UTILITY','Olá, {{1}}! A '+A+' confirmou o seu pedido {{2}}, no valor de {{3}}. A entrega está prevista para {{4}}. Qualquer dúvida, responda esta mensagem.'],['aguiar_entrega','UTILITY','Olá, {{1}}! O seu pedido {{2}} da '+A+' sai para entrega {{3}}. Qualquer dúvida, responda esta mensagem.'],['aguiar_aguardando_pagamento','UTILITY','Olá, {{1}}! O seu pedido {{2}} na '+A+', no valor de {{3}}, está aguardando o pagamento. Assim que ele for confirmado, marcamos a entrega. Se teve algum problema para pagar, responda esta mensagem.'],['aguiar_cobranca','UTILITY','Olá, {{1}}! Lembrete da '+A+': a sua conta de {{2}} vence em {{3}}. Se já pagou, desconsidere esta mensagem.'],['aguiar_conta_vencida','UTILITY','Olá, {{1}}! Aqui é da '+A+'. A sua conta de {{2}} venceu em {{3}} e ainda está em aberto. Se já pagou, desconsidere esta mensagem.'],['aguiar_visita_rota','MARKETING','Olá, {{1}}! Aqui é da Aguiar Representações. O seu comércio está na nossa rota: {{2}}, estaremos passando aí para fazer a visita. 🚚\n\nNão compre doces e biscoitos em outro lugar, espere a gente! 😊\n\nSe quiser adiantar, também pode fazer o pedido pelo nosso site, e levamos nessa mesma visita. É só se preferir: passamos aí de qualquer forma.'],['aguiar_reposicao','MARKETING','Olá, {{1}}! Aqui é da '+A+'. Como está o seu estoque de doces e biscoitos? Se precisar repor, é só fazer o pedido no nosso site, ou responder esta mensagem se tiver alguma dúvida.'],['aguiar_novidade','MARKETING','Olá, {{1}}! Chegou novidade na '+A+': {{2}}. Veja o preço e faça o seu pedido no nosso site.'],['aguiar_saudade','MARKETING','Olá, {{1}}! Aqui é da '+A+'. Faz um tempinho que você não compra com a gente.']];
    WA.mods=t.map(([nome,categoria,texto])=>({nome,texto,idioma:'pt_BR',status:nome==='aguiar_saudade'?'PENDING':'APPROVED',categoria,botoes:categoria==='MARKETING'?['Ver o site']:[]}));WA.modFaltam=[];return{erros:[]}}
  const r=await waFn({criar:!!criar},'whatsapp-modelos');WA.mods=(r.modelos||[]).filter(m=>m.idioma==='pt_BR'&&!['aguiar_preco_atacado','aguiar_rota_no_bairro'].includes(m.nome));/* atacado encerrado em 25/12; a da rota virou aguiar_visita_rota em 27/12 */WA.modFaltam=r.faltam||[];WA.modSemB=r.sem_botao||0;return r}
const waModSt=m=>m.status==='APPROVED'?'<span class="tag ok">aprovado</span>':m.status==='REJECTED'?'<span class="tag bad">reprovado</span>':['PENDING','IN_APPEAL'].includes(m.status)?'<span class="tag" style="color:var(--warn)">em análise</span>':`<span class="tag bad">${m.status==='PAUSED'?'pausado pela Meta':'indisponível'}</span>`;
// O que já dá para preencher sozinho: nome, pedido, conta em aberto e bairro do cliente.
function waModAuto(nome,c){const cli=c&&c.cliente_id&&cliPor(c.cliente_id),p=c&&waPedido(c);
  const ped=p?waPedProd(p):'',ent=p&&p.entrega_prevista?fd(p.entrega_prevista):'';
  const ab=cli?S.fin.filter(f=>f.tipo==='receber'&&f.cliente_id===cli.id&&aberto(f)&&f.vencimento).sort((a,b)=>a.vencimento.localeCompare(b.vencimento)):[];
  const x=nome==='aguiar_conta_vencida'?ab.find(f=>f.vencimento<hoje()):ab.find(f=>f.vencimento>=hoje());
  const vp=p&&+p.total?brl(p.total):'';
  if(nome==='aguiar_pedido_confirmado')return[ped,vp,ent];
  if(nome==='aguiar_aguardando_pagamento')return[ped,vp];
  if(/item_em_falta|nota_fiscal/.test(nome))return[ped];
  if(/entrega/.test(nome))return[ped,nome==='aguiar_entrega'?ent:''];
  if(/cobranca|vencida/.test(nome))return x?[brl(x.valor),fd(x.vencimento)]:[];
  if(nome==='aguiar_visita_rota')return[cli?waQdVis(waProxRota(cli)):''];
  return[]}
// Pediu para não receber promoção: só avisos (e "retomar o atendimento"). O servidor também recusa.
const waSemP=(c,m)=>!!(c&&c.sem_promo_em)&&waCat(m)!=='UTILITY'&&m.nome!=='aguiar_retorno';
// ag={quando,cancela}: em vez de enviar, agenda. pre={nome,vars,ok}: já abre nesta mensagem, preenchida; ok() depois de enviar
async function waModelo(c,telefone,nome,ag,pre){
  const nomeC=c?waNome(c):(nome||'');
  if(!WA.mods||WA.mods.some(m=>m.status==='PENDING')){try{await waMods()}catch(e){toast(e.message||String(e),7000);return}}
  const M=WA.mods.filter(m=>m.status==='APPROVED'&&m.texto);
  if(!M.length){toast(WA.mods.some(m=>m.status==='PENDING')?'As mensagens ainda estão em análise na Meta. Tente de novo mais tarde.':'Nenhuma mensagem aprovada. Crie em Configurações, "Mensagens prontas".',7000);return}
  const quem=c?esc(nomeC)+' · '+esc(waTel(c.telefone)):(nomeC?esc(nomeC)+' · ':'')+esc(waTel(telefone));
  const nv=t=>Math.max(0,...[...String(t).matchAll(/\{\{(\d+)\}\}/g)].map(x=>+x[1]));
  const auto=m=>pre&&pre.nome===m.nome?pre.vars:[nomeC,...waModAuto(m.nome,c)];
  let k=M.some(m=>waCat(m)==='UTILITY')?'UTILITY':'MARKETING';
  // Passo 1: escolher, já lendo a mensagem inteira com os dados deste cliente
  const lista=()=>{
    abrirDlg(`${cab('Escolha a mensagem',quem)}<div class="in">${ag?`<div class="warn" style="margin:0 0 12px">Vai sair <b>${esc(waQuando(ag.quando))}</b>. Nesse horário só dá para mandar mensagem pronta, que é paga.</div>`:c&&waJanela(c)?`<div class="warn" style="margin:0 0 12px">Este cliente escreveu há menos de 24 h: você pode <b>responder de graça</b> na caixa da conversa. As mensagens daqui são pagas.</div>`:''}
      ${waAbas(M,k)}
      ${k==='MARKETING'&&c&&c.sem_promo_em?'<div class="warn" style="margin:0 0 12px"><b>Este cliente pediu para não receber promoções.</b> Use um aviso, ou responda quando ele escrever.</div>':''}
      ${waSecoes(M,k).map(([t,g])=>`<h3 class="wm-s">${t}</h3><div class="wm-l">${g.map(m=>`<article class="wm-c"><b class="wm-t">${esc(waModNome(m.nome))}</b>${waModBal(m,auto(m))}<button class="btn sm pri" type="button" ${waSemP(c,m)?'disabled ':''}data-wm="${M.indexOf(m)}" aria-label="Usar: ${esc(waModNome(m.nome))}">Usar esta</button></article>`).join('')}</div>`).join('')||'<p class="sub">Nenhuma mensagem aprovada neste grupo.</p>'}
      <p class="note"><em class="wm-f">amarelo</em> é o que você preenche no próximo passo. Nada é enviado antes de você confirmar.</p></div>`);
    $('dlg').querySelectorAll('[data-wk]').forEach(b=>b.onclick=()=>{k=b.dataset.wk;lista();const n=$('dlg').querySelector(`[data-wk="${k}"]`);if(n)n.focus()});
    $('dlg').querySelectorAll('[data-wm]').forEach(b=>b.onclick=()=>montar(M[+b.dataset.wm]))};
  // Passo 2: preencher o que falta, conferir e enviar
  const prods=S.prod.filter(p=>p.ativo).map(p=>waProdNome(p.nome)).sort((a,b)=>a.localeCompare(b)).map(x=>`<option>${esc(x)}</option>`).join('');
  const montar=m=>{const n=nv(m.texto),au=auto(m),vs=()=>Array.from({length:n},(_,i)=>val('waV'+i));
    abrirDlg(`${cab(waModNome(m.nome),quem)}<div class="in"><button class="btn sm" id="waMVol" type="button"><i class="ti ti-arrow-left" aria-hidden="true"></i>Escolher outra</button>
      ${Array.from({length:n},(_,i)=>`<label for="waV${i}">${esc(waModRot(m,i))}</label><input id="waV${i}" value="${esc(au[i]||'')}" autocomplete="off">${/^Produto/.test(waModRot(m,i))?`<select class="wm-ps" data-ps="${i}" aria-label="Escolher da lista: ${esc(waModRot(m,i))}"><option value="">${waModPed(m,i)?'+ Pôr um produto da lista':'Escolher da lista'}</option>${prods}</select>`:''}`).join('')}
      <label>O cliente vai receber assim</label><div id="waMP"></div>
      <p class="note" id="waMC">${waCat(m)==='UTILITY'?'Aviso':'Promoção'}: custa <b>${waCent(waCat(m))}</b>, só se o cliente receber.</p>
      <div class="row" style="margin-top:12px"><button class="btn pri" id="waMOk" type="button"><i class="ti ti-${ag?'calendar-clock':'send'}" aria-hidden="true"></i>${ag?'Agendar para '+esc(waQuando(ag.quando)):'Enviar'} por ${waCent(waCat(m))}</button></div></div>`);
    $('dlg').scrollTop=0;
    const prev=()=>{$('waMP').innerHTML=waModBal(m,vs())};prev();
    // Na lista: em "Produto do pedido" vai somando; nos outros, troca
    $('dlg').querySelectorAll('[data-ps]').forEach(x=>{const i=+x.dataset.ps,c1=$('waV'+i);let l=c1.value?[c1.value]:[];
      x.onchange=()=>{const v=x.value;x.value='';if(!v)return;if(c1.value.trim()!==waJunta(l))l=c1.value.trim()?[c1.value.trim()]:[];l=waModPed(m,i)?(l.includes(v)?l:[...l,v]):[v];c1.value=waJunta(l);prev()}});
    for(let i=0;i<n;i++)$('waV'+i).oninput=prev;
    const vazio=au.slice(0,n).findIndex(x=>!x),iv=vazio>=0?vazio:(au.length<n?au.length:-1);if(iv>=0)$('waV'+iv).focus();
    $('waMVol').onclick=lista;
    $('waMOk').onclick=async()=>{const vars=vs().map((v,i)=>waModVal(m,i,v)),f=vars.findIndex(v=>!v);if(f>=0){toast('Preencha: '+waModRot(m,f).replace(/ \(.*/,'')+'.');$('waV'+f).focus();return}
      $('waMOk').disabled=true;
      if(ag){if(await waAgGrava(c,{quando:ag.quando,tipo:'modelo',texto:m.texto.replace(/\{\{(\d+)\}\}/g,(_,x)=>vars[x-1]),modelo:{nome:m.nome,idioma:m.idioma||'pt_BR',categoria:m.categoria,variaveis:vars},cancela_se_responder:!!ag.cancela},ag.id))fechar();else $('waMOk').disabled=false;return}
      try{await waFn({acao:'modelo',...(c?{conversa_id:c.id}:{telefone}),nome:m.nome,idioma:m.idioma||'pt_BR',categoria:m.categoria,variaveis:vars,previa:m.texto.replace(/\{\{(\d+)\}\}/g,(_,x)=>vars[x-1])});if(pre&&pre.nome===m.nome&&pre.ok)await pre.ok();fechar();toast('Mensagem enviada. Quando o cliente responder, a conversa abre de novo.');await waCarregar();if(!c){const x=WA.conv.find(y=>y.telefone.slice(-8)===tel(telefone).slice(-8));if(x)WA.sel=x.id}vAtend()}
      catch(e){toast(e.message||String(e),7000);if($('waMOk'))$('waMOk').disabled=false}}};
  const pm=pre&&M.find(m=>m.nome===pre.nome);
  if(pre&&!pm){const s=(WA.mods.find(m=>m.nome===pre.nome)||{}).status,para=s!=='REJECTED'&&pre.nome==='aguiar_visita_rota';if(para&&$('dlg').open)fechar();toast('A mensagem "'+waModNome(pre.nome)+'" '+(s==='PENDING'?'ainda está em análise na Meta. Tente mais tarde.':s?'não está aprovada agora na Meta. Escolha outra.':'ainda não foi criada na Meta. Vá em Ajustes, "Mensagens prontas", e toque em Criar.'),8000);if(para)return}
  pm?montar(pm):lista();
}
// ================= PARA CHAMAR (28/12): três listas de quem vale a pena chamar hoje =================
// 1) pedido do site parado sem pagar; 2) rota passando no bairro nos próximos dias; 3) hora de repor o estoque.
// Nada sai sozinho: cada mensagem é confirmada, com o preço na tela. Quem pediu "não quero promoção" sai das listas 2 e 3.
// Quem já foi chamado (wa_chamadas) só volta depois de alguns dias.
const WA_CH={pedido:{t:'Pedido parado',i:'ti-shopping-cart-pause',d:'Fez o pedido no site e não pagou. É quem está mais perto de comprar.',v:'Nenhum pedido parado no site.',volta:3},
  rota:{t:'Rota no bairro',i:'ti-truck-delivery',d:'O Vlamir passa no bairro nos próximos dias. A mensagem avisa da visita e pede para o cliente esperar. O site é opcional, para quem quiser adiantar.',v:'Nenhum cliente com celular nas rotas dos próximos dias.',volta:12},
  repor:{t:'Hora de repor',i:'ti-refresh',d:'Já passou do tempo em que o cliente costuma comprar de novo.',v:'Ninguém passou da hora de repor.',volta:20}};
const WA_DS=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
const waSite='https://aguiardistribuicao.com.br/loja/';
// Celular do cadastro no formato do WhatsApp. Às vezes há dois números no campo, ou falta o nono dígito: pega o primeiro celular.
function waCel(t){for(const p of String(t||'').split(/[\/,;|]| e | ou /).concat(String(t||''))){let d=p.replace(/\D/g,'').replace(/^0+/,'');if(d.startsWith('55')&&d.length>=12)d=d.slice(2);
    if(d.length>=20)d=d.slice(0,d[2]==='9'&&d.length>=21?11:10);
    if(d.length===10&&/[6-9]/.test(d[2]))d=d.slice(0,2)+'9'+d.slice(2);
    if(/^[1-9]\d9\d{8}$/.test(d))return'55'+d}
  return''}
const waConvTel=t=>{const f=tel(t).slice(-8);return f.length===8?WA.conv.find(c=>c.telefone.slice(-8)===f)||null:null};
const waLivre=iso=>{const w=dowI(iso);return w===0||w===6||!!semTrab(iso)};
// Próxima passagem da rota (a partir de amanhã): mesma conta de rota_proxima, no banco
function waProxRota(c){const t=rotN();if(!t)return'';const r=regiaoCli(c,t.regioes);if(!r||r.tipo!=='semana')return'';
  const sem=((altCli(r,c)||{}).semanas)||r.semanas||[];let d=addDias(hoje(),1);if(d<t.inicio)d=t.inicio;
  for(let i=0;i<7*(+t.semanas||2)+1;i++,d=addDias(d,1))if(dowI(d)===r.dia&&!waLivre(d)&&sem.includes(semRot(d)))return d;return''}
// Dia da visita como aparece na mensagem: "amanhã, segunda-feira, 28/12"
const waQdVis=d=>d?(d===addDias(hoje(),1)?'amanhã, ':'')+WA_DS[dowI(d)]+', '+fdc(d):'';
// De quanto em quanto tempo compra: o meio dos intervalos (3 compras ou mais). Com menos histórico, 30 dias.
function waRitmo(datas){const ds=[...new Set(datas||[])].sort();
  if(ds.length<3)return{n:30,sabe:false};const iv=ds.slice(1).map((d,i)=>diasEntre(ds[i],d)).sort((a,b)=>a-b);return{n:Math.max(10,iv[Math.floor(iv.length/2)]),sabe:true}}
const waJaCh=(tipo,alvo)=>WA.cham.some(x=>x.tipo===tipo&&x.alvo===String(alvo)&&Date.now()-Date.parse(x.em)<WA_CH[tipo].volta*864e5);
const waTelPed=p=>waCel(p.contato&&p.contato.tel);
// Pedido do site sem pagamento. Se a pessoa já pagou ou fechou outro pedido depois, este não conta.
function waParados(){const l=S.ped.filter(p=>p.origem==='site'&&p.status==='orcamento'&&p.pag_status==='aguardando'&&p.contato);
  const f8=p=>tel(p.contato&&p.contato.tel).slice(-8),mais=(a,b)=>String(a.criado_em||a.data)>String(b.criado_em||b.data);
  return l.filter(p=>!S.ped.some(o=>o!==p&&mais(o,p)&&(vendaOk(o)||o.pag_status==='pago'||l.includes(o))&&((p.cliente_id&&o.cliente_id===p.cliente_id)||(f8(p).length===8&&f8(o)===f8(p)))))}
const waIdade=p=>Date.now()-Date.parse(p.criado_em||p.data+'T12:00');
const waParado=c=>c?waParados().find(p=>waIdade(p)<15*864e5&&((c.cliente_id&&p.cliente_id===c.cliente_id)||tel(p.contato.tel).slice(-8)===c.telefone.slice(-8)))||null:null;
const waTxPagar=p=>`O seu pedido${waPedProd(p)?' de '+waPedProd(p):''} ficou esperando o pagamento (${brl(p.total)}). Para pagar no Pix ou no cartão, é só tocar aqui: ${waSite}?pagar=${p.codigo}`;
function waChLista(){const h=hoje(),lim=addDias(h,3),out={pedido:[],rota:[],repor:[],semCel:0,semProm:0};
  waParados().filter(p=>waIdade(p)>2*36e5&&waIdade(p)<15*864e5&&!waJaCh('pedido',p.id)).forEach(p=>{const t=waTelPed(p);if(!t)return;
    const nome=(p.cliente_id&&cliPor(p.cliente_id)||{}).nome||p.contato.nome,pr=waPedProd(p),dd=Math.floor(waIdade(p)/864e5);
    out.pedido.push({k:'pedido',id:p.id,nome,tel:t,conv:waConvTel(t),por:`${esc(pr||'Pedido do site')} · <b>${brl(p.total)}</b>`,qd:dd?`parado há ${dd} dia${dd>1?'s':''}`:`parado há ${Math.floor(waIdade(p)/36e5)} horas`,
      mod:'aguiar_aguardando_pagamento',vars:[nome,pr,brl(p.total)],txt:`Olá, ${nome}! Aqui é da Aguiar Representações. ${waTxPagar(p)}\n\nSe teve algum problema para pagar, me avise por aqui.`,ord:-waIdade(p)})});
  const comp={};S.ped.forEach(p=>{if(p.cliente_id&&vendaOk(p))(comp[p.cliente_id]=comp[p.cliente_id]||[]).push(String(p.data).slice(0,10))});
  const ja=new Set(out.pedido.map(x=>x.tel)); // o mesmo celular em dois cadastros aparece uma vez só
  const vivo=new Set(S.ped.filter(p=>p.status==='confirmado'||(p.status==='orcamento'&&p.origem==='site'&&waIdade(p)<15*864e5)).map(p=>p.cliente_id).filter(Boolean));
  S.cli.filter(c=>c.status!=='inativo'&&!vivo.has(c.id)).forEach(c=>{const px=waProxRota(c),noB=px&&px<=lim,d=diasSem(c),rt=waRitmo(comp[c.id]),rep=d!=null&&d>=rt.n;if(!noB&&!rep)return;
    const t=waCel(c.tel);if(!t){out.semCel++;return}const cv=waConvTel(t);if(cv&&cv.sem_promo_em){out.semProm++;return}if(ja.has(t))return;ja.add(t);
    const qd=px?WA_DS[dowI(px)]+', '+fdc(px):'',b={id:c.id,nome:c.nome,bairro:c.bairro,tel:t,conv:cv};
    if(noB){if(!waJaCh('rota',c.id))out.rota.push({...b,k:'rota',por:`A rota passa <b>${px===addDias(h,1)?'amanhã':qd}</b>`,qd:d==null?'nunca comprou':d<=0?'comprou hoje':`comprou há ${d} dia${d>1?'s':''}`,mod:'aguiar_visita_rota',vars:[c.nome,waQdVis(px)],
      txt:`Olá, ${c.nome}! Aqui é da Aguiar Representações. O seu comércio está na nossa rota: ${waQdVis(px)}, estaremos passando aí para fazer a visita. 🚚\n\nNão compre doces e biscoitos em outro lugar, espere a gente! 😊\n\nSe quiser adiantar, também pode fazer o pedido pelo nosso site (${waSite}), e levamos nessa mesma visita. É só se preferir: passamos aí de qualquer forma.`,ord:px+String(999-Math.min(d==null?0:d,999)).padStart(3,'0')});return}
    if(waJaCh('repor',c.id)||waJaCh('rota',c.id))return;const some=d>90;
    out.repor.push({...b,k:'repor',por:some?`<b>Sumiu</b>: ${d} dias sem comprar`:`Última compra há <b>${d} dias</b>`,qd:(rt.sabe?`costuma comprar a cada ${rt.n} dias`:'ainda sem ritmo conhecido')+(px?` · rota ${fdc(px)}`:''),mod:some?'aguiar_saudade':'aguiar_reposicao',vars:[c.nome],
      txt:`Olá, ${c.nome}! Aqui é da Aguiar Representações. Como está o seu estoque de doces e biscoitos? Se precisar repor, é só fazer o pedido no nosso site: ${waSite}`,ord:-(d/rt.n)})});
  ['pedido','rota','repor'].forEach(k=>out[k].sort((a,b)=>a.ord<b.ord?-1:a.ord>b.ord?1:0));out.pedido.reverse();return out}
async function waChAnota(x,como){const em=new Date().toISOString();
  if(!DEMO)await sql(ins('wa_chamadas',{tipo:x.k,alvo:String(x.id),como,por:await waEu()}));
  WA.cham.push({tipo:x.k,alvo:String(x.id),como,em})}
function waChamar(aba){const l=waChLista(),R=waCfg().pagos,usou=(WA.uso&&WA.uso.modelo)||0,rest=Math.max(0,(+R.limite||0)-usou);
  if(aba)WA.chAba=aba;if(!WA_CH[WA.chAba])WA.chAba=['pedido','rota','repor'].find(k=>l[k].length)||'pedido';
  const k=WA.chAba,G=WA_CH[k],ls=l[k],cat=k==='pedido'?'UTILITY':'MARKETING';
  abrirDlg(`${cab('Para chamar','Nada sai sozinho: você escolhe cada cliente.')}<div class="in">
    <div class="wm-abas wa-cha" role="group" aria-label="Motivo">${Object.entries(WA_CH).map(([c,g])=>`<button type="button" class="wm-aba" data-ck="${c}" aria-pressed="${c===k}"><span><i class="ti ${g.i}" aria-hidden="true"></i>${g.t}</span><b>${l[c].length}</b></button>`).join('')}</div>
    <p class="note wm-d">${G.d}</p>
    <div class="wa-chl">${ls.slice(0,60).map((x,i)=>`<article class="wa-ch"><div class="wa-cht"><b>${esc(x.nome)}</b>${x.bairro?` <small>${esc(x.bairro)}</small>`:''}<span>${x.por}</span><small>${esc(x.qd)}</small></div>
      <div class="wa-chb">${x.conv&&waJanela(x.conv)?`<button class="btn sm pri" type="button" data-cg="${i}"><i class="ti ti-message" aria-hidden="true"></i>Escrever · grátis</button>`:`${R.ligado?`<button class="btn sm pri" type="button" data-cp="${i}" ${rest?'':'disabled'}><i class="ti ti-send" aria-hidden="true"></i>${k==='pedido'?'Aviso':k==='rota'?'Avisar visita':'Promoção'} · ${waCent(cat)}</button>`:''}`}<button class="btn sm" type="button" data-cx="${i}" aria-label="Tirar ${esc(x.nome)} da lista">Tirar</button></div></article>`).join('')||`<p class="sub">${G.v}</p>`}</div>
    ${ls.length>60?`<p class="note">Mostrando os 60 primeiros de ${ls.length}.</p>`:''}
    <p class="note">${R.ligado?`Mensagens pagas: restam <b>${rest}</b> de ${+R.limite||0} neste mês. `:'As mensagens pagas estão desligadas: só dá para escrever a quem falou com a Aguiar nas últimas 24 h. '}Quem você chama ou tira só volta para esta lista depois de ${G.volta} dias.${k!=='pedido'&&l.semCel?` <b>${l.semCel} cliente${l.semCel>1?'s':''}</b> entraria${l.semCel>1?'m':''} aqui, mas o cadastro está sem celular.`:''}${k!=='pedido'&&l.semProm?` ${l.semProm} pedi${l.semProm>1?'ram':'u'} para não receber promoção.`:''}</p></div>`);
  const D=$('dlg'),liga=(a,f)=>D.querySelectorAll(`[data-${a}]`).forEach(b=>b.onclick=()=>f(ls[+b.dataset[a]],b));
  D.querySelectorAll('[data-ck]').forEach(b=>b.onclick=()=>{waChamar(b.dataset.ck);const n=$('dlg').querySelector(`[data-ck="${WA.chAba}"]`);if(n)n.focus()});
  const fim=async(x,como,msg)=>{try{await waChAnota(x,como);waRender();if(msg)toast(msg)}catch(e){toast(errMsg(e),6000)}};
  liga('cp',x=>waModelo(x.conv,x.tel,x.nome,null,{nome:x.mod,vars:x.vars,ok:()=>fim(x,'pago')}));
  liga('cg',async x=>{fechar();WA.modo='lista';waRender();await waAbrir(x.conv.id);const t=$('waTxt');if(t&&!t.disabled){t.value=x.txt;t.cresce();t.focus()}
    // só conta como chamado depois de enviar
    WA.chEnv={id:x.conv.id,x}});
  liga('cx',(x,b)=>{b.disabled=true;fim(x,'tirado','Tirado da lista.').then(()=>waChamar())})}
async function waPromo(c){const para=!c.sem_promo_em;
  if(!confirm(para?'Parar de mandar promoções para este cliente? Os avisos de pedido, entrega e conta continuam.':'Este cliente pediu para voltar a receber promoções?'))return;
  const v=para?new Date().toISOString():null;
  try{if(DEMO)Object.assign(waDemoDados.conv.find(x=>x.id===c.id)||c,{sem_promo_em:v});else await sql(upd('wa_conversas',c.id,{sem_promo_em:v}));
    await waCarregar();waRender();waChatAtual();toast(para?'Combinado: sem promoções para este cliente.':'Pronto: ele pode voltar a receber promoções.')}catch(e){toast(errMsg(e),6000)}}
function waNova(){
  abrirDlg(`${cab('Nova conversa','Começa sempre com um aviso ou uma promoção pronta: a Meta não deixa a empresa puxar conversa com texto livre.')}<div class="in">
    <label for="waNC">Cliente</label><input id="waNC" list="dlCli" placeholder="Digite o nome ou o código" autocomplete="off">
    <label for="waNT">ou número com DDD</label><input id="waNT" inputmode="tel" placeholder="79 99999-9999">
    <div class="row" style="margin-top:12px"><button class="btn pri" id="waNOk">Continuar</button></div></div>`);
  $('waNC').oninput=()=>{const v=val('waNC');const cl=S.cli.find(x=>v.startsWith(x.nome)&&x.tel);if(cl)$('waNT').value=cl.tel};
  $('waNOk').onclick=()=>{let t=tel(val('waNT'));if(t.length<10){toast('Digite o número com DDD.');return}if(!t.startsWith('55'))t='55'+t;
    const ja=WA.conv.find(c=>c.telefone===t||c.telefone.slice(-8)===t.slice(-8));if(ja){fechar();WA.sel=ja.id;vAtend().then(()=>waAbrir(ja.id));return}
    if(waCfg().pagos.ligado)waModelo(null,t,val('waNC').split(' · ')[0]);else toast(waSemPago,8000)};
}
const waSemPago='Este cliente não escreveu para a Aguiar nas últimas 24 h, e as mensagens pagas estão desligadas. Ligue em Ajustes, "Custo", ou espere ele escrever.';
// Abre a conversa do cliente no número da Aguiar (CRM 53, 27/12): vem da ficha, das cobranças e do app Rota.
// o.x = texto pronto (dentro das 24 h fica na caixa, sem enviar); o.m e o.v = aviso da Meta e os dados dele (fora das 24 h); o.p = pedido; o.nota = mandar o PDF; o.ok = depois de enviado
async function waFalar(telefone,nome,o={}){
  let t=waCel(telefone),n=tel(telefone);if(!t&&n.length>=10)t=n.startsWith('55')&&n.length>=12?n:'55'+n.replace(/^0+/,'');
  if(!t){toast('O telefone deste cadastro está incompleto. Corrija com o DDD na ficha.',6000);return}
  if($('dlg').open)fechar();WA.falOk=null;irPara('atend');
  for(let i=0;i<60&&!(WA.ok!==null&&$('waLista'));i++)await new Promise(r=>setTimeout(r,250));
  if(!WA.ok||!$('waLista')){toast('Não consegui abrir as conversas agora. Confira a internet e tente de novo.',6000);return}
  try{await waCarregar(true)}catch(e){toast(errMsg(e),6000);return}
  if(view!=='atend')return;
  const p=o.p&&S.ped.find(x=>x.id===o.p),v=o.v&&o.v.map(x=>x==='@pedido'?(p?waPedProd(p):''):x),ig=WA.conv.filter(c=>c.telefone.slice(-8)===t.slice(-8)),c=ig.find(x=>x.telefone.slice(2,4)===t.slice(2,4));
  const pre=o.m?{nome:o.m,vars:v||[nome],ok:o.nota?undefined:o.ok}:undefined;
  if(c){await waAbrir(c.id);if(WA.sel!==c.id||view!=='atend')return;const a=WA.conv.find(x=>x.id===c.id)||c;
    if(waJanela(a)){
      if(o.nota)return waFalarNota(a,o.p);
      const T=$('waTxt');if(o.x&&T&&!T.disabled){if(!T.value.trim())T.value=o.x;T.cresce();T.focus();if(o.ok)WA.falOk={id:a.id,f:o.ok,em:Date.now()}}return}
    if(pre&&waCfg().pagos.ligado)waModelo(a,null,null,null,pre);else if(o.m||o.x||o.nota)toast(waCfg().pagos.ligado?'Passou de 24 h sem o cliente escrever: use "Aviso ou promoção".':waSemPago,8000);
    return}
  if(waCfg().pagos.ligado)waModelo(null,t,nome,null,pre);else toast(waSemPago,8000)}
// Nota fiscal vinda da Rota: abre o PDF para conferir; só depois de enviado a venda vira "Enviada"
async function waFalarNota(c,id){try{if(!nfSb())return;const x=await one(`select nf_arquivo,nf_numero,data,total from crm_pedidos where id=${L(id)}`);if(!x||!x.nf_arquivo)throw new Error('Esta venda ainda não tem o PDF da nota guardado.');
    const{data,error}=await sb.storage.from('notas').download(x.nf_arquivo);if(error)throw error;const pdf=/\.pdf$/i.test(x.nf_arquivo);
    const f=new File([data],'nota-fiscal'+(x.nf_numero?'-'+x.nf_numero.replace(/[^\w-]/g,''):'')+(pdf?'.pdf':'.jpg'),{type:pdf?'application/pdf':data.type||'image/jpeg'}),arq=pdf?f:await waReduz(f);
    if(WA.sel!==c.id||view!=='atend')return;
    waConfere(c,arq,`Olá! Segue a nota fiscal${x.nf_numero?' nº '+x.nf_numero:''} da compra de ${fd(String(x.data).slice(0,10))} com a Aguiar Representações. Valor: ${brl(x.total)}. Obrigado!`,async()=>{await sql(`update crm_pedidos set nf_status='enviada',nf_enviada_em=now() where id=${L(id)} and nf_status in ('pendente','emitida','enviada')`);await carregar(['ped'])})
  }catch(e){toast(errMsg(e),7000)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-zap]');if(!b)return;e.preventDefault();e.stopPropagation();const n=b.dataset.zn;waFalar(b.dataset.zap,n,b.dataset.zm?{m:b.dataset.zm,v:[n]}:{})},true);
// Pedido de conversa que chegou pelo endereço (#zap=...), vindo da Rota
function zapEntra(){const o=zapUrl;zapUrl=null;if(o&&o.t)waFalar(o.t,o.n,o)}
function waBoxCfg(){const b=$('waCfgBox');if(!b)return;const st=WA.st||{};const url=(window.AGUIAR_CONFIG&&window.AGUIAR_CONFIG.supabaseUrl||'https://'+PID+'.supabase.co')+'/functions/v1/whatsapp';
  const it=(k,l)=>`<li><span>${l}</span>${st[k]?'<span class="tag ok">salvo</span>':'<span class="tag bad">falta</span>'}</li>`;
  b.innerHTML=`<div data-cs="conexao"><h3>Ligar o WhatsApp</h3>${DEMO?'<p class="sub">Modo de exemplo.</p>':''}
    <ul class="mlist">${it('token','Token permanente da Meta')}${it('phone_id','ID do número de telefone')}${it('waba_id','ID da conta do WhatsApp Business')}${it('app_secret','Chave secreta do app')}${it('verify_token','Senha do webhook')}</ul>
    <p class="note">Endereço do webhook (colar no app da Meta, em WhatsApp, Configuração):<br><code style="word-break:break-all">${esc(url)}</code> <button class="btn sm" id="waCopia" type="button">Copiar</button></p>
    ${sb?`<details${st.token?'':' open'}><summary class="lnk" style="margin:6px 0">${st.token?'Trocar os dados de acesso':'Salvar os dados de acesso'}</summary>
      <p class="note">Tudo vai direto para o cofre do banco e não aparece mais aqui. Deixe em branco o que não quer trocar.</p>
      <label for="waKTok">Token permanente</label><input id="waKTok" type="password" autocomplete="new-password" spellcheck="false">
      <div class="f2"><div><label for="waKPh">ID do número</label><input id="waKPh" inputmode="numeric" autocomplete="off"></div><div><label for="waKWa">ID da conta (WABA)</label><input id="waKWa" inputmode="numeric" autocomplete="off"></div></div>
      <label for="waKSec">Chave secreta do app (App Secret)</label><input id="waKSec" type="password" autocomplete="new-password" spellcheck="false">
      <label for="waKVer">Senha do webhook (Verify token)</label><div class="row" style="gap:6px"><input id="waKVer" autocomplete="off" style="flex:1"><button class="btn sm" id="waKGer" type="button">Gerar</button></div>
      <div class="row" style="margin-top:12px;gap:8px"><button class="btn pri" id="waKOk" type="button">Salvar no cofre</button><button class="btn" id="waKTes" type="button"${st.token?'':' disabled'}>Testar conexão</button></div></details>`
    :`<p class="note">Para salvar o token da Meta, abra o CRM pelo app próprio (aguiardistribuicao.com.br/crm). Por aqui ele passaria pelo chat.</p>`}</div>
    <div data-cs="custo"><h3>Custo deste mês</h3>
    <ul class="mlist"><li><span>Respostas (grátis até 1.000)</span><b>${(WA.uso&&WA.uso.servico)||0} de 1.000</b></li><li><span>Mensagens pagas (avisos e promoções)</span><b>${(WA.uso&&WA.uso.modelo)||0}${waCfg().pagos.ligado?' de '+(+waCfg().pagos.limite||0):''} · cerca de ${brl(waGasto())}</b></li></ul>
    <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="waPag" style="width:auto;min-height:0" ${waCfg().pagos.ligado?'checked':''}> Permitir mensagens pagas (puxar conversa fora das 24 h)</label>
    <div id="waPagL" ${waCfg().pagos.ligado?'':'hidden'}><label for="waPagN">Limite por mês</label><input id="waPagN" inputmode="numeric" value="${esc(waCfg().pagos.limite||30)}" style="max-width:120px"><p class="note">Cada aviso (entrega, cobrança) custa R$ 0,035 e cada promoção R$ 0,32. Com 30 por mês, o máximo é R$ 9,65. Passou do limite, o CRM não deixa enviar.</p></div>
    <div class="row" style="margin-top:8px"><button class="btn sm" id="waPagOk" type="button">Salvar</button></div>
    <p class="note">Desligado = custo zero: o CRM responde quem chamou e, só dá para escrever a quem falou com a Aguiar nas últimas 24 h.</p></div>
    <div data-cs="robo"><h3>Pré-atendimento automático (robô)</h3>
    <p class="note">Quando alguém manda mensagem, o WhatsApp da Aguiar responde sozinho, a qualquer hora: boas-vindas, o <a href="https://aguiardistribuicao.com.br/loja/catalogo-aguiar.pdf" target="_blank" rel="noopener">catálogo em PDF</a> (sem preços, com o link do site) e os botões <b>Comprar no site</b>, <b>Dia da entrega</b> e <b>Falar com atendente</b>. Uma vez por dia por cliente. Ele para quando o cliente pede atendente ou quando você responde por aqui. Sem custo.</p>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="waRobo" style="width:auto;min-height:0" ${waCfg().robo.ligado===false?'':'checked'}> Robô ligado</label>
    <div class="row" style="margin-top:8px"><button class="btn sm" id="waRoboOk" type="button">Salvar</button></div></div>
    <div data-cs="catalogo">${sb||DEMO?`<h3>Catálogo no WhatsApp (vitrine)</h3>
    <p class="note">Mostra os produtos do Gerenciador de Comércio no perfil da Aguiar, com o carrinho desligado (a compra é no site).</p>
    <div id="waCatSt" class="sub" style="margin-bottom:6px;white-space:normal;overflow-wrap:anywhere"></div>
    <div class="row" style="gap:8px"><button class="btn sm pri" id="waCatOn" type="button"${st.token||DEMO?'':' disabled'}><i class="ti ti-building-store" aria-hidden="true"></i>Mostrar o catálogo no WhatsApp</button><button class="btn sm" id="waCatVer" type="button"${st.token||DEMO?'':' disabled'}>Conferir</button></div>`:''}
    <p class="note"><i class="ti ti-printer" aria-hidden="true"></i> Para imprimir e mostrar ao cliente: <a href="https://aguiardistribuicao.com.br/loja/catalogo-aguiar-impressao.pdf" target="_blank" rel="noopener">catálogo para impressão (PDF)</a>, com um QR Code em cada produto.</p></div>`;waCfgMostra();
  $('waPag').onchange=()=>{$('waPagL').hidden=!$('waPag').checked};
  const catSt=async ligar=>{const el=$('waCatSt');if(!el)return;
    if(DEMO){el.innerHTML='Modo de exemplo: <span class="tag ok">catálogo visível</span><span class="tag">carrinho desligado</span><div style="margin-top:8px"><b>15 produtos no catálogo:</b> <span class="tag ok">1 aprovado</span><span class="tag" style="color:var(--warn)">14 em análise pela Meta</span></div>';return}
    el.textContent=ligar?'Ligando…':'Conferindo…';
    try{const r=await waFn({acao:'catalogo',ligar});const cs=Array.isArray(r.catalogos)?r.catalogos:[];
      el.innerHTML=(r.visivel?'<span class="tag ok">catálogo visível</span>':'<span class="tag bad">catálogo escondido</span>')+(r.carrinho?'<span class="tag bad">carrinho ligado</span>':'<span class="tag">carrinho desligado</span>')
        +(r.catalogos==null?'':cs.length?' Conectado: '+cs.map(k=>esc(k.name||k.id)+(k.product_count!=null?' ('+k.product_count+' produtos)':'')).join(', '):' <span class="tag bad">nenhum catálogo conectado à conta</span>'+(r.catalogos&&r.catalogos.erro?' '+esc(r.catalogos.erro):''));
      const ps=Array.isArray(r.produtos)?r.produtos:null;
      if(ps){const g=x=>{const a=String(x.analise||'').toLowerCase();return a==='approved'?'ok':a==='rejected'?'bad':'esp'};
        const ok=ps.filter(x=>g(x)==='ok'),esp=ps.filter(x=>g(x)==='esp'),bad=ps.filter(x=>g(x)==='bad');
        el.innerHTML+=`<div style="margin-top:8px"><b>${ps.length} produtos no catálogo:</b> <span class="tag ok">${ok.length} aprovados (aparecem no WhatsApp)</span>${esp.length?`<span class="tag" style="color:var(--warn)">${esp.length} em análise pela Meta</span>`:''}${bad.length?`<span class="tag bad">${bad.length} reprovados</span>`:''}</div>
          <ul class="mlist" style="margin-top:6px">${ps.map(x=>{const k=g(x);return`<li><span>${esc(x.nome||x.id)}${x.erros&&x.erros.length?`<br><small style="color:var(--bad)">${esc(x.erros.join(' · '))}</small>`:''}</span>${k==='ok'?'<span class="tag ok">aprovado</span>':k==='bad'?'<span class="tag bad">reprovado</span>':'<span class="tag" style="color:var(--warn)">em análise</span>'}</li>`}).join('')}</ul>
          ${esp.length?'<p class="note">"Em análise": a Meta confere cada produto antes de mostrar no WhatsApp (costuma levar de algumas horas até 1 ou 2 dias). Não precisa fazer nada: eles vão aparecendo sozinhos.</p>':''}${bad.length?'<p class="note">Reprovado: veja o motivo e corrija no Gerenciador de Comércio (Commerce Manager) da Meta, em Catálogo › Itens, ou peça ajuda ao Claude.</p>':''}`}
      else if(r.produtos&&r.produtos.erro)el.innerHTML+=' <span class="tag bad">não consegui ler os produtos: '+esc(r.produtos.erro)+'</span>';
      if(ligar)toast(r.visivel?'Pronto: catálogo visível no WhatsApp. No celular do cliente pode levar algumas horas para aparecer.':'A Meta não deixou ligar. Veja o aviso no quadro.',6000)}
    catch(e){el.innerHTML='<span class="tag bad" style="white-space:normal;height:auto;display:inline-block">'+esc(e.message||String(e))+'</span>'}};
  if($('waCatOn'))$('waCatOn').onclick=()=>catSt(true);
  if($('waCatVer'))$('waCatVer').onclick=()=>catSt(false);
  $('waRoboOk').onclick=async()=>{const robo={ligado:$('waRobo').checked};
    if(DEMO){WA.cfg={...WA.cfg,robo};toast('Modo de exemplo: nada foi salvo.');return}
    try{await sql(`insert into config(id,data) values ('whatsapp',${J({robo})}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`);WA.cfg={...WA.cfg,robo};toast(robo.ligado?'Robô ligado: ele responde quem mandar mensagem.':'Robô desligado: as mensagens chegam só para a equipe.')}catch(e){toast(errMsg(e),6000)}};
  $('waPagOk').onclick=async()=>{const pagos={ligado:$('waPag').checked,limite:Math.max(0,Math.round(numIn($('waPagN').value)||0))};
    if(DEMO){WA.cfg={...WA.cfg,pagos};waBoxCfg();waChat();toast('Modo de exemplo: nada foi salvo.');return}
    try{await sql(`insert into config(id,data) values ('whatsapp',${J({pagos})}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`);WA.cfg={...WA.cfg,pagos};waBoxCfg();waChat();toast(pagos.ligado?'Mensagens pagas liberadas até '+pagos.limite+' por mês.':'Mensagens pagas desligadas: custo zero.')}catch(e){toast(errMsg(e),6000)}};
  $('waCopia').onclick=()=>navigator.clipboard.writeText(url).then(()=>toast('Endereço copiado.')).catch(()=>{});
  if(!sb)return;
  $('waKGer').onclick=()=>{const a=new Uint8Array(18);crypto.getRandomValues(a);$('waKVer').value='aguiar-'+[...a].map(x=>x.toString(36).padStart(2,'0')).join('').slice(0,24);toast('Copie esta senha: ela vai também no app da Meta.')};
  $('waKOk').onclick=async()=>{const cfg={token:val('waKTok'),phone_id:val('waKPh'),waba_id:val('waKWa'),app_secret:val('waKSec'),verify_token:val('waKVer')};
    if(!Object.values(cfg).some(Boolean)){toast('Preencha pelo menos um campo.');return}
    if(cfg.phone_id&&!/^\d{6,}$/.test(cfg.phone_id)){toast('O ID do número tem só dígitos.');return}
    $('waKOk').disabled=true;try{const{error}=await sb.rpc('whatsapp_salvar_config',{cfg});if(error)throw error;WA.st=null;await waCarregar();waBoxCfg();vAtend();toast('Salvo no cofre.')}catch(e){toast('Não foi possível salvar: '+String(e.message||e).slice(0,140),6000);$('waKOk').disabled=false}};
  $('waKTes').onclick=async()=>{$('waKTes').disabled=true;try{const r=await waFn({acao:'testar'});if(r.numero&&tel(r.numero)!==tel(waCfg().numero)){sql(`insert into config(id,data) values ('whatsapp',${J({numero:tel(r.numero)})}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`).then(()=>{WA.cfg={...WA.cfg,numero:tel(r.numero)}}).catch(()=>{})}toast('Conectado: '+(r.nome||'')+' '+(r.numero||'')+(r.qualidade?' · qualidade '+r.qualidade:''),7000)}catch(e){toast(e.message,7000)}$('waKTes').disabled=false};
}
function waBoxResp(){const b=$('waRespBox');if(!b)return;const R=waCfg(),P=R.pagos,on=!!P.ligado;
  const l=WA.mods||[],k=WA.modAba||'UTILITY';
  const falta=WA.mods?(WA.modFaltam||[]).length:0;
  const PR=waProntas();
  b.innerHTML=`<h3>Mensagens prontas</h3><p class="note">Textos, PDFs, áudios e fotos para responder rápido, sem custo. Na conversa, toque no raio ⚡ ou digite / e uma parte do nome. Valem para quem já está conversando (dentro das 24 h).</p>
    <button class="btn pri" id="waREd" type="button"><i class="ti ti-plus" aria-hidden="true"></i>Nova mensagem</button>
    <ul class="wz-pp">${PR.map((p,i)=>`<li><button type="button" data-pe="${esc(p.id)}" title="Mudar">${waProLin(p)}</button>${i?`<button type="button" class="wz-ib" data-ps="${esc(p.id)}" aria-label="Subir na lista" title="Subir na lista"><i class="ti ti-arrow-up" aria-hidden="true"></i></button>`:''}</li>`).join('')}</ul>
    <h3 style="margin-top:22px">Avisos e promoções (depois das 24 h)</h3>
    <p class="note">Quando passa de 24 h sem o cliente escrever, a Meta só deixa mandar uma destas mensagens prontas. Só cobra a que for entregue, e é a Meta que decide o que é aviso e o que é promoção.</p>
    <p class="note">${on?`<span class="tag ok">ligado</span> até ${+P.limite||0} por mês`:'<span class="tag">desligado</span>'}</p>
    ${WA.mods?(l.length?waAbas(l,k)+waSecoes(l,k).map(([t,g],i)=>`<details class="wm-q" ${i?'':'open'}><summary><b>${t}</b> <small>(${g.length})</small></summary>${g.map(m=>`<div class="wm-qi"><b>${esc(waModNome(m.nome))}</b> ${m.status==='APPROVED'?'':waModSt(m)}${waModBal(m)}${m.status==='REJECTED'&&m.motivo&&m.motivo!=='NONE'?`<small style="color:var(--bad)">Motivo da Meta: ${esc(m.motivo)}</small>`:''}</div>`).join('')}</details>`).join(''):'<p class="sub">Nenhuma mensagem criada ainda.</p>'):`<p class="sub" id="waModMsg">${sb||DEMO?'Conferindo os modelos na Meta…':'Abra o CRM pelo app próprio para ver os modelos.'}</p>`}
    ${sb||DEMO?`<div class="row" style="margin-top:10px;gap:8px">${!on||falta?`<button class="btn pri" id="waModCria" type="button">${on?`Criar os ${falta} que faltam`:'Criar modelos e ligar (até 30 por mês)'}</button>`:''}<button class="btn" id="waModVer" type="button">Atualizar situação</button>${WA.modSemB?`<button class="btn" id="waModBt" type="button">Pôr o botão "Não quero promoção" (${WA.modSemB})</button>`:''}</div>
    ${on?'':'<p class="note">Criar os modelos é grátis. Com 30 por mês, o gasto máximo é R$ 9,65. Nada é enviado sozinho: cada mensagem sai só quando você manda.</p>'}`:''}
`;
  const ver=async bt=>{if(bt)bt.disabled=true;try{await waMods();waBoxResp()}catch(e){if($('waModMsg'))$('waModMsg').textContent=e.message||String(e);else toast(e.message||String(e),7000);if(bt)bt.disabled=false}};
  b.querySelectorAll('[data-wk]').forEach(x=>x.onclick=()=>{WA.modAba=x.dataset.wk;waBoxResp();const n=b.querySelector(`[data-wk="${WA.modAba}"]`);if(n)n.focus()});
  if($('waModVer'))$('waModVer').onclick=()=>ver($('waModVer'));
  if($('waModBt'))$('waModBt').onclick=async()=>{if(!confirm('Pôr o botão "Não quero promoção" em '+WA.modSemB+' promoções? O texto não muda. A Meta analisa de novo, e até aprovar essas promoções não podem ser enviadas.'))return;
    const bt=$('waModBt');bt.disabled=true;bt.textContent='Enviando para a Meta…';
    try{const x=await waFn({botao_promo:true},'whatsapp-modelos');await waMods();toast(x.erros&&x.erros.length?'A Meta recusou '+x.erros.length+': '+waModNome(x.erros[0].nome)+' ('+x.erros[0].erro+')':'Enviado para a Meta. A aprovação costuma sair em minutos, mas pode levar até 24 h.',9000)}catch(e){toast(e.message||String(e),8000)}waBoxResp()};
  if($('waModCria'))$('waModCria').onclick=async()=>{const bt=$('waModCria');bt.disabled=true;bt.textContent='Criando na Meta…';
    try{const r=await waMods(true);
      if(!on&&WA.mods.length){const pagos={...P,ligado:true,limite:30};
        if(!DEMO)await sql(`insert into config(id,data) values ('whatsapp',${J({pagos})}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`);
        WA.cfg={...WA.cfg,pagos}}
      waBoxCfg();waBoxResp();waChat();
      toast(r.erros&&r.erros.length?'A Meta recusou '+r.erros.length+': '+waModNome(r.erros[0].nome)+' ('+r.erros[0].erro+')':'Modelos enviados para a Meta. A aprovação costuma sair em minutos, mas pode levar até 24 h.',9000)}
    catch(e){toast(e.message||String(e),8000);waBoxResp()}};
  if(!WA.mods&&(sb||DEMO)&&!WA.modTent){WA.modTent=true;ver()}
  $('waREd').onclick=()=>waProEd();b.querySelectorAll('[data-pe]').forEach(x=>x.onclick=()=>waProEd(waProntas().find(p=>p.id===x.dataset.pe)));
  b.querySelectorAll('[data-ps]').forEach(x=>x.onclick=async()=>{x.disabled=true;try{await waProGrava(l=>{const i=l.findIndex(p=>p.id===x.dataset.ps);if(i>0)[l[i-1],l[i]]=[l[i],l[i-1]];return l})}catch(e){toast(errMsg(e),6000);x.disabled=false}});
}

function vTarefas(){
  const h=hoje();
  const l=S.tar.filter(t=>fTar==='feitas'?t.feita:!t.feita);
  const grupos=fTar==='feitas'?[['Concluídas',l]]:[['Atrasadas',l.filter(t=>t.vence_em&&t.vence_em<h)],['Hoje',l.filter(t=>t.vence_em===h)],['Próximos 7 dias',l.filter(t=>t.vence_em>h&&t.vence_em<=addDias(h,7))],['Depois',l.filter(t=>!t.vence_em||t.vence_em>addDias(h,7))]];
  $('v-tarefas').innerHTML=`<div class="row sp"><h2>Agenda</h2><button class="btn pri" id="tNovo">Novo lembrete</button></div>
  ${chips('tF',[['abertas','Abertas ('+S.tar.filter(t=>!t.feita).length+')'],['feitas','Concluídas']],fTar)}
  ${grupos.map(([t,g])=>g.length?`<h3>${t} <span class="sub">${g.length}</span></h3><ul class="tl">${g.map(x=>`<li><span>${x.vence_em?fd(x.vence_em):''}</span><span><button class="lnk" data-te="${esc(x.id)}">${esc(x.titulo)}</button>${x.prioridade==='alta'?' <span class="tag bad">alta</span>':''}<div class="sub">${x.cliente_id||x.prospect_id?esc(nomeCli(x.cliente_id||x.prospect_id)):''}</div></span>${x.feita?'<span class="sub">feita</span>':`<button class="btn sm" data-tf="${esc(x.id)}">Feita</button>`}</li>`).join('')}</ul>`:'').join('')||'<div class="empty">Nenhum lembrete aqui. Use para visitas, ligações, amostras e retornos. Cobranças ficam na aba Cobranças.</div>'}`;
  onChips('tF',v=>{fTar=v;vTarefas()});
  $('tNovo').onclick=()=>dlgTarefa(null);
  $('v-tarefas').querySelectorAll('[data-te]').forEach(b=>b.onclick=()=>dlgTarefa(S.tar.find(t=>t.id===b.dataset.te)));
  bindComuns($('v-tarefas'));
}

// ================= início =================
let diagTxt='';
// ================= NOTAS DE ENTRADA (compras) =================
const MEI_CNPJ='43684591000176';
const dg=s=>String(s||'').replace(/\D/g,'');
const n2=v=>(+v||0);
const vIn=v=>v==null||v===''?'':String(Math.round((+v)*10000)/10000).replace('.',',');
const CC=()=>S.ccfg||{};
const mapKey=(cnpj,cod)=>dg(cnpj)+'|'+String(cod||'').trim();
function xmlNota(txt){
  const d=new DOMParser().parseFromString(txt,'application/xml');
  if(d.getElementsByTagName('parsererror').length)throw new Error('O arquivo não é um XML válido.');
  const F=(el,t)=>el?el.getElementsByTagNameNS('*',t)[0]||null:null;
  const T=(el,t)=>{const x=F(el,t);return x?x.textContent.trim():''};
  const N=(el,t)=>{const v=parseFloat(T(el,t));return isFinite(v)?v:0};
  const inf=F(d,'infNFe');if(!inf)throw new Error('Esse XML não é de uma nota fiscal eletrônica (NF-e).');
  const ide=F(inf,'ide'),em=F(inf,'emit'),de=F(inf,'dest'),ee=F(em,'enderEmit'),tot=F(inf,'ICMSTot');
  const chave=dg(inf.getAttribute('Id'))||dg(T(d,'chNFe'));
  const itens=[...inf.getElementsByTagNameNS('*','det')].map((det,k)=>{const p=F(det,'prod'),im=F(det,'imposto'),ic=F(im,'ICMS'),ip=F(im,'IPI'),pi=F(im,'PIS'),co=F(im,'COFINS');
    return{n:+det.getAttribute('nItem')||k+1,codigo_forn:T(p,'cProd'),ean:T(p,'cEAN'),descricao:T(p,'xProd'),ncm:T(p,'NCM'),cfop:T(p,'CFOP'),unidade_nf:T(p,'uCom'),qtd_nf:N(p,'qCom'),valor_unit:N(p,'vUnCom'),valor_total:N(p,'vProd'),desconto:N(p,'vDesc'),frete:N(p,'vFrete'),outros:N(p,'vSeg')+N(p,'vOutro'),icms:N(ic,'vICMS'),icms_st:N(ic,'vICMSST')+N(ic,'vFCPST'),ipi:N(ip,'vIPI'),pis:N(pi,'vPIS'),cofins:N(co,'vCOFINS'),produto_id:null,fator:1}});
  const dups=[...inf.getElementsByTagNameNS('*','dup')].map(x=>({venc:T(x,'dVenc'),valor:N(x,'vDup')})).filter(x=>x.valor>0);
  return{origem:'xml',xml:txt,chave,numero:T(ide,'nNF'),serie:T(ide,'serie'),emissao:(T(ide,'dhEmi')||T(ide,'dEmi')).slice(0,10)||null,entrada:hoje(),
    forn:{nome:T(em,'xFant')||T(em,'xNome'),razao:T(em,'xNome'),cnpj:dg(T(em,'CNPJ')||T(em,'CPF')),cidade:T(ee,'xMun'),uf:T(ee,'UF'),fone:T(ee,'fone')},
    destCnpj:dg(T(de,'CNPJ')||T(de,'CPF')),
    frete:N(tot,'vFrete'),seguro:N(tot,'vSeg'),desconto:N(tot,'vDesc'),outras:N(tot,'vOutro'),icms:N(tot,'vICMS'),icms_st:N(tot,'vST')+N(tot,'vFCPST'),ipi:N(tot,'vIPI'),pis:N(tot,'vPIS'),cofins:N(tot,'vCOFINS'),valor_produtos:N(tot,'vProd'),total:N(tot,'vNF'),itens,dups};
}
function sugerir(E){const m=CC().map||{};E.itens.forEach(i=>{if(i.produto_id)return;const k=m[mapKey(E.forn.cnpj,i.codigo_forn)];if(k&&S.prod.some(p=>p.id===k.p)){i.produto_id=k.p;i.fator=+k.f||1;i.lembrado=true;return}
  const pr=S.prod.find(p=>p.codigo&&(p.codigo===i.codigo_forn||(i.ean&&p.codigo===i.ean)));if(pr)i.produto_id=pr.id});
  if(!E.distribuidor_id&&E.forn.cnpj){const d=S.dist.find(x=>dg(x.cnpj)===E.forn.cnpj);if(d)E.distribuidor_id=d.id}}
function custoIt(i,E){const share=E.origem==='manual'?(n2(i.valor_total)/(E.itens.reduce((s,x)=>s+n2(x.valor_total),0)||1)):0;
  const fr=E.origem==='manual'?n2(E.frete)*share:n2(i.frete),ds=E.origem==='manual'?n2(E.desconto)*share:n2(i.desconto);
  const tot=n2(i.valor_total)-ds+fr+n2(i.outros)+n2(i.icms_st)+n2(i.ipi);const q=n2(i.qtd_nf)*(n2(i.fator)||1);
  return{fr,ds,tot,q,un:q>0?tot/q:null}}
function totNota(E){if(E.origem==='xml')return n2(E.total);return E.itens.reduce((s,i)=>s+n2(i.valor_total)+n2(i.icms_st)+n2(i.ipi)+n2(i.outros),0)+n2(E.frete)-n2(E.desconto)}
// ---------- pedidos ao fornecedor (feitos no app Rota, botão "Já pedi" do estoque acabando)
// ficam em crm_financeiro (Compra de mercadoria) com obs 'estoque-pedido:{json}'
const PEDF='estoque-pedido:';
const PGF={pedido:'pago no pedido',entrega:'pago na entrega',prazo:'a prazo',dup:'duplicata'};
const objPed=f=>{try{return JSON.parse(String(f.obs).slice(PEDF.length))}catch(e){return{}}};
// um pedido pode ter várias parcelas (duplicata): agrupa pelas linhas do Financeiro com o mesmo "g"
function pedidosForn(){const gr={};
  S.fin.filter(f=>String(f.obs||'').startsWith(PEDF)).forEach(f=>{const j=objPed(f),k=j.g||f.id;(gr[k]=gr[k]||{...j,g:k,fins:[]}).fins.push(f);if(j.ok)gr[k].ok=j.ok});
  const out=Object.values(gr).map(x=>{x.fins.sort((a,b)=>String(a.vencimento).localeCompare(String(b.vencimento)));x.v=x.fins.reduce((s,f)=>s+(+f.valor||0),0);x.pagas=x.fins.filter(f=>f.pago_em).length;return x});
  const g=G().estoquePedido||{};Object.entries(g).forEach(([pid,x])=>{if(!x.fin&&!(x.fins&&x.fins.length))out.push({p:pid,q:x.q,em:x.em,chega:x.chega,cu:x.cu,ce:x.ce,v:0,fins:[],pagas:0})});
  return out.sort((a,b)=>String(b.em||'').localeCompare(String(a.em||'')))}
function boxPedForn(){const l=pedidosForn(),h=hoje();
  const abertos=l.filter(x=>!x.ok),gasto=l.filter(x=>String(x.em||'').startsWith(h.slice(0,7))).reduce((s,x)=>s+x.v,0),apagar=l.reduce((s,x)=>s+x.fins.filter(f=>!f.pago_em).reduce((t,f)=>t+(+f.valor||0),0),0);
  const lin=l.map(x=>{const pr=S.prod.find(p=>p.id===x.p)||{},un=x.u||pr.unidade||'un.',n=x.fins.length;
    const prox=x.fins.find(f=>!f.pago_em);
    const pag=!n?'<span class="tag g">sem valor</span>':x.pagas===n?'<span class="tag ok">pago</span>':`<span class="tag ${prox&&prox.vencimento<h?'bad':''}">${n>1?x.pagas+' de '+n+' pagas':'a pagar'}</span><div class="sub">${prox?(n>1?prox.parcela+' ':'')+brl(prox.valor)+' vence '+fd(prox.vencimento):''}</div><button class="btn sm" data-pfb="${esc(prox.id)}">Paguei${n>1?' a '+esc(prox.parcela):''}</button>`;
    const che=x.ok?`<span class="tag ok">chegou ${fd(x.ok)}</span>`:(x.chega&&x.chega<h?'<span class="tag bad">atrasado</span> ':'')+(n?`<button class="btn sm pri" data-pfc="${esc(x.g)}">Chegou</button>`:'');
    const dif=x.ce&&x.v&&Math.abs(x.v-x.ce)>0.009?`<div class="sub">${x.v>x.ce?brl(x.v-x.ce)+' a mais':brl(x.ce-x.v)+' a menos'}</div>`:'';
    return`<tr><td>${fd(x.em)}</td><td>${esc(pr.nome||'Produto')}${pr.distribuidor_id&&distPor(pr.distribuidor_id)?'<div class="sub">'+esc(distPor(pr.distribuidor_id).nome)+'</div>':''}</td><td class="n">${x.q?x.q+' '+esc(un):'—'}</td><td>${x.chega?fd(x.chega):'—'}</td><td class="n">${x.ce?brl(x.ce):'—'}${x.cu?'<div class="sub">'+brl(x.cu)+' cada</div>':''}</td><td class="n">${x.v?brl(x.v):'—'}${dif}${x.pg?'<div class="sub">'+esc(PGF[x.pg]||'')+(n>1?' · '+n+'x':'')+'</div>':''}</td><td>${pag}</td><td>${che}${n&&!x.ok?` <button class="btn sm" data-pfx="${esc(x.g)}" aria-label="Excluir pedido">×</button>`:''}</td></tr>`}).join('');
  return`<div class="box" style="margin:12px 0"><div class="row sp"><h3 style="margin:0">Pedidos ao fornecedor</h3><div class="row" style="gap:8px"><span class="sub">${abertos.length} a chegar · ${brl(gasto)} pedidos em ${MES[+h.slice(5,7)-1]}${apagar>0?' · '+brl(apagar)+' a pagar':''}</span><button class="btn sm pri" id="pfNovo">Novo pedido ao fornecedor</button></div></div>
  <p class="sub" style="margin:6px 0 0">Pedidos feitos e ainda não chegados: pelo app Rota (botão "Já pedi" do estoque acabando) ou aqui. Data, quantidade, previsão de chegada, custo estimado, valor gasto e como vai pagar (no pedido, na entrega, a prazo ou duplicata).</p>
  ${l.length?`<div class="scroll"><table class="stack" style="margin-top:8px"><thead><tr><th>Pedido em</th><th>Produto</th><th class="n">Qtd</th><th>Chega</th><th class="n">Custo estimado</th><th class="n">Valor gasto</th><th>Pagamento</th><th>Chegada</th></tr></thead><tbody>${lin}</tbody></table></div>
  <p class="note" style="margin-bottom:0">"Chegou" soma a quantidade ao estoque do produto e pergunta se veio avaria. Se a mercadoria veio com nota, use "Enviar XML da nota" em vez de "Chegou" (a nota já sobe o estoque) e exclua daqui o pedido (×), para não contar a compra duas vezes.</p>`:'<p class="sub">Nenhum pedido em aberto.</p>'}</div>`}
function parcelasForn(v,pg,em,chega,venc,dias){const base=chega||em;
  if(pg==='pedido')return[{valor:v,vencimento:em,pago:true}];if(pg==='entrega')return[{valor:v,vencimento:base}];if(pg==='prazo')return[{valor:v,vencimento:venc||base}];
  const ds=(String(dias||'').match(/\d+/g)||['28']).map(Number).filter(n=>n>=0&&n<=400).slice(0,12),n=ds.length||1,c=Math.floor(v*100/n)/100;
  return ds.map((d,k)=>({valor:k<n-1?c:Math.round((v-c*(n-1))*100)/100,vencimento:addDias(base,d),parcela:(k+1)+'/'+n}))}
function dlgPedForn(pid){
  const prods=S.prod.filter(p=>p.ativo).sort((a,b)=>String(a.nome).localeCompare(b.nome)),h=hoje();let pg='entrega';
  const inter=S.contas.find(c=>c.ativo&&c.integracao==='inter');
  abrirDlg(`${cab('Novo pedido ao fornecedor','O que foi pedido e ainda vai chegar')}<form class="in" id="fPf">
    <label for="pfProd">Produto</label><select id="pfProd" required><option value="">Escolha o produto</option><option value="__novo">+ Produto novo (não está na lista)</option>${prods.map(p=>`<option value="${esc(p.id)}" ${p.id===pid?'selected':''}>${esc(p.nome)}${p.estoque!=null?' · estoque '+(+p.estoque):''}</option>`).join('')}</select>
    <div id="pfNovoW" hidden style="border:1px dashed var(--line);border-radius:10px;padding:10px 12px;margin-top:8px"><b>Cadastrar o produto novo</b>
      <label for="pfNome">Nome do produto</label><input id="pfNome" placeholder="Ex.: Doce de leite Saborizo 400 g">
      <div class="f2"><div><label for="pfUn">Unidade</label><input id="pfUn" value="un" placeholder="un, cx, fardo, pote…"></div><div><label for="pfForn">Fornecedor</label><select id="pfForn"><option value="">—</option>${S.dist.filter(d=>d.situacao==='parceiro').map(d=>`<option value="${esc(d.id)}">${esc(d.nome)}</option>`).join('')}</select></div>
      <div><label for="pfPre">Preço de venda (R$, opcional)</label><input id="pfPre" inputmode="decimal"></div><div><label for="pfCat">Categoria (opcional)</label><input id="pfCat"></div></div>
      <p class="sub" style="margin:6px 0 0">Entra no catálogo com estoque 0 e <b>fora do site</b>. Quando chegar, "Chegou" soma ao estoque. Depois complete a ficha em Produtos (foto, preço, site).</p></div>
    <div class="f2"><div><label for="pfEm">Pedi no dia</label><input id="pfEm" type="date" value="${h}"></div><div><label for="pfCh">Previsão de chegada</label><input id="pfCh" type="date" value="${addDias(h,3)}"></div>
    <div><label for="pfQ" id="pfQl">Quantidade pedida</label><input id="pfQ" inputmode="numeric" required></div><div><label for="pfCu">Custo de cada (R$)</label><input id="pfCu" inputmode="decimal" placeholder="preço do fornecedor"></div></div>
    <p id="pfEst" style="margin:8px 0"></p>
    <label for="pfV">Valor que gastou de verdade (R$)</label><input id="pfV" inputmode="decimal" placeholder="em branco = custo estimado">
    <label>Como vai pagar ao fornecedor?</label><div class="chips" id="pfPg">${Object.entries({pedido:'Paguei no pedido',entrega:'Pago na entrega',prazo:'A prazo',dup:'Duplicata (parcelado)'}).map(([k,t])=>`<button type="button" class="chip" data-pg="${k}" aria-pressed="${k===pg}">${t}</button>`).join('')}</div>
    <div id="pfDeW" hidden><label for="pfDe">Saiu de</label><select id="pfDe">${optContas((inter||{}).id,c=>c.tipo!=='maquininha')}</select></div>
    <div id="pfPzW" hidden><label for="pfVenc">Vence no dia</label><input id="pfVenc" type="date" value="${addDias(h,33)}"></div>
    <div id="pfDupW" hidden><label for="pfDias">Prazos das parcelas, em dias depois da entrega</label><input id="pfDias" value="28/35/42" placeholder="Ex.: 28/35/42"><p class="sub" id="pfParc" style="margin:6px 0 0"></p></div>
    <div class="row sp" style="margin-top:14px"><span></span><div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar o pedido</button></div></div></form>`);
  const novo=()=>val('pfProd')==='__novo';
  const pr=()=>novo()?{id:null,nome:val('pfNome'),unidade:val('pfUn')||'un',distribuidor_id:val('pfForn')||null,estoque:0}:S.prod.find(p=>p.id===val('pfProd'));
  const conta=()=>{const p=pr(),q=numIn(val('pfQ'))||0,cu=numIn(val('pfCu'))||0,ce=q*cu,v=numIn(val('pfV'))||ce;
    $('pfEst').innerHTML=ce>0?`Custo estimado: <b>${brl(ce)}</b> (${q} × ${brl(cu)})${numIn(val('pfV'))&&Math.abs(v-ce)>0.009?` · gasto ${brl(v)}, ${v>ce?brl(v-ce)+' a mais':brl(ce-v)+' a menos'}`:''}`:'<span class="sub">Digite a quantidade e o custo de cada para ver o custo estimado.</span>';
    if(pg==='dup')$('pfParc').innerHTML=v>0?parcelasForn(v,'dup',val('pfEm')||h,val('pfCh'),null,val('pfDias')).map(x=>`${x.parcela}: <b>${brl(x.valor)}</b> vence ${fd(x.vencimento)}`).join('<br>'):'';
    if(p)$('pfQl').textContent='Quantidade pedida ('+(p.unidade||'un.')+')'};
  $('pfUn').oninput=conta;
  $('pfProd').onchange=()=>{$('pfNovoW').hidden=!novo();if(novo())setTimeout(()=>$('pfNome').focus(),30);const p=pr();if(p&&+p.custo>0)$('pfCu').value=String(+p.custo).replace('.',',');conta()};
  ['pfQ','pfCu','pfV','pfDias','pfCh','pfEm'].forEach(id=>$(id).oninput=conta);
  $('pfPg').querySelectorAll('[data-pg]').forEach(b=>b.onclick=()=>{pg=b.dataset.pg;$('pfPg').querySelectorAll('[data-pg]').forEach(x=>x.setAttribute('aria-pressed',x===b));$('pfDeW').hidden=pg!=='pedido';$('pfPzW').hidden=pg!=='prazo';$('pfDupW').hidden=pg!=='dup';conta()});
  if(pid)$('pfProd').onchange();else conta();
  $('fPf').onsubmit=async e=>{e.preventDefault();let p=pr();if(!p){toast('Escolha o produto');return}
    if(novo()&&!p.nome){toast('Digite o nome do produto novo');return}
    const q=numIn(val('pfQ'));if(!q||q<=0){toast('Digite a quantidade pedida');return}
    const em=val('pfEm')||h,ch=val('pfCh')||null,cu=numIn(val('pfCu'))||0,ce=Math.round(q*cu*100)/100,v=Math.round((numIn(val('pfV'))||ce)*100)/100;
    if(!(v>0)){toast('Informe o custo de cada ou o valor gasto');return}
    if(novo()){if(DEMO){toast('Modo de exemplo: nada foi salvo.');return}
      if(S.prod.some(x=>String(x.nome).trim().toLowerCase()===p.nome.trim().toLowerCase())){toast('Já existe um produto com esse nome. Escolha ele na lista.');return}
      try{const r=await one(ins('crm_produtos',{nome:p.nome,unidade:p.unidade,distribuidor_id:p.distribuidor_id,categoria:val('pfCat')||null,preco:numIn(val('pfPre'))??0,custo:cu||null,estoque:0,ativo:true,no_site:false}));if(!r||!r.id)throw new Error('sem id');p={...p,id:r.id}}
      catch(x){toast('Não consegui cadastrar o produto: '+String(x.message||x).slice(0,100));return}}
    const ps=parcelasForn(v,pg,em,ch,val('pfVenc'),val('pfDias')),g='pf'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    const un=p.unidade||'un.',obs=PEDF+JSON.stringify({g,p:p.id,q,u:un,em,chega:ch,cu:cu||null,ce:ce||null,pg}),ct=pg==='pedido'?val('pfDe')||null:null;
    const reg={em,est:p.estoque!=null?+p.estoque:null,q,chega:ch,cu:cu||null,ce:ce||null,v,pg,np:ps.length,g};
    const qs=ps.map(x=>ins('crm_financeiro',{tipo:'pagar',descricao:'Pedido ao fornecedor · '+p.nome+' · '+q+' '+un,categoria:'Compra de mercadoria',distribuidor_id:p.distribuidor_id||null,parcela:x.parcela||null,valor:x.valor,vencimento:x.vencimento,pago_em:x.pago?em:null,valor_pago:x.pago?x.valor:null,conta_id:ct,obs}).replace(/ returning id$/,''));
    qs.push(`update config set data=jsonb_set(coalesce(data,'{}'::jsonb),'{estoquePedido}',coalesce(data->'estoquePedido','{}'::jsonb)||jsonb_build_object(${L(p.id)},${J(reg)})) where id='geral'`);
    try{await salvar(qs.join(';\n'),['fin','geral','prod'],(novo()?'Produto cadastrado e pedido':'Pedido')+' de '+p.nome+' anotado'+(ps.length>1?' em '+ps.length+' parcelas':''));fechar()}catch(x){}};
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pfn]');if(b){e.stopPropagation();dlgPedForn(b.dataset.pfn)}},true);
function bindPedForn(){const r=$('v-compras');if(!r)return;
  if($('pfNovo'))$('pfNovo').onclick=()=>dlgPedForn();
  r.querySelectorAll('[data-pfb]').forEach(b=>b.onclick=()=>dlgBaixa(S.fin.find(f=>f.id===b.dataset.pfb)));
  const grupo=g=>pedidosForn().find(x=>x.g===g);
  r.querySelectorAll('[data-pfx]').forEach(b=>b.onclick=async()=>{const x=grupo(b.dataset.pfx);if(!x)return;if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Excluir?';return}
    const ids=x.fins.map(f=>L(f.id)).join(',');
    try{await salvar(`delete from crm_financeiro where id in (${ids});\nupdate config set data=data #- ${L('{estoquePedido,'+x.p+'}')}::text[] where id='geral'`,['fin','geral'],'Pedido excluído')}catch(e){}});
  r.querySelectorAll('[data-pfc]').forEach(b=>b.onclick=async()=>{const x=grupo(b.dataset.pfc);if(!x)return;
    const pr=S.prod.find(p=>p.id===x.p);if(!pr){toast('Produto não encontrado.');return}
    dlgChegou(x,pr)});
}
// ---------- avarias: mercadoria que chegou estragada
// ficam em config id 'avarias': {<id>:{p,q,un:'emb'|'solta',te,cu,v,em,mot,obs,g|compra,d,st:'pend'|'troca'|'desconto'|'perda',res}}
// te = quanto saiu do estoque · v = custo do que estragou · perda = v menos o que o fornecedor repôs
const AVMOT=['Quebrado ou amassado','Embalagem aberta ou rasgada','Molhado','Vencido ou perto de vencer','Com bicho ou mofo','Outro'];
const AVST={pend:'falta resolver',troca:'fornecedor trocou',desconto:'fornecedor deu desconto',perda:'prejuízo nosso'};
let avPer='mes';
const cent=v=>Math.round(v*100)/100;
const avarias=()=>Object.entries((S.avar&&!Array.isArray(S.avar))?S.avar:{}).map(([id,a])=>({...a,id})).sort((a,b)=>String(b.em).localeCompare(String(a.em)));
const avPerda=a=>a.st==='troca'?0:a.st==='desconto'?Math.max(0,cent(n2(a.v)-n2((a.res||{}).desc))):n2(a.v);
const avId=()=>'av'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const avGrava=(id,o)=>`insert into config(id,data) values ('avarias',${J({[id]:o})}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||excluded.data`;
const avEst=(pid,n)=>`update crm_produtos set estoque=estoque+(${L(n)}) where id=${L(pid)} and estoque is not null`;
function avPeriodo(){const h=hoje();if(avPer==='tudo')return['0000','9999'];if(avPer==='ano')return[h.slice(0,4)+'-01-01',h.slice(0,4)+'-12-31'];
  let[y,m]=h.split('-').map(Number);if(avPer==='mesant'){m--;if(!m){m=12;y--}}const k=y+'-'+pad(m);return[k+'-01',k+'-31']}
// mercadoria que chegou no período: notas de entrada + pedidos marcados como "Chegou"
function recebidoEm(a,b){const no=d=>d&&d>=a&&d<=b;
  return S.compras.filter(c=>no(c.entrada)).reduce((s,c)=>s+n2(c.total),0)+pedidosForn().filter(x=>no(x.ok)).reduce((s,x)=>s+(n2(x.v)||n2(x.ce)),0)}
const pctAv=v=>v.toLocaleString('pt-BR',{maximumFractionDigits:v<10?2:1})+'%';
const avQtd=a=>{const p=S.prod.find(x=>x.id===a.p)||{};return vIn(a.q)+' '+(a.un==='solta'?'un. soltas':p.unidade||'un.')};
function boxAvarias(){
  const[a,b]=avPeriodo(),l=avarias().filter(x=>x.em>=a&&x.em<=b),rec=recebidoEm(a,b);
  const est=l.reduce((s,x)=>s+n2(x.v),0),per=l.reduce((s,x)=>s+avPerda(x),0),pend=l.filter(x=>x.st==='pend');
  const pp={};l.forEach(x=>{const k=x.p;pp[k]=(pp[k]||0)+avPerda(x)});
  const top=Object.entries(pp).filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1]).slice(0,5);
  return`<div class="box" id="avBox" style="margin:12px 0"><div class="row sp"><h3 style="margin:0">Avarias e perda de mercadoria</h3><button class="btn sm pri" id="avNovo">Anotar avaria</button></div>
  <p class="sub" style="margin:6px 0 0">O que chegou estragado do fornecedor: quantidade, motivo, quanto custou e como foi resolvido.</p>
  ${chips('avPer',[['mes','Este mês'],['mesant','Mês passado'],['ano','Este ano'],['tudo','Tudo']],avPer)}
  <div class="kpis"><div><span>Perda em reais</span><b${per>0?' style="color:var(--bad)"':''}>${brl(per)}</b><em>${pend.length?'inclui '+brl(pend.reduce((s,x)=>s+avPerda(x),0))+' que falta resolver':'o que ficou no prejuízo'}</em></div><div><span>Perda em %</span><b>${rec>0?pctAv(per/rec*100):'—'}</b><em>${rec>0?'de '+brl(rec)+' que chegaram':'nenhuma chegada registrada no período'}</em></div><div><span>Chegou estragado</span><b>${brl(est)}</b><em>${l.length} avaria${l.length===1?'':'s'}, pelo custo</em></div><div><span>Fornecedor repôs</span><b>${brl(est-per)}</b><em>troca ou desconto</em></div></div>
  ${l.length?`<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Produto</th><th class="n">Quantidade</th><th>Motivo</th><th class="n">Custo</th><th class="n">Perda</th><th>Situação</th></tr></thead><tbody>${l.map(x=>{const p=S.prod.find(y=>y.id===x.p)||{},d=distPor(x.d||p.distribuidor_id),r=x.res||{};
    return`<tr><td>${fd(x.em)}</td><td>${esc(p.nome||'Produto')}${d?`<div class="sub">${esc(d.nome)}</div>`:''}</td><td class="n">${esc(avQtd(x))}${n2(x.te)?`<div class="sub">saiu ${esc(vIn(x.te))} do estoque</div>`:''}</td><td>${esc(x.mot||'')}${x.obs?`<div class="sub">${esc(x.obs)}</div>`:''}</td><td class="n">${brl(x.v)}</td><td class="n">${brl(avPerda(x))}</td><td><span class="tag ${x.st==='pend'?'g':x.st==='perda'?'bad':'ok'}">${AVST[x.st]||''}</span>${r.em?`<div class="sub">${x.st==='desconto'?brl(r.desc)+' · ':''}${fd(r.em)}</div>`:''} ${x.st==='pend'?`<button class="btn sm pri" data-avr="${esc(x.id)}">Resolver</button> `:`<button class="btn sm" data-avv="${esc(x.id)}">Reabrir</button> `}<button class="btn sm" data-avx="${esc(x.id)}" aria-label="Excluir avaria">×</button></td></tr>`}).join('')}</tbody></table></div>
  ${top.length>1?`<p class="note"><b>Onde mais perdemos:</b> ${top.map(([k,v])=>esc((S.prod.find(p=>p.id===k)||{}).nome||'Produto')+' '+brl(v)).join(' · ')}</p>`:''}`:'<p class="sub">Nenhuma avaria anotada neste período.</p>'}
  <p class="note" style="margin-bottom:0">A porcentagem é a perda dividida pelo valor da mercadoria que chegou no período (notas de entrada e pedidos marcados como "Chegou").</p></div>`}
// campos comuns: usados em "Anotar avaria" e na chegada do pedido
const avCampos=ob=>`<div class="f2"><div><label for="avQ">Quantidade estragada</label><input id="avQ" type="number" inputmode="decimal" min="0" step="any" ${ob?'required':'placeholder="0 = chegou tudo bom"'}></div><div><label for="avUn">Contada em</label><select id="avUn"></select></div></div>
  <div id="avMais"><div class="f2"><div><label for="avMot">O que aconteceu</label><select id="avMot">${AVMOT.map(m=>`<option>${m}</option>`).join('')}</select></div><div><label for="avCu">Custo de cada <span id="avCuL"></span> (R$)</label><input id="avCu" type="number" inputmode="decimal" min="0" step="0.01"></div></div>
  <div id="avTeW"><label for="avTe">Tirar do estoque <span id="avTeL"></span></label><input id="avTe" type="number" inputmode="decimal" min="0" step="any"></div>
  <label for="avObs">Observação (opcional)</label><input id="avObs" maxlength="200" placeholder="Ex.: caixa de baixo veio amassada">
  <div class="box" id="avConta" style="margin-top:10px"></div></div>`;
// getP: produto; getCu: custo da embalagem; getEst: estoque disponível
function avLiga(getP,getCu,getEst,opc){let teMao=false;
  const por=()=>+(getP()||{}).un_por_emb||0;
  const calc=()=>{const p=getP(),q=n2(val('avQ')),sol=$('avUn').value==='solta',emb=sol?(por()?q/por():0):q;return{p,q,sol,emb,v:cent(emb*n2(val('avCu')))}};
  const conta=()=>{const c=calc();if(!teMao)$('avTe').value=c.q?(c.sol?Math.ceil(c.emb-1e-9):c.emb):'';
    $('avMais').hidden=!!opc&&!(c.q>0);$('avTeW').hidden=!c.p||c.p.estoque==null;
    $('avConta').innerHTML=!c.p||!c.q?'<span class="sub">Escolha o produto e a quantidade para ver a perda.</span>':n2(val('avCu'))>0?`Perda estimada: <b>${brl(c.v)}</b>`:'<span class="sub">Digite o custo para calcular a perda em reais.</span>'};
  const troca=()=>{const p=getP(),un=(p&&p.unidade)||'un.';teMao=false;$('avUn').innerHTML=`<option value="emb">${esc(un)}</option>${por()>1?`<option value="solta">unidades soltas (${por()} por ${esc(un)})</option>`:''}`;
    $('avCuL').textContent=un;$('avTeL').textContent='('+un+')';const cu=n2(getCu());$('avCu').value=cu>0?cu.toFixed(2):'';conta()};
  ['avQ','avCu'].forEach(i=>$(i).addEventListener('input',conta));$('avUn').onchange=()=>{teMao=false;conta()};$('avTe').addEventListener('input',()=>{teMao=true});
  troca();
  return{troca,ler(){const c=calc();if(!(c.q>0))return null;if(!c.p)throw Error('Escolha o produto.');
    if(!(n2(val('avCu'))>0))throw Error('Digite o custo de cada um, para calcular a perda em reais.');
    const te=c.p.estoque==null?0:n2(val('avTe')),disp=getEst();
    if(te>disp)throw Error('O estoque tem só '+vIn(disp)+' '+(c.p.unidade||'un.')+'. Confira quanto tirar.');
    return{p:c.p.id,q:c.q,un:c.sol?'solta':'emb',te,cu:n2(val('avCu')),v:c.v,mot:val('avMot'),obs:val('avObs')||null,d:c.p.distribuidor_id||null,st:'pend'}}}}
function dlgAvaria(nota){
  const ids=nota?new Set((nota.itens||[]).map(i=>i.produto_id).filter(Boolean)):null;
  const ps=S.prod.filter(p=>ids?ids.has(p.id):p.ativo).sort((a,b)=>String(a.nome).localeCompare(b.nome));
  if(!ps.length){toast('Nenhum item desta nota está ligado a um produto do catálogo.');return}
  abrirDlg(`${cab('Anotar avaria',nota?'Nota '+esc(nota.numero||'sem número')+' · chegou em '+fd(nota.entrada):'Mercadoria que chegou estragada')}<form class="in" id="fAv">
  <div class="f2"><div><label for="avP">Produto</label><select id="avP" required><option value="">Escolha o produto</option>${ps.map(p=>`<option value="${esc(p.id)}">${esc(p.nome)}</option>`).join('')}</select></div><div><label for="avEm">Data</label><input id="avEm" type="date" required max="${hoje()}" value="${esc(nota&&nota.entrada<=hoje()?nota.entrada:hoje())}"></div></div>
  ${avCampos(true)}
  <p class="note">Se a mercadoria estragada ainda não tinha entrado no estoque, deixe "Tirar do estoque" em 0.</p>
  <div class="row" style="justify-content:flex-end;margin-top:12px"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar avaria</button></div></form>`);
  const gp=()=>S.prod.find(p=>p.id===val('avP'));
  const A=avLiga(gp,()=>{const p=gp();if(!p)return 0;const it=nota&&(nota.itens||[]).find(i=>i.produto_id===p.id);return(it&&n2(it.custo_unit))||p.custo},()=>n2((gp()||{}).estoque));
  $('avP').onchange=A.troca;
  $('fAv').onsubmit=async e=>{e.preventDefault();let o;try{o=A.ler()}catch(x){toast(x.message,5000);return}if(!o){toast('Digite a quantidade estragada.');return}
    o.em=val('avEm')||hoje();if(nota){o.compra=nota.id;o.d=nota.distribuidor_id||o.d}
    const q=[avGrava(avId(),o)];if(o.te)q.push(avEst(o.p,-o.te));
    try{await salvar(q.join(';\n'),['avar','prod'],'Avaria anotada: '+brl(o.v)+' de perda');fechar()}catch(x){}};
}
function dlgChegou(x,pr){const un=pr.unidade||'un.',ctl=pr.estoque!=null;
  abrirDlg(`${cab('Chegou: '+pr.nome,'Pedido de '+fd(x.em)+(x.q?' · '+vIn(x.q)+' '+esc(un):''))}<form class="in" id="fChe">
  <div class="f2"><div><label for="chQ">Quantidade que chegou (${esc(un)})</label><input id="chQ" type="number" inputmode="decimal" min="0" step="any" value="${x.q||''}"></div><div><label for="chEm">Chegou em</label><input id="chEm" type="date" required max="${hoje()}" value="${hoje()}"></div></div>
  <p class="note">${ctl?'Conte tudo, inclusive o que veio estragado. A avaria sai do estoque logo em seguida.':'Este produto não tem controle de estoque: a chegada fica só anotada.'}</p>
  <h3 style="margin:14px 0 4px">Veio alguma avaria?</h3>${avCampos(false)}
  <div class="row" style="justify-content:flex-end;margin-top:12px"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Confirmar chegada</button></div></form>`);
  const A=avLiga(()=>pr,()=>x.cu||(x.q&&x.v?x.v/x.q:0)||pr.custo,()=>n2(pr.estoque)+n2(val('chQ')),true);
  $('fChe').onsubmit=async e=>{e.preventDefault();let o;try{o=A.ler()}catch(er){toast(er.message,5000);return}
    const n=n2(val('chQ')),em=val('chEm')||hoje();
    const q=x.fins.map(f=>`update crm_financeiro set obs=${L(PEDF+JSON.stringify({...objPed(f),ok:em,qc:n}))} where id=${L(f.id)}`);
    if(n&&ctl)q.push(avEst(pr.id,n));
    q.push(`update config set data=data #- ${L('{estoquePedido,'+pr.id+'}')}::text[] where id='geral'`);
    if(o){o.em=em;o.g=x.g;q.push(avGrava(avId(),o));if(o.te)q.push(avEst(pr.id,-o.te))}
    try{await salvar(q.join(';\n'),['fin','prod','geral','avar'],(n&&ctl?'Chegou: '+vIn(n-(o?o.te:0))+' '+un+' somados ao estoque de '+pr.nome:'Pedido marcado como chegou')+(o?' · avaria de '+brl(o.v)+' anotada':''));fechar()}catch(er){}};
}
function dlgResolver(a){const p=S.prod.find(x=>x.id===a.p)||{},ctl=p.estoque!=null;let st='troca';
  const cts=S.fin.filter(f=>f.tipo==='pagar'&&!f.pago_em&&f.categoria==='Compra de mercadoria');
  const dela=f=>(a.compra&&f.obs==='compra:'+a.compra)||(a.g&&String(f.obs||'').startsWith(PEDF)&&(objPed(f).g||f.id)===a.g);
  cts.sort((x,y)=>(dela(y)?1:0)-(dela(x)?1:0));
  abrirDlg(`${cab('Como foi resolvido?',esc(p.nome||'')+' · '+esc(avQtd(a))+' · '+brl(a.v))}<form class="in" id="fRs">
  <div class="chips" id="rsSt">${[['troca','Fornecedor trocou'],['desconto','Deu desconto'],['perda','Ficou no prejuízo']].map(([v,l])=>`<button type="button" class="chip" data-s="${v}">${l}</button>`).join('')}</div>
  <div id="rsT"${ctl?'':' hidden'}><label for="rsQ">Somar ao estoque (${esc(p.unidade||'un.')})</label><input id="rsQ" type="number" inputmode="decimal" min="0" step="any" value="${n2(a.te)||''}"></div>
  <div id="rsD"><label for="rsV">Valor do desconto (R$)</label><input id="rsV" type="number" inputmode="decimal" min="0.01" max="${n2(a.v)}" step="0.01" value="${n2(a.v).toFixed(2)}">
  <label for="rsF">Abater de qual conta a pagar?</label><select id="rsF"><option value="">Não abater (só anotar)</option>${cts.map(f=>`<option value="${esc(f.id)}">${esc(f.descricao)}${f.parcela?' '+esc(f.parcela):''} · vence ${fd(f.vencimento)} · ${brl(f.valor)}</option>`).join('')}</select></div>
  <p class="note" id="rsP">O valor inteiro (${brl(a.v)}) fica como perda.</p>
  <div class="row" style="justify-content:flex-end;margin-top:12px"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></form>`);
  const pinta=()=>{document.querySelectorAll('#rsSt .chip').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===st));$('rsT').hidden=st!=='troca'||!ctl;$('rsD').hidden=st!=='desconto';$('rsP').hidden=st!=='perda';$('rsV').disabled=st!=='desconto'};
  document.querySelectorAll('#rsSt .chip').forEach(b=>b.onclick=()=>{st=b.dataset.s;pinta()});pinta();
  $('fRs').onsubmit=async e=>{e.preventDefault();const{id,...o}=a;o.st=st;o.res={em:hoje()};const q=[];
    if(st==='troca'&&ctl){o.res.volta=n2(val('rsQ'));if(o.res.volta)q.push(avEst(a.p,o.res.volta))}
    if(st==='desconto'){o.res.desc=cent(n2(val('rsV')));const f=cts.find(x=>x.id===val('rsF'));
      if(f){if(o.res.desc>=n2(f.valor)){toast('O desconto precisa ser menor que o valor da conta ('+brl(f.valor)+').',5000);return}
        o.res.fin=f.id;q.push(`update crm_financeiro set valor=valor-${L(o.res.desc)} where id=${L(f.id)}`)}}
    q.unshift(avGrava(id,o));
    try{await salvar(q.join(';\n'),['avar','prod','fin'],'Avaria: '+AVST[st]);fechar()}catch(x){}};
}
// desfaz o efeito da solução (estoque da troca e desconto abatido)
function avDesfaz(a){const r=a.res||{},q=[];if(n2(r.volta))q.push(avEst(a.p,-n2(r.volta)));
  if(r.fin&&n2(r.desc))q.push(`update crm_financeiro set valor=valor+${L(n2(r.desc))} where id=${L(r.fin)} and pago_em is null`);return q}
function avApaga(a){const q=[...avDesfaz(a),`update config set data=data-${L(a.id)} where id='avarias'`];if(n2(a.te))q.push(avEst(a.p,n2(a.te)));return q}
const avPaga=a=>{const f=a.res&&a.res.fin&&S.fin.find(x=>x.id===a.res.fin);return!!(f&&f.pago_em)};
function bindAvarias(){const bx=$('avBox');if(!bx)return;const pega=id=>avarias().find(a=>a.id===id);
  onChips('avPer',v=>{avPer=v;vCompras()});$('avNovo').onclick=()=>dlgAvaria();
  bx.querySelectorAll('[data-avr]').forEach(b=>b.onclick=()=>dlgResolver(pega(b.dataset.avr)));
  const acao=(sel,k,txt,qs,msg)=>bx.querySelectorAll(sel).forEach(b=>b.onclick=async()=>{const a=pega(b.dataset[k]);if(!a)return;
    if(avPaga(a)){toast('O desconto foi abatido de uma conta que já foi paga. Reabra a conta no Financeiro antes.',6000);return}
    if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent=txt;return}
    try{await salvar(qs(a).join(';\n'),['avar','prod','fin'],msg)}catch(e){}});
  acao('[data-avv]','avv','Reabrir mesmo?',a=>{const{id,res,...o}=a;o.st='pend';return[avGrava(id,o),...avDesfaz(a)]},'Avaria reaberta');
  acao('[data-avx]','avx','Excluir?',avApaga,'Avaria excluída e estoque ajustado');
}
function vCompras(){
  const ym=hoje().slice(0,7),doMes=S.compras.filter(c=>String(c.entrada||'').startsWith(ym));
  const sm=k=>doMes.reduce((s,c)=>s+n2(c[k]),0);
  $('v-compras').innerHTML=`<div class="row sp"><h2>Notas de entrada</h2><div class="row"><label class="btn pri" for="nfXml" style="cursor:pointer"><i class="ti ti-file-upload" aria-hidden="true"></i> Enviar XML da nota</label><input type="file" id="nfXml" accept=".xml,text/xml,application/xml" hidden><button class="btn" id="nfMao">Lançar à mão</button></div></div>
  <p class="note">Quando a mercadoria chegar, registre a nota do fornecedor aqui. O estoque sobe sozinho, o custo dos produtos é atualizado (com imposto e frete) e a nota vira conta a pagar no Financeiro. O jeito mais fácil é enviar o arquivo XML que o fornecedor manda junto com a nota.</p>
  ${boxPedForn()}
  ${boxAvarias()}
  <div class="kpis"><div><span>Comprado em ${MES[+ym.slice(5)-1]}</span><b>${brlK(sm('total'))}</b><em>${doMes.length} nota${doMes.length===1?'':'s'}</em></div><div><span>Impostos na compra</span><b>${brlK(sm('icms_st')+sm('ipi'))}</b><em>ST e IPI, que entram no custo</em></div><div><span>ICMS destacado</span><b>${brlK(sm('icms'))}</b><em>já incluso no preço dos itens</em></div><div><span>Frete</span><b>${brlK(sm('frete'))}</b><em>rateado no custo</em></div></div>
  ${S.compras.length?`<div class="scroll"><table class="stack"><thead><tr><th>Entrada</th><th>Fornecedor</th><th>Nota</th><th class="n">Itens</th><th class="n">Impostos</th><th class="n">Total</th></tr></thead><tbody>${S.compras.map(c=>`<tr class="click" data-nf="${esc(c.id)}"><td>${fd(c.entrada)}</td><td><button class="lnk">${esc((distPor(c.distribuidor_id)||{}).nome||c.fornecedor_nome||'—')}</button>${c.origem==='xml'?'<div class="sub">pelo XML</div>':'<div class="sub">lançada à mão</div>'}</td><td>${esc(c.numero?('nº '+c.numero+(c.serie?' / série '+c.serie:'')):'sem número')}${c.emissao?`<div class="sub">emitida ${fd(c.emissao)}</div>`:''}</td><td class="n">${(c.itens||[]).length}</td><td class="n">${brl(n2(c.icms_st)+n2(c.ipi)+n2(c.icms))}</td><td class="n">${brl(c.total)}</td></tr>`).join('')}</tbody></table></div>`
  :`<div class="empty">Nenhuma nota de entrada ainda. Quando chegar mercadoria, envie o XML da nota ou lance à mão.</div>`}`;
  bindPedForn();bindAvarias();
  $('nfXml').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const E=xmlNota(await f.text());
    if(E.chave&&S.compras.some(c=>c.chave===E.chave)){toast('Essa nota já foi lançada (mesma chave de acesso).',5000);return}
    sugerir(E);dlgNota(E)}catch(x){toast(x.message||'Não consegui ler esse arquivo.',6000)}};
  $('nfMao').onclick=()=>dlgNota({origem:'manual',entrada:hoje(),emissao:hoje(),forn:{},frete:0,desconto:0,itens:[{n:1,qtd_nf:1,fator:1,valor_total:0,icms_st:0,ipi:0,icms:0}],dups:[]});
  $('v-compras').querySelectorAll('tr[data-nf]').forEach(tr=>tr.onclick=()=>fichaNota(S.compras.find(c=>c.id===tr.dataset.nf)));
}
function optsProd(sel){return`<option value="">— não dar entrada —</option>${S.prod.filter(p=>p.ativo||p.id===sel).map(p=>`<option value="${esc(p.id)}" ${p.id===sel?'selected':''}>${esc(p.nome)}</option>`).join('')}`}
function dlgNota(E){
  const xml=E.origem==='xml';const unP=id=>(S.prod.find(p=>p.id===id)||{}).unidade||'un.';
  if(!E.dups.length){const pr=+(distPor(E.distribuidor_id)||{}).prazo_pagamento_dias||0;E.dups=[{venc:addDias(E.entrada||hoje(),pr),valor:Math.round(totNota(E)*100)/100}];E.dupAuto=true}
  const aviso=xml&&E.destCnpj&&E.destCnpj!==MEI_CNPJ?`<p class="note" style="color:var(--warn)">Atenção: essa nota não está no CNPJ da Aguiar (destinatário ${esc(E.destCnpj)}). Confira se é a nota certa.</p>`:'';
  const novoForn=xml&&E.forn.nome&&!E.distribuidor_id;
  abrirDlg(`${cab(xml?'Nota de entrada pelo XML':'Lançar nota à mão',xml?esc(E.forn.razao||E.forn.nome)+(E.forn.cnpj?' · CNPJ '+esc(E.forn.cnpj):''):'Preencha os produtos que chegaram')}<form class="in" id="fNf">${aviso}
  <div class="f2"><div><label for="nfDi">Fornecedor</label><select id="nfDi">${novoForn?`<option value="">Cadastrar: ${esc(E.forn.nome)}</option>`:'<option value="">—</option>'}${S.dist.filter(d=>d.situacao==='parceiro'||d.id===E.distribuidor_id||(xml&&dg(d.cnpj)===E.forn.cnpj)).map(d=>`<option value="${esc(d.id)}" ${d.id===E.distribuidor_id?'selected':''}>${esc(d.nome)}</option>`).join('')}</select></div>
  <div><label for="nfNum">Número da nota</label><input id="nfNum" value="${esc(E.numero)}" ${xml?'readonly':''}></div><div><label for="nfSer">Série</label><input id="nfSer" value="${esc(E.serie)}" ${xml?'readonly':''}></div>
  <div><label for="nfEm">Emissão</label><input id="nfEm" type="date" value="${esc(E.emissao)}" ${xml?'readonly':''}></div><div><label for="nfEn">Chegou em</label><input id="nfEn" type="date" required value="${esc(E.entrada)}"></div></div>
  <label for="nfCh">Chave de acesso (44 números)</label><input id="nfCh" inputmode="numeric" value="${esc(E.chave)}" ${xml?'readonly':''} placeholder="Opcional: está no papel da nota (DANFE)">
  <h3 style="margin:16px 0 4px">Produtos da nota</h3><p class="note">${xml?'Escolha qual produto do catálogo é cada item e quantas unidades do catálogo vêm em 1 unidade da nota (ex.: 1 caixa = 6 potes). Na próxima nota desse fornecedor eu já lembro.':'Escolha o produto, a quantidade que chegou (na unidade do catálogo) e o valor total de cada item.'}</p>
  <div class="scroll"><table><thead><tr><th>Item</th><th>Produto do catálogo</th>${xml?'<th class="n">Qtd. na nota</th><th class="n">Vem em 1 un.</th>':'<th class="n">Quantidade</th>'}<th class="n">Valor</th><th class="n">${xml?'Impostos':'ST / IPI (R$)'}</th><th class="n">Custo un.</th>${xml?'':'<th></th>'}</tr></thead><tbody>
  ${E.itens.map((i,k)=>`<tr data-k="${k}"><td>${xml?`<b>${esc(i.descricao)}</b><div class="sub">${esc([i.codigo_forn?'cód. '+i.codigo_forn:'',i.ncm?'NCM '+i.ncm:'',i.cfop?'CFOP '+i.cfop:''].filter(Boolean).join(' · '))}</div>`:k+1}</td>
   <td><select data-f="produto_id" aria-label="Produto do catálogo">${optsProd(i.produto_id)}</select>${i.lembrado?'<div class="sub">lembrado da última nota</div>':''}</td>
   ${xml?`<td class="n">${vIn(i.qtd_nf)} ${esc(i.unidade_nf)}</td><td class="n"><input data-f="fator" inputmode="decimal" value="${vIn(i.fator)}" style="width:80px" aria-label="Quantas unidades do catálogo vêm em 1 unidade da nota"><div class="sub" data-q></div></td>`:`<td class="n"><input data-f="qtd_nf" inputmode="decimal" value="${vIn(i.qtd_nf)}" style="width:80px" aria-label="Quantidade"></td>`}
   <td class="n">${xml?brl(i.valor_total)+(n2(i.desconto)?`<div class="sub">desc. ${brl(i.desconto)}</div>`:''):`<input data-f="valor_total" inputmode="decimal" value="${vIn(i.valor_total)}" style="width:96px" aria-label="Valor total do item">`}</td>
   <td class="n">${xml?`<div class="sub">ICMS ${brl(i.icms)}</div>${n2(i.icms_st)?`<div class="sub">ST ${brl(i.icms_st)}</div>`:''}${n2(i.ipi)?`<div class="sub">IPI ${brl(i.ipi)}</div>`:''}`:`<input data-f="icms_st" inputmode="decimal" value="${vIn(i.icms_st)}" style="width:76px" aria-label="ICMS ST"> <input data-f="ipi" inputmode="decimal" value="${vIn(i.ipi)}" style="width:76px" aria-label="IPI">`}</td>
   <td class="n" data-cu></td>${xml?'':`<td><button type="button" class="btn sm" data-rm="${k}" aria-label="Tirar item">✕</button></td>`}</tr>`).join('')}</tbody></table></div>
  ${xml?'':'<button type="button" class="btn sm" id="nfAdd" style="margin-top:8px">Adicionar produto</button>'}
  <div class="f2" style="margin-top:12px">${xml?`<div><label>Produtos</label><input readonly value="${brl(E.valor_produtos)}"></div><div><label>Frete</label><input readonly value="${brl(E.frete)}"></div><div><label>Desconto</label><input readonly value="${brl(E.desconto)}"></div><div><label>ICMS ST + IPI</label><input readonly value="${brl(n2(E.icms_st)+n2(E.ipi))}"></div>`:`<div><label for="nfFr">Frete (R$)</label><input id="nfFr" inputmode="decimal" value="${vIn(E.frete)}"></div><div><label for="nfDs">Desconto (R$)</label><input id="nfDs" inputmode="decimal" value="${vIn(E.desconto)}"></div>`}<div><label>Total da nota</label><input readonly id="nfTot" value=""></div></div>
  <h3 style="margin:16px 0 4px">Pagamento ao fornecedor</h3><p class="note">${E.dupAuto?'A nota não trouxe boletos: ajuste a data e o valor.':'Datas e valores dos boletos que vieram na nota.'} Vai para Contas a pagar no Financeiro, como "Compra de mercadoria".</p>
  <div id="nfDups">${E.dups.map((p,k)=>`<div class="row" data-d="${k}" style="gap:8px;margin:4px 0"><span style="min-width:40px">${k+1}/${E.dups.length}</span><input type="date" data-dv value="${esc(p.venc)}" aria-label="Vencimento" style="max-width:170px"><input data-dval inputmode="decimal" value="${vIn(p.valor)}" aria-label="Valor" style="max-width:130px"></div>`).join('')}</div>
  <div class="row" style="gap:18px;margin-top:10px;flex-wrap:wrap"><label style="margin:0;font-weight:500;display:flex;gap:8px;align-items:center"><input type="checkbox" id="nfPago" style="width:auto;min-height:0"> Já está paga</label><select id="nfConta" aria-label="Conta usada no pagamento" style="max-width:220px" hidden>${S.contas.filter(c=>c.ativo).map(c=>`<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('')}</select>
  <label style="margin:0;font-weight:500;display:flex;gap:8px;align-items:center"><input type="checkbox" id="nfCusto" style="width:auto;min-height:0" checked> Atualizar o custo dos produtos com esta nota</label></div>
  <div class="row sp" style="margin-top:14px"><span class="sub" id="nfRes"></span><div class="row"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar nota</button></div></div></form>`,true);
  const f=$('fNf');
  const ler=()=>{f.querySelectorAll('tr[data-k]').forEach(tr=>{const i=E.itens[+tr.dataset.k];tr.querySelectorAll('[data-f]').forEach(el=>{const k=el.dataset.f;i[k]=k==='produto_id'?(el.value||null):(numIn(el.value)??0)});if(!xml){i.fator=1}});
    if(!xml){E.frete=numIn(val('nfFr'))??0;E.desconto=numIn(val('nfDs'))??0}
    E.dups=[...f.querySelectorAll('[data-d]')].map(r=>({venc:r.querySelector('[data-dv]').value,valor:numIn(r.querySelector('[data-dval]').value)??0}))};
  const conta=()=>{ler();let sem=0;f.querySelectorAll('tr[data-k]').forEach(tr=>{const i=E.itens[+tr.dataset.k],c=custoIt(i,E);
      tr.querySelector('[data-cu]').innerHTML=i.produto_id&&c.un!=null?brl(c.un)+`<div class="sub">por ${esc(unP(i.produto_id))}</div>`:'<span class="sub">—</span>';
      const q=tr.querySelector('[data-q]');if(q)q.textContent=i.produto_id?'entram '+vIn(c.q)+' '+unP(i.produto_id):'';if(!i.produto_id)sem++});
    $('nfTot').value=brl(totNota(E));if(E.dupAuto&&!E.dupEd&&E.dups.length===1){const el=f.querySelector('[data-dval]');E.dups[0].valor=Math.round(totNota(E)*100)/100;if(el)el.value=vIn(E.dups[0].valor)}const sd=E.dups.reduce((s,p)=>s+p.valor,0);
    $('nfRes').textContent=(sem?sem+' item(ns) sem produto: não entram no estoque. ':'')+(Math.abs(sd-totNota(E))>0.05?'Os boletos somam '+brl(sd)+'.':'')};
  f.addEventListener('input',e=>{if(e.target.matches('[data-dval],[data-dv]'))E.dupEd=true});
  conta();f.addEventListener('input',conta);f.addEventListener('change',conta);
  $('nfPago').onchange=()=>$('nfConta').hidden=!$('nfPago').checked;
  if($('nfAdd'))$('nfAdd').onclick=()=>{ler();E.itens.push({n:E.itens.length+1,qtd_nf:1,fator:1,valor_total:0,icms_st:0,ipi:0,icms:0});if(E.dupAuto)E.dups=[];dlgNota(E)};
  f.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{ler();E.itens.splice(+b.dataset.rm,1);if(!E.itens.length)E.itens.push({n:1,qtd_nf:1,fator:1,valor_total:0});if(E.dupAuto)E.dups=[];dlgNota(E)});
  f.onsubmit=async ev=>{ev.preventDefault();ler();
    if(!E.itens.some(i=>i.produto_id)&&!confirm2())return;
    if(!xml){E.numero=val('nfNum');E.serie=val('nfSer');E.emissao=val('nfEm')||null;E.chave=dg(val('nfCh'))||null;E.forn.nome=(distPor(val('nfDi'))||{}).nome||''}
    E.entrada=val('nfEn')||hoje();let di=val('nfDi')||null;
    if(E.chave&&S.compras.some(c=>c.chave===E.chave)){toast('Essa nota já foi lançada (mesma chave de acesso).',5000);return}
    try{
      if(!di&&xml&&E.forn.nome){if(DEMO){toast('Modo de exemplo: nada foi salvo.');return}
        const r=await one(ins('crm_distribuidores',{nome:E.forn.nome,cnpj:E.forn.cnpj||null,cidade:E.forn.cidade||null,uf:E.forn.uf||null,telefone:E.forn.fone||null,situacao:'parceiro'}));di=r&&r.id}
      const pago=$('nfPago').checked,ct=pago?val('nfConta')||null:null,atu=$('nfCusto').checked;
      const its=E.itens.filter(i=>n2(i.qtd_nf)>0||n2(i.valor_total)>0).map((i,k)=>{const c=custoIt(i,E);return[k+1,i.produto_id,i.codigo_forn||null,i.descricao||(S.prod.find(p=>p.id===i.produto_id)||{}).nome||null,i.ncm||null,i.cfop||null,i.unidade_nf||null,n2(i.qtd_nf),n2(i.fator)||1,c.q,n2(i.valor_unit)||(n2(i.qtd_nf)?n2(i.valor_total)/n2(i.qtd_nf):0),n2(i.valor_total),c.ds,c.fr,n2(i.outros),n2(i.icms),n2(i.icms_st),n2(i.ipi),n2(i.pis),n2(i.cofins),Math.round(c.tot*100)/100,c.un==null?null:Math.round(c.un*10000)/10000,atu]});
      if(!its.length){toast('Coloque pelo menos um produto com quantidade.');return}
      const T=['int','uuid','text','text','text','text','text','numeric','numeric','numeric','numeric','numeric','numeric','numeric','numeric','numeric','numeric','numeric','numeric','numeric','numeric','numeric','boolean'];
      const vals=its.map(r=>'('+r.map((v,k)=>L(v)+'::'+T[k]).join(',')+')').join(',');
      const fn=(distPor(di)||{}).nome||E.forn.nome||'fornecedor';
      const dups=E.dups.filter(p=>p.valor>0);
      const fv=dups.map((p,k)=>`(${L(k+1+'/'+dups.length)}::text,${L(p.valor)}::numeric,${L(p.venc||E.entrada)}::date)`).join(',');
      const tI=k=>E.origem==='manual'?its.reduce((s,r)=>s+r[k],0):n2(E[{15:'icms',16:'icms_st',17:'ipi'}[k]]);
      const cab={distribuidor_id:di,fornecedor_nome:E.forn.razao||fn,fornecedor_cnpj:E.forn.cnpj||null,numero:E.numero||null,serie:E.serie||null,chave:E.chave||null,emissao:E.emissao||null,entrada:E.entrada,valor_produtos:E.origem==='manual'?its.reduce((s,r)=>s+r[11],0):n2(E.valor_produtos),frete:n2(E.frete),seguro:n2(E.seguro),desconto:n2(E.desconto),outras:n2(E.outras),icms:tI(15),icms_st:tI(16),ipi:tI(17),pis:n2(E.pis),cofins:n2(E.cofins),total:Math.round(totNota(E)*100)/100,origem:E.origem,xml:E.xml||null};
      const k=Object.keys(cab);
      const q=`with c as (insert into crm_compras(${k.join(',')}) values(${k.map(x=>L(cab[x])).join(',')}) returning id),
i as (insert into crm_compra_itens(compra_id,n,produto_id,codigo_forn,descricao,ncm,cfop,unidade_nf,qtd_nf,fator,qtd,valor_unit,valor_total,desconto,frete,outros,icms,icms_st,ipi,pis,cofins,custo_total,custo_unit,atualiza_custo) select c.id,v.* from c,(values ${vals}) v returning 1)
${fv?`,f as (insert into crm_financeiro(tipo,descricao,categoria,distribuidor_id,parcela,valor,vencimento,pago_em,valor_pago,forma,conta_id,obs) select 'pagar',${L('Nota '+(E.numero?'nº '+E.numero+' · ':'')+fn)},'Compra de mercadoria',${L(di)}::uuid,v.p,v.v,v.d,${pago?L(E.entrada)+'::date':'null'},${pago?'v.v':'null'},null,${L(ct)}::uuid,'compra:'||c.id from c,(values ${fv}) v(p,v,d) returning 1)`:''}
select id from c`;
      await salvar(q,['compras','prod','fin','dist'],'Nota lançada: estoque e custos atualizados');
      const mp={};if(E.forn.cnpj)E.itens.forEach(i=>{if(i.produto_id&&i.codigo_forn)mp[mapKey(E.forn.cnpj,i.codigo_forn)]={p:i.produto_id,f:n2(i.fator)||1}});
      if(Object.keys(mp).length)sql(`insert into config(id,data) values('compras',${J({map:mp})}) on conflict (id) do update set data=coalesce(config.data,'{}'::jsonb)||jsonb_build_object('map',coalesce(config.data->'map','{}'::jsonb)||excluded.data->'map')`).then(()=>carregar(['ccfg'])).catch(()=>{});
      fechar();
    }catch(e){if(e&&e.code!=='demo'&&/crm_compras_chave/.test(String(e.message||'')))toast('Essa nota já foi lançada (mesma chave de acesso).',5000)}};
}
function confirm2(){toast('Nenhum item está ligado a um produto do catálogo: escolha o produto de cada item para dar entrada no estoque.',6000);return false}
function fichaNota(c){if(!c)return;
  const par=S.fin.filter(f=>f.obs==='compra:'+c.id),pagos=par.filter(f=>f.pago_em);
  const nm=id=>(S.prod.find(p=>p.id===id)||{}).nome;
  abrirDlg(`${cab('Nota '+(c.numero?'nº '+c.numero:'sem número'),esc((distPor(c.distribuidor_id)||{}).nome||c.fornecedor_nome||'')+' · chegou em '+fd(c.entrada)+(c.emissao?' · emitida '+fd(c.emissao):''))}
  ${c.chave?`<p class="sub" style="word-break:break-all">Chave ${esc(c.chave)}</p>`:''}
  <div class="kpis"><div><span>Total da nota</span><b>${brl(c.total)}</b></div><div><span>Produtos</span><b>${brl(c.valor_produtos)}</b><em>${n2(c.desconto)?'desconto '+brl(c.desconto):''}</em></div><div><span>Impostos</span><b>${brl(n2(c.icms_st)+n2(c.ipi))}</b><em>ST ${brl(c.icms_st)} · IPI ${brl(c.ipi)} · ICMS destacado ${brl(c.icms)}</em></div><div><span>Frete</span><b>${brl(c.frete)}</b></div></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Item da nota</th><th>Produto do catálogo</th><th class="n">Entrou</th><th class="n">Valor</th><th class="n">ICMS</th><th class="n">ST</th><th class="n">IPI</th><th class="n">Custo un.</th></tr></thead><tbody>
  ${(c.itens||[]).map(i=>`<tr><td>${esc(i.descricao||'')}<div class="sub">${esc([i.codigo_forn?'cód. '+i.codigo_forn:'',i.ncm?'NCM '+i.ncm:'',vIn(i.qtd_nf)+' '+(i.unidade_nf||'')].filter(Boolean).join(' · '))}</div></td><td>${esc(nm(i.produto_id)||'—')}</td><td class="n">${i.entrou?vIn(i.qtd):'<span class="sub">não</span>'}</td><td class="n">${brl(i.valor_total)}</td><td class="n">${brl(i.icms)}</td><td class="n">${brl(i.icms_st)}</td><td class="n">${brl(i.ipi)}</td><td class="n">${i.custo_unit!=null?brl(i.custo_unit):'—'}</td></tr>`).join('')}</tbody></table></div>
  <h3 style="margin:16px 0 4px">Pagamento</h3>${par.length?par.map(f=>`<div class="row sp" style="margin:4px 0"><span>${esc(f.parcela||'')} · vence ${fd(f.vencimento)}</span><span>${brl(f.valor)} ${f.pago_em?'<span class="tag ok">paga</span>':'<span class="tag">em aberto</span>'}</span></div>`).join(''):'<p class="sub">Sem lançamento no Financeiro.</p>'}
  <div class="row sp" style="margin-top:16px"><button type="button" class="btn" id="nfDel">Excluir nota</button><div class="row"><button type="button" class="btn pri" id="nfAv">Anotar avaria desta nota</button><button type="button" class="btn" data-x>Fechar</button></div></div>`,true);
  $('nfAv').onclick=()=>dlgAvaria(c);
  $('nfDel').onclick=()=>{const avs=avarias().filter(a=>a.compra===c.id);if(avs.some(avPaga)){toast('Uma avaria desta nota teve desconto abatido de uma conta já paga. Reabra a conta no Financeiro antes.',6000);return}
    abrirDlg(`${cab('Excluir esta nota?')}<p>O estoque volta ao que era antes${pagos.length?'. As parcelas já pagas ficam no Financeiro; as em aberto são apagadas.':' e as contas a pagar dela são apagadas.'}${avs.length?' As avarias anotadas nela também são apagadas.':''} O custo dos produtos não volta sozinho: se precisar, corrija na ficha do produto.</p><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-x>Cancelar</button><button class="btn pri" id="nfDelOk">Excluir</button></div>`);
    $('nfDelOk').onclick=async()=>{try{await salvar(avs.flatMap(avApaga).map(x=>x+';\n').join('')+`delete from crm_financeiro where obs=${L('compra:'+c.id)} and pago_em is null; update crm_financeiro set obs=null where obs=${L('compra:'+c.id)}; delete from crm_compras where id=${L(c.id)}`,['compras','prod','fin','avar'],'Nota excluída e estoque ajustado');fechar()}catch(e){}}};
}

async function diagnosticar(e){
  const d={erro:{code:e&&e.code||null,message:e&&e.message?String(e.message).slice(0,400):String(e).slice(0,400),server:e&&e.server||null,retryable:!!(e&&e.retryable)}};
  try{const lt=await mcp.listTools();d.conectores=(lt.servers||[]).map(x=>({nome:x.server,tipo:x.kind||'connector',status:x.authStatus,ferramentas:(x.tools||[]).map(t=>t.name).slice(0,12)}))}catch(x){d.conectores='erro: '+(x&&x.code||x)}
  try{const r=await sql('select 1 as ok');d.teste_simples=JSON.stringify(r).slice(0,120)}catch(x){d.teste_simples='falhou: '+(x&&x.code||'')+' '+String(x&&x.message||x).slice(0,200)}
  return d;
}
async function carregarSeparado(){for(const k of Object.keys(Q)){const r=await lerComRetry(Q[k]);S[k]=(r&&r.x)||[]}S.cli.sort((a,b)=>String(a.nome).localeCompare(String(b.nome)));carregado=new Date();$('status').textContent='Atualizado às '+pad(carregado.getHours())+':'+pad(carregado.getMinutes())}
function pushInicio(){const id=new URLSearchParams(location.search).get('conv');
  if(id){try{history.replaceState(null,'',location.pathname+'#atend')}catch(e){}pushAbre(id)}
  if(WA.ok===null&&view!=='atend')waCarregar().then(pushBadge).catch(()=>{})}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&APP&&sb&&WA.ok&&view!=='atend')waCarregar().then(pushBadge).catch(()=>{})});
async function entrarApp(){
  $('gateMsg').textContent='Carregando os dados da Aguiar…';$('login').hidden=true;
  try{await carregar();$('gate').hidden=true;$('app').hidden=false;$('sair').hidden=false;render();pushInicio();zapEntra()}
  catch(e){if(e&&e.code==='sem_acesso'){await sb.auth.signOut();mostrarLogin(errMsg(e));return}
    $('gateMsg').textContent=errMsg(e);$('gateRetry').hidden=false;$('gateDemo').hidden=false}
}
function mostrarLogin(msg){$('gate').hidden=false;$('app').hidden=true;$('login').hidden=false;$('gateMsg').textContent='Entre com o e-mail e a senha que você usa no app Rota.';$('lMsg').textContent=msg||'';$('gateDemo').hidden=false}
async function iniciarApp(){
  const C=window.AGUIAR_CONFIG||{};
  if(!sb){if(!window.supabase||!C.supabaseUrl){$('gateMsg').textContent='Não foi possível carregar o acesso ao banco. Confira a internet e recarregue a página.';$('gateRetry').hidden=false;return}
    sb=window.supabase.createClient(C.supabaseUrl,C.supabaseKey);
    sb.auth.onAuthStateChange(async ev=>{if(ev==='PASSWORD_RECOVERY'){const n=prompt('Digite a nova senha (mínimo 6 caracteres):');if(n&&n.length>=6){const{error}=await sb.auth.updateUser({password:n});toast(error?'Não deu para trocar a senha: '+error.message:'Senha trocada.')}}if(ev==='SIGNED_OUT'){S&&Object.keys(S).forEach(k=>S[k]=[])}})}
  const{data}=await sb.auth.getSession();
  if(data&&data.session)return entrarApp();
  mostrarLogin();
}
async function iniciar(){
  if(APP)return iniciarApp();
  $('gateRetry').hidden=true;$('gateDemo').hidden=true;$('gateCopy').hidden=true;$('gateDet').textContent='';$('gateMsg').textContent='Conectando ao banco de dados da Aguiar…';
  try{
    if(!mcp)mcp=await (window.claude?window.claude.use('mcp'):Promise.resolve(null));
    if(!mcp){$('gateMsg').textContent='Esta visualização não deu acesso aos conectores. Abra o CRM pela lista de Artefatos do claude.ai (menu lateral do Claude), não pela prévia.';$('gateRetry').hidden=false;$('gateDemo').hidden=false;return}
    try{await carregar()}
    catch(e1){
      // plano B: uma tabela por vez (resposta menor por chamada)
      $('gateMsg').textContent='Tentando de outro jeito…';
      await carregarSeparado();
    }
    $('gate').hidden=true;$('app').hidden=false;render();
  }catch(e){
    $('gateMsg').textContent=errMsg(e);
    $('gateDet').textContent='Verificando o que aconteceu…';
    const d=await diagnosticar(e);diagTxt=JSON.stringify(d,null,1);
    const sup=Array.isArray(d.conectores)?d.conectores.find(c=>/supabase/i.test(c.nome)):null;
    let dica='';
    if(Array.isArray(d.conectores)&&!sup)dica='O CRM não encontrou nenhum conector chamado Supabase nesta conta. Conectores visíveis: '+(d.conectores.map(c=>c.nome).join(', ')||'nenhum')+'.';
    else if(sup&&sup.status==='needs_reauth')dica='O Supabase precisa ser reconectado em Configurações, Conectores.';
    else if(String(d.teste_simples).startsWith('falhou'))dica='Até uma consulta mínima falhou: '+d.teste_simples;
    else dica='A consulta mínima funcionou; o problema é no carregamento completo.';
    $('gateDet').textContent=dica+' · Código: '+(d.erro.code||'nenhum')+(d.erro.message?' · '+d.erro.message.slice(0,200):'');
    $('gateRetry').hidden=false;$('gateDemo').hidden=false;$('gateCopy').hidden=false;
  }
}
$('gateCopy').onclick=async()=>{try{await navigator.clipboard.writeText(diagTxt);toast('Diagnóstico copiado. Cole na conversa com o Claude.')}catch(e){$('gateDet').textContent=diagTxt}};
$('gateDemo').onclick=async()=>{DEMO=true;WA.ok=null;WA.sel=null;waDemoDados=null;await carregar();$('gate').hidden=true;$('app').hidden=false;$('demoBar').hidden=false;render();zapEntra()};
$('demoSair').onclick=()=>{DEMO=false;WA.ok=null;WA.sel=null;WA.st=null;$('demoBar').hidden=true;$('app').hidden=true;$('gate').hidden=false;$('sair')&&($('sair').hidden=true);iniciar()};
$('gateRetry').onclick=iniciar;
if($('login')){
  $('login').onsubmit=async e=>{e.preventDefault();const em=$('lEmail').value.trim().toLowerCase(),pw=$('lSenha').value;if(!em||!pw){$('lMsg').textContent='Preencha o e-mail e a senha.';return}
    $('lMsg').textContent='Entrando…';const{error}=await sb.auth.signInWithPassword({email:em,password:pw});
    if(error){$('lMsg').textContent=/invalid/i.test(error.message)?'E-mail ou senha incorretos.':/confirm/i.test(error.message)?'Confirme seu e-mail primeiro (veja a caixa de entrada).':'Não foi possível entrar: '+error.message;return}
    $('lSenha').value='';entrarApp()};
  $('lEsq').onclick=async e=>{e.preventDefault();const em=$('lEmail').value.trim().toLowerCase();if(!em){$('lMsg').textContent='Digite seu e-mail acima e toque em "Esqueci a senha" de novo.';return}
    const{error}=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.href.split('#')[0]});$('lMsg').textContent=error?'Não foi possível enviar: '+error.message:'Enviamos um link para '+em+'. Abra o e-mail neste aparelho para criar a senha nova.'};
  $('sair').onclick=async()=>{if(!confirm('Sair do CRM neste aparelho?'))return;await sb.auth.signOut();$('sair').hidden=true;mostrarLogin('Você saiu.')};
}
if(APP&&'serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
window.addEventListener('hashchange',()=>{if(zapLe()){if(!$('app').hidden)zapEntra();return}const v=location.hash.slice(1);if(VIEWS.includes(v)&&v!==view){view=v;render()}});
iniciar();
}
