import {sculptFieldTile} from './bosque-folhas.mjs?v=campo-permanente1';
import {grassMask,GRASS_TILE} from './clareira-viva.mjs?v=campo-permanente1';
import {valeGrade} from './vale-layout.js?v=campo-permanente1';

const options=[0,2,4,6,8];
export function woodlandTiles(H=valeGrade){
 const out=[];
 for(let i=-32;i<=31;i++)for(let j=-32;j<=31;j++){
  if(options.some(a=>options.some(b=>{
   const x=i*GRASS_TILE+a,z=j*GRASS_TILE+b;
   return grassMask(x,z,H(x,z));
  })))out.push({i,j});
 }
 return out;
}
export function bakeWoodlandTile(entry,footprints,terrainDivs,H=valeGrade){
 const {i,j,shadows}=entry;
 const shade=(x,z)=>{
  if(!shadows)return 1;
  const a=Math.max(0,Math.min(1.999,(x-i*8)/4)),b=Math.max(0,Math.min(1.999,(z-j*8)/4));
  const u=Math.floor(a),v=Math.floor(b),s=a-u,t=b-v,k=v*3+u;
  return (shadows[k]*(1-s)+shadows[k+1]*s)*(1-t)+(shadows[k+3]*(1-s)+shadows[k+4]*s)*t;
 };
 const g=sculptFieldTile(i,j,H,footprints,shade,terrainDivs);
 if(!g.p.length)return null;
 const count=g.p.length/3, buffer=new ArrayBuffer(12*count);
 const result=new DataView(buffer),val=x=>Math.round(Math.max(0,Math.min(1,x))*255);
 let lo=Infinity,hi=-Infinity;
 for(let k=0;k<count;k++){
  const n=3*k,o=12*k,y=g.p[n+1];
  result.setInt16(o,Math.round(g.p[n]*100),true);
  result.setInt16(o+2,Math.round(y*250),true);
  result.setInt16(o+4,Math.round(g.p[n+2]*100),true);
  result.setUint8(o+6,val(g.c[n]));result.setUint8(o+7,val(g.c[n+1]));result.setUint8(o+8,val(g.c[n+2]));
  result.setUint8(o+9,val(g.uv[k*2]-2));result.setUint8(o+10,val(g.uv[k*2+1]));
  lo=Math.min(lo,y);hi=Math.max(hi,y);
 }
 return {i,j,buffer,indices:Uint16Array.from(g.indices),far:Uint16Array.from(g.far),bounds:[i*8-.04,lo-.03,j*8-.04,(i+1)*8+.04,hi+.04,(j+1)*8+.04]};
}
export function insertWoodlandChunk(renderer,chunks,d){
 if(!d)return;
 chunks.push({x:(d.i+.5)*8,z:(d.j+.5)*8,bounds:d.bounds,mesh:renderer.grassMesh(d.buffer,d.indices,d.far)});
}
export function drawWoodland(renderer,chunks,time,draw,visible,eye=null){
 const gl=renderer.gl;
 gl.uniform2f(renderer.U.uMeadowWind,3,time);
 try{for(const q of chunks)if(!visible||visible(...q.bounds))draw(q.x,q.z,q.mesh,!!eye&&Math.hypot(q.x-eye[0],q.z-eye[1])>34);}
 finally{gl.uniform2f(renderer.U.uMeadowWind,0,0);}
}
export async function prepareWholeWoodland(renderer,footprints,terrainDivs,shade,stage){
 const todo=woodlandTiles().map(({i,j})=>({i,j,shadows:Array.from({length:9},(_,k)=>shade(i*8+k%3*4,j*8+Math.floor(k/3)*4))}));
 const chunks=[];
 const progress=(done)=>stage(`Modelando o Bosque Dourado… ${Math.min(100,Math.floor(done/todo.length*100))}%`);
 progress(0);
 if(typeof Worker==='function'){
  try{
   const pool=[], groupSize=6,count=Math.min(4,Math.max(2,(globalThis.navigator?.hardwareConcurrency??4)-1));
   let at=0,done=0;
   try{
    await new Promise((resolve,reject)=>{
     let stopped=false;
     const fail=e=>{if(!stopped){stopped=true;reject(e instanceof Error?e:new Error(e?.message||'Falha ao preparar o bosque'));}};
     const feed=w=>{
      if(stopped||at>=todo.length)return;
      const job=todo.slice(at,at+groupSize);at+=job.length;w.postMessage({job});
     };
     for(let k=0;k<count;k++){
      const w=new Worker(new URL('./bosque-campo-worker.mjs?v=campo-permanente1',import.meta.url),{type:'module'});pool.push(w);
      w.onerror=fail;
      w.onmessage=({data})=>{
       if(stopped)return;
       try{
        for(const d of data.chunks)insertWoodlandChunk(renderer,chunks,d);
        done+=data.count;
        if(done>=todo.length){stopped=true;progress(done);resolve();}
        else {progress(done);feed(w);}
       }catch(e){fail(e);}
      };
      w.postMessage({hulls:footprints.hulls,terrainDivs});feed(w);
     }
    });
   }finally{for(const w of pool)w.terminate();}
   return chunks;
  }catch(e){
   console.warn('Preparando a vegetação sem tarefas em segundo plano:',e.message);
   for(const c of chunks){renderer.gl.deleteBuffer(c.mesh.p);renderer.gl.deleteBuffer(c.mesh.i);if(c.mesh.far)renderer.gl.deleteBuffer(c.mesh.far);}
   chunks.length=0;
  }
 }
 for(let i=0;i<todo.length;i++){
  insertWoodlandChunk(renderer,chunks,bakeWoodlandTile(todo[i],footprints,terrainDivs));
  if(i%4===3){progress(i+1);await new Promise(r=>setTimeout(r,0));}
 }
 progress(todo.length);
 return chunks;
}
