import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBloomLifecycle, jellyPose } from '../src/garden-bloom.js';

test('jelly pose starts underground, overshoots and settles with elastic variation',()=>{
  assert.equal(jellyPose(-.10,0,1).size,0);
  assert.ok(jellyPose(.34,0,1).size>1);
  const early=jellyPose(.22,0,1), later=jellyPose(.44,0,1);
  assert.ok(Math.abs(early.squash-later.squash)>.05);
  assert.ok(jellyPose(.95,1,1).size>.93);
  assert.equal(jellyPose(2,2,1,.58).size,0);
});

test('sprouts surround captured enemies, not the caster or uncaught enemies',()=>{
  const bloom=createBloomLifecycle();
  const state={x:0,z:0,radius:6.8,caught:new Set([7,9])};
  const caught={id:7,x:2,z:3,radius:.55,alive:true};
  const far={id:9,x:8,z:0,radius:.5,alive:true};
  const no={id:11,x:3,z:4,radius:.38,alive:true};
  bloom.update(.016,state,[caught,far,no]);
  assert.deepEqual([...bloom.groups.keys()],[7]);
  const c=bloom.groups.get(7);
  assert.equal(c.x,2);assert.equal(c.z,3);assert.ok(c.radius>.55);
  caught.x+=.5;
  bloom.update(.09,state,[caught,far,no]);
  assert.ok(c.x>2&&c.x<caught.x);
});

test('release leaves a short visual tail, then drops the group',()=>{
  const bloom=createBloomLifecycle(1);
  const state={x:0,z:0,radius:6.8,caught:new Set([1,2])};
  const enemies=[{id:1,alive:true,x:0,z:1},{id:2,alive:true,x:2,z:1}];
  bloom.update(.016,state,enemies);
  assert.equal(bloom.groups.size,1);
  bloom.update(.15,null,enemies);
  assert.equal(bloom.groups.size,1);
  assert.ok(bloom.groups.get(1).released>0);
  bloom.update(.46,null,enemies);
  assert.equal(bloom.groups.size,0);
});
