import {validate,fingerprint} from '../engine/blueprint.mjs';
import {levelsForDay,dateRange,parseDay} from './calendar.mjs';
export const INVENTORY_VERSION=1;
export const GENERATOR_VERSION='bb-generator-1';
export const INVENTORY_PATH='data/daily-inventory.v1.json';
export const dailyId=(date,level)=>'bb-daily-v1-'+date+'-'+level.toLowerCase();
export function validateInventory(raw,{exclude=[],expectedDays}={}){
 if(!raw||raw.version!==INVENTORY_VERSION||raw.generatorVersion!==GENERATOR_VERSION||!Array.isArray(raw.days)||!raw.days.length)throw new Error('Invalid inventory version or structure');
 parseDay(raw.start);parseDay(raw.end);
 if(expectedDays!==undefined&&raw.days.length!==expectedDays)throw new Error('Wrong inventory length');
 const dates=dateRange(raw.start,raw.days.length);
 if(dates.at(-1)!==raw.end)throw new Error('Inventory date range mismatch');
 const excluded=new Set(exclude.map(fingerprint)),ids=new Set(exclude.map(p=>p.id)),byDate=new Map(),byId=new Map();
 for(let i=0;i<raw.days.length;i++){
  const day=raw.days[i],date=dates[i],levels=levelsForDay(date);
  if(day?.date!==date||!Array.isArray(day.puzzles)||day.puzzles.length!==3)throw new Error('Missing or invalid day '+date);
  const puzzles=[];
  for(let k=0;k<3;k++){
   const p=day.puzzles[k],level=levels[k],id=dailyId(date,level);
   if(!p||p.id!==id||p.date!==date||p.difficulty!==level||p.size!==({Easy:5,Medium:6,Hard:7,Championship:7})[level]||ids.has(id))throw new Error('Wrong or repeated puzzle '+id);
   const fp=fingerprint(p);
   if(excluded.has(fp))throw new Error('Duplicate puzzle '+id);
   if(!validate(p).valid)throw new Error('Rejected puzzle '+id);
   ids.add(id);excluded.add(fp);
   const frozen=Object.freeze({...p});puzzles.push(frozen);byId.set(id,frozen);
  }
  byDate.set(date,Object.freeze(puzzles));
 }
 return Object.freeze({start:raw.start,end:raw.end,days:Object.freeze(dates),byDate,byId});
}
