import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nexusMotion, updateGait } from '../src/locomotion.js';

const dt=1/60;
const upper=['pitch','yaw','roll','cape','arms'];

function verifyUnaffected(motion,reference) {
  // Contact flags, exact foot trajectories, the vertical impact and the
  // envelope driving deformation must be identical to the unblended pose.
  for (const key of ['left','right','bob','rise','reach','land','squash','spring','air']) {
    assert.deepEqual(motion[key],reference[key]);
  }
}

for (const mode of ['walk','run']) {
  test(mode+' preserves grounded motion, blends takeoff pose and retains landing contact',()=>{
    const running=mode==='run';
    const movement=(running?5.8:2.5)*dt;
    const p={rot:0,x:0,y:0,z:0,phase:Math.PI*.48,moving:running?1:.8,
      gaitRun:running?.95:0,gaitAir:false,vy:0};
    const grounded=nexusMotion(p);
    verifyUnaffected(grounded,nexusMotion({...p,takeoffFrom:{left:{forward:100},right:{forward:100}}}));
    p.vy=5.75;
    updateGait(p,0,movement,dt,true,running);
    const takeoff=nexusMotion(p);
    const unblendedAir=nexusMotion({...p,takeoffFrom:null});
    for(const key of ['bob','rise','reach','land','squash','spring','air'])assert.equal(takeoff[key],unblendedAir[key]);
    for (const key of upper) {
      assert.ok(Math.abs(takeoff[key]-grounded[key])<=.08*Math.abs(unblendedAir[key]-grounded[key])+1e-9);
    }
    for(const side of ['left','right']){
      assert.equal(takeoff[side].planted,false);
      for(const key of ['forward','lateral','lift','toe']){
        assert.ok(Math.abs(takeoff[side][key]-grounded[side][key])<=
          .08*Math.abs(unblendedAir[side][key]-grounded[side][key])+1e-9);
      }
    }

    for(let i=0;i<54;i++){
      p.vy=5.75-12*i/54;
      updateGait(p,0,movement,dt,true,running);
    }
    assert.equal(p.takeoffFrom,null);
    const falling=nexusMotion(p);
    p.vy=0;
    updateGait(p,0,movement,dt,false,running);
    const landed=nexusMotion(p);
    const feetOnly={left:p.landFrom.left,right:p.landFrom.right,pitch:p.landFrom.pitch};
    verifyUnaffected(landed,nexusMotion({...p,landFrom:feetOnly}));
    for (const key of upper) assert.equal(landed[key],falling[key]);
    for(let i=0;i<8;i++)updateGait(p,0,movement,dt,false,running);
    assert.equal(p.landFrom,null);
    assert.deepEqual(nexusMotion(p),nexusMotion({...p,landFrom:undefined,takeoffFrom:undefined}));
  });
}
