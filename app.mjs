import {PUZZLES} from './engine/fixtures.mjs';
import {LEVELS,validate,coordinate,UNKNOWN,CLEAR,BUNKER} from './engine/blueprint.mjs';
import {createSession,edit,undo,reset,submit,loadProgress,saveProgress} from './engine/session.mjs';
import {dayKey,formatDay} from './daily/calendar.mjs';
import {INVENTORY_PATH,validateInventory} from './daily/inventory.mjs';
import {mountPuzzleShell} from './integration/product-shell.mjs?v=0.1b.2-nav040';
import {syncPuzzleActivity,resolvePuzzleResume,clearPuzzleActivity,ORDER_KEY} from './integration/activity.mjs?v=0.1b.2';
import {captureDailyCheck,reportDailyTouch} from './integration/daily-touch.mjs?v=0.1b.2.1';
import {DAILY_SAVE_PREFIX,restoreDaily,loadDaily,readDaily,writeDaily,submitDaily,dayProgress,currentStreak,dailyStatus} from './daily/progress.mjs';
const app=document.querySelector('#app'),rules=document.querySelector('#rules');
const TUTORIAL=Object.freeze({version:1,id:'bb-v1-tutorial',size:3,total:1,board:'#1##.#0.0',difficulty:'Easy'});
const catalog=PUZZLES.filter(p=>{try{return validate(p).valid;}catch{return false;}});
const byId=new Map([...catalog,TUTORIAL].map(p=>[p.id,p]));
const storage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)};
const unsaved=new Set();
const productShell=mountPuzzleShell(document.querySelector('#product-shell'),()=>!unsaved.size||confirm('Some puzzle progress could not be saved. Leave TIPPuzzle anyway?'));
const sessions=loadProgress(storage,[...catalog,TUTORIAL]);
let current=null,mode=BUNKER,notice='',noticeType='',opener=null;
let inventory=null,dailySessions={},today=dayKey(),inventoryUnavailable=false;
const $=s=>app.querySelector(s);
const descriptions={Easy:'Direct deductions',Medium:'Connect clues',Hard:'Overlapping clues',Championship:'Advanced deduction'};
const sameLevel=p=>p.date?(inventory?.byDate.get(p.date)??[]):catalog.filter(x=>x.difficulty===p.difficulty);
const sessionStore=p=>p.date?dailySessions:sessions;
function session(p){return sessionStore(p)[p.id]??=(p.date?restoreDaily(p,null):createSession(p));}
function setSession(p,s){sessionStore(p)[p.id]=s;}
function persist(p){
 const saved=p.date?writeDaily(storage,p,session(p)):saveProgress(storage,sessions);
 if(saved){unsaved.delete(p.id);if(p.date)syncPuzzleActivity(storage,inventory,p.id);}
 else{unsaved.add(p.id);if(p.date)clearPuzzleActivity(storage);}
 return saved;
}
function archiveDates(){return inventory?.days.filter(date=>date<today)??[];}
function dayContext(p){return p.date?(p.date===dayKey()?"Today's puzzle · "+formatDay(p.date):"Previous puzzle · "+formatDay(p.date)):'Bunker Blueprint';}
function dailyBack(p){return p.date&&p.date<today?'#archive='+p.date:p.date?'#home':'#practice';}
function focusHeading(){const target=$('h1');if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});target.addEventListener('blur',()=>target.removeAttribute('tabindex'),{once:true});}}
function go(hash){if(location.hash===hash)render(true);else location.hash=hash;}
function navigate(id){go(id?'#puzzle='+id:'#home');}
function route(){const match=location.hash.match(/^#puzzle=([a-z0-9-]+)$/);const p=match?byId.get(match[1])??null:null;return p?.date&&p.date>today?null:p;}
function render(focus=false){
 today=dayKey();
 current=route();mode=BUNKER;notice='';noticeType='';
 productShell.show(!current);if(focus)productShell.close();
 document.body.classList.toggle('playing',!!current);
 if(current){if(current.date&&readDaily(storage,current).state.some(v=>v!==UNKNOWN)&&!unsaved.has(current.id))syncPuzzleActivity(storage,inventory,current.id);renderPlay(current);}
 else if(location.hash==='#practice')renderPractice();
 else if(location.hash.startsWith('#archive'))renderArchive();
 else renderDailyHome();
 if(focus){window.scrollTo(0,0);focusHeading();}
}
function dailyCard(p){
 const s=dailySessions[p.id],status=dailyStatus(p,s);
 const detail=p.size+' × '+p.size+' · '+descriptions[p.difficulty]+(s?.complete&&s.completedOn!==p.date?' · Finished later':'');
 const action=s?.complete?'Review':status;
 return '<button class="level-card" data-id="'+p.id+'" data-complete="'+!!s?.complete+'"><span><strong class="label">'+p.difficulty+'</strong><span class="detail">'+detail+'</span></span><span class="next">'+(s?.complete?'✓ Done':action==='Resume'?'Resume <span aria-hidden="true">›</span>':'<span class="visually-hidden">Play</span><span class="chevron" aria-hidden="true">›</span>')+'</span></button>';
}
function connectCards(){app.querySelectorAll('[data-id]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.id)));}
function renderDailyHome(){
 const puzzles=inventory?.byDate.get(today)??[];
 const stats=inventory?dayProgress(inventory,dailySessions,today):{onTime:0,total:0};
 const streak=inventory?currentStreak(inventory,dailySessions,today):0;
 app.innerHTML='<section class="daily-intro"><div class="preview-label">Playable Preview · V0.1B.2.1</div><h1>Bunker Blueprint</h1><p>Read the clues. Place the bunkers.</p><div class="daily-date" id="today-date">'+formatDay(today)+'</div></section>'+
 (puzzles.length?
 '<div class="daily-summary"><div class="daily-stat"><span>Today’s completed</span><strong id="today-completed">'+stats.onTime+' / 3</strong></div><div class="daily-stat"><span>Daily streak</span><strong id="daily-streak">'+streak+' '+(streak===1?'day':'days')+'</strong></div></div><div class="daily-heading"><h2>Today’s puzzles</h2><span>Resets midnight ET</span></div><div class="levels" id="daily-levels">'+puzzles.map(dailyCard).join('')+'</div>':
 '<div class="daily-unavailable"><h2>No daily puzzles available</h2><p>'+(inventoryUnavailable?'The inventory could not be loaded. Try again later or play practice puzzles.':'There is no validated puzzle set for this date. Practice puzzles remain available.')+'</p></div>')+
 '<div class="daily-links"><a class="secondary" href="#practice">Practice puzzles</a><button class="secondary" id="home-help">How to play</button>'+(archiveDates().length?'<a class="secondary" href="#archive">Previous puzzles</a>':'')+'</div>'+
 '<p class="daily-note">Complete all three daily puzzles before midnight ET to build your streak.</p>';
 connectCards();
 $('#home-help').addEventListener('click',openRules);
}
function renderArchive(){
 const dates=archiveDates();
 const requested=location.hash.split('=')[1];
 const selected=dates.includes(requested)?requested:dates.at(-1);
 app.innerHTML='<div class="archive-heading"><h1>Previous puzzles</h1><a class="back" href="#home">‹ Today</a></div>'+
 (selected?'<p class="daily-note">Play earlier blueprints for fun. Late completions do not count towards daily streaks.</p><label class="archive-picker">Choose date<select id="archive-date">'+[...dates].reverse().map(date=>'<option value="'+date+'"'+(date===selected?' selected':'')+'>'+formatDay(date)+'</option>').join('')+'</select></label><div class="levels">'+inventory.byDate.get(selected).map(dailyCard).join('')+'</div>':'<p>No previous daily puzzles yet.</p>');
 $('#archive-date')?.addEventListener('change',e=>go('#archive='+e.target.value));
 connectCards();
}
function renderPractice(){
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
 app.innerHTML='<div class="archive-heading"><h1>Practice puzzles</h1><a class="back" href="#home">‹ Today</a></div><section class="hero"><div><h2>Bunker Blueprint</h2><p style="margin-top:8px">Read the clues. Place the bunkers. Complete the course blueprint.</p></div><div class="hero-art"><div><strong>Every clue counts.</strong><p>A 2 needs exactly two bunkers touching its four sides.</p></div><div class="mini-grid" aria-hidden="true">'+mini+'</div></div></section><div class="section-title"><h2>Choose a level</h2><span>'+catalog.length+' blueprints</span></div><div class="levels">'+LEVELS.map(card).join('')+'</div><div class="daily-links"><button class="secondary" id="home-tutorial">Learn to play</button><button class="secondary" id="practice-help">How to play</button></div>';
 app.querySelectorAll('[data-id]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.id)));
 $('#home-tutorial').addEventListener('click',()=>navigate(TUTORIAL.id));
 $('#practice-help').addEventListener('click',openRules);
}
function renderPlay(p){
 const tutorial=p.id===TUTORIAL.id, list=sameLevel(p), s=session(p);
 app.innerHTML='<section id="play"><div class="play-head"><div><h1>'+(tutorial?'Guided example':p.difficulty)+'</h1><p>'+(tutorial?'Learn the basic rules':'Bunker Blueprint')+'</p></div><div class="play-head-actions"><button class="icon-button" id="play-help" type="button" aria-label="How to play">?</button><a class="back" id="play-back" href="'+(tutorial?'#home':dailyBack(p))+'">‹ Puzzles</a></div></div>'+(p.date?'<p id="play-day-context" class="daily-day-context" role="status">'+dayContext(p)+'</p>':'')+
 (!tutorial&&!p.date?'<label class="puzzle-select">Blueprint <select id="puzzle-select" aria-label="Choose blueprint">'+list.map((q,i)=>'<option value="'+q.id+'"'+(q.id===p.id?' selected':'')+'> '+(i+1)+' of '+list.length+(sessions[q.id]?.complete?' · Complete':'')+'</option>').join('')+'</select></label>':'')+
 '<div class="puzzle-meta"><span>Bunkers placed</span><strong id="counter" aria-live="polite">0 / '+p.total+'</strong></div>'+
 '<div class="board-wrap" style="--size:'+p.size+'"><div class="board-labels" aria-hidden="true"><span></span>'+Array.from({length:p.size},(_,i)=>'<span>'+String.fromCharCode(65+i)+'</span>').join('')+'</div><div class="board-body"><div class="row-labels" aria-hidden="true">'+Array.from({length:p.size},(_,i)=>'<span>'+(i+1)+'</span>').join('')+'</div><div class="board" aria-label="'+p.size+' by '+p.size+' puzzle board" role="group"></div></div></div>'+
 '<div class="legend"><span><i class="swatch clue">2</i> Clue</span><span><i class="swatch terrain"></i> Terrain</span><span><i class="swatch bunker"></i> Bunker</span><span><i class="swatch clear">✓</i> Clear</span></div>'+
 '<div class="tools" role="group" aria-label="Placement tool"><button class="tool" data-mode="1" aria-pressed="true"><span class="swatch bunker" aria-hidden="true"></span>Bunker</button><button class="tool" data-mode="0" aria-pressed="false"><span class="swatch clear" aria-hidden="true">✓</span>Clear</button><button class="tool" data-mode="-1" aria-pressed="false">⌫ Erase</button></div>'+
 '<div class="controls"><button id="undo">Undo</button><button id="reset">Reset</button><button class="primary" id="check">Check solution</button></div><p id="feedback" class="feedback" role="status" aria-live="polite"></p><div class="after" id="after"></div></section>';
 $('#play-help').addEventListener('click',openRules);
 const board=$('.board');
 for(let i=0;i<p.board.length;i++){
   const c=p.board[i], available=c==='.',cell=document.createElement(available?'button':'div');cell.className='cell '+(available?'available':c==='#'?'terrain':'clue');cell.dataset.index=i;
   if(available){
     cell.type='button';
     cell.addEventListener('click',()=>{const before=session(p);const next=edit(p,before,i,mode);if(next===before)return;setSession(p,next);notice='';noticeType='';const saved=persist(p);if(!saved){notice='Progress could not be saved on this device.';noticeType='error';}update(p);});
   }else{cell.setAttribute('role','img');cell.setAttribute('aria-label',coordinate(p.size,i)+(c==='#'?' fixed terrain':' clue '+c));if(c!=='#'){cell.textContent=c;}}
   board.append(cell);
 }
 if(!tutorial&&!p.date)$('#puzzle-select').addEventListener('change',e=>navigate(e.target.value));
 app.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=Number(b.dataset.mode);notice='';noticeType='';update(p);}));
 $('#undo').addEventListener('click',()=>{setSession(p,undo(session(p)));notice='';noticeType='';persist(p);update(p);});
 $('#reset').addEventListener('click',()=>{setSession(p,reset(p,session(p)));notice='Blueprint reset.';noticeType='';mode=BUNKER;persist(p);update(p);});
 $('#check').addEventListener('click',()=>{
   const before=session(p),instant=new Date();
   const capture=captureDailyCheck(storage,inventory,p,before,instant);
   const {result,session:next}=p.date?submitDaily(p,before,instant):submit(p,before);
   setSession(p,next);
   if(result.ok){
     notice='Blueprint complete! All bunkers are in the right places.';noticeType='success';
     if(p.date&&next.completedOn!==p.date)notice+=' Finished recreationally; no daily streak credit.';
     const saved=persist(p);
     if(!saved)notice+=' Progress could not be saved.';
     // Do not delay completion, navigation, streak updates or Resume for this optional write.
     if(capture)void reportDailyTouch(storage,p,capture,result,next,saved);
   }else if(result.status==='count'){
     notice=result.placed<p.total?'Place '+(p.total-result.placed)+' more bunker'+(p.total-result.placed===1?'':'s')+'.':'Remove '+(result.placed-p.total)+' bunker'+(result.placed-p.total===1?'':'s')+'.';noticeType='error';
   }else{notice='Not quite. One or more numbered clues do not match. Keep going!';noticeType='error';}
   update(p);
 });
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
 if(!message&&s.complete){message='Blueprint complete!'+(p.date&&s.completedOn!==p.date?' Finished recreationally.':'');noticeType='success';}
 if(!message&&tutorial){message=s.state[4]===BUNKER?'Exactly one bunker touches the 1. Mark the square beside the zeros Clear if you like, then check.':'The 1 has only one available neighbour. Select Bunker and tap the outlined square.';}
 if(!message)message='Match every clue and the total.';
 $('#feedback').textContent=message;$('#feedback').dataset.type=noticeType;
 const after=$('#after');
 if(s.complete && !after.children.length){
   const next=tutorial?catalog.find(p=>p.difficulty==='Easy'):sameLevel(p).find(q=>q.id!==p.id&&!sessionStore(q)[q.id]?.complete);
   const action=document.createElement('button');action.className='primary';action.textContent=next?(tutorial?'Play Easy':p.date?'Next daily puzzle':'Next blueprint'):'Back to puzzles';action.addEventListener('click',()=>next?navigate(next.id):go(tutorial?'#home':dailyBack(p)));
   const replay=document.createElement('button');replay.className='secondary';replay.textContent='Replay blueprint';replay.addEventListener('click',()=>{if(!confirm('Replay this blueprint and replace its completed preview state?'))return;setSession(p,reset(p,session(p)));persist(p);notice='';noticeType='';mode=BUNKER;update(p);});
   after.append(action);if(!p.date)after.append(replay);if(document.activeElement?.disabled)action.focus({preventScroll:true});
 }else if(!s.complete)after.replaceChildren();
}
function openRules(){opener=document.activeElement;rules.showModal();}
document.querySelector('#close-rules').addEventListener('click',()=>rules.close());
document.querySelector('#dismiss-rules').addEventListener('click',()=>rules.close());
document.querySelector('#tutorial-action').addEventListener('click',()=>{rules.close();navigate(TUTORIAL.id);});
rules.addEventListener('close',()=>opener?.focus({preventScroll:true}));
// Rollover is a presentation transition only: never replace an active puzzle or its undo stack.
function refreshDay(){
 const now=dayKey();if(now===today)return;
 today=now;
 syncPuzzleActivity(storage,inventory);
 if(current){
  if(current.date){
   const context=$('#play-day-context');if(context)context.textContent=dayContext(current);
   const back=$('#play-back');if(back)back.href=dailyBack(current);
  }
 }else render();
}
async function init(){
 app.innerHTML='<p role="status">Loading today’s puzzles…</p>';
 try{
  const response=await fetch(new URL(INVENTORY_PATH,import.meta.url),{cache:'no-store'});
  if(!response.ok)throw new Error('Inventory not available');
  inventory=validateInventory(await response.json(),{exclude:catalog});
  dailySessions=loadDaily(storage,inventory);
  for(const [id,p] of inventory.byId)byId.set(id,p);
 }catch(err){inventoryUnavailable=true;console.warn('Daily inventory unavailable:',err.message);}
 // Validate a Clubhouse direct resume before syncing or replacing a stale summary.
 const request=new URL(location.href);
 if(request.searchParams.has('resume')){
  const resume=resolvePuzzleResume(storage,inventory,request.searchParams);
  for(const key of ['resume','activity','source'])request.searchParams.delete(key);
  request.hash=resume?'puzzle='+resume.p.id:'home';
  if(resume)dailySessions[resume.p.id]=resume.session;
  history.replaceState(null,'',request);
 }
 syncPuzzleActivity(storage,inventory);
 window.addEventListener('hashchange',()=>render(true));
 function refreshActivity(){refreshDay();if(!unsaved.size)syncPuzzleActivity(storage,inventory);}
 window.addEventListener('pageshow',refreshActivity);
 window.addEventListener('focus',refreshActivity);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshActivity();});
 setInterval(refreshDay,1000);
 window.addEventListener('storage',e=>{
  if(!inventory)return;
  if(e.key===ORDER_KEY){syncPuzzleActivity(storage,inventory);return;}
  if(!e.key?.startsWith(DAILY_SAVE_PREFIX))return;
  syncPuzzleActivity(storage,inventory);
  const p=inventory.byId.get(e.key.slice(DAILY_SAVE_PREFIX.length));if(!p)return;
  const s=readDaily(storage,p);
  if(current?.id===p.id){
   if(s.complete){dailySessions[p.id]=s;notice='';update(p);}
  }else{dailySessions[p.id]=s;if(!current)render();}
 });
 render();
}
init();
