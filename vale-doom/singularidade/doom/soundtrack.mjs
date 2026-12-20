import {OPEN, BLAST_AT} from './sequence.mjs';
export const MUSIC_START=OPEN;
// Leading broadband strike in the final cadence, before its later sub-bass swell.
export const FINAL_PAM=12.252;
export const IMPACT_ON_AUDIO=MUSIC_START+FINAL_PAM;
export const MUSIC_END=MUSIC_START+15;
export const SCENE_RATE=(BLAST_AT-OPEN)/FINAL_PAM;
export const LAST_SCENE=BLAST_AT+(MUSIC_END-IMPACT_ON_AUDIO)*SCENE_RATE;
export function sceneAt(seconds){
 const x=Math.min(MUSIC_END,Math.max(0,Number.isFinite(seconds)?seconds:0));
 if(x<=MUSIC_START)return x;
 // All motion between the hits and through the echo advances at one rate.
 if(x===IMPACT_ON_AUDIO)return BLAST_AT;
 if(x===MUSIC_END)return LAST_SCENE;
 return OPEN+(x-MUSIC_START)*SCENE_RATE;
}
export function musicAt(scene){
 const x=Math.min(LAST_SCENE,Math.max(0,Number.isFinite(scene)?scene:0));
 if(x<=OPEN)return x;
 if(x===BLAST_AT)return IMPACT_ON_AUDIO;
 if(x===LAST_SCENE)return MUSIC_END;
 return MUSIC_START+(x-OPEN)/SCENE_RATE;
}
