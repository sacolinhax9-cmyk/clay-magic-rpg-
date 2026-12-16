import { blank, crystal, ellipsoid } from './gl.js';
import { mat, TAU } from './math.js';

// Lateral and forward offsets relative to the player when the cast begins.
// One shared contact budget per cast, even if two warnings overlap.
const spore = { tint:[.31,.98,.77], wind:.99, gap:.14, r:1.25, twist:.18,
  points:[[0,0],[-1.65,.85],[1.65,.85],[0,2.4]] };
const sand = { tint:[1,.71,.34], wind:.89, gap:.13, r:1.05, twist:-.4,
  points:[[0,0],[-1.65,0],[1.65,0],[-3.3,0],[3.3,0]] };
const ice = { tint:[.46,.87,1], wind:1.08, gap:.1, r:1.12, twist:.32,
  points:[[0,0],[-1.25,1.35],[1.25,1.35],[-2.5,2.7],[2.5,2.7]] };
const coal = { tint:[1,.4,.17], wind:.92, gap:.17, r:1.16, twist:-.23,
  points:[[0,0],[0,1.7],[0,3.4],[0,5.1]] };
const echo = { tint:[.84,.55,1], wind:1.15, gap:.19, r:1.22, twist:.48,
  points:[[0,0],[1.65,1.4],[-1.65,1.4],[0,-1.75]] };
const families = {
  ourico:spore, matriarca:spore, xama:sand, escriba:sand,
  porcelana:ice, gargula:ice, imperatriz:ice, brasa:coal, fundido:coal,
  fornalha:coal, sombra:echo, artesao:echo,
};

function clear(world,e,target) {
  const dx=target.x-e.x, dz=target.z-e.z, d=Math.hypot(dx,dz);
  return d<.2 || !world.tracePath(e.x,e.z,dx/d,dz/d,d-.1,{radius:.1}).hitObstacle;
}

export function tryFamilyCast(e, player, world) {
  const family=families[e.meshKey];
  if (!family || e.zone?.tier!=='outer' || e.farmGolem || e.attackCD>0 || e.blocked ||
      e.familyCast || e.allyTime>0 || e.stun>0 || !e.alive) return false;
  const dx=player.x-e.x, dz=player.z-e.z, d=Math.hypot(dx,dz);
  if (!e.biomeBoss && d>e.attackRange) return false;
  e.familyTurn=(e.familyTurn||0)+1;
  if (e.familyTurn%(e.biomeBoss?4:3)!==0 || !clear(world,e,player)) return false;
  const angle=Math.atan2(dx,dz), sin=Math.sin(angle), cos=Math.cos(angle);
  const size=e.biomeBoss?1:.76;
  const marks=[];
  for (const [side,forward] of family.points) {
    const point={x:player.x+(cos*side+sin*forward)*size,
      z:player.z+(cos*forward-sin*side)*size};
    if (!clear(world,e,point)) continue;
    marks.push({...point, at:family.wind+marks.length*family.gap});
    if (!e.biomeBoss && marks.length===2) break;
  }
  const end=marks.at(-1).at+.44;
  e.familyCast={family,marks,r:family.r*size,t:0,end,hit:false};
  e.aiState='windup';
  e.rot=angle;
  e.attackCD=end+(e.biomeBoss?1.1:.85);
  return true;
}

export function updateFamilyCast(e,dt,player,damagePlayer,world) {
  const cast=e.familyCast;
  if (!cast) return false;
  if (e.stun>0 || e.allyTime>0 || !e.alive || e.aiState!=='windup') {
    e.familyCast=null;
    if (e.aiState==='windup') e.aiState='chase';
    return false;
  }
  cast.t+=dt;
  e.moving=0;
  e.hopY*=Math.max(0,1-10*dt);
  e.phase+=dt*3;
  for (const m of cast.marks) {
    if (m.done || cast.t<m.at) continue;
    m.done=true;
    if (m===cast.marks[0]) e.strikeBlend=1;
    if (!cast.hit && (player.jump||0)<.85 && Math.hypot(player.x-m.x,player.z-m.z)<=cast.r &&
        clear(world,e,player)) {
      cast.hit=true;
      damagePlayer(e.damage*(e.biomeBoss ? .84:.72),m.x,m.z);
    }
  }
  if (cast.t>=cast.end) {
    e.familyCast=null;
    e.aiState='chase';
  }
  return true;
}

// A single small reusable 3D wreath per family. Never cull the hit perimeter.
export function createFamilyFX(renderer,world,H) {
  const cache=new Map();
  function wreath(family) {
    if (cache.has(family)) return cache.get(family);
    const b=blank();
    for (let j=0;j<6;j++) {
      const a=TAU*j/6, x=.88*Math.sin(a), z=.88*Math.cos(a);
      if (family===ice || family===coal) {
        crystal(b,x,0,z,family===ice ? .15:.11,family.tint);
      } else {
        const width=family===sand ? .21:.1;
        ellipsoid(b,x,.09,z,width,family===echo ? .19:.09,.09,family.tint,a,7,4);
      }
    }
    const mesh=renderer.mesh(b);
    cache.set(family,mesh);
    return mesh;
  }
  return enemies=>{
    for (const e of enemies) {
      const cast=e.familyCast;
      if (!cast || !e.alive || e.stun>0 || e.allyTime>0) continue;
      const {family,r,t}=cast;
      for (const {x,z,at} of cast.marks) {
        const age=t-at;
        if (age>.33) continue;
        const y=H(x,z)+.09, fade=1-Math.max(0,age)/.33;
        const f=Math.min(1,t/at);
        renderer.draw(world.groundRingMesh,mat(x,y,z,0,r,1,r),
          {tint:[1,.32,.14],tintAmt:1,alpha:.95*fade,glow:.46});
        renderer.draw(world.dangerDiscMesh,mat(x,y-.015,z,0,r*f,1,r*f),
          {tint:family.tint,tintAmt:1,alpha:.35*fade,glow:.23});
        const lift=age<0 ? .08*f:.08+.43*Math.sin(fade*Math.PI);
        renderer.draw(wreath(family),mat(x,y+lift,z,t*family.twist*3,r,age<0 ? .5:1.7,r),
          {alpha:.84*fade,glow:.22});
      }
    }
  };
}
