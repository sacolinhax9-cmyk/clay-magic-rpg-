import {HERO_STAFF_MELEE} from './hero-staff-transfer.js?v=locomocao63-raildo4';
const CASTERS=new Set(['mage','cogumela','nexus']);
export const usingDualStaff=hero=>CASTERS.has(hero);
export function staffActionDuration(action,fallback){
 return action?.id==='melee'&&usingDualStaff(action.hero)?HERO_STAFF_MELEE.duration:fallback;
}
export function collectStaffCues(action){
 if(action.id!=='melee'||!usingDualStaff(action.hero))return [];
 let next=action.nextContact??0;
 const batch=[];
 while(next<HERO_STAFF_MELEE.contacts.length&&action.progress>=HERO_STAFF_MELEE.contacts[next].progress){
  batch.push(HERO_STAFF_MELEE.contacts[next++]);
 }
 action.nextContact=next;
 return batch;
}
