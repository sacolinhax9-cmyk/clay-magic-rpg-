import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {expand,original,atlasHeight,readAtlas,areas,safeStart} from '../src/atlas.js';
import {createWorld,H,PORTAL_POS,ALTAR_POS,ELDER_POS} from '../src/world.js';
import {regionAt,getAllKilns} from '../src/overworld.js?v=terra12';
import {horizonStage} from '../src/gravity-optics.js';
import {nexusCastPose,HORIZON_RELEASE} from '../src/nexus-pose.js';
import {applyHeroStaffClip} from '../src/hero-staff-transfer.js';

function survey(){
 const w=createWorld({mesh:b=>({count:b.p.length/3})});
 w.bushes.attachCutRegistry(w.cuttablePillars);
 const inventory={};
 const record=(x,z,field)=>{
  const id=regionAt(x,z).id;
  const row=inventory[id]??={obstacles:0,bushes:0,targets:0};
  row[field]++;
 };
 for(const [x,z] of w.obstacles)record(x,z,'obstacles');
 for(const b of w.bushes.spots)record(b.x,b.z,'bushes');
 for(const t of w.cuttablePillars.targets)record(t.x,t.z,'targets');
 return {w,inventory};
}
test('Atlas terrain, anchored scenery, collisions and mission objects',()=>{
 const before=survey();
 const bytes=gunzipSync(readFileSync(new URL('../assets/atlas-low.bin',import.meta.url)));
 const tiles=readAtlas(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
 assert.equal(tiles.length,49);
 assert.equal(tiles.reduce((s,t)=>s+t.indices.length/3,0),108912);
 for(let x=-216;x<=216;x++)for(let z=-216;z<=216;z++){
  const [u,v]=original(...expand(x,z));
  assert.ok(Math.hypot(x-u,z-v)<1e-8);
  assert.ok(Number.isFinite(atlasHeight(x,z)));
 }
 assert.ok(Math.abs((2*expand(19.5,0)[0])**2-4563)<.001);
 const {w,inventory}=survey();
 console.table(inventory);
 assert.deepEqual(inventory,before.inventory);
 assert.deepEqual(w.obstacles.map(o=>[...o,o.cutId]),before.w.obstacles.map(o=>[...o,o.cutId]));
 assert.deepEqual(w.cuttablePillars.targets.map(t=>[t.id,t.x,t.z]),before.w.cuttablePillars.targets.map(t=>[t.id,t.x,t.z]));
 for(const [id] of Object.entries(areas)){
  const [x,z]=safeStart(w,id);
  assert.equal(regionAt(x,z).id,id);
  assert.ok(!w.collide(x,z,.29,H(x,z)));
  assert.ok(inventory[id].targets);
 }
 for(const b of w.bushes.spots)assert.ok(Math.abs(b.y-H(b.x,b.z)+.025)<1e-6);
 for(const o of w.obstacles){
  assert.ok(w.collide(o[0],o[1],.29,H(o[0],o[1])));
  if(o.cutId!==undefined)assert.ok(w.cuttablePillars.targets[o.cutId]);
 }
 for(const p of [...w.fragments,PORTAL_POS,ALTAR_POS,ELDER_POS,...getAllKilns()]){
  assert.ok(Number.isFinite(atlasHeight(p.x,p.z)));
 }
});
test('Horizon reaches its release before the disk expands, then contracts',()=>{
 const sample=t=>horizonStage({id:'ultimate',t,life:4.5});
 assert.equal(sample(HORIZON_RELEASE).build,0);
 assert.equal(sample(1).build,1);
 assert.ok(sample(4.49).span<sample(3).span*.25);
 assert.ok(nexusCastPose('ultimate',.55).plant>.99);
 assert.notEqual(nexusCastPose('exile',.54,true).staffPitch,nexusCastPose('exile',.54).staffPitch);
 assert.notEqual(nexusCastPose('dash',.13,true).yaw,nexusCastPose('dash',.13).yaw);
 for(const id of ['dash','spell','ultimate','exile']){
  const p=applyHeroStaffClip({moving:1,phase:.6},0,id,.33,'nexus');
  assert.equal(p.ninja.clip,'walk');
 }
});
