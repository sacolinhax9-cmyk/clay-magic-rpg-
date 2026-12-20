import {prepareOutputClock} from '../singularidade/doom/output-clock.mjs?v=cinema90';
import {MUSIC_END} from '../singularidade/doom/soundtrack.mjs?v=cinema90';
const url=new URL('../singularidade/doom/doom-trilha-v86.mp3',import.meta.url);
export function createDoomPlayback(){
  const output=prepareOutputClock(url.href),audio=new Audio(url.href);
  audio.preload='auto';
  let ticket=0,head=0,mode='idle',started=0,pending=0;
  function fallback(id){
    if(id!==ticket)return;
    mode='element';pending=performance.now();
    audio.play().catch(()=>{if(id===ticket){mode='silent';started=performance.now()-head*1000;}});
  }
  return {
    start(mute){
      const id=++ticket;head=0;audio.currentTime=0;audio.muted=mute;output.mute(mute);
      started=pending=performance.now();
      if(output.ready){
        mode='starting';
        output.start(0,()=>id===ticket,MUSIC_END).then(()=>{
          if(id===ticket&&mode==='starting')mode=output.active?'output':'silent';
        }).catch(()=>{if(id===ticket&&mode==='starting')fallback(id);});
      }else fallback(id);
    },
    time(now,muted){
      audio.muted=muted;output.mute(muted);
      if(mode==='starting'&&now-pending>600){++ticket;output.stop();mode='silent';started=now-head*1000;}
      if(mode==='element'){
        if(audio.ended)return head=MUSIC_END;
        if(audio.readyState<2&&now-pending>1800){
          audio.pause();mode='silent';started=now-head*1000;
        }else if(audio.currentTime>head+.001){pending=now;head=audio.currentTime;}
        else if(now-pending>1700){audio.pause();mode='silent';started=now-head*1000;}
      }
      const s=mode==='output'?output.time:mode==='silent'?(now-started)/1000:head;
      return head=Math.min(MUSIC_END,Math.max(head,s));
    },
    get mode(){return mode;},
    stop(){ticket++;output.stop();audio.pause();mode='idle';},
  };
}
