// Estúdio da águia dourada: monta o modelo 3D e posa cada quadro do voo. NÃO vai para o site:
// quadros.js abre este arquivo no navegador, fotografa o voo e grava loja/voo/*.webp + loja/aguia-voo.js.
// Modelo: "Golden Eagle" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0, alterado (cor, pés, compressão).
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const suave=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)},cima=new T.Vector3(0,1,0);
const LADO=2400;
let cv,r,sc,cam,giro,mix,bate,plana,curva,pes=[],promessa=null;

function tamanho(){
  const w=LADO,h=LADO,m=.62; // volta estreita, de celular; no computador o site alarga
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
    r=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true,preserveDrawingBuffer:true});r.setClearAlpha(0);
    r.setPixelRatio(1);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.15;
    sc=new T.Scene();cam=new T.PerspectiveCamera(38,1,.1,100);cam.position.set(0,0,9);
    sc.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;sc.environmentIntensity=.55;
    [[0xffe2a8,3.2,4,6,5],[0xfff0cc,1.6,-1,1,8],[0x5b8cff,2.6,-5,1,-4]].forEach(([c,f,x,y,z])=>{const l=new T.DirectionalLight(c,f);l.position.set(x,y,z);sc.add(l)});
    giro=new T.Group();sc.add(giro);
    const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url),o=g.scene;
    o.traverse(m=>{if(/^Tarsus_/.test(m.name))pes.push(m);if(m.isMesh){m.frustumCulled=false;dourado(m.material)}});
    o.position.y=-.45;o.scale.setScalar(1.15);giro.add(o);
    mix=new T.AnimationMixer(o);const c=n=>mix.clipAction(T.AnimationClip.findByName(g.animations,n));
    bate=c('Fly').play();plana=c('Glide').play();
    tamanho();
  })();
}
window.estudio={carrega,quadro:k=>{pose(k);const p=giro.position.clone().project(cam);return [p.x,p.y]},tela:()=>cv};
