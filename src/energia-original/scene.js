import { createRajadasOriginal } from './rajadas-original.js';
import { createCercoOriginal } from './cerco-original.js?v=56';
import { smooth, ice, lilac, amber, pink } from './magia.js';
import { approximatePlayerBox, makePlayerRaster, locateField, makeMask } from './occlusion.js';

// Same playback clock as the Codex laboratory's maga.js.
export function animationTime(t,build,hold){
 if(!build)return Math.min(5.37,t);
 if(t<build)return t*1.02/build;
 if(t<build+.12)return t-build+1.02;
 const contact=t-build-.12;
 if(contact<hold)return 1.14+.6*contact/hold;
 return Math.min(2.98,1.74+contact-hold);
}

export async function createOriginalScene({signal}={}){
 const canvas=document.getElementById('energy-canvas');
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)throw Error('O navegador não abriu a camada dos efeitos da Maga.');
 const res=await fetch(new URL('../../assets/energia-selos.json?v=55',import.meta.url),{signal});
 if(!res.ok)throw Error('Não consegui carregar os círculos originais.');
 const rings=await res.json(),rajadas=createRajadasOriginal({ctx,rings}),cerco=createCercoOriginal({ctx,rings});
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let dirty=false, frames=0,occlusionPixels=0;
 const rasterize=makePlayerRaster(),erase=makeMask();
 // Most casts use just the existing canvas. Allocate a second layer only
 // for the rare frame where a new cast overlaps an earlier finishing one.
 let backing=null;
 function layers(multiple){
  if(!multiple)return {ctx,rajadas,cerco,canvas:null};
  if(!backing){
   const layer=document.createElement('canvas'), paint=layer.getContext('2d',{alpha:true});
   if(!paint)return {ctx,rajadas,cerco,canvas:null};
   backing={ctx:paint,rajadas:createRajadasOriginal({ctx:paint,rings}),cerco:createCercoOriginal({ctx:paint,rings}),canvas:layer};
  }
  const layer=backing.canvas;
  if(layer.width!==canvas.width||layer.height!==canvas.height){
   layer.width=canvas.width;layer.height=canvas.height;backing.ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  backing.ctx.clearRect(0,0,width,height);
  return backing;
 }
 const clear=()=>{
   if(!dirty)return;
   ctx.clearRect(0,0,width,height);
   dirty=false;occlusionPixels=0;canvas.hidden=true;
 };
 let width=0,height=0,dpr=0;
 function render(fields,camera,hands,action,effects=true){
  if(!camera||!fields.length){clear();return;}
  const {vp,view}=camera;
  const w=window.innerWidth,h=window.innerHeight,d=Math.min(1.35,devicePixelRatio||1);
  if(w!==width||h!==height||d!==dpr){
    width=w;height=h;dpr=d;
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  canvas.hidden=false;
  ctx.clearRect(0,0,width,height);dirty=true;occlusionPixels=0;
  function clipW(x,y,z){return vp[3]*x+vp[7]*y+vp[11]*z+vp[15];}
  function screen(x,y,z){
   // Clamp only points at/behind the near plane. No change to the projected
   // glyphs at normal play distance, and no giant polygon if the camera enters one.
   const inv=1/Math.max(.6,clipW(x,y,z));
   const cap=x=>Math.max(-4,Math.min(4,x));
   return [width*(.5+.5*cap((vp[0]*x+vp[4]*y+vp[8]*z+vp[12])*inv)),
           height*(.5-.5*cap((vp[1]*x+vp[5]*y+vp[9]*z+vp[13])*inv))];
  }
  const screenDepth=(x,y,z)=>[...screen(x,y,z),clipW(x,y,z)];
  const o=camera.occluder,frustum=[width,height],box=approximatePlayerBox(o,screenDepth,frustum);
  let raster;
  const silhouette=()=>raster??=(box?rasterize(o,vp,box,frustum):null);
  const sufficientlyVisible=p=>{
   if(!box)return true;
   const [x,y,z]=screenDepth(...p);
   // In the lower/side parts, the hand itself is in front of the torso.
   // Consult exact skin depth only for overlapping projected anchors.
   if(Math.abs(x-box.mid[0])>box.bodyW*.55||Math.abs(y-box.mid[1])>box.bodyH*.52||z<box.depth-.56)return true;
   return z<=(silhouette()?.depthAt(x,y)??Infinity)+.10;
  };
  for(const f of fields){
   const cameraDistance=clipW(f.x,f.y+.6,f.z);
   if(cameraDistance<.30||cameraDistance>110)continue;
   const isCerco=f.id==='energyCerco', scale=isCerco?1:Math.min(1.75,Math.max(1.22,(f.aimScale||1)*.77));
   const u=height*Math.abs(camera.focal)/2/Math.max(2.0,cameraDistance);
   const project=(x,y,z)=>screen(f.x+x,f.y+y,f.z+z);
   const viewLocal=(x,y,z)=>[view[0]*x+view[4]*y+view[8]*z,view[1]*x+view[5]*y+view[9]*z,view[2]*x+view[6]*y+view[10]*z];
   const calm=reduced.matches||!effects;
   const footprint=box?locateField(f,{project:screenDepth,focal:height*Math.abs(camera.focal)/2,scale,cercoRays:isCerco?cerco.portals(f.t,calm):null,calm}):null;
   const masked=footprint?.overlaps(box),layer=layers(masked&&fields.length>1);
   let targets;
   if(isCerco)targets=layer.cerco.draw({t:f.t,project,unit:u,calm,hitAt:f.hitAt});
   else {
    layer.rajadas({t:f.t,n:f.n,hold:f.hold,charge:f.charge,visualScale:scale,project,view:viewLocal,unit:u,calm});
    targets=[project(0,1.52*scale,0)];
   }
   if(masked)occlusionPixels+=erase(layer.ctx,silhouette(),footprint);
   if(layer.canvas){
    ctx.save();ctx.globalCompositeOperation='source-over';ctx.drawImage(layer.canvas,0,0,width,height);ctx.restore();
   }
   if(action?.field===f&&hands?.points?.length)
     caster(ctx,screen,hands,targets,action.sample,isCerco,calm,u,sufficientlyVisible);
  }
  frames++;
 }
 return {render,clear,get frames(){return frames;},get occlusionPixels(){return occlusionPixels;}};
}

// Original hand lights, rotating floor seal and curved transfer from maga.js;
// their screen-space anchors now come from the real skin and game camera.
function caster(ctx,screen,hands,targets,time,siege,calm,unit,visible){
 const positions=hands.points.map(p=>screen(...p));
 const colors=siege?[amber,pink]:[ice,lilac];
 const strength=smooth(time/.44)*(1-smooth((time-(siege?4.73:1.79))/(siege?.49:.64)));
 const size=Math.max(44,Math.min(260,unit*2.42));
 const light=(x,y,r,col,a)=>{
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'rgba(255,255,255,'+a+')');
  g.addColorStop(.21,'rgba('+col+','+a*.83+')');g.addColorStop(1,'rgba('+col+',0)');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
 };
 ctx.save();ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
 const [px,py,pz]=hands.base;
 ctx.globalAlpha=.28+strength*.67;
 for(let j=0;j<2;j++){
  ctx.strokeStyle='rgb('+colors[j]+')';ctx.lineWidth=Math.max(.8,size*.005);
  const arc=(r,a,to)=>{
   ctx.beginPath();
   for(let i=0;i<=24;i++){
    const t=a+(to-a)*i/24,q=screen(px+Math.cos(t)*r,py+.035,pz+Math.sin(t)*r);
    if(i)ctx.lineTo(...q);else ctx.moveTo(...q);
   }
   ctx.stroke();
  };
  arc(.56+.086*j,0,Math.PI*2);
  for(let i=0;i<12;i++){const a=i*Math.PI/6+(calm?0:time)*(j?-.54:.67);arc(.48+.242*j,a,a+.32);}
 }
 ctx.globalAlpha=1;
 for(let i=0;i<(siege?2:1);i++){
  const [hx,hy]=positions[i],col=colors[i],r=size*.094;
  if(strength<=0||!visible(hands.points[i]))continue;
  light(hx,hy,r,col,strength);light(hx,hy,r*.36,col,strength);
  ctx.strokeStyle='rgb('+col+')';
  if(!calm){
   for(let j=0;j<3;j++){
    ctx.save();ctx.globalAlpha=strength;ctx.lineWidth=Math.max(.8,size*.0032);
    const a=time*(i?-6:6)+j*2.094;
    ctx.beginPath();ctx.arc(hx,hy,r*.63,a,a+1.14);ctx.stroke();
    light(hx+r*.63*Math.cos(a),hy+r*.63*Math.sin(a),r*.21,col,.86);ctx.restore();
   }
  }
  if(calm||!targets?.[i])continue;
  const launch=siege?.36:.54,progress=(time-launch)/(siege?.68:.5);
  if(progress<0||progress>1.36)continue;
  const [tx,ty]=targets[i],alpha=smooth(progress*5)*(1-smooth((progress-.88)/.48));
  const arc=Math.min(size*(i?.09:.23),Math.max(0,Math.min(hy,ty)-14));
  const point=f=>[hx+(tx-hx)*f,hy+(ty-hy)*f-Math.sin(Math.PI*f)*arc];
  ctx.save();ctx.globalAlpha=alpha;const lead=Math.min(1,progress);
  for(let j=0;j<2;j++){
   ctx.globalAlpha=alpha*(j?.87:.19);ctx.lineWidth=size*(j?.004:.018);ctx.beginPath();
   for(let k=0;k<=30;k++)ctx.lineTo(...point(lead*k/30));
   ctx.stroke();
  }
  light(...point(lead),size*.075,col,1);ctx.restore();
 }
 ctx.restore();
}
