import {drawArticulatedEnemy} from '../src/enemy_anim.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sculptedRig,isSandColossus} from '../src/boss-clay.js';

for(const id of ['matriarca','imperatriz','escriba','colosso','fornalha','artesao']){
  test(id+' keeps all joints and prepares one indexed mesh per part',()=>{
    const file=readFileSync(new URL(id==='colosso'?'../assets/golem_terracota.glb':'../assets/biome_'+id+'.glb',import.meta.url));
    const json=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
    const joints=json.nodes.filter(n=>n.mesh!==undefined).map(n=>[n.name.split('.')[0],n.translation]);
    let calls=0,total=0;
    const rig=sculptedRig({mesh(b,idx){
      calls++;
      assert.ok(idx.length>0 && idx.length%3===0);
      assert.ok(idx.every(i=>i>=0 && i<65536 && i<b.p.length/3));
      assert.ok(Object.values(b).every(a=>a.every(Number.isFinite)));
      assert.equal(b.n.length,b.p.length);
      assert.equal(b.c.length,b.p.length);
      assert.equal(b.uv.length*3,b.p.length*2);
      total+=idx.length/3;
      return {count:idx.length};
    }},id);
    assert.equal(calls,0);
    assert.deepEqual(rig.list.map(p=>[p.name,p.pivot]),joints);
    assert.equal(rig.list,rig.list);
    assert.equal(calls,joints.length);
    assert.ok(total<22000);
    const ref={list:joints.map(([name,pivot])=>({name,pivot}))};
    for(const state of [{},{attackBlend:.9},{strikeBlend:.8},{moving:1},{hitFlash:.4},{hp:15,shellActive:false},{dying:true,deathTimer:.21}]){
      const e={x:0,z:0,id:1,kind:'golem',meshKey:id==='colosso'?'golem':id,
        scale:3.2,rot:.33,phase:.78,biomeBoss:true,isBoss:true,shellActive:true,moving:0,cracks:0,hp:100,maxHp:100,...state};
      const transforms=r=>{
        const drawn=[];
        drawArticulatedEnemy({draw(mesh,m){
          assert.ok(m.every(Number.isFinite));
          drawn.push(Array.from(m));
        }},r,e,2.6);
        return drawn;
      };
      assert.deepEqual(transforms(rig),transforms(ref));
    }
    console.log(id,total,'triangles',calls,'draws');
  });
}
test('leave other rigs to their original loader',()=>{
  for(const id of ['titan','titan_arena','golem','errante','xama','mage'])assert.equal(sculptedRig({},id),null);
});

test('desert skin never replaces the Primordial Titan or another golem',()=>{
  const sand={biomeBoss:true,zone:{id:'desert'},name:'Colosso de Areia',meshKey:'golem'};
  assert.equal(isSandColossus(sand),true);
  for(const change of [{farmGolem:true},{name:'Titã Primordial'},{biomeBoss:false},{zone:{id:'arena'}},{meshKey:'errante'}])
    assert.equal(isSandColossus({...sand,...change}),false);
});
