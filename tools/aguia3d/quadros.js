// Fotografa o voo: node quadros.js <pasta com index.html, aguia3d.min.js e aguia.glb> <pasta de saída> <parte> <partes>
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path');
const [,,web,out,parte,partes]=process.argv,N=112; // 3,7 s a 30 quadros por segundo
(async()=>{
  const srv=http.createServer((q,r)=>{const f=path.join(web,path.basename(q.url));fs.existsSync(f)?r.end(fs.readFileSync(f)):(r.statusCode=404,r.end())}).listen(0);
  const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage();
  p.on('pageerror',e=>{console.error(e.message);process.exit(1)});
  await p.goto(`http://localhost:${srv.address().port}/index.html`);await p.evaluate(()=>estudio.carrega('aguia.glb'));
  for(let i=+parte;i<N;i+=+partes){
    const [c,u]=await p.evaluate(k=>{const c=estudio.quadro(k);return [c,estudio.tela().toDataURL('image/png')]},i/(N-1));
    fs.writeFileSync(`${out}/${String(i).padStart(3,'0')}.png`,Buffer.from(u.split(',')[1],'base64'));
    fs.writeFileSync(`${out}/${String(i).padStart(3,'0')}.json`,JSON.stringify(c));
  }
  await b.close();srv.close();
})();
