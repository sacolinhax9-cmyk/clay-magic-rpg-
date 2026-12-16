import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { H, originalHeight, ALTAR_POS, ELDER_POS, PORTAL_POS, createWorld } from '../src/world.js';
import { EXPLORE_LIMIT, getAllKilns, getAllTrails, getOuterBiomes } from '../src/overworld.js';
import { createEnemySystem } from '../src/enemies.js';

const world = createWorld({ mesh: b => ({count:b.p.length/3}), draw(){} });
const fingerprint = items => createHash('sha256').update(JSON.stringify(items)).digest('hex');

test('Vale preserves beta decor positions, radii, cut IDs and biome trail coordinates', () => {
  // Snapshots of the pre-Vale Clay beta; exclude Y because props follow the new H.
  assert.equal(world.obstacles.length,552);
  assert.equal(fingerprint(world.obstacles.map(o=>[...o,o.cutId??null])), '385e1ab259b19da411196ba6070bba6ea3d0f3cf8d69f003cff39df64c288c8c');
  assert.equal(world.bushes.spots.length,399);
  assert.equal(fingerprint(world.bushes.spots.map(o=>[o.id,o.x,o.z,o.r])), '42177cf952594c9de8dc11899cf8c32459886ee5fb87e042583420c9e7f0dbb7');
  assert.equal(world.cuttablePillars.targets.length,1216);
  assert.equal(fingerprint(world.cuttablePillars.targets.map(o=>[o.id,o.x,o.z,o.r])), '0654b7afb870bd91362009d05478834768476aad9241ce197a4a86b8bc1bf3ea');
  assert.equal(getAllTrails().length,19);
  assert.equal(fingerprint(getAllTrails()),'93235cc0592a947cb805669c6c86508f770848a8679bf558170bb9c7f9735e9a');
  assert.equal(world.overworld.vertexCount,390108);
  assert.ok(EXPLORE_LIMIT>=96);
});

test('Vale retains original NPC/portal anchors, platform fragments, and usable outward corridors',()=>{
  assert.deepEqual([ALTAR_POS,ELDER_POS,PORTAL_POS].map(o=>[o.x,o.z]),[[3.1,1.7],[-2.4,2.4],[0,-13]]);
  assert.deepEqual(world.fragments.map(f=>[f.id,f.x,f.z]),[[0,0,4.8],[1,5.8,7.4],[2,9.2,3.5],[3,11.4,-3.4],[4,5.6,-7.6],[5,-6,-7.4],[6,-11,3.4],[7,-5.6,7.6]]);
  for(const [id,top] of [[3,1.96],[6,1.48]]){
    const {x,z,y}=world.fragments[id];
    assert.equal(y,top);
    assert.equal(world.groundHeight(x,z,y),top);
    assert.ok(H(x,z)<top-.52);
  }
  assert.ok(world.tracePath(0,-16,0,-1,12).dist>11.6,'north route clear');
  assert.ok(world.tracePath(16,-4.5,1,0,9).dist>8.5,'east route clear');
  assert.ok(Math.abs(H(20.24,-3)-H(20.27,-3))<.03,'no seam on boundary');
});

test('Vale retains biome enemy packs and independent arena Titan/story Golem encounters',()=>{
  const wins=[];
  const enemies=createEnemySystem(world,{state:{quest:{trainingDefeated:false}},addClay(){}},{onEnemyDefeated:enemy=>wins.push(enemy)});
  enemies.populateForest();
  const story=enemies.spawnBoss(),titan=enemies.spawnArenaGolem();
  assert.equal(enemies.enemies.length,67);
  assert.equal(fingerprint(enemies.enemies.map(o=>[o.name,o.kind,o.meshKey,o.x,o.z,o.zone?.id,o.maxHp,o.damage,!!o.isBoss])),'0858806642f4b3367bea3ead5cfa5d68c09684be4b140deaf8bca00265749f07');
  assert.deepEqual([story,titan].map(o=>[o.x,o.z,!!o.farmGolem]),[[0,-10.4,false],[0,-28.55,true]]);
  assert.equal(enemies.spawnArenaGolem(),titan);
  enemies.applyDamage(titan,5000);
  assert.deepEqual(wins,[titan]);
  assert.equal(story.alive,true);
  assert.notEqual(enemies.spawnArenaGolem(),titan);
});


test('the terrain really changes in every outer biome without invalidating spawn or travel points',()=>{
  for(const biome of getOuterBiomes()){
    let changed=0;
    for(let dx=-22;dx<=22;dx+=2) for(let dz=-22;dz<=22;dz+=2){
      const x=biome.x+dx,z=biome.z+dz;
      assert.ok(Number.isFinite(H(x,z)),biome.id);
      if(Math.abs(H(x,z)-originalHeight(x,z))>.85) changed++;
    }
    assert.ok(changed>250,biome.id+' should show the Vale landscape');
    for(const e of biome.encounters){
      const y=H(e.x,e.z);
      if(e.isBiomeBoss) assert.equal(y,originalHeight(e.x,e.z),e.name);
      assert.ok(Math.max(Math.abs(H(e.x+.5,e.z)-y),Math.abs(H(e.x,e.z+.5)-y))<.6,e.name);
    }
  }
  for(const k of getAllKilns()){
    const {spawnX:x,spawnZ:z}=k;
    assert.equal(Boolean(world.collide(x,z,.35,H(x,z)+.6)),false,k.name);
  }
});
