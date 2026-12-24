// Bunker Blueprint rule engine. Pure, independent of browser and storage.
// Board encoding: "." available, "#" fixed terrain, "0"–"4" orthogonal clue.
export const RULE_VERSION = 1;
export const LEVELS = ['Easy','Medium','Hard','Championship'];
export const UNKNOWN = -1, CLEAR = 0, BUNKER = 1;
export function neighbours(size, i) {
  const r = Math.floor(i / size), c = i % size;
  return [r > 0 ? i-size : -1, r < size-1 ? i+size : -1, c > 0 ? i-1 : -1, c < size-1 ? i+1 : -1].filter(n=>n>=0);
}
export function coordinate(size, i) { return String.fromCharCode(65+i%size)+(Math.floor(i/size)+1); }
export function compile(p) {
  if (!p || p.version !== RULE_VERSION || typeof p.id !== 'string' || !/^[a-z0-9-]+$/.test(p.id) ||
      !Number.isInteger(p.size) || p.size < 3 || p.size > 9 || typeof p.board !== 'string' ||
      p.board.length !== p.size*p.size || /[^.#0-4]/.test(p.board)) throw new Error('Invalid puzzle definition');
  const cells = [...p.board], vars = cells.flatMap((c,i)=>c==='.'?[i]:[]);
  if (!Number.isInteger(p.total) || p.total<1 || p.total>=vars.length || !cells.some(c=>/\d/.test(c))) throw new Error('Invalid bunker total or clues');
  const constraints = cells.flatMap((c,i)=>! /\d/.test(c)?[]:[{cells:neighbours(p.size,i).filter(n=>cells[n]==='.'), count:Number(c), label:coordinate(p.size,i)}]);
  if(constraints.some(c=>c.count>c.cells.length)) throw new Error('Impossible clue');
  constraints.push({cells:vars,count:p.total,label:'Total'});
  return {p,cells,vars,constraints};
}
export const blank = p => Array(p.size*p.size).fill(UNKNOWN);
function residual(constraints, state) {
  return constraints.map(({cells,count,label})=>({cells:cells.filter(i=>state[i]===UNKNOWN),count:count-cells.filter(i=>state[i]===BUNKER).length,label}));
}
const invalid = c => c.count < 0 || c.count > c.cells.length;
const forced = c => c.cells.length && (c.count===0||c.count===c.cells.length);
const minus = (a,b) => a.filter(x=>!b.includes(x));
const both = (a,b) => a.filter(x=>b.includes(x));
function direct(cs) {
  const c=cs.find(forced);
  return c ? {rule:'direct',sources:[c.label],assign:c.cells.map(i=>[i,c.count===0?CLEAR:BUNKER]),explanation:c.count===0?'No remaining bunkers belong to this clue.':'Every remaining square for this clue must be a bunker.'}:null;
}
function pair(cs, overlap) {
  for(let i=0;i<cs.length;i++) for(let j=i+1;j<cs.length;j++){
    const a=cs[i], b=cs[j], shared=both(a.cells,b.cells);
    if(!shared.length)continue;
    const x=minus(a.cells,b.cells),y=minus(b.cells,a.cells);
    if(!overlap && x.length && y.length)continue;
    if(overlap && (!x.length || !y.length))continue;
    const lo=Math.max(0,a.count-x.length,b.count-y.length),hi=Math.min(shared.length,a.count,b.count);
    if(lo>hi) return {contradiction:true};
    const assign=[];
    for(const [group,min,max] of [[shared,lo,hi],[x,a.count-hi,a.count-lo],[y,b.count-hi,b.count-lo]]){
      if(group.length && (max===0||min===group.length)) for(const v of group)assign.push([v,max===0?CLEAR:BUNKER]);
    }
    if(assign.length)return {rule:overlap?'overlap':'subset',sources:[a.label,b.label],assign,explanation:overlap?'The shared squares limit how many bunkers can belong to each exclusive group.':'Subtract the shared clue squares; the remaining group is forced.'};
  }
  return null;
}
// Enumerate patterns of a small connected cluster, not guesses about the whole puzzle.
// A tile is forced only if every locally allowed pattern agrees. No branch is adopted.
function cluster(cs,maxGroup,maxVars) {
  const local=cs.filter(c=>c.label!=='Total'&&c.cells.length>0);
  const total=cs.find(c=>c.label==='Total');
  function inspect(group,ids){
    const masks=group.map(c=>({mask:c.cells.reduce((m,v)=>m|(1<<ids.indexOf(v)),0),count:c.count}));
    const bits = new Uint8Array(1<<ids.length);
    for(let i=1;i<bits.length;i++)bits[i]=bits[i>>1]+(i&1);
    let all=bits.length-1, any=0, n=0;
    for(let p=0;p<bits.length;p++){
      if(total && (bits[p]>total.count || total.count-bits[p]>total.cells.length-ids.length)) continue;
      if(masks.every(c=>bits[p&c.mask]===c.count)){all&=p;any|=p;n++;}
    }
    if(!n)return {contradiction:true};
    const assign=ids.flatMap((v,i)=>all&(1<<i)?[[v,BUNKER]]:(!(any&(1<<i))?[[v,CLEAR]]:[]));
    return assign.length?{rule:'cluster',sources:group.map(c=>c.label).concat(total?['Total']:[]),assign,patterns:n,explanation:'Every arrangement satisfying this connected clue group and the remaining bunker total agrees on these squares.'}:null;
  }
  const seen=new Set();
  function visit(group,ids){
    const key=group.map(i=>i).sort((a,b)=>a-b).join(',');
    if(seen.has(key))return null;seen.add(key);
    if(group.length>=3){const r=inspect(group.map(i=>local[i]),ids);if(r)return r;}
    if(group.length===maxGroup)return null;
    for(let j=0;j<local.length;j++){
      if(group.includes(j)||!local[j].cells.some(i=>ids.includes(i)))continue;
      const union=[...new Set([...ids,...local[j].cells])];
      if(union.length>maxVars)continue;
      const r=visit([...group,j],union);if(r)return r;
    }
    return null;
  }
  for(let i=0;i<local.length;i++){const r=visit([i],local[i].cells);if(r)return r;}
  return null;
}
export function deduce(p, {maxRule=3, initial}={}) {
  const {vars,constraints}=compile(p);
  const state=initial?[...initial]:blank(p), steps=[];
  if(!Array.isArray(state)||state.length!==p.board.length||state.some((v,i)=>![UNKNOWN,CLEAR,BUNKER].includes(v)||(!vars.includes(i)&&v!==UNKNOWN)))throw new Error('Invalid deduction state');
  while(true){
    const cs=residual(constraints,state);
    if(cs.some(invalid))return {solved:false,contradiction:true,state,steps};
    if(vars.every(i=>state[i]!==UNKNOWN))return {solved:true,contradiction:false,state,steps};
    const active=cs.filter(c=>c.cells.length);
    const step=direct(active)||(maxRule>=1?pair(active,false):null)||(maxRule>=2?pair(active,true):null)||(maxRule>=3?cluster(active,4,12):null);
    if(!step)return {solved:false,contradiction:false,state,steps};
    if(step.contradiction)return {solved:false,contradiction:true,state,steps};
    for(const [i,v] of step.assign)state[i]=v;
    steps.push(step);
  }
}
// Independent exact solver: counts solutions up to a limit using constraint pruning.
// Used for validation only, never for human logical difficulty.
export function countSolutions(p,{limit=2,nodeLimit=250000}={}){
  const {vars,constraints}=compile(p); let count=0,nodes=0,first=null,exhausted=false;
  const degree=new Map(vars.map(i=>[i,constraints.filter(c=>c.cells.includes(i)).length]));
  function search(state){
    if(count>=limit||exhausted)return;
    if(++nodes>nodeLimit){exhausted=true;return;}
    while(true){
      const cs=residual(constraints,state);if(cs.some(invalid))return;
      const c=cs.find(forced);if(!c)break;
      for(const i of c.cells)state[i]=c.count===0?CLEAR:BUNKER;
    }
    const unknown=vars.filter(i=>state[i]===UNKNOWN).sort((a,b)=>degree.get(b)-degree.get(a));
    if(!unknown.length){count++;first??=state;return;}
    for(const v of [CLEAR,BUNKER]){const next=[...state];next[unknown[0]]=v;search(next);}
  }
  search(blank(p));return {count,unique:count===1&&!exhausted&&limit>=2,first,nodes,exhausted};
}
export function assess(p){
  const result=deduce(p);
  const counts=Object.fromEntries(['direct','subset','overlap','cluster'].map(r=>[r,result.steps.filter(s=>s.rule===r).length]));
  // Hard needs true non-subset overlap or a sustained sequence of at least 3 subset deductions.
  const level=counts.cluster?'Championship':counts.overlap||counts.subset>=3?'Hard':counts.subset?'Medium':'Easy';
  return {...result,counts,level:result.solved?level:null};
}
export function validate(p){
  const exact=countSolutions(p), logical=assess(p);
  const valid=exact.unique&&logical.solved&&logical.state.every((v,i)=>v===exact.first[i])&&(!p.difficulty||p.difficulty===logical.level);
  return {valid,exact,logical};
}
export function check(p,state){
  const {vars,constraints}=compile(p);
  if(!Array.isArray(state)||state.length!==p.board.length||state.some((v,i)=>![UNKNOWN,CLEAR,BUNKER].includes(v)||(!vars.includes(i)&&v!==UNKNOWN)))return {ok:false,status:'invalid'};
  const placed=vars.filter(i=>state[i]===BUNKER).length;
  if(placed!==p.total)return {ok:false,status:'count',placed};
  if(constraints.some(c=>c.cells.filter(i=>state[i]===BUNKER).length!==c.count))return {ok:false,status:'clues',placed};
  return {ok:true,status:'complete',placed};
}
// Canonical signature: rotated/reflected boards are duplicates too.
export function fingerprint(p){
  const size=p.size,variants=[];
  for(let reflect=0;reflect<2;reflect++)for(let rotation=0;rotation<4;rotation++){
    const transformed=Array(size*size);
    for(let i=0;i<p.board.length;i++){
      let r=Math.floor(i/size),c=i%size;
      if(reflect)c=size-1-c;
      for(let k=0;k<rotation;k++)[r,c]=[c,size-1-r];
      transformed[r*size+c]=p.board[i];
    }
    variants.push(transformed.join(''));
  }
  return size+':'+p.total+':'+variants.sort()[0];
}
