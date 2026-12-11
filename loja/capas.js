// Capas alternativas da loja: ?capa=rota ou ?capa=mascote
(function(){
  const rota=`<svg class="capa-svg" viewBox="0 0 420 400" role="img" aria-label="Mapa estilizado de Aracaju com a rota de entregas">
  <defs><linearGradient id="mar" x1="0" x2="1"><stop offset="0" stop-color="#3D7BFF" stop-opacity=".0"/><stop offset="1" stop-color="#7FB2FF" stop-opacity=".35"/></linearGradient>
  <clipPath id="cl"><circle cx="210" cy="200" r="196"/></clipPath></defs>
  <circle cx="210" cy="200" r="198" fill="#0A2A8F" opacity=".45" stroke="#E8AF3D" stroke-opacity=".5" stroke-width="2"/><g clip-path="url(#cl)">
  <path d="M330 0 C300 80 340 140 310 210 C290 260 330 320 300 400 L420 400 L420 0Z" fill="url(#mar)"/>
  <path d="M250 0 C240 60 270 100 250 160" stroke="#7FB2FF" stroke-width="10" opacity=".35" fill="none" stroke-linecap="round"/>
  <g stroke="#fff" stroke-opacity=".10" stroke-width="2">${Array.from({length:9},(_,i)=>`<path d="M${20+i*40} 30 L${10+i*42} 370"/>`).join('')}${Array.from({length:8},(_,i)=>`<path d="M30 ${50+i*42} L300 ${40+i*44}"/>`).join('')}</g>
  </g>
  <path id="rt" d="M70 320 C90 260 150 280 160 220 S120 140 190 120 S280 170 260 240 S300 330 230 330" fill="none" stroke="#E8AF3D" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 14"/>
  <path d="M70 320 C90 260 150 280 160 220 S120 140 190 120 S280 170 260 240 S300 330 230 330" fill="none" stroke="#E8AF3D" stroke-width="3" opacity=".5"/>
  ${[[70,320,'Casa'],[160,220,''],[190,120,''],[260,240,''],[230,330,'']].map(([x,y,t],i)=>`<g transform="translate(${x} ${y})"><circle r="16" fill="#E8AF3D" opacity=".25"><animate attributeName="r" values="10;20;10" dur="2.4s" begin="${i*.4}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".5;0;.5" dur="2.4s" begin="${i*.4}s" repeatCount="indefinite"/></circle>
    <path d="M0 -26c-9 0-15 7-15 15 0 11 15 24 15 24s15-13 15-24c0-8-6-15-15-15z" fill="${i?'#fff':'#E8AF3D'}"/><circle cy="-11" r="6" fill="${i?'#1240D6':'#081A3C'}"/></g>`).join('')}
  <g><animateMotion dur="9s" repeatCount="indefinite" rotate="auto"><mpath href="#rt"/></animateMotion>
    <g transform="translate(-22 -16)"><rect x="0" y="4" width="34" height="22" rx="4" fill="#fff"/><path d="M34 10h7l5 7v9H34z" fill="#E8AF3D"/><rect x="36" y="12" width="6" height="5" rx="1" fill="#081A3C"/><rect x="4" y="9" width="24" height="4" rx="2" fill="#1240D6"/><circle cx="9" cy="27" r="4.5" fill="#081A3C"/><circle cx="36" cy="27" r="4.5" fill="#081A3C"/></g></g>
  <text x="210" y="372" text-anchor="middle" fill="#BFD6FF" font-family="Inter,sans-serif" font-size="12" letter-spacing="3">ARACAJU · SE</text>
  </svg>`;
  const mascote=`<svg class="capa-svg" viewBox="0 0 400 400" role="img" aria-label="Mascote águia da Aguiar segurando um pacote de biscoito de goma">
  <ellipse cx="200" cy="372" rx="120" ry="14" fill="#000" opacity=".25"/>
  <g class="mc-asa"><path d="M110 210 C40 170 20 110 40 80 C70 120 100 130 130 150Z" fill="#0B2A6B"/><path d="M60 100 C80 125 100 135 125 150" stroke="#E8AF3D" stroke-width="5" fill="none" stroke-linecap="round"/></g>
  <g class="mc-asa2"><path d="M290 210 C360 170 380 110 360 80 C330 120 300 130 270 150Z" fill="#0B2A6B"/><path d="M340 100 C320 125 300 135 275 150" stroke="#E8AF3D" stroke-width="5" fill="none" stroke-linecap="round"/></g>
  <path d="M120 200 C120 140 280 140 280 200 L290 320 C290 350 110 350 110 320Z" fill="#0B2A6B"/>
  <path d="M150 230 C150 200 250 200 250 230 L255 320 C255 338 145 338 145 320Z" fill="#E9EEF8"/>
  <circle cx="200" cy="140" r="78" fill="#fff"/>
  <path d="M125 110 C150 60 250 60 275 110 C250 95 150 95 125 110Z" fill="#E9EEF8"/>
  <ellipse cx="170" cy="135" rx="17" ry="20" fill="#081A3C"/><ellipse cx="230" cy="135" rx="17" ry="20" fill="#081A3C"/>
  <circle cx="176" cy="128" r="6" fill="#fff"/><circle cx="236" cy="128" r="6" fill="#fff"/>
  <path d="M154 106 q16 -12 32 -2" stroke="#081A3C" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M246 106 q-16 -12 -32 -2" stroke="#081A3C" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M188 172 q12 8 24 0" stroke="#B5651D" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M182 158 C190 150 210 150 218 158 L208 188 C204 196 196 196 192 188Z" fill="#E8AF3D"/><path d="M186 162 C195 158 205 158 214 162" stroke="#fff" stroke-width="3" opacity=".6" fill="none" stroke-linecap="round"/>
  <g transform="rotate(-8 200 270)"><path d="M150 225h100l6 10-4 80c0 6-5 10-11 10h-82c-6 0-11-4-11-10l-4-80z" fill="#EAF4FF" stroke="#fff" stroke-width="3"/>
  ${[0,1,2,3].map(r=>[0,1,2,3].map(c=>`<circle cx="${168+c*22}" cy="${248+r*20}" r="9" fill="#FFF8EC" stroke="#D4B98C" stroke-width="2"/><circle cx="${168+c*22}" cy="${248+r*20}" r="3.5" fill="#D9CDB8"/>`).join('')).join('')}
  <rect x="160" y="276" width="80" height="26" rx="6" fill="#1F55D6"/><text x="200" y="294" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="13" fill="#fff">GOMA</text></g>
  <path d="M135 255 C150 250 160 262 158 275" stroke="#0B2A6B" stroke-width="18" stroke-linecap="round" fill="none"/><path d="M265 255 C250 250 240 262 242 275" stroke="#0B2A6B" stroke-width="18" stroke-linecap="round" fill="none"/>
  <path d="M165 345 l-12 18 M175 345 l0 20 M235 345 l12 18 M225 345 l0 20" stroke="#E8AF3D" stroke-width="7" stroke-linecap="round"/>
  </svg>`;
  window.CAPAS={rota,mascote};
})();
