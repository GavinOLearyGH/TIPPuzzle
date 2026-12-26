// Daily Touch is optional participation bookkeeping, never a puzzle progress store.
import {dayKey} from '../daily/calendar.mjs';
import {progressKey,readDaily} from '../daily/progress.mjs';
import {createIndexedDBStore,puzzleCompletion} from '../vendor/tipcore-0.5.0/daily-touch/1.0.0/index.mjs';

// Called only by the actual Check handler, immediately before submitDaily.
// Snapshot the exact previously persisted record; a storage read failure is not
// evidence of a new completion. A stale tab cannot backfill a previously saved solve.
export function captureDailyCheck(storage,inventory,p,before,instant){
 try{
  if(!p?.date||inventory?.byId.get(p.id)!==p||before?.complete!==false||dayKey(instant)!==p.date)return null;
  const raw=storage.getItem(progressKey(p));
  const previous=readDaily({getItem:()=>raw},p);
  if(previous.complete)return null;
  return Object.freeze({puzzleId:p.id,puzzleDate:p.date,completedAt:instant.toISOString(),
   fromDailyInventory:true,wasComplete:false});
 }catch{return null;}
}

// Read back the exact newly committed session synchronously before any await.
// Neither board contents nor the save key leaves this product-owned adapter.
export async function reportDailyTouch(storage,p,capture,result,next,saved,
 {createStore=createIndexedDBStore,clock=Date.now}={}){
 try{
  if(!capture||capture.puzzleId!==p.id||capture.puzzleDate!==p.date||saved!==true||result?.ok!==true||
     next?.complete!==true||next.completedOn!==p.date||next.id!==p.id)return {status:'ineligible'};
  const persisted=readDaily(storage,p);
  const persistedAndValidated=persisted.complete===true&&persisted.id===p.id&&persisted.completedOn===next.completedOn&&
   persisted.state.length===next.state.length&&persisted.state.every((value,i)=>value===next.state[i]);
  if(!persistedAndValidated)return {status:'ineligible'};
  const event=await puzzleCompletion({...capture,resultOk:true,isComplete:true,persistedAndValidated,
   completedOn:persisted.completedOn},{now:clock()});
  if(!event)return {status:'ineligible'};
  const ledger=createStore();
  // A single best-effort retry, while this completion is still in memory.
  // Reuse the identical original event and timestamp; never scan saves on load.
  let outcome=await ledger.record(event,{now:clock()});
  if(outcome.status==='unavailable')outcome=await ledger.record(event,{now:clock()});
  return outcome;
 }catch{return {status:'unavailable'};}
}
