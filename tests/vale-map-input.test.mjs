import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createExplorerMap} from '../vale-doom/src/explorer-map.js';
test('map HUD explicitly receives mobile touch instead of inheriting disabled pointer events; B opens it',()=>{
 const css=readFileSync(new URL('../vale-doom/styles.css',import.meta.url),'utf8');
 assert.match(css,/#hud\s+#open-explorer-map\s*\{[^}]*pointer-events\s*:\s*auto/i);
 const main=readFileSync(new URL('../vale-doom/src/main.js',import.meta.url),'utf8');
 assert.match(main,/e\.code==='KeyB'&&!e\.repeat\)\{e\.preventDefault\(\);explorer\.show\(\);return;/);
});
test('actual map controller opens, renders marker, pauses controls and closes with cancel',()=>{
 const before=globalThis.document;
 const elements=new Map();
 function dom(id){
  return {id,open:false,events:{},children:[],style:{setProperty(){}},classList:{add(){},remove(){}},attrs:{},innerHTML:'',textContent:'',focus(){this.focused=true},setAttribute(k,v){this.attrs[k]=v},querySelectorAll(){return []},replaceChildren(){this.children=[]},appendChild(x){this.children.push(x)},addEventListener(k,f){this.events[k]=f},showModal(){this.open=true},close(){this.open=false;this.events.close?.()},click(){this.events.click?.({target:this})}};
 }
 const doc={getElementById(id){if(!elements.has(id))elements.set(id,dom(id));return elements.get(id)},createElement(id){return dom(id)}};
 globalThis.document=doc;let clears=0,blocked=false;
 try{
  const map=createExplorerMap({x:-90,z:146,rot:Math.PI},{state:{arenaXp:42}},()=>clears++,{vale:true,blocked:()=>blocked});
  const btn=doc.getElementById('open-explorer-map'),dlg=doc.getElementById('explorer-map');
  blocked=true;btn.click();assert.equal(dlg.open,false);blocked=false;btn.click();
  assert.equal(map.open,true);assert.equal(btn.attrs['aria-expanded'],'true');
  assert.match(doc.getElementById('map-you').attrs.transform,/translate\(.+rotate\(/);
  assert.equal(doc.getElementById('map-xp').textContent,'42 XP de Arena');
  assert.ok(doc.getElementById('map-fast-travel').children.length>1);
  dlg.events.cancel({preventDefault(){}});assert.equal(map.open,false);assert.ok(btn.focused);assert.equal(clears,2);
 }finally{globalThis.document=before;}
});
