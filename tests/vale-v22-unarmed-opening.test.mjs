import test from 'node:test';
import assert from 'node:assert/strict';
import {PUNCHES,createUnarmedCombo,punchTarget} from '../vale-doom/src/unarmed-combo-v6.mjs';
import {PUNCH_V6} from '../vale-doom/src/hero-punch-v6.mjs';
import {tickBossOpening,bossOpeningActive,bossOpeningView,resetBossOpening} from '../vale-doom/src/boss-opening-v6.mjs';
import {createEnemySystem,ENEMY_TEMPLATES} from '../vale-doom/src/enemies.js';
import {H} from '../vale-doom/src/world.js';
const DT=1/60,heroes=['mage','cogumela','nexus','energia'];
const flat={collide:()=>false,groundHeight:()=>0,tracePath:(x,z,a,b,d)=>({x:x+a*d,z:z+b*d,dist:d,hitObstacle:false})};
const player={x:0,z:1.2,y:H(0,1.2),rot:Math.PI,jump:0,invuln:1};
function frames(c,h,n=150,dt=DT){const hits=[];for(let i=0;i<n;i++){const r=c.step(dt,h);hits.push(...r.contacts);}return hits;}
test('V6 exact nine durations and contact poses, plus separate right-hand charged release',()=>{
 assert.equal(PUNCHES.length,10);
 PUNCHES.forEach((p,i)=>{assert.equal(p.duration,PUNCH_V6[i].duration);assert.ok(Math.abs(p.contact-PUNCH_V6[i].contactProgress)<1e-6);});
});
for(const hero of heroes)test(hero+' identical 9 strikes, one per tap; no auto-repeat or damage from holding',()=>{
 const c=createUnarmedCombo();for(let k=0;k<9;k++){c.begin(hero,'p');frames(c,hero,4);c.finish('p');assert.equal(c.active.index,k);const h=frames(c,hero);assert.equal(h.length,1);assert.equal(h[0].index,k);assert.equal(h[0].progress,PUNCHES[k].contact);assert.equal(c.active,null);}
 assert.equal(c.next,0);c.begin(hero,'p');assert.equal(frames(c,hero,90).length,0);assert(c.charging);assert(c.power>.99);assert.equal(c.visual().charging,true);assert.equal(c.visual().index,9);c.finish('p');const h=frames(c,hero);assert.equal(h.length,1);assert.equal(h[0].strong,true);assert.equal(c.next,0);assert.equal(c.active,null);
});
test('max one pending tap, freeze at impact, cancellation does not create ghost attacks',()=>{
 const c=createUnarmedCombo(),hero='mage';c.tap(hero);c.tap(hero);c.tap(hero);assert.equal(c.pending.index,1);let hits=0;for(let k=0;k<20;k++){const h=c.step(DT,hero).contacts;if(h.length){hits+=h.length;c.impact(.05);const before=c.active.elapsed;c.step(.025,hero);assert.equal(c.active.elapsed,before);}}hits+=frames(c,hero).length;assert.equal(hits,2);
 c.begin(hero,'p');frames(c,hero,70);c.finish('p',true);assert.equal(frames(c,hero).length,0);
 c.begin(hero,'p');frames(c,hero,70);c.reset();assert.equal(c.finish('p'),null);assert.equal(frames(c,hero).length,0);
});
test('30,60,120fps and delayed frames keep one contact per attack',()=>{
 for(const fps of [30,60,120,12]){const c=createUnarmedCombo();c.tap('mage');assert.equal(frames(c,'mage',fps*2,1/fps).length,1);}
});
test('punch geometry excludes distant, behind, across walls, allies and higher floors',()=>{
 const p={x:0,z:0,y:0,rot:0},e={id:1,x:0,z:1.2,radius:.42,scale:1,alive:true};
 const def=PUNCHES[0];assert.equal(punchTarget(p,[e],flat,def),e);
 assert.equal(punchTarget(p,[{...e,z:3}],flat,def),null);
 assert.equal(punchTarget(p,[{...e,z:-1.2}],flat,def),null);
 assert.equal(punchTarget(p,[{...e,allyTime:2}],flat,def),null);
 assert.equal(punchTarget(p,[e],{...flat,tracePath:()=>({hitObstacle:true})},def),null);
 assert.equal(punchTarget(p,[e],{...flat,groundHeight:()=>4},def),null);
});
function mockBoss(){return {isBoss:true,alive:true,x:0,z:0,aggroRange:16,stun:0,aiState:'chase'};}
test('independent sampled random wait; does not open during a committed combo or telegraph',()=>{
 const a=mockBoss(),b=mockBoss(),p={x:0,z:2};
 tickBossOpening(a,p,DT,{rng:()=>0});tickBossOpening(b,p,DT,{rng:()=>1});
 assert(a.meleeOpening.duration!==b.meleeOpening.duration);
 a.bossCombat={phase:'active'};for(let i=0;i<300;i++)tickBossOpening(a,p,DT,{rng:()=>0});assert(!bossOpeningActive(a));assert.equal(a.meleeOpening.remaining,0);
 a.bossCombat=null;assert(!tickBossOpening(a,p,DT,{rng:()=>0,telegraphs:[{owner:a}]}).open);assert(tickBossOpening(a,p,DT,{rng:()=>0}).started);
 assert(bossOpeningView(a).open);for(let i=0;i<250;i++)tickBossOpening(a,p,DT,{rng:()=>.5});assert(!bossOpeningActive(a));assert(bossOpeningView(a).label==='DEFESA ATIVA');
 tickBossOpening(b,{x:90,z:90},DT);assert.equal(b.meleeOpening,null);
});
function realBoss(key){
 const labels=[],s=createEnemySystem(flat,{state:{quest:{trainingDefeated:true}},awardCoins(){}},{openingRandom:()=>0,onFloatingText:(x,y,z,t)=>labels.push(t)});let e=s.spawnTrainingDummy();Object.assign(e,ENEMY_TEMPLATES.golem,{name:key,meshKey:key,isBoss:true,biomeBoss:key!=='golem',alive:true,dying:false,x:0,z:0,homeX:0,homeZ:0,zone:{x:0,z:0,r:20,tier:'outer'},hp:560,maxHp:560,stun:0,attackCD:0,aiState:'chase',shellActive:true,shellBrokenTimer:0,phase:0,moving:0});
 return {s,e,labels};
}
for(const key of ['golem','colosso','matriarca','escriba','imperatriz','fornalha','artesao'])test(key+' real damage gate and V6 reaction; magic still works outside opening',()=>{
 const {s,e,labels}=realBoss(key),hp=e.hp;
 assert.equal(s.applyDamage(e,20,{directMelee:true,punchV6:{index:0,strong:false}}),0);assert.equal(e.hp,hp);assert.equal(labels.at(-1),'DEFESA');
 assert.ok(s.applyDamage(e,20,{color:'#fff'})>0);assert(e.hp<hp);
 let opened=false;
 for(let i=0;i<1200;i++){s.update(DT,player,()=>{});if(bossOpeningActive(e)){opened=true;break;}}
 assert(opened,'opening must occur after actual combat sequence');assert.equal(e.bossCombat,null);assert.equal(s.telegraphs.filter(t=>t.owner===e).length,0);
 const before=e.hp;assert.ok(s.applyDamage(e,18,{directMelee:true,punchV6:{index:4,strong:false,power:0}})>0);assert(e.hp<before);assert(e.v6BossReaction);
 const beforeStrong=e.hp;assert.ok(s.applyDamage(e,40,{directMelee:true,punchV6:{index:9,strong:true,power:1}})>0);assert(e.hp<beforeStrong);assert(e.stun>=1.79);
 for(let i=0;i<100;i++){s.update(DT,player,()=>{});assert.equal(e.bossCombat,null);}
 resetBossOpening(e);assert.equal(s.applyDamage(e,18,{directMelee:true,punchV6:{index:0}}),0);
});

test('Titã real arena gets a random opening only between moves; returns reset it',async()=>{
 const {REGIONS}=await import('../vale-doom/src/overworld.js');
 const sys=createEnemySystem(flat,{state:{},awardCoins(){}},{openingRandom:()=>0,titanRandom:()=>0});
 const e=sys.spawnArenaGolem(),p={x:REGIONS.arena.x,z:e.z+2.7,y:H(REGIONS.arena.x,e.z+2.7),jump:0,invuln:2};
 e.attackCD=0;let opened=false;
 for(let i=0;i<1800;i++){sys.update(DT,p,()=>{});if(bossOpeningActive(e)){opened=true;break;}}
 assert(opened);assert(e.titanEngaged);assert.equal(e.titanMove,null);
 const hp=e.hp;assert(sys.applyDamage(e,20,{directMelee:true,punchV6:{index:0,strong:false,power:0}})>0);assert(e.hp<hp);assert(e.v6BossReaction);
 p.x+=100;sys.update(DT,p,()=>{});assert(!bossOpeningActive(e));
});

test('actual main input binding handles mobile tap, charge, lost capture and accessibility click',async()=>{
 const fs=await import('node:fs'),vm=await import('node:vm');
 const src=fs.readFileSync(new URL('../vale-doom/src/main.js',import.meta.url),'utf8');
 const binding=src.slice(src.indexOf('    for (const [id, key] of Object.entries(KEY_MAP))'),src.indexOf('    cutButton.onclick'));
 const code=src.slice(src.indexOf('    function beginPunch('),src.indexOf('    function punchContact('));
 const combo=createUnarmedCombo();let now=0,started=0;
 const button={setPointerCapture(){}};const ctx=vm.createContext({KEY_MAP:{melee:'J'},shortcuts:new Map(),$:()=>button,punchCombo:combo,progression:{state:{character:'cogumela'}},punchAllowed:()=>true,performance:{now:()=>now},intent:{clear(){}},syncPunch:a=>{if(a)started++},pressSkill:()=>{combo.tap('cogumela');started++},sfx:{unlock(){}}});
 vm.runInContext('let punchPressTime=0,lastPunchRelease=-Infinity;'+code+binding,ctx);
 const event={button:0,pointerId:7,preventDefault(){}};
 button.onpointerdown(event);now+=70;button.onpointerup(event);button.onclick({detail:1});button.onclick({detail:0});assert.equal(started,1);assert.equal(combo.active.index,0);assert.equal(frames(combo,'cogumela').length,1);
 button.onpointerdown(event);frames(combo,'cogumela',90);now+=1200;button.onpointerup(event);assert.equal(started,2);assert.equal(combo.active.index,9);assert.equal(frames(combo,'cogumela').length,1);
 button.onpointerdown(event);now+=1100;button.onlostpointercapture(event);assert.equal(frames(combo,'cogumela').length,0);assert.equal(started,2);
 now+=400;button.onclick({detail:0});assert.equal(started,3);assert.equal(frames(combo,'cogumela').length,1);
});
