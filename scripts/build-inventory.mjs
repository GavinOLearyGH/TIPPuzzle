// Offline content production. Never replaces an existing dated inventory.
import {existsSync,writeFileSync,renameSync,readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {PUZZLES} from '../engine/fixtures.mjs';
import {generate} from '../engine/generator.mjs';
import {fingerprint} from '../engine/blueprint.mjs';
import {dateRange,levelsForDay,addDays} from '../daily/calendar.mjs';
import {dailyId,GENERATOR_VERSION,INVENTORY_VERSION,validateInventory} from '../daily/inventory.mjs';
const [start,output='data/daily-inventory.v1.json',priorPath]=process.argv.slice(2);
if(!start)throw new Error('Usage: node scripts/build-inventory.mjs YYYY-MM-DD [new output file] [prior inventory file]');
if(existsSync(output)||existsSync(output+'.tmp'))throw new Error('Refusing to replace a frozen inventory');
const prior=priorPath?JSON.parse(readFileSync(priorPath,'utf8')):null;
if(prior){
 validateInventory(prior,{exclude:PUZZLES});
 if(start!==addDays(prior.end,1))throw new Error('New block must start the day after the previous block ends');
}
const dates=dateRange(start,90),exclude=new Set([...PUZZLES,...(prior?.days.flatMap(d=>d.puzzles)??[])].map(fingerprint)),days=[],stats={};
const t=performance.now();
for(const date of dates){
 const puzzles=[];
 for(const difficulty of levelsForDay(date)){
  let result,totalAttempts=0;
  // Fixed seed, deterministic bounded retry schedule. Failure aborts the entire block.
  for(let attempt=0;attempt<8;attempt++){
   result=generate({seed:'tippuzzle|'+GENERATOR_VERSION+'|'+date+'|'+difficulty+'|'+attempt,difficulty,attempts:25000,exclude});
   totalAttempts+=result.attempts;
   if(result.puzzle)break;
  }
  if(!result?.puzzle)throw new Error('No valid nonduplicate puzzle for '+date+' '+difficulty+' after '+totalAttempts+' candidates');
  const p={...result.puzzle,id:dailyId(date,difficulty),date};
  exclude.add(fingerprint(p));puzzles.push(p);
  const s=stats[difficulty]??={puzzles:0,attempts:0,maxAttempts:0};
  s.puzzles++;s.attempts+=totalAttempts;s.maxAttempts=Math.max(s.maxAttempts,totalAttempts);
 }
 days.push({date,puzzles});
 if(days.length%10===0||days.length===90) console.log('Validated generation '+days.length+'/90 days · '+Math.round((performance.now()-t)/1000)+'s');
}
const inventory={version:INVENTORY_VERSION,generatorVersion:GENERATOR_VERSION,start:prior?.start??start,end:dates.at(-1),days:[...(prior?.days??[]),...days]};
validateInventory(inventory,{exclude:PUZZLES,expectedDays:(prior?.days.length??0)+90});
const body=JSON.stringify({...inventory,days:[]}).replace('"days":[]','"days":[\n'+inventory.days.map(d=>JSON.stringify(d)).join(',\n')+'\n]')+'\n';
writeFileSync(output+'.tmp',body,{flag:'wx'});renameSync(output+'.tmp',output);
console.log(JSON.stringify({start,end:dates.at(-1),puzzles:270,durationSeconds:Math.round((performance.now()-t)/1000),stats},null,2));
