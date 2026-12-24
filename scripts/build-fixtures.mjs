import {generate} from '../engine/generator.mjs';
import {validate,fingerprint,LEVELS} from '../engine/blueprint.mjs';
import {writeFileSync} from 'node:fs';
const result=[],exclude=new Set();
for(const difficulty of LEVELS){
 const n=difficulty==='Championship'?2:3;
 for(let i=1;i<=n;i++){
  const r=generate({seed:'tip-blueprint-v1-'+difficulty+'-'+i,difficulty,attempts:25000,exclude});
  if(!r.puzzle)throw new Error('No '+difficulty+' fixture');
  const p={...r.puzzle,id:'bb-v1-'+difficulty.toLowerCase()+'-'+i};exclude.add(fingerprint(p));result.push(p);
  const v=validate(p);
  console.log(p.id,p.size,p.total,'attempts',r.attempts,v.logical.counts,p.board.match(new RegExp('.{'+p.size+'}','g')));
 }
}
// Candidate output only; never overwrite the published catalog.
writeFileSync(new URL('../engine/fixtures.proposed.mjs',import.meta.url),'// Frozen V0.1A fixture definitions. Never regenerate published IDs.\nexport const PUZZLES = Object.freeze('+JSON.stringify(result,null,2)+'.map(Object.freeze));\n');
