import { blank, ellipsoid } from './gl.js';
import { clamp, mat, TAU } from './math.js';
import { H } from './world.js?v=029';
import { sfx } from './audio.js';

export const NEXUS_SKILLS = {
  melee: { name: 'Cajado', fullName: 'Golpe do Vazio', description: 'Encadeie três golpes: varrida, volta e pancada de cima.' },
  spell: { name: 'Abismo', fullName: 'Semente do Abismo', description: 'Atrai inimigos, machuca aos poucos e explode.', cooldown: 8 },
  dash: { name: 'Órbita', fullName: 'Órbita Gravitacional', description: 'Avança, arrasta os inimigos próximos e os repele.', cooldown: 4 },
  exile: { name: 'Massa', fullName: 'Massa Infinita', description: 'Prende e arremessa um alvo.', cooldown: 12 },
  ultimate: { name: 'Horizonte', fullName: 'Horizonte de Eventos', description: 'Atrai vários inimigos e detona a singularidade.', cooldown: 38 },
};
// Keep the casts' singularity mesh, not the retired substitute character.
export function createNexusEffectModel(renderer) {
  const geometry=blank();
  ellipsoid(geometry,0,0,0,1,1,1,'170620',0,18,12);
  const core=renderer.mesh(geometry);
  return {
    drawField(f,time) {
      const y=H(f.x,f.z), k=clamp(f.t/.35,0,1);
      const height=f.id==='ultimate'?2.65:f.id==='exile'?1.6:.80;
      const r=(f.id==='ultimate'?.73:f.id==='spell'?.35:.18)*k;
      renderer.draw(core,mat(f.x,y+height,f.z,time,r),{unlit:1});
    },
  };
}

// Nexus melee is horizontal for reach but cannot land between different floors
// or through solid scenery. Sample at strike height so a walkable slope does
// not act like a wall. This does not affect the targeting of spells.
function meleeReachable(world,p,e,d){
  if(Math.abs((e.y??H(e.x,e.z))-(p.y??H(p.x,p.z)))>1.25)return false;
  if(d<=.12)return true;
  const steps=Math.ceil(d/.10);
  const start=p.y??H(p.x,p.z),end=e.y??H(e.x,e.z);
  for(let i=1;i<steps;i++){
    const f=i/steps;
    if(world.collide(p.x+(e.x-p.x)*f,p.z+(e.z-p.z)*f,.035,start+(end-start)*f+.56))return false;
  }
  return true;
}

export function createNexus(world, enemies, progression, model, notify, onImpact) {
  const state={cd:{}, fields:[], density:0, castCount:0, targetId:null};
  for(const id of Object.keys(NEXUS_SKILLS))state.cd[id]=0;
  const alive=()=>enemies.enemies.filter(e=>e.alive&&!(e.allyTime>0));
  const distance=(e,p)=>Math.hypot(e.x-p.x,e.z-p.z);
  const target=(p,max=10)=>alive().filter(e=>distance(e,p)<max).sort((a,b)=>distance(a,p)-distance(b,p))[0];
  const meleeTarget=p=>alive().map(e=>[e,distance(e,p)]).filter(([,d])=>d<2.1)
    .sort((a,b)=>a[1]-b[1]).find(([e,d])=>meleeReachable(world,p,e,d))?.[0];
  const damage=(e,n,melee=false)=>{const stats=progression.getDerivedStats(); enemies.applyDamage(e,n*(melee ? (stats.meleeDamageMult ?? stats.damageMult) : stats.damageMult),{color:'#e3c1ff'});};
  const push=(e,x,z,amount)=>{
    const d=Math.hypot(x,z);if(d<.001)return;
    const length=Math.min(d,Math.abs(amount));
    if(length<.14){
      const nx=e.x+x/d*length,nz=e.z+z/d*length;
      if(!world.collide(nx,nz,e.radius,e.y)){e.x=nx;e.z=nz;}
      return;
    }
    const pos=world.tracePath(e.x,e.z,x/d,z/d,length,{radius:e.radius,curY:e.y});
    e.x=pos.x;e.z=pos.z;
  };
  function cast(id,p,dir,preferred){
    if(state.cd[id]>0||state.fields.some(f=>f.id==='ultimate'&&f.t<.75))return false;
    const e=id==='melee'?meleeTarget(p):id==='spell'&&preferred?.alive&&distance(preferred,p)<10?preferred:target(p);
    if(id==='exile'&&!e){notify('Aproxime-se de um alvo para usar Massa Infinita.');return false;}
    if(id==='melee'){
      state.cd.melee=.38;state.castCount++;
      if(e){p.rot=Math.atan2(e.x-p.x,e.z-p.z);damage(e,15,true);state.density=Math.min(100,state.density+8);sfx.playerHit();}
      return true;
    }
    const charged=state.density>=100, boost=charged?1.4:1;
    state.density=charged?0:Math.min(100,state.density+20);
    const a=e?Math.atan2(e.x-p.x,e.z-p.z):p.rot;
    const x=id==='ultimate'||id==='dash'?p.x:(e?.x??(p.x+Math.sin(a)*3));
    const z=id==='ultimate'||id==='dash'?p.z:(e?.z??(p.z+Math.cos(a)*3));
    const f={id,x,z,t:0,e,boost,life:{spell:4,dash:.34,exile:2.2,ultimate:4.5}[id],radius:({spell:5,dash:2.35,exile:.76,ultimate:9}[id])*boost,pulse:0};
    if(id==='dash'){
      const [ax,az] = dir?[dir.ax,dir.az]:[Math.sin(p.rot),Math.cos(p.rot)];
      const pos=world.tracePath(p.x,p.z,ax,az,4.8*boost,{radius:.29,curY:p.y});
      Object.assign(f,{startX:p.x,startZ:p.z,endX:pos.x,endZ:pos.z});p.rot=Math.atan2(ax,az);
    }else p.rot=a;
    state.fields.push(f);const stats=progression.getDerivedStats();
    state.cd[id]=NEXUS_SKILLS[id].cooldown*stats.cdMult*(id==='dash'?(stats.dodgeCooldownMult??1):1);
    state.castCount++;
    if(id==='spell')sfx.tone(247,64,.31,'sine',.13);
    if(id==='dash')sfx.noise(.16,.11,1550);
    if(id==='exile')sfx.tone(92,312,.27,'triangle',.10);
    if(id==='ultimate'){sfx.tone(118,41,.65,'sine',.17);sfx.tone(302,181,.52,'triangle',.075,.08);}
    notify(NEXUS_SKILLS[id].fullName+(charged?' · Densidade crítica':''));return true;
  }
  function update(dt,p,active){
    for(const id of Object.keys(state.cd))state.cd[id]=Math.max(0,state.cd[id]-dt);
    state.targetId=active?(target(p)?.id??null):null;
    for(const f of state.fields){
      const old=f.t;
      f.t+=dt;
      if(old<f.life&&f.t>=f.life){
        onImpact?.(f.x,f.z,f.id==='exile'?2.1:f.radius);
        sfx.tone(f.id==='ultimate'?96:160,36,f.id==='ultimate'?.50:.22,'triangle',.13);
        sfx.noise(f.id==='ultimate'?.37:.15,.11,850);
      }
      if(f.id==='dash'){
        const a=clamp(f.t/f.life,0,1), k=a*a*(3-2*a);p.x=f.x=f.startX+(f.endX-f.startX)*k;p.z=f.z=f.startZ+(f.endZ-f.startZ)*k;p.vx=p.vz=0;
      }
      if(f.id==='exile'&&f.e?.alive){f.x=f.e.x;f.z=f.e.z;}
      const tick=f.t>=f.pulse; if(tick)f.pulse+=.45;
      for(const e of alive()){
        const d=distance(e,f);
        if(f.id==='exile'?e!==f.e:d>f.radius)continue;
        e.stun=Math.max(e.stun,.17);
        if(f.id!=='exile')push(e,f.x-e.x,f.z-e.z,dt*(f.id==='ultimate'?7:4)*(1-d/f.radius));
        if(f.id==='spell'&&tick)damage(e,2.5*f.boost);
        if(f.t>=f.life&&e.alive){
          damage(e,({spell:31,dash:18,exile:48,ultimate:90}[f.id])*f.boost);
          if(e.alive){const a=d<.12?p.rot:Math.atan2(e.x-f.x,e.z-f.z);push(e,Math.sin(a)*6,Math.cos(a)*6,2.1);e.stun=Math.max(e.stun,.55);}
        }
      }
    }
    state.fields=state.fields.filter(f=>f.t<f.life);
  }
  function reset(){state.fields=[]; state.density=0; state.castCount=0; state.targetId=null; for(const id of Object.keys(state.cd))state.cd[id]=0;}
  return {state,cast,update,reset,meleeTarget,renderFX:t=>state.fields.forEach(f=>model.drawField(f,t))};
}
