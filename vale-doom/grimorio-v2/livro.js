import * as T from 'three'
import {bookViewport} from './book-display.mjs'
import {GLTFLoader} from './vendor/addons/loaders/GLTFLoader.js'
const canvas=document.querySelector('canvas'),pan=canvas.parentNode,note=document.querySelector('p')
const test=new URLSearchParams(location.search).has('captura')
const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.7,2.7,1.69,-1.69,.1,20)
camera.position.set(1.25,8,0);camera.up.set(0,0,-1);camera.lookAt(1.25,0,0)
const api=window.frameElement?.clayGrimoire
const ray=new T.Raycaster(),controls={},papers={}
let data=null
const sync=()=>{data=api?.state()??null}
sync()
const names=['Inventário','Atributos','Feitiços','Artefatos']
let renderer,mixer,model,frame=1,chapter=-1,busy=false,down,focus=null,cover
const remain=()=>data?.points??0
const small=()=>innerWidth<735&&innerWidth<innerHeight
const smooth=t=>t*t*(3-2*t)
const stops=[0,72,114,156,198]
const fold=q=>q<=72?10+q:q<=114?109+q-72:q<=156?174+q-114:239+q-156
let pos=0,velocity=0,dest=-1,clock=0,panFrom=0,panTo=0,panStart=null
let ignorePan=false,lastWidth=0,lastHeight=0,pressed=null,shadows,contextLost=false,redrawPending=false
const range=()=>Math.max(0,pan.scrollWidth-pan.clientWidth)
function size(){
 const previous=range()?pan.scrollLeft/range():0
 if(!pan.clientWidth||!pan.clientHeight)return
 const {width:w,height:h}=test?{width:innerWidth,height:Math.round(innerWidth/1.6)}:bookViewport(pan.clientWidth,pan.clientHeight,small())
 if(w===lastWidth&&h===lastHeight)return
 lastWidth=w;lastHeight=h
 renderer.setPixelRatio(test?1:Math.min(1.8,devicePixelRatio,1800/w))
 renderer.setSize(w,h)
 pan.scrollLeft=range()*(chapter===-1&&!busy ? .5 : previous)
 if(model){draw(frame);if(!busy)status()}
}
// Os dois lados pertencem à mesma folha. Não inferir visibilidade pelo capítulo:
// no primeiro e último quadro da dobra, só uma das faces está exposta.
const turns=[[26,65],[34,74],[42,82],[109,151],[174,216],[239,281]]
const leaves=[]
function expose(f){
 let left=-1,right=0
 for(const [start,end] of turns){
  if(f>=end)left++
  if(f>start)right++
 }
 for(const {index,sheet,parts} of leaves){
  const visible=index>=left&&index<=right
  sheet.visible=visible
  // Somente entre os dois limites há uma folha em movimento. Manter as
  // duas superfícies opacas nessa faixa para o teste de profundidade 3D.
  for(const o of parts){
   const side=o.userData.face
   const exposed=visible&&(index!==left||side===-1)&&(index!==right||side===1)
   o.visible=exposed&&o.name!=='Reset'
  }
 }
}
function draw(f){
 frame=f
 mixer.setTime(f/30)
 expose(f)
 camera.position.x=1.25*(1-smooth(T.MathUtils.clamp((f-10)/42,0,1)))
 canvas.dataset.frame=f.toFixed(3)
 if(contextLost)return
 if(shadows)renderer.shadowMap.needsUpdate=true
 renderer.render(scene,camera)
}
function requestDraw(){
 if(redrawPending||!model||contextLost)return
 redrawPending=true
 requestAnimationFrame(()=>{redrawPending=false;if(!busy)draw(frame)})
}
function active(id){
 if(id.startsWith('Nav'))return Math.floor(+id.split('_')[1]/2)===chapter
 if(id.startsWith('Up'))return chapter===1 && !data?.attrs[+id.at(-1)]?.disabled && remain()>0
 if(id.startsWith('Buy'))return chapter===2 && data?.spells[+id.at(-1)] && !data.spells[+id.at(-1)].disabled
 return false
}
function hit(e){
 if(!model)return null
 const b=canvas.getBoundingClientRect()
 ray.setFromCamera(new T.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height),camera)
 const {x,z}=ray.ray.origin
 if(!busy&&chapter===-1)return ray.intersectObject(cover,true).length?'Open':null
 if(Math.abs(x)<.105&&Math.abs(z)<1.58)return busy&&dest===-1?'Reverse':'Close'
 if(busy&&frame<=82){
  if(ray.intersectObject(cover,true).length||Math.abs(x)<2.4&&Math.abs(z)<1.45)return 'Reverse'
 }
 const candidates=[]
 for(const [id,o] of Object.entries(controls)){
  if(!o.visible||!(busy?id.startsWith('Nav'):active(id)))continue
  if(busy)o.traverse(m=>{if(m.isSkinnedMesh)m.computeBoundingSphere()})
  const h=ray.intersectObject(o,true)[0]
  if(h)candidates.push([h.distance,id])
 }
 if(!candidates.length)return null
 candidates.sort((a,b)=>a[0]-b[0])
 if(busy){
  for(let k=0;k<7;k++){
   const leaf=model.getObjectByName('Folha_'+k)
   if(!leaf.visible)continue
   leaf.traverse(m=>{if(m.isSkinnedMesh)m.computeBoundingSphere()})
   const h=ray.intersectObject(leaf,true)[0]
   if(h&&h.distance<candidates[0][0]-.003)return null
  }
 }
 return candidates[0][1]
}
// Comprimir o relevo até a superfície da folha no espaço de repouso da armadura.
// A ancoragem inferior e os pesos dos vértices permanecem intactos.
function pressure(id,v){
 const o=controls[id];if(!o)return
 const sign=o.userData.face
 o.traverse(m=>{
  if(!m.isMesh)return
  const a=m.geometry.attributes.position
  if(!m.userData.y)m.userData.y=Array.from({length:a.count},(_,k)=>a.getY(k))
  for(let k=0;k<a.count;k++){
   const x=a.getX(k),u=Math.min(1,x/.30),z0=(4-Number(o.parent.name.split('_').at(-1)))*.068
   const base=z0*u*(2-u)+.0015*Math.sin(Math.PI*x/2.4)+sign*.007
   const y=m.userData.y[k]
   a.setY(k,y-(y-base)*.38*v)
  }
  a.needsUpdate=true
 })
}
function highlight(id,press=false){
 if(pressed&&(!press||pressed!==id))pressure(pressed,0)
 pressed=press?id:null
 if(pressed)pressure(pressed,1)
 for(const key of new Set([focus,id])){
  controls[key]?.traverse(o=>{
   if(!o.isMesh||o.userData.bookLabel)return
   const m=o.material,metal=m.metalness>.18
   m.emissive.setHex(key!==id?o.userData.glow:metal?(press?0xda842b:0x653216):(press?0x2c1205:0x100704))
   if(key===id&&press&&!metal)m.color.copy(o.userData.tint).multiplyScalar(.63)
   else if(key===focus)m.color.copy(o.userData.tint)
  })
 }
 focus=id;canvas.style.cursor=id?'pointer':'default'
 canvas.dataset.pressed=pressed||''
 if(!busy)requestDraw()
}
function status(){
 let str=chapter===-1?'Toque na capa para abrir':[
  'Inventário e equipamentos',
  'Nível '+(data?.level??'—')+' · '+remain()+' pontos livres'+(data?.protected?' · Save protegido':''),
  (data?.coins??0)+' moedas · Toque no botão do feitiço para comprar, equipar ou desequipar',
  'Artefatos · Espaço reservado'
 ][chapter]
 if(small()&&chapter!==-1)str+='  ·  Arraste para ver a outra página'
 else if(chapter!==-1)str+='  ·  Toque na lombada para fechar'
 note.textContent=str
}
function restoreUV(i){
 const p=papers[i],c=p.ctx;c.drawImage(p.source,0,0);c.font='bold 50px Georgia, serif';c.fillStyle='#79321e';c.textAlign='center';c.textBaseline='middle';p.map.needsUpdate=true;return c
}
// Only replace the printed strings. The original foliage, sword art, clay
// reliefs, inventory niches, borders and page materials stay untouched.
function patchText(i,line,x,y,w,h,sy,font='bold 43px Georgia',ink='#79321e'){
 const p=papers[i];if(!p)return
 const c=p.ctx
 c.drawImage(p.source,x-w/2,sy,w,h,x-w/2,y-h/2,w,h)
 c.font=font;c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle'
 c.fillText(line,x,y,w-10);p.map.needsUpdate=true
}
const buttonLabels=[]
function makeButtonLabel(button,j){
 // Bind four label corners to the same page skeleton as the embossed lettering.
 const old=button.children.find(m=>m.isSkinnedMesh&&m.material.name==='Marfim')
 if(!old)return
 const g=new T.BufferGeometry(),center=j?1.115:1.285,depth=j?-.034:-.031
 const vertices=[[center-.41,depth,.979],[center+.41,depth,.979],[center+.41,depth,.841],[center-.41,depth,.841]]
 const ap=old.geometry.attributes.position,si=old.geometry.attributes.skinIndex,sw=old.geometry.attributes.skinWeight
 const indices=[],weights=[]
 for(const [x,y,z] of vertices){
  let d=Infinity,k=0
  for(let i=0;i<ap.count;i++){const n=(ap.getX(i)-x)**2+(ap.getZ(i)-z)**2;if(n<d){d=n;k=i}}
  indices.push(si.getX(k),si.getY(k),si.getZ(k),si.getW(k))
  weights.push(sw.getX(k),sw.getY(k),sw.getZ(k),sw.getW(k))
 }
 g.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3))
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 const flip=j===0
 g.setAttribute('uv',new T.Float32BufferAttribute(flip?[1,0,0,0,0,1,1,1]:[0,0,1,0,1,1,0,1],2))
 g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals()
 const tex=document.createElement('canvas');tex.width=384;tex.height=88
 const ctx=tex.getContext('2d'),map=new T.CanvasTexture(tex);map.colorSpace=T.SRGBColorSpace
 const label=new T.SkinnedMesh(g,new T.MeshBasicMaterial({map,transparent:true,alphaTest:.25,side:T.DoubleSide,forceSinglePass:true}))
 label.bind(old.skeleton,old.bindMatrix);label.frustumCulled=false;label.raycast=()=>{}
 label.userData.bookLabel=true
 old.visible=false;button.add(label)
 buttonLabels[j]={ctx,map}
}
function updateButton(j,label){
 const b=buttonLabels[j];if(!b)return
 b.ctx.clearRect(0,0,384,88)
 b.ctx.font='bold 65px Georgia';b.ctx.textAlign='center';b.ctx.textBaseline='middle'
 b.ctx.strokeStyle='#31222a';b.ctx.lineWidth=7;b.ctx.strokeText(label,192,44,360)
 b.ctx.fillStyle='#ffedc2';b.ctx.fillText(label,192,44,360);b.map.needsUpdate=true
}
let lastDataKey=null
const lastPaperKey=[]
function updatePaper(i,key,write){
 if(!papers[i]||lastPaperKey[i]===key)return
 restoreUV(i);write();lastPaperKey[i]=key
}
function refresh(){
 sync()
 const dataKey=JSON.stringify(data)
 if(dataKey===lastDataKey){status();return}
 const a=data?.attrs??[]
 const coins=`Moedas: ${data?.coins??0} · Fragmentos: ${data?.fragments??0}/8`
 updatePaper(0,coins,()=>patchText(0,coins,600,1225,770,70,1380))
 const equipped='Equipado: '+(data?.equipped??[]).filter(v=>v&&v!=='Vazio').join(' · ')
 updatePaper(1,equipped,()=>patchText(1,equipped,600,1225,920,70,1380,'bold 36px Georgia'))
 updatePaper(2,JSON.stringify(a.map(v=>v.rank)),()=>a.forEach((v,i)=>{
  const p=papers[2];p.ctx.font='bold 38px Georgia';p.ctx.fillStyle='#79321e'
  p.ctx.fillText(v.rank,650,560+i*191,120)
 }))
 const points=`NV. ${data?.level??'—'} · ${remain()} PONTOS LIVRES`
 updatePaper(3,points,()=>patchText(3,points,600,1012,770,70,1380,'bold 40px Georgia','#15433c'))
 for(let j=0;j<2;j++){
  const side=data?.spells[j];if(!side)continue
  updatePaper(4+j,side.label,()=>{
   patchText(4+j,side.label,600,1049,600,70,1380,'bold 49px Georgia')
   updateButton(j,side.label.split(' · ')[0])
  })
 }
 for(let j=0;j<4;j++)controls['Up_'+j]?.traverse(o=>{
  if(o.isMesh)o.material.color.copy(o.userData.tint).multiplyScalar(a[j]?.disabled?.48:1)
 })
 lastDataKey=dataKey
 status();requestDraw()
}
function rest(){
 busy=false;canvas.dataset.chapter=String(chapter)
 for(const [id,o] of Object.entries(controls))if(active(id))o.traverse(m=>{if(m.isSkinnedMesh)m.computeBoundingSphere()})
 status()
}
let origin=-1
function go(to){
 if(to>3||to< -1||to===dest)return
 origin=busy?dest:chapter;dest=to
 canvas.dataset.chapter='moving';canvas.dataset.target=String(to)
 note.textContent=to===-1?'Fechando o grimório…':names[to]
 panFrom=range()?pan.scrollLeft/range():0;panTo=to===-1 ? .5 : 0
 ignorePan=false;panStart=null
 if(!busy){busy=true;clock=0;requestAnimationFrame(move)}
}
function move(now){
 const goal=stops[dest+1]
 const dt=clock?Math.max(.001,Math.min(.12,(now-clock)/1000)):1/60;clock=now
 const d=goal-pos,sign=Math.sign(d)
 const speed=pos<72?42:Math.abs(d)>48?63:46
 const desired=sign*Math.min(speed,Math.sqrt(2*400*Math.abs(d)))
 velocity+=T.MathUtils.clamp(desired-velocity,-dt*400,dt*400)
 let next=pos+velocity*dt
 if(Math.abs(d)<.02||sign*(goal-next)<=0||matchMedia('(prefers-reduced-motion: reduce)').matches)next=goal
 pos=T.MathUtils.clamp(next,0,198)
 if(panStart===null)panStart=now
 if(!ignorePan&&range()>0){
  const u=pos===goal?1:Math.min(1,(now-panStart)/680)
  pan.scrollLeft=range()*(panFrom+(panTo-panFrom)*smooth(u))
 }
 draw(fold(pos))
 if(pos===goal){
  chapter=dest;velocity=0;clock=0;rest()
 }else requestAnimationFrame(move)
}
function action(id){
 if(!id)return
 if(id==="Reverse")return go(origin)
 if(id==='Open')return go(0)
 if(id==='Close')return go(-1)
 if(id.startsWith('Nav'))return go(+id.at(-1))
 if(busy||!active(id))return
 const j=+id.at(-1)
 if(id.startsWith('Up'))api?.action('attribute',j)
 if(id.startsWith('Buy'))api?.action('spell',j)
 refresh()
}
function cancel(){
 down=null
 if(pressed||focus)highlight(null)
}
canvas.onpointerdown=e=>{
 if(!model||!e.isPrimary||e.button!==0){cancel();return}
 if(busy)ignorePan=true
 const k=hit(e)
 down={x:e.clientX,y:e.clientY,k,id:e.pointerId,left:pan.scrollLeft,top:scrollY}
 if(k){e.preventDefault();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);highlight(k,true)}
}
canvas.onpointermove=e=>{
 if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>8){ignorePan=true;cancel();return}
 if(!busy&&model&&!down&&e.pointerType==='mouse'){
  const k=hit(e);if(focus!==k)highlight(k)
 }
}
canvas.onpointerup=e=>{
 if(!down||down.id!==e.pointerId)return
 const {x,y,k,left,top}=down;down=null
 const valid=Math.abs(top-scrollY)<5&&Math.abs(left-pan.scrollLeft)<5&&Math.hypot(e.clientX-x,e.clientY-y)<9
 if(k)highlight(null)
 if(valid&&k&&(busy||hit(e)===k))action(k)
}
canvas.addEventListener('contextmenu',e=>e.preventDefault())
canvas.addEventListener('dragstart',e=>e.preventDefault())
canvas.onpointerleave=()=>{if(!down)cancel()}
canvas.onpointercancel=()=>{ignorePan=true;cancel()}
canvas.onlostpointercapture=()=>{if(down)cancel()}
window.addEventListener('blur',cancel)
window.addEventListener('wheel',()=>{ignorePan=true;cancel()},{passive:true})
for(const el of [pan,window])el.addEventListener('scroll',()=>{
 if(down&&(Math.abs(pan.scrollLeft-down.left)>4||Math.abs(scrollY-down.top)>4))cancel()
},{passive:true})
canvas.onkeydown=e=>{
 if(!model||e.repeat)return
 if(e.key==='Enter'&&dest===-1)go(0)
 if(e.key==='Escape'||e.code==='KeyM'){e.preventDefault();api?.exit()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();go(dest+(e.key==='ArrowRight'?1:-1))
 }
}
async function start(){
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
 // This canvas is drawn on demand; retain the previous finished frame while
 // the GPU uploads page textures during a purchase/attribute change.
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;cancel()})
 canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;requestDraw()})
 size();window.addEventListener('resize',size)
 new ResizeObserver(size).observe(pan)
 shadows=true;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 const hemi=new T.HemisphereLight(0xfff6ec,0xe8ecff,1.17);scene.add(hemi)
 for(const [x,z,p,col] of [[-3,-4,1.76,0xffe9c9],[3,3,1.19,0xe4f2ff],[1,-1,.55,0xfff2d8]]){
  const sun=new T.DirectionalLight(col,p);sun.position.set(x,7,z)
  if(x===-3){
   sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
   Object.assign(sun.shadow.camera,{left:-3.5,right:3.5,top:3,bottom:-3,near:.5,far:15})
   sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00038;sun.shadow.normalBias=.0025
  }
  scene.add(sun)
 }
 const res=await fetch('./livro.bin')
 if(!res.ok)throw Error('Modelo indisponível')
 const data=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const g=await new GLTFLoader().parseAsync(data,'')
 model=g.scene;scene.add(model);mixer=new T.AnimationMixer(model)
 g.animations.forEach(clip=>{let a=mixer.clipAction(clip);a.clampWhenFinished=true;a.setLoop(T.LoopOnce,1);a.play()})
 cover=model.getObjectByName('Capa')
 model.traverse(o=>{
  if(o.isSkinnedMesh){
   o.frustumCulled=false
   if(o.parent.name.startsWith('Folha_')){o.castShadow=true;o.receiveShadow=true}
  }
  if(o.isMesh&&o.parent===cover)o.castShadow=true
  if(o.isMesh&&o.material.name==='Latão polido')o.material.emissive.setHex(0x562d08)
  if(o.userData['ação']){
   controls[o.name]=o
   o.traverse(m=>{if(m.isMesh){m.material=m.material.clone();m.userData.tint=m.material.color.clone();m.userData.glow=m.material.emissive.getHex();m.receiveShadow=true}})
  }
  if(o.isMesh&&o.material.name.startsWith('Iluminura ')){
   let i=Number(o.material.name.split(' ')[1])
   if(i<0||i>5||papers[i])return
   let source=o.material.map.image,tex=document.createElement('canvas')
   tex.width=source.width;tex.height=source.height
   const ctx=tex.getContext('2d');ctx.drawImage(source,0,0)
   const map=new T.CanvasTexture(tex);map.flipY=false;map.colorSpace=T.SRGBColorSpace
   o.material.map=map;papers[i]={ctx,source,map}
  }
 })
 for(let index=0;index<9;index++){
  const sheet=model.getObjectByName('Folha_'+index)
  const parts=sheet.parent.children.filter(o=>o.userData['ação'])
  if(parts.some(o=>![1,-1].includes(o.userData.face)))throw Error('Face de controle desconhecida')
  leaves.push({index,sheet,parts})
 }
 if(leaves.reduce((n,l)=>n+l.parts.length,0)!==Object.keys(controls).length)throw Error('Comando sem folha')
 for(let j=0;j<2;j++)makeButtonLabel(controls['Buy_'+j],j)
 draw(1);rest();refresh()
 window.clayBook={open(){refresh();canvas.focus({preventScroll:true})},
  reset(){cancel();dest=chapter=-1;pos=0;velocity=0;draw(1);rest()}}
 canvas.focus({preventScroll:true})
 if(test||new URLSearchParams(parent.location.search).has('grimorio-qa'))window.teste={go,draw,expose,leaves,controls,model,refresh,action,hit,get pos(){return pos}}

}
start().catch(err=>{console.error(err);note.textContent='Não foi possível abrir o modelo 3D neste navegador.';api?.fallback()})
