import {blank,ellipsoid} from './gl.js';
import {mat} from './math.js';

const palette={
 core:[1,.83,.39],woods:[.63,1,.29],arena:[1,.63,.27],ruins:[.64,.69,1],
 ridge:[1,.62,.88],furnace:[1,.29,.035],swamp:[.46,1,.64],desert:[1,.72,.33],
 porcelain:[.75,.94,1],abyss:[.74,.42,1]
};
export function ambientLayer(renderer,H,button){
 let enabled=true;
 try{enabled=localStorage.getItem('clay.atlas.fx')!=='0'}catch{}
 const sync=()=>{
  button.textContent='VFX do ambiente: '+(enabled?'ligado':'desligado');
  button.setAttribute('aria-pressed',String(enabled));
 };
 button.onclick=()=>{
  enabled=!enabled;
  try{localStorage.setItem('clay.atlas.fx',enabled?'1':'0')}catch{}
  sync();
 };
 sync();
 const {gl}=renderer,data=blank();
 ellipsoid(data,0,0,0,1,1,1,'ffffff',0,7,4);
 const mote=renderer.mesh(data),light=matchMedia('(pointer:coarse)').matches||innerWidth<800;
 function draw(id,x,z,t){
  if(!enabled)return 0;
  const hot=id==='furnace',wet=id==='swamp',c=palette[id]||palette.core;
  const count=light?28:46;
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  // Repeat a deterministic world-space cell around the player. Wrap only
  // beyond the fade distance, so motes don't stick to the camera.
  for(let i=0;i<count;i++){
   const u=(i*.618+t*(hot?.48:wet?.15:.105))%1;
   const wrap=(n,center)=>n+12*Math.round((center-n)/12);
   const dx=wrap(i*7.71+.64*Math.sin(t*.64+i),x),dz=wrap(i*5.21+.47*Math.cos(t*.42+i),z);
   const a=Math.min(1,Math.max(0,8-Math.hypot(dx-x,dz-z)))*Math.sin(u*Math.PI);
   if(a<.02)continue;
   const y=H(dx,dz)+.19+u*(hot?4.2:2.45);
   const haze=(wet||hot)&&i%3===0;
   const size=haze?2.1:wet?.066:hot?.048:.046;
   const tint=hot&&i%2?[1,.69,.14]:wet&&!haze?[.78,1,.24]:c;
   renderer.draw(mote,mat(dx,haze?H(dx,dz)+.43+.39*u:y,dz,i,size,haze?(wet?.43:.21):size*(hot?2.75:1),haze?.84:size),
    {tint,cloud:haze,tintAmt:1,alpha:a*(haze?.28:.96),glow:haze?.23:.83});
  }
  gl.depthMask(true);gl.disable(gl.BLEND);
  return count;
 }
 return {draw,get enabled(){return enabled}};

}
