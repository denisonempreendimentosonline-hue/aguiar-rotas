// Estúdio da águia dourada: monta o modelo 3D e posa cada quadro do voo. NÃO vai para o site:
// quadros.js abre este arquivo no navegador, fotografa o voo e grava loja/voo/*.webp + loja/aguia-voo.js.
// Modelo: "Bald Eagle" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0, alterado (cor, proporções, pose).
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const V=(x,y,z)=>new T.Vector3(x,y,z),cima=V(0,1,0),{clamp,lerp,degToRad:gr}=T.MathUtils;
const suave=(x,a=0,b=1)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
// valor entre marcos [k, valor], com passagem macia
const trilho=(k,m)=>{for(let i=1;i<m.length;i++)if(k<=m[i][0])return lerp(m[i-1][1],m[i][1],suave(k,m[i-1][0],m[i][0]));return m[m.length-1][1]};
let LADO=2400,cv,r,sc,cam,ave,mix,bate,plana,O={},base={},mexidos=[];

// Volta no céu: entra pela esquerda ao longe, cruza o fundo inclinada (mostra as costas), vira à direita,
// passa perto (mostra o peito e as asas) e sobe para a pose da logo no centro.
const curva=new T.CatmullRomCurve3([[-3.6,-2.2,-9],[-1.8,-.7,-8],[.1,.7,-7.2],[1.45,1.3,-5.8],[1.5,1.1,-4.2],[.75,.6,-3],[-.1,.2,-2.4],[-.35,.2,-1.7],[-.12,.3,-1.1],[0,.3,-.8]].map(p=>V(...p)),false,'centripetal');

function dourado(d){
  const n=d.name;
  if(/Eye_/.test(n))return;
  if(/Claw/.test(n)){d.color.set(0x2a1602);d.metalness=.6;return}
  if(/Beak/.test(n)){d.vertexColors=false;d.color.set(0xffa31a);d.metalness=.55;d.roughness=.25;return}
  if(/Leg/.test(n)){d.map=null;d.vertexColors=false;d.color.set(0xd98a12);d.metalness=.75;d.roughness=.35;return}
  d.metalness=.62;d.roughness=.38;d.color.set(0xffffff);
  // claro e escuro das penas viram três ouros: bronze (corpo), ouro (bordas) e ouro-claro (cabeça e cauda)
  d.onBeforeCompile=h=>{h.fragmentShader=h.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float lu=clamp(dot(diffuseColor.rgb,vec3(.3,.6,.1)),0.,1.);
    float pe=smoothstep(.004,.1,lu),cl=smoothstep(.3,.75,lu);
    diffuseColor.rgb=mix(mix(vec3(.4,.15,.012),vec3(1.,.66,.17),pe),vec3(1.,.86,.5),cl);`)};
}
const giraMundo=(o,eixo,a)=>{ // gira um osso em torno de um eixo do mundo, sem sair do lugar
  const p=o.parent.getWorldQuaternion(new T.Quaternion()),q=new T.Quaternion().setFromAxisAngle(eixo,a);
  o.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p));o.updateMatrixWorld(true)};
const poeMundo=(o,q,f)=>{ // leva o osso até uma direção do mundo (f = quanto)
  const p=o.parent.getWorldQuaternion(new T.Quaternion());o.quaternion.slerp(p.invert().multiply(q),f);o.updateMatrixWorld(true)};

function pose(k){
  const u=Math.min(.999,k<.8?k*1.16:.928+.071*suave(k,.8,.95)),p=curva.getPointAt(u),a=curva.getTangentAt(Math.min(u,.86));
  ave.position.copy(p);ave.up.copy(cima);ave.lookAt(p.clone().add(a));
  ave.rotateZ(trilho(k,[[0,.25],[.2,.75],[.45,1.0],[.64,.95],[.76,.3]]));
  const fim=suave(k,.68,.86); // subida para a pose da logo: de frente, corpo em pé
  ave.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(gr(-62),0,0)),fim);
  // batidas para chegar, planar na volta, duas batidas fortes para frear e asas erguidas no fim
  const pl=Math.max(suave(k,.2,.3)*(1-suave(k,.6,.67)),suave(k,.84,.93));
  mexidos.forEach(([o,q])=>o.quaternion.copy(q));mexidos=[]; // desfaz os ajustes do quadro anterior
  bate.setEffectiveWeight(1-pl);plana.setEffectiveWeight(pl);mix.setTime(k*5.0);
  O.Wing_Arm_L.scale.setScalar(1.22);O.Wing_Arm_R.scale.setScalar(1.22);O.Neck2.scale.setScalar(1.12);
  for(const l of 'LR')for(const n of '123')O[`Tail_${l}${n}`].scale.set(1.25,1,1.2); // cauda em leque
  for(const l of 'LR')O['Tarsus_'+l].scale.setScalar(lerp(.01,1,suave(k,.7,.82)));
  ave.updateMatrixWorld(true);
  mexidos=['Neck1','Neck2','Head','Wing_Arm_L','Wing_Arm_R','Wing_Fore_L','Wing_Fore_R','Wing_Hand_L','Wing_Hand_R'].map(n=>[O[n],O[n].quaternion.clone()]);
  const eixo=V(0,1,0).applyQuaternion(ave.quaternion),vv=suave(k,.76,.95);
  // asas para cima em V: o braço sobe e a ponta sobe mais um pouco
  for(const [l,s] of [['L',-1],['R',1]]){giraMundo(O['Wing_Arm_'+l],eixo,s*vv*gr(38));giraMundo(O['Wing_Fore_'+l],eixo,s*vv*gr(4));giraMundo(O['Wing_Hand_'+l],eixo,s*vv*gr(16))}
  // cabeça: olha para a frente no voo e fica de perfil, como na logo, no fim
  const perfil=new T.Quaternion().setFromEuler(new T.Euler(gr(4),gr(80),0,'YXZ')),cab=suave(k,.74,.92);
  poeMundo(O.Neck1,perfil.clone().multiply(base.Neck1),cab*.3);poeMundo(O.Neck2,perfil.clone().multiply(base.Neck2),cab*.6);poeMundo(O.Head,perfil.clone().multiply(base.Head),cab);
  r.render(sc,cam);return p;
}
async function carrega(url,lado){
  LADO=lado||LADO;cv=document.createElement('canvas');
  r=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true,preserveDrawingBuffer:true});r.setClearAlpha(0);r.setPixelRatio(1);r.setSize(LADO,LADO,false);
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.2;
  sc=new T.Scene();cam=new T.PerspectiveCamera(38,1,.1,100);cam.position.set(0,0,9);
  sc.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;sc.environmentIntensity=.6;
  [[0xffe6b8,3.6,3,6,6],[0xfff0cc,1.2,-3,0,8],[0x9db8ff,.9,-5,2,-5]].forEach(([c,f,x,y,z])=>{const l=new T.DirectionalLight(c,f);l.position.set(x,y,z);sc.add(l)});
  const g=await new GLTFLoader().loadAsync(url),o=g.scene,olhos=[];ave=new T.Group();ave.scale.setScalar(1.42);sc.add(ave);
  o.position.y=-.5;ave.add(o);
  o.traverse(m=>{O[m.name]=m;if(m.isMesh){m.frustumCulled=false;dourado(m.material);if(/Eye_/.test(m.material.name))olhos.push(m)}});
  mix=new T.AnimationMixer(o);const c=n=>mix.clipAction(T.AnimationClip.findByName(g.animations,n));
  bate=c('Fly').play();plana=c('Glide').play();bate.setEffectiveWeight(0);plana.setEffectiveWeight(1);mix.setTime(.5);
  sc.updateMatrixWorld(true);['Neck1','Neck2','Head'].forEach(n=>base[n]=O[n].getWorldQuaternion(new T.Quaternion()));
  // sobrancelha: a aba acima do olho que dá o olhar bravo da águia
  const lados={'1':new T.Box3(),'-1':new T.Box3()},v=V();
  olhos.forEach(m=>{const n=m.geometry.attributes.position.count;for(let i=0;i<n;i++){m.getVertexPosition(i,v);m.localToWorld(v);lados[v.x>0?1:-1].expandByPoint(v)}});
  for(const s of [1,-1]){const b=lados[s];if(b.isEmpty())continue;const c=b.getCenter(V()),t=b.getSize(V()).y;
    const ab=new T.Mesh(new T.SphereGeometry(1,24,12),new T.MeshStandardMaterial({color:0xe0a23a,metalness:.6,roughness:.4}));
    ab.position.set(c.x+s*t*.12,c.y+t*.5,c.z+t*.1);ab.scale.set(t*.42,t*.2,t*1.05);ab.rotation.set(gr(20),s*gr(-14),0);sc.add(ab);ab.updateMatrixWorld(true);O.Head.attach(ab)}
  window.info={olhos:olhos.length};
}
window.estudio={carrega,quadro:k=>{pose(k);const p=ave.position.clone().project(cam);return [p.x,p.y]},tela:()=>cv};
