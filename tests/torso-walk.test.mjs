import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walkTorso, nexusMotion } from '../src/locomotion.js';
import { previewFrame } from '../src/animation-preview.js';

const walking = { phase:0, moving:1, gaitRun:0, gaitAir:false };
test('torso follows the stride and transfers weight between alternate steps',()=>{
  const phases=[0,.5*Math.PI,Math.PI,1.5*Math.PI,2*Math.PI];
  const pose=phases.map(phase=>walkTorso({...walking,phase}));
  assert.ok(pose[0].lateral<-.04 && pose[2].lateral>.04);
  assert.ok(pose[1].yaw>.14 && pose[3].yaw<-.14);
  assert.ok(Math.abs(pose[0].shoulder-pose[0].yaw)>.025);
  for(const key of Object.keys(pose[0]))assert.ok(Math.abs(pose[0][key]-pose[4][key])<1e-10);
});
test('torso layer eases in on walking and leaves idle, jump, sprint and feet alone',()=>{
  const before=nexusMotion(walking);
  assert.equal(walkTorso({...walking,moving:0}).weight,0);
  assert.equal(walkTorso({...walking,gaitRun:1}).weight,0);
  assert.equal(walkTorso({...walking,gaitAir:true}).weight,0);
  assert.equal(walkTorso({...walking,landFrom:{},landAge:0}).weight,0);
  assert.ok(walkTorso({...walking,moving:.35}).weight<walkTorso(walking).weight);
  assert.deepEqual(nexusMotion(walking),before);
});
test('character preview exercises the same walking layer for all three heroes',()=>{
  for(const hero of ['mage','cogumela','nexus']){
    const a=previewFrame('walk',.10,0,hero), b=previewFrame('walk',.34,0,hero);
    assert.equal(a.action,null);
    assert.ok(walkTorso(a.pose).yaw>.1);
    assert.ok(walkTorso(b.pose).yaw<-.1);
    assert.equal(walkTorso(previewFrame('run',.10,0,hero).pose).weight,0);
  }
});
