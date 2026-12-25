{
'use strict';
// Importa listas de clientes em PDF (relatórios do Vendas Mobile), Excel/CSV ou Word,
// e atualiza os clientes existentes pelo código ou pelo nome.
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const carregados={};
function lib(url){return carregados[url]||(carregados[url]=new Promise((ok,err)=>{const s=document.createElement('script');s.src=url;s.onload=ok;s.onerror=()=>err(new Error('não carregou '+url));document.head.appendChild(s)}))}
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',PDFW='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const XLSX_URL='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',MAMMOTH='https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';

// ---- localização aproximada pelo bairro ou cidade (clientes novos)
const G=window.AGUIAR_GEO||{b:[],c:[]};
function aproximar(r){
  const cid=norm(r.cidade),bai=norm(r.bairro);
  const city=G.c.find(c=>cid.startsWith(c[0]))||(!cid&&bai?G.c[0]:null);
  let out={cidade:city?city[1]:r.cidade||'',bairro:r.bairro||'',lat:null,lng:null,dia:0};
  if(city&&city[1]==='Aracaju'){const b=G.b.find(b=>bai.startsWith(b[0]));if(b)out={...out,bairro:b[1],lat:b[2],lng:b[3],dia:b[4]}}
  else if(city&&city[2]!=null){const x=(G.s||[]).find(v=>v[0]===city[1]&&bai.startsWith(v[1]));out={...out,lat:x?x[2]:city[2],lng:x?x[3]:city[3],dia:city[4]}}
  if(out.lat!=null){const h=[...String(r.cod||r.nome)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);out.lat=+(out.lat+((h%1000)/1000-.5)*.004).toFixed(5);out.lng=+(out.lng+(((h>>10)%1000)/1000-.5)*.004).toFixed(5)}
  return out;
}

window.AGUIAR_APROX=aproximar;
// ---- PDF: linhas com posição x de cada palavra
async function linhasPdf(buf){
  await lib(PDFJS);const pdfjs=window.pdfjsLib;pdfjs.GlobalWorkerOptions.workerSrc=PDFW;
  const doc=await pdfjs.getDocument({data:buf}).promise,linhas=[];
  for(let p=1;p<=doc.numPages;p++){
    const tc=await (await doc.getPage(p)).getTextContent(),m={};
    tc.items.forEach(it=>{if(!it.str.trim())return;const y=Math.round(it.transform[5]);const k=Object.keys(m).find(v=>Math.abs(v-y)<=2)??y;(m[k]=m[k]||[]).push({x:it.transform[4],t:it.str})});
    Object.keys(m).map(Number).sort((a,b)=>b-a).forEach(y=>{const w=m[y].sort((a,b)=>a.x-b.x);linhas.push({w,t:w.map(i=>i.t).join(' ').replace(/\s+/g,' ').trim()})});
  }
  return linhas;
}
function colunas(w,cols){const r={};cols.forEach(([k])=>r[k]=[]);w.forEach(i=>{let k=cols[0][0];for(const[c,x]of cols)if(i.x>=x-1)k=c;r[k].push(i.t)});for(const k in r)r[k]=r[k].join(' ').replace(/\s+/g,' ').trim();return r}
function lerPdf(linhas){
  const tudo=linhas.map(l=>l.t).join('\n');
  if(/clientes sem vendas/i.test(tudo)){
    const out=[];
    const cols=[['cli',0],['fone',118],['end',223],['bairro',343],['cidade',378],['dias',438],['ult',479],['valor',530]];
    linhas.forEach(l=>{const m=l.t.match(/^1\s+(\d+)\s*-/);if(!m)return;
      const f=l.t.match(/(\d+)\s+(\d{2})\/(\d{2})\/(\d{4})\s+([\d.]+,\d{2})\s*$/);if(!f)return;
      const r=colunas(l.w,cols);
      out.push({cod:+m[1],nome:r.cli.replace(/^1\s+\d+\s*-\s*/,''),tel:r.fone.replace(/\D/g,''),ultVenda:`${f[4]}-${f[3]}-${f[2]}`,ultValor:+f[5].replace(/\./g,'').replace(',','.'),diasSem:+f[1]})});
    return{tipo:'Clientes sem vendas (Vendas Mobile)',rows:out};
  }
  if(/relat[oó]rio de clientes/i.test(tudo)){
    const cols=[['cod',0],['nome',38],['cep',218],['end',268],['bairro',438],['obs',478],['cidade',533],['uf',568]],out=[];
    linhas.forEach(l=>{if(!/^\d+$/.test(l.w[0].t.trim())||l.w[0].x>37)return;const r=colunas(l.w,cols);if(!/^\d+$/.test(r.cod))return;out.push({...r,cod:+r.cod,end:r.end.replace(/\s*,\s*$/,'').replace(/^\s*,\s*/,'')})});
    return{tipo:'Relatório de clientes (Vendas Mobile)',rows:out};
  }
  // PDF genérico: uma linha por cliente, campos separados por ; ou espaços largos
  return{tipo:'PDF',rows:linhas.map(l=>l.t.split(/;|\t/)).filter(f=>f.length>=2).map(f=>({nome:f[0],end:f[1]||'',bairro:f[2]||'',tel:f[3]||''}))};
}

// ---- planilha ou tabela: acha as colunas pelo nome do cabeçalho
const HEAD=[['cod',/^(cod|codigo|cód|código|id)\b/],['nome',/(nome|cliente|razao|fantasia|estabelecimento)/],['end',/(endere|rua|logradouro)/],['bairro',/bairro/],['cidade',/(cidade|municipio)/],['tel',/(fone|telefone|celular|whats)/],['coord',/(coordenad|localiza)/],['lat',/^lat/],['lng',/^(lng|lon)/],['dias',/(^dias? (de )?(visita|entrega)|^dia$|^dias$|dia sugerido|dia correto)/],['ult',/(ult.*venda|ultima compra)/],['cep',/^cep/],['obs',/(obs|compl)/]];
function lerTabela(aoa){
  const hi=aoa.findIndex(r=>r.filter(c=>HEAD.some(([,re])=>re.test(norm(c)))).length>=2);
  if(hi<0)return{tipo:'Planilha',rows:aoa.filter(r=>r[0]).map(r=>({nome:String(r[0]),end:String(r[1]||''),bairro:String(r[2]||''),tel:String(r[3]||''),coord:String(r[4]||''),dias:String(r[5]||'')}))};
  const map={};aoa[hi].forEach((c,i)=>{const n=norm(c);for(const[k,re]of HEAD)if(map[k]==null&&re.test(n)){map[k]=i;break}});
  const rows=aoa.slice(hi+1).map(r=>{const o={};for(const k in map)o[k]=r[map[k]]==null?'':String(r[map[k]]).trim();return o}).filter(o=>o.nome||o.cod);
  rows.forEach(o=>{if(o.cod&&/^\d+$/.test(o.cod))o.cod=+o.cod;else delete o.cod;
    const dc=o.dias&&/[a-z]/i.test(o.dias)?o.dias:'';o.dias=dc;
    if(o.ult){const m=o.ult.match(/(\d{2})\/(\d{2})\/(\d{4})/);o.ultVenda=m?`${m[3]}-${m[2]}-${m[1]}`:undefined}delete o.ult});
  return{tipo:'Planilha',rows};
}

async function lerArquivo(file){
  const ext=(file.name.split('.').pop()||'').toLowerCase(),buf=await file.arrayBuffer();
  if(ext==='pdf')return lerPdf(await linhasPdf(buf));
  if(['xlsx','xls','csv','ods','txt'].includes(ext)){
    if(ext==='csv'||ext==='txt'){const txt=new TextDecoder('utf-8').decode(buf);const sep=(txt.split('\n')[0].match(/;/g)||[]).length?';':(txt.includes('\t')?'\t':',');return lerTabela(txt.split(/\r?\n/).filter(Boolean).map(l=>l.split(sep)))}
    await lib(XLSX_URL);const wb=XLSX.read(buf,{type:'array'});return lerTabela(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:''}));
  }
  if(ext==='docx'){await lib(MAMMOTH);const{value}=await mammoth.convertToHtml({arrayBuffer:buf});const d=new DOMParser().parseFromString(value,'text/html');const t=d.querySelector('table');
    if(t)return lerTabela([...t.rows].map(r=>[...r.cells].map(c=>c.textContent.trim())));
    return lerTabela([...d.querySelectorAll('p')].map(p=>p.textContent.split(/;|\t/)))}
  throw new Error('Formato não reconhecido. Use PDF, Excel, CSV ou Word (.docx).');
}

// ---- comparar com a base e aplicar
let plano=null;
function planejar(res){
  const A=window.AGUIAR_APP,base=A.clientes,cfg=A.cfg,porCod={},porNome={};
  base.forEach(c=>{if(c.cod)porCod[c.cod]=c;porNome[norm(c.nome)]=c});
  const novos=[],atual=[],inativar=[];const parseDias=A.parseDias,parseLoc=A.parseLoc;
  res.rows.forEach(r=>{
    const ex=(r.cod&&porCod[r.cod])||porNome[norm(r.nome)];
    const loc=parseLoc(r.coord||'')||(r.lat&&r.lng?parseLoc(r.lat+','+r.lng):null);
    if(ex){
      const c={...ex};let mud=false;const set=(k,v)=>{if(v!=null&&v!==''&&c[k]!==v){c[k]=v;mud=true}};
      ['end','bairro','cidade','cep','tel'].forEach(k=>{if(r[k]&&(!c[k]||c[k].length<r[k].length||k==='tel'))set(k,r[k])});
      if(r.ultVenda&&(!c.ultVenda||r.ultVenda>c.ultVenda)){set('ultVenda',r.ultVenda);if(r.ultValor)set('ultValor',r.ultValor)}
      if(loc){set('lat',loc.lat);set('lng',loc.lng);set('aprox',false)}
      if(r.dias){const d=parseDias(r.dias);if(d.length&&String(d)!==String(c.dias||[]))set('dias',d)}
      const ds=r.diasSem??(c.ultVenda?A.diasDesde(c.ultVenda):null);
      if(res.tipo.startsWith('Clientes sem')&&ds!=null&&ds>(cfg.inativoDias||180)&&c.status!=='inativo'){c.status='inativo';mud=true;inativar.push(c.nome)}
      if(mud)atual.push(c);
    }else{
      const ap=loc?{cidade:r.cidade||'',bairro:r.bairro||'',lat:loc.lat,lng:loc.lng,dia:0}:aproximar(r);
      const d=r.dias?parseDias(r.dias):(ap.dia?[ap.dia]:[]);
      const id=r.cod?'vm'+r.cod:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
      const ds=r.diasSem;
      novos.push({id,...(r.cod?{cod:r.cod}:{}),nome:r.nome,end:r.end||'',bairro:ap.bairro,cidade:ap.cidade,cep:r.cep||'',tel:r.tel||'',obs:r.obs||'',dias:d,lat:ap.lat,lng:ap.lng,aprox:!loc&&ap.lat!=null,status:ds!=null&&ds>(cfg.inativoDias||180)?'inativo':'ativo',...(r.ultVenda?{ultVenda:r.ultVenda,ultValor:r.ultValor||0}:{})});
    }
  });
  return{tipo:res.tipo,lidos:res.rows.length,novos,atual,inativar};
}

$('fArq').addEventListener('change',async e=>{
  const f=e.target.files[0];if(!f)return;$('impPrev').innerHTML='<p class="note">Lendo o arquivo…</p>';plano=null;$('impOk').hidden=true;
  try{const res=await lerArquivo(f);plano=planejar(res);
    if(!plano.lidos){$('impPrev').innerHTML='<div class="warn">Não encontrei clientes neste arquivo. Se for uma planilha, confira se a primeira linha tem os títulos das colunas (Nome, Endereço, Bairro…).</div>';return}
    $('impPrev').innerHTML=`<div class="box"><b>${esc(plano.tipo)}</b>: ${plano.lidos} clientes lidos.<br>${plano.novos.length} novos · ${plano.atual.length} com dados atualizados${plano.inativar.length?' · '+plano.inativar.length+' passam a inativos (sem comprar há mais de '+(window.AGUIAR_APP.cfg.inativoDias||180)+' dias)':''} · ${plano.lidos-plano.novos.length-plano.atual.length} sem mudança.${plano.novos.length?'<br><span class="note">Novos: '+plano.novos.slice(0,8).map(c=>esc(c.nome)).join(', ')+(plano.novos.length>8?'…':'')+'</span>':''}</div>`;
    $('impOk').hidden=!(plano.novos.length||plano.atual.length);
  }catch(err){$('impPrev').innerHTML='<div class="warn">'+esc(err.message||'Não consegui ler o arquivo.')+'</div>'}
});
$('impOk').addEventListener('click',async()=>{if(!plano)return;const A=window.AGUIAR_APP;$('impOk').disabled=true;
  try{await A.store.saveMany(plano.novos.concat(plano.atual));A.toast(`Lista importada: ${plano.novos.length} novos, ${plano.atual.length} atualizados.`);A.render();$('dImp').close()}catch(e){A.toast('Não consegui salvar a importação. Tente de novo.')}
  $('impOk').disabled=false;plano=null;$('impPrev').innerHTML='';$('fArq').value='';$('impOk').hidden=true});
}
