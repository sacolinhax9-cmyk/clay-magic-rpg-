import {blank,vertex} from './gl.js?v=vale-vivo2-fix1';
import {branch} from './scenery.js?v=vale-vivo2-fix1';
import {clamp,color,cross,matTRS,norm,sub} from './math.js';

const tints={
 meadow:['294934','3d7044','63984d','97bb5c'],
 swamp:['20584d','337f65','63a273','a8c67c'],
 desert:['42534b','688167','9aa470','d1c684'],
 porcelain:['365569','557d98','85a6b5','bfd9ce'],
 furnace:['633630','a35541','be7856','e5a977'],
 abyss:['483347','634c71','8872a7','bba2c9'],
};
const swayBy=(t)=>t>1.12?0:Math.exp(-4.9*t)*Math.cos(15*t);
export function updateBushContact(b,p,dt){
  b.age=Math.min(2,b.age+dt);
  const dx=p.x-b.x,dz=p.z-b.z,d=Math.hypot(dx,dz);
  const was=b.inside;
  const vertical=p.y-b.y;
  b.inside=d<b.r+(was?.16:0)&&vertical<1.12*b.k&&vertical>-.52;
  const speed=Math.hypot(p.vx??0,p.vz??0);
  const crossing=b.inside!==was;
  if((crossing && (b.inside||speed>.15)) || (b.inside&&speed>.62&&b.age>.34)){
    const len=speed>.15?speed:Math.max(.05,d);
    b.leanX=clamp((speed>.15?p.vx:-dx)/len,-1,1);
    b.leanZ=clamp((speed>.15?p.vz:-dz)/len,-1,1);
    b.power=crossing?(b.inside?.78:.54):.39;
    b.age=0;
    return true;
  }
  return false;
}

function leaf(b,root,tip,w,dye,high){
  const dir=norm(sub(tip,root)), side=norm(cross(dir,[0,1,0]));
  const up=norm(cross(side,dir));
  const lift=[up[0],Math.max(.21,up[1]),up[2]];
  const uv=[2,0], rows=[];
  const L=Math.hypot(...sub(tip,root));
  for(let j=0;j<=5;j++){
    const t=j/5, s=Math.sin(Math.PI*t);
    rows.push(Array.from({length:5},(_,i)=>{
      const u=(i-2)/2, width=Math.max(.007,w*s**.78*(1-.18*t));
      const bend=L*(.22*s-.08*t*t);
      const rib=.16*width*(1-u*u);
      const q=root.map((x,k)=>x+(tip[k]-x)*t+side[k]*u*width+lift[k]*(bend+rib));
      const light=.91+.14*t+.085*(1-u*u);
      const pigment=i===2?high:dye;
      return {q,c:pigment.map(x=>Math.min(1,x*light))};
    }));
  }
  for(let j=0;j<5;j++)for(let i=0;i<4;i++){
    const [a,d,c,e]=[rows[j][i],rows[j+1][i],rows[j][i+1],rows[j+1][i+1]];
    for(const tr of [[a,c,d],[c,e,d]]){
      let n=norm(cross(sub(tr[1].q,tr[0].q),sub(tr[2].q,tr[0].q)));
      if(n[1]<0)n=n.map(x=>-x);
      for(const v of tr)vertex(b,v.q,n,v.c,uv);
      const back=n.map(x=>-.55*x);
      for(const v of [...tr].reverse())vertex(b,v.q,back,v.c.map(x=>x*.77),uv);
    }
  }
}

function sculpt(key,variant){
  const [base, mid, olive, lime]=tints[key]??tints.meadow;
  const palette=[base,mid,olive,lime].map(color);
  const stems=blank(), leaves=blank();stems.scenery=true;leaves.scenery=true;
  for(let stem=0;stem<8;stem++){
    const a=stem*2.39996+variant*.57,c=Math.cos(a),s=Math.sin(a);
    const height=.59+.24*Math.cos(stem*2.8+variant)**2;
    const reach=.49+.20*Math.sin(stem*9+variant);
    const bend=[c*reach*.47,height*.57,s*reach*.47],top=[c*reach,height,s*reach];
    branch(stems,[c*.1,-.14,s*.1],bend,.036,.023,'594034',6);
    branch(stems,bend,top,.024,.008,'78523b',5);
    for(let i=0;i<5;i++){
      const t=.25+i*.178, spread=(i%2?1:-1)*(.82+.27*Math.sin(stem+i*5));
      const az=a+spread, fade=1-.25*t;
      const at=[c*reach*t**1.32,height*t,s*reach*t**1.32];
      const len=(.37+.12*Math.cos(i*6+stem))*fade;
      const target=[at[0]+Math.cos(az)*len,at[1]+(.19+.09*Math.sin(stem+i))*(1-.4*t),at[2]+Math.sin(az)*len];
      const tint=palette[(stem+i+(i===0?0:variant))%4];
      leaf(leaves,at,target,.099+.047*Math.sin(i*2+stem)**2,tint,tint.map((v,k)=>v*.86+palette[3][k]*.17));
    }
  }
  return [stems,leaves].map(b=>({
    scenery:true,p:new Float32Array(b.p),n:new Float32Array(b.n),
    c:new Float32Array(b.c),uv:new Float32Array(b.uv),
  }));
}

export function createBushes(renderer,H){
  const all=[],cache=new Map(),index=new Map(),cell=5;
  const cellKey=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
  let events=0,active=new Set(),cutRegistry=null;
  const keyFor=b=>b.palette+'-'+b.variant;
  function geometry(b){
    const key=keyFor(b);
    if(!cache.has(key))cache.set(key,{parts:sculpt(b.palette,b.variant),meshes:null});
    return cache.get(key);
  }
  function uncutWorldMesh(b){
    const {parts}=geometry(b);
    const length=parts.reduce((n,p)=>n+p.p.length,0);
    // Match the actual draw transform, including the artist's x-scale.
    const m=matTRS(b.x,b.y,b.z,0,b.yaw,0,b.k);
    const data={scenery:true,openCutMesh:true,p:new Float32Array(length),n:new Float32Array(length),
      c:new Float32Array(length),uv:new Float32Array(length/3*2)};
    let offset=0;
    for(const part of parts){
      for(let i=0;i<part.p.length;i+=3){
        const x=part.p[i],y=part.p[i+1],z=part.p[i+2];
        const nx=part.n[i],ny=part.n[i+1],nz=part.n[i+2];
        const wx=m[0]*nx+m[4]*ny+m[8]*nz, wy=m[1]*nx+m[5]*ny+m[9]*nz, wz=m[2]*nx+m[6]*ny+m[10]*nz;
        const unit=Math.hypot(wx,wy,wz)||1,j=offset+i;
        data.p[j]=m[0]*x+m[4]*y+m[8]*z+m[12];
        data.p[j+1]=m[1]*x+m[5]*y+m[9]*z+m[13];
        data.p[j+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
        data.n[j]=wx/unit;data.n[j+1]=wy/unit;data.n[j+2]=wz/unit;
      }
      data.c.set(part.c,offset);
      data.uv.set(part.uv,offset/3*2);
      offset+=part.p.length;
    }
    return {data};
  }
  function registerCut(b){
    // Registered lightweight; only an actual hit needs a transformed copy.
    // Both authored variants fit .89 local radius. Top foliage reaches
    // .921 / .954 respectively; registration itself does not build either.
    b.cutId=cutRegistry.add(b.x,b.y,b.z,Math.max(1,b.k)*.90,b.variant?.96:.93,()=>uncutWorldMesh(b),true);
  }
  function attachCutRegistry(registry){
    if(registry===cutRegistry)return;
    if(cutRegistry)throw Error('O registro de corte dos arbustos já está conectado.');
    if(!registry||typeof registry.add!=='function'||typeof registry.active!=='function')
      throw TypeError('Registro de corte inválido.');
    cutRegistry=registry;
    for(const b of all)registerCut(b);
  }
  const isCut=b=>b.cutId!=null&&cutRegistry.active(b.cutId);
  function add(x,z,k,palette='meadow'){
    const b={x,z,y:H(x,z)-.025,k,r:k*.78,palette,variant:all.length%2,age:2,inside:false,leanX:0,leanZ:0,power:0,yaw:Math.cos(x*.78+z*.37)*2.9};
    all.push(b);const key=cellKey(x,z);
    if(!index.has(key))index.set(key,[]);
    index.get(key).push(b);
    if(cutRegistry)registerCut(b);
    return b;
  }
  function update(p,dt){
    for(const b of active)if(isCut(b)||(b.age>=1.12&&!b.inside))active.delete(b);
    const close=new Set(active),ix=Math.floor(p.x/cell),iz=Math.floor(p.z/cell);
    for(let x=ix-1;x<=ix+1;x++)for(let z=iz-1;z<=iz+1;z++)for(const b of index.get(x+','+z)??[])close.add(b);
    for(const b of close){
      if(isCut(b))continue;
      if(updateBushContact(b,p,dt)){events++;active.add(b);}
      if(b.inside)active.add(b);
    }
  }
  function draw(time,visible,camX,camZ,hole){
    for(const b of all){
      if(!visible(b.x,b.z,29,9)||isCut(b))continue;
      const g=geometry(b);
      if(!g.meshes)g.meshes=g.parts.map(d=>renderer.mesh(d));
      const near=Math.hypot(b.x-camX,b.z-camZ)<15;
      const shake=swayBy(b.age)*b.power;
      const wind=near?.019*Math.sin(2.1*time+b.x)+.011*Math.cos(3*time+b.z):0;
      const dx=(hole?.x??b.x)-b.x,dz=(hole?.z??b.z)-b.z, d=Math.max(.01,Math.hypot(dx,dz));
      const force=hole?Math.min(1,hole.t*2.9,Math.max(0,(hole.life-hole.t)*4))*clamp(1-d/(hole.radius+2),0,1):0;
      const surge=force*(.19+.06*Math.sin(time*21+d*3));
      const twistX=dx/d*surge,twistZ=dz/d*surge;
      const [stem,leafMesh]=g.meshes;
      renderer.draw(stem,matTRS(b.x,b.y,b.z,shake*b.leanZ*.19+twistZ*.75,b.yaw,wind-shake*b.leanX*.20-twistX*.75,b.k),{});
      renderer.draw(leafMesh,matTRS(b.x,b.y,b.z,shake*b.leanZ*.57+twistZ,b.yaw,wind-shake*b.leanX*.59-twistX,b.k),{});
    }
  }
  return { add, update, draw, attachCutRegistry, get events(){return events}, get active(){return [...active].filter(b=>b.age<1.12&&!isCut(b)).length}, get spots(){return all} };
}
