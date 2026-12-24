import {aimEnemy,createWorldMeteor,targetable} from './abismo-world.mjs?v=116';
import {HORIZON_CENTER_HEIGHT} from './gravity-optics.js?v=vale-vivo3';
import { METEOR_IMPACT_AT, METEOR_LIFE, METEOR_CORE, METEOR_WAVE_MAX, METEOR_WAVE_SECONDS, meteorWaveRadius } from './nexus-meteor.js';
import { blank, ellipsoid } from './gl.js?v=vale-vivo2-fix1';
import { clamp, mat, smooth, TAU } from './math.js';
import { H } from './world.js?v=vale-vivo3';
import { sfx } from './audio.js';

export const NEXUS_SKILLS = {
  melee: { name: 'Soco', fullName: 'Combo de mãos livres', description: 'Toque para avançar os nove golpes; segure e solte para carregar. Acertos geram densidade.' },
  spell: { name: 'Abismo', fullName: 'Meteoro do Abismo', description: 'Puxa os objetos ao redor, monta um meteoro e o lança sobre o inimigo mirado.', cooldown: 8 },
  dash: { name: 'Órbita', fullName: 'Órbita: Buraco de Minhoca', description: 'Abre um atalho à frente. Toque de novo em até 2 s para voltar.', cooldown: 4 },
  exile: { name: 'Dobra', fullName: 'Dobra Gravitacional', description: 'Mantém projéteis hostis em órbita até você tocar em Devolver.', cooldown: 12 },
  ultimate: { name: 'Horizonte', fullName: 'Horizonte de Eventos', description: 'Ergue inimigos e faz todos girarem em órbita antes do colapso.', cooldown: 38 },
};
// Keep the casts' singularity mesh, not the retired substitute character.
export function createNexusEffectModel(renderer) {
  const geometry=blank();
  ellipsoid(geometry,0,0,0,1,1,1,'170620',0,18,12);
  const core=renderer.mesh(geometry);
  return {
    drawField(f,time) {
      const y=H(f.x,f.z), k=clamp(f.t/.35,0,1);
      const height=f.id==='ultimate'?3.55:f.id==='exile'?1.6:.80;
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
  const state={cd:{}, fields:[], density:0, castCount:0, targetId:null, portal:null, fold:null, bursts:[], reflected:[], lastTraversal:null,orbiting:new Set()};
  for(const id of Object.keys(NEXUS_SKILLS))state.cd[id]=0;
  const alive=()=>enemies.enemies.filter(e=>e.alive&&!e.doomHeld&&!(e.allyTime>0));
  const distance=(e,p)=>Math.hypot(e.x-p.x,e.z-p.z);
  const target=(p,max=10,allow=()=>true)=>alive().filter(e=>allow(e)&&distance(e,p)<max).sort((a,b)=>distance(a,p)-distance(b,p))[0];
  const meleeTarget=p=>alive().map(e=>[e,distance(e,p)]).filter(([,d])=>d<2.1)
    .sort((a,b)=>a[1]-b[1]).find(([e,d])=>meleeReachable(world,p,e,d))?.[0];
  const damage=(e,n,melee=false)=>{const stats=progression.getDerivedStats(); enemies.applyDamage(e,n*(melee ? (stats.meleeDamageMult ?? stats.damageMult) : stats.damageMult),{color:'#e3c1ff',directMelee:melee});};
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

  function heading(p,dir){
    const l=dir?Math.hypot(dir.ax,dir.az):0;
    return l>.1?[dir.ax/l,dir.az/l]:[Math.sin(p.rot),Math.cos(p.rot)];
  }
  function segmentDistance(x,z,ax,az,bx,bz){
    const dx=bx-ax,dz=bz-az, d=dx*dx+dz*dz;
    const t=d<.00001?0:clamp(((x-ax)*dx+(z-az)*dz)/d,0,1);
    return Math.hypot(x-ax-dx*t,z-az-dz*t);
  }
  function trace(p,ax,az,length,r=.29){
    return world.tracePath(p.x,p.z,ax,az,length,{radius:r,curY:p.y});
  }
  function go(p,x,z,ax,az){
    const elevation=Math.max(0,p.jump??0);
    const ground=world.groundHeight?.(x,z,H(x,z)+elevation+.04)??H(x,z);
    p.x=x;p.z=z;p.y=ground+elevation;p.vx=p.vz=0;
    p.rot=Math.atan2(ax,az);
    p.invuln=Math.max(p.invuln||0,.15);
  }
  function recastDash(p){
    const f=state.portal;if(!f||f.age<.11)return false;
    const dx=f.inX-p.x,dz=f.inZ-p.z,d=Math.hypot(dx,dz);
    if(d>.18){
      const path=trace(p,dx/d,dz/d,d);
      if(Math.hypot(path.x-f.inX,path.z-f.inZ)>.19||world.collide(f.inX,f.inZ,.29,f.inY)){
        notify('O caminho de volta está bloqueado.');return false;
      }
      const start={x:p.x,z:p.z};
      go(p,f.inX,f.inZ,dx/d,dz/d);
      state.lastTraversal={startX:start.x,startZ:start.z,endX:p.x,endZ:p.z,t:0};
    }
    state.portal=null;sfx.noise(.15,.09,1350);return true;
  }
  function redirect(p,dir){
    if(!state.fold?.captured.length)return false;
    const [x,z]=heading(p,dir),theta=Math.atan2(x,z), fold=state.fold;
    fold.captured.forEach((ball,i)=>{
      const spray=clamp((i-(fold.captured.length-1)/2)*.11,-.64,.64),a=theta+spray;
      const dx=x*.48+z*spray*.62,dz=z*.48-x*spray*.62,y=p.y+1.12;
      let lead=1;
      for(let s=1;s<=8;s++){
        if(world.collide(p.x+dx*s/8,p.z+dz*s/8,Math.max(.08,ball.r*.55),y)){lead=(s-1)/8;break;}
      }
      state.reflected.push({...ball,x:p.x+dx*lead,z:p.z+dz*lead,y, ax:Math.sin(a),az:Math.cos(a),base:Math.max(8,ball.damage)*1.2*fold.boost, life:1.18});
    });
    state.fold=null;p.rot=theta;sfx.tone(280,84,.23,'triangle',.12);
    notify('Dobra Gravitacional · Contra-ataque');return true;
  }
  function capture(pr,p,x0=pr.x,z0=pr.z){
    const f=state.fold;
    if(!f||!pr.active||pr.owner?.allyTime>0||pr.hostile===false)return false;
    const radius=pr.r??.25, dx=pr.x-x0,dz=pr.z-z0,len=dx*dx+dz*dz;
    const q=len?clamp(((p.x-x0)*dx+(p.z-z0)*dz)/len,0,1):1;
    const x=x0+q*dx,z=z0+q*dz,y=(pr.previousY??pr.y)+(pr.y-(pr.previousY??pr.y))*q;
    const dist=Math.hypot(x-p.x,z-p.z);
    if(Math.abs(y-(p.y+1))>1.65+radius*.55||dist>2.05+radius)return false;
    const dot=(pr.x-p.x)*(pr.vx??dx)+(pr.z-p.z)*(pr.vz??dz);
    if(dot>0&&q===0)return false;
    if(!len&&dot>0)return false;
    // Cannot capture around a wall, even if the projectile and Nexus are
    // inside the same planar radius. Sample the shortest sight segment.
    for(let i=1,N=Math.ceil(dist/.12);i<N;i++){
      const t=i/N;
      if(world.collide(p.x+(x-p.x)*t,p.z+(z-p.z)*t,.035,p.y+1+(y-p.y-1)*t))return false;
    }
    f.captured.push({x:pr.x,z:pr.z,y:pr.y,color:pr.color,r:radius,damage:pr.damage,kind:pr.kind,
      rotation:pr.rotation??0});
    pr.active=false;sfx.tone(175,420,.11,'sine',.1);return true;
  }
  function cast(id,p,dir,preferred){
    if(id==='dash'&&state.portal)return recastDash(p);
    if(id==='exile'&&state.fold)return redirect(p,dir);
    if(state.cd[id]>0||state.fields.some(f=>f.id==='ultimate'&&f.t<.75))return false;
    const e=id==='melee'?meleeTarget(p):id==='spell'?aimEnemy(enemies.enemies,p,preferred):target(p);
    if(id==='spell'&&!e){notify('Abismo precisa de um inimigo hostil próximo.');return false;}
    if(id==='spell'&&state.fields.some(f=>f.id==='spell'))return false;
    const scene=id==='spell'?createWorldMeteor({world,enemies,p,aim:e,ground:H}):null;
    if(id==='spell'&&!scene){notify('Abismo precisa de objetos próximos do alvo.');return false;}
    if(id==='melee'){
      state.cd.melee=.38;state.castCount++;
      if(e){p.rot=Math.atan2(e.x-p.x,e.z-p.z);damage(e,15,true);state.density=Math.min(100,state.density+8);sfx.playerHit();}
      return true;
    }
    const [ax,az]=heading(p,dir);
    const charged=state.density>=100, boost=charged?1.4:1;
    let dashEnd=null;
    if(id==='dash'){
      dashEnd=trace(p,ax,az,4);
      if(Math.hypot(dashEnd.x-p.x,dashEnd.z-p.z)<.25){notify('Sem espaço pra abrir a Órbita.');return false;}
    }
    state.density=charged?0:Math.min(100,state.density+20);
    if(id==='dash'){
      state.portal={inX:p.x,inZ:p.z,inY:p.y,outX:dashEnd.x,outZ:dashEnd.z,remaining:2,age:0};
      state.lastTraversal={startX:p.x,startZ:p.z,endX:dashEnd.x,endZ:dashEnd.z,t:0};
      go(p,dashEnd.x,dashEnd.z,ax,az);sfx.noise(.18,.10,1250);
    }else if(id==='exile'){
      state.fold={remaining:2.85,age:0,boost,captured:[]};
      p.rot=Math.atan2(ax,az);sfx.tone(92,312,.27,'triangle',.10);
      for(const pr of enemies.projectiles??[])capture(pr,p);
    }else if(id==='spell'){
      const field={id,scene,x:e.x,z:e.z,target:e,t:0,boost,life:Infinity,impactAt:Infinity,
        core:METEOR_CORE*(charged?1.12:1),radius:METEOR_WAVE_MAX*(charged?1.18:1),hit:new Set()};
      state.fields.push(field);
      p.rot=Math.atan2(e.x-p.x,e.z-p.z);
      sfx.tone(247,64,.31,'sine',.13);
    }else if(id==='ultimate'){
      state.fields.push({id,x:p.x,z:p.z,t:0,boost,life:4.5,radius:9*boost,pulse:0,victims:new Map()});
      sfx.tone(118,41,.65,'sine',.17);sfx.tone(302,181,.52,'triangle',.075,.08);
    }
    const stats=progression.getDerivedStats();
    state.cd[id]=NEXUS_SKILLS[id].cooldown*stats.cdMult*(id==='dash'?(stats.dodgeCooldownMult??1):1);
    state.castCount++;
    notify(NEXUS_SKILLS[id].fullName+(charged?' · Densidade crítica':''));return true;
  }
  function update(dt,p,active){
    for(const id of Object.keys(state.cd))state.cd[id]=Math.max(0,state.cd[id]-dt);
    state.targetId=active?(target(p)?.id??null):null;
    if(!active){clearTransient();return;}
    for(const b of state.bursts)b.t+=dt;
    state.bursts=state.bursts.filter(b=>b.t<b.life);
    if(state.portal){state.portal.remaining-=dt;state.portal.age+=dt;if(state.portal.remaining<=0)state.portal=null;}
    if(state.lastTraversal){state.lastTraversal.t+=dt;if(state.lastTraversal.t>.35)state.lastTraversal=null;}
    if(state.fold){
      const f=state.fold;f.remaining=Math.max(0,f.remaining-dt);f.age+=dt;
      if(f.remaining<=0&&!f.captured.length)state.fold=null;
      else{
        for(const pr of enemies.projectiles??[])capture(pr,p);
        f.captured.forEach((ball,i)=>{
         const theta=f.age*6+i*(TAU/Math.max(1,f.captured.length));
         const heavy=ball.kind==='titan-boulder', radius=(heavy?1.85:1.32)+.22*Math.floor(i/7);
         ball.x=p.x+radius*Math.sin(theta);ball.z=p.z+radius*Math.cos(theta);
         ball.y=p.y+(heavy?1.65:1.14)+.24*Math.sin(2*theta);
         ball.rotation+=dt*(heavy?1.75:3.25);
        });
      }
    }
    for(const bolt of state.reflected){
      bolt.life-=dt;bolt.rotation+=dt*6;const distance=dt*15, x=bolt.x+bolt.ax*distance,z=bolt.z+bolt.az*distance;
      const blocked=Math.ceil(distance/.07);
      let hitWall=false;
      for(let i=1;i<=blocked;i++){
        const d=distance*i/blocked;
        if(world.collide(bolt.x+bolt.ax*d,bolt.z+bolt.az*d,Math.max(.08,bolt.r*.55),bolt.y)){hitWall=true;break;}
      }
      if(hitWall){bolt.life=0;continue;}
      const hit=alive().filter(e=>Math.abs((e.y??H(e.x,e.z))+.9-bolt.y)<1.7&&segmentDistance(e.x,e.z,bolt.x,bolt.z,x,z)<(e.radius??.45)+bolt.r)
        .sort((a,b)=>distanceToBolt(a,bolt)-distanceToBolt(b,bolt))[0];
      if(hit){damage(hit,bolt.base);bolt.life=0;onImpact?.(hit.x,hit.z,1.05);}
      bolt.x=x;bolt.z=z;
    }
    state.reflected=state.reflected.filter(b=>b.life>0);
    // Unheld bodies settle under gravity, without disturbing grounded motion.
    for(const e of state.orbiting){
      if(e.gravityHeld||e.doomHeld)continue;
      e.gravityLift=Math.max(0,(e.gravityLift||0)-dt*5.5);
      if(e.gravityLift<=0)state.orbiting.delete(e);
    }
    for(const f of state.fields){
      const old=f.t;f.t+=dt;
      if(f.id==='spell'){
        const scene=f.scene;
        if(scene.phase==='forming'&&!targetable(scene.aim))scene.aim=aimEnemy(enemies.enemies,p,null)??scene.aim;
        const before=scene.phase;
        scene.step(dt);f.x=scene.x;f.z=scene.z;f.target=scene.aim;
        if(scene.phase==='failed'){f.life=f.t;notify('O Abismo não conseguiu compactar os objetos aqui.');continue;}
        if(scene.phase==='done'){f.life=f.t;continue;}
        if(scene.hit&&before!=='impact'){
          f.impactAt=f.t;f.floor=scene.hit[1];f.core=Math.max(f.core,scene.radius*.78);
          f.radius=Math.max(f.radius,scene.radius*1.39);
        }
        if(f.t>=f.impactAt && old<f.impactAt+METEOR_WAVE_SECONDS){
          const contact=old<f.impactAt;
          const far=meteorWaveRadius(f.t,f.radius,f.impactAt,f.core);
          const near=contact?0:meteorWaveRadius(old,f.radius,f.impactAt,f.core);
          const floor=f.floor??H(f.x,f.z);
          let trained=null;
          for(const e of alive()){
            const d=distance(e,f);
            if(f.hit.has(e)||(!(contact&&e===f.target&&scene.hitEnemy)&&(d>far+(e.radius??.35)||d<near-.10))||(e!==f.target&&Math.abs((e.y??H(e.x,e.z))-floor)>2.1))continue;
            if(d>f.core){
              const dx=(e.x-f.x)/d,dz=(e.z-f.z)/d,cut=Math.max(0,d-(e.radius??.35));
              if(world.tracePath(f.x,f.z,dx,dz,cut,{radius:.08,curY:floor+.3}).hitObstacle)continue;
            }
            f.hit.add(e);
            damage(e,(d<=f.core?42:26)*f.boost);
            if(e.kind==='training')trained=e;
            if(e.alive){e.stun=Math.max(e.stun||0,.28);push(e,e.x-f.x,e.z-f.z,d<=f.core?.76:.50);}
          }
          if(contact){
            onImpact?.(f.x,f.z,f.core,trained,'meteor');
          }else if(trained)onImpact?.(f.x,f.z,0,trained,'training-only');
        }
        continue;
      }
      const collapse=f.t>=f.life;
      if(collapse){
        state.bursts.push({x:f.x,y:H(f.x,f.z)+HORIZON_CENTER_HEIGHT,z:f.z,t:0,life:.95,radius:f.radius});
        onImpact?.(f.x,f.z,f.radius);sfx.tone(96,36,.50,'triangle',.13);sfx.noise(.37,.11,850);
      }
      for(const e of alive()){
        const d=distance(e,f);
        let orbit=f.victims.get(e);
        if(!orbit&&d>f.radius)continue;
        if(collapse){
          e.gravityHeld=false;
          damage(e,90*f.boost);
          if(e.alive){const a=d<.12?p.rot:Math.atan2(e.x-f.x,e.z-f.z);push(e,Math.sin(a)*6,Math.cos(a)*6,2.1);e.stun=Math.max(e.stun||0,.55);}
          continue;
        }
        if(!orbit){
          const floor=H(e.x,e.z);
          if(d>1&&world.tracePath(f.x,f.z,(e.x-f.x)/d,(e.z-f.z)/d,Math.max(0,d-(e.radius??.4)),{radius:.08,curY:floor+1.2}).hitObstacle)continue;
          orbit={angle:d>.07?Math.atan2(e.z-f.z,e.x-f.x):(e.id??0)*2.39996,age:0,r:d,tier:((e.id??0)%3)/3};
          f.victims.set(e,orbit);
          enemies.interrupt?.(e,.38);
          state.orbiting.add(e);
        }
        e.gravityHeld=true;e.stun=Math.max(e.stun||0,.14);
        orbit.age+=dt;
        const lift=smooth(0,.39,orbit.age);
        const spin=smooth(.1,.48,orbit.age);
        const spinSpeed=(e.isBoss?8.2:9.8)+orbit.tier*1.5;
        orbit.angle+=spinSpeed*dt*spin;
        const wantedR=(e.isBoss?3.34:2.28)+orbit.tier*.98;
        orbit.r+=(wantedR-orbit.r)*(1-Math.exp(-dt*3.8));
        const nx=f.x+Math.cos(orbit.angle)*orbit.r,nz=f.z+Math.sin(orbit.angle)*orbit.r;
        // Step along the high orbit but never phase through pillars.
        const dx=nx-e.x,dz=nz-e.z,len=Math.hypot(dx,dz);
        const elev=(2.12+orbit.tier*.74)*lift+.13*Math.sin(orbit.angle*1.65)*lift;
        e.gravityLift=elev;
        if(len>.012){
          const r=world.tracePath(e.x,e.z,dx/len,dz/len,Math.min(len,37*dt),{radius:Math.max(.19,(e.radius??.4)*.60),curY:H(e.x,e.z)+elev});
          if(Math.hypot(r.x-e.x,r.z-e.z)>.001){e.x=r.x;e.z=r.z;e.rot=Math.atan2(nx-f.x,nz-f.z)-.65;}
          else if(len<.14&&!world.collide(nx,nz,Math.max(.19,(e.radius??.4)*.60),H(nx,nz)+elev)){e.x=nx;e.z=nz;}
        }
      }
      if(collapse)for(const e of f.victims.keys())e.gravityHeld=false;
    }
    state.fields=state.fields.filter(f=>f.t<f.life);
  }
  const distanceToBolt=(e,b)=>Math.hypot(e.x-b.x,e.z-b.z);
  function clearTransient(){for(const e of state.orbiting){e.gravityHeld=false;e.gravityLift=0;}state.orbiting.clear();for(const f of state.fields)f.scene?.abort();state.fields=[];state.portal=null;state.fold=null;state.bursts=[];state.reflected=[];state.lastTraversal=null;}
  function reset(){for(const f of state.fields)f.scene?.abort({reset:true});clearTransient();world.clearMeteorCrater?.();state.density=0;state.castCount=0;state.targetId=null;for(const id of Object.keys(state.cd))state.cd[id]=0;}
  return {state,cast,update,reset,clearTransient,capture,meleeTarget,renderFX:t=>state.fields.filter(f=>f.id==='ultimate').forEach(f=>model.drawField(f,t))};
}
