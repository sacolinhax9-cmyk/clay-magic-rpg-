import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createWorld } from '../src/world.js';

test('scenery preserves placement and uploads visible chunks only once', () => {
  let uploads = 0;
  const world = createWorld({
    mesh(data, indices) {
      if (!indices) uploads++; // Indexed LOD models are shared outside terrain chunks.
      const count = data.p.length / 3;
      assert.equal(data.n.length, count * 3);
      assert.equal(data.uv.length, count * 2);
      assert.equal(data.c.length, count * 3);
      for (const values of [data.p, data.n, data.c, data.uv]) {
        assert.ok(values.every(Number.isFinite));
      }
      return { count };
    },
    draw() {},
  });
  const { obstacles, platforms, fragments, overworld } = world;
  // Geometry-independent placement snapshot from main 4f15824.
  assert.equal(createHash('sha256').update(JSON.stringify({ obstacles, platforms, fragments })).digest('hex'),
    'bf4142a35def8b0a320ca593c6a2a7e3d07316445028a511efb0516b81213081');
  const start = uploads;
  overworld.draw(0, 0);
  assert.ok(uploads > start && uploads - start < overworld.chunkCount);
  const first = uploads;
  overworld.draw(0, 0);
  assert.equal(uploads, first);
  for (let x = -216; x <= 216; x += 72) {
    for (let z = -216; z <= 216; z += 72) overworld.draw(x, z);
  }
  assert.equal(uploads - start, overworld.chunkCount);

  const linked=obstacles.filter(o=>Number.isInteger(o.cutId));
  const kinds=new Set(linked.map(o=>o[3]));
  assert.ok(linked.length>=400 && kinds.size>=15);
  for(const kind of kinds){
    const prop=linked.find(o=>o[3]===kind&&world.collide(o[0],o[1],.01)?.cutId===o.cutId);
    assert.ok(prop,kind+' still blocks before cutting');
    const t=world.cuttablePillars.targets[prop.cutId];
    const slash={point:[t.x,t.y+t.height*.48,t.z],normal:[1,.18,0]};
    assert.equal(world.cuttablePillars.cut(t.id,slash,0),true,kind+' accepts an actual mesh cut');
    assert.notEqual(world.collide(t.x,t.z,.01)?.cutId,t.id,kind+' no longer blocks');
  }
  world.cuttablePillars.draw(60,()=>false); // Leave the region well past settle.
  assert.equal(world.cuttablePillars.brokenCount,kinds.size);
  assert.equal(world.cuttablePillars.fallenCount,kinds.size);
  for(const prop of linked.filter(o=>world.cuttablePillars.active(o.cutId))){
    assert.notEqual(world.collide(prop[0],prop[1],.01)?.cutId,prop.cutId);
  }
});

test('grove LOD shares meshes, keeps transforms and supports non-instanced WebGL', async () => {
  const {createGrove} = await import('../src/grove.js');
  const meshes = [], draws = [];
  const renderer = {
    mesh(data) {
      for (const key of ['p','n','uv','c']) assert.ok(data[key].every(Number.isFinite));
      const count = data.p.length / 3;
      assert.equal(data.n.length, count * 3);
      assert.equal(data.uv.length, count * 2);
      const mesh = { count };
      meshes.push(mesh);
      return mesh;
    },
    instances(mesh, matrices) {
      draws.push([mesh, matrices.map(m=>Array.from(m))]);
    },
    draw(mesh,matrix) { draws.push([mesh,[Array.from(matrix)]]); },
  };
  for (const [type,n] of [['tree',3],['rock',2],['fern',1]]) {
    for (let variant=0;variant<n;variant++) {
      const grove=createGrove(renderer);
      grove.add(type,0,1,0,1,variant);
      grove.add(type,0,1,1,1.5,variant);
      const start=meshes.length;
      for(const x of [0,9,12,22,0]) grove.draw(x,0);
      const [near,medium,far]=meshes.slice(start);
      assert.equal(meshes.length-start,3);
      assert.ok(near.count>=medium.count && medium.count>=far.count);
      const [mesh,transforms]=draws.at(-1);
      assert.equal(mesh,near);
      assert.equal(transforms.length,2);
      const instanced=renderer.instances;
      renderer.instances=null;
      grove.draw(0,0);
      assert.deepEqual(draws.slice(-2).map(d=>d[1][0]),transforms);
      renderer.instances=instanced;
    }
  }
});

test('cutting one shared grove model removes only that instance until the registry is cleared',async()=>{
  const {createGrove}=await import('../src/grove.js');
  const {createCuttablePillars}=await import('../src/cuttable-pillars.js');
  const seen=[];
  const renderer={
    mesh:data=>({count:data.p.length/3}),
    instances:(_mesh,matrices)=>seen.push(...matrices.map(m=>m[12]))
  };
  const registry=createCuttablePillars(renderer,()=>0);
  const grove=createGrove(renderer);
  for(const x of [2,5]) grove.add('tree',x,0,-3,1,1,registry,.43,3.82);
  function trees() {
    seen.length=0;
    grove.draw(0,0);
    return [...seen];
  }
  assert.deepEqual(trees(),[2,5]);
  assert.equal(registry.cut(0,{point:[2,.5,-3],normal:[0,1,0]},0),true);
  assert.deepEqual(trees(),[5]);
  registry.clear();
  assert.deepEqual(trees(),[2,5]);
});
