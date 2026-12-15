// Mobile button QA in a disposable instrumented copy; no changes to the game.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const file=path.resolve(process.argv[2]||path.join(__dirname,'../../Clay_Magic_Beta_0_28_Leve.html'));
const routeUrl='https://clay-fungus-qa.local/game';
const prefix='data:text/javascript;base64,';
const hook=`
window.__qaFungus={
  setup(){
    const hand=enemySys.enemies.find(e=>e.kind==='errante');
    const second=enemySys.enemies.find(e=>e.kind==='rachado');
    const selected=[hand,second];
    for(const e of enemySys.enemies){e.alive=selected.includes(e);e.dying=false;e.respawnTimer=100;}
    Object.assign(player,{x:0,y:H(0,1.5),z:1.5,rot:Math.PI,vx:0,vy:0,vz:0,invuln:10});
    Object.assign(hand,{x:0,z:.3,y:H(0,.3),hp:hand.maxHp,allyTime:0,stun:10});
    Object.assign(second,{x:1.4,z:-6.6,y:H(1.4,-6.6),hp:second.maxHp,allyTime:0,stun:10});
    graft.reset();action=null;clearInput();
    this.hand=hand;this.second=second;
  },
  prepareThrow(){
    Object.assign(player,{x:0,y:H(0,1.5),z:1.5,rot:Math.PI,vx:0,vy:0,vz:0,invuln:10});
    Object.assign(this.hand,{x:0,z:-4.6,y:H(0,-4.6),attackCD:0,stun:0,allyTime:0});
    Object.assign(this.second,{x:.7,z:-6.15,y:H(.7,-6.15),stun:20,allyTime:0});
    action=null;clearInput();
  },
  data(){
    return {energy:graft.state.energy,grants:graft.state.reboteCharges,dashCD:graft.state.cd.dash,
      shots:!!graft.state.repasse,casts:graft.state.castCount,ally:this.hand?.allyTime??0,
      other:this.second?.allyTime??0,otherHP:this.second?.hp??null,handHP:this.hand?.hp??null,
      x:player.x,z:player.z};
  },
};
`;
function inj(html){
  return html.replace(/(<script type="importmap">)(.*?)(<\/script>)/s,(_,s,j,e)=>{
    const map=JSON.parse(j), key='@clay/main.js';
    const source=Buffer.from(map.imports[key].slice(prefix.length),'base64').toString();
    const mark='      // Telemetry hook for automated QA';
    assert.ok(source.includes(mark));
    map.imports[key]=prefix+Buffer.from(source.replace(mark,'      if(!window.__qaFungus){'+hook+'}\n'+mark)).toString('base64');
    return s+JSON.stringify(map)+e;
  });
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:386,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL.*Error|shader.*(error|compilation)/i.test(m.text()))errors.push(m.text().slice(0,240));});
    const html=inj(fs.readFileSync(file,'utf8'));
    await page.addInitScript(()=>localStorage.setItem('clay_magic_os_moldados_v1',JSON.stringify({character:'cogumela'})));
    await page.route(routeUrl,r=>r.fulfill({contentType:'text/html',body:html}));
    await page.goto(routeUrl,{waitUntil:'domcontentloaded'});
    const wait=(f,a=null,t=35000)=>page.waitForFunction(f,a,{timeout:t});
    await wait(()=>window.__game?.character==='cogumela'&&window.__qaFungus);
    await page.evaluate(()=>window.__qaFungus.setup());
    const read=()=>page.evaluate(()=>window.__qaFungus.data());
    const tap=id=>page.locator('#'+id).tap({timeout:10000});
    const tapDashCoordinate=async()=>{
      const b=await page.locator('#dash').boundingBox();
      await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
    };
    await tapDashCoordinate();
    assert.equal((await read()).casts,0);
    await tap('melee');
    await wait(()=>window.__qaFungus.data().energy===1);
    assert.equal((await read()).grants,0);
    const afterMelee=await read();
    await tapDashCoordinate();
    assert.equal((await read()).casts,afterMelee.casts);
    await tap('spell');
    await wait(()=>window.__qaFungus.data().grants===2);
    const afterSpell=await read();
    await tap('dash');
    await wait(()=>window.__qaFungus.data().dashCD>0);
    const afterDash=await read();
    assert.equal(afterSpell.grants-afterDash.grants,1);
    assert.equal(afterSpell.energy-afterDash.energy,1);
    assert.ok(Math.hypot(afterSpell.x-afterDash.x,afterSpell.z-afterDash.z)>.3);
    await page.evaluate(()=>window.__qaFungus.prepareThrow());
    const before=await read();
    await tap('exile');
    await wait(()=>window.__qaFungus.data().shots);
    assert.equal((await read()).ally,0);
    if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'-flight.png'});
    await wait(()=>window.__qaFungus.data().ally>0);
    const converted=await read();
    assert.equal(converted.other,0);
    assert.equal(converted.energy,before.energy);
    assert.equal(converted.grants,before.grants);
    assert.equal(converted.handHP,before.handHP);
    if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'-ally.png'});
    await wait(hp=>window.__qaFungus.data().otherHP<hp,converted.otherHP);
    await wait(()=>window.__qaFungus.data().ally===0,null,50000);
    assert.deepEqual(errors,[]);
    console.log('Touch: empty and melee-only Rebote rejected; Enxerto granted 2, Rebote spent 1; projectile visibly delayed conversion, retained resources, ally attacked enemy and expired.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
