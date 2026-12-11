// Titi, o mascote entregador da Aguiar. window.titi(pose) devolve um <svg>.
// Poses: 'oi' (acenando com a caixa), 'festa' (comemorando), 'ideia' (contando curiosidade).
(function(){
  const NAVY='#0B2A6B',GOLD='#E8AF3D';
  const sombra=`<ellipse cx="150" cy="290" rx="86" ry="9" fill="#000" opacity=".22"/>`;
  const corpo=`<path d="M92 170C92 128 208 128 208 170L216 258C216 282 84 282 84 258Z" fill="${NAVY}"/>
<path d="M115 190C115 168 185 168 185 190L188 256C188 270 112 270 112 256Z" fill="#E9EEF8"/>`;
  const cabeca=`<circle cx="150" cy="118" r="60" fill="#fff"/>
<ellipse cx="126" cy="120" rx="12" ry="14" fill="#081A3C"/><ellipse cx="174" cy="120" rx="12" ry="14" fill="#081A3C"/>
<circle cx="131" cy="114" r="4.6" fill="#fff"/><circle cx="179" cy="114" r="4.6" fill="#fff"/>
<path d="M116 98q14-9 26-1M184 98q-14-9-26-1" stroke="#081A3C" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  const bico=`<path d="M135 138C142 130 158 130 165 138L156 154C153 160 147 160 144 154Z" fill="${GOLD}"/><path d="M139 139C146 135 154 135 161 139" stroke="#fff" stroke-width="2.5" opacity=".6" fill="none" stroke-linecap="round"/>`;
  const bicoAberto=`<path d="M135 136C142 128 158 128 165 136L157 146H143Z" fill="${GOLD}"/><path d="M143 150H157L152 162C151 165 149 165 148 162Z" fill="#C98A2E"/><path d="M143 146h14v4h-14z" fill="#7A1E2B"/>`;
  const bone=`<path d="M88 92C92 58 208 58 212 92Z" fill="#1F55D6"/><path d="M86 92h128c8 0 8 10 0 10H110Z" fill="#163FA8"/><circle cx="150" cy="70" r="12" fill="${GOLD}"/><text x="150" y="75" text-anchor="middle" font-family="Cinzel,Georgia,serif" font-weight="700" font-size="15" fill="#061A5C">A</text>`;
  const caixa=(x,y,r)=>`<g transform="rotate(${r} ${x+39} ${y+31})"><rect x="${x}" y="${y}" width="78" height="62" rx="5" fill="#C98A4B"/><rect x="${x}" y="${y}" width="78" height="14" fill="#B5763A"/><rect x="${x+32}" y="${y}" width="14" height="62" fill="${GOLD}"/><text x="${x+39}" y="${y+48}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="9" fill="#061A5C" transform="rotate(-90 ${x+39} ${y+44})">AGUIAR</text></g>`;
  const asaD=cls=>`<g class="${cls||''}"><path d="M205 165C250 140 268 100 258 70C240 100 222 118 200 132Z" fill="${NAVY}"/><path d="M250 82C238 104 224 118 206 130" stroke="${GOLD}" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
  const asaE=cls=>`<g class="${cls||''}"><path d="M95 165C50 140 32 100 42 70C60 100 78 118 100 132Z" fill="${NAVY}"/><path d="M50 82C62 104 76 118 94 130" stroke="${GOLD}" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
  const braco=`<path d="M92 214C104 206 116 214 114 228" stroke="${NAVY}" stroke-width="16" stroke-linecap="round" fill="none"/>`;
  const pes=`<path d="M128 272l-10 16M138 272v18M172 272v18M182 272l10 16" stroke="${GOLD}" stroke-width="7" stroke-linecap="round"/>`;
  const confete=[[40,60,'#E8AF3D'],[262,52,'#7BE0A6'],[60,150,'#FF7A90'],[250,150,'#E8AF3D'],[30,110,'#fff'],[272,108,'#FF7A90'],[90,30,'#7BE0A6'],[214,28,'#fff']]
    .map(([x,y,c],i)=>`<rect class="t-conf" style="animation-delay:${(i*.15).toFixed(2)}s" x="${x}" y="${y}" width="9" height="9" rx="2" fill="${c}" transform="rotate(${i*23} ${x+4} ${y+4})"/>`).join('');
  const lampada=`<g class="t-luz"><circle cx="246" cy="44" r="30" fill="${GOLD}" opacity=".25"/><path d="M246 22c-12 0-20 9-20 19 0 8 5 12 8 16 2 3 2 5 2 7h20c0-2 0-4 2-7 3-4 8-8 8-16 0-10-8-19-20-19z" fill="#FFE08A" stroke="${GOLD}" stroke-width="3"/><rect x="236" y="66" width="20" height="9" rx="3" fill="#B5BCCB"/><path d="M246 30v-14M222 36l-10-6M270 36l10-6" stroke="#FFE08A" stroke-width="3" stroke-linecap="round"/></g>`;
  const P={
    oi:()=>`${sombra}${asaD('t-acena')}${corpo}${cabeca}${bico}${bone}${caixa(96,196,-6)}${braco}${pes}`,
    festa:()=>`${confete}${sombra}${asaE('t-festaE')}${asaD('t-festaD')}${corpo}${cabeca.replace(/M116 98q14-9 26-1M184 98q-14-9-26-1/,'M116 94q14-12 26-3M184 94q-14-12-26-3')}${bicoAberto}${bone}${caixa(200,224,4)}${pes}`,
    ideia:()=>`${lampada}${sombra}${asaD('')}${corpo}${cabeca}${bico}${bone}${caixa(96,196,-6)}${braco}${pes}`
  };
  window.titi=(pose,rotulo)=>`<svg class="titi" viewBox="0 0 300 300" role="img" aria-label="${rotulo||'Titi, o mascote entregador da Aguiar'}">${(P[pose]||P.oi)()}</svg>`;
})();
