const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const src=process.env.CLAY_HTML||path.resolve(__dirname,'../../Clay_Magic_Beta_0_27_Leve.html');
const tmp='/tmp/clay-repasse-'+process.pid+'.html';
const hook=`
if(!window.__repasseQA) window.__repasseQA={
 setup() {
  const a=enemySys.enemies.find(x=>x.kind==='training');
  for(const e of enemySys.enemies) e.alive=false;
  Object.assign(a,{x:0,z:1.6,hp:110,alive:true,stun:40});
  const b={...a,id:901,z:3.6}, c={...a,id:902,z:5.1};
  enemySys.enemies.push(b,c);
  Object.assign(player,{x:0,z:.2,y:H(0,.2),rot:0,vx:0,vy:0,vz:0,invuln:20});
  this.refs=[a,b,c]; this.graft=graft;
 },
 result(){return {targets:this.refs.map(({hp,z})=>({hp,z})),inFlight:!!this.graft.state.repasse};}
};
`;
(async()=>{
 const s=fs.readFileSync(src,'utf8').replace(/(<script type="importmap">)(.*?)(<\/script>)/s,(_,a,json,c)=>{
  const m=JSON.parse(json),key='@clay/main.js',k='data:text/javascript;base64,';
  const old=Buffer.from(m.imports[key].slice(k.length),'base64').toString('utf8');
  const mark='      // Telemetry hook for automated QA';assert.ok(old.includes(mark));
  m.imports[key]=k+Buffer.from(old.replace(mark,hook+'\n'+mark)).toString('base64');
  return a+JSON.stringify(m)+c;
 });
 fs.writeFileSync(tmp,s);
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:386,height:740},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(tmp).href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__game?.version==='Beta 0.27'&&window.__repasseQA);
  await p.locator('#characters').tap();await p.locator('[data-hero=cogumela]').tap();await p.locator('#equip').tap();
  await p.waitForFunction(()=>window.__game.character==='cogumela'&&!window.__game.modalOpen);
  await p.evaluate(()=>window.__repasseQA.setup());
  await p.locator('#exile').tap();
  await p.waitForFunction(()=>{const q=window.__repasseQA.result();return q.targets[0].hp<110&&!q.inFlight},null,{timeout:20000});
  const result=await p.evaluate(()=>window.__repasseQA.result());
  assert.deepEqual(result.targets.map(e=>e.hp),[93,101,110]);
  assert.ok(result.targets[0].z>1.8&&result.targets[0].z<3.6);
  assert.ok(result.targets[1].z>3.6&&result.targets[1].z<5.1);
  assert.ok(Math.abs(result.targets[2].z-5.1)<.01);
  assert.deepEqual(errors,[]);
  console.log('Repasse por toque: primeiro alvo para, segundo recebe o impulso, terceiro não recebe dano.',result);
 }finally{await browser.close();fs.rmSync(tmp,{force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
