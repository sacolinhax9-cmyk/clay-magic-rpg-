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
