import {TAU,clamp,smooth,IMPACT,launchDebris} from './geometry.mjs?v=cinema90';

const groundCoords=[
 [-3.0,-.6,2.2], [2.0,1.2,2.9], [-1.3,3.9,2.4], [3.6,-3.5,2.7], [-5.4,3.4,2.5], [5.3,4.7,2.1],
 [-1.2,-5.1,2.8], [7.3,-.5,2.1], [2.6,7.4,2.5], [-2.9,8.1,2.25], [7.6,7.5,1.8], [-5.9,-6.8,2.05],
 [2.8,-7.7,2.1], [-6.1,7.8,1.85]
];
export const slabs=groundCoords.map(([x,z,r],id)=>({x,z,r,id,start:2.50+Math.hypot(x,z)*.33+(id%3)*.29,
 vertices:Array.from({length:7},(_,j)=>{const a=TAU*j/7+id*.276, k=r*(.85+.15*Math.sin(j*3.57+id));return [Math.cos(a)*k,Math.sin(a)*k]})}));
export const uproots=[
 [-6.3,4.9,2.55],[-3.1,-3.4,2.4],[3.7,5.4,2.8],[6.3,2.8,2.22],[-4.1,7.7,2.65],
 [5.1,-5.3,2.72],[.4,-6.8,2.7],[8.4,-4.5,2.7],[-7.3,-5.6,2.3],
 [6.0,7.0,2.65],[1.3,9.3,2.65],[-8.5,7.4,2.9]
].map(([x,z,h],id)=>({x,z,h,r:.48+id%3*.08,id,start:3.75+Math.hypot(x,z)*.25+(id%4)*.18}));
const lerp=(a,b,t)=>a+(b-a)*t;

export const rooted = v => Math.hypot(v.x,v.z)>20;

export function catPose(v,t,tree=false){
 const d=Math.hypot(v.x,v.z), a=Math.atan2(v.z,v.x);
 const peel=smooth(v.start-.42,v.start+.56,t), v0=smooth(v.start,v.start+1.25,t);
 const span=Math.max(1,IMPACT-v.start), u=clamp((t-v.start)/span);
 const inward=smooth(.19,1,u), hold=smooth(IMPACT-.54,IMPACT-.10,t);
 const angle=a+u*u*(tree?5.4:4.5)+v0*.18;
 const radius=d*(1-(.60+.18*(v.id%7)/6)*inward);
 const height=v0*(tree?.94:.65)+inward*(4.1+.30*(v.id%7));
 const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
 const twist=(tree?1.6:1.23)*v0+(tree?.68:.84)*inward*Math.sin(v.id*3.15+u*8);
 if(t<=IMPACT)return {peel,x,z,y:height,angle,twist,spin:inward*v.id*1.31,alpha:1,hold};
 const age=t-IMPACT, launch=angle+Math.sin(v.id*1.95)*.62;
 const p=launchDebris({x,y:height,z},age,launch,5.5+(v.id%5)*1.25,1.6+(v.id%7)*.39,tree?.13:.37);
 return {...p,peel:1,angle:angle+p.air*(.91+.18*(v.id%3)),
 twist:lerp(twist,tree?1.48:.14,smooth(0,.65,p.settle)),
 spin:inward*v.id*1.31+2.2*p.air+.47*(1-Math.exp(-p.settle*3)),alpha:1,hold:0};
}
