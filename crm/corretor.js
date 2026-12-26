// Corretor do Atendimento: roda só neste aparelho, sem custo e sem mandar a conversa para ninguém.
// Lista em corretor.txt (da palavra mais usada para a menos usada; ver tools/corretor/gera.py). Só sugere, nunca troca sozinho.
(function(g){
const sem=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const CERTO={vc:'você',vcs:'vocês',voc:'você',tb:'também',tbm:'também',tmb:'também',pq:'porque',q:'que',n:'não','ñ':'não',hj:'hoje',msg:'mensagem',obg:'obrigado',dps:'depois',qdo:'quando',qnd:'quando',qto:'quanto',qnt:'quanto',cmg:'comigo',mto:'muito',mt:'muito',mta:'muita',eh:'é',td:'tudo',tds:'todos',vlw:'valeu',agr:'agora',pfv:'por favor',pf:'por favor',blz:'beleza',ta:'tá',to:'tô',ne:'né',la:'lá',ai:'aí',concerteza:'com certeza',derrepente:'de repente',porisso:'por isso',apartir:'a partir',oque:'o que',denovo:'de novo',quizer:'quiser',quizerem:'quiserem',pedio:'pediu',nois:'nós',compania:'companhia',excessão:'exceção',excessao:'exceção',ancioso:'ansioso',seje:'seja',esteje:'esteja',menas:'menos',emcomenda:'encomenda',intrega:'entrega',intregar:'entregar',entregua:'entrega',atravez:'através',vose:'você',voçe:'você','voçê':'você',naum:'não',axo:'acho',vamo:'vamos',bulacha:'bolacha',bulachinha:'bolachinha',biscoitu:'biscoito',pasoca:'paçoca',pasoquinha:'paçoquinha',passoca:'paçoca'};
// palavras do dia a dia da Aguiar: ganham na dúvida entre duas correções
const NOSSAS=new Set('pedido pedidos entrega entregas entregar entregue bolachinha bolachinhas bolacha biscoito biscoitos paçoca paçocas goma fardo fardos caixa caixas doce doces tempero temperos cliente clientes boleto boletos pagamento pagamentos preço preços valor produto produtos mercadoria estoque amanhã semana segunda terça quarta quinta sexta sábado bairro endereço catálogo mensagem obrigado obrigada mercadinho quantidade unidade unidades confirmar confirmado receber recebeu'.split(' '));
// "esta" e "da" só viram "está" e "dá" quando a palavra seguinte deixa claro
const ESTA=/^(tudo|certo|certa|pago|paga|pronto|pronta|aberto|aberta|fechado|fechada|em|no|na|sem|com|bom|boa|faltando|atrasado|atrasada|confirmado|confirmada|separado|separada|disponível|vencido|vencida|a|aí|aqui|ok|.{2,}(ando|endo|indo))$/;
let pos=null,lig=null;
function carrega(txt){pos=new Map();lig=new Map();txt.split('\n').forEach((w,i)=>{if(!w)return;pos.set(w,i);const s=sem(w);if(!lig.has(s))lig.set(s,w)});NOSSAS.forEach(w=>{if(!pos.has(w))pos.set(w,300);lig.set(sem(w),w)})}
const LE='abcdefghijklmnopqrstuvwxyz';
function perto(s){let m=null,mp=1e9;const v=(x,peso)=>{const w=lig.get(x);if(!w)return;const p=(NOSSAS.has(w)?25:300+pos.get(w))*peso;if((pos.get(w)<9000||NOSSAS.has(w))&&p<mp){mp=p;m=w}};
  for(let i=1;i<=s.length;i++){const a=s.slice(0,i),b=s.slice(i);
    if(b){v(a+b.slice(1),b[0]===a[i-1]?.3:1);if(b.length>1)v(a+b[1]+b[0]+b.slice(2),.4)}
    for(const c of LE){if(b)v(a+c+b.slice(1),1.5);v(a+c+b,c===a[i-1]||c===b[0]?.5:1.2)}}
  return m}
// devolve a palavra certa, ou null se não há o que mudar
function palavra(p,meio,sabe,prox,nomes){const b=p.toLowerCase();
  if(b==='esta'&&ESTA.test(prox))return'está';if(b==='da'&&/^(pra|para|certo)$/.test(prox))return'dá';
  if(sabe(b)||(p.length>1&&p===p.toUpperCase()))return null;
  if(meio&&p[0]!==p[0].toLowerCase())return null; // nome próprio
  if(b in CERTO)return CERTO[b];
  if(b.length<2||pos.has(b)||/-/.test(b)||/(.)\1\1/.test(b)||/^(k+|(ha|he|hu|hua|rs)+h?)$/.test(b))return null;
  const s=sem(b),w=lig.get(s);if(w)return w===b?null:w;
  return b.length>3&&!nomes(b)&&/[aeiouy]/.test(s)?perto(s):null}
const maiu=(t)=>t.charAt(0).toUpperCase()+t.slice(1);
// txt: o que foi digitado; o.sabe(palavra): o que a pessoa disse que está certo; o.nomes(palavra): nomes de clientes e produtos (só acento é sugerido); o.digitando: não olha a última palavra
function corrige(txt,o){o=o||{};if(!pos)return null;const sabe=o.sabe||(()=>false),nomes=o.nomes||(()=>false),tk=txt.match(/(?:https?:\/\/|www\.)\S+|\S+@\S+|[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*(?![\p{L}\d])|\d[^\s]*|\p{L}+\d\S*|\s+|[^\s\p{L}\d]/gu)||[];
  const sai=[],trocas=[];let ini=true;
  tk.forEach((t,i)=>{if(/^\s+$/.test(t)){if(/\n/.test(t))ini=true;sai.push([/\n/.test(t)||i===0||i===tk.length-1?t:' ',0]);return}
    if(/^[\p{L}\p{M}'’-]+$/u.test(t)){let n=null;if(!(o.digitando&&i===tk.length-1))n=palavra(t,!ini,sabe,/^\s+$/.test(tk[i+1]||'')?(tk[i+2]||'').toLowerCase():'',nomes);const c=n||t;
      if(n){trocas.push(t);sai.push([ini||t[0]!==t[0].toLowerCase()?maiu(c):c,1])}else sai.push([ini&&!sabe(t.toLowerCase())?maiu(t):t,0]);ini=false;return}
    if(/^[.!?]$/.test(t)){if(/^\s/.test(tk[i+1]||' '))ini=true}else if(/[\d\p{L}]/u.test(t))ini=false;if(/^[,.!?]$/.test(t)){const a=sai[sai.length-1];if(a&&a[0]===' '&&/^\p{L}+$/u.test(tk[i-2]||''))sai.pop()}
    sai.push([t,0]);if(t===','&&/^\p{L}/u.test(tk[i+1]||''))sai.push([' ',0])});
  return{texto:sai.map(x=>x[0]).join(''),partes:sai,trocas}}
g.AguiarCorretor={carrega,corrige,pronto:()=>!!pos};
})(typeof window!=='undefined'?window:globalThis);
