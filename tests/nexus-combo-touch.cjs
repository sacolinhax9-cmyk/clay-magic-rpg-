const assert=require('node:assert/strict');
const {chromium}=require('playwright');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:386,height:740},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,250));});
  const wait=(fn,arg=null,timeout=40000)=>page.waitForFunction(fn,arg,{timeout});
  await page.goto(process.env.CLAY_URL,{waitUntil:'domcontentloaded'});
  await wait(v=>v?window.__game?.version===v:!!window.__game,process.env.BETA||null);
  await page.locator('#characters').tap();
  await page.locator('button[data-hero=nexus]').tap();
  await wait(()=>window.__game?.originalNexus||window.__game?.optimizedNexus,null,110000);
  await page.locator('[data-motion=melee]').tap();
  for(const beat of [0,1,2])await wait(b=>window.__game.previewFrame?.action==='melee'&&window.__game.previewFrame.combo===b,beat);
  await page.locator('#equip').tap();
  await wait(()=>window.__game.character==='nexus'&&!window.__game.modalOpen);
  const first=await page.evaluate(()=>window.__game.meleeImpacts);
  const tap=()=>page.evaluate(()=>{
    const el=document.querySelector('#melee'),{x,y,width,height}=el.getBoundingClientRect();
    return {x:x+width/2,y:y+height/2};
  }).then(({x,y})=>page.touchscreen.tap(x,y));
  await tap();
  for(const beat of [0,1,2]){
   await wait(({beat,count})=>window.__game.meleeWindup&&window.__game.visualCombo===beat&&window.__game.meleeImpacts===count,{beat,count:first+beat});
   // Queue one real tap while the previous swing is preparing.
   if(beat<2)await tap();
   await wait(n=>window.__game.meleeImpacts===n,first+beat+1);
  }
  await page.waitForTimeout(1300);
  assert.equal(await page.evaluate(()=>window.__game.meleeImpacts),first+3);
  assert.deepEqual(errors,[]);
  console.log('Nexus touch: three preview beats, live sweep/backhand/overhead, one timed impact per tap.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
