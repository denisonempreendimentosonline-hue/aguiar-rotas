// Águia dourada em 3D da abertura da loja. Fonte de loja/aguia3d.js (gerado por tools/aguia3d/gerar.sh).
// Modelo: "Golden Eagle" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0, alterado (cor, pés, compressão).
// Uso: window.aguia3d.carrega('aguia.glb') -> promessa; depois aguia3d.voa(caixa, segundos, passo, relogio) -> true/false.
// relogio() devolve os segundos da animação da logo: a águia segue o mesmo relógio e nunca some antes da hora.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const suave=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)},cima=new T.Vector3(0,1,0);
let cv,r,sc,cam,giro,mix,bate,plana,curva,pes=[],pronta=false,promessa=null;

function tamanho(){
  const w=innerWidth,h=innerHeight,m=Math.min(1,.25+w/h*.75); // no celular em pé a volta fica mais estreita
  r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
  curva=new T.CatmullRomCurve3([[-4.6*m,-2.6,-9],[-2.3*m,-.6,-6.5],[.6*m,1.3,-6],[2.3*m,1.7,-4.6],[2.3*m,1.2,-2.6],[.9*m,.5,-1.6],[-.5*m,.35,-1],[-.35*m,.3,.1],[0,.2,1.5]].map(p=>new T.Vector3(...p)),false,'centripetal');
}
// k = ponto do voo, de 0 a 1: chega batendo asa, plana na curva e termina de frente, com as asas em V como na logo
function pose(k){
  const u=Math.min(.999,k*(1.25-.25*k)),p=curva.getPointAt(u),a=curva.getTangentAt(u),b=curva.getTangentAt(Math.min(1,u+.05));
  giro.position.copy(p);giro.up.copy(cima);giro.lookAt(p.clone().add(a));
  giro.rotateZ(T.MathUtils.clamp((a.x*b.z-a.z*b.x)*2.2,-.7,.7)*(1-suave((k-.72)/.2)));
  const pl=suave((k-.3)/.1)*(1-suave((k-.66)/.1));
  bate.setEffectiveWeight(1-pl);plana.setEffectiveWeight(pl);
  mix.setTime(k*4.285); // 4,285 s do movimento: faz a última batida parar com as asas para cima
  pes.forEach(o=>o.scale.setScalar(.01)); // pés recolhidos nas penas
  r.render(sc,cam);return p;
}
function dourado(d){
  if(/Eye_|Claw/.test(d.name))return;
  d.metalness=.72;d.roughness=.36;d.color.set(0xffffff);d.emissive=new T.Color(0xc98a1c);d.emissiveIntensity=.08;
  // troca o marrom das penas por dourado, guardando o claro e escuro do desenho original
  d.onBeforeCompile=h=>{h.fragmentShader=h.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float lu=pow(clamp(dot(diffuseColor.rgb,vec3(.3,.6,.1))*3.2,0.,1.),.55);diffuseColor.rgb=mix(vec3(.3,.13,.01),vec3(1.,.74,.27),lu);`)};
}
function carrega(url){
  return promessa=promessa||(async()=>{
    cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');
    cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;filter:drop-shadow(0 0 12px rgba(255,200,90,.45))';
    cv.addEventListener('webglcontextlost',()=>{pronta=false});
    r=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true});r.setClearAlpha(0);
    r.setPixelRatio(Math.min(devicePixelRatio,2));r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.15;
    sc=new T.Scene();cam=new T.PerspectiveCamera(38,1,.1,100);cam.position.set(0,0,9);
    sc.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;sc.environmentIntensity=.55;
    [[0xffe2a8,3.2,4,6,5],[0xfff0cc,1.6,-1,1,8],[0x5b8cff,2.6,-5,1,-4]].forEach(([c,f,x,y,z])=>{const l=new T.DirectionalLight(c,f);l.position.set(x,y,z);sc.add(l)});
    giro=new T.Group();sc.add(giro);
    const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url),o=g.scene;
    o.traverse(m=>{if(/^Tarsus_/.test(m.name))pes.push(m);if(m.isMesh){m.frustumCulled=false;dourado(m.material)}});
    o.position.y=-.45;o.scale.setScalar(1.15);giro.add(o);
    mix=new T.AnimationMixer(o);const c=n=>mix.clipAction(T.AnimationClip.findByName(g.animations,n));
    bate=c('Fly').play();plana=c('Glide').play();
    tamanho();pose(.5);pose(.9); // já deixa tudo na placa de vídeo, para o voo não engasgar no começo
    addEventListener('resize',tamanho);pronta=true;
  })();
}
function voa(caixa,seg,passo,relogio){
  if(!pronta)return false;
  tamanho();pose(0);cv.style.transition='none';cv.style.opacity=1;caixa.appendChild(cv);
  const t0=performance.now(),v=new T.Vector3();let n=0,leve=false;
  (function f(ag){
    if(!cv.isConnected||cv.parentNode!==caixa)return;
    const t=relogio?relogio():Math.max(0,ag-t0)/1000,k=Math.min(1,t/seg),p=pose(k);n++;
    if(!leve&&t>.6&&n/t<28){leve=true;cv.style.filter='none';r.setPixelRatio(1);tamanho()} // celular fraco: menos pontos, voo mais liso
    v.copy(p).project(cam);passo&&passo((v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight,k,t);
    if(k<1)requestAnimationFrame(f);else{cv.style.transition='opacity .25s';cv.style.opacity=0}
  })(t0);
  return true;
}
window.aguia3d={carrega,voa,pronta:()=>pronta};
