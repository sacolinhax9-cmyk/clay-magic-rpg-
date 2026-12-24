import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const src=fs.readFileSync(process.env.CLAY_MAIN_SOURCE||new URL('../vale-doom/src/main.js',import.meta.url),'utf8');
const get=(src,start,end)=>{const a=src.indexOf(start),b=src.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,[start,end].join(';'));return src.slice(a,b);};
function harness(src){
 const ctx=vm.createContext({});
 vm.runInContext(`
const nodes=new Map();
const dom=()=>({style:{},classList:{toggle(){}},setPointerCapture(id){captures.push(id)}});
const $=id=>{if(!nodes.has(id))nodes.set(id,dom());return nodes.get(id)};
const canvas=$("game"),runButton=$("run");
canvas.clientHeight=320;
const captures=[],zoomPointers=new Map(),runPointers=new Set(),keys=new Set(['KeyW','ShiftLeft']);
const player={vx:2.7,vz:1.7,vy:0,gaitAir:false,rot:0,pivot:{}};
const combat={state:{ultimate:false}};
const sfx={unlock(){},jump(){},tone(){}};
let action=null,joyId=null,joyX=.8,joyY=.3,drag=null,pinch=null,yawVel=0.1;
let targetDist=8.6,targetYaw=0,targetPitch=.4,manualCamCooldown=0,yaw=0,castVisual=null;
let cutAim=false, cutDrag=null,freeLook=false,cogumelaFailed=true,energyStatus='error',energyRig=null,drawStage=()=>{};
let clearedUi=0,heroID='mage',ctxAction='shrine';
const progression={state:{character:heroID}};
const usingCogumela=()=>false,usingEnergy=()=>false,usingNexus=()=>false;
const setFreeLook=enable=>{freeLook=enable};
const takeoffSource=()=>null;
const createStage=()=>({});const assets={},cogumela={},world={},drawNexus={},mageMotion={},drawEnergy={};
const ui={isModalOpen:false,notice(){},flashSkill(){},openAltar(){clearedUi++},openElder(){clearedUi++}};
const explorer={open:false},menu={isOpen:false,open(){this.isOpen=true}};
const doom={cast:false};
let expeditionCalls=0, evadeCalls=0;
const expeditions={journalOpen:false,interact(){expeditionCalls++;}};
const evade={active:false,start(){evadeCalls++;this.active=true;return true},cancel(){this.active=false}};
const evadeButton=$('evade'),miraButton=$('target-lock');
const npcJobs={open:false,interact(){}};
const targetLock={clear(){}};
const graft={state:{}},nexus={state:{fields:[]}},darkBlades={state:{}},energyKit={state:{}};
const staffTaps={reset(){}}, intent={clear(){}},nexusCombo={reset(){}};
const resetPunch=()=>{if(action?.unarmed)action=null};
const syncRunButton=()=>{},getInteractionContext=()=>({action:ctxAction});
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
function pe(id,x,y,button=0,pointerType='touch'){return{pointerId:id,pointerType,button,clientX:x,clientY:y,type:'pointerup',preventDefault(){}}}
`,ctx);
 vm.runInContext(get(src,'    function triggerInteract()','    // ---- BIND CONTROLS'),ctx);
 vm.runInContext(get(src,'    function clearInput()', '    function interruptInput()'),ctx);
 vm.runInContext(get(src,'    function openCharacters()', "    $('characters').onclick"),ctx);
 vm.runInContext(get(src,'    // Camera pointer drag','    // Resize only while drawing'),ctx);
 vm.runInContext(get(src,src.includes('const interactButton=')?'    const interactButton=':"    $('interact-btn').onpointerdown",'    let freeLook = false;'),ctx);
 vm.runInContext(get(src,'    const jumpButton=','    runButton.onpointerdown'),ctx);
 return input=>vm.runInContext(input,ctx);
}
const tests=[
 ['dois dedos ignoram um terceiro',`canvas.onpointerdown(pe(1,0,0));canvas.onpointerdown(pe(2,100,0));canvas.onpointerdown(pe(3,120,0));canvas.onpointermove(pe(2,140,0));zoomPointers.size===2&&targetDist<8.6`],
 ['soltar dedo não capturado não cancela pinça',`canvas.onpointerdown(pe(1,0,0));canvas.onpointerdown(pe(2,100,0));canvas.onpointerup(pe(3,120,0));canvas.onpointermove(pe(2,140,0));targetDist<8.6`],
 ['toques coincidentes não travam zoom no máximo',`canvas.onpointerdown(pe(1,10,0));canvas.onpointerdown(pe(2,100,0));canvas.onpointermove(pe(2,10,0));targetDist===8.6`],
 ['roda com delta em linhas',`canvas.onwheel({deltaY:3,deltaMode:1,preventDefault(){}});Math.abs(targetDist-8.96)<.000001`],
 ['roda com delta em página',`canvas.onwheel({deltaY:1,deltaMode:2,preventDefault(){}});Math.abs(targetDist-11)<.000001`],
 ['normal e direito funcionam, meio não inicia câmera',`canvas.onpointerdown(pe(1,10,0,1,'mouse'));canvas.onpointerdown(pe(2,10,0,2,'mouse'));zoomPointers.size===1&&zoomPointers.has(2)`],
 ['pular com ativação acessível',`$('jump').onclick?.({detail:0});player.gaitAir&&player.vy===6.35`],
 ['clique comum não repete pulo acionado por toque',`$('jump').onclick?.({detail:1});!player.gaitAir`],
 ['mapa não permite pulo escondido',`explorer.open=true;jump();!player.gaitAir`],
 ['interagir com ativação acessível',`$('interact-btn').onclick?.({detail:0});clearedUi===1`],
 ['Grimório no mundo limpa direção, câmera e impulso',`freeLook=true;triggerInteract();clearedUi===1&&keys.size===0&&player.vx===0&&player.vz===0&&freeLook===false&&yawVel===0`],
 ['abrir seletor libera retry da Maga em outro personagem',`openCharacters();energyStatus==='idle'&&menu.isOpen`],
 ['diário de exploração visível bloqueia pulo',`expeditions.journalOpen=true;jump();!player.gaitAir`],
 ['diário de exploração visível bloqueia esquiva',`expeditions.journalOpen=true;evadeButton.onclick({detail:0});evadeCalls===0`],
 ['esquiva acessível usa o botão sem duplicar clique',`evadeButton.onclick({detail:1});evadeButton.onclick({detail:0});evadeCalls===1&&evade.active`],
 ['pulo está bloqueado enquanto a esquiva estiver ativa',`evade.active=true;jump();!player.gaitAir`],
 ['interação de expedição encaminha apenas uma vez',`ctxAction='vale-exploration';$('interact-btn').onclick({detail:1});$('interact-btn').onclick({detail:0});expeditionCalls===1&&clearedUi===0`],
];
for(const [name,code] of tests)test(name,()=>assert.equal(Boolean(harness(src)(code)),true));
