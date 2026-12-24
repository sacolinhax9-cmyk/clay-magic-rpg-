import { mat, smooth, clamp, TAU } from './math.js';
import { blank, discRing } from './gl.js?v=vale-vivo2-fix1';
import { animationTime,createOriginalScene } from './energia-original/scene.js?v=56';

export const ENERGY_SKILLS={
  melee:{name:'Soco',fullName:'Combo de mãos livres',description:'Nove golpes encadeados por toque. Segure e solte para carregar o punho direito.'},
  spell:{name:'Rajadas Arcanas', description:'Uma rajada vertical que acompanha o alvo marcado. Mais selos prolongam o feixe.',cooldown:7},
  dash:{name:'Esquiva', description:'Escape na direção do movimento.',cooldown:2.4},
  exile:{name:'Cerco Arcano', description:'Dois selos orbitam o alvo, restringem seus movimentos e cruzam os feixes por três segundos.',cooldown:11},
};
export const LANCE=[
  {clip:'Estocada',source:1.36,hit:.6,duration:.59,dmg:12,reach:2.72,width:.73},
  {clip:'Varredura',source:1.54,hit:.69,duration:.65,dmg:13,reach:2.68,width:1.42},
  {clip:'Ascensão',source:1.52,hit:.71,duration:.70,dmg:15,reach:2.55,width:.84},
  {clip:'Mergulho',source:1.92,hit:.96,duration:.96,dmg:21,reach:3.12,width:1.55},
];
const LANCE_RELEASE=LANCE.map(d=>d.hit/d.source*d.duration);
const CHARGE=1.05,CERCO_DURATION=3,CERCO_RADIUS=3.05,BEAM_RADIUS=.91,PORTAL_RADIUS=.56;
export const rajadaLevel=n=>{n=clamp(Math.trunc(n)||1,1,5);return {n,charge:1.02+.13*(n-1),hold:.60+.50*(n-1),radius:BEAM_RADIUS};};
const turn=(p,x,z)=>{p.rot=Math.atan2(x-p.x,z-p.z);};
const phase=(t,c,d)=>t<c?'conjuração':t<c+d?'rajada':'dissipação';
const floorAt=(world,x,z,y)=>world.groundHeight(x,z,y);
const spellName=(id)=>id==='energyRajada'?'Rajadas Arcanas':'Cerco Arcano';
export function beamAxes(f,t){
  const theta=.63+TAU*.46*Math.min(CHARGE+CERCO_DURATION,Math.max(0,t)),nx=Math.cos(theta),nz=Math.sin(theta);
  return [-1,1].map(sign=>({dx:-sign*nx,dz:-sign*nz,x:f.x+sign*CERCO_RADIUS*nx,z:f.z+sign*CERCO_RADIUS*nz,side:sign}));
}
function spanDist(e,a,extent){
  const x=e.x-a.x,z=e.z-a.z,u=clamp(x*a.dx+z*a.dz,0,extent);
  return Math.hypot(x-a.dx*u,z-a.dz*u);
}
export function createEnergyKit({world,enemies,sfx,onHit,onConjure,onDash,theme,blocked}){
  const state={cd:{melee:0,spell:0,dash:0,exile:0},targetId:null,level:1,hits:0,lanceHits:0,casts:{spell:0,exile:0,melee:0},phase:null};
  let action=null,fields=[],impact=null,fx=null,dodgeBuffer=0;
  const canFollow=e=>!!e?.alive&&!e.dying&&!(e.allyTime>0);
  function candidates(){return enemies().filter(canFollow);}
  function trackFields(player){
    for(const f of fields){
      const e=f.target;
      if(!e)continue;
      if(f.id==='energyRajada'&&f.t>=f.charge+f.active){f.target=null;continue;}
      // One capture per cast. Death/charm drops the lock instead of picking a new victim.
      if(!canFollow(e)||!enemies().includes(e)){f.target=null;continue;}
      f.x=e.x;f.z=e.z;
      const y=Number.isFinite(e.y)?e.y:f.y??player.y;
      f.y=floorAt(world,f.x,f.z,y);
    }
  }
  function containment(e){
    const f=fields.find(f=>f.cage&&f.target===e&&f.t<f.charge+f.active);
    return f&&canFollow(e)?f.cage:null;
  }
  function target(p,max,flank=false){
    let best=null, score=Infinity;
    for(const e of candidates()){
      const x=e.x-p.x,z=e.z-p.z,d=Math.hypot(x,z);
      if(d>max+(e.radius||0)||Math.abs(floorAt(world,e.x,e.z,p.y)-p.y)>3.5)continue;
      if(!flank&&d>2.6&&x*Math.sin(p.rot)+z*Math.cos(p.rot)<d*.03)continue;
      if(d>1&&world.tracePath(p.x,p.z,x/d,z/d,Math.max(0,d-(e.radius||.4)),{radius:.075,curY:p.y}).hitObstacle)continue;
      const s=d-(state.targetId===e.id?1.3:0);
      if(s<score){best=e;score=s;}
    }
    return best;
  }
  function cast(id,p,dir,stats,preferred=null){
    if(!(id in ENERGY_SKILLS)||state.cd[id]>0||blocked?.())return false;
    if(action&&id!=='dash')return false;
    if(id==='dash'){
      if(p.gaitAir)return false;
      const dx=dir?.ax??Math.sin(p.rot),dz=dir?.az??Math.cos(p.rot);
      if(action?.id==='energyLance'&&action.elapsed+.015<LANCE_RELEASE[action.step]){
        dodgeBuffer=.16;return false;
      }
      action={id:'energyDash',elapsed:0,duration:.22,dx,dz};
      p.rot=Math.atan2(dx,dz);p.invuln=Math.max(p.invuln,.275);p.vx=p.vz=0;
      state.cd.dash=ENERGY_SKILLS.dash.cooldown*(stats.cdMult??1);onDash?.();sfx?.noise?.(.14,.08,1680);
      return true;
    }
    if(p.gaitAir)return false;
    const e=preferred??target(p,id==='melee'?3.2:16,id==='melee');
    if(e)turn(p,e.x,e.z);
    const x=e?.x??p.x+5*Math.sin(p.rot),z=e?.z??p.z+5*Math.cos(p.rot);
    const y=floorAt(world,x,z,p.y);
    state.targetId=e?.id??null;
    state.casts[id]++;
    if(id==='melee'){
      action={id:'energyLance',step:0,elapsed:0,clip:LANCE[0].clip,sample:0,target:e};
      state.cd.melee=LANCE.reduce((s,d)=>s+d.duration,0);sfx?.tone?.(340,507,.09,'sine',.04);
    }else{
      const cfg=id==='spell'?rajadaLevel(state.level):{n:2,charge:CHARGE,hold:CERCO_DURATION,radius:PORTAL_RADIUS};
      const typed=id==='spell'?'energyRajada':'energyCerco';
      const f={...cfg,id:typed,x,y,z,t:0,hitAt:null,next:cfg.charge+(id==='spell'?.12:.115),damageMult:stats.damageMult??1,hitIds:new Set(),sparked:false,aimScale:e?.scale??1};
      if(canFollow(e)){
        f.target=e;
        if(id==='exile')f.cage={x,z,radius:2.60,mobility:e.isBoss?.69:.48};
      }
      f.active=cfg.hold+(id==='spell'?.12:0);
      f.end=cfg.charge+f.active+(id==='spell'?1.24+.075*(f.n-1):1.32);
      fields.push(f); if(fields.length>2)fields.shift();
      action={id:typed,clip:spellName(typed),elapsed:0,sample:0,field:f,duration:id==='spell'?f.charge+.12+f.hold+1.24:5.37};
      state.cd[id]=ENERGY_SKILLS[id].cooldown*(stats.cdMult??1);
      onConjure?.(id,cfg.n);sfx?.tone?.(150,620,.27,'triangle',.10);
    }
    return true;
  }
  function lanceDamage(p,stats,d){
    const ca=Math.cos(p.rot),sa=Math.sin(p.rot);
    for(const e of candidates()){
      const dx=e.x-p.x,dz=e.z-p.z,r=e.radius||.4,l=dx*sa+dz*ca,ac=Math.abs(dx*ca-dz*sa);
      if(l<-.21||l>d.reach+r||ac>d.width+r||Math.abs(p.y-floorAt(world,e.x,e.z,p.y))>3.1)continue;
      const len=Math.hypot(dx,dz);
      if(len>1&&world.tracePath(p.x,p.z,dx/len,dz/len,Math.max(0,len-r),{radius:.075,curY:p.y}).hitObstacle)continue;
      const dealt=onHit(e,d.dmg*(stats.meleeDamageMult??stats.damageMult??1),'melee','#c9f9ff');
      if(dealt>0)state.hits++;
    }
    state.lanceHits++;
    impact={x:p.x+sa*1.42,y:p.y+.96,z:p.z+ca*1.42,a:p.rot,step:action.step,t:0};
    sfx?.noise?.(.10,.045,2200+180*action.step);
  }
  let move;
  function update(dt,p,stats,isActive=true){
    for(const k of Object.keys(state.cd))state.cd[k]=Math.max(0,state.cd[k]-dt);
    if(!isActive)action=null;
    if(impact){impact.t+=dt;if(impact.t>.26)impact=null;}
    if(action){
      const before=action.elapsed;action.elapsed+=dt;
      if(action.id==='energyDash'){
        const d=4.15*(smooth(0,.22,action.elapsed)-smooth(0,.22,before));
        if(d>0)move={x:action.dx*d,z:action.dz*d};
        if(action.elapsed>=.22)action=null;
      }else if(action.id==='energyLance'){
        const cfg=LANCE[action.step];
        if(before<LANCE_RELEASE[action.step]&&action.elapsed>=LANCE_RELEASE[action.step])lanceDamage(p,stats,cfg);
        action.sample=clamp(action.elapsed/cfg.duration,0,1)*cfg.source;
        action.blend=smooth(0,.095,action.elapsed);
        dodgeBuffer=Math.max(0,dodgeBuffer-dt);
        if(dodgeBuffer>0&&action.elapsed>=LANCE_RELEASE[action.step]){dodgeBuffer=0;cast('dash',p,null,stats);}
        else if(action.elapsed>=cfg.duration){
          if(action.step<LANCE.length-1){
            const previous=cfg.clip,previousT=cfg.source;
            if(action.target?.alive&&Math.hypot(p.x-action.target.x,p.z-action.target.z)<3.8)turn(p,action.target.x,action.target.z);
            action={...action,step:action.step+1,elapsed:action.elapsed-cfg.duration,previous,previousT,blend:0,clip:LANCE[action.step+1].clip,sample:0};
          }else action=null;
        }
      }else{
        const f=action.field;
        action.sample=animationTime(action.elapsed,f.id==='energyRajada'?f.charge:0,f.hold);
        if(action.elapsed>=action.duration)action=null;
      }
    }
    trackFields(p);
    for(const f of fields){
      f.t+=dt;
      if(f.t<f.charge||f.t>f.charge+f.active)continue;
      if(!f.sparked){f.sparked=true;sfx?.tone?.(176,79,.24,'sawtooth',.07);}
      if(f.t+.001<f.next)continue;
      f.next+=.34;
      const a=f.id==='energyCerco'?beamAxes(f,f.t):null;
      const span=CERCO_RADIUS*smooth(f.charge,f.charge+.115,f.t);
      for(const e of candidates()){
        if(Math.abs(floorAt(world,e.x,e.z,p.y)-f.y)>3.35)continue;
        const r=(e.radius??.35)*.67;
        const hit=a?a.some(v=>spanDist(e,v,span)<=f.radius+r):Math.hypot(e.x-f.x,e.z-f.z)<=f.radius+r;
        if(!hit)continue;
        const first=!f.hitIds.has(e.id);
        const dealt=onHit(e,(a?6:9+f.n*.75)*f.damageMult,a?'exile':'spell',a?'#fbc4ff':'#b6f6ff',first);
        if(dealt>0){state.hits++;f.hitIds.add(e.id);f.hitAt??=f.t;}
      }
    }
    fields=fields.filter(f=>f.t<f.end);
    state.phase=fields.length?phase(fields.at(-1).t,fields.at(-1).charge,fields.at(-1).active):null;
  }
  return {
    state,cast,update,trackFields,containment,get action(){return action;},get busy(){return !!action;},
    get movementLocked(){return action?.id==='energyDash';},
    get holdsAim(){return !!action&&action.id!=='energyDash';},
    get tracking(){return fields.filter(f=>f.id==='energyCerco').map(f=>({targetId:f.target?.id??null,x:f.x,y:f.y,z:f.z,contained:!!f.target&&f.t<f.charge+f.active}));},
    takeMove(){const d=move;move=null;return d;},
    reset(){action=null;fields=[];impact=null;move=null;dodgeBuffer=0;state.phase=null;fx?.clear();},
    setFx(value){fx=value;},
    render(time,camera,hands){fx?.draw(fields,impact,camera,hands,action,theme?.());},
    hideVisuals(){fx?.clear();},
    get visualFrames(){return fx?.frames??0;},
    get fieldAge(){return fields.at(-1)?.t??null;},
  };
}

export async function createEnergyFX(renderer,{signal}={}){
 const {gl}=renderer, original=await createOriginalScene({signal});
 const burst=blank();discRing(burst,.90,1,'d8c1ff',20);
 const ringGpu=renderer.mesh(burst);
 return {
  clear:original.clear,
  get frames(){return original.frames;},
  draw(fields,hit,camera,hands,action,theme){
   original.render(fields,camera,hands,action,theme);
   if(!hit||theme===false)return;
   const blend=gl.isEnabled(gl.BLEND),depth=gl.getParameter(gl.DEPTH_WRITEMASK);
   const sf=gl.getParameter(gl.BLEND_SRC_RGB),df=gl.getParameter(gl.BLEND_DST_RGB);
   const sa=gl.getParameter(gl.BLEND_SRC_ALPHA),da=gl.getParameter(gl.BLEND_DST_ALPHA);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
   try{
    const a=hit.t/.26,zoom=.77+a*.85,b=hit.step===3?1.48:1;
    renderer.draw(ringGpu,mat(hit.x,hit.y-.33,hit.z,hit.a,zoom*b,1,zoom*.61*b),{tint:[.78,.95,1],tintAmt:.72,alpha:(1-a)*.69,glow:1.16});
   }finally{
    gl.depthMask(depth);gl.blendFuncSeparate(sf,df,sa,da);if(!blend)gl.disable(gl.BLEND);
   }
  },
 };
}
