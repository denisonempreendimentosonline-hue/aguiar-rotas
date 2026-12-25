// Abertura da loja (19/12): águia dourada voando em círculo, logo surgindo e som de "ta-dã".
// Aparece toda vez que o site é aberto (localStorage aguiar-intro guarda só a última vez). Rever: ?intro=1 ou window.aguiarIntro(true).
// O som é feito no próprio navegador (Web Audio), sem arquivo, e toca sozinho junto com a abertura
// Desde 25/12 a águia é 3D (loja/aguia3d.js, fonte em tools/aguia3d/). A águia da logo em duas metades ficou de reserva.
// (ver som() abaixo: quando o navegador bloqueia, começa no primeiro toque na tela).
(function(){
  const CH='aguiar-intro';
  const q=new URLSearchParams(location.search);
  const forcar=q.get('intro')==='1';
  // Aparece em toda entrada no site (pedido do Denison, 20/12), com carrinho cheio ou não.
  // Só não aparece na volta do pagamento (?pg=), para não cobrir a tela de pagamento aprovado.
  const pulaAuto=q.get('pg')||q.get('transaction_nsu');

  const css=`
#intro{position:fixed;inset:0;z-index:100;background:radial-gradient(90% 80% at 50% 45%,#13348F 0%,#0A1F5E 45%,#030B26 100%);display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;opacity:1;transition:opacity .7s ease}
#intro.sai{opacity:0;pointer-events:none}
#intro .ceu{position:absolute;inset:0}
#intro .ceu i{position:absolute;width:3px;height:3px;border-radius:50%;background:#F3DDA6;opacity:0;animation:brilho 2.4s ease-in-out infinite}
@keyframes brilho{50%{opacity:.9}}
#intro .voo{position:absolute;left:50%;top:50%;width:0;height:0;z-index:1}
#intro .ave{position:absolute;left:0;top:0;width:min(62vw,250px);aspect-ratio:888/670;height:auto;transform:translate(-50%,-50%);margin:0;perspective:420px;opacity:0;will-change:transform,opacity;filter:drop-shadow(0 0 14px rgba(255,200,90,.75)) drop-shadow(0 0 3px rgba(255,240,200,.9))}
#intro .ave i{position:absolute;top:0;width:50%;height:100%;background:url(aguia.png) no-repeat;background-size:200% 100%}
#intro .ave .aE{left:0;background-position:0 0;transform-origin:100% 55%;animation:bateE .42s ease-in-out infinite alternate}
#intro .ave .aD{right:0;background-position:100% 0;transform-origin:0 55%;animation:bateD .42s ease-in-out infinite alternate}
@keyframes bateE{from{transform:rotateY(-8deg) scaleY(1.04)}to{transform:rotateY(58deg) scaleY(.9)}}
@keyframes bateD{from{transform:rotateY(8deg) scaleY(1.04)}to{transform:rotateY(-58deg) scaleY(.9)}}
#intro .brilho{position:absolute;left:0;top:0;width:10px;height:10px;margin:-5px;border-radius:50%;background:radial-gradient(circle,#FFF6D8 0%,#F3C55A 45%,rgba(232,175,61,0) 72%);pointer-events:none;animation:some .9s ease-out forwards}
@keyframes some{to{opacity:0;transform:translateY(14px) scale(.2)}}
#intro .flash{position:absolute;left:50%;top:50%;width:20px;height:20px;margin:-10px;border-radius:50%;background:radial-gradient(circle,#FFF6D8 0%,#E8AF3D 40%,rgba(232,175,61,0) 70%);opacity:0;animation:flash 1s calc(2.45s + var(--mais,0s)) ease-out forwards}
@keyframes flash{0%{opacity:0;transform:scale(1)}25%{opacity:1}100%{opacity:0;transform:scale(70)}}
#intro .marca{position:relative;display:flex;flex-direction:column;align-items:center;gap:14px;opacity:0;transform:scale(.6);animation:surge 1.1s calc(2.6s + var(--mais,0s)) cubic-bezier(.2,1.4,.4,1) forwards}
@keyframes surge{to{opacity:1;transform:scale(1)}}
#intro .med{position:relative;width:min(58vw,300px);aspect-ratio:1;border-radius:50%;padding:6px;background:conic-gradient(from 0deg,#8A5D00,#F3DDA6,#E8AF3D,#8A5D00,#F3DDA6,#E8AF3D,#8A5D00);box-shadow:0 0 60px rgba(232,175,61,.45),0 0 0 1px rgba(255,255,255,.1) inset}
#intro .med img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
#intro .med::after{content:"";position:absolute;inset:6px;border-radius:50%;background:linear-gradient(115deg,transparent 35%,rgba(255,246,216,.75) 50%,transparent 65%);background-size:250% 100%;background-position:150% 0;animation:reluz 1.3s calc(3.3s + var(--mais,0s)) ease-in-out forwards}
@keyframes reluz{to{background-position:-60% 0}}
#intro .slg{font:600 clamp(15px,4.2vw,22px)/1.2 Cinzel,serif;color:#F3DDA6;letter-spacing:.14em;text-align:center;opacity:0;animation:sobe .8s calc(3.5s + var(--mais,0s)) ease-out forwards;text-shadow:0 2px 14px rgba(0,0,0,.5)}
@keyframes sobe{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#intro .ctl{position:absolute;right:14px;top:14px;display:flex;gap:8px;z-index:2}
#intro.aguarda .voo .ave *,#intro.aguarda .flash,#intro.aguarda .marca,#intro.aguarda .marca *{animation-play-state:paused!important}
#intro .porta{position:absolute;inset:0;z-index:1;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;border:0;background:transparent;color:#F3DDA6;cursor:pointer;font:600 15px Inter,system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
#intro.aguarda .porta{display:flex}
#intro .porta .anel{width:min(46vw,210px);aspect-ratio:1;border-radius:50%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle,rgba(232,175,61,.22),rgba(232,175,61,0) 70%);border:2px solid rgba(232,175,61,.8);box-shadow:0 0 40px rgba(232,175,61,.35);animation:pulsa 1.6s ease-in-out infinite}
#intro .porta .anel .ave{position:relative;left:auto;top:auto;transform:none;margin:0;opacity:1;width:74%;height:auto;aspect-ratio:888/670}
#intro .porta .anel .ave i{animation-duration:.9s}#intro .porta .anel .aE{animation-name:bateEp}#intro .porta .anel .aD{animation-name:bateDp}
@keyframes bateEp{from{transform:rotateY(0)}to{transform:rotateY(28deg)}}@keyframes bateDp{from{transform:rotateY(0)}to{transform:rotateY(-28deg)}}
#intro .porta b{font:700 clamp(20px,5.6vw,28px)/1.2 Cinzel,serif;color:#E8AF3D;letter-spacing:.08em}
#intro .porta small{font-size:14px;color:#BFD6FF}
@keyframes pulsa{50%{transform:scale(1.07);box-shadow:0 0 70px rgba(232,175,61,.6)}}
#intro .ctl button{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(243,221,166,.45);background:rgba(3,11,38,.55);color:#F3DDA6;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}
#intro .ctl button:focus-visible{outline:3px solid #3D8BFF;outline-offset:2px}
@media (prefers-reduced-motion:reduce){#intro .voo{display:none}#intro .marca,#intro .slg{animation:sobe .6s .2s forwards!important}#intro .flash{display:none}}
`;
  // Águia recortada da própria logo (loja/aguia.png, tirada de logo-medalha.jpg), em duas metades que batem as asas em 3D.
  const ave=`<div class="ave" aria-hidden="true"><i class="aE"></i><i class="aD"></i></div>`;

  // ---------- som (Web Audio): vento das asas, pio, "tum" e acorde "ta-dã" ----------
  // Toca sozinho junto com a abertura. Quando o navegador bloqueia som sem toque (a maioria dos celulares
  // na primeira abertura), o som começa no primeiro toque/clique/tecla em qualquer lugar da tela,
  // já no ponto certo da animação (dt = segundos já passados). Depois do primeiro toque o som fica liberado
  // e as próximas aberturas (voltar ao site, rever) já tocam direto.
  let ac=null;
  const ctx=()=>{try{ac=ac||new (window.AudioContext||window.webkitAudioContext)()}catch(e){ac=null}return ac};
  function som(dt,mais){ // mais = segundos extras do voo em 3D (o clarão e o ta-dã atrasam junto)
    if(!ctx())return;dt=Math.max(0,dt||0);mais=mais||0;
    const ag=ac.currentTime,t0=ag+.03-dt,ok=t=>t>=ag-.005;
    const mest=ac.createGain();mest.gain.value=.55;
    const eco=ac.createConvolver(),len=ac.sampleRate*2.2|0,ir=ac.createBuffer(2,len,ac.sampleRate);
    for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let k=0;k<len;k++)d[k]=(Math.random()*2-1)*Math.pow(1-k/len,3)}
    eco.buffer=ir;const ecoG=ac.createGain();ecoG.gain.value=.35;mest.connect(ac.destination);mest.connect(eco);eco.connect(ecoG);ecoG.connect(ac.destination);
    // vento: ruído com filtro que sobe e desce enquanto a águia gira (entra no ponto em que está)
    if(dt<2.4){const nb=ac.createBuffer(1,ac.sampleRate*(2.8+mais)|0,ac.sampleRate),nd=nb.getChannelData(0);for(let k=0;k<nd.length;k++)nd[k]=Math.random()*2-1;
      const n=ac.createBufferSource();n.buffer=nb;const f=ac.createBiquadFilter();f.type='bandpass';f.Q.value=1.2;
      const fq=x=>x<1.2?300*Math.pow(6,x/1.2):1800*Math.pow(500/1800,Math.min(1,(x-1.2)/1.3));
      f.frequency.setValueAtTime(fq(dt),ag);if(dt<1.2)f.frequency.exponentialRampToValueAtTime(1800,t0+1.2);f.frequency.exponentialRampToValueAtTime(500,t0+2.5+mais);
      const ng=ac.createGain(),gv=x=>x<.6?.35*x/.6:x<2.2?.35-.17*(x-.6)/1.6:.18*(1-(x-2.2)/.4);
      ng.gain.setValueAtTime(Math.max(0,gv(dt)),ag);if(dt<.6)ng.gain.linearRampToValueAtTime(.35,t0+.6);if(dt<2.2)ng.gain.linearRampToValueAtTime(.18,t0+2.2+mais);ng.gain.linearRampToValueAtTime(0,t0+2.6+mais);
      n.connect(f);f.connect(ng);ng.connect(mest);n.start(ag,dt);n.stop(t0+2.8+mais)}
    // pio da águia, curtinho
    if(ok(t0+.9)){const p=ac.createOscillator(),pg=ac.createGain();p.type='sine';p.frequency.setValueAtTime(2400,t0+.9);p.frequency.exponentialRampToValueAtTime(1500,t0+1.25);
      pg.gain.setValueAtTime(0,t0+.9);pg.gain.linearRampToValueAtTime(.08,t0+.95);pg.gain.exponentialRampToValueAtTime(.001,t0+1.3);p.connect(pg);pg.connect(mest);p.start(t0+.9);p.stop(t0+1.35)}
    // "tum" grave na hora do clarão
    const tb=t0+2.5+mais;if(ok(tb)){const b=ac.createOscillator(),bg=ac.createGain();b.type='sine';b.frequency.setValueAtTime(120,tb);b.frequency.exponentialRampToValueAtTime(45,tb+.5);
      bg.gain.setValueAtTime(.9,tb);bg.gain.exponentialRampToValueAtTime(.001,tb+.9);b.connect(bg);bg.connect(mest);b.start(tb);b.stop(tb+1)}
    // "ta-dã": duas notas e o acorde em Ré maior, com brilho de sino. Se o toque veio depois do clarão,
    // o acorde toca na hora (a logo já está na tela), para a pessoa ouvir a assinatura da marca.
    const nota=(fr,t,d,v,tipo)=>{t=Math.max(t,ag+.02);const o=ac.createOscillator(),g=ac.createGain();o.type=tipo||'triangle';o.frequency.value=fr;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(mest);o.start(t);o.stop(t+d+.05)};
    const ta=dt>2.55+mais?ag+.02:t0+2.55+mais;
    [293.66,440].forEach(fr=>nota(fr,ta,.35,.22));
    [293.66,369.99,440,587.33].forEach(fr=>{nota(fr,ta+.32,2.6,.16);nota(fr*2,ta+.32,1.8,.05,'sine')});
    [1174.7,1480,1760,2349].forEach((fr,k)=>nota(fr,ta+.5+k*.09,1.2,.05,'sine'));
  }

  // ---------- águia 3D ----------
  // Carrega enquanto a tela "Toque para entrar" espera. Economia de dados, internet lenta, aparelho sem 3D
  // ou movimento reduzido: nem baixa, e a abertura usa a águia da logo (voa()).
  const VOO3D=3.7,MAIS=VOO3D-2.5;let carga=null;
  function prepara3d(){
    if(carga)return carga;
    const c=navigator.connection||{};
    if(c.saveData||/2g|3g/.test(c.effectiveType||'')||!window.WebGL2RenderingContext||matchMedia('(prefers-reduced-motion:reduce)').matches)return carga=Promise.resolve(false);
    return carga=new Promise((ok,ruim)=>{const s=document.createElement('script');s.src='aguia3d.js?v=1';s.onload=ok;s.onerror=ruim;document.head.appendChild(s)})
      .then(()=>aguia3d.carrega('aguia.glb?v=1')).then(()=>true).catch(()=>false);
  }
  // Espera a águia 3D no máximo 'ms'; se não chegar a tempo, vai a da logo.
  const espera3d=ms=>Promise.race([prepara3d(),new Promise(r=>setTimeout(r,ms,false))]);
  // Começa o voo e devolve quantos segundos a mais ele dura.
  // Águia 3D, logo e som seguem o relógio da animação da logo (.marca): em celular lento tudo atrasa junto.
  function decola(el){
    let ult=0,tocou=false;const v=el.querySelector('.voo');
    const marca=el.querySelector('.marca').getAnimations?.()[0],relogio=marca?()=>(marca.currentTime||0)/1000:null;
    const rastro=(x,y,k,t)=>{if(!tocou&&t>0){tocou=true;som(t,MAIS)}const ag=performance.now();if(ag-ult<45||k>.85)return;ult=ag;
      const b=document.createElement('i');b.className='brilho';const z=(3+Math.random()*6)*(.5+k);
      b.style.cssText=`left:${(x-innerWidth/2+(Math.random()-.5)*24*k).toFixed(1)}px;top:${(y-innerHeight/2+(Math.random()-.5)*16).toFixed(1)}px;width:${z}px;height:${z}px`;v.appendChild(b);setTimeout(()=>b.remove(),950)};
    let foi=false;try{foi=!!window.aguia3d&&aguia3d.voa(el,VOO3D,rastro,relogio)}catch(e){}
    if(foi){el.style.setProperty('--mais',MAIS+'s');return MAIS}
    som(0);voa(el);return 0;
  }

  // Voo da águia da logo (reserva): dá uma volta (elipse, como se circulasse no céu), inclina nas curvas, cresce ao se aproximar
  // e mergulha no centro na hora do clarão, onde o medalhão da logo aparece. Deixa um rastro de brilhos dourados.
  function voa(el){
    const v=el.querySelector('.voo'),a=v&&v.querySelector('.ave');if(!a||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    const R=Math.min(innerWidth,innerHeight)*.38,D=2550,t0=performance.now();let px=null,py=0,ult=0;
    const ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2;
    (function f(ag){const k=Math.min(1,(ag-t0)/D);if(!el.isConnected)return;
      const th=(-200+360*ease(k))*Math.PI/180,rad=R*(1-Math.pow(k,1.6)*.95);
      const x=Math.cos(th)*rad,y=Math.sin(th)*rad*.5-R*.08*(1-k);
      const esc=(.42+.9*Math.pow(k,2.2))*(.85+.22*Math.sin(th));
      const dx=px===null?0:x-px;px=x;py=y;
      const incl=Math.max(-28,Math.min(28,dx*2.2));
      const op=k<.1?k/.1:k>.93?Math.max(0,(1-k)/.07):1;
      a.style.transform=`translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${incl.toFixed(1)}deg) scale(${esc.toFixed(3)})`;a.style.opacity=op;
      if(ag-ult>28&&k>.04&&k<.95){ult=ag;const b=document.createElement('i');b.className='brilho';const z=4+Math.random()*9;
        b.style.cssText=`left:${(x+(Math.random()-.5)*30*esc).toFixed(1)}px;top:${(y+20*esc+(Math.random()-.5)*16).toFixed(1)}px;width:${z}px;height:${z}px`;v.appendChild(b);setTimeout(()=>b.remove(),950)}
      if(k<1)requestAnimationFrame(f)})(t0);
  }

  function mostrar(){
    const v=document.getElementById('intro');if(v)v.remove();
    if(!document.getElementById('introCss')){const s=document.createElement('style');s.id='introCss';s.textContent=css;document.head.appendChild(s)}
    const r=Math.min(innerWidth,innerHeight)*.36;
    const el=document.createElement('div');el.id='intro';el.setAttribute('role','dialog');el.setAttribute('aria-label','Abertura da Aguiar Representações');
    el.style.setProperty('--r',r+'px');
    let est='';for(let k=0;k<40;k++)est+=`<i style="left:${(Math.random()*100).toFixed(1)}%;top:${(Math.random()*100).toFixed(1)}%;animation-delay:${(Math.random()*2.4).toFixed(2)}s"></i>`;
    el.innerHTML=`<div class="ceu">${est}</div><div class="voo">${ave}</div><div class="flash"></div>
<div class="marca"><div class="med"><img src="logo-medalha.jpg" alt="Aguiar Representações"></div><div class="slg">Doces e biscoitos para o seu comércio<br>Aracaju e região</div></div>
<div class="ctl"><button type="button" data-pula>Entrar no site ›</button></div>`;
    document.body.appendChild(el);document.documentElement.style.overflow='hidden';
    try{localStorage.setItem(CH,new Date().toISOString())}catch(e){}
    // Celular e Chrome só liberam som depois de um toque de verdade (click/touchend). Por isso, quando o som
    // ainda não está liberado, a abertura começa parada numa "porta": "Toque para entrar". O toque libera o som
    // e dispara a animação com música, como a Netflix faz no navegador. Se o som já está liberado
    // (toque anterior na mesma visita, ou computador que permite), a abertura roda direto com som.
    let tm=null;const tempo=matchMedia('(prefers-reduced-motion:reduce)').matches?2600:6400;
    const comeca=()=>{if(fim||!el.isConnected)return;const mais=decola(el);el.classList.remove('aguarda');clearTimeout(tm);tm=setTimeout(fecha,tempo+mais*1000)};
    let fim=false;prepara3d();
    const libera=()=>{if(!ctx())return;try{navigator.audioSession&&(navigator.audioSession.type='playback')}catch(e){}
      try{const b=ac.createBuffer(1,1,22050),src=ac.createBufferSource();src.buffer=b;src.connect(ac.destination);src.start(0)}catch(e){}
      if(ac.state!=='running')ac.resume().catch(()=>{})};
    if(ctx()&&ac.state==='running'){el.classList.add('aguarda');espera3d(1500).then(comeca)}
    else{el.classList.add('aguarda');
      const porta=document.createElement('button');porta.type='button';porta.className='porta';porta.setAttribute('aria-label','Toque para entrar no site com som');
      porta.innerHTML=`<span class="anel">${ave}</span><b>Toque para entrar</b><small>🔊 Aguiar Representações</small>`;el.appendChild(porta);
      porta.addEventListener('click',e=>{e.stopPropagation();libera();if(porta.disabled)return;porta.disabled=true;
        const vai=()=>espera3d(1500).then(()=>{if(el.isConnected&&el.classList.contains('aguarda')){porta.remove();comeca()}});if(ac&&ac.state==='running')vai();else{ac&&ac.resume().then(vai).catch(vai);setTimeout(vai,350)}});}
    function fecha(){if(fim)return;fim=true;clearTimeout(tm);el.classList.add('sai');document.documentElement.style.overflow='';setTimeout(()=>el.remove(),750)}
    el.addEventListener('click',e=>{if(e.target.closest('[data-pula]')||!el.classList.contains('aguarda')&&el.querySelector('.marca').getAnimations?.().every(a=>a.playState==='finished'))fecha()});
    addEventListener('keydown',function k(e){if(e.key==='Escape'){fecha();removeEventListener('keydown',k)}});
  }
  window.aguiarIntro=mostrar;
  if(forcar||!pulaAuto){if(document.body)mostrar();else addEventListener('DOMContentLoaded',()=>mostrar())}
  // No celular, sair do navegador e voltar não recarrega a página: ela volta como estava.
  // Por isso a abertura também aparece quando a pessoa volta depois de 30 s fora (outro app, outra aba)
  // ou pelo botão "voltar" (página restaurada do cache). Não aparece com o carrinho aberto (fechando o pedido).
  let saiu=0;
  const volta=()=>{if(document.getElementById('intro')||document.querySelector('#side.on')||document.getElementById('quiz'))return;mostrar()};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)saiu=Date.now();else if(saiu&&Date.now()-saiu>30000){saiu=0;volta()}});
  addEventListener('pageshow',e=>{if(e.persisted)volta()});
})();
