import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CORE_EDGE,EXPLORE_LIMIT,REGIONS,outerHeight,outerTrail,regionAt} from '../src/overworld.js?v=029';
import {H,FRAGMENT_DEFS,createWorld} from '../src/world.js';
import {createProgression} from '../src/progression.js';
import {createEnemySystem} from '../src/enemies.js';
import {selectQuestTarget} from '../src/quest-navigation.js';

const progress=()=>({state:{quest:{trainingDefeated:false}},addClay(){}});
const flat={collide:()=>false,tracePath:(x,z,a,b,d)=>({x:x+a*d,z:z+b*d,dist:d})};

test('expands usable multi-biome surface, preserves core terrain and fragments, and crosses the old edge',()=>{
  assert.ok(EXPLORE_LIMIT>=96);
  assert.ok((EXPLORE_LIMIT/18.6)**2>20);
  assert.equal(FRAGMENT_DEFS.length,8);
  for(let x=-20;x<=20;x+=1.7)for(let z=-20;z<=20;z+=1.7){
    assert.equal(H(x,z),.10*Math.sin(x*.42)*Math.sin(z*.38)+.04*Math.cos(z*.68+x*.22));
  }
  assert.equal(outerHeight(CORE_EDGE,0),0);
  assert.ok(Math.abs(H(20.24,-3)-H(20.27,-3))<.03);
  const w=createWorld({mesh:b=>({count:b.p.length/3}),draw(){}});
  assert.deepEqual(w.fragments.filter(f=>f.platform).map(f=>[f.id,f.y]),[[3,1.96],[6,1.48]]);
  assert.ok(w.tracePath(0,-16,0,-1,12).dist>11.6);
  assert.ok(w.tracePath(16,-4.5,1,0,9).dist>8.5);
  assert.ok(w.overworld.vertexCount>10000);
  assert.ok(H(2,27)>1.8);
  for(const r of Object.values(REGIONS)){ assert.equal(regionAt(r.x,r.z),r); }
  for(const r of Object.values(REGIONS).slice(1))assert.ok(outerTrail(r.x,r.z)<.01);
});

test('regional packs and an isolated repeatable Golem; the quest tracks the story Golem only',()=>{
  const wins=[];
  const e=createEnemySystem(flat,progress(),{onEnemyDefeated:enemy=>wins.push(enemy)});
  e.populateForest();
  assert.equal(e.enemies.filter(x=>x.kind==='training').length,1);
  assert.equal(e.enemies.filter(x=>x.kind==='rachado'&&x.zone===REGIONS.ruins).length,3);
  assert.equal(e.enemies.filter(x=>x.kind==='errante'&&x.zone===REGIONS.woods).length,5);
  const a=e.spawnArenaGolem();
  assert.equal(e.spawnArenaGolem(),a);
  assert.equal(a.zone,REGIONS.arena);
  assert.equal(a.farmGolem,true);
  assert.equal(a.clayDrop,0);
  const story=e.spawnBoss();
  assert.notEqual(story,a);
  assert.equal(selectQuestTarget({kind:'boss',player:a,enemies:e.enemies}).z,story.z);
  e.applyDamage(a,5000);
  e.applyDamage(a,5000);
  assert.deepEqual(wins,[a]);
  const next=e.spawnArenaGolem();
  assert.notEqual(next,a);
  e.cancelArenaGolem();
  assert.ok(!e.enemies.includes(next));
  assert.ok(e.enemies.includes(story));
});

test('arena XP persists separately without changing fragments, clay, quest or combat stats',()=>{
  const old=globalThis.localStorage;let record=JSON.stringify({rawClay:12,character:'cogumela',fragments:[true]});
  globalThis.localStorage={getItem:()=>record,setItem:(_,str)=>record=str};
  try{
    const p=createProgression(), stats=p.getDerivedStats(), quest={...p.state.quest};
    assert.equal(p.state.arenaXp,0);
    assert.equal(p.awardArenaXP(100),100);
    assert.equal(p.awardArenaXP(100),200);
    const saved=createProgression();
    assert.equal(saved.state.arenaXp,200);
    assert.equal(saved.state.rawClay,12);
    assert.equal(saved.fragmentCount(),1);
    assert.deepEqual(saved.state.quest,quest);
    assert.deepEqual(saved.getDerivedStats(),stats);
  }finally{globalThis.localStorage=old;}
});
