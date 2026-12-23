// The two watchstones and the shelf of ironstone. World coordinates, in metres.
// Relief is baked into indexed rings, with normals sampled after deformation.
import { color, cross, norm, sub, TAU, identity } from './math.js';
import { blank, vertex } from './gl.js?v=vale-vivo2-fix1';

const { sin, cos, PI } = Math;
const round = (x,p) => Math.sign(x)*Math.abs(x)**p;

function sculpt(H,x,z,level) {
  const b = blank(), indices = [];
  const base = H(x,z);
  b.scenery = true;
  b.openCutMesh = true; // Segmented rock, ornaments and foliage are disconnected.
  const density = [1,.55,.29][level];

  // Open in v, periodic in u. The final ring can close onto the first
  // (ornaments) or collapse to a point (stones and leaves).
  function surface(cols,rows,hex,sample,finish=1,closed=false) {
    const n = Math.max(6,Math.round(cols*density));
    const m = Math.max(4,Math.round(rows*density));
    const start = b.p.length/3, dye = color(hex);
    const grid = [];
    for(let j=0;j<=m;j++) {
      for(let i=0;i<n;i++) grid.push(sample(i*TAU/n,j/m));
    }
    for(let j=0;j<=m;j++) for(let i=0;i<n;i++) {
      const k=j*n+i, [a,h,c,tone] = grid[k];
      const row = closed ? j : Math.max(1,Math.min(m-1,j));
      const right=grid[row*n+(i+1)%n], left=grid[row*n+(i+n-1)%n];
      const top=grid[(j===m ? closed ? 1 : m : j+1)*n+i];
      const bot=grid[(j===0 ? closed ? m-1 : 0 : j-1)*n+i];
      const normal = !closed && (j===0 || j===m) ? [0,j===0?-1:1,0] :
        norm(cross(sub(top,bot),sub(right,left)));
      vertex(b,[x+a,base+h,z+c],normal,dye.map(v=>v*tone),[finish,0]);
      if(j===m) continue;
      const l=start+k,r=start+j*n+(i+1)%n;
      if(j || closed) indices.push(l,l+n,r);
      if(j<m-1 || closed) indices.push(r,l+n,r+n);
    }
  }

  function block(cx,y,cz,w,h,d,hex,p=.62,wear=.06,res=24) {
    surface(res,res/2,hex,(u,v)=>{
      const t=PI*(v-.5), s=round(sin(t),p);
      const fold=sin(3*u+cx+y)+.51*cos(5*u+2*s)-.34*sin(7*u-3*s);
      const groove=sin(10*s+2*cos(u)+y);
      const r=round(cos(t),p)*(1+wear*(fold+.32*groove-.7*s));
      return [cx+w*(r*round(cos(u),p)+wear*s),
        y+h*(s+wear*r*sin(2*u+y))+w*wear*.65*cos(u)*r,
        cz+d*r*round(sin(u),p),
        .89+.14*s+wear*(.48*groove+.6*fold)];
    });
  }

  // Curved lance leaves, each with a raised central rib and curled tip.
  function fan(cx,y,cz,size,count) {
    for(let i=0;i<count;i++) {
      const a=i*2.4, reach=size*(.38+.38*(1+sin(i*4))*.5);
      const height=size*(1.14-.56*reach/size+.14*cos(i*3));
      surface(10,10,['246957','43946b','95b953','69ad73'][i%4],(u,v)=>{
        const crossSection=sin(PI*v)**.75;
        const lateral=.145*size*cos(u)*crossSection;
        const length=reach*v*v+.048*size*crossSection*(sin(u)+.45*cos(u)**2);
        return [cx+length*cos(a)+lateral*sin(a),
          y+height*(v+.24*sin(PI*v)),cz+length*sin(a)-lateral*cos(a),
          .61+.58*v+.13*(1-Math.abs(cos(u)))];
      },2);
    }
  }

  if(x===-8) {
    // Scoured underside, split iron seams and moss creeping over the lip.
    for(const [y,w,h,d,hex] of [
      [.17,2.11,.62,1.76,'66474a'],[.66,1.98,.54,1.64,'aa6250'],
      [1.04,1.92,.31,1.53,'e2a06a'],[1.49,2.03,.65,1.53,'a8553e'],
      [2.05,1.65,.48,1.35,'d28759'],[2.38,1.37,.25,1.18,'427959'],
    ]) block(-.19*y,y,0,w,h,d,hex,.68,.103,44);
    for(let i=0;i<8;i++) {
      const u=i*2.4;
      block(-.44+cos(u)*1.04,2.34+.1*cos(i),sin(u)*.86,
        .44,.22+.09*sin(i),.43,i%2?'679343':'82a94c',.83,.09,14);
    }
    fan(-.76,2.5,.27,.88,9);
    fan(1.53,.07,.99,.79,8);
  } else {
    const side=Math.sign(x), shift=side>0?-.36:0;
    block(0,.12,0,.56,.28,.54,'674843',.55,.06,28);
    block(0,.4,0,.47,.17,.45,'bd764a',.5,.04);
    for(let j=0;j<4;j++) {
      const h=.35+shift/8;
      block(.034*sin(j),.5+h*(2*j+1),0,.355,h*1.07,.36,
        ['985240','b76547','c58156','aa553b'][j],.43,.057,32);
    }
    for(const y of [.62,2.57+shift,3.22+shift]) {
      block(0,y,0,.415,.084,.43,'f4b652',.52,.03,20);
    }
    // The inward-curving ends of a lost lintel.
    for(let j=0;j<(side>0?3:5);j++) {
      const t=j*.31;
      block(-side*1.55*(1-cos(t)),3.46+shift+1.55*sin(t),0,
        .48-.036*j,.36,.45-.025*j,j%2?'e2a66c':'b8654a',.59,.09,26);
    }
    // Hollow sun collar facing the arena, with concentric honey-coloured slip.
    for(const [r,width,hex] of [[.49,.14,'286656'],[.34,.066,'fac65e'],[.61,.05,'df8c44']]) {
      surface(40,12,hex,(u,v)=>{
        const t=TAU*v, ring=r+width*cos(t);
        return [-side*(.52+width*sin(t)),2.04+shift+ring*cos(u),
          side*ring*sin(u),.94+.09*sin(12*u)+.06*cos(t)];
      },1,true);
    }
    block(-side*.53,2.04+shift,0,.12,.234,.234,'ffa940',.8,.044,20);
    fan(0,3.64+shift,.22,.81,8);
    fan(side*.3,.05,.19,.64,7);
  }
  return {data:b,indices};
}

export function createNorth(renderer,H,cuttablePillars) {
  const sites = [[-8,-31],[-4.4,-27.2],[4.4,-27.2]].map(([x,z])=>({x,z,level:2,meshes:[]}));
  for(const site of sites)if(cuttablePillars){
    const shelf=site.x===-8;
    site.id=cuttablePillars.add(site.x,H(site.x,site.z),site.z,shelf?2.75:1.52,
      shelf?3.35:site.x<0?5.44:4.31,()=>sculpt(H,site.x,site.z,site.level),true);
  }
  return {
    draw(x,z) {
      for(const site of sites) {
        const d=Math.hypot(x-site.x,z-site.z);
        if(d>76 || cuttablePillars?.active(site.id)) continue;
        // Hysteresis keeps identical silhouettes stable on the LOD boundaries.
        site.level=d<(site.level===0?15:12)?0:d<(site.level===2?28:32)?1:2;
        let mesh=site.meshes[site.level];
        if(!mesh){
          const {data,indices}=sculpt(H,site.x,site.z,site.level);
          mesh=site.meshes[site.level]=renderer.mesh(data,indices);
        }
        renderer.draw(mesh,identity,{});
      }
    },
  };
}
