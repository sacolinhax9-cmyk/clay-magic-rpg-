import test from 'node:test';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {createValeMusic} from '../../vale-doom/src/vale-music.mjs';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
function mock() {
  return {
    paused:true,plays:0,pauses:0,blocked:false,listeners:{},
    addEventListener(k,f){this.listeners[k]=f;},
    async play(){
      this.plays++;
      if(this.blocked) throw new Error('NotAllowedError');
      this.paused=false;
    },
    pause(){this.pauses++;this.paused=true;},
  };
}

test('track loops without eager download; starts after interaction and pauses for exclusive sound',async()=>{
  const audio=mock(),music=createValeMusic(audio);
  assert.equal(audio.loop,true);
  assert.equal(audio.preload,'none');
  await access(new URL(audio.src));
  music.setAllowed(true);
  assert.equal(audio.plays,0);
  music.gesture();
  await flush();
  assert.equal(audio.plays,1);
  music.setAllowed(false);
  music.gesture();
  assert.equal(audio.pauses,1);
  assert.equal(audio.plays,1);
  music.setAllowed(true);
  await flush();
  assert.equal(audio.plays,2);
  music.setAllowed(true);
  assert.equal(audio.plays,2);
});

test('blocked playback retries on a new gesture; media errors stop further attempts',async()=>{
  const audio=mock(),music=createValeMusic(audio);
  audio.blocked=true;
  music.setAllowed(true);
  music.gesture();
  await flush();
  assert.equal(audio.plays,1);
  audio.blocked=false;
  music.gesture();
  await flush();
  assert.equal(audio.plays,2);
  audio.listeners.error();
  music.setAllowed(false);
  music.setAllowed(true);
  music.gesture();
  assert.equal(audio.plays,2);
});
