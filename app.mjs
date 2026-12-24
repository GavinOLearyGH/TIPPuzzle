import {PUZZLES} from './engine/fixtures.mjs';
import {LEVELS,validate,coordinate,UNKNOWN,CLEAR,BUNKER} from './engine/blueprint.mjs';
import {createSession,edit,undo,reset,submit,loadProgress,saveProgress} from './engine/session.mjs';
const app=document.querySelector('#app'),rules=document.querySelector('#rules');
const TUTORIAL=Object.freeze({version:1,id:'bb-v1-tutorial',size:3,total:1,board:'#1##.#0.0',difficulty:'Easy'});
const catalog=PUZZLES.filter(p=>{try{return validate(p).valid;}catch{return false;}});
const byId=new Map([...catalog,TUTORIAL].map(p=>[p.id,p]));
const storage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)};
const sessions=loadProgress(storage,[...catalog,TUTORIAL]);
let current=null,mode=BUNKER,notice='',noticeType='',opener=null;
const $=s=>app.querySelector(s);
const descriptions={Easy:'Direct deductions',Medium:'Connect clues',Hard:'Overlapping clues',Championship:'Advanced deduction'};
const sameLevel=p=>catalog.filter(x=>x.difficulty===p.difficulty);
function session(p){return sessions[p.id]??=createSession(p);}
function persist(){return saveProgress(storage,sessions);}
function focusHeading(){const target=$('h1');if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});target.addEventListener('blur',()=>target.removeAttribute('tabindex'),{once:true});}}
function navigate(id){const hash=id?'#puzzle='+id:'#home';if(location.hash===hash)render(true);else location.hash=hash;}
function route(){const match=location.hash.match(/^#puzzle=([a-z0-9-]+)$/);return match?byId.get(match[1])??null:null;}
function render(focus=false){current=route();mode=BUNKER;notice='';noticeType='';if(current)renderPlay(current);else renderHome();if(focus){window.scrollTo(0,0);focusHeading();}}
function renderHome(){
 const card=level=>{
   const puzzles=catalog.filter(p=>p.difficulty===level);
   if(!puzzles.length)return '';
   const completed=puzzles.filter(p=>sessions[p.id]?.complete).length;
   const started=puzzles.find(p=>sessions[p.id]&&!sessions[p.id].complete&&sessions[p.id].state.some(v=>v!==UNKNOWN));
   const target=started??puzzles.find(p=>!sessions[p.id]?.complete)??puzzles[0];
   const action=completed===puzzles.length?'Review':started?'Resume':'Play';
   return '<button class="level-card" data-id="'+target.id+'" data-complete="'+(completed===puzzles.length)+'"><span><strong class="label">'+level+'</strong><span class="detail">'+puzzles[0].size+' × '+puzzles[0].size+' · '+descriptions[level]+' · '+completed+'/'+puzzles.length+'</span></span><span class="next">'+action+' →</span></button>';
 };
 const mini=['','b','','','2','b','','',''].map(v=>'<span class="'+(v==='b'?'mini-sand':v?'mini-clue':'')+'">'+(v==='b'?'':v)+'</span>').join('');
 app.innerHTML='<section class="hero"><div><h1>Bunker Blueprint</h1><p style="margin-top:8px">Read the clues. Place the bunkers. Complete the course blueprint.</p></div><div class="hero-art"><div><strong>Every clue counts.</strong><p>A 2 needs exactly two bunkers touching its four sides.</p></div><div class="mini-grid" aria-hidden="true">'+mini+'</div></div></section><div class="section-title"><h2>Practice puzzles</h2><span>'+catalog.length+' blueprints</span></div><div class="levels">'+LEVELS.map(card).join('')+'</div><button class="secondary tutorial-link" id="home-tutorial">Learn to play</button>';
 app.querySelectorAll('[data-id]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.id)));
 $('#home-tutorial').addEventListener('click',()=>navigate(TUTORIAL.id));
}
function renderPlay(p){
 const tutorial=p.id===TUTORIAL.id, list=sameLevel(p), s=session(p);
 app.innerHTML='<section id="play"><div class="play-head"><div><h1>'+(tutorial?'Guided example':p.difficulty)+'</h1><p>'+(tutorial?'Learn the basic rules':'Bunker Blueprint')+'</p></div><a class="back" href="#home">‹ Puzzles</a></div>'+
 (!tutorial?'<label class="puzzle-select">Blueprint <select id="puzzle-select" aria-label="Choose blueprint">'+list.map((q,i)=>'<option value="'+q.id+'"'+(q.id===p.id?' selected':'')+'> '+(i+1)+' of '+list.length+(sessions[q.id]?.complete?' · Complete':'')+'</option>').join('')+'</select></label>':'')+
 '<div class="puzzle-meta"><span>Bunkers placed</span><strong id="counter" aria-live="polite">0 / '+p.total+'</strong></div>'+
 '<div class="board-wrap" style="--size:'+p.size+'"><div class="board-labels" aria-hidden="true"><span></span>'+Array.from({length:p.size},(_,i)=>'<span>'+String.fromCharCode(65+i)+'</span>').join('')+'</div><div class="board-body"><div class="row-labels" aria-hidden="true">'+Array.from({length:p.size},(_,i)=>'<span>'+(i+1)+'</span>').join('')+'</div><div class="board" aria-label="'+p.size+' by '+p.size+' puzzle board" role="group"></div></div></div>'+
 '<div class="legend"><span><i class="swatch clue">2</i> Clue</span><span><i class="swatch terrain"></i> Terrain</span><span><i class="swatch bunker"></i> Bunker</span><span><i class="swatch clear">✓</i> Clear</span></div>'+
 '<div class="tools" role="group" aria-label="Placement tool"><button class="tool" data-mode="1" aria-pressed="true"><span class="swatch bunker" aria-hidden="true"></span>Bunker</button><button class="tool" data-mode="0" aria-pressed="false"><span class="swatch clear" aria-hidden="true">✓</span>Clear</button><button class="tool" data-mode="-1" aria-pressed="false">⌫ Erase</button></div>'+
 '<div class="controls"><button id="undo">Undo</button><button id="reset">Reset</button><button class="primary" id="check">Check solution</button></div><p id="feedback" class="feedback" role="status" aria-live="polite"></p><div class="after" id="after"></div></section>';
 const board=$('.board');
 for(let i=0;i<p.board.length;i++){
   const c=p.board[i], available=c==='.',cell=document.createElement(available?'button':'div');cell.className='cell '+(available?'available':c==='#'?'terrain':'clue');cell.dataset.index=i;
   if(available){
     cell.type='button';
     cell.addEventListener('click',()=>{const before=session(p);const next=edit(p,before,i,mode);if(next===before)return;sessions[p.id]=next;notice='';noticeType='';const saved=persist();if(!saved){notice='Progress could not be saved on this device.';noticeType='error';}update(p);});
   }else{cell.setAttribute('role','img');cell.setAttribute('aria-label',coordinate(p.size,i)+(c==='#'?' fixed terrain':' clue '+c));if(c!=='#'){cell.textContent=c;}}
   board.append(cell);
 }
 if(!tutorial)$('#puzzle-select').addEventListener('change',e=>navigate(e.target.value));
 app.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=Number(b.dataset.mode);notice='';noticeType='';update(p);}));
 $('#undo').addEventListener('click',()=>{sessions[p.id]=undo(session(p));notice='';noticeType='';persist();update(p);});
 $('#reset').addEventListener('click',()=>{sessions[p.id]=reset(p,session(p));notice='Blueprint reset.';noticeType='';mode=BUNKER;persist();update(p);});
 $('#check').addEventListener('click',()=>{const {result,session:next}=submit(p,session(p));sessions[p.id]=next;if(result.ok){notice='Blueprint complete! All bunkers are in the right places.';noticeType='success';if(!persist())notice+=' Progress could not be saved.';}else if(result.status==='count'){notice=result.placed<p.total?'Place '+(p.total-result.placed)+' more bunker'+(p.total-result.placed===1?'':'s')+'.':'Remove '+(result.placed-p.total)+' bunker'+(result.placed-p.total===1?'':'s')+'.';noticeType='error';}else{notice='Not quite. One or more numbered clues do not match. Keep going!';noticeType='error';}update(p);});
 update(p);
}
function update(p){
 const s=session(p), tutorial=p.id===TUTORIAL.id, placed=s.state.filter(v=>v===BUNKER).length;
 $('#counter').textContent=placed+' / '+p.total;
 app.querySelectorAll('.cell.available').forEach(b=>{
   const i=Number(b.dataset.index),v=s.state[i];b.classList.toggle('bunker',v===BUNKER);b.classList.toggle('clear',v===CLEAR);b.classList.toggle('hint',tutorial&&!s.complete&&i===4&&v!==BUNKER);
   b.setAttribute('aria-label',coordinate(p.size,i)+': '+(v===BUNKER?'Bunker':v===CLEAR?'Clear':'Undecided'));
   b.disabled=s.complete;
 });
 app.querySelectorAll('[data-mode]').forEach(b=>{b.setAttribute('aria-pressed',String(Number(b.dataset.mode)===mode));b.disabled=s.complete;});
 $('#undo').disabled=s.complete||!s.history.length;
 $('#reset').disabled=s.complete||!s.state.some(v=>v!==UNKNOWN);
 $('#check').disabled=s.complete;
 $('#play').classList.toggle('puzzle-complete',s.complete);
 let message=notice;
 if(!message&&s.complete){message='Blueprint complete!';noticeType='success';}
 if(!message&&tutorial){message=s.state[4]===BUNKER?'Exactly one bunker touches the 1. Mark the square beside the zeros Clear if you like, then check.':'The 1 has only one available neighbour. Select Bunker and tap the outlined square.';}
 if(!message)message='Match every clue and the total.';
 $('#feedback').textContent=message;$('#feedback').dataset.type=noticeType;
 const after=$('#after');
 if(s.complete && !after.children.length){
   const next=tutorial?catalog.find(p=>p.difficulty==='Easy'):sameLevel(p).find(q=>q.id!==p.id&&!sessions[q.id]?.complete);
   const action=document.createElement('button');action.className='primary';action.textContent=next?(tutorial?'Play Easy':'Next blueprint'):'Back to puzzles';action.addEventListener('click',()=>navigate(next?.id));
   const replay=document.createElement('button');replay.className='secondary';replay.textContent='Replay blueprint';replay.addEventListener('click',()=>{if(!confirm('Replay this blueprint and replace its completed preview state?'))return;sessions[p.id]=reset(p,session(p));persist();notice='';noticeType='';mode=BUNKER;update(p);});
   after.append(action,replay);if(document.activeElement?.disabled)action.focus({preventScroll:true});
 }else if(!s.complete)after.replaceChildren();
}
document.querySelector('#help').addEventListener('click',()=>{opener=document.activeElement;rules.showModal();});
document.querySelector('#close-rules').addEventListener('click',()=>rules.close());
document.querySelector('#dismiss-rules').addEventListener('click',()=>rules.close());
document.querySelector('#tutorial-action').addEventListener('click',()=>{rules.close();navigate(TUTORIAL.id);});
rules.addEventListener('close',()=>opener?.focus({preventScroll:true}));
window.addEventListener('hashchange',()=>render(true));render();
