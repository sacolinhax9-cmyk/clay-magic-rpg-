// Short original sound, unlocked from the launch button instead of autoplay.
export function impactSound(Audio=globalThis.AudioContext??globalThis.webkitAudioContext){
 let ctx,noise,bus;
 function arm(){
  if(!Audio)return;
  try{
   if(!ctx){
    ctx=new Audio();
    bus=ctx.createGain();bus.gain.value=.72;bus.connect(ctx.destination);
    noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.36),ctx.sampleRate);
    const data=noise.getChannelData(0);let n=176923;
    for(let i=0;i<data.length;i++){
     n=(Math.imul(1664525,n)+1013904223)>>>0;
     data[i]=(2*n/4294967296-1)*Math.exp(-i/(ctx.sampleRate*.10));
    }
   }
   if(ctx.state!=='running')ctx.resume()?.catch(()=>{});
  }catch{}
 }
 function mute(value){if(bus)bus.gain.value=value?0:.72;}
 function fire(){
  if(!ctx||ctx.state!=='running'||!bus||!noise)return;
  const t=ctx.currentTime;
  // One bass transient plus a very short rock crack; neither loops.
  const bass=ctx.createOscillator(),body=ctx.createGain();
  bass.type='sine';
  bass.frequency.setValueAtTime(92,t);bass.frequency.exponentialRampToValueAtTime(36,t+.28);
  body.gain.setValueAtTime(.001,t);body.gain.exponentialRampToValueAtTime(.58,t+.009);
  body.gain.exponentialRampToValueAtTime(.001,t+.45);
  bass.connect(body);body.connect(bus);bass.start(t);bass.stop(t+.46);
  const crack=ctx.createBufferSource(),tone=ctx.createBiquadFilter(),amp=ctx.createGain();
  crack.buffer=noise;tone.type='lowpass';tone.frequency.setValueAtTime(1750,t);
  tone.frequency.exponentialRampToValueAtTime(149,t+.25);
  amp.gain.setValueAtTime(.34,t);amp.gain.exponentialRampToValueAtTime(.008,t+.35);
  crack.connect(tone);tone.connect(amp);amp.connect(bus);crack.start(t);crack.stop(t+.36);
  bass.onended=()=>{bass.disconnect();body.disconnect();};
  crack.onended=()=>{crack.disconnect();tone.disconnect();amp.disconnect();};
 }
 return {arm,mute,fire};
}
