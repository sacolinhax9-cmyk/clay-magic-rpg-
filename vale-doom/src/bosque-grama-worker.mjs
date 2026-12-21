import {grassTile} from './clareira-viva.mjs?v=bosque-massinha1';
import {createGrassFootprints} from './grass-footprints.mjs?v=bosque-massinha1';
import {valeGrade} from './vale-layout.js?v=bosque-massinha1';

let config, footprints;
self.onmessage=({data})=>{
 if(data.hulls){
  footprints=createGrassFootprints();
  for(const v of data.hulls)footprints.add(v);
  config={terrainDivs:data.terrainDivs,mobile:data.mobile};
  return;
 }
 const {i,j,detail,key,shadows}=data;
 try{
  const shade=(x,z)=>{
    const a=Math.max(0,Math.min(1.999,(x-i*8)/4)),b=Math.max(0,Math.min(1.999,(z-j*8)/4));
    const u=Math.floor(a),v=Math.floor(b),tx=a-u,tz=b-v,k=v*3+u;
    return (shadows[k]*(1-tx)+shadows[k+1]*tx)*(1-tz)+(shadows[k+3]*(1-tx)+shadows[k+4]*tx)*tz;
  };
  const mesh=grassTile(i,j,detail,valeGrade,footprints.blocked,footprints.crosses,footprints.overlapsRect,{...config,shade});
  const geom=Object.fromEntries(['p','n','c','uv','indices'].map(k=>[k,k==='indices'?Uint16Array.from(mesh[k]):Float32Array.from(mesh[k])]));
  self.postMessage({key,detail,geom},Object.values(geom).map(a=>a.buffer));
 }catch(e){throw new Error('Grass tile '+key+': '+e.message);}
};
