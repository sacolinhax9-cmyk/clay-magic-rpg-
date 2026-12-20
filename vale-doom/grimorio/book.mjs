import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mountTurns} from './virar.mjs?v=170';
import {pages,pageHit,writeProgress,flatPage} from './escrita.mjs?v=170';

const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
// Original lab model, lighting and bend. The game supplies only the writing and actions.
export function mountBook(stage,select,reading){
 const still=stage.querySelector('img'), flat=stage.querySelector('#grimorio-flat');
 const sheets=[...flat.querySelectorAll('canvas')];
 const hint=document.querySelector('#grimorio-hint');
 let mode='loading',turns,renderer,observer,raf=0,current=0,target=0,busy=false,timer;
 const asset=p=>new URL(p,import.meta.url).href;
 function printFlat(){for(let i=0;i<2;i++)flatPage(sheets[i],pages[current][i]);}
 function settleFlat(){
   still.src=asset('./livro-aberto.webp');
   stage.classList.remove('is-turning');
   printFlat();
   flat.hidden=false;
   still.hidden=false;
 }
 function stepFlat(){
   if(busy||current===target||mode==='live')return;
   const next=current+Math.sign(target-current);
   if(reduced()){current=target;settleFlat();return;}
   busy=true;
   const clip=(next>current?'avanco-'+next:'retorno-'+current);
   const nextFrame=new Image();
   nextFrame.onload=()=>{
     if(mode==='live')return;
     stage.classList.add('is-turning');flat.hidden=true;
     still.src=nextFrame.src;
     timer=setTimeout(()=>{current=next;busy=false;settleFlat();stepFlat();},800);
   };
   nextFrame.onerror=()=>{if(mode==='live')return;current=target;busy=false;settleFlat();};
   nextFrame.src=asset('./viradas/'+clip+'.webp');
 }
 function fail(){
   mode='flat';turns=null;busy=false;cancelAnimationFrame(raf);raf=0;
   clearTimeout(timer);observer?.disconnect();renderer?.domElement.remove();renderer?.dispose();
   current=target;settleFlat();
   hint.textContent='Toque na página ou use os controles abaixo do livro.';
 }
 writeProgress(reading);
 settleFlat();
 async function load(){
  renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.2));
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.1;
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fail()},{once:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.03,45);
  const focus=new T.Vector3(0,.018,0), view=new T.Vector3(.07,1.35,.40).normalize();
  scene.add(new T.HemisphereLight(0xffe4c7,0x857281,1.43));
  for(const [col,intensity,pos] of [[0xffd8af,2.32,[-3,5,4]],[0xc4d6ff,.72,[5,3,1]],[0xffad74,1.03,[.5,3,-4]],[0xffd6b3,1.43,[2,-4,3]]]){
    const l=new T.DirectionalLight(col,intensity);l.position.set(...pos);scene.add(l);
  }
  const g=await new GLTFLoader().loadAsync(asset('./livro-aberto.glb'));
  if(mode==='flat')return;
  scene.add(g.scene);
  const surface=renderer.domElement;
  surface.setAttribute('aria-hidden','true');
  const pointer=new T.Vector2(),caster=new T.Raycaster();
  surface.addEventListener('click',e=>{
   if(busy)return;
   const b=surface.getBoundingClientRect();
   pointer.set(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height);
   caster.setFromCamera(pointer,camera);
   const hit=caster.intersectObject(g.scene,true).find(x=>{
    if(!x.object.userData.folio)return false;
    for(let a=x.object;a;a=a.parent)if(!a.visible)return false;
    return true;
   });
   const control=pageHit(hit?.object.userData.folio,hit?.uv);
   if(control)select(control.id);
  });
  function paint(now){
   raf=0;if(!stage.clientWidth||!stage.clientHeight)return;
   const moving=turns?.step(now)??0;
   camera.zoom=1-.19*moving;camera.updateProjectionMatrix();
   if(moving){camera.projectionMatrix.elements[9]+=.25*moving;camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();}
   renderer.render(scene,camera);
   if(moving)schedule();
  }
  function schedule(){if(!raf&&mode==='live')raf=requestAnimationFrame(paint)}
  function size(){
   const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
   camera.aspect=w/h;
   camera.position.copy(view).multiplyScalar(8/Math.min(1,camera.aspect/1.15)).add(focus);
   camera.lookAt(focus);camera.updateProjectionMatrix();renderer.setSize(w,h,false);
   schedule();
  }
  function advance(){
   if(mode!=='live'||!turns||busy||current===target)return;
   turns.turn(Math.sign(target-current));
  }
  const initial=target;
  turns=await mountTurns(g,{change:({count,busy:turning})=>{
   current=count;busy=turning;
   if(!busy)queueMicrotask(advance);
  },schedule,initial});
  if(mode==='flat')return;
  clearTimeout(timer);mode='live';current=initial;busy=false;
  stage.classList.remove('is-turning');stage.dataset.live='true';
  stage.append(surface);still.hidden=true;flat.hidden=true;
  hint.textContent='Toque na página ou use os controles abaixo do livro.';
  observer=new ResizeObserver(size);observer.observe(stage);size();advance();
  wake=()=>{schedule();advance()};
 }
 let wake=stepFlat;
 flat.addEventListener('click',event=>{
   const canvas=event.target.closest('canvas'),i=sheets.indexOf(canvas);
   if(busy||i<0)return;
   const b=canvas.getBoundingClientRect(),u=(event.clientX-b.left)/b.width;
   const control=pageHit(pages[current][i],{x:i===0?1-u:u,y:(event.clientY-b.top)/b.height});
   if(control)select(control.id);
 });
 load().catch(fail);
 return {
  show(chapter){if(!pages[chapter])return;target=chapter;wake();},
  update(value){writeProgress(value);if(mode!=='live'&&!busy)printFlat();wake();}
 };
}
