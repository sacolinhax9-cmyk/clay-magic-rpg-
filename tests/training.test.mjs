import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTraining } from '../src/training.js';
import { MELEE_CONTACT } from '../src/melee-pose.js';
function init() {
 const state={quest:{},fragments:[]};
 const progression={state,save(){},collectFragment(id){if(state.fragments[id])return false;state.fragments[id]=true;return true;}};
 let rewards=[];const trial=createTraining(progression, got=>rewards.push(got));return {state,trial,rewards};
}
test('an actual dodge then the selected hero’s skill earns a single fragment',()=>{
 for(const [hero,id] of [['mage','spell'],['cogumela','ultimate'],['nexus','spell']]){
  const {state,trial,rewards}=init();
  assert.equal(trial.stage(),'dodge');
  assert.equal(trial.skill(hero,id,true),false);
  assert.equal(trial.dodge(),true);assert.equal(trial.dodge(),false);
  assert.equal(trial.skill(hero,id,false),false);
  assert.equal(trial.skill(hero,'melee',true),false);
  assert.equal(trial.skill(hero,id,true),true);
  assert.equal(trial.stage(),'complete');
  assert.equal(trial.skill(hero,id,true),false);
  assert.equal(state.fragments[0],true);
  assert.deepEqual(rewards,[true]);
 }
});
test('wins and previous reward do not duplicate the fragment',()=>{
 const a=init();a.state.fragments[0]=true;
 assert.equal(a.trial.finish(),true);assert.equal(a.trial.finish(),false);
 assert.deepEqual(a.rewards,[false]);
 const b=init();b.state.quest.trainingDefeated=true;
 assert.equal(b.trial.finish(),false);
 assert.deepEqual(b.rewards,[]);
});
test('melee contact fits between the preparation and cooldown',()=>{
 assert.ok(MELEE_CONTACT>.25 && MELEE_CONTACT<.5);
});
