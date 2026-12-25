// Local daily records are separate from the original practice saves and keyed by immutable puzzle ID.
import {createSession,isValidState,submit} from '../engine/session.mjs';
import {dayKey,parseDay,addDays} from './calendar.mjs';
export const DAILY_SAVE_PREFIX='tippuzzle.blueprint.daily.v1.';
export const progressKey=p=>DAILY_SAVE_PREFIX+p.id;
function validCompletion(p,value){
 try{parseDay(value);return value>=p.date;}catch{return false;}
}
export function restoreDaily(p,saved){
 const s=createSession(p,saved);
 if(s.complete&&validCompletion(p,saved?.completedOn))return {...s,completedOn:saved.completedOn};
 return {...s,complete:false,completedOn:null};
}
export function readDaily(storage,p){
 try{
  const raw=JSON.parse(storage.getItem(progressKey(p)));
  if(raw?.version!==1||raw.id!==p.id||!isValidState(p,raw.state))return restoreDaily(p,null);
  return restoreDaily(p,raw);
 }catch{return restoreDaily(p,null);}
}
export function loadDaily(storage,inventory){
 const sessions={};
 for(const p of inventory.byId.values()){
  const s=readDaily(storage,p);
  if(s.complete||s.state.some(v=>v!==-1))sessions[p.id]=s;
 }
 return sessions;
}
export function writeDaily(storage,p,s){
 try{
  if(!isValidState(p,s.state)||s.id!==p.id)return false;
  // A stale tab cannot erase a completed daily result.
  const prev=readDaily(storage,p);
  if(prev.complete)return true;
  const record={version:1,id:p.id,state:s.state,complete:s.complete===true,completedOn:s.complete?s.completedOn:null};
  if(record.complete&&!restoreDaily(p,record).complete)return false;
  storage.setItem(progressKey(p),JSON.stringify(record));return true;
 }catch{return false;}
}
export function submitDaily(p,s,instant=new Date()){
 const today=dayKey(instant);
 if(today<p.date)return {result:{ok:false,status:'unavailable'},session:s};
 const res=submit(p,s);
 if(!res.result.ok)return res;
 return {...res,session:{...res.session,completedOn:s.completedOn??today}};
}
export function dayProgress(inventory,sessions,date){
 const puzzles=inventory.byDate.get(date)??[];
 return {total:puzzles.length,completed:puzzles.filter(p=>sessions[p.id]?.complete).length,
   onTime:puzzles.filter(p=>sessions[p.id]?.complete&&sessions[p.id]?.completedOn===date).length};
}
export function currentStreak(inventory,sessions,today){
 const full=date=>{const s=dayProgress(inventory,sessions,date);return s.total===3&&s.onTime===3;};
 let cursor=full(today)?today:addDays(today,-1),count=0;
 while(cursor>=inventory.start&&full(cursor)){count++;cursor=addDays(cursor,-1);}
 return count;
}
export function dailyStatus(p,s){
 if(s?.complete)return s.completedOn===p.date?'Complete':'Complete · practice';
 if(s?.state?.some(v=>v!==-1))return 'Resume';
 return 'Play';
}
