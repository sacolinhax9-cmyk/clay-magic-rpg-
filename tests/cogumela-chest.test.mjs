import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cogumelaCapLag,cogumelaChestMotion,cogumelaWeightTransfer} from '../src/cogumela.js';

test('Cogumela chest follows the middle spine instead of rotating as one rigid piece',()=>{
 const a=cogumelaChestMotion(.14,1);
 assert.ok(Math.abs(a.middle[1])<1e-8);
 assert.ok(a.chest[1]<0);
 const b=cogumelaChestMotion(.74,1);
 assert.ok(b.middle[1]>0);
 assert.ok(Math.abs(b.chest[1])<1e-8);
 assert.ok(Object.values(cogumelaChestMotion(2,0)).flat().every(v=>v===0));
});

test('Cogumela shifts her waist and swings either arm against the matching foot',()=>{
 const rightLeads={left:{forward:-.39},right:{forward:.36}};
 const reversed={left:rightLeads.right,right:rightLeads.left};
 const a=cogumelaWeightTransfer(.30,.98,rightLeads,-.044,1);
 const b=cogumelaWeightTransfer(Math.PI+.30,.98,reversed,.044,1);
 assert.ok(a.side<-.05&&b.side>.05);
 assert.ok(a.freeArm>.45&&a.gripArm<-.27);
 assert.ok(b.freeArm<-.45&&b.gripArm>.27);
 assert.ok(Math.sign(a.wrist)===-Math.sign(a.gripArm));
 assert.ok(Math.abs(a.wrist)<Math.abs(a.gripArm));
 assert.ok(Object.values(cogumelaWeightTransfer(.30,0,rightLeads,0,1)).every(v=>v===0));
 assert.ok(Object.values(cogumelaWeightTransfer(.30,.98,rightLeads,0,0)).every(v=>v===0));
});

test('Cogumela cap carries stride into takeoff and eases into landing',()=>{
 const p={phase:2.1,moving:.85,landAge:1};
 const m={ground:.85,run:.05,rise:0,reach:0};
 const grounded=cogumelaCapLag(p,m,null,0);
 const atTakeoff=age=>cogumelaCapLag({...p,gaitAir:true,gaitAirAge:age},{...m,ground:0},null,0);
 assert.equal(atTakeoff(0).roll,grounded.roll);
 assert.equal(atTakeoff(.12).roll,0);
 const atLanding=age=>cogumelaCapLag({...p,landFrom:true,landAge:age},m,null,0);
 assert.equal(atLanding(0).yaw,0);
 assert.equal(atLanding(.10).yaw,grounded.yaw);
});
