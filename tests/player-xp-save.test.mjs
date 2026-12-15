import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgression } from '../src/progression.js';
const key='clay_magic_os_moldados_v1';
function useStorage(raw){
  const data=new Map(raw===undefined?[]:[[key,raw]]);
  globalThis.localStorage={ getItem:k=>data.get(k)??null, setItem:(k,v)=>data.set(k,v) };
  return data;
}
test('existing arena XP migrates once, arena and combat persist shared points',()=>{
  const raw=JSON.stringify({arenaXp:100,character:'nexus',rawClay:42,fragments:[true],quest:{act:2}});
  const data=useStorage(raw), p=createProgression();
  assert.equal(data.get(key+'_before_xp'),raw);
  assert.equal(p.playerXP.totalXp,100);
  assert.equal(p.playerXP.level,2);
  assert.equal(p.playerXP.pointsAvailable,20);
  assert.ok(p.spendPlayerPoint('vitalidade'));
  assert.deepEqual(p.awardXP(24),{gained:24,levels:0,level:2,points:0});
  assert.equal(p.awardArenaXP(100),200);
  assert.ok(p.getDerivedStats().maxHp > createProgression().state.stats.densidade + 100); 
  p.state.character='cogumela'; p.save();
  const after=createProgression();
  assert.equal(after.state.character,'cogumela');
  assert.equal(after.state.rawClay,42);
  assert.equal(after.state.quest.act,2);
  assert.equal(after.state.arenaXp,200);
  assert.equal(after.playerXP.totalXp,224);
  assert.equal(after.playerXP.pointsAvailable,29);
  assert.equal(after.state.playerXp.stats.vitalidade,1);
});
test('invalid save is not silently overwritten',()=>{
  const raw='{"incomplete":', data=useStorage(raw),p=createProgression();
  assert.equal(p.saveProtected,true);
  p.awardXP(100);
  assert.equal(data.get(key),raw);
});
