import { ELDER_POS, PORTAL_POS } from './world.js?v=vale-vivo2-fix1';

const horizontalDistance = (from,to) => Math.hypot(to.x-from.x,to.z-from.z);

function closest(from, targets, distance=horizontalDistance) {
  let best=null, bestDistance=Infinity;
  for(const target of targets){
    const d=distance(from,target);
    if(d<bestDistance){ best=target;bestDistance=d; }
  }
  return best;
}

export function selectQuestTarget({kind, trainingStage, player, enemies, fragments, collected, previousFragment}) {
  if(trainingStage==='dodge'||trainingStage==='skill')kind='training';
  switch(kind){
    case 'elder':
      return {...ELDER_POS,label:'Ancião Moldado',arrival:ELDER_POS.interactDist};
    case 'portal':
      return {...PORTAL_POS,label:'Portal Norte',arrival:3.6};
    case 'training':
    case 'boss': {
      const target=closest(player,enemies.filter(enemy=>enemy.alive&&
        (kind==='training'?enemy.kind==='training':enemy.isBoss&&!enemy.farmGolem&&!enemy.biomeBoss)));
      return target?{x:target.x,z:target.z,label:kind==='training'?'Mago de Treino':'Golem de Terracota',arrival:kind==='training'?3:4}:null;
    }
    case 'fragment': {
      const remaining=fragments.filter(fragment=>!collected[fragment.id]);
      const rank=(from,to)=>Math.hypot(to.x-from.x,to.z-from.z,1.4*((to.y??0)-(from.y??0)));
      let target=closest(player,remaining,rank);
      if(!target)return null;
      const previous=remaining.find(fragment=>fragment.id===previousFragment);
      // Keep one nearby destination stable when a step changes which is closest.
      if(previous&&rank(player,previous)<rank(player,target)+1.25)target=previous;
      return {...target,fragmentId:target.id,label:target.name,arrival:1.15};
    }
    default:
      return null;
  }
}

const directions=['à frente','à frente, à direita','à direita','atrás, à direita','atrás',
  'atrás, à esquerda','à esquerda','à frente, à esquerda'];

export function questBearing(player, target, yaw) {
  if(!target||!Number.isFinite(yaw))return null;
  const distance=horizontalDistance(player,target);
  const rise=(target.y??player.y??0)-(player.y??0);
  const isFragment=target.fragmentId!==undefined;
  const elevated=isFragment&&target.platform&&rise>1.1;
  if(distance<=target.arrival&&(!isFragment||Math.abs(rise)<=1.1))return null;
  // Camera sits at +sin(yaw),+cos(yaw) from its focus; these axes match screen right and forward.
  const dx=target.x-player.x,dz=target.z-player.z;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const bearing=distance<.25?0:Math.atan2(dx*c-dz*s,-dx*s-dz*c)*180/Math.PI;
  const dir=distance<.25?(rise>0?'acima':'abaixo'):directions[(Math.round(bearing/45)+8)%8];
  const label=elevated?`Plataforma acima · ${target.label}`:isFragment?`Fragmento · ${target.label}`:target.label;
  return {bearing,label,ariaLabel:`${label} (${dir})`};
}
