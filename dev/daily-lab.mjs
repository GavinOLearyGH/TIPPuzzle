import {validateInventory} from '../daily/inventory.mjs';
import {PUZZLES} from '../engine/fixtures.mjs';
import {dayKey,addDays,formatDay,levelsForDay,parseDay} from '../daily/calendar.mjs';
import {validate} from '../engine/blueprint.mjs';
import {currentStreak,dayProgress} from '../daily/progress.mjs';
const $=id=>document.getElementById(id);
let inventory,testSessions={};
function element(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function show(){
 const date=$('date').value;try{parseDay(date);}catch{$('status').textContent='Choose a valid date.';$('daily-report').replaceChildren();return;}
 const puzzles=inventory.byDate.get(date)??[];
 const prog=dayProgress(inventory,testSessions,date);
 $('status').textContent=formatDay(date)+' · '+levelsForDay(date).join(' / ')+' · '+prog.onTime+'/'+prog.total+' · streak '+currentStreak(inventory,testSessions,date);
 const area=$('daily-report');area.replaceChildren();
 if(!puzzles.length){area.append(element('p','No inventory available on this date.'));return;}
 for(const p of puzzles){
  const v=validate(p),article=element('article');
  article.append(element('h2',p.difficulty+' · '+p.size+' × '+p.size),element('p',p.id+' · '+p.total+' bunkers · '+v.exact.count+' solution · '+v.logical.steps.length+' logical steps'));
  const pre=element('pre',p.board.match(new RegExp('.{'+p.size+'}','g')).join('\n'));article.append(pre);
  const btn=element('button',testSessions[p.id]?.complete?'Completed in simulation':'Simulate completion');btn.disabled=!!testSessions[p.id]?.complete;
  btn.addEventListener('click',()=>{testSessions[p.id]={complete:true,completedOn:date};show();});article.append(btn);area.append(article);
 }
}
try{
 const response=await fetch('../data/daily-inventory.v1.json',{cache:'no-store'});if(!response.ok)throw new Error('No inventory');
 inventory=validateInventory(await response.json(),{exclude:PUZZLES});
 $('date').value=inventory.byDate.has(dayKey())?dayKey():inventory.start;
 $('date').addEventListener('change',show);
 for(const [id,offset] of [['previous',-1],['advance',1]])$(id).onclick=()=>{try{$('date').value=addDays($('date').value,offset);show();}catch{$('status').textContent='Choose a date first.';}};
 $('reset-test').onclick=()=>{testSessions={};show();};
 show();
}catch(err){$('status').textContent='Inventory rejected: '+err.message;for(const id of ['previous','advance','reset-test','date'])$(id).disabled=true;}
