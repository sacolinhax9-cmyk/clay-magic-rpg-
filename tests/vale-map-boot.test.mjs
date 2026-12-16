import assert from 'node:assert/strict';
import test from 'node:test';
import {createExplorerMap} from '../src/explorer-map.js';
import {VALE_ROADS} from '../src/vale-layout.js';

test('Vale explorer initializes and draws one blue summit route', t => {
  const nodes = new Map();
  for (const id of ['explorer-map','open-explorer-map','explorer-graphic','close-explorer-map'])
    nodes.set(id, {addEventListener(){}, querySelectorAll(){return []}});
  const oldDocument = globalThis.document;
  globalThis.document = {getElementById(id){return nodes.get(id)}};
  t.after(() => {
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
  });
  createExplorerMap({}, {}, () => {}, {vale:true});
  const markup = nodes.get('explorer-graphic').innerHTML;
  assert.equal([...markup.matchAll(/stroke-linejoin="round" opacity=".84"/g)].length, VALE_ROADS.length);
  assert.equal([...markup.matchAll(/stroke="#9deaff"/g)].length, 1);
});
