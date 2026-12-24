import {PUZZLES} from '../engine/fixtures.mjs';
import {validate,coordinate,fingerprint} from '../engine/blueprint.mjs';
const $=id=>document.getElementById(id);
for(const p of PUZZLES){const o=document.createElement('option');o.value=p.id;o.textContent=p.id;$('fixture').append(o);}
function report(p,meta=''){
 const v=validate(p),area=$('result');area.replaceChildren();
 const summary=document.createElement('h2');summary.textContent=v.valid?'Validated · '+v.logical.level:'Rejected';area.append(summary);
 const pre=document.createElement('pre');pre.textContent=[p.id,meta,p.size+' × '+p.size+' | '+p.total+' bunkers','Exact solutions (capped at 2): '+v.exact.count,'Unique: '+v.exact.unique,'No-guess logic: '+v.logical.solved,'Deduction counts: '+JSON.stringify(v.logical.counts),'Board:',...p.board.match(new RegExp('.{'+p.size+'}','g')),'Solution (B = bunker, · = clear):',...v.logical.state.map((s,i)=>p.board[i]==='.'?(s===1?'B':s===0?'·':'?'):p.board[i]).join('').match(new RegExp('.{'+p.size+'}','g'))].filter(Boolean).join('\n');area.append(pre);
 const list=document.createElement('ol');
 for(const step of v.logical.steps){
  const li=document.createElement('li');li.textContent=step.rule+' · '+step.sources.join(' / ')+' — '+step.explanation+' '+step.assign.map(([i,x])=>coordinate(p.size,i)+' '+(x?'bunker':'clear')).join(', ') + (step.patterns?' ('+step.patterns+' allowed patterns)':'');list.append(li);
 }
 area.append(list);
}
$('inspect').onclick=()=>{const p=PUZZLES.find(p=>p.id===$('fixture').value);report(p);$('status').textContent='Fixture inspected.';};
$('generate').onclick=()=>{
 $('generate').disabled=true;$('status').textContent='Generating candidate…';$('result').replaceChildren();
 const worker=new Worker('./worker.mjs',{type:'module'});
 const finish=()=>{$('generate').disabled=false;worker.terminate();};
 worker.onmessage=e=>{try{const r=e.data;if(r.error){$('status').textContent=r.error;return;}if(r.puzzle){report(r.puzzle,'Attempts: '+r.attempts+' · '+(r.fallback?'validated fixture fallback':'new candidate'));$('status').textContent=r.fallback?'Generation budget reached; using a verified fixture.':'New candidate accepted.';}else $('status').textContent='No valid candidate within the budget. Nothing published.';}finally{finish();}};
 worker.onerror=()=>{$('status').textContent='Generation failed. Nothing published.';finish();};
 worker.postMessage({seed:$('seed').value,difficulty:$('level').value,fingerprints:PUZZLES.map(fingerprint)});
};
