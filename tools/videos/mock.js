// supabase-js de mentira para gravar o vídeo (dados fictícios)
(function(){
const H=new Date(),iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const hoje=iso(H),ago=n=>{const d=new Date();d.setDate(d.getDate()-n);return iso(d)};
const dow=H.getDay();
const C=[['Mercadinho Bom Preço','América',-10.92431,-37.08081],['Mercearia Dois Irmãos','América',-10.92286,-37.0832],['Panificadora Sol','América',-10.92166,-37.08429],['Açougue Boa Carne','América',-10.915037,-37.082087],['Frios do Centro','América',-10.919326,-37.081322],['Mercadinho Paraíso','Novo Paraíso',-10.92786,-37.0879],['Empório Sul','Novo Paraíso',-10.9252,-37.09258],['Mercearia Olaria','Olaria',-10.9005,-37.08839],['Supermercado Castelo','Castelo Branco',-10.9103,-37.07343],['Casa de Carnes Suíça','Suíssa',-10.92021,-37.06615],['Mercearia Esperança','Siqueira Campos',-10.92192,-37.07369],['Lanchonete Siqueira','Siqueira Campos',-10.92035,-37.0748],['Mercado Popular','Siqueira Campos',-10.92145,-37.07151],['Supermercado Avenida','Siqueira Campos',-10.906541,-37.070552]];
const clientes=C.map((c,i)=>({id:'c'+i,data:{nome:c[0],bairro:c[1],cidade:'Aracaju',end:'Rua '+(i+1),lat:c[2],lng:c[3],aprox:false,status:'ativo',dias:[dow],regiao:'r1',tel:'79999990000',cnpj:'12345678000'+String(100+i),ie:'27123456'+i,email:'contato@exemplo.com'}}));
const regioes=[{id:'r1',dia:dow,nome:'América e vizinhos',tipo:'semana',bairros:['América','Siqueira Campos','Novo Paraíso','Castelo Branco','Suíssa','Olaria']}];
const cfg={lat:-10.9245,lng:-37.079,volta:true,regioes,nfUrl:'https://www.sefaz.se.gov.br'};
const it=(d,q,p)=>({descricao:d,qtd:q,preco:p,produto_id:'p1',crm_produtos:{ncm:'19053100',unidade:'fardo'}});
const notas=[
 {id:'n1',numero:41,data:hoje,total:216,forma_pagamento:'Pix',nf_status:'pendente',nf_numero:null,nf_arquivo:null,cliente_id:'c0',crm_pedido_itens:[it('Biscoito de goma Rio Real 70 g',4,38),it('Paçoca Molecão',2,32)]},
 {id:'n2',numero:39,data:ago(1),total:152,forma_pagamento:'Dinheiro',nf_status:'pendente',nf_numero:null,nf_arquivo:null,cliente_id:'c10',crm_pedido_itens:[it('Bolachinha Rio Real 35 g',4,38)]},
 {id:'n3',numero:35,data:ago(2),total:190,forma_pagamento:'A prazo (fiado)',nf_status:'emitida',nf_numero:'1023',nf_arquivo:'n3/nota-1023.pdf',cliente_id:'c5',crm_pedido_itens:[it('Pé de Moça',5,38)]},
 {id:'n4',numero:31,data:ago(3),total:114,forma_pagamento:'Pix',nf_status:'enviada',nf_numero:'1021',nf_arquivo:'n4/nota-1021.pdf',cliente_id:'c8',crm_pedido_itens:[it('Crocante',3,38)]},
 {id:'n5',numero:28,data:ago(4),total:228,forma_pagamento:'Cartão',nf_status:'enviada',nf_numero:'1019',nf_arquivo:'n5/nota-1019.pdf',cliente_id:'c12',crm_pedido_itens:[it('ChocoMoça',6,38)]}];
const produtos=[{id:'p1',nome:'Biscoito de goma Rio Real 70 g',unidade:'fardo',preco:38,preco_atacado:34.2,atacado_min:6,estoque:40},{id:'p2',nome:'Bolachinha Rio Real 35 g',unidade:'fardo',preco:38,preco_atacado:34.2,atacado_min:6,estoque:30},{id:'p3',nome:'Paçoca Molecão',unidade:'pote',preco:32,preco_atacado:28.8,atacado_min:6,estoque:20}];
function q(t){const st={t,f:{},one:false};const r=()=>{let d=[];
  if(t==='clientes')d=clientes;else if(t==='config')d=[{id:'geral',data:cfg}];else if(t==='crm_pedidos')d=st.f.nf_status?notas:[];else if(t==='crm_produtos')d=produtos;else if(t==='dias')d=st.f.id?[{id:st.f.id,data:{res:{}}}]:[];
  return{data:st.one?(d[0]||null):d,error:null}};
  const p=new Proxy({},{get(_,k){if(k==='then')return(a,b)=>Promise.resolve(r()).then(a,b);if(k==='maybeSingle'||k==='single')return()=>{st.one=true;return p};return(...a)=>{if(k==='in'||k==='eq')st.f[a[0]]=a[1];return p}}});return p}
const auth={getSession:async()=>({data:{session:{user:{email:'vlamir@aguiar.com.br'}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})};
window.supabase={createClient:()=>({from:q,rpc:async()=>({data:[],error:null}),auth,storage:{from:()=>({upload:async()=>({error:null}),download:async()=>({data:new Blob(['x'],{type:'application/pdf'}),error:null}),createSignedUrl:async()=>({data:{signedUrl:'https://exemplo'},error:null})})}})};
})();
