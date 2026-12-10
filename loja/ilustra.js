// Ilustrações dos produtos da Aguiar no estilo cardápio: formas chapadas, brilho e sombra.
// window.ilustra(nome, categoria) devolve um <svg> pronto.
(function(){
  let n=0;
  const uid=()=>'i'+(++n);
  let SEM=false;
  const fundo=(c1,c2,id)=>SEM?`<ellipse cx="100" cy="180" rx="62" ry="8" fill="#000" opacity=".22"/>`:`<defs><radialGradient id="${id}b" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs>
    <rect width="200" height="200" fill="url(#${id}b)"/>
    <g opacity=".18" fill="#fff">${Array.from({length:12},(_,i)=>{const a=i*30*Math.PI/180,b=(i*30+12)*Math.PI/180;return `<path d="M100 95 L${100+160*Math.cos(a)} ${95+160*Math.sin(a)} L${100+160*Math.cos(b)} ${95+160*Math.sin(b)}Z"/>`}).join('')}</g>
    <ellipse cx="100" cy="178" rx="62" ry="9" fill="#000" opacity=".18"/>`;
  const rotulo=(x,y,w,h,txt,cor,txtCor)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${cor}"/><rect x="${x}" y="${y}" width="${w}" height="${h/2.6}" rx="7" fill="#fff" opacity=".18"/>
    <text x="${x+w/2}" y="${y+h/2+5}" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="${Math.min(14,w/(txt.length*.62))}" fill="${txtCor}">${txt}</text>`;
  const anel=(x,y,r)=>`<g><circle cx="${x}" cy="${y}" r="${r}" fill="#FFF8EC" stroke="#D4B98C" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="${r*.42}" fill="#D9CDB8" opacity=".55"/><path d="M${x-r*.7} ${y-r*.35}a${r} ${r} 0 0 1 ${r*.9} -${r*.5}" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>`;
  const amendoim=(x,y,s,rot)=>`<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M-7 -3c0-5 6-6 7-2 1-4 7-3 7 2s-6 6-7 2c-1 4-7 3-7-2z" fill="#C98A3E"/><path d="M-5 -4c1-2 3-2 4 0" stroke="#F3D19A" stroke-width="1.4" fill="none"/></g>`;

  function saco(id,rotTxt,corRot,conteudo){ // saco plástico transparente com etiqueta
    return `<path d="M58 40h84l6 12-4 114c0 6-5 10-11 10H67c-6 0-11-4-11-10L52 52z" fill="#EAF4FF" opacity=".55" stroke="#fff" stroke-width="3"/>
      <g clip-path="url(#${id}s)">${conteudo}</g>
      <clipPath id="${id}s"><path d="M58 40h84l6 12-4 114c0 6-5 10-11 10H67c-6 0-11-4-11-10L52 52z"/></clipPath>
      <path d="M56 40h88v10H56z" fill="${corRot}"/><path d="M60 58c-2 30-2 70 2 100" stroke="#fff" stroke-width="6" opacity=".7" fill="none" stroke-linecap="round"/>
      ${rotulo(66,112,68,34,rotTxt,corRot,'#fff')}`;
  }
  function pote(id,tampa,conteudo,rotTxt,corRot){
    return `<rect x="58" y="30" width="84" height="22" rx="7" fill="${tampa}"/><rect x="58" y="30" width="84" height="8" rx="5" fill="#fff" opacity=".35"/>
      <path d="M52 54h96c7 0 12 5 12 12v96c0 9-7 15-16 15H56c-9 0-16-6-16-15V66c0-7 5-12 12-12z" fill="#EAF4FF" opacity=".45" stroke="#fff" stroke-width="3"/>
      <g clip-path="url(#${id}p)">${conteudo}</g>
      <clipPath id="${id}p"><path d="M52 56h96c7 0 11 5 11 11v95c0 8-6 13-14 13H55c-8 0-14-5-14-13V67c0-6 4-11 11-11z"/></clipPath>
      ${rotulo(58,106,84,32,rotTxt,corRot,'#fff')}
      <path d="M50 66c-2 30-1 70 3 100" stroke="#fff" stroke-width="6" opacity=".75" fill="none" stroke-linecap="round"/>`;
  }
  const grade=(fn,x0,y0,cols,rows,dx,dy)=>{let s='';for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)s+=fn(x0+c*dx+(r%2?dx/2:0),y0+r*dy,r*cols+c);return s};

  const tipos={
    biscoito:(id,txt)=>fundo('#7FB2FF','#1F55D6',id)+saco(id,txt||'GOMA','#1F55D6',grade((x,y)=>anel(x,y,14),60,54,4,6,27,22)),
    pacoca:(id,txt)=>fundo('#FFD98A','#E09A1E',id)+pote(id,'#E8AF3D',grade((x,y,i)=>`<rect x="${x-10}" y="${y-12}" width="20" height="24" rx="5" fill="${i%2?'#D9A45C':'#E6B874'}"/><rect x="${x-10}" y="${y-12}" width="20" height="6" rx="3" fill="#F6D9A4"/>`,56,70,5,5,23,24),txt||'PAÇOCA','#B5651D'),
    molecao:(id,txt)=>fundo('#FFD98A','#E09A1E',id)+pote(id,'#3DAA5C',grade((x,y,i)=>`<rect x="${x-12}" y="${y-9}" width="24" height="18" rx="4" fill="${i%2?'#C98A3E':'#D9A45C'}"/><path d="M${x-12} ${y-3}h24" stroke="#F6D9A4" stroke-width="2"/>`,56,68,5,6,24,19),txt||'PAÇOCA','#2E7D46'),
    amendoim:(id,txt)=>fundo('#FFC27A','#C2611A',id)+pote(id,'#E8AF3D',grade((x,y,i)=>`<rect x="${x-13}" y="${y-8}" width="26" height="16" rx="4" fill="${i%3?'#8A4E1C':'#A8652A'}"/>${amendoim(x-5,y-1,.7,i*40)}${amendoim(x+6,y+2,.6,i*70)}`,56,68,5,6,25,19),txt||'AMENDOIM','#7A3B0E'),
    geleia:(id,txt)=>fundo('#FF9AA8','#D6304A',id)+pote(id,'#FFD34D',grade((x,y,i)=>{const c=['#FF4D6D','#FFB830','#7BD55B','#B05CFF','#FF7A2E'][i%5];return `<rect x="${x-10}" y="${y-10}" width="20" height="20" rx="6" fill="${c}"/><rect x="${x-7}" y="${y-8}" width="8" height="5" rx="2" fill="#fff" opacity=".55"/>`},56,68,5,6,22,21),txt||'GELEIA','#D6304A'),
    bananada:(id,txt)=>fundo('#FFE27A','#E0A21E',id)+`<path d="M34 92h132v72c0 7-5 12-12 12H46c-7 0-12-5-12-12z" fill="#C4813A"/><path d="M34 92h132l-10-22H44z" fill="#D9984E"/>
      ${grade((x,y,i)=>`<rect x="${x-16}" y="${y-8}" width="32" height="16" rx="5" fill="${i%2?'#F4C542':'#FFD866'}"/><path d="M${x-16} ${y}h32" stroke="#B5651D" stroke-width="2" opacity=".5"/><path d="M${x-12} ${y-4}h10" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/>`,58,64,4,2,34,14)}
      ${rotulo(52,118,96,34,txt||'BANANADA','#2E7D46','#fff')}`,
    banana:(id,txt)=>fundo('#FFE27A','#D88A18',id)+`${[0,1,2].map(i=>`<g transform="translate(${62+i*30} ${70+i*14}) rotate(${-15+i*12})"><rect x="-26" y="-14" width="56" height="28" rx="7" fill="#8A4E1C"/><rect x="-26" y="-14" width="56" height="9" rx="5" fill="#A8652A"/><rect x="-20" y="-10" width="16" height="4" rx="2" fill="#fff" opacity=".35"/></g>`).join('')}${rotulo(52,132,96,32,txt||'DOCE DE BANANA','#B5651D','#fff')}`,
    coco:(id,txt)=>fundo('#B9F0D9','#1F9E74',id)+`${[[70,80,0],[118,72,20],[94,104,-10],[64,124,15],[126,118,-20]].map(([x,y,r])=>`<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-22 -14l38 -4 8 26 -40 10z" fill="#FFF8EC" stroke="#E2D2B3" stroke-width="2"/><path d="M-16 -8l28 -3" stroke="#F3D19A" stroke-width="3" stroke-linecap="round"/></g>`).join('')}${rotulo(52,142,96,30,txt||'COCO','#16805C','#fff')}`,
    pirulito:(id,txt)=>fundo('#E2C2FF','#7B3FE4',id)+`${[[-30,'#FF4D6D'],[-12,'#FFB830'],[8,'#3D8BFF'],[28,'#3DDC97']].map(([r,c],i)=>`<g transform="rotate(${r} 100 176)"><rect x="98" y="78" width="4" height="98" rx="2" fill="#fff"/><circle cx="100" cy="66" r="24" fill="${c}"/><path d="M100 66m-16 0a16 16 0 1 0 16 -16" stroke="#fff" stroke-width="4" fill="none" opacity=".7"/><circle cx="92" cy="56" r="5" fill="#fff" opacity=".6"/></g>`).join('')}${rotulo(56,140,88,28,txt||'PIRULITO','#5B2BB5','#fff')}`,
    tempero:(id,txt)=>fundo('#B6F09A','#2E9E4F',id)+`<path d="M62 44h76l8 18-4 100c0 7-6 12-13 12H71c-7 0-13-5-13-12L54 62z" fill="#F2C14E"/><path d="M62 44h76l8 18H54z" fill="#D9A23A"/>
      <circle cx="100" cy="100" r="26" fill="#FFF8EC"/><path d="M100 80c-12 6-14 30 0 40 14-10 12-34 0-40z" fill="#F4EBDD" stroke="#D9C9AE" stroke-width="2"/><path d="M100 76v8" stroke="#7BBF4A" stroke-width="4" stroke-linecap="round"/>
      <circle cx="132" cy="132" r="9" fill="#D6304A"/><path d="M126 126l12 12" stroke="#2E7D46" stroke-width="3"/><circle cx="70" cy="136" r="6" fill="#7BBF4A"/><circle cx="80" cy="146" r="5" fill="#7BBF4A"/>
      ${rotulo(60,150,80,24,txt||'TEMPERO','#2E7D46','#fff')}`,
    doce:(id,txt)=>fundo('#FFD0A8','#E06A2E',id)+pote(id,'#E8AF3D',grade((x,y,i)=>`<circle cx="${x}" cy="${y}" r="10" fill="${['#C98A3E','#E6B874','#8A4E1C'][i%3]}"/><circle cx="${x-3}" cy="${y-3}" r="3" fill="#fff" opacity=".45"/>`,58,68,5,6,21,20),txt||'DOCE','#B5651D')
  };
  function tipo(nome,cat){
    const s=(nome+' '+(cat||'')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    if(/biscoito/.test(s))return ['biscoito','GOMA'];
    if(/molecao/.test(s))return ['molecao','MOLECÃO'];
    if(/pacoca|rolha|rolhao/.test(s))return ['pacoca','PAÇOCA'];
    if(/biriba/.test(s))return ['pacoca','BIRIBA'];
    if(/moleque/.test(s))return ['amendoim','PÉ DE MOLEQUE'];
    if(/pe de moca|chico/.test(s))return ['amendoim',/chico/.test(s)?'CHICO MOÇA':'PÉ DE MOÇA'];
    if(/geleia/.test(s))return ['geleia','GELEIA'];
    if(/bananada/.test(s))return ['bananada',/0%/.test(s)?'0% AÇÚCAR':'BANANADA'];
    if(/banana/.test(s))return ['banana','DOCE DE BANANA'];
    if(/coco|queixo/.test(s))return ['coco','QUEBRA-QUEIXO'];
    if(/pirulito/.test(s))return ['pirulito','PIRULITO'];
    if(/tempero/.test(s))return ['tempero','TEMPERO'];
    return ['doce','DOCE'];
  }
  window.ilustra=(nome,cat,op)=>{const [t,txt]=tipo(nome,cat);const id=uid();SEM=!!(op&&op.semFundo);return `<svg class="ilu" viewBox="0 0 200 200" role="img" aria-label="${String(nome).replace(/"/g,'')}" xmlns="http://www.w3.org/2000/svg">${tipos[t](id,txt)}</svg>`.replace(/^/,"")};
})();
