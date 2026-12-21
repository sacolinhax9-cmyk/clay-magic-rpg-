import {bakeWoodlandTile} from './bosque-campo.mjs?v=campo-permanente1';
import {createGrassFootprints} from './grass-footprints.mjs?v=campo-permanente1';
let mask,divs;
self.onmessage=({data})=>{
 if(data.hulls){
  mask=createGrassFootprints();for(const h of data.hulls)mask.add(h);
  divs=data.terrainDivs;return;
 }
 const chunks=data.job.map(q=>bakeWoodlandTile(q,mask,divs)).filter(Boolean);
 self.postMessage({chunks,count:data.job.length},chunks.flatMap(x=>[x.buffer,x.indices.buffer,x.far.buffer]));
};
