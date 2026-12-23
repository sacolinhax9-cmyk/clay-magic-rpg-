import test from 'node:test';
import assert from 'node:assert/strict';
import {renderScale,qualityMode} from '../vale-doom/src/vale-quality.mjs';
test('high default/max and lightweight are clearly distinct, bounded by pixel budget',()=>{
 const phone={mobile:true,dpr:3,width:884,height:412};
 const low=renderScale({...phone,mode:'leve'}),high=renderScale({...phone,mode:'alta'}),max=renderScale({...phone,mode:'maxima'});
 assert.ok(high>low&&max>high);assert.ok(max*max*phone.width*phone.height<=2050000.01);
 assert.equal(qualityMode('unsupported'),'alta');
});
test('slow frames and cutscene can reduce resolution within predictable safety bounds',()=>{
 const phone={mode:'alta',mobile:true,dpr:3,width:1080,height:720};
 assert.ok(renderScale({...phone,adaptive:.72,factor:.8})<renderScale(phone));
 assert.ok(Number.isFinite(renderScale({...phone,width:0,height:0})));
});
