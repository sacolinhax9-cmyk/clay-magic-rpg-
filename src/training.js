const tips={
  ninja:'Acerte o Mago de Treino com um golpe de katana (J ou Q).',
  mage:'Use Rasura (Q) no Mago de Treino para puxá-lo e abrir uma Rachadura.',
  cogumela:'Chegue perto e use Jardim (F) para prender o Mago de Treino.',
  nexus:'Acerte o Mago de Treino com o meteoro do Abismo (Q).'
};

export function createTraining(progression,onReward=()=>{}) {
  const q=()=>progression.state.quest;
  const done=()=>!!(q().introCompleted||q().trainingDefeated);
  function dodge() {
    if(done()||q().introDodged)return false;
    q().introDodged=true;progression.save();return true;
  }
  function finish() {
    if(done())return false;
    q().introCompleted=true;
    const got=progression.collectFragment(0);
    progression.save();onReward(got);return true;
  }
  function skill(hero,id,applied) {
    return !!(q().introDodged&&applied&&((hero==='cogumela'&&id==='ultimate')|| (hero==='ninja'&&id==='melee')||
      ((hero==='mage'||hero==='nexus')&&id==='spell'))&&finish());
  }
  return {
    active:()=>!done(), dodge, finish, skill,
    stage:()=>done()?'complete':q().introDodged?'skill':'dodge',
    hint:hero=>q().introDodged?tips[hero]:'Vá para a clareira à frente. Saia do círculo laranja antes do impacto.',
  };
}
