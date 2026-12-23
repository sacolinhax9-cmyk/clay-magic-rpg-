import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const src=fs.readFileSync(process.env.CLAY_GLB_SOURCE||new URL('../vale-doom/src/glb.js',import.meta.url),'utf8');
async function exercise(src,mode){
 let image, timeout, timeoutCleared=false, allocations=0, deletions=0, uploads=0;
 const gl={isContextLost:()=>mode==='context',createTexture(){allocations++;return mode==='memory'?null:{valid:true}},deleteTexture(){deletions++},bindTexture(){},texImage2D(){uploads++;if(mode==='badImage')throw Error('driver upload failed')},texParameteri(){}};
 const sandbox={gl,Image:class{constructor(){image=this} removeAttribute(){this.stopped=true;}},setTimeout(fn){timeout=fn;return 1;},clearTimeout(){timeoutCleared=true}};
 const body=src.slice(src.indexOf('export function loadImageTexture'),src.indexOf('export async function loadArticulatedGLB')).replace('export ','');
 const promise=vm.runInNewContext(body+"\nloadImageTexture(gl,'fixture.png')",sandbox).then(x=>x===null?'null':'success',e=>e.message);
 const onload=image.onload;
 if(mode==='timeout'){timeout();onload();}else if(mode==='error')image.onerror();else onload();
 return {state:await promise,uploads,allocations,deletions,timeoutCleared,stopped:!!image.stopped,callbacksClean:image.onload===null&&image.onerror===null};
}
test('texture timeout cancels the late GPU allocation',async()=>{const clean=await exercise(src,'timeout');assert.match(clean.state,/excedido/);assert.equal(clean.uploads,0);assert.ok(clean.stopped&&clean.callbacksClean);});
test('failed texture upload releases its partial GPU allocation',async()=>{const bad=await exercise(src,'badImage');assert.match(bad.state,/failed/);assert.equal(bad.deletions,1);});
test('unavailable GPU memory is rejected before upload',async()=>{const memory=await exercise(src,'memory');assert.match(memory.state,/Memória/);assert.equal(memory.uploads,0);});
test('lost WebGL context is rejected before allocating',async()=>{const lost=await exercise(src,'context');assert.match(lost.state,/WebGL/);assert.equal(lost.allocations,0);});
test('successful decode uploads once and clears listeners',async()=>{const ok=await exercise(src,'success');assert.equal(ok.state,'success');assert.equal(ok.uploads,1);assert.equal(ok.deletions,0);assert.ok(ok.timeoutCleared&&ok.callbacksClean);});
test('missing texture does not allocate a WebGL resource',async()=>{const net=await exercise(src,'error');assert.match(net.state,/Falha/);assert.equal(net.allocations,0);assert.ok(net.timeoutCleared&&net.callbacksClean);});
