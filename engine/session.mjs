import {blank,check,compile,UNKNOWN,CLEAR,BUNKER} from './blueprint.mjs';
export const SAVE_KEY='tippuzzle.blueprint.practice.v1';
const validValue=v=>[UNKNOWN,CLEAR,BUNKER].includes(v);
export function isValidState(p,state){
  return Array.isArray(state)&&state.length===p.board.length&&state.every((v,i)=>validValue(v)&&(p.board[i]==='.'||v===UNKNOWN));
}
export function createSession(p,saved){
  compile(p);
  const valid=saved?.id===p.id&&isValidState(p,saved.state);
  const state=valid?[...saved.state]:blank(p);
  return {id:p.id,state,history:[],complete:!!(valid&&saved.complete===true&&check(p,state).ok)};
}
export function edit(p,s,index,value){
  if(s.complete||!Number.isInteger(index)||p.board[index]!=='.'||!validValue(value))return s;
  const next=s.state[index]===value?UNKNOWN:value;
  if(next===s.state[index])return s;
  const state=[...s.state];state[index]=next;
  return {...s,state,history:[...s.history,s.state]};
}
export function undo(s){
  return s.complete||!s.history.length?s:{...s,state:s.history.at(-1),history:s.history.slice(0,-1)};
}
export function reset(p,s){
  return {...createSession(p),history:s.complete?[]:s.state.some(v=>v!==UNKNOWN)?[...s.history,s.state]:[]};
}
export function submit(p,s){
  const result=check(p,s.state);
  return {result,session:result.ok?{...s,complete:true,history:[]}:s};
}
export function loadProgress(storage,puzzles){
 try{
  const raw=JSON.parse(storage.getItem(SAVE_KEY));if(raw?.version!==1||!raw.puzzles||typeof raw.puzzles!=='object')return {};
  return Object.fromEntries(puzzles.flatMap(p=>{
    const save=raw.puzzles[p.id];return save?.id===p.id&&isValidState(p,save.state)?[[p.id,createSession(p,save)]]:[];
  }));
 }catch{return {};}
}
export function saveProgress(storage,sessions){
  try{
    const puzzles=Object.fromEntries(Object.entries(sessions).map(([id,s])=>[id,{id,state:s.state,complete:s.complete}]));
    storage.setItem(SAVE_KEY,JSON.stringify({version:1,puzzles}));return true;
  }catch{return false;}
}
