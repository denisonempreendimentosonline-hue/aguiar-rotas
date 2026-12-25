// "Vem brincar com o Titi" (19/12): quiz rápido de 10 perguntas sorteadas de QZ.
// Pontos: 100 por acerto + bônus de tempo (até 50) + bônus de sequência. Recorde em localStorage aguiar-quiz.
// Abre com window.abreQuiz() ou qualquer elemento com data-quiz.
(function(){
  const QZ=[
   ['De que é feito o biscoito de goma?',['Goma de mandioca (polvilho)','Farinha de trigo','Fubá de milho','Farinha de arroz'],'A receita tradicional usa a goma da mandioca, o polvilho. Por isso ele derrete na boca.'],
   ['A palavra "paçoca" vem de qual língua?',['Tupi','Português','Espanhol','Francês'],'Vem do tupi e lembra o pilão, onde o amendoim era socado com farinha.'],
   ['Qual é o ingrediente principal da paçoca?',['Amendoim','Castanha de caju','Coco','Milho'],'Amendoim torrado e moído com açúcar e farinha.'],
   ['Em qual festa o amendoim mais vende no Nordeste?',['São João','Carnaval','Natal','Páscoa'],'No São João, paçoca e pé de moleque são campeões. Reforce o estoque em maio!'],
   ['O pé de moleque é feito de amendoim e...',['Rapadura ou açúcar queimado','Leite condensado','Chocolate','Queijo'],'Amendoim com rapadura ou açúcar em ponto de bala.'],
   ['O amendoim nasce onde?',['Embaixo da terra','No alto de árvores','Em cachos, como uva','Dentro de uma fruta'],'A flor se abaixa até o chão e a vagem cresce enterrada. Curioso, né?'],
   ['O amendoim é parente de qual alimento?',['Do feijão','Da castanha','Do coco','Do milho'],'Ele não é castanha: é uma leguminosa, da família do feijão e da ervilha.'],
   ['Qual é a capital de Sergipe?',['Aracaju','Maceió','Salvador','Lagarto'],'Aracaju, a casa da Aguiar!'],
   ['Em que ano Aracaju foi fundada?',['1855','1500','1922','1960'],'Aracaju foi fundada em 17 de março de 1855 e virou capital no lugar de São Cristóvão.'],
   ['Qual é o menor estado do Brasil em área?',['Sergipe','Alagoas','Rio de Janeiro','Espírito Santo'],'Sergipe é o menor estado, mas tem muito comércio para a gente atender!'],
   ['Onde os doces pequenos vendem mais no mercadinho?',['Perto do caixa, à vista','No fundo da loja','Guardados no estoque','Na prateleira mais alta'],'Doce barato é compra por impulso: deixe perto do caixa, na altura dos olhos.'],
   ['De onde é nativa a mandioca?',['América do Sul','Europa','Ásia','África'],'Os povos indígenas já plantavam mandioca muito antes de 1500.'],
   ['Goiabada com queijo tem qual apelido famoso?',['Romeu e Julieta','Casal 20','Doce de casamento','Par perfeito'],'Romeu e Julieta: o par que nunca se separa.'],
   ['Qual é o nome do mascote entregador da Aguiar?',['Titi','Zezé','Bibi','Tatá'],'Sou eu, o Titi! Uma águia de boné azul.'],
   ['Qual é o pedido mínimo na loja da Aguiar?',['R$ 100','R$ 10','R$ 500','Não tem mínimo'],'R$ 100, e o preço de atacado entra sozinho na quantidade.'],
   ['O quebra-queixo é feito principalmente de...',['Coco','Amendoim','Banana','Leite'],'Coco com açúcar ou rapadura, bem firme. Daí o apelido!'],
   ['A tapioca é feita com...',['Goma de mandioca','Farinha de trigo','Massa de milho','Arroz moído'],'A mesma família do biscoito de goma: tudo vem da mandioca.'],
   ['A águia enxerga como, comparada a uma pessoa?',['Muito melhor, umas 4 vezes','Igual','Pior','Só enxerga de noite'],'A águia vê um coelho a mais de 2 km de distância. Por isso o Titi nunca erra o endereço!'],
   ['"Rio Real", marca do nosso biscoito de goma, também é nome de...',['Uma cidade da Bahia','Um rio da Europa','Um bairro de Aracaju','Um time de futebol'],'Rio Real fica na Bahia, pertinho da divisa com Sergipe.'],
   ['Como deixar o biscoito de goma crocante por mais tempo?',['Guardar em pote bem fechado','Deixar o pacote aberto','Guardar na geladeira úmida','Deixar no sol'],'Ar e umidade amolecem o biscoito. Pote fechado e lugar seco!'],
   ['A cajuína é uma bebida típica de qual estado?',['Piauí','Rio Grande do Sul','Paraná','Amazonas'],'A cajuína é feita do suco do caju, clarificado e cozido. Patrimônio do Piauí.'],
   ['Como chega o pedido feito no site da Aguiar?',['Na rota do seu bairro','Pelo correio','Por drone','Você busca em São Paulo'],'O Vlamir leva na próxima passada da rota pelo seu bairro.'],
   ['O que é o "preço de atacado" da loja?',['Preço menor ao levar mais unidades','Preço de fim de semana','Preço só para quem tem CNPJ','Taxa de entrega'],'Bateu a quantidade, o preço cai sozinho no carrinho.'],
   ['Doce de leite é feito de leite e...',['Açúcar','Sal','Café','Farinha'],'Leite e açúcar no fogo baixo, mexendo com paciência.'],
   ['Qual fruta é a base da bananada?',['Banana','Goiaba','Caju','Manga'],'Essa foi fácil! Banana cozida com açúcar até dar ponto de corte.'],
   ['O que significa "fardo" na venda do biscoito?',['Um pacote grande com vários pacotinhos','Um biscoito quebrado','Uma caixa vazia','Um tipo de recheio'],'O fardo junta vários pacotes: melhor para o comércio repor a prateleira.']
  ];
  const N=10,SEG=20,CH='aguiar-quiz';
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const T=p=>window.titi?titi(p):'';
  const mist=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
  const rec=()=>{try{return JSON.parse(localStorage.getItem(CH)||'{}')}catch(e){return{}}};
  const css=`
#quiz{position:fixed;inset:0;z-index:60;background:rgba(3,11,38,.7);display:flex;align-items:center;justify-content:center;padding:14px}
#quiz .qb{width:min(520px,100%);max-height:calc(100dvh - 28px);overflow:auto;background:linear-gradient(180deg,#0A2A8F,#061A5C);color:#fff;border-radius:22px;border:2px solid #E8AF3D;box-shadow:0 20px 60px rgba(0,0,0,.45);padding:18px 18px 20px;position:relative}
#quiz .qx{position:absolute;top:8px;right:8px;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff;font-size:22px;cursor:pointer}
#quiz .qt{display:grid;grid-template-columns:86px minmax(0,1fr);gap:12px;align-items:center;margin:4px 40px 12px 0}
#quiz .qt svg,#quiz .qt img{width:86px;height:auto}#quiz h2{margin:0;font:700 21px/1.2 Cinzel,serif;color:#E8AF3D}#quiz .qt p{margin:4px 0 0;color:#BFD6FF;font-size:14.5px}
#quiz .hud{padding-right:44px;display:flex;justify-content:space-between;gap:8px;font-size:13.5px;color:#BFD6FF;margin-bottom:8px}#quiz .hud b{color:#fff}
#quiz .tmp{height:8px;border-radius:99px;background:rgba(255,255,255,.15);overflow:hidden;margin-bottom:14px}#quiz .tmp i{display:block;height:100%;background:linear-gradient(90deg,#E8AF3D,#FFD978);width:100%}
#quiz .pq{font-size:18px;font-weight:700;margin:0 0 12px;line-height:1.35}
#quiz .ops{display:grid;gap:9px}
#quiz .ops button{min-height:52px;text-align:left;padding:10px 14px;border-radius:14px;border:1.5px solid #2C55CF;background:#123AB0;color:#fff;font:600 15.5px Inter,system-ui,sans-serif;cursor:pointer;transition:transform .1s}
#quiz .ops button:active{transform:scale(.98)}
#quiz .ops button.cert{background:#1D7A45;border-color:#5FD394}#quiz .ops button.err{background:#9A2A1C;border-color:#F08A7A}
#quiz .exp{margin:12px 0 0;padding:12px;border-radius:12px;background:rgba(255,255,255,.1);font-size:14.5px;color:#E6EEFF}
#quiz .exp b{color:#FFD978}
#quiz .acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
#quiz .acts .btn{flex:1 1 180px}
#quiz .pts{font:700 44px/1 Cinzel,serif;color:#FFD978;text-align:center;margin:8px 0 2px}
#quiz .rec{text-align:center;color:#BFD6FF;margin:0 0 6px}#quiz .rec.novo{color:#5FD394;font-weight:700}
#quiz .pop{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);font:800 30px Inter,sans-serif;color:#FFD978;pointer-events:none;animation:qpop .9s ease-out forwards;text-shadow:0 3px 12px rgba(0,0,0,.4)}
@keyframes qpop{from{opacity:1;transform:translate(-50%,-50%) scale(.6)}to{opacity:0;transform:translate(-50%,-160%) scale(1.2)}}
`;
  let st=null,tm=null,ac=null;
  function bip(ok){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();const t=ac.currentTime;(ok?[523.25,783.99]:[220,174.6]).forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=ok?'triangle':'square';o.frequency.value=f;g.gain.setValueAtTime(0,t+i*.11);g.gain.linearRampToValueAtTime(ok?.15:.05,t+i*.11+.02);g.gain.exponentialRampToValueAtTime(.001,t+i*.11+.25);o.connect(g);g.connect(ac.destination);o.start(t+i*.11);o.stop(t+i*.11+.3)})}catch(e){}}
  const caixa=()=>document.querySelector('#quiz .qb');
  function fecha(){clearInterval(tm);document.getElementById('quiz')?.remove();document.documentElement.style.overflow=''}
  function abre(){
    if(!document.getElementById('quizCss')){const s=document.createElement('style');s.id='quizCss';s.textContent=css;document.head.appendChild(s)}
    fecha();const el=document.createElement('div');el.id='quiz';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Quiz do Titi');
    el.innerHTML='<div class="qb"></div>';document.body.appendChild(el);document.documentElement.style.overflow='hidden';
    el.addEventListener('click',e=>{if(e.target===el||e.target.closest('.qx'))fecha()});
    capa();
  }
  function capa(){const r=rec();
    caixa().innerHTML=`<button class="qx" aria-label="Fechar">×</button><div class="qt">${T('oi')}<div><h2>Vem brincar com o Titi!</h2><p>${N} perguntas sobre doces, Sergipe e a Aguiar. Responda rápido para ganhar mais pontos.</p></div></div>
<div class="exp">⏱️ ${SEG} segundos por pergunta · ✅ 100 pontos por acerto · ⚡ bônus de rapidez · 🔥 bônus de sequência${r.melhor?`<br><br>🏆 Seu recorde: <b>${r.melhor} pontos</b> (${r.jogos||1} ${r.jogos>1?'partidas':'partida'})`:''}</div>
<div class="acts"><button class="btn gold" type="button" data-q="ir">Começar o quiz</button></div>`;
    caixa().querySelector('[data-q=ir]').onclick=inicia;caixa().querySelector('[data-q=ir]').focus()}
  function inicia(){st={qs:mist(QZ).slice(0,N),i:0,pts:0,ac:0,seq:0,maxSeq:0};pergunta()}
  function pergunta(){const [p,ops,ex]=st.qs[st.i],ord=mist(ops.map((o,k)=>[o,k]));st.t0=Date.now();st.resp=false;
    caixa().innerHTML=`<button class="qx" aria-label="Fechar">×</button><div class="hud"><span>Pergunta <b>${st.i+1}</b> de ${N}</span><span>${st.seq>1?'🔥 '+st.seq+' seguidas · ':''}<b class="qp">${st.pts}</b> pontos</span></div>
<div class="tmp"><i></i></div><p class="pq">${esc(p)}</p><div class="ops">${ord.map(([o,k])=>`<button type="button" data-k="${k}">${esc(o)}</button>`).join('')}</div><div class="fb"></div>`;
    const bar=caixa().querySelector('.tmp i');clearInterval(tm);
    tm=setInterval(()=>{const f=1-(Date.now()-st.t0)/(SEG*1000);bar.style.width=Math.max(0,f*100)+'%';if(f<=0)responde(-1)},100);
    caixa().querySelectorAll('.ops button').forEach(b=>b.onclick=()=>responde(+b.dataset.k));
    caixa().querySelector('.ops button').focus();
  }
  function responde(k){if(st.resp)return;st.resp=true;clearInterval(tm);const [,ops,ex]=st.qs[st.i],ok=k===0;
    const seg=(Date.now()-st.t0)/1000;let ganho=0;
    if(ok){st.ac++;st.seq++;st.maxSeq=Math.max(st.maxSeq,st.seq);ganho=100+Math.round(Math.max(0,1-seg/SEG)*50)+(st.seq>=3?25:0);st.pts+=ganho}else st.seq=0;
    bip(ok);
    caixa().querySelectorAll('.ops button').forEach(b=>{b.disabled=true;if(+b.dataset.k===0)b.classList.add('cert');else if(+b.dataset.k===k)b.classList.add('err')});
    if(ok){const p=document.createElement('div');p.className='pop';p.textContent='+'+ganho;caixa().appendChild(p);setTimeout(()=>p.remove(),950)}
    const ult=st.i===N-1;
    caixa().querySelector('.fb').innerHTML=`<p class="exp"><b>${ok?(st.seq>=3?'Acertou! 🔥 Sequência de '+st.seq+'!':'Acertou!'):k<0?'O tempo acabou!':'Quase!'}</b> ${ok?'':'A resposta é <b>'+esc(ops[0])+'</b>. '}${esc(ex)}</p>
<div class="acts"><button class="btn gold" type="button">${ult?'Ver meu resultado':'Próxima pergunta ›'}</button></div>`;
    caixa().querySelector('.qp').textContent=st.pts;
    const nx=caixa().querySelector('.fb .btn');nx.onclick=()=>{if(ult)fim();else{st.i++;pergunta()}};nx.focus();
  }
  function fim(){const r=rec(),novo=st.pts>(r.melhor||0);const nr={melhor:Math.max(st.pts,r.melhor||0),jogos:(r.jogos||0)+1,em:new Date().toISOString()};try{localStorage.setItem(CH,JSON.stringify(nr))}catch(e){}
    const msg=st.ac>=9?'Você é fera! Conhece doce como o Vlamir.':st.ac>=7?'Mandou muito bem! Quase um entregador da Aguiar.':st.ac>=4?'Bom jogo! Mais uma rodada e o recorde é seu.':'Tudo bem, o Titi também errava no começo. Tenta de novo?';
    const site=location.origin+location.pathname;
    const txt=`Fiz ${st.pts} pontos no quiz do Titi, da Aguiar Representações (${st.ac} de ${N} acertos)! Duvido você bater: ${site}`;
    caixa().innerHTML=`<button class="qx" aria-label="Fechar">×</button><div class="qt">${T(st.ac>=5?'festa':'ideia')}<div><h2>${novo&&r.melhor?'Novo recorde!':'Fim de jogo!'}</h2><p>${esc(msg)}</p></div></div>
<div class="pts">${st.pts}</div><p class="rec${novo&&r.melhor?' novo':''}">${st.ac} de ${N} acertos · maior sequência ${st.maxSeq}<br>${novo&&r.melhor?'Você passou o recorde de '+r.melhor+' pontos!':'Recorde: '+nr.melhor+' pontos'}</p>
<div class="acts"><button class="btn gold" type="button" data-q="de-novo">Jogar de novo</button><a class="btn ghost" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Desafiar no WhatsApp</a></div>
<div class="acts"><button class="btn blue" type="button" data-q="loja">Ver os produtos</button></div>`;
    caixa().querySelector('[data-q=de-novo]').onclick=inicia;
    caixa().querySelector('[data-q=loja]').onclick=()=>{fecha();document.getElementById('vitrine')?.scrollIntoView({behavior:'smooth'})};
    if(window.__titiQuiz)window.__titiQuiz(st.pts,novo);
  }
  window.abreQuiz=abre;
  document.addEventListener('click',e=>{if(e.target.closest('[data-quiz]')){e.preventDefault();abre()}});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('quiz'))fecha()});
})();
