import test from 'node:test';
import assert from 'node:assert/strict';
import {PUZZLES} from '../engine/fixtures.mjs';
import {compile,neighbours,validate,deduce,check,countSolutions,blank,fingerprint,UNKNOWN,CLEAR,BUNKER} from '../engine/blueprint.mjs';
import {generate,seeded,candidate} from '../engine/generator.mjs';
import {createSession,edit,undo,reset,submit,saveProgress,loadProgress,SAVE_KEY} from '../engine/session.mjs';
const byLevel=l=>PUZZLES.find(p=>p.difficulty===l);
test('orthogonal adjacency: no diagonals, wrapping or off-grid indices',()=>{
 assert.deepEqual(neighbours(3,0),[3,1]);assert.deepEqual(neighbours(3,4),[1,7,3,5]);
 assert.deepEqual(neighbours(3,2),[5,1]);assert.deepEqual(neighbours(3,8),[5,7]);
});
test('every frozen fixture independently unique, deduction-solvable, and correctly classified',()=>{
 for(const p of PUZZLES){
  const v=validate(p);assert.equal(v.valid,true,p.id);assert.equal(v.exact.count,1);assert.equal(v.logical.solved,true);
  assert.deepEqual(v.logical.state,v.exact.first);assert.equal(v.logical.level,p.difficulty);
  assert.equal(check(p,v.logical.state).ok,true);
  // Replay each recorded forced assignment and verify it agrees with the unique exact solution.
  const s=blank(p);
  for(const step of v.logical.steps){assert.ok(step.sources.length&&step.explanation);for(const [i,x] of step.assign){assert.equal(s[i],UNKNOWN);assert.equal(x,v.exact.first[i]);s[i]=x;}}
  assert.deepEqual(s,v.logical.state);
 }
});
test('four levels are distinguished by deductions, not just dimensions',()=>{
 assert.equal(deduce(byLevel('Easy'),{maxRule:0}).solved,true);
 assert.equal(deduce(byLevel('Medium'),{maxRule:0}).solved,false);
 assert.equal(deduce(byLevel('Medium'),{maxRule:1}).solved,true);
 assert.equal(deduce(byLevel('Hard'),{maxRule:0}).solved,false);
 assert.equal(deduce(byLevel('Championship'),{maxRule:2}).solved,false);
 assert.equal(byLevel('Hard').size,byLevel('Championship').size);
});
test('malformed, unsatisfiable and multiple-solution definitions are never accepted',()=>{
 const p={version:1,id:'bad',size:3,board:'1........',total:1};
 assert.equal(countSolutions(p).count,2);assert.equal(validate(p).valid,false);
 const impossible={...p,board:'00.0.....',total:5};assert.equal(countSolutions(impossible).count,0);assert.equal(validate(impossible).valid,false);
 assert.throws(()=>compile({...p,board:'4........'}));assert.throws(()=>compile({...p,board:'........x'}));
 assert.throws(()=>compile({...p,total:0}));assert.throws(()=>compile({...p,version:2}));
 assert.equal(validate({...byLevel('Easy'),difficulty:'Hard'}).valid,false);
 assert.equal(countSolutions(p,{nodeLimit:0}).unique,false);
});
test('frozen IDs and canonical fingerprints are distinct, including rotations/reflections',()=>{
 assert.equal(new Set(PUZZLES.map(p=>p.id)).size,PUZZLES.length);
 assert.equal(new Set(PUZZLES.map(fingerprint)).size,PUZZLES.length);
 const p=PUZZLES[0],rot=Array.from({length:p.board.length},(_,i)=>p.board[(p.size-1-i%p.size)*p.size+Math.floor(i/p.size)]).join('');
 assert.equal(fingerprint(p),fingerprint({...p,board:rot}));
});
test('generation deterministic; rejects excluded candidates; validated fallback or nothing',()=>{
 const a=generate({seed:'qa-01',difficulty:'Easy'}),b=generate({seed:'qa-01',difficulty:'Easy'});assert.ok(a.puzzle);assert.deepEqual(a,b);assert.ok(validate(a.puzzle).valid);
 const other=generate({seed:'qa-01',difficulty:'Easy',exclude:new Set([fingerprint(a.puzzle)])});assert.ok(other.puzzle);assert.notEqual(fingerprint(other.puzzle),fingerprint(a.puzzle));
 const fallback=generate({seed:'qa',difficulty:'Easy',attempts:0,fallback:PUZZLES});assert.ok(fallback.fallback&&validate(fallback.puzzle).valid);
 assert.equal(generate({seed:'qa',difficulty:'Easy',attempts:0,fallback:PUZZLES,exclude:new Set(PUZZLES.map(fingerprint))}).puzzle,null);
});
test('exact solver agrees with brute force on 180 small random boards',()=>{
 const rng=seeded('independent-bruteforce');
 let tested=0;
 while(tested<180){
  const p=candidate(rng,3);if(!p)continue;const c=compile(p);
  let n=0;
  for(let k=0;k<(1<<c.vars.length);k++){
   const bunkers=new Set(c.vars.filter((_,j)=>k&(1<<j)));
   if(bunkers.size!==p.total)continue;
   if([...p.board].every((ch,i)=>ch==='.'||ch==='#'||neighbours(3,i).filter(x=>bunkers.has(x)).length===Number(ch)))n++;
  }
  const exact=countSolutions(p);assert.equal(exact.count,Math.min(2,n));
  const logic=deduce(p);if(logic.solved){assert.equal(n,1);assert.equal(check(p,logic.state).ok,true);}tested++;
 }
});
test('player state handles all tools, undo, reset, non-destructive incorrect checks and completion',()=>{
 const p=PUZZLES[0],c=compile(p),i=c.vars[0],fixed=c.cells.findIndex(x=>x!=='.');
 let s=createSession(p);assert.equal(edit(p,s,fixed,BUNKER),s);
 s=edit(p,s,i,BUNKER);assert.equal(s.state[i],BUNKER);
 s=edit(p,s,i,CLEAR);assert.equal(s.state[i],CLEAR);
 s=edit(p,s,i,UNKNOWN);assert.equal(s.state[i],UNKNOWN);
 s=undo(s);assert.equal(s.state[i],CLEAR);
 const fail=submit(p,s);assert.equal(fail.result.ok,false);assert.equal(fail.session,s);
 const resetState=reset(p,s);assert.deepEqual(resetState.state,blank(p));assert.deepEqual(undo(resetState).state,s.state);
 const solution=validate(p).exact.first;
 const placedOnly=solution.map(x=>x===BUNKER?BUNKER:UNKNOWN);
 const win=submit(p,{...s,state:placedOnly});assert.equal(win.result.ok,true);assert.equal(win.session.complete,true);
 assert.equal(edit(p,win.session,i,CLEAR),win.session);
});
test('preview progress isolated, reloads valid state, rejects corrupt and forged complete records',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const p=PUZZLES[0];const s=edit(p,createSession(p),compile(p).vars[0],BUNKER);
 assert.ok(saveProgress(storage,{[p.id]:s}));assert.deepEqual(loadProgress(storage,PUZZLES)[p.id].state,s.state);
 data.set(SAVE_KEY,JSON.stringify({version:1,puzzles:{[p.id]:{id:p.id,state:s.state,complete:true}}}));
 assert.equal(loadProgress(storage,PUZZLES)[p.id].complete,false);
 data.set(SAVE_KEY,'broken');assert.deepEqual(loadProgress(storage,PUZZLES),{});
 assert.equal(saveProgress({setItem(){throw Error()}},{}),false);
});
