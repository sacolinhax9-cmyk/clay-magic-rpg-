import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawOrnament } from '../src/creature-ornaments.js';

for (const meshKey of ['ourico','matriarca','xama','escriba','porcelana','gargula',
  'imperatriz','fundido','brasa','fornalha','sombra','artesao']) {
  test(meshKey+' has shared ornament geometry on its exported pivots only',()=>{
    const buf=readFileSync(new URL('../assets/biome_'+meshKey+'.glb',import.meta.url));
    const {nodes}=JSON.parse(buf.subarray(20,20+buf.readUInt32LE(12)));
    const e={meshKey,zone:{tier:'outer'}};
    const matrix={};
    let draws=0,uploads=0,triangles=0;
    const renderer={
      mesh(b){
        assert.ok(b.p.every(Number.isFinite) && b.n.every(Number.isFinite));
        triangles+=b.p.length/9;
        return ++uploads;
      },
      draw(mesh,m,o){assert.equal(m,matrix);assert.equal(o.textured,0);draws++;},
    };
    function frame(enemy,offset=0) {
      for (const n of nodes) {
        if (!n.translation) continue;
        const [x,y,z]=n.translation;
        drawOrnament(renderer,enemy,{name:n.name,pivot:[x,y+offset,z]},matrix,{textured:1});
      }
    }
    frame({...e,farmGolem:true});
    frame({...e,meshKey:'golem'});
    frame(e,.01);
    assert.equal(draws,0);
    frame(e);
    frame(e);
    assert.equal(uploads,meshKey==='ourico'?1:2);
    assert.equal(draws,uploads*2);
    assert.ok(triangles<1000);
  });
}
