// Local-space clay maquettes. One mesh per species, variant and detail level.
import { blank, vertex } from './gl.js';
import { ellipsoid } from './scenery.js';
import { color, cross, norm, sub, mat, TAU } from './math.js';
const { sin, cos, PI } = Math;

// Sweep a varying cross-section along a centre line. Use the same radial
// frame from root to tip to avoid a twisted seam on the curving trunk.
function limb(b, path, count, sides, pigment, finish=3) {
  const dye=color(pigment);
  let last;
  for(let i=0;i<=count;i++) {
    const t=i/count;
    const [x,y,z,r]=path(t);
    const tangent=norm(sub(path(Math.min(1,t+.005)),path(Math.max(0,t-.005))));
    const u=norm(cross(tangent,[0,0,1])), v=cross(tangent,u);
    const row=[];
    for(let j=0;j<sides;j++) {
      const a=TAU*j/sides, seam=sin(4*a+2*t);
      const n=u.map((value,k)=>value*cos(a)+v[k]*sin(a));
      const pos=[x,y,z].map((value,k)=>value+n[k]*r*(1+.08*seam));
      row.push([pos,n,dye.map(c=>c*(.74+.31*t+.1*seam)),[finish,0]]);
    }
    if(last) for(let j=0;j<sides;j++) {
      const k=(j+1)%sides;
      for(const point of [last[j],row[j],row[k],row[k],last[k],last[j]]) vertex(b,...point);
    }
    last=row;
  }
}

function fern(b,x,y,z,size,detail) {
  limb(b,t=>{
    const a=5.8*t-1.3;
    const r=.31-.27*t;
    return [x+size*(t<.3?.18*t:.054+r*cos(a)-.207),y+size*(t<.3?1.75*t:.43+r*sin(a)),z,size*(.053-.027*t)];
  },detail?24:12,6,'b68338',2);
  for(let j=0;j<6;j++) {
    const a=j*2.4;
    ellipsoid(b,x+.12*size*cos(a),y+.13*size,z+.12*size*sin(a),
      .062*size,(.19+.06*sin(a))*size,.08*size,j%2?'438551':'92ac3f',a,6,4);
  }
}

function model(type,variant,lod) {
  const b=blank();
  b.scenery=true;
  const seg=[14,9,6][lod], rings=[9,6,4][lod];
  if(type==='tree') {
    const side=variant===1?-1:1;
    const crown=['256853','408653','79a744','bad65f','96c84e'];
    const bark=['81432d','804730','68423b'][variant];
    const trunk=t=>[side*(.23*sin(6.1*t)+.31*t),-.12+2.6*t,.15*sin(4*t),.18+.34*(1-t)**5+.084*(1-t)];
    limb(b,trunk,seg,seg,bark);
    for(let j=0;j<5;j++) {
      const a=j*TAU/5+.46*variant;
      const x=cos(a),z=sin(a);
      if(lod<2) limb(b,t=>[.13*side*(1-t)+.88*x*t,.68*(1-t)**3-.08,.91*z*t,.17-.122*t],rings,7,bark);
      const start=trunk(.45+.055*j);
      const tip=[.25*side+x*.82,2.09+j*.13+.17*sin(3*a),z*.75];
      limb(b,t=>[start[0]+(tip[0]-start[0])*t,start[1]+(tip[1]-start[1])*t*t,
        start[2]+(tip[2]-start[2])*t,.142-.07*t],rings,6,bark);
      const dye=crown[Math.min(4,Math.floor((j+variant)*.7))];
      ellipsoid(b,...tip,.82,.55+.12*sin(a),.76,dye,a,seg,rings);
      if(lod<2) ellipsoid(b,tip[0]+x*.46,tip[1]-.16,tip[2]+z*.5,.39,.38,.35,dye,a,8,5);
    }
    ellipsoid(b,.27*side,2.94+.12*variant,-.06,.99,.64,.92,crown[variant+2],variant,seg,rings);
    if(!lod) fern(b,-.43*side,.02,.29,.83,true);
  } else if(type==='rock') {
    const palette=variant?['584044','a85e40','cb8057','659048']:['655454','927165','bd956b','428066'];
    for(let j=0;j<4;j++) {
      const w=[.94,1,.81,.63][j];
      ellipsoid(b,-.07*j,.06+j*.234,0,w,j===3?.145:.27,.76*w,palette[j],.13*j,seg,rings);
    }
    if(lod<2) for(let j=0;j<3;j++)
      ellipsoid(b,-.5+.26*j,.68,.37,.17,.24-j*.04,.16,palette[3],0,7,5);
    if(!lod) fern(b,.52,.04,.39,.9,true);
  } else fern(b,0,0,0,1,!lod);
  return b;
}

export function createGrove(renderer) {
  const sites=[], groups=new Map();
  return {
    add(type,x,y,z,k,variant,registry,radius,height) {
      const site={type,x,z,variant,level:2,matrix:mat(x,y,z,0,k),registry};
      sites.push(site);
      if(!registry) return;
      // Register the exact displayed LOD in world space. A broken instance
      // vanishes from its batch and the normal debris pass takes over.
      site.id=registry.add(x,y,z,radius,height,()=>{
        const data=model(type,variant,site.level);
        for(let j=0;j<data.p.length;j+=3) {
          data.p[j]=x+k*data.p[j];
          data.p[j+1]=y+k*data.p[j+1];
          data.p[j+2]=z+k*data.p[j+2];
        }
        return {data};
      },true);
      return site.id;
    },
    draw(x,z) {
      for(const group of groups.values()) group.instances.length=0;
      for(const site of sites) {
        if(site.registry?.active(site.id)) continue;
        const d=Math.hypot(site.x-x,site.z-z);
        if(d>54 || (site.type==='fern' && d>24)) continue;
        site.level=d<(site.level===0?10:8)?0:d<(site.level===2?18:21)?1:2;
        const key=site.type+site.variant+site.level;
        if(!groups.has(key)) groups.set(key,{
          mesh:renderer.mesh(model(site.type,site.variant,site.level)), instances:[]
        });
        groups.get(key).instances.push(site.matrix);
      }
      for(const {mesh,instances} of groups.values()) {
        if(!instances.length) continue;
        if(renderer.instances) renderer.instances(mesh,instances);
        else for(const transform of instances) renderer.draw(mesh,transform,{});
      }
    }
  };
}
