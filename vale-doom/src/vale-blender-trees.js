import {mat} from './math.js';
import {loadImageTexture} from './glb.js?v=vale-vivo1';
export const BOSQUE_TREE_NAMES=['Carvalho Real','Bétula Prateada','Árvore do Vento','Carvalho Gêmeo','Álamo Dourado','Abeto Esmeralda','Salgueiro','Ginkgo Âmbar','Ancião do Bosque','Bordo Rubro','Árvore do Arco','Pinheiro Ancestral'];
export function parseBosqueTrees(bin){
 const d=new DataView(bin);let p=0;
 if(d.getUint32(p,false)!==0x43425432)throw Error('Árvores do Bosque: catálogo inválido');p+=4;
 const u=()=>{const x=d.getUint32(p,true);p+=4;return x;};const f=()=>{const x=d.getFloat32(p,true);p+=4;return x;};
 if(u()!==BOSQUE_TREE_NAMES.length)throw Error('Árvores do Bosque: faltam variantes');
 function mesh(){
  const nv=u(),ni=u();
  if(!nv||nv>=65536||!ni||ni%3||p+16*nv+2*ni>d.byteLength)throw Error('Malha incompleta no Bosque');
  const pos=Float32Array.from(new Int16Array(bin.slice(p,p+6*nv)),x=>x/16384);p+=6*nv;
  const norm=Float32Array.from(new Int8Array(bin,p,3*nv),x=>x/127);p+=3*nv;
  const col=Float32Array.from(new Uint8Array(bin,p,3*nv),x=>x/255);p+=3*nv;
  const uv=Float32Array.from(new Uint16Array(bin.slice(p,p+4*nv)),x=>x/65535);p+=4*nv;
  const indices=new Uint16Array(bin.slice(p,p+ni*2));p+=ni*2;
  for(const i of indices)if(i>=nv)throw Error('Índice inválido no Bosque');
  return {data:{p:pos,n:norm,c:col,uv,scenery:true},indices};
 }
 const variants=BOSQUE_TREE_NAMES.map(name=>{
  const radius=f(),minY=f(),maxY=f();
  if(!(radius>0&&radius<2&&minY<.12&&maxY===1))throw Error('Dimensões de árvore inválidas');
  const detail=Array.from({length:3},()=>[mesh(),mesh()]);
  const base=detail[0][0].data.p,distances=[];
  for(let j=0;j<base.length;j+=3)if(base[j+1]>.085&&base[j+1]<.20)distances.push(Math.hypot(base[j],base[j+2]));
  distances.sort((a,b)=>a-b);
  const trunkRadius=distances[Math.floor(distances.length*.85)]??.075;
  return {name,radius,minY,maxY,detail,trunkRadius};
 });
 if(p!==d.byteLength)throw Error('Catálogo de árvores incompatível');
 return variants;
}
// All original texture bytes live in one archive; no per-tree HTTP requests.
export function parseBosqueTextureArchive(bin){
 const d=new DataView(bin);
 if(d.byteLength<8||d.getUint32(0,false)!==0x43425458||d.getUint32(4,true)!==BOSQUE_TREE_NAMES.length)throw Error('Texturas do Bosque inválidas');
 let p=8;
 const images=BOSQUE_TREE_NAMES.map(()=>{
  if(p+4>d.byteLength)throw Error('Textura incompleta no Bosque');
  const size=d.getUint32(p,true);p+=4;
  if(size<12||p+size>d.byteLength||d.getUint32(p,false)!==0x52494646||d.getUint32(p+8,false)!==0x57454250)throw Error('Imagem WebP inválida no Bosque');
  const image=new Uint8Array(bin,p,size);p+=size;return image;
 });
 if(p!==d.byteLength)throw Error('Arquivo de textura incompatível');
 return images;
}
export async function loadBosqueTrees(renderer,url=new URL('../assets/vale/bosque-trees-v12-tripo.bin.gz?v=tripo12a',import.meta.url)){
 const response=await fetch(url,{signal:AbortSignal.timeout(24000)});if(!response.ok)throw Error('Não foi possível carregar as doze árvores do Bosque');
 let buffer=await response.arrayBuffer();
 const magic=new Uint8Array(buffer,0,2);
 if(magic[0]===31&&magic[1]===139)buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const variants=parseBosqueTrees(buffer);
 // The near source model carries the original UV atlas. Distant levels use
 // sampled original colours to avoid texture work on hundreds of trees.
 if(renderer.gl&&typeof Image!=='undefined'){
  try{
   const response=await fetch(new URL(String(url).includes('-tripo')?'bosque-arvores-v12-tripo-textures.bin?v=tripo12a':'bosque-arvores-v12-textures.bin?v=arvores12',url),{signal:AbortSignal.timeout(24000)});
   if(!response.ok)throw Error('Texturas do Bosque indisponíveis');
   const images=parseBosqueTextureArchive(await response.arrayBuffer());
   await Promise.all(variants.map(async(v,i)=>{
    const blobURL=URL.createObjectURL(new Blob([images[i]],{type:'image/webp'}));
    try{v.texture=await loadImageTexture(renderer.gl,blobURL);}
    catch(error){console.warn('Textura da árvore indisponível; mantendo a cor original:',v.name,error);}
    finally{URL.revokeObjectURL(blobURL);}
   }));
  }catch(error){console.warn('Arquivo de texturas indisponível; mantendo as cores originais do Bosque.',error);}
 }
 for(const v of variants)for(const lod of v.detail)for(const p of lod)p.mesh=renderer.mesh(p.data,p.indices);
 const sizes=[1,1.16,.84,.96,1.07,.99];
 function place(sites,H,{blocked=()=>false}={}){
  const points=[],cells=new Map();
  for(const site of sites){
   const {x,z}=site;if(!Number.isFinite(x+z+site.h))continue;
   const bx=Math.floor(x/4),bz=Math.floor(z/4);
   let tooClose=false;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const p of cells.get((bx+i)+':'+(bz+j))??[])if((x-p.x)**2+(z-p.z)**2<3.06)tooClose=true;
   const radius=site.radius??site.obstacle?.[2]??Math.max(.34,site.h*.105);
   if(tooClose||blocked(x,z,radius))continue;
   // Preserve the previous terrain positions, rotation and scale cycle.
   const variant=points.length%variants.length,h=site.h*sizes[points.length%sizes.length],y=H(x,z)-.018;
   const yaw=site.r??site.turn??((Math.sin(x*29.33+z*17.41)*949.136)%1)*Math.PI*2;
   const q={...site,x,z,y,h,variant,yaw,radius,mtx:mat(x,y,z,yaw,h,h,h),level:2};
   const cell=bx+':'+bz;if(!cells.has(cell))cells.set(cell,[]);cells.get(cell).push(q);points.push(q);
  }
  return points;
 }
 function cutData(q){
  const pieces=variants[q.variant].detail[1],m=q.mtx,data={p:[],n:[],c:[],uv:[],materials:[]},indices=[];
  for(const [id,{data:g,indices:src}] of pieces.entries()){
   const base=data.p.length/3;
   for(let j=0;j<g.p.length;j+=3){
    const [x,y,z]=g.p.subarray(j,j+3),[nx,ny,nz]=g.n.subarray(j,j+3);
    data.p.push(m[12]+m[0]*x+m[4]*y+m[8]*z,m[13]+m[1]*x+m[5]*y+m[9]*z,m[14]+m[2]*x+m[6]*y+m[10]*z);
    data.n.push((m[0]*nx+m[4]*ny+m[8]*nz)/q.h,(m[1]*nx+m[5]*ny+m[9]*nz)/q.h,(m[2]*nx+m[6]*ny+m[10]*nz)/q.h);
    data.c.push(g.c[j],g.c[j+1],g.c[j+2]);data.uv.push(g.uv[j/3*2],g.uv[j/3*2+1]);
   }
   for(let i=0;i<src.length;i++){indices.push(base+src[i]);if(i%3===0)data.materials.push(id);}
  }
  return {data,indices};
 }
 const stats={records:0,drawn:0,triangles:0};
 function draw(points,x,z,view,cut){
  stats.records=points.length;stats.drawn=stats.triangles=0;
  let close=0;
  for(const q of [...points].sort((a,b)=>(a.x-x)**2+(a.z-z)**2-(b.x-x)**2-(b.z-z)**2)){
   if(cut?.split(q.cutId))continue;
   const pose=cut?.gravityPose(q.cutId);if(pose?.stored)continue;
   const px=pose?.x??q.x,pz=pose?.z??q.z,d=Math.hypot(px-x,pz-z);
   const v=variants[q.variant],padding=v.radius*q.h+3.3;
   if(d>151+padding||!view(px,pz,padding))continue;
   const now=performance.now();
   const prior=q.level;
   let wanted=d<(prior===0?12:9.5)?0:d<(prior<2?35:30)?1:2;
   if(wanted===0&&++close>2)wanted=1;
   if(!q.lodInitialized){q.lodInitialized=true;q.level=wanted;}
   else if(wanted!==q.level){
    const from=q.lodFade&&now-q.lodFade.start<105?q.lodFade.from:q.level;
    q.level=wanted;q.lodFade={from,start:now};
   }
   const paint=(level,fade=0)=>{
    for(const [i,part] of v.detail[level].entries()){
     const opts={bosqueTree:i===1?2:1,bosqueFade:fade};
     if(level===0&&v.texture){
      renderer.gl.activeTexture(renderer.gl.TEXTURE0);renderer.gl.bindTexture(renderer.gl.TEXTURE_2D,v.texture);opts.textured=1;
     }
     if(cut&&q.cutId!=null)cut.gravityDraw(q.cutId,part.mesh,q.mtx,opts);
     else renderer.draw(part.mesh,q.mtx,opts);
     stats.triangles+=part.indices.length/3;
    }
   };
   const f=q.lodFade?Math.max(.02,Math.min(1,(now-q.lodFade.start)/210)):1;
   if(f<1&&q.lodFade.from!==q.level){paint(q.lodFade.from,-f);paint(q.level,f);}
   else {q.lodFade=null;paint(q.level);}
   stats.drawn++;
  }
 }
 return {variants,place,draw,cutData,stats};
}
