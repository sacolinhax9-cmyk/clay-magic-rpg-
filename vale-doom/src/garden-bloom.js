import { blank, ellipsoid, discRing } from './gl.js?v=vale-vivo2-fix1';
import { clamp, mat, matTRS, mix, smooth, TAU } from './math.js';
import { H, WORLD_LIMIT } from './world.js?v=vale-vivo2-fix1';

const RISE=.96, EXIT=.58, MAX_GROUPS=6;
const q=(n)=>{const x=Math.sin(n*137.67+19.31)*431.87;return x-Math.floor(x);};

// Damped spring plus a low-amplitude wobble. Time is simulation time, not wall
// time, so the mushrooms stop moving when the player opens a menu.
export function jellyPose(age, time, seed, released=-1){
  if(age<0)return {size:0,squash:1,tilt:0,spread:1};
  const p=clamp(age/RISE,0,1);
  const rise=(1-Math.exp(-age*5.5)*Math.cos(age*9.85))*smooth(0,.24,age);
  const settle=Math.exp(-age*2.7)*Math.sin(age*15.8);
  const idle=(.056+q(seed)*.024)*Math.sin(time*3.8+seed*2.399);
  const out=released<0?1:1-smooth(.05,EXIT,released);
  let squash=1+.33*settle+idle;
  if(released>=0)squash+=Math.sin(released*21+seed)*Math.exp(-released*6)*.17;
  return {size:Math.max(0,rise)*out,squash:clamp(squash,.62,1.47),
    tilt:(.31*settle+idle*.84)*smooth(0,.4,p),
    spread:1+(released<0?0:.18*smooth(0,.35,released))};
}

export function createBloomLifecycle(max=MAX_GROUPS){
  const groups=new Map();
  let t=0;
  function update(dt,g,enemies){
    t+=dt;
    for(const e of enemies){
      if(!g||!e.alive||!g.caught?.has(e.id)||Math.hypot(e.x-g.x,e.z-g.z)>g.radius+.06)continue;
      const prev=groups.get(e.id);
      if(!prev){
        if(groups.size>=max)continue;
        groups.set(e.id,{id:e.id,seed:groups.size*2.77+.83,t:0,x:e.x,z:e.z,
          radius:clamp((e.radius||.4)+.82,1.04,2.37),released:-1,seen:true});
      }else if(prev.released<0){
        const a=1-Math.exp(-dt*15);
        prev.x=mix(prev.x,e.x,a);prev.z=mix(prev.z,e.z,a);prev.seen=true;
      }
    }
    for(const [id,g] of groups){
      g.t+=dt;
      if(g.released>=0||!g.seen)g.released=Math.max(0,g.released)+dt;
      g.seen=false;
      if(g.released>=EXIT)groups.delete(id);
    }
  }
  return {groups,update,reset(){groups.clear();t=0;},get time(){return t;}};
}

export function createGardenBloom(renderer,world,mobile){
  const life=createBloomLifecycle(mobile?4:MAX_GROUPS);
  const {draw,mesh,gl}=renderer;
  const part=f=>{const b=blank();f(b);return mesh(b);};
  const stem=part(b=>{
    ellipsoid(b,0,.29,0,.105,.326,.112,'f5c489',0,12,9,.012);
    ellipsoid(b,.009,.14,.013,.137,.102,.147,'d49a6a',0,10,6,.012);
  });
  const caps=[
    ['e47759','ffbd89','ffe5ae'],['ac69cc','f0a7d4','ffe2d9'],['d49455','ffd397','fff1ca'],
  ].map(([body,edge,dots])=>part(b=>{
    ellipsoid(b,0,.025,0,.327,.177,.305,body,0,22,13,.008);
    ellipsoid(b,0,-.043,0,.293,.081,.286,edge,0,20,9,.008);
    for(let i=0;i<9;i++){
      const a=i*2.399,d=.064+(i%4)*.047;
      const y=.028+.172*Math.sqrt(1-Math.min(.98,(d/.32)**2));
      ellipsoid(b,Math.cos(a)*d,y,Math.sin(a)*d,.026+(i%2)*.014,.009,.026+(i%2)*.015,dots,a,9,5,.007);
    }
  }));
  const pebble=part(b=>ellipsoid(b,0,0,0,1,.73,.86,'c18a5c',0,7,5,.018));
  const soil=part(b=>discRing(b,.78,1,'9d7654',20));
  const spore=part(b=>ellipsoid(b,0,0,0,1,1,1,'ffcf8c',0,7,5,.006));
  let count=0;
  function render(){
    count=0;
    for(const g of life.groups.values()){
      const total=mobile?6:8;
      const orientation=g.seed*.77;
      for(let i=0;i<total;i++){
        const seed=g.seed+i*1.73;
        const a=orientation+i*TAU/total+(q(seed+.5)-.5)*.145;
        const delay=.07*i+.052*q(seed+1);
        const age=g.t-delay, p=jellyPose(age,life.time,seed,g.released);
        if(p.size<.035)continue;
        const r=(g.radius+(q(seed+2)-.5)*.17)*p.spread;
        const x=clamp(g.x+Math.cos(a)*r,-WORLD_LIMIT+.25,WORLD_LIMIT-.25);
        const z=clamp(g.z+Math.sin(a)*r,-WORLD_LIMIT+.25,WORLD_LIMIT-.25);
        const ground=H(x,z);
        const y=world.groundHeight?.(x,z,ground+.1)??ground;
        const s=(.74+q(seed+3)*.55)*p.size;
        const bulk=1/Math.sqrt(p.squash), sw=p.tilt;
        const sr=1+(p.squash-1)*.54, source=.535*s*sr;
        const angle=a+(q(seed+5)-.5)*.28;
        const side=source*sw*.32;
        draw(stem,matTRS(x,y-.043*(1-p.size),z,-sw*.72,angle,sw*.36,s*bulk,s*sr,s*bulk));
        const shell=caps[Math.floor(q(seed+4)*caps.length)];
        draw(shell,matTRS(x+Math.cos(angle)*side,y+source,z+Math.sin(angle)*side,
          -sw*.63,angle,sw*1.19,s*bulk,s*p.squash,s*bulk),{jelly:1,glow:.085});
        count++;
        if(age<.64){
          const kick=smooth(0,.2,age)*(1-smooth(.33,.64,age));
          draw(soil,mat(x,y+.02,z,angle,(.18+kick*.23)*s),{glow:0});
          for(let j=0;j<(mobile?2:4);j++){
            const dir=a+j*2.399+seed, d=.11+age*(.31+.17*q(j+seed));
            const bit=.051*kick*(.8+q(seed+j)*.28);
            if(bit>.006)draw(pebble,matTRS(x+Math.cos(dir)*d,y+kick*(.11+.18*q(j+seed)),z+Math.sin(dir)*d,
              age*7,dir,age*6,bit,bit,bit));
          }
        }
        if(g.released>=0){
          const end=1-smooth(.07,EXIT,g.released);
          if(end>.03)draw(spore,mat(x,y+source+.28+g.released*.75,z,angle,.067*end),{glow:.8*end});
        }
      }
    }
  }
  return {update:life.update,render,reset:life.reset,get count(){return count;},get groups(){return life.groups.size;}};
}
