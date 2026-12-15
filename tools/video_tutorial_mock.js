(function(){
const iso=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const regioes=[{id:'r2',nome:'Centro e arredores',tipo:'semana',dia:2,bairros:['Centro','Santo Antônio','Getúlio Vargas']},{id:'r1',nome:'América e vizinhos',tipo:'semana',dia:1,bairros:['América','Siqueira Campos']},{id:'r5',nome:'Farolândia e Zona Sul',tipo:'semana',dia:5,bairros:['Farolândia','Atalaia']},{id:'r3',nome:'Zona Norte e Socorro',tipo:'semana',dia:3,bairros:['Santos Dumont'],cidades:['N. Sra. do Socorro']}];
const cli=[];[['Mercadinho Central','Centro','Rua João Pessoa, 120'],['Mercearia Santo Antônio','Santo Antônio','Rua Itabaiana, 45'],['Bomboniere Doce Lar','Centro','Rua Laranjeiras, 300'],['Mercadinho Getúlio','Getúlio Vargas','Av. Pedro Calazans, 88'],['Supermercado Bom Preço','Farolândia','Av. Murilo Dantas, 900'],['Mercearia Dona Maria','Siqueira Campos','Rua Bahia, 210'],['Padaria Pão Quente','Farolândia','Rua Rio Grande do Sul, 15'],['Mercadinho São José','América','Rua Argentina, 700']].forEach((x,i)=>{const L={Centro:[-10.911,-37.053],'Santo Antônio':[-10.905,-37.06],'Getúlio Vargas':[-10.913,-37.061],Farolândia:[-10.97,-37.06],'Siqueira Campos':[-10.915,-37.072],América:[-10.923,-37.082]}[x[1]];cli.push({id:'c'+i,data:{nome:x[0],bairro:x[1],end:x[2],cidade:'Aracaju',lat:L[0]+i*0.002,lng:L[1]-i*0.0015,status:'ativo',tel:'79 99999-00'+(10+i)}})});
const pro=[];['Farolândia','Farolândia','Atalaia','América','Santos Dumont'].forEach((b,i)=>pro.push({id:'p'+i,data:{nome:'Mercadinho '+b+' '+i,tipo:'Mercadinho',bairro:b,cidade:'Aracaju',end:'Rua '+i+', 10',tel:'79 99999-000'+i,status:'novo',desde:iso(-1),...(i!==2?{lat:-10.97+i*0.002,lng:-37.06}:{})}}));
pro.push({id:'p9',data:{nome:'Mercearia Socorro',bairro:'São Brás',cidade:'Nossa Senhora do Socorro',status:'novo'}});
const dias=[];for(let k=1;k<=0;k++){const res={};for(let j=0;j<6;j++)res['c'+j]={r:(k<=3&&j>0)?'sem_venda':(j<3?'venda':'sem_venda'),v:(k<=3&&j>0)?0:200,h:'10:00'};dias.push({id:iso(-k),data:{res}})}
const T={clientes:cli,prospects:pro,config:[{id:'geral',data:{regioes,lat:-10.92,lng:-37.07}}],dias,
 crm_produtos:[{id:'x1',nome:'Biscoito de goma Rio Real 70g (30 un.)',unidade:'fardo',preco:42,estoque:20},{id:'x2',nome:'Bolachinha de goma Rio Real 35g (50 un.)',unidade:'fardo',preco:38,estoque:11},{id:'x3',nome:'Paçoca Big Rolha (20 un.)',unidade:'pote',preco:16,estoque:117},{id:'x4',nome:'Paçoca Molecão (30 un.)',unidade:'pote',preco:18,estoque:12}],
 crm_pedido_itens:[{produto_id:'x4',qtd:60}],crm_distribuidores:[{id:'d1',nome:'Amendolândia',telefone:'79 98888-7777'}],crm_visitas:[],crm_pedidos:[]};
window.__up=[];
function B(t){this.t=t;this.f=[];this.one=false}
['select','gte','lt','lte','in','neq','order','limit','not','or'].forEach(m=>B.prototype[m]=function(){return this});
B.prototype.eq=function(c,v){if(c==='id')this.f.push(v);return this};
B.prototype.maybeSingle=function(){this.one=true;return this};B.prototype.single=B.prototype.maybeSingle;
B.prototype.upsert=function(o){window.__up.push([this.t,o]);const a=T[this.t]||(T[this.t]=[]);[].concat(o).forEach(r=>{const i=a.findIndex(x=>x.id===r.id);if(i<0)a.push(r);else a[i]=r});this.done=true;return this};
B.prototype.update=function(){this.done=true;return this};B.prototype.insert=B.prototype.update;B.prototype.delete=B.prototype.update;
B.prototype.then=function(res,rej){let d=T[this.t]||[];if(this.f.length)d=d.filter(x=>this.f.includes(x.id));if(this.one)d=d[0]||null;return Promise.resolve({data:this.done?null:d,error:null}).then(res,rej)};
window.supabase={createClient:()=>({from:t=>new B(t),auth:{getSession:async()=>({data:{session:{user:{email:'t@t'}}}}),onAuthStateChange(){}},storage:{from:()=>({})},rpc:async()=>({data:null,error:null})})};
})();
