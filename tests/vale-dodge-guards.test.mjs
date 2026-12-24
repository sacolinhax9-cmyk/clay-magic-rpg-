import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';

const main=fs.readFileSync(process.env.CLAY_MAIN_SOURCE||new URL('../vale-doom/src/main.js',import.meta.url),'utf8');
const enemies=fs.readFileSync(process.env.CLAY_ENEMY_SOURCE||new URL('../vale-doom/src/enemies.js',import.meta.url),'utf8');
const between=(text,start,end)=>{
 const a=text.indexOf(start),b=text.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'source marker '+start);return text.slice(a,b);
};
function controls(){
 const c=vm.createContext({performance:{now:()=>42}});
 vm.runInContext(`
 let evade={active:false,protected:false,cancel(){}},expeditions={journalOpen:false},npcJobs={open:false},usingNexus=()=>true,nativeState='ready',nexusReady=()=>true;
 let action=null,freeLook=false,cutAim=false,cutCd=0,pinch=null,drag=null,yaw=0,yawVel=0,started=0,hit=0;
 const zoomPointers=new Map(),sfx={unlock(){},playerHit(){hit++}},progression={state:{lineCutEquipped:true},getDerivedStats:()=>({damageReduction:0,maxHp:100})};
 const ui={isModalOpen:false,notice(){},spawnFloatingText(){}},menu={isOpen:false},explorer={open:false},combat={state:{}};
 const player={x:0,y:0,z:0,hp:100,invuln:0};const world={tracePath:(x,z)=>({x,z})};
 const nexus={state:{fields:[]}},doom={shot(){started++;return true}};
 const resetPunch=()=>{if(action?.unarmed)action=null};
 const intent={clear(){}},nexusCombo={reset(){}},setCutAim=a=>{cutAim=a},triggerShake=()=>{};
 `,c);
 vm.runInContext(between(main,'    function armPurchasedCut()','    function castLineCut('),c);
 vm.runInContext(between(main,'    function tryDoom()',"    doomButton.addEventListener('click',tryDoom);"),c);
 vm.runInContext(between(main,'    function damagePlayer(','    const levelNotice'),c);
 return exp=>vm.runInContext(exp,c);
}
test('DOOM can start at rest but cannot bypass universal dodge or the journal',()=>{
 for(const flag of ['evade.active','expeditions.journalOpen']){
  const e=controls();assert.equal(e(`${flag}=true;tryDoom();started`),0);
  assert.equal(e(`${flag}=false;tryDoom();started`),1);
 }
});
test('Corte Traçado can be prepared at rest but cannot bypass dodge or the journal',()=>{
 for(const flag of ['evade.active','expeditions.journalOpen']){
  const e=controls();assert.equal(e(`${flag}=true;armPurchasedCut();cutAim`),false);
  assert.equal(e(`${flag}=false;armPurchasedCut();cutAim`),true);
 }
});
test('damage is blocked by the protected dodge window, not the whole animation',()=>{
 const e=controls();assert.equal(e('evade.active=true;evade.protected=true;damagePlayer(12,1,0);player.hp'),100);
 assert.equal(e('evade.protected=false;damagePlayer(12,1,0);player.hp'),88);
 assert.equal(e('hit'),1);
});
test('tutorial accepts protected dodge inside the ring, but still reacts to an unprotected hit',()=>{
 const block=between(enemies,"telegraphs.push({owner:e,x,z,r,t:0,duration,training:true,","          });");
 const fn=block.slice(block.indexOf('onTrigger:')+'onTrigger:'.length).trim();
 function at({playerX=0,protectedDodge=false,airborne=false,tutorial=true}={}){
   let learned=0,damage=0;
   const c=vm.createContext({x:0,z:0,r:1.68,player:{x:playerX,z:0,jump:airborne?.8:0},e:{},canDamage:p=>p.jump<=.73,callbacks:{trainingActive:()=>tutorial,trainingDodgeProtected:()=>protectedDodge,onTrainingDodge(){learned++}},damagePlayer(n){damage+=n;}});
   vm.runInContext('('+fn+')()',c);
   return [learned,damage];
 }
 assert.deepEqual(at({protectedDodge:true}),[1,0]);
 assert.deepEqual(at({playerX:2}),[1,0]);
 assert.deepEqual(at({airborne:true}),[1,0]);
 assert.deepEqual(at(),[0,5]);
 assert.deepEqual(at({tutorial:false,protectedDodge:true}),[0,0]);
});
