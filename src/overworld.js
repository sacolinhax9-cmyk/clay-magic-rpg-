import { blank, branch, crystal, ellipsoid, tri } from './gl.js';
import { color, createRng, identity, mix, smooth, TAU } from './math.js';

export const CORE_EDGE=20.25;
export const EXPLORE_LIMIT=32.25;
export const ARENA_XP=100;
export const REGIONS={
  core:{name:'Clareira dos Moldados',x:0,z:0},
  arena:{name:'Arena do Golem',x:0,z:-27,r:5.15,color:'#ebb982'},
  ruins:{name:'Ruínas dos Magos',x:26.4,z:-4.5,r:5.1,color:'#c8a9ec'},
  woods:{name:'Bosque dos Moldados',x:-26.5,z:5,r:5.1,color:'#b1d391'},
  ridge:{name:'Mirante dos Esporos',x:2,z:27,r:5,color:'#ffce99'},
};
export const TRAILS=[
 [[0,-18],[0,-23],[0,-27]],
 [[7.4,-17],[14,-19],[21,-19],[26,-13],[26.4,-4.5],[27,6],[22,13],[14,21],[2,27],[-10,26],[-20,19],[-26,13],[-26.5,5],[-28,-8],[-22,-19],[-13,-23],[0,-27],[12,-24],[21,-19]],
 [[16,-4.5],[21,-4.5],[26.4,-4.5]],
 [[-17,5],[-21,6],[-26.5,5]],
 [[0,18],[.3,22],[2,27]],
];
function segment(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
 return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
}
export function outerTrail(x,z){
 let d=Infinity;
 for(const t of TRAILS)for(let i=1;i<t.length;i++)d=Math.min(d,segment(x,z,t[i-1],t[i]));
 return d;
}
export function regionAt(x,z){
 if(Math.max(Math.abs(x),Math.abs(z))<19.5)return REGIONS.core;
 if(z<-21&&Math.abs(x)<12)return REGIONS.arena;
 if(x>=20)return REGIONS.ruins;
 if(x<=-20)return REGIONS.woods;
 if(z>=19.5)return REGIONS.ridge;
 return z<0?REGIONS.arena:REGIONS.ridge;
}
function hill(x,z,a,b,rx,rz,height){
 return height*Math.exp(-(((x-a)/rx)**2+((z-b)/rz)**2));
}
export function outerHeight(x,z){
 const far=Math.max(Math.abs(x),Math.abs(z));
 if(far<=CORE_EDGE)return 0;
 const reveal=smooth(CORE_EDGE,24.5,far);
 const arena=Math.hypot(x,z+27);
 const land=hill(x,z,2,29,10,7,2.65)+hill(x,z,-32,-20,8,10,2.6)
   +hill(x,z,29,-20,8,9,2.45)-hill(x,z,28,12,5,8,.65)
   + .22*Math.sin(x*.29+z*.15)*Math.cos(z*.24);
 const apron=.18+Math.max(0,far-30)*.03;
 return reveal*mix(apron,land,smooth(4.8,8.2,arena));
}

export function createOverworld(renderer,H,obstacles){
 const chunks=new Map(), rng=createRng(29913);
 const chunk=(x,z)=>{
  const i=Math.floor((x+35.25)/12),j=Math.floor((z+35.25)/12),key=i+':'+j;
  if(!chunks.has(key))chunks.set(key,{b:blank(),x:i*12-29.25,z:j*12-29.25});
  return chunks.get(key).b;
 };
 const palettes={arena:'9a9676',ruins:'9b8aa4',woods:'719b65',ridge:'a3a762',core:'729b59'};
 const clay=color('cfaa76'), creek=color('779d9b');
 for(let i=0;i<47;i++)for(let j=0;j<47;j++){
  const x=-35.25+i*1.5,z=-35.25+j*1.5,mx=x+.75,mz=z+.75,edge=Math.max(Math.abs(mx),Math.abs(mz));
  if(edge<CORE_EDGE)continue;
  const land=regionAt(mx,mz), id=Object.keys(REGIONS).find(k=>REGIONS[k]===land);
  const soil=color(palettes[id]), d=outerTrail(mx,mz);
  const water=(mx>22&&mz>7&&mz<19)? .9*smooth(3.0,.7,Math.abs(mx-27-1.2*Math.sin(mz*.6))) :0;
  const road=Math.max(1-smooth(.8,2.2,d),1-smooth(4.1,5.3,Math.hypot(mx,mz+27)));
  const v=rng.rnd(.965,1.035),c=soil.map((h,k)=>v*mix(mix(mix(grass[k],h,smooth(20.25,23.5,edge)),creek[k],water),clay[k],road));
  const p=[x,H(x,z),z],q=[x+1.5,H(x+1.5,z),z],r=[x+1.5,H(x+1.5,z+1.5),z+1.5],s=[x,H(x,z+1.5),z+1.5];
  const b=chunk(mx,mz);tri(b,p,s,q,c);tri(b,q,s,r,c);
 }
 function rock(x,z,k=.8,hex='9c927b',block=false){
  const b=chunk(x,z),y=H(x,z);
  ellipsoid(b,x,y+.32*k,z,k,.55*k,.66*k,hex,rng.rnd(0,TAU),8,5);
  if(block)obstacles.push([x,z,k*.74,'outer-rock']);
 }
 function post(x,z,size,hex){
  const y=H(x,z),b=chunk(x,z);
  branch(b,[x,y,z],[x,y+size,z],.35,.26,'a49986',8);
  ellipsoid(b,x,y+size,z,.45,.16,.45,'c4b29b',0,8,5);
  crystal(b,x,y+size+.09,z,.33,hex);
  obstacles.push([x,z,.33,'outer-post']);
 }
 for(let i=0;i<125;i++){
  const x=rng.rnd(-34.5,34.5),z=rng.rnd(-34.5,34.5),edge=Math.max(Math.abs(x),Math.abs(z));
  if(edge<21.4||outerTrail(x,z)<2.15||Math.hypot(x,z+27)<5.6)continue;
  const b=chunk(x,z),y=H(x,z),k=rng.rnd(.65,1.32),region=regionAt(x,z);
  if(region===REGIONS.woods && i%3!==0){
   branch(b,[x,y,z],[x+.1,y+2.15*k,z],.26*k,.12*k,'896449',7);
   for(let l=0;l<3;l++){
    const a=l*TAU/3;ellipsoid(b,x+Math.sin(a)*.61*k,y+(2.35+l*.14)*k,z+Math.cos(a)*.63*k,
      .94*k,.83*k,.94*k,['53835d','6b9e64','8bae70'][l],a,9,6);
   }
   obstacles.push([x,z,.28*k,'outer-tree']);
  }else if(region===REGIONS.ridge&&i%3!==0){
   ellipsoid(b,x,y+.43*k,z,.18*k,.49*k,.19*k,'f1d7ae',0,8,5);
   ellipsoid(b,x,y+.94*k,z,.66*k,.26*k,.64*k,i%2?'c57854':'b585be',0,12,6);
   for(let n=0;n<4;n++){
    const a=n*TAU/4;
    ellipsoid(b,x+Math.cos(a)*.33*k,y+1.15*k,z+Math.sin(a)*.33*k,.09*k,.045*k,.09*k,'ffdf9c',a,6,4);
   }
  }else rock(x,z,k*.76,region===REGIONS.ruins?'a89ab2':'a59c84',i%4===0);
 }
 for(const [x,z,k,h] of [[24.1,-8,2.9,'bb96f0'],[28.5,-7.8,3.5,'b99bf0'],[29.8,-3,2.5,'ab87d5'],[26.8,-.5,2.4,'d1aff9'],
   [-24.1,2.6,1.7,'a6d292'],[-23.8,8.5,1.7,'a6d292'],[-2.2,-24,2.9,'e6a867'],[2.2,-24,2.9,'e6a867'],[-4.4,-27.2,1.8,'e6aa64'],[4.4,-27.2,1.8,'e6aa64'],
   [1.8,28.4,3.7,'ffc994'],[-1.8,27.3,1.6,'f2c391']])post(x,z,k,h);
 for(const [x,z,k] of [[-8,-31,2.7],[8,-32,2.9],[-6,-33,2],[5,-34,2.6],[29,-10,1.7],[31,-6,1.6]])rock(x,z,k,'a29489',true);
 // Rebuild the engraved arena ring at world position, following the actual slope.
 const ring=blank();
 for(let i=0;i<60;i++){
  const a=i*TAU/60,b=(i+1)*TAU/60;
  const at=(t,r)=>{const x=Math.sin(t)*r,z=-27+Math.cos(t)*r;return [x,H(x,z)+.035,z];};
  const c=color(i%5?'b79062':'e4c59b'),p=at(a,4.67),q=at(a,4.87),r=at(b,4.87),s=at(b,4.67);
  tri(ring,p,s,q,c);tri(ring,q,s,r,c);
 }
 const ringMesh=renderer.mesh(ring);
 const baked=[...chunks.values()].map(({b,x,z})=>({mesh:renderer.mesh(b),x,z}));
 return {
  draw(x,z){
   if(Math.hypot(x,z+27)<31)renderer.draw(ringMesh,identity,{});
   for(const c of baked)if(Math.hypot(x-c.x,z-c.z)<32) renderer.draw(c.mesh,identity,{});
  },
  vertexCount:baked.reduce((sum,c)=>sum+(c.mesh.count||0),ringMesh.count||0)
 };
}
const grass=color('729b59');
