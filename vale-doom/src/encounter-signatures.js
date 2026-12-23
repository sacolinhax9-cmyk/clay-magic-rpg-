// Attacks are authored by role, not by HP multipliers. All coordinates are
// lateral/forward offsets frozen at the start of the visible windup.
const profile=(id,name,theme,wind,gap,r,recover,mode,points)=>Object.freeze({
  id,name,theme,wind:Math.max(.84,wind),gap:Math.max(mode==='single'?.18:.29,gap),r,recover:Math.max(.78,recover),mode,points:Object.freeze(points.map(p=>Object.freeze(p))),
});
export const ENCOUNTER_SIGNATURES=Object.freeze({
  training:profile('training','Selo de treino','arcane',1.12,.18,.88,.85,'single',[[0,0]]),
  magoRachado:profile('magoRachado','Selos Cruzados','arcane',0.85,0.20,.9,.73,'arc',[[0,0],[-1.65,.9],[1.65,.9]]),
  xama:profile('xama','Esporos em Leque','spore',0.88,0.16,1,.72,'arc',[[0,0],[1.45,1.1],[-1.45,1.1]]),
  ourico:profile('ourico','Salto de Espinhos','spore',0.79,0.16,1.04,.70,'drive',[[0,0],[0,1.5]]),
  errante:profile('errante','Pancada de Arenito','stone',0.79,0.16,1.06,.78,'drive',[[0,0],[1.38,.28]]),
  erranteRusher:profile('erranteRusher','Investida Partida','stone',0.91,0.16,.99,.90,'drive',[[0,0],[0,1.6],[0,3.2]]),
  porcelana:profile('porcelana','Corte de Geada','ice',0.89,0.16,1.02,.74,'drive',[[0,0],[-1.55,1.15]]),
  gargula:profile('gargula','Mergulho de Porcelana','ice',1.00,0.22,1.13,.93,'drop',[[0,0],[1.55,.55],[-1.55,.55]]),
  fundido:profile('fundido','Punho de Escória','ember',0.93,0.16,1.22,.91,'drive',[[0,0],[0,1.72]]),
  brasa:profile('brasa','Estouro de Fagulhas','ember',0.81,0.16,.91,.69,'drop',[[0,0],[-1.32,.68],[1.32,.68]]),
  sombra:profile('sombra','Dobra do Eco','void',1.00,0.23,.98,.79,'arc',[[0,0],[1.54,-.84],[-1.54,-.84]]),
  matriarca:profile('matriarca','Flor de Micélio','spore',1.16,0.19,1.32,1.30,'bloom',[[0,0],[0,2.08],[1.97,.64],[1.22,-1.67],[-1.22,-1.67],[-1.97,.64]]),
  escriba:profile('escriba','Escritura em X','arcane',1.13,0.16,1.13,1.26,'arc',[[0,0],[-1.55,1.55],[1.55,-1.55],[1.55,1.55],[-1.55,-1.55]]),
  imperatriz:profile('imperatriz','Coroa de Geada','ice',1.20,0.16,1.13,1.35,'bloom',[[0,0],[-1.72,.95],[-2.62,2.5],[1.72,.95],[2.62,2.5]]),
  fornalha:profile('fornalha','Veio de Lava','ember',1.12,0.16,1.19,1.36,'drive',[[0,0],[0,1.74],[0,3.48],[0,5.22]]),
  artesao:profile('artesao','Molde Espelhado','void',1.25,0.22,1.18,1.32,'arc',[[0,0],[-2.15,-.7],[2.15,-.7],[-2.15,1.32],[2.15,1.32]]),
  colossus:profile('colossus','Espinha de Arenito','stone',1.14,0.16,1.22,1.24,'drive',[[0,0],[0,-1.74],[-1.68,1.38],[1.68,1.38]]),
  storyGolem:profile('storyGolem','Selo de Terracota','stone',1.10,0.17,1.15,1.20,'drive',[[0,0],[0,1.65],[0,3.3]]),
});
export function signatureFor(e){
  if(e.farmGolem)return null; // The arena Titan keeps its unique four-move controller.
  const key=(e.meshKey==='golem'||e.meshKey==='colosso')?(e.biomeBoss?'colossus':'storyGolem')
    : e.meshKey==='errante'&&e.rusher?'erranteRusher'
    : e.kind==='training'?'training':e.meshKey;
  return ENCOUNTER_SIGNATURES[key]??null;
}
export const ENCOUNTER_THEMES=Object.freeze({
  spore:{tint:[.34,.93,.62],base:'355d46',bright:'a8f3ac'},
  stone:{tint:[1,.67,.32],base:'8e4c32',bright:'ffd990'},
  arcane:{tint:[.77,.56,1],base:'523777',bright:'e1acff'},
  ice:{tint:[.49,.88,1],base:'30698f',bright:'bdedff'},
  ember:{tint:[1,.46,.23],base:'66292a',bright:'ffad55'},
  void:{tint:[.73,.62,1],base:'35305a',bright:'d5b0ff'},
});
