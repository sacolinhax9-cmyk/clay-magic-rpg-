import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createNexusCombo,nexusComboPose} from '../src/nexus-combo.js';
import {MELEE_CONTACT,meleePose} from '../src/melee-pose.js';

test('successive Nexus inputs cycle through three distinct swings and reset after a pause',()=>{
  const combo=createNexusCombo();
  for(const beat of [0,1,2,0]){
    assert.equal(combo.pending,false);
    combo.press();
    assert.equal(combo.take(),beat);
    assert.equal(combo.take(),null);
    combo.update(.52);
  }
  combo.update(.41);
  combo.press();
  assert.equal(combo.take(),0);
  combo.reset();
  assert.equal(combo.take(),null);
});

test('a buffered tap waits for existing cooldown, cannot produce an extra swing, and expires',()=>{
  const combo=createNexusCombo();
  combo.press();
  assert.equal(combo.take(),0);
  combo.update(.04);
  combo.press();
  combo.update(.49);
  assert.equal(combo.pending,true);
  assert.equal(combo.take(),1);
  assert.equal(combo.take(),null);
  combo.press();
  combo.update(.58);
  assert.equal(combo.take(),null);
});

test('staff sweep, backhand and overhead have distinct choreography on the same contact frame',()=>{
  const pose=(beat,progress)=>nexusComboPose('melee',progress,beat);
  const start=[0,1,2].map(beat=>pose(beat,.185));
  const hits=[0,1,2].map(beat=>pose(beat,MELEE_CONTACT));
  assert(hits[0].turn>0&&hits[1].turn<0);
  assert(start[2].staffPitch<start[0].staffPitch&&hits[2].staffPitch>hits[0].staffPitch);
  assert(hits[0].staffRoll>0&&hits[1].staffRoll<0);
  for(let beat=0;beat<3;beat++){
    for(const progress of [0,.185,MELEE_CONTACT,.55,1]){
      const base=meleePose('melee',progress);
      for(const key of ['load','hit','follow','weight','step'])assert.equal(pose(beat,progress)[key],base[key]);
    }
    assert.equal(hits[beat].hit,1);
    for(const progress of [0,1]){
      const p=pose(beat,progress);
      for(const key of ['staffPitch','staffYaw','staffRoll','bodyPitch','bodyRoll','bodyBob','turn'])
        assert(Math.abs(p[key])<1e-9);
    }
  }
  assert.equal(nexusComboPose('spell',.5,2).staffPitch,0);
});
