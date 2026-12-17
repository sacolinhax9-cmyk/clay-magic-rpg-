// One intent per press. Recheck the actual cooldown, resources and target at execution.
export const GRACE=.16;
export function createIntent(){
  let pending=null;
  return {
    clear(){pending=null;},
    press(id,hero,delay){
      pending=null;
      if(delay<=0)return true;
      if(delay<=GRACE)pending={id,hero,left:GRACE};
      return false;
    },
    update(hero,dt,delay){
      if(!pending)return;
      const p=pending;
      pending=null;
      if(hero!==p.hero)return;
      const wait=delay(p.id);
      // Allow the tick that crosses the boundary even on a 30 Hz display.
      if(wait<=0)return p.id;
      p.left-=dt;
      if(p.left>0 && wait<=p.left+.001)pending=p;
    },
    get id(){return pending?.id;}
  };
}

// Roll after a committed cut, never through its wind-up. A roll forfeits later hits.
export function rollDelay(elapsed,hits){
  for(let i=0;i<hits.length;i++){
    const age=elapsed-hits[i];
    if(age<.075)return .075-age;
    if(age<.245 || i===hits.length-1)return 0;
  }
  return Infinity;
}
