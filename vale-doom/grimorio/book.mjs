import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mountTurns,LIMIT} from './virar.mjs?v=folio1';

// Real buttons and scrollable writing belong to the HTML folios. The original
// model is a visual backing, never a second copy of the menu.
export function mountBook(stage){
 const still=stage.querySelector('img');
 const asset=p=>new URL(p,import.meta.url).href;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let turns,renderer,observer,raf=0,current=0,target=0,busy=false,ready=false;
 const useStatic=()=>{
  ready=false;busy=false;current=target;
  stage.classList.remove('is-turning');still.hidden=false;
  observer?.disconnect();cancelAnimationFrame(raf);raf=0;
  renderer?.domElement.remove();renderer?.dispose();
 };
 function advance(){
  if(!ready||busy||current===target||reduce.matches)return;
  turns.turn(Math.sign(target-current));
 }
 async function load(){
  if(reduce.matches)return;
  renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  const surface=renderer.domElement;
  surface.setAttribute('aria-hidden','true');surface.hidden=true;
  surface.addEventListener('webglcontextlost',e=>{e.preventDefault();useStatic()},{once:true});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.88,2.88,1.92,-1.92,.03,45);
  camera.up.set(0,0,-1);camera.position.set(-.008,10,0);camera.lookAt(-.008,0,0);
  scene.add(new T.HemisphereLight(0xffedd9,0x7f697e,1.65));
  for(const [col,power,pos] of [[0xffdfbe,2.1,[-3,5,-4]],[0xdbe7ff,.9,[4,5,3]]]){
   const l=new T.DirectionalLight(col,power);l.position.set(...pos);scene.add(l);
  }
  const g=await new GLTFLoader().loadAsync(asset('./livro-aberto.glb'));
  scene.add(g.scene);
  function draw(now){
   raf=0;
   if(!stage.clientWidth||!stage.clientHeight)return;
   turns?.step(now);
   if(busy)renderer.render(scene,camera);
   if(busy)schedule();
  }
  function schedule(){if(!raf)raf=requestAnimationFrame(draw)}
  function size(){const w=stage.clientWidth,h=stage.clientHeight;if(w&&h)renderer.setSize(w,h,false);if(busy)schedule()}
  const initial=target;
  turns=await mountTurns(g,{change:({count,busy:turning})=>{
   current=count;busy=turning;
   stage.classList.toggle('is-turning',turning);still.hidden=turning;surface.hidden=!turning;
   if(busy)schedule();else queueMicrotask(advance);
  },schedule,initial,print:false});
  ready=true;
  stage.prepend(surface);
  observer=new ResizeObserver(size);observer.observe(stage);size();advance();
 }
 load().catch(useStatic);
 return {show(chapter){
  if(!Number.isInteger(chapter)||chapter<0||chapter>LIMIT)return;
  target=chapter;advance();
 }};
}
