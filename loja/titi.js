// Titi, o mascote entregador da Aguiar, em 3D. window.titi(pose) devolve um <img>.
// Poses: 'oi' (acenando com a caixa), 'festa' (comemorando), 'ideia' (contando curiosidade).
// As imagens saem de tools/social/titi3d.py; aqui ficam reduzidas, em loja/titi/.
(function(){
  const base=new URL('titi/',document.currentScript.src).href,P=['oi','festa','ideia'];
  window.titi=(pose,rotulo)=>`<img class="titi" src="${base}${P.includes(pose)?pose:'oi'}.webp?v=1" width="420" height="420" alt="${rotulo||'Titi, o mascote entregador da Aguiar'}">`;
})();
