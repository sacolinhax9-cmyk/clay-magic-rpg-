import test from 'node:test';
import assert from 'node:assert/strict';
import {astralVertices,modelSpan,sealAt,sealDust} from '../src/dark-astral/game.mjs';
import {createDarkBladesSystem,createDarkBladesVFX} from '../src/dark-blades.js';

test('the imported Fenda Astral uses full lab geometry and both particle phases',()=>{
  assert.ok(astralVertices.length/39>1000);
  assert.ok(astralVertices.every(Number.isFinite));
  assert.ok(modelSpan>5);
  for(let id=0;id<25;id++){
    const hero=id===24,s={open:0,emerge:hero?.30:.135,fire:hero?.74:.38,origin:[0,0,0],id,hero,final:hero,width:hero?.38:.12};
    const n=hero?96:26;
    assert.equal(sealDust(s,s.emerge*.62).length,n);
    assert.equal(sealDust(s,s.fire+(hero?.26:.16)).length,n);
    assert.ok(sealAt(s,s.emerge).r>(hero?3:0.6));
    assert.equal(sealAt(s,s.fire+.24),null);
    assert.equal(sealDust(s,s.fire+1).length,0);
  }
});

test('full cast submits bounded GPU effects and clips the sword until it exits its seal',()=>{
  let staticVertices=0,buffer=0,bladeDraws=0,particles=0,floating=0;const clips=[];
  const gl=new Proxy({STATIC_DRAW:1,DYNAMIC_DRAW:2,TRIANGLES:3,
    getAttribLocation:()=>0,getUniformLocation:(_,k)=>k,
    bufferData(_,data,usage){assert.ok(data.every(Number.isFinite));buffer=data.length;if(usage===1)staticVertices=data.length/13;},
    uniform1f(k,v){assert.ok(Number.isFinite(v));if(k==='clipY')clips.push(v);},
    drawArrays(_,__,count){if(count===staticVertices){bladeDraws++;assert.ok(buffer===astralVertices.length||buffer%7===0);}
      else{assert.equal(buffer,count*7);assert.ok(count<65536);particles+=count;}},
  },{get(o,k){return o[k]??(()=>true);}});
  const fx=createDarkBladesVFX({gl,program:1});
  const e={x:0,z:-4,radius:1,scale:2,alive:true};
  const sys=createDarkBladesSystem({enemies:[e],applyDamage:()=>1},{getDerivedStats:()=>({damageMult:1,cdMult:1})});
  const player={x:0,y:0,z:0,rot:Math.PI};
  assert.equal(sys.cast(player,e),true);
  for(let n=0;n<115;n++){sys.update(.08,player);
    fx.render(new Float32Array(16),sys,n*.08,[3,7,12]);
    if(e.darkBladePin)floating++;
  }
  assert.ok(bladeDraws>80&&particles>20000&&floating>=60);
  assert.ok(clips.some(x=>x>1));assert.ok(clips.some(x=>x===-10));
});
