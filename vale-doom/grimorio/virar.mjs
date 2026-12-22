import * as T from 'three';
import {pages,paintSheet} from './escrita.mjs?v=170';
export const LIMIT=pages.length-1;
const ease=(t)=>t*t*(3-2*t);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// Deform the approved torn geometry; no rectangular overlay or scaling of the spread.
function leafFrom(source,parent) {
 const group=source.clone(true);
 const pieces=[];
 group.traverse(m=>{
  if(!m.isMesh)return;
  m.geometry=m.geometry.clone();
  m.frustumCulled=false;
  m.material=m.material.clone();
  m.material.side=T.DoubleSide;
  const p=m.geometry.getAttribute('position'),n=m.geometry.getAttribute('normal');
  p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage);
  pieces.push({geometry:m.geometry,p,n,original:p.array.slice(),normals:n.array.slice()});
 });
 group.name='Folha articulada';
 parent.add(group);
 function fold(t,index) {
  const b=Math.PI*ease(t);
  const lift=Math.sin(b);
  const bend=.98*lift*lift;
  const side=Math.cos(Math.PI*t);
  // Lookup per column to keep animation work predictable on phones.
  const table=new Float32Array(257*3);
  for(let k=0;k<257;k++){
   const u=k/256;
   const c=bend*u*.5;
   table[3*k]=c;table[3*k+1]=c<.00001?1:Math.sin(c)/c;
   table[3*k+2]=bend*u;
  }
  for(const {geometry,p,n,original:o,normals:h} of pieces) {
   const a=p.array, nn=n.array;
   for(let i=0;i<a.length;i+=3){
    const x=o[i],y=o[i+1],z=o[i+2];
    const u=clamp(x/2.42,0,1),p3=3*Math.round(u*256);
    const lag=.14*(z/1.45)*lift*lift;
    const angle=b+lag+table[p3]-bend*.36;
    const radius=x*table[p3+1];
    const height=-.006*index*(1-t)*u+(.057+.012*index)*t*Math.min(1,x*4.5);
    const curl=.014*lift*Math.sin(z*13+u*21)*u**2;
    a[i]=radius*Math.cos(angle)+.0025*index*u*Math.sin(z*12+index)*side;
    a[i+1]=y+radius*Math.sin(angle)+height+curl;
    a[i+2]=z+.017*lift*u*Math.sin(u*Math.PI+z*1.4);
    const r=b+lag+table[p3+2]-bend*.36,c=Math.cos(r),s=Math.sin(r);
    nn[i]=h[i]*c-h[i+1]*s;
    nn[i+1]=h[i]*s+h[i+1]*c;
    nn[i+2]=h[i+2];
   }
   p.needsUpdate=true;n.needsUpdate=true;if(t===0||t===1)geometry.computeBoundingSphere();
  }
 }
 return {group,fold};
}

export async function mountTurns(g,{change,schedule,initial=0,print=true}){
 const nodes=g.parser.json.nodes;
 const get=(suffix)=>g.parser.getDependency('node',nodes.findIndex(n=>n.name==='Folha superior rasgada · '+suffix));
 const [left,right]=await Promise.all([get('-1'),get('1')]);
 if(!left?.parent||!right?.parent)throw Error('As folhas do livro não foram encontradas.');
 const restingRight=leafFrom(right,right.parent);
 const restingLeft=leafFrom(right,right.parent);
 const moving=leafFrom(right,right.parent);
 let count=clamp(initial,0,LIMIT),transition=null;
 const state=()=>({count,busy:!!transition});
 const announce=()=>change(state());
 function rest(l,r){
  right.visible=r===0;
  restingRight.group.visible=r>0;
  if(print)paintSheet(r===0?right:restingRight.group,pages[r][1]);
  if(r>0)restingRight.fold(0,r);
  left.visible=l===0;
  restingLeft.group.visible=l>0;
  if(print)paintSheet(l===0?left:restingLeft.group,pages[l][0]);
  if(l>0)restingLeft.fold(1,l-1);
 }
 rest(count,count);moving.group.visible=false;
 announce();
 return {
  turn(delta,now=performance.now()){
   if(delta!==-1&&delta!==1)return false;
   const next=count+delta;
   if(transition||next<0||next>LIMIT)return false;
   transition={from:count,to:next,start:now,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?180:880};
   rest(Math.min(count,next),Math.max(count,next));
   const index=Math.min(count,next);
   if(print)paintSheet(moving.group,pages[index][1],pages[index+1][0]);
   moving.group.visible=true;
   moving.fold(delta===1?0:1,Math.min(count,next));
   announce();schedule();return true;
  },
  step(now){
   if(!transition)return 0;
   const {from,to,start,duration}=transition;
   const progress=clamp((now-start)/duration,0,1);
   if(progress>=1){
    count=to;transition=null;moving.group.visible=false;rest(count,count);announce();
   }else moving.fold(to>from?progress:1-progress,Math.min(from,to));
   return transition? Math.max(.001,Math.sin(Math.PI*progress)):0;
  }
 };
}
