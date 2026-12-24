import {neighbours,assess,validate,fingerprint,LEVELS,RULE_VERSION} from './blueprint.mjs';
export function seeded(seed){
 let s=2166136261;for(const ch of String(seed))s=Math.imul(s^ch.charCodeAt(0),16777619);
 return ()=>{s+=0x6D2B79F5;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
}
export function candidate(rng,size){
  const cells=Array.from({length:size*size},()=>rng()<0.40?'c':rng()<0.12?'#':'.');
  const vars=cells.flatMap((v,i)=>v==='.'?[i]:[]);
  const bunkers=new Set(vars.filter(()=>rng()<0.38));
  if(bunkers.size<1||bunkers.size>=vars.length||!cells.includes('c'))return null;
  const board=cells.map((v,i)=>v==='c'?String(neighbours(size,i).filter(n=>bunkers.has(n)).length):v).join('');
  return {version:RULE_VERSION,id:'candidate',size,total:bunkers.size,board};
}
export function generate({seed,difficulty,size=({Easy:5,Medium:6,Hard:7,Championship:7})[difficulty],attempts=1500,exclude=new Set(),fallback=[]}){
  if(!LEVELS.includes(difficulty)||!Number.isInteger(size)||size<3||size>9||!Number.isInteger(attempts)||attempts<0||attempts>100000)throw new Error('Invalid generation options');
  const rng=seeded(seed);
  for(let i=0;i<attempts;i++){
    const p=candidate(rng,size);
    if(!p||exclude.has(fingerprint(p)))continue;
    const logical=assess(p);
    if(!logical.solved||logical.level!==difficulty)continue;
    const result={...p,id:'bb-'+size+'-'+[...p.board].map(c=>c==='.'?'a':c==='#'?'b':c).join('')+'-'+p.total,difficulty};
    if(validate(result).valid)return {puzzle:result,attempts:i+1,fallback:false};
  }
  for(const p of fallback)if(p.size===size&&p.difficulty===difficulty&&!exclude.has(fingerprint(p))&&validate(p).valid)return {puzzle:{...p},attempts,fallback:true};
  return {puzzle:null,attempts,fallback:false};
}
