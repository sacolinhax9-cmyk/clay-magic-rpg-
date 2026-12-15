const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:386,height:740},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,260));});
  await page.goto(process.env.CLAY_URL,{waitUntil:'domcontentloaded'});
  const wait=(fn,arg=null,t=30000)=>page.waitForFunction(fn,arg,{timeout:t});
  const state=()=>page.evaluate(()=>window.__game);
  await wait(v=>window.__game?.version===v,process.env.BETA||'Beta 0.14');
  const point=async name=>{const q=await page.locator('#'+name).boundingBox();return {x:q.x+q.width/2,y:q.y+q.height/2};};
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const heroNeedsNexus=h=>h==='nexus';
  const pick=async h=>{
    await page.locator('#characters').tap();
    await page.locator('button[data-hero='+h+']').tap();
    if(heroNeedsNexus(h)){
      await wait(()=>window.__game.originalNexus||window.__game.optimizedNexus,null,110000);
      assert.equal(await page.locator('#nexus-file, #nexus-visual').count(),0);
    }
    await page.locator('#equip').tap();
    await wait(h=>window.__game.character===h&&!window.__game.modalOpen,h);
  };
  if(process.env.EXACT){
    await pick('nexus');
    await wait(()=>window.__game.originalNexus,null,110000);
    assert.match(await page.locator('#nexus-status').textContent(),/original.*4K/i);
    assert.deepEqual(errors,[]);
    console.log('Nexus original loaded from embedded bytes, no file input'); return;
  }
  if(!process.env.NEXUS_ONLY){
  await wait(()=>window.__game.danger.some(x=>x[5]));
  await page.locator('#dash').tap();
  if((await state()).training==='dodge'){
    const j=await point('joy');
    await touch('touchStart',{...j,id:1});
    await touch('touchMove',{x:j.x+34,y:j.y,id:1});
    await wait(()=>window.__game.training==='skill',null,40000);
    await touch('touchEnd');
  }
  await wait(()=>window.__game.training==='skill',null,40000);
  await page.locator('#spell').tap();
  await wait(()=>window.__game.training==='complete'&&window.__game.fragments>=1,null,12000).catch(async e=>{console.log(await state(),await page.locator('#quest-obj').textContent());throw e});
  console.log('Training: pulse, dodge, Rasura, fragment OK');
  }
  for(const hero of process.env.NEXUS_ONLY?['nexus']:['mage','cogumela',...(process.env.WITH_NEXUS?['nexus']:[])]){
    await pick(hero);
    const before=(await state()).meleeImpacts;
    // Do not rely on whether there is a target; a whiff must still follow the contact timeline.
    await page.locator('#melee').tap();
    await wait(()=>window.__game.meleeWindup);
    assert.equal((await state()).meleeImpacts,before);
    await wait(n=>window.__game.meleeImpacts===n+1,before);
    console.log(hero,'windup then one contact OK');
  }
  assert.deepEqual(errors,[]);
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
