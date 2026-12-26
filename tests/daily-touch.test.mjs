import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {captureDailyCheck,reportDailyTouch} from '../integration/daily-touch.mjs';
import {createMemoryStore,createEvent,validateEvent,DAILY_TOUCH_VERSION,dailyTouchRegistryVersion} from '../vendor/tipcore-0.5.0/daily-touch/1.0.0/index.mjs';
import {validateInventory} from '../daily/inventory.mjs';
import {PUZZLES} from '../engine/fixtures.mjs';
import {validate,BUNKER,UNKNOWN} from '../engine/blueprint.mjs';
import {restoreDaily,submitDaily,writeDaily,readDaily,progressKey,loadDaily,currentStreak,dayProgress} from '../daily/progress.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const inv=validateInventory(JSON.parse(read('data/daily-inventory.v1.json')),{exclude:PUZZLES,expectedDays:90});
const [easy,medium,hard]=inv.byDate.get(inv.start);
const instant=new Date('2026-12-24T18:00:00.000Z');
const memory=()=>{const map=new Map();return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))};};
const solved=p=>({...restoreDaily(p,null),state:validate(p).exact.first.map(v=>v===BUNKER?BUNKER:UNKNOWN)});
const harness=(store=createMemoryStore(),clock=()=>instant.getTime())=>({store,clock,createStore:()=>store});
async function solve(p,store,h,when=instant,inventory=inv){
 const before=solved(p),cap=captureDailyCheck(store,inventory,p,before,when);
 const {result,session:next}=submitDaily(p,before,when),saved=result.ok&&writeDaily(store,p,next);
 return reportDailyTouch(store,p,cap,result,next,saved,h);
}
test('Daily Touch 1.0.0 exact pinned TIPCore 0.5.0 bundle checksums and unchanged Registry 2.0.0',()=>{
 const pin=JSON.parse(read('vendor/tipcore-0.5.0/PIN.json'));
 assert.equal(pin.sourceCommit,'48ca31adf43dab821e95dca7d4bcdb4b513037df');
 assert.equal(pin.tipCoreVersion,'0.5.0');assert.equal(pin.registryVersion,dailyTouchRegistryVersion);assert.equal(pin.dailyTouchVersion,DAILY_TOUCH_VERSION);
 assert.equal(pin.files.length,12);
 for(const f of pin.files)assert.equal(createHash('sha256').update(read(f.path)).digest('hex'),f.sha256,f.path);
 assert.deepEqual(read('vendor/tipcore-0.5.0/registry/products.generated.mjs'),read('vendor/tipcore-0.4.0/registry/products.generated.mjs'));
});
test('all audited original inventory, engine, calendar/progress, practice, brand and Activity Awareness files remain byte-identical',()=>{
 const baseline=JSON.parse(read('tests/daily-touch-baseline.json'));
 assert.equal(baseline.sourceCommit,'033e6da8e6d44fd0c2f50b802cc0c9d884fd01fb');
 for(const [path,sha] of Object.entries(baseline.gitBlobSha1)){
  const bytes=read(path);assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
 }
});
test('first genuine on-date solve produces only the seven contract fields; three solves yield one participation day and original three-puzzle streak',async()=>{
 const local=memory(),events=[],mem=createMemoryStore(),h=harness({record:async(event,opts)=>{events.push(event);return mem.record(event,opts);}});
 for(const p of [easy,medium,hard]){
  assert.equal((await solve(p,local,h)).status,'recorded');
  const event=events.at(-1);assert.deepEqual(Object.keys(event).sort(),['activityType','completedAt','contractVersion','eventId','participationDate','pillarId','productId']);
  assert.equal(event.completedAt,instant.toISOString());assert.equal(event.participationDate,p.date);assert.equal(event.productId,'tippuzzle');assert.equal(event.pillarId,'games');
  assert.equal(event.activityType,'daily-puzzle-completed');assert.ok(validateEvent(event,instant.getTime()));
  assert.equal(event.eventId,(await createEvent({productId:'tippuzzle',activityType:'daily-puzzle-completed',completionKey:p.id,completedAt:instant.toISOString()},{now:instant.getTime()})).eventId);
  const sessions=loadDaily(local,inv),s=(await mem.read({now:instant.getTime()})).summary;
  assert.equal(s.totalParticipationDays,1);assert.equal(s.currentStreak,1);assert.equal(s.totalActivities,events.length);
  assert.equal(dayProgress(inv,sessions,inv.start).onTime,events.length);assert.equal(currentStreak(inv,sessions,inv.start),events.length===3?1:0);
 }
 assert.equal(new Set(events.map(e=>e.eventId)).size,3);
});
test('previously completed, stale or reviewed saved solve cannot backfill or change the original date',async()=>{
 const local=memory(),h=harness(),before=solved(easy);
 assert.ok(writeDaily(local,easy,submitDaily(easy,before,instant).session));
 const prior=local.getItem(progressKey(easy));
 assert.equal(captureDailyCheck(local,inv,easy,before,instant),null);
 assert.equal(captureDailyCheck(local,inv,easy,readDaily(local,easy),instant),null);
 assert.equal((await solve(easy,local,h)).status,'ineligible');assert.equal(local.getItem(progressKey(easy)),prior);
 assert.equal((await h.store.read({now:instant.getTime()})).summary.totalActivities,0);
});
test('two stale eligible captures share one immutable event ID; later timestamp cannot overwrite the first event',async()=>{
 const local=memory(),h=harness(createMemoryStore(),()=>instant.getTime()+1000),before=solved(easy);
 const second=new Date(instant.getTime()+500);
 const a=captureDailyCheck(local,inv,easy,before,instant),b=captureDailyCheck(local,inv,easy,before,second);
 assert.ok(a&&b);const one=submitDaily(easy,before,instant),two=submitDaily(easy,before,second);
 assert.ok(writeDaily(local,easy,one.session));assert.equal((await reportDailyTouch(local,easy,a,one.result,one.session,true,h)).status,'recorded');
 const raw=local.getItem(progressKey(easy));assert.ok(writeDaily(local,easy,two.session));assert.equal(local.getItem(progressKey(easy)),raw);
 assert.equal((await reportDailyTouch(local,easy,b,two.result,two.session,true,h)).status,'conflict');
 assert.equal((await reportDailyTouch(local,easy,a,one.result,one.session,true,h)).status,'duplicate');
 const s=(await h.store.read({now:instant.getTime()+1000})).summary;assert.equal(s.totalActivities,1);assert.equal(s.currentStreak,1);
});
test('only actual inventory objects qualify; wrong day, future, archive, tutorial and practice never qualify',async()=>{
 const local=memory(),h=harness();
 for(const p of [PUZZLES[0],{id:'bb-v1-tutorial'}, {...easy},inv.byDate.get('2026-12-25')[0]])assert.equal(captureDailyCheck(local,inv,p,{complete:false},instant),null);
 assert.equal(captureDailyCheck(local,null,easy,solved(easy),instant),null);
 const after=new Date('2026-12-25T05:00:00.000Z');assert.equal((await solve(easy,local,h,after)).status,'ineligible');
 assert.equal(readDaily(local,easy).completedOn,'2026-12-25');
 assert.equal((await h.store.read({now:after.getTime()})).summary.totalActivities,0);
});
test('partial, incorrect, failed write, invalid persisted completion and mismatched exact state fail closed',async()=>{
 const local=memory(),h=harness(),before=solved(easy),cap=captureDailyCheck(local,inv,easy,before,instant),{result,session:next}=submitDaily(easy,before,instant);
 const partial=restoreDaily(easy,null);assert.equal((await reportDailyTouch(local,easy,cap,submitDaily(easy,partial,instant).result,partial,true,h)).status,'ineligible');
 assert.equal((await reportDailyTouch(local,easy,cap,result,next,false,h)).status,'ineligible');
 local.setItem(progressKey(easy),JSON.stringify({version:1,id:easy.id,state:partial.state,complete:true,completedOn:easy.date}));
 assert.equal((await reportDailyTouch(local,easy,cap,result,next,true,h)).status,'ineligible');
 local.setItem(progressKey(easy),'bad');assert.equal((await reportDailyTouch(local,easy,cap,result,next,true,h)).status,'ineligible');
 const differing={...next,state:next.state.map((v,i)=>easy.board[i]==='.'&&v!==BUNKER?0:v)};
 assert.ok(writeDaily(local,easy,differing));assert.notDeepEqual(differing.state,next.state);
 assert.equal((await reportDailyTouch(local,easy,cap,result,next,true,h)).status,'ineligible');
 assert.equal(captureDailyCheck({getItem(){throw Error('denied');}},inv,easy,before,instant),null);
 assert.equal((await h.store.read({now:instant.getTime()})).summary.totalActivities,0);
});
test('optional ledger denial never modifies product saves; retry uses exact same event even across midnight',async()=>{
 const local=memory(),attempts=[],before=solved(easy),when=new Date('2026-12-25T04:59:59.999Z');
 const cap=captureDailyCheck(local,inv,easy,before,when),{result,session:next}=submitDaily(easy,before,when);
 assert.ok(writeDaily(local,easy,next));const raw=local.getItem(progressKey(easy));let clock=when.getTime();
 const status=await reportDailyTouch(local,easy,cap,result,next,true,{clock:()=>clock,createStore:()=>({record:async(event)=>{attempts.push(event);clock+=1;return {status:'unavailable'};}})});
 assert.equal(status.status,'unavailable');assert.equal(attempts.length,2);assert.equal(attempts[0],attempts[1]);assert.equal(attempts[1].completedAt,when.toISOString());assert.equal(attempts[1].participationDate,easy.date);
 assert.equal(local.getItem(progressKey(easy)),raw);assert.equal(readDaily(local,easy).complete,true);
 assert.equal((await reportDailyTouch(local,easy,cap,result,next,true,{clock:()=>clock,createStore:()=>{throw Error('denied');}})).status,'unavailable');
});
test('exact ET midnight and DST spring/fall qualify only their actual inventory date (fall uses synthetic validated test day)',async()=>{
 const cases=[['2026-12-24','2026-12-25T04:59:59.999Z'],['2026-12-25','2026-12-25T05:00:00.000Z'],['2027-03-14','2027-03-15T03:59:59.999Z'],['2027-03-15','2027-03-15T04:00:00.000Z']];
 for(const [day,t] of cases){const date=new Date(t),p=inv.byDate.get(day).at(-1),h=harness(createMemoryStore(),()=>date.getTime());assert.equal((await solve(p,memory(),h,date)).status,'recorded');assert.equal((await h.store.read({now:date.getTime()})).summary.today.date,day);}
 // Both occurrences of 01:30 ET during fall back belong to the same civil day.
 const raw=JSON.parse(read('data/daily-inventory.v1.json')),source=raw.days.find(d=>d.date==='2027-03-14'),date='2027-11-07';
 const synthetic=validateInventory({...raw,start:date,end:date,days:[{date,puzzles:source.puzzles.map(p=>({...p,date,id:'bb-daily-v1-'+date+'-'+p.difficulty.toLowerCase()}))}]},{exclude:PUZZLES,expectedDays:1});
 for(const iso of ['2027-11-07T05:30:00.000Z','2027-11-07T06:30:00.000Z','2027-11-08T04:59:59.999Z']){const at=new Date(iso),h=harness(createMemoryStore(),()=>at.getTime());assert.equal((await solve(synthetic.byDate.get(date).at(-1),memory(),h,at,synthetic)).status,'recorded');}
 const after=new Date('2027-11-08T05:00:00.000Z');assert.equal((await solve(synthetic.byDate.get(date).at(-1),memory(),harness(),after,synthetic)).status,'ineligible');
});
