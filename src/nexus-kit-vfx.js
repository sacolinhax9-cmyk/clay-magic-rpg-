import {createTitanBoulderMesh} from './titan-arena-fx.js';
import { blank, ellipsoid, tri } from './gl.js?v=035';
import { clamp, color, mat, matTRS, smooth } from './math.js';
import { METEOR_IMPACT_AT, METEOR_LIFE, METEOR_CORE, METEOR_WAVE_SECONDS, METEOR_WAVE_MAX, meteorWaveRadius } from './nexus-meteor.js';

const VIOLET = [.67,.36,1], LILAC = [.86,.68,1], AMBER = [1,.5,.22], TEAL = [.28,.95,1];
const TAU = Math.PI*2;

export function createNexusKitFX(renderer,H,world) {
  const stone = blank(), spark = blank(), orb = blank(), flameData = blank();
  // Clay-like asymmetric crust, with narrow hot strips recessed into selected facet seams.
  const bands = [[-.99,.26],[-.76,.71],[-.31,.98],[.22,1],[.67,.76],[.98,.25]];
  const cols = 11, shape = [];
  const crust = ['322127','463036','30252b','57363a','614047','3f2e3c'];
  const glowColors = ['ff7730','bd301b','ffb45b'];
  for(let j=0;j<bands.length;j++){
    const [h,base]=bands[j], row=[];
    for(let i=0;i<cols;i++){
      const angle=TAU*i/cols+j*.19, grit=.88+.09*Math.sin(i*4.63+j*2.9)+.053*Math.cos(i*2.07+j);
      row.push([Math.cos(angle)*base*grit+j*.045-.11,h+.05*Math.sin(i*3.71+j),Math.sin(angle)*base*grit*.84+j*.025-.0625]);
    }
    shape.push(row);
  }
  const toward=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
  for (let j=0;j<shape.length-1;j++) for(let i=0;i<cols;i++){
    const k=(i+1)%cols, a=shape[j][i],b=shape[j][k],c=shape[j+1][i],d=shape[j+1][k];
    const skin=color(crust[(i*3+j*5+i*j)%crust.length]);
    if ((i*3+j*2)%7<2) {
      const e=toward(a,b,.08), g=toward(c,d,.05);
      const heat=color(glowColors[(i+j)%glowColors.length]);
      tri(stone,a,c,e,heat);tri(stone,e,c,g,heat);
      tri(stone,e,g,b,skin);tri(stone,b,g,d,skin);
    } else {tri(stone,a,c,b,skin);tri(stone,b,c,d,skin);}
  }
  for(let i=0;i<cols;i++){
    const k=(i+1)%cols,last=shape.length-1;
    tri(stone,[0,-1.025,0],shape[0][i],shape[0][k],color('392326'));
    tri(stone,[.14,1.03,.06],shape[last][k],shape[last][i],color('6c3c33'));
  }
  // A pinched, curved volumetric flame, open silhouette at both ends, no sprite fallback.
  const tongue=[[0,.64,0],[.27,.96,.04],[.61,.73,.19],[.93,.37,.34],[1.33,.045,.52]];
  for(let i=0;i<tongue.length-1;i++)for(let j=0;j<7;j++){
    const at=(k,m)=>{const [h,r,x]=tongue[k],a=TAU*m/7+k*.19;return[x+Math.cos(a)*r,h,Math.sin(a)*r*.7];};
    const a=at(i,j),b=at(i,j+1),c=at(i+1,j),d=at(i+1,j+1), white=[1,1,1];
    tri(flameData,a,c,b,white);tri(flameData,b,c,d,white);
  }
  ellipsoid(spark,0,0,0,.65,1,.65,'ffffff',0,5,3);
  ellipsoid(orb,0,0,0,1,1,1,'ffffff',0,8,5);
  const body = renderer.mesh(stone), ember = renderer.mesh(spark), bolt = renderer.mesh(orb), flame = renderer.mesh(flameData);
  let titanRock;
  function payload(b,time){
    const rock=titanRock??=createTitanBoulderMesh(renderer);
    const scale=.86;
    renderer.draw(rock,mat(b.x,b.y,b.z,b.rotation??time,scale,scale,scale),{spec:.38,glow:.12});
  }
  const compact = (globalThis.innerWidth ?? 900) < 670;
  const circle = world.groundRingMesh;
  const tint = (c,alpha,glow) => ({tint:c,tintAmt:1,alpha,glow});
  function ring(x,y,z,r,c,alpha,glow=.58,yaw=0,steep=0) {
    if (r > .001 && alpha > .015) renderer.draw(circle,matTRS(x,y,z,steep,yaw,0,r,1,r),tint(c,alpha,glow));
  }
  function light(mesh,x,y,z,r,c,a,stretch=1) {
    if (r > .001 && a > .015) renderer.draw(mesh,mat(x,y,z,0,r,r*stretch,r),tint(c,a,.8));
  }
  function meteor(f) {
    const impactAt = f.impactAt ?? METEOR_IMPACT_AT, life = f.life ?? METEOR_LIFE;
    const { x, z } = f, t = f.t ?? 0, r = f.radius ?? METEOR_WAVE_MAX, core = f.core ?? METEOR_CORE;
    if (t < 0 || t >= life || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const y = f.floor??H(x,z), scale = clamp(core,.85,2.12);
    const copper=[1,.21,.055], yellow=[1,.72,.26];
    if (t < impactAt) {
      const p = clamp(t/Math.max(.001,impactAt),0,1), flight = 1-p*p;
      const bx=x,bz=z,by=Math.max(y+2.16,(f.headY??y+1.6)+.32)+flight*12.8;
      for(let i=0;i<4;i++){
        const a=i*TAU/4+p*2.4,d=core*(1.5-.5*p);
        light(ember,x+Math.cos(a)*d,y+.22,z+Math.sin(a)*d,.12,yellow,.5+.47*p,2.2);
      }
      ring(x,y+.10,z,r,copper,.43+.22*p,.72);
      ring(x,y+.119,z,core*(.6+.4*p),yellow,.56+.34*p,.94);
      renderer.draw(body,matTRS(bx,by,bz,.92*Math.sin(TAU*p),.55+p*TAU*1.6,-.67*Math.cos(TAU*p),scale,scale,scale),{glow:.10});
      for (let i=0,n=compact?5:7;i<n;i++) {
        const phase=i*TAU/n+p*12, breath=Math.sin(i*3.01+p*26);
        const fx=bx+Math.cos(phase)*scale*.79, fz=bz+Math.sin(phase)*scale*.71;
        const fsize=1.1+.16*breath;
        renderer.draw(flame,matTRS(fx,by-.88+.28*breath,fz,-.44*Math.sin(phase),-phase,-.30+.32*Math.cos(phase),fsize,2.55+.39*breath,fsize),tint(i%3===0?yellow:copper,.76,.92));
      }
      for (let i=0,n=compact?6:11;i<n;i++) {
        const q=(i+1)/n, phase=i*2.399+p*(13+q*3), drift=.52+q*.95;
        const px=bx+Math.cos(phase)*drift, pz=bz+Math.sin(phase)*drift;
        const py=by+1.73+q*5.43+.25*Math.sin(p*23+i);
        light(ember,px,py,pz,(.30-.21*q)*scale,i%3?AMBER:yellow,.98-q*.53,1.65+q);
      }
      return;
    }
    const age=t-impactAt, wave=clamp(age/METEOR_WAVE_SECONDS,0,1);
    const radius=meteorWaveRadius(t,r,impactAt,core);
    const fade=1-smooth(.12,METEOR_WAVE_SECONDS+.12,age);
    const flash=1-smooth(0,.22,age);
    ring(x,y+.21,z,core*(1+.13*wave),[1,.94,.73],flash,1.4);
    ring(x,y+.14,z,radius,yellow,.94*fade,.95);
    ring(x,y+.19,z,radius*.94,copper,.9*fade,.88);
    ring(x,y+.1,z,radius*.76,AMBER,.38*fade,.6);
    const breakup=clamp(age/Math.max(.001,life-impactAt),0,1);
    const hot=1-smooth(.08,.65,breakup);
    if(hot>.02)light(bolt,x,y+.49,z,Math.max(.01,scale*hot*.8),yellow,.62*hot,1.04);
    for (let i=0,n=compact?6:11;i<n;i++) {
      const theta = TAU*i/n+i*.28, d = core*.52 + radius*wave*(.25+(i%3)*.22);
      const dx=x+Math.cos(theta)*d,dz=z+Math.sin(theta)*d;
      const lift=.2+Math.sin(Math.PI*Math.min(1,breakup*1.32))*scale*(.68+(i%4)*.37);
      light(ember,dx,H(dx,dz)+lift,dz,scale*(1-breakup)*.26,i%2?yellow:copper,.97*(1-breakup),1.26);
    }
  }
  function portalAt(x,z,time,expiry,base,accent,reverse) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const y=H(x,z), pulse=.5+.5*Math.sin(time*5), a=smooth(0,.28,expiry), yaw=time*.7*reverse;
    const r=1.38+.06*pulse;
    ring(x,y+.085,z,r,base,.84*a);
    ring(x,y+.118,z,r*.69,accent,.46*a);
    ring(x,y+.9,z,r*.71,accent,.65*a,.81,yaw,Math.PI*.5);
    for(let i=0;i<3;i++) {
      const p=(time*.83*reverse+i/3)*TAU;
      light(ember,x+Math.cos(p)*r*.87,y+.19+.16*Math.sin(p*2),z+Math.sin(p)*r*.87,.082+(.035*pulse),accent,.85*a,2.3);
    }
  }
  function gravityDebris(f) {
    const enter=smooth(.04,.43,f.t), tail=1-smooth(f.life-.28,f.life,f.t);

    const grains=compact?11:19;
    // Condense a seed before release and again just before the damage event.
    const seed=(1-smooth(.41,.55,f.t))*smooth(0,.4,f.t)+smooth(f.life-.32,f.life,f.t);
    if(seed>.01){
      light(bolt,f.x,H(f.x,f.z)+3.55,f.z,.23*seed,[1,.79,.49],seed);
      ring(f.x,H(f.x,f.z)+3.55,f.z,.12+.64*(1-seed),LILAC,.85*seed,1,f.t*4,.62);
    }
    // These are loose pieces of argila and plant fragments, never colliders
    // or quest objects; their animation unwinds without changing the map.
    if(enter*tail<.025)return;
    for(let i=0;i<grains;i++){
      const seed=i*.61803398875, cycle=(f.t*(.39+(i%4)*.065)+seed)%1;
      const a=seed*TAU+cycle*(7.9+i%3)+f.t*3.6;
      const radius=(.88-cycle*.62)*f.radius;
      const x=f.x+Math.cos(a)*radius,z=f.z+Math.sin(a)*radius;
      const y=H(x,z)+.11+3.50*cycle**1.78;
      const fade=enter*tail*smooth(0,.12,cycle)*(1-smooth(.71,.97,cycle));
      const c=i%5===0?[.40,.71,.33]:i%3?[.58,.39,.27]:[.89,.63,.31];
      light(ember,x,y,z,(i%3===0?.115:.075)*(1-.42*cycle),c,fade,.8+i%3*.26);
    }
  }
  function horizonBurst(b) {
    const k=clamp(b.t/b.life,0,1), rapid=1-(1-k)**2.3, fade=(1-k)**1.55;
    if(fade<.014)return;
    const {x,y,z,radius}=b,ground=H(x,z);
    // Volumetric center flash, a shock front around the source, and its
    // slower reflection on the ground. Visual only, not additional hits.
    const flash=1-smooth(0,.27,k), edge=radius*rapid;
    if(flash>.02){
      light(bolt,x,y,z,.42+1.46*k,[1,.91,.75],flash*.76);
      light(bolt,x,y,z,.68+2.11*k,VIOLET,flash*.36);
    }
    ring(x,y,z,.26+edge,[1,.77,.47],fade*.88,1.05,k*1.3);
    ring(x,y+.13,z,.12+edge*.82,LILAC,fade*.67,.96,1.2,k*.35);
    ring(x,ground+.19,z,.34+edge*.97,VIOLET,fade*.74,1.05);
    const count=compact?32:60;
    for(let i=0;i<count;i++){
      // Equal-area latitude and golden-angle azimuth cover the entire sphere;
      // several speed bands avoid all debris appearing as one hollow shell.
      const j=(i+.5)/count, h=1-2*j, cross=Math.sqrt(Math.max(0,1-h*h));
      const a=2.39996323*i+.46*(1-rapid), c=Math.cos(a), s=Math.sin(a);
      const speed=.53+.45*((i*0.61803399)%1), run=(.22+edge*.90*speed);
      const px=x+c*cross*run,pz=z+s*cross*run;
      const py=Math.max(H(px,pz)+.09,y+h*run*.85-k*k*1.28);
      const tint=i%5===0?[1,.92,.71]:i%3===0?TEAL:i%2?LILAC:AMBER;
      const size=(i%7===0?.235:.125)*(1-.55*k);
      light(ember,px,py,pz,size,tint,fade*(i%7===0?.99:.83),1.35+(i%3)*.47);
    }
  }
  function draw(state,player,time=0) {
    if(!state) return;
    for(const burst of state.bursts??[])horizonBurst(burst);
    for(const field of state.fields ?? []) { if(field.id==='spell') meteor(field); else if(field.id==='ultimate') gravityDebris(field); }
    // One traversal exists both on entry and after the portal has closed.
    const trip=state.lastTraversal;
    if(trip){
      const t=clamp(trip.t/.35,0,1);
      for(let i=0;i<7;i++){
        const u=clamp(t*1.55-i*.09,0,1),s=Math.sin(Math.PI*u);
        const x=trip.startX+(trip.endX-trip.startX)*u,z=trip.startZ+(trip.endZ-trip.startZ)*u;
        light(ember,x,H(x,z)+.8+.31*s,z,.115*s,i%2?TEAL:LILAC,.85*s,2.1);
      }
      for(const [x,z,c] of [[trip.startX,trip.startZ,VIOLET],[trip.endX,trip.endZ,TEAL]]){
        ring(x,H(x,z)+.91,z,1.1-.56*t,c,1-t,1,Math.atan2(trip.endX-trip.startX,trip.endZ-trip.startZ),Math.PI/2);
      }
    }
    const portal=state.portal;
    if(portal?.remaining>0) {
      portalAt(portal.inX,portal.inZ,time,portal.remaining,VIOLET,LILAC,1);
      portalAt(portal.outX,portal.outZ,time,portal.remaining,TEAL,LILAC,-1);
    }
    const fold=state.fold;
    if(fold && player) {
      const {x,z}=player, floor=H(x,z), p=.5+.5*Math.cos(time*8);
      const a=fold.captured?.length?1:smooth(0,.18,fold.remaining);
      ring(x,floor+.12,z,1.26+p*.08,VIOLET,.78*a);
      ring(x,floor+.73,z,1.37,LILAC,.54*a,.68,time*.55,.4);
      ring(x,floor+.77,z,1.32,VIOLET,.43*a,.64,-time*.44,-.39);
      const captured=fold.captured ?? [];
      for(let i=0;i<captured.length;i++){
        const b=captured[i];
        if(Number.isFinite(b.x) && Number.isFinite(b.z)){
          const age=fold.age-(b.caughtAt??0);
          if(i<6&&age<.42){
            const u=age/.42;
            ring(b.x,b.y,b.z,(b.kind==='titan-boulder'?1.15:.40)+.28*u,TEAL,1-u,.92,time,.76);
            light(ember,b.x,b.y+.22,b.z,.13*(1-u),TEAL,.93,2.3);
          }
          if(b.kind==='titan-boulder')payload(b,time);
          else light(bolt,b.x,b.y ?? H(b.x,b.z)+.7,b.z,Math.max(.115,b.r*.78)+p*.025,b.color??LILAC,.94);
        }
      }
    }
    const reflected=state.reflected ?? [];
    for(let i=0;i<reflected.length;i++){
      const b=reflected[i];
      if(Number.isFinite(b.x) && Number.isFinite(b.z)){
        const y=b.y ?? H(b.x,b.z)+.7;
        if(b.kind==='titan-boulder')payload(b,time);
        else light(bolt,b.x,y,b.z,Math.max(.17,b.r*.8),b.color??TEAL,.96);
        light(ember,b.x,y,b.z,.081,LILAC,1,1.7);
        if(i<6)for(let j=1;j<=3;j++)
          light(bolt,b.x-b.ax*.24*j,y,b.z-b.az*.24*j,.135-.03*j,TEAL,.84-.16*j);
      }
    }
  }
  return draw;
}
