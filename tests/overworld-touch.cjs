const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const file=process.env.CLAY_URL||'http://127.0.0.1:8429/';
const hook=`
if(!window.__worldQA)window.__worldQA={
 start(){this.position(0,-18);},
 position(x,z){Object.assign(player,{x,y:H(x,z),z,vx:0,vz:0,vy:0,rot:Math.PI,invuln:30});camX=x;camZ=z;yaw=0;},
 nearBoss(){
  const e=enemySys.enemies.find(e=>e.farmGolem&&e.alive);
  this.position(e.x,e.z+1.65); e.stun=15; e.hp=1; e.shellActive=false; e.shellBrokenTimer=15;
 },
 state(){return {quest:progression.state.quest, farm:enemySys.enemies.find(e=>e.farmGolem)?.hp??null,
   priests:enemySys.enemies.filter(e=>e.kind==='rachado').map(e=>e.zone===REGIONS.ruins)};}
};
`;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:393,height:760},isMobile:true,hasTouch:true});
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/src/main.js*',async r=>{
   const a=await r.fetch();const s=await a.text();const m='      // Telemetry hook for automated QA';assert.ok(s.includes(m));
   await r.fulfill({response:a,body:s.replace(m,hook+'\n'+m)});
  });
  await p.goto(file,{waitUntil:'domcontentloaded'});
  const ready=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:35000});
  await ready(()=>window.__game?.version==='Beta 0.29'&&window.__worldQA);
  await p.locator('#open-explorer-map').tap();
  assert.ok(await p.locator('#explorer-map').isVisible());
  assert.match(await p.locator('#map-location').innerText(),/Clareira/);
  if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'-map.png'});
  await p.locator('#close-explorer-map').tap();
  await p.evaluate(()=>window.__worldQA.start());
  const q0=await p.evaluate(()=>window.__worldQA.state());
  assert.deepEqual(q0.priests,[true,true,true]);
  const cdp=await p.context().newCDPSession(p);
  const box=await p.locator('#joy').boundingBox(), cx=box.x+box.width/2,cy=box.y+box.height/2;
  const joy=async (dy,fn)=>{
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy,id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx,y:cy+dy,id:1}]});
   try{await fn();}finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  };
  await joy(-41,()=>ready(()=>window.__game.z<-22&&window.__game.farmGolemAlive));
  await p.evaluate(()=>window.__worldQA.nearBoss());
  await p.locator('#melee').tap();
  await ready(()=>window.__game.arenaXP===100&&!window.__game.farmGolemAlive);
  assert.deepEqual(await p.evaluate(()=>window.__worldQA.state().quest),q0.quest);
  await joy(41,()=>ready(()=>window.__game.z>-21.2));
  await joy(-41,()=>ready(()=>window.__game.farmGolemAlive));
  assert.equal(await p.evaluate(()=>window.__worldQA.state().farm),460);
  await p.locator('#open-explorer-map').tap();
  assert.match(await p.locator('#map-xp').innerText(),/100 XP/);
  assert.match(await p.locator('#map-location').innerText(),/Arena/);
  await p.locator('#close-explorer-map').tap();
  if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'-arena.png'});
  await p.reload({waitUntil:'domcontentloaded'});
  await ready(()=>window.__game?.arenaXP===100);
  assert.deepEqual(errs,[]);
  console.log('Touch crossed original edge into ring; Golem melee win grants 100 XP, story unchanged; exit/re-entry respawns; reload restores XP.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
