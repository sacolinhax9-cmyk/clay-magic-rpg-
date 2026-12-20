// Compare against the sample currently at the output, not AudioContext's
// ahead-of-output processing position.
export function audibleContextTime(stamp,now,contextTime,latency=0){
 const fallback=Math.max(0,contextTime-Math.max(0,Number.isFinite(latency)?latency:0));
 if(!stamp||!Number.isFinite(stamp.performanceTime)||stamp.performanceTime<=0||
    !Number.isFinite(stamp.contextTime)||stamp.contextTime<0||
    stamp.performanceTime>now+40||now-stamp.performanceTime>1400)return fallback;
 return Math.max(0,Math.min(contextTime,stamp.contextTime+(now-stamp.performanceTime)/1000));
}
export function prepareOutputClock(url){
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return {ready:false,active:false,stop(){},mute(){}};
 let ctx,buffer,gain,node,epoch=0,offset=0,head=0,end=0,muted=false;
 const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
 if(Offline)fetch(url).then(r=>{if(!r.ok)throw Error('trilha');return r.arrayBuffer();})
  .then(data=>new Offline(1,1,44100).decodeAudioData(data)).then(value=>{buffer=value;}).catch(()=>{});
 return {
  get ready(){return !!buffer},
  get active(){return !!node},
  stop(){if(node){const old=node;node=null;try{old.stop();}catch{} old.disconnect();}},
  async start(at,isCurrent,stopAt){
   if(!buffer)throw Error('buffer ainda não carregou');
   if(!ctx){
    ctx=new Audio({latencyHint:'interactive'});
    gain=ctx.createGain();gain.gain.value=muted?0:1;gain.connect(ctx.destination);
   }
   if(ctx.state!=='running')await ctx.resume();
   if(!isCurrent())return;
   this.stop();
   offset=Math.min(buffer.duration,Math.max(0,at));
   head=offset;end=Math.min(buffer.duration,stopAt);
   epoch=ctx.currentTime+.050;node=ctx.createBufferSource();
   node.buffer=buffer;node.connect(gain);node.start(epoch,offset);
  },
  get time(){
   if(!node)return head;
   const dsp=audibleContextTime(ctx.getOutputTimestamp?.(),performance.now(),ctx.currentTime,(ctx.baseLatency||0)+(ctx.outputLatency||0));
   head=Math.min(end,Math.max(head,offset+Math.max(0,dsp-epoch)));
   return head;
  },
  get ended(){return !!node&&head>=end-.00005},
  mute(value){muted=value;if(gain)gain.gain.value=value?0:1;}
 };
}
