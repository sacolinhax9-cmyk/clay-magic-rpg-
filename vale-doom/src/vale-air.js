import {blank,ellipsoid,tri} from './gl.js?v=vale-vivo2-fix1';
import {mat,color} from './math.js';

const palette={
 core:[1,.83,.39],woods:[.63,1,.29],arena:[1,.63,.27],ruins:[.64,.69,1],
 ridge:[1,.62,.88],furnace:[1,.29,.035],swamp:[.46,1,.64],desert:[1,.72,.33],
 porcelain:[.75,.94,1],abyss:[.74,.42,1]
};
// Sky and ground haze share a color family so distant terrain blends into
// the horizon without painting the same atmosphere over every area.
const skies={
 core:[[.73,.84,.69],[.78,.88,.79]],woods:[[.40,.60,.42],[.56,.73,.56]],
 arena:[[.68,.51,.41],[.78,.61,.49]],ruins:[[.43,.40,.60],[.55,.54,.74]],
 ridge:[[.75,.55,.37],[.87,.67,.49]],swamp:[[.28,.49,.42],[.41,.63,.55]],
 desert:[[.86,.66,.42],[.94,.76,.55]],porcelain:[[.61,.77,.87],[.79,.88,.96]],
 furnace:[[.53,.32,.31],[.68,.40,.29]],abyss:[[.30,.25,.48],[.41,.34,.61]]
};
export function valeAtmosphere(id){
 const [fog,sky]=skies[id]??skies.core;
 return {fog,sky};
}
export function ambientLayer(renderer,H,...buttons){
 let enabled=true;
 try{enabled=localStorage.getItem('clay.vale.fx')!=='0'}catch{}
 const sync=()=>{
  for(const button of buttons){
   button.textContent='VFX: '+(enabled?'ligado':'desligado');
   button.setAttribute('aria-pressed',String(enabled));
  }
 };
 const toggle=()=>{
  enabled=!enabled;
  try{localStorage.setItem('clay.vale.fx',enabled?'1':'0')}catch{}
  sync();
 };
 for(const button of buttons)button.onclick=toggle;
 sync();
 const {gl}=renderer,data=blank();
 ellipsoid(data,0,0,0,1,1,1,'ffffff',0,7,4);
 const chip=blank();
 tri(chip,[-1,0,0],[0,0,.48],[.84,.09,0],color('fffffb'));
 tri(chip,[-1,0,0],[.84,.09,0],[0,-.09,-.51],color('ffdd9c'));
 const leaf=renderer.mesh(chip);
 const mote=renderer.mesh(data),light=matchMedia('(pointer:coarse)').matches||innerWidth<800;
 function draw(id,x,z,t,fire,painted=false){
  if(!enabled)return 0;
  const hot=id==='furnace',wet=id==='swamp',c=palette[id]||palette.core;
  const snow=id==='porcelain',sand=id==='desert',voidAir=id==='abyss',woods=id==='woods';
  const count=light?18:28;
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  // Repeat a deterministic world-space cell around the player. Wrap only
  // beyond the fade distance, so motes don't stick to the camera.
  for(let i=0;i<count;i++){
   const u=(i*.618+t*(hot?.47:snow?.25:sand?.26:wet?.14:voidAir?.19:.10))%1;
   const wrap=(n,center)=>n+12*Math.round((center-n)/12);
   const gust=sand?2.8:snow?.83:0;
   const dx=wrap(i*7.71+.64*Math.sin(t*.64+i)+t*gust,x);
   const dz=wrap(i*5.21+.47*Math.cos(t*.42+i)+t*gust*.35,z);
   const a=Math.min(1,Math.max(0,8-Math.hypot(dx-x,dz-z)))*Math.sin(u*Math.PI);
   if(a<.02)continue;
   const fall=painted&&(id==='core'||id==='woods'||id==='ridge')&&i%3===0;
   const y=H(dx,dz)+.19+(snow||fall?1-u:u)*(snow?5.4:fall?4.7:hot?4.2:sand?.72:voidAir?3.3:woods?1.85:2.45);
   const haze=(wet||hot||sand||voidAir)&&i%4===0;
   const size=haze?(sand?2.8:2.1):snow?.065:wet?.070:hot?.056:.048;
   const tint=hot&&i%2?[1,.69,.14]:wet&&!haze?[.78,1,.24]:c;
   if(fall){
    const a0=i+t*(.72+.15*(i%3)), s=.085+.039*(i%4);
    renderer.draw(leaf,mat(dx,y,dz,a0,s,s*(.70+.29*Math.sin(a0*1.94)),s),{tint:i%3?[.99,.56,.13]:[.81,.29,.095],tintAmt:.93,alpha:a*.79,glow:.31});
    continue;
   }
   renderer.draw(mote,mat(dx,haze?H(dx,dz)+.43+.39*u:y,dz,i,size,haze?(wet?.43:sand?.14:.25):size*(hot?2.75:1),haze?.84:size),
    {tint,cloud:haze,tintAmt:1,alpha:a*(haze?(wet?.30:.18):.72),glow:haze?.14:.49});
  }
  if(fire&&Math.hypot(x-fire.x,z-fire.z)<29){
    for(let i=0;i<6;i++){
      const u=(t*1.12+i/6)%1,a=i*2.4;
      const w=.10+.14*(1-u);
      renderer.draw(mote,mat(fire.x+Math.cos(a)*.16*u,fire.y+.26+u*.57,fire.z+Math.sin(a)*.16*u,a,w,w*(2.2+u),w),
        {tint:i%2?[1,.34,.055]:[1,.74,.25],tintAmt:1,alpha:(1-u)*.82,glow:1});
    }
    for(let i=0;i<7;i++){
      const u=(t*.26+i/7)%1,a=Math.PI*Math.sin(t*.27+i*.3),w=.16+u*.48;
      renderer.draw(mote,mat(fire.x+.94*u+.12*Math.cos(a),fire.y+.74+u*2.9,fire.z+.36*u+.13*Math.sin(a),a,w,w*.72,w),
        {tint:[.78,.84,.77],cloud:true,tintAmt:1,alpha:.27*(1-u),glow:.12});
    }
  }
  gl.depthMask(true);gl.disable(gl.BLEND);
  return count;
 }
 return {draw,get enabled(){return enabled}};

}
