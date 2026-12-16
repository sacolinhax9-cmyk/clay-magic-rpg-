import assert from 'node:assert/strict';
import test from 'node:test';
import {valeScenicSites} from '../src/vale-scenography.js';
import {VALE_AREAS,valeGrade,valeReserved} from '../src/vale-layout.js';
import {valeAtmosphere} from '../src/vale-air.js';
import {blank} from '../src/gl.js';

test('all ten Vale areas have distinct skies and finite scenery outside routes and arenas', () => {
 const sites=valeScenicSites(valeGrade), ids=Object.keys(VALE_AREAS);
 assert.deepEqual([...new Set(sites.map(q=>q.id))].sort(),ids.sort());
 assert.equal(new Set(ids.map(id=>JSON.stringify(valeAtmosphere(id)))).size,ids.length);
 for(const q of sites){
  assert.equal(valeReserved(q.x,q.z),false);
  const b=blank();q.build(b);
  assert.ok(b.p.length>900&&b.p.length<42000);
  for(const a of [b.p,b.n,b.c,b.uv])assert.ok(a.every(Number.isFinite));
 }
});
