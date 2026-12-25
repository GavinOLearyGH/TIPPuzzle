// Product-owned producer + direct-resume gate. Generic TIPCore 1.1.0 methods only;
// readProductActivity intentionally does not recognise this product until TIPCore is updated.
import {publishActivity,clearActivity,readActivity} from '../vendor/tipcore-activity-1.1.0/status-v1.mjs';
import {dayKey} from '../daily/calendar.mjs';
import {progressKey,readDaily} from '../daily/progress.mjs';
import {isValidState} from '../engine/session.mjs';
import {UNKNOWN} from '../engine/blueprint.mjs';
export const ID='tippuzzle';
export const ORDER_KEY='tippuzzle.blueprint.activity-order.v1';
export const STATUS_KEY='tipcore.activity.v1.tippuzzle';
// Find exact midnight ET, including 23/25 hour DST days, without hardcoded offsets.
export function nextMidnight(now=Date.now()){
 const date=dayKey(now);let lo=now,hi=now+27*3600000;
 while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(dayKey(mid)===date)lo=mid;else hi=mid;}
 return hi;
}
function candidate(storage,p,today){
 if(!p||p.date!==today)return null;
 try{
  const sourceKey=progressKey(p),raw=storage.getItem(sourceKey),save=JSON.parse(raw);
  if(save?.version!==1||save.id!==p.id||save.complete!==false||save.completedOn!==null||
    !isValidState(p,save.state)||!save.state.some(v=>v!==UNKNOWN))return null;
  const session=readDaily(storage,p);
  return session.complete?null:{p,session,sourceKey,raw};
 }catch{return null;}
}
function order(storage,today){
 try{const o=JSON.parse(storage.getItem(ORDER_KEY));return o?.date===today&&Array.isArray(o.ids)?o.ids.filter(id=>typeof id==='string').slice(0,3):[];}catch{return [];}
}
export function clearPuzzleActivity(storage){clearActivity(storage,ID);}
export function syncPuzzleActivity(storage,inventory,preferred=null,now=Date.now()){
 try{
  if(!inventory){clearPuzzleActivity(storage);return null;}
  const today=dayKey(now),puzzles=inventory.byDate.get(today)??[],ids=puzzles.map(p=>p.id);
  let ordered=[...new Set([...order(storage,today).filter(id=>ids.includes(id)),...ids])];
  if(preferred&&ids.includes(preferred)){
   ordered=[preferred,...ordered.filter(id=>id!==preferred)];
   // Do not write recency on a failed save; callers only pass preferred after persistence.
   storage.setItem(ORDER_KEY,JSON.stringify({date:today,ids:ordered}));
  }
  const next=ordered.map(id=>candidate(storage,inventory.byId.get(id),today)).find(Boolean);
  if(!next){clearPuzzleActivity(storage);return null;}
  const {p,sourceKey,raw}=next;
  return publishActivity(storage,ID,sourceKey,raw,p.difficulty+' daily puzzle',{resumeId:p.id,expiresAt:nextMidnight(now)})?next:null;
 }catch{clearPuzzleActivity(storage);return null;}
}
export function resolvePuzzleResume(storage,inventory,params,now=Date.now()){
 if(params.get('resume')!=='1'||!inventory)return null;
 const id=params.get('activity'),p=inventory.byId.get(id),today=dayKey(now);
 const next=candidate(storage,p,today);
 if(!next||params.get('source')!==next.sourceKey)return null;
 const activity=readActivity(storage,ID,next.sourceKey,now);
 return activity?.resumeId===id&&activity.expiresAt===nextMidnight(now)?next:null;
}
