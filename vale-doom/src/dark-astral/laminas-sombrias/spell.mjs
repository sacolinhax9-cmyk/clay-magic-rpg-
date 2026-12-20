export const PI=Math.PI,TAU=2*PI;
export const clamp=(t,l=0,h=1)=>Math.max(l,Math.min(h,t));
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const mix=(a,b,t)=>a+(b-a)*t;
export const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s);
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
export const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const hash=x=>{const q=Math.sin(x*127.1+311.7)*43758.5453123;return q-Math.floor(q)};
const vecMix=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
export const WAVES=[.1,.82,1.54];
export const FINISH=2.91, PIN_SECONDS=5;
export const HERO_IMPACT=FINISH+.30+.31+.13+.59;
export const DURATION=HERO_IMPACT+PIN_SECONDS+.68;
export const CASTER=[-3.1,0,2.65];
const origins=[[1.15,0,-1.95],[3.52,0,-.1],[.64,0,1.86]];
export function targetsAt(t,moving=false,plan=null){
 const pin=plan?pinAt(t,plan):null;
 return origins.map(([x,y,z],id)=>{
  const held=plan && id===0 ? clamp(t-HERO_IMPACT,0,PIN_SECONDS):0;
  const p=moving?Math.max(0,t-held):0;
  return {id,x:x+(moving?Math.sin(p*2.15+id*.96)*(.72+.13*id)-Math.sin(id*.96)*(.72+.13*id):0),y,
   z:z+(moving?Math.sin(p*2.8+id)*.59-Math.sin(id)*.59:0),r:id===0?.82:.59,h:id===0?2.17:1.41,boss:id===0,
   pinned:pin?.target===id};
 });
}
export function buildSpell(moving=false){
 const plan=[];
 for(let w=0;w<4;w++){
  const hero=w===3,N=hero?1:8;
  for(let j=0;j<N;j++){
   const target=hero?0:j%3, tracked=hero||j<3;
   const delay=j*.031, open=hero?FINISH:WAVES[w]+delay;
   const emerge=open+(hero?.30:.135), ready=emerge+(hero?.31:.145);
   const fire=ready+(hero?.13:.10),hit=hero?HERO_IMPACT:fire+.235+hash(j+91+w*17)*.06;
   const r=hash(w*31+j+.4),b=hash(w*23+j+4),a=j*2.399963+w*.54;
   const lock=targetsAt(hit,moving)[target];
   const impact=tracked?[lock.x,hero?1.06:lock.h*(.4+r*.22),lock.z]:
    [lock.x+Math.cos(a)*(.46+1.52*r),.07,lock.z+Math.sin(a)*(.46+1.52*r)];
   let origin;
   if(hero)origin=[impact[0],7.4,impact[2]];
   else if(w===0){
    const theta=(j/7-.5)*2.05,layer=j%2;
    origin=[CASTER[0]+Math.sin(theta)*(2.9+layer*.18)-.52,1.83+Math.cos(theta)*1.28+layer*.60,CASTER[2]+.82+Math.cos(theta)*(.76+.28*layer)];
   }else{
    const fromSky=w===2,d=fromSky?1.05+r*2.85:2.32+r*1.15;
    const side=fromSky?a:(w*.54+(j%2===0?0:PI)+j*.16);
    origin=[impact[0]+Math.cos(side)*d,(fromSky?4.95:1.66)+b*(fromSky?2.05:1.34),impact[2]+Math.sin(side)*d];
   }
   const aim=hero?[0,-1,0]:norm(sub(impact,origin));
   const length=hero?4.25:1.25+r*.45,width=hero?.41:.125+r*.038;
   const start=add(origin,mul(aim,length*.55));
   plan.push({id:plan.length,w,open,emerge,ready,fire,hit,aim,start,origin,impact,length,width,hero,final:hero,r,target,landed:tracked,
    release:hero?hit+PIN_SECONDS:hit+.66,
    damage:tracked?(hero?48:11):0,breaksShell:hero});
  }
 }
 return plan;
}
export function pinAt(t,plan){
 const hero=plan.find(s=>s.hero);
 if(!hero||!hero.landed||t<hero.hit||t>=hero.release)return null;
 return {target:hero.target,remaining:hero.release-t};
}
export function bladeRoll(s,t){
 if(!s.hero||t<=s.fire)return 0;
 const k=clamp((t-s.fire)/(s.hit-s.fire));
 return 2*TAU*k;
}
export function flight(s,t){
 const k=clamp((t-s.fire)/(s.hit-s.fire));
 if(k===0)return s.start;
 const easing=k*k*(1.85-.85*k);
 const p=vecMix(s.start,s.impact,easing);
 if(!s.final)p[1]+=Math.sin(k*PI)*.17;
 return p;
}
export function phaseAt(t,plan){
 if(t<=0)return 0;
 if(t<WAVES[1])return 1;
 if(t<FINISH)return 2;
 const hero=plan.find(s=>s.hero);
 if(t<hero.hit)return 3;
 if(t<hero.release)return 4;
 return 5;
}
export function resultsAt(t,plan){
 const hit=[0,0,0],hp=[344,217,217];let impacts=0,shell=true,cracks=0;
 for(const s of plan)if(s.hit<=t){
  impacts++;
  if(s.landed){hit[s.target]++;const damage=s.damage+(s.final&&s.target===0?cracks*12:0);hp[s.target]=Math.max(0,hp[s.target]-damage);if(s.w===2&&s.target===0)cracks++;}
  if(s.breaksShell)shell=false;
 }
 return {hp,hit,impacts,shell};
}
