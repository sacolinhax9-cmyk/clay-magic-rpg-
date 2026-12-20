import {smooth,clamp} from './spell.mjs?v=travamento-v5';

// One seal per blade. The radius leaves clearance for the widest part of its guard.
export const sealRadius=s=>Math.max(s.hero?3.15:s.final?.79:.61,s.width*3.48);
export function sealAt(s,t){
 const last=s.fire+.23;
 if(t<=s.open||t>=last)return null;
 const age=t-s.open, sweep=smooth(0,s.emerge-s.open,age);
 const collapse=smooth(s.fire+.055,last,t);
 const alpha=smooth(0,(s.emerge-s.open)*.74,age)*(1-collapse);
 const flare=t<s.fire?0:1-smooth(s.fire,s.fire+.12,t);
 return {p:s.origin,r:sealRadius(s)*(.26+.74*sweep),sweep,alpha,flare,
  spin:(s.id%2?1:-1)*age*(s.hero?1.35:2.15)+s.id*.73};
}


// Geometry is keyed to spell time, so pause, half speed and scrubbing agree.
const noise=i=>{const n=Math.sin(i*71.19+19.72)*47121.38;return n-Math.floor(n);};
const seeds=new Map();
function dustSeeds(id,count){
 let row=seeds.get(id);
 if(!row){row=[];seeds.set(id,row);}
 for(let i=row.length;i<count;i++){
  const key=id*211+i;
  row.push([noise(key+1),noise(key+73),noise(key+157)]);
 }
 return row;
}
export const dustEnd=s=>s.fire+(s.hero?.72:.43);
export function sealDust(s,t,quiet=false){
 const forming=t<s.emerge, start=forming?s.open:s.fire+.055, end=forming?s.emerge:dustEnd(s);
 if(t<=start||t>=end)return [];
 const progress=clamp((t-start)/(end-start)), count=s.hero?(quiet?42:96):(quiet?12:26);
 const spin=(s.id%2?1:-1)*(t-s.open)*(s.hero?1.35:2.15)+s.id*.73;
 const R=sealRadius(s), out=[], row=dustSeeds(s.id,count);
 for(let i=0;i<count;i++){
  const [b,c,d]=row[i];
  const u=clamp((progress-b*.18)/(1-b*.18)),e=smooth(0,1,u);
  const drift=forming?1-e:e, direction=(i%2?1:-1);
  const band=i%4===0?.70:1, angle=i*2.399963+spin+drift*direction*(.58+c*1.45)*(quiet?.45:1);
  const radius=R*(band+drift*(.28+d*(s.hero?.50:.88)));
  const depth=R*drift*(c-.5)*(quiet?.6:1.55);
  const alpha=forming?smooth(0,.20,u)*(1-smooth(.71,1,u)):
    smooth(0,.19,u)*(1-smooth(.38,1,u));
  if(alpha>.012)out.push({angle,radius,depth,alpha,size:R*(.013+.025*b),tone:i%7,
   arc:(forming?-1:1)*direction*(.016+d*.07),drift});
 }
 return out;
}
