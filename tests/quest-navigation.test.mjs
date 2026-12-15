import { test } from 'node:test';
import assert from 'node:assert/strict';
import { questBearing, selectQuestTarget } from '../src/quest-navigation.js';
import { ELDER_POS, PORTAL_POS, createWorld } from '../src/world.js';

const player={x:0,y:0,z:0};
const setup={player,enemies:[],fragments:[],collected:[],trainingStage:'complete'};
const close=(a,b)=>assert.ok(Math.abs(a-b)<.01,`${a} != ${b}`);

test('compass bearing is relative to the camera and uses its screen-right direction',()=>{
  const target={x:10,z:0,arrival:1,label:'Alvo'};
  close(questBearing(player,target,0).bearing,90);
  close(questBearing(player,target,-Math.PI/2).bearing,0);
  close(questBearing(player,target,Math.PI).bearing,-90);
  close(Math.abs(questBearing(player,target,Math.PI/2).bearing),180);
});

test('current story objective points to actual interaction destinations and hides when reached',()=>{
  for(const [kind,loc] of [['elder',ELDER_POS],['portal',PORTAL_POS]]){
    const target=selectQuestTarget({...setup,kind});
    assert.equal(target.x,loc.x);
    assert.equal(target.z,loc.z);
    assert.equal(questBearing({...player,...loc},target,0),null);
    assert.ok(questBearing({x:10,y:0,z:10},target,0));
  }
});

test('active tutorial points to the living practice target even if story still points to the Elder',()=>{
  const enemies=[
    {kind:'training',alive:false,x:2,z:4},
    {kind:'training',alive:true,x:0,z:-4.6},
    {kind:'errante',alive:true,x:2,z:2},
    {isBoss:true,alive:true,x:0,z:-12},
  ];
  for(const trainingStage of ['dodge','skill']){
    const t=selectQuestTarget({...setup,enemies,kind:'elder',trainingStage});
    assert.equal(t.label,'Mago de Treino');
    assert.equal(t.z,-4.6);
    assert.equal(questBearing({x:0,y:0,z:-3.8},t,0),null);
  }
  assert.equal(selectQuestTarget({...setup,enemies,kind:'boss'}).z,-12);
  assert.equal(selectQuestTarget({...setup,kind:'training'}),null);
});

test('a single nearby uncollected fragment remains stable and indicates an elevated platform',()=>{
  const {fragments}=createWorld({mesh:()=>({count:0})});
  const elevated=fragments.find(fragment=>fragment.id===3);
  const p={x:elevated.x,z:elevated.z,y:elevated.y-1.3};
  const collected=fragments.map(fragment=>fragment.id!==elevated.id);
  const t=selectQuestTarget({...setup,kind:'fragment',fragments,collected,player:p});
  assert.equal(t.fragmentId,elevated.id);
  assert.match(questBearing(p,t,0).label,/Plataforma acima/);
  assert.equal(questBearing({...p,y:elevated.y},t,0),null);
  assert.equal(selectQuestTarget({...setup,kind:'fragment',fragments,collected:collected.map(()=>true)}),null);
  const pair=[{id:3,x:5,y:0,z:0},{id:6,x:5.3,y:0,z:0}];
  const choose=previousFragment=>selectQuestTarget({...setup,kind:'fragment',fragments:pair,previousFragment});
  assert.equal(choose(undefined).fragmentId,3);
  assert.equal(choose(6).fragmentId,6);
});
