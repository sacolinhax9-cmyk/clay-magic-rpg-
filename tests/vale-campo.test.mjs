import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {clayTuft,loadBosqueGrass,meadow} from '../vale-doom/src/vale-bosque-capim.mjs';

test('Grama Clay • malha do laboratório, raiz no solo e campo visível a 400 m',async t=>{
 const bytes=await readFile(new URL('../vale-doom/assets/vale/grama-clay.glb',import.meta.url));
 const m=clayTuft(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 assert.ok(m.i.length>600&&Math.max(...m.i)<m.p.length/3);
 assert.ok(m.c.every(v=>v>=0&&v<=1));
 assert.equal(meadow(-156,133),false);
 assert.equal(meadow(120,110),false);
 t.mock.method(globalThis,'fetch',async()=>new Response(bytes));
 assert.equal(m.uv.length,m.p.length/3*2);
 assert.equal(m.grain.type,'image/png');
 assert.ok(m.grain.size>100000);
 globalThis.createImageBitmap=async blob=>({close(){}});
 t.after(()=>delete globalThis.createImageBitmap);
 let instances=0,bound=null;
 const texture={};
 const gl=new Proxy({
  createTexture:()=>texture,bindTexture:(_,value)=>{bound=value;},
  getExtension:()=>({vertexAttribDivisorANGLE(){},drawElementsInstancedANGLE(mode,n,type,offset,count){assert.equal(bound,texture);instances+=count;}}),
  getShaderParameter:()=>true,getProgramParameter:()=>true
 },{get:(o,k)=>o[k]??(()=>{})});
 const factory=await loadBosqueGrass({gl});
 const field=factory.build({treeBlocked:()=>false,canopyShade:()=>0});
 assert.ok(field.stats.green>20000&&field.stats.capim>10000);
 const vp=[.003,0,0,0,0,.003,0,0,0,0,.003,0,0,0,0,1];
 field.draw({vp,eye:[400,20,-400],fog:[1,1,1]});
 assert.equal(instances,field.stats.total);
 const distant=field.stats.total;
 for(const eye of [[-132,22,151],[-95,23,130],[400,20,-400]]){
  instances=0;
  field.draw({vp,eye,fog:[1,1,1]});
  assert.equal(instances,field.stats.total);
  assert.ok(field.stats.bytes<5000000);
  if(eye[0]<0)assert.ok(instances>distant);
 }
 assert.equal(field.stats.total,distant);
});

test('Picos de Porcelana • a arena da Imperatriz fica livre para os avisos de golpe',()=>{
 for(let x=-20;x<=20;x++)for(let z=-20;z<=20;z++){
  if(x*x+z*z<=400)assert.equal(meadow(x,z),false);
 }
 assert.ok(meadow(-132,151));
});
