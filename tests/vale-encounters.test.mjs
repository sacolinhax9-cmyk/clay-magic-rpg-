import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {loadValeWorld} from '../src/vale-game-world.js';
import {VALE_AREAS,VALE_START} from '../src/vale-layout.js';
import {valeEncounterLimit,valeEncounterSpawn} from '../src/vale-encounters.js';

// Same browser-time biome registration as the native gameplay entry point.
globalThis.location={search:''};
const {createEnemySystem}=await import('../src/enemies.js?vale-encounters');
const output = new URL('../assets/vale/terrain.json',import.meta.url);
const world = await (async()=>{
  const fetch = globalThis.fetch;
  try {
    globalThis.fetch=async url=>{
      assert.equal(url,'./assets/vale/terrain.json');
      return new Response(await readFile(output));
    };
    return await loadValeWorld({gl:{},mesh:(d,i)=>({count:i?.length??d.p.length/3}),draw(){}},undefined,{stream:true});
  }finally{globalThis.fetch=fetch;}
})();
const create=()=>{
  const s=createEnemySystem(world,{state:{quest:{trainingDefeated:false}},addClay(){}},{});
  s.populateForest();
  return s;
};
test('Vale keeps stone, mage, swamp, snow, magma and Abyss groups with six distinct centered bosses',()=>{
  const {enemies,spawnBoss,spawnArenaGolem}=create();
  const groups={
    ruins:['Arqui-Escriba do Vazio',['magoRachado']],
    desert:['Colosso de Areia',['errante']],
    swamp:['Matriarca Micélio',['ourico','xama']],
    porcelain:['Imperatriz de Porcelana',['porcelana','gargula']],
    furnace:['Senhor da Fornalha',['fundido','brasa']],
    abyss:['O Primeiro Artesão',['sombra']],
  };
  const bosses=enemies.filter(e=>e.biomeBoss);
  assert.equal(bosses.length,Object.keys(groups).length);
  for(const [id,[name,skins]] of Object.entries(groups)){
    const boss=bosses.find(e=>e.zone.id===id), area=VALE_AREAS[id];
    assert.equal(boss.name,name);
    assert.deepEqual([boss.x,boss.z],[area.x,area.z]);
    const minors=enemies.filter(e=>e.zone?.id===id&&!e.biomeBoss);
    assert.ok(minors.length>=7,id);
    for(const e of minors){
      assert.ok(skins.includes(e.meshKey),e.name);
      assert.ok(Math.hypot(e.x-area.x,e.z-area.z)<=valeEncounterLimit(e.zone,false),e.name);
      assert.ok(!world.collide(e.x,e.z,.5),e.name);
    }
    assert.ok(new Set(minors.map(e=>[e.x,e.z].join(','))).size>=minors.length-1,id);
  }
  assert.equal(enemies.filter(e=>!e.zone).length,1);
  assert.equal(enemies.find(e=>!e.zone).kind,'training');
  assert.equal(enemies.some(e=>e.zone?.id==='woods'||e.zone?.id==='core'),false);
  assert.notEqual(spawnBoss(),spawnArenaGolem());
});

test('Vale enemies patrol, chase, and return without crossing their own biome border',()=>{
  const sys=create();
  for(const id of ['ruins','desert','swamp','porcelain','furnace','abyss']){
    const district=sys.enemies.filter(e=>e.zone?.id===id);
    const zone=district[0].zone;
    for(let frame=0;frame<320;frame++){
      const f=frame/319;
      const player={x:zone.x+zone.territoryRadius*(.5+f*.8),z:zone.z,jump:0,y:1};
      sys.update(1/30,player,()=>{});
      for(const e of district){
        const limit=valeEncounterLimit(e.zone,e.biomeBoss);
        assert.ok(Math.hypot(e.x-zone.x,e.z-zone.z)<=limit+1e-5,e.name);
      }
    }
  }
  const start={x:VALE_START.x,z:VALE_START.z,jump:0,y:1};
  for(let i=0;i<90;i++)sys.update(1/30,start,()=>{});
  assert.ok(sys.enemies.filter(e=>e.zone).every(e=>Math.hypot(e.x-start.x,e.z-start.z)>12));
});

test('Vale spawn relocation never accepts a point out of district',()=>{
  const zone={x:0,z:0,r:12,territoryRadius:20};
  const world={collide:(x,z)=>x>=17&&z<2};
  const p=valeEncounterSpawn(world,19,0,zone,false);
  assert.ok(Math.hypot(p.x,p.z)<20);
  assert.ok(!world.collide(p.x,p.z));
});
