import { test } from 'node:test';
import assert from 'node:assert/strict';
import { altarStatDescription, golemShellBadge } from '../src/ui.js';
import { STAT_DEFS } from '../src/progression.js';

test('hardened Golem badge suggests only moves that belong to the selected hero',()=>{
  const nexus=golemShellBadge('nexus',true);
  assert.match(nexus,/Não quebra com Nexus/);
  assert.match(nexus,/Abismo e Horizonte/);
  assert.doesNotMatch(nexus,/Exílio|Colapso|Repasse/);
  assert.match(golemShellBadge('mage',true),/Exílio nos pilares ou Colapso/);
  assert.match(golemShellBadge('cogumela',true),/Repasse com 3 impulsos ou contra um pilar/);
});

test('broken shell still shows the vulnerability and remaining time to all heroes',()=>{
  for (const hero of ['mage','nexus','cogumela']) {
    assert.equal(golemShellBadge(hero,false,7.25),'CASCA QUEBRADA! (+40% dano · 7.3s)');
    assert.match(golemShellBadge(hero,false,-.25),/0.0s/);
  }
});

test('Mesa accurately describes how all three heroes benefit from stat upgrades',()=>{
  const move=STAT_DEFS.find(stat=>stat.key==='maleabilidade');
  const damage=STAT_DEFS.find(stat=>stat.key==='potencia');
  assert.match(altarStatDescription(move,'nexus'),/Não reduz a recarga de Órbita/);
  assert.match(altarStatDescription(move,'mage'),/acelera a recarga de Avanço/);
  assert.match(altarStatDescription(move,'cogumela'),/acelera a recarga de Rebote/);
  assert.match(altarStatDescription(damage,'nexus'),/18% por nível, com qualquer personagem/);
});
