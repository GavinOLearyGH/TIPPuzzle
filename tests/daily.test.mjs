import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dayKey,addDays,weekday,parseDay,levelsForDay,dateRange,newDay} from '../daily/calendar.mjs';
import {validateInventory,dailyId} from '../daily/inventory.mjs';
import {PUZZLES} from '../engine/fixtures.mjs';
import {fingerprint,validate,BUNKER} from '../engine/blueprint.mjs';
import {edit} from '../engine/session.mjs';
import {restoreDaily,writeDaily,readDaily,loadDaily,submitDaily,dayProgress,currentStreak,dailyStatus,progressKey} from '../daily/progress.mjs';
const raw=JSON.parse(readFileSync(new URL('../data/daily-inventory.v1.json',import.meta.url),'utf8'));
const inv=validateInventory(raw,{exclude:PUZZLES,expectedDays:90});
const date=inv.start,day1=inv.byDate.get(date),day2=inv.byDate.get(addDays(date,1));
const memory=()=>{const map=new Map();return {map,getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}};
const solve=p=>({...restoreDaily(p,null),state:validate(p).exact.first.map(v=>v===BUNKER?BUNKER:-1)});
test('90 contiguous ET dates / 270 validated puzzles, frozen first-block hash, distinct fingerprints and all difficulty quotas',()=>{
 assert.equal(inv.start,'2026-12-24');assert.equal(inv.end,'2027-03-23');assert.equal(inv.days.length,90);assert.equal(inv.byId.size,270);
 assert.equal(createHash('sha256').update(JSON.stringify(raw.days.slice(0,90))).digest('hex'),'1336b7f35be3710e2a297c13811cfddea072cefea7cba994ae4636d342d1d2c0');
 const ids=new Set(),fps=new Set(PUZZLES.map(fingerprint)),counts={};
 for(const d of inv.days){const ps=inv.byDate.get(d);assert.deepEqual(ps.map(p=>p.difficulty),levelsForDay(d));for(const p of ps){
  assert.equal(p.id,dailyId(d,p.difficulty));assert.ok(Object.isFrozen(p));assert.ok(!ids.has(p.id));assert.ok(!fps.has(fingerprint(p)));ids.add(p.id);fps.add(fingerprint(p));counts[p.difficulty]=(counts[p.difficulty]??0)+1;
  const v=validate(p);assert.ok(v.valid);assert.equal(v.exact.count,1);assert.equal(v.logical.level,p.difficulty);
 }}
 assert.deepEqual(counts,{Easy:64,Medium:90,Hard:90,Championship:26});
 assert.equal(inv.byDate.has('2027-03-24'),false);assert.equal(inv.byDate.has('2026-12-23'),false);
});
test('local ET midnight is independent of UTC day and adjusts for spring/fall DST',()=>{
 assert.equal(dayKey('2026-12-25T04:59:59.999Z'),'2026-12-24');
 assert.equal(dayKey('2026-12-25T05:00:00.000Z'),'2026-12-25');
 assert.equal(dayKey('2027-03-14T04:59:59.999Z'),'2027-03-13');
 assert.equal(dayKey('2027-03-14T05:00:00.000Z'),'2027-03-14');
 assert.equal(dayKey('2027-03-15T03:59:59.999Z'),'2027-03-14');
 assert.equal(dayKey('2027-03-15T04:00:00.000Z'),'2027-03-15');
 assert.equal(dayKey('2027-11-07T03:59:59.999Z'),'2027-11-06');
 assert.equal(dayKey('2027-11-07T04:00:00.000Z'),'2027-11-07');
 assert.equal(dayKey('2027-11-08T04:59:59.999Z'),'2027-11-07');
 assert.equal(dayKey('2027-11-08T05:00:00.000Z'),'2027-11-08');
 assert.equal(newDay('2026-12-24','2026-12-25T04:59:59Z'),false);assert.equal(newDay('2026-12-24','2026-12-25T05:00:00Z'),true);
});
test('Gregorian day arithmetic and 21 puzzles per Monday–Sunday week',()=>{
 assert.equal(addDays('2026-12-31',1),'2027-01-01');assert.equal(addDays('2028-02-28',1),'2028-02-29');assert.equal(addDays('2028-03-01',-1),'2028-02-29');
 assert.throws(()=>parseDay('2027-02-29'));assert.throws(()=>parseDay('2026-13-01'));assert.throws(()=>parseDay('2026-1-01'));
 assert.equal(weekday('2026-12-28'),1);const ds=dateRange('2026-12-28',7);assert.equal(ds.flatMap(levelsForDay).length,21);
 assert.deepEqual(ds.slice(0,5).map(levelsForDay),Array(5).fill(['Easy','Medium','Hard']));
 assert.deepEqual(ds.slice(5).map(levelsForDay),Array(2).fill(['Medium','Hard','Championship']));
});
test('malformed, changed difficulty, duplicate, gap and invalid inventory fail closed',()=>{
 for(const mutate of [
   x=>x.version=2,x=>x.days.pop(),x=>x.days[0].date='2026-12-25',
   x=>x.days[0].puzzles.reverse(),x=>x.days[0].puzzles[0].board='0'.repeat(25),
   x=>{const p=x.days[1].puzzles[0],old=x.days[0].puzzles[0];p.board=old.board;p.total=old.total;},
   x=>x.days[0].puzzles[0].id='foreign'
 ]){const x=structuredClone(raw);mutate(x);assert.throws(()=>validateInventory(x,{exclude:PUZZLES,expectedDays:90}));}
});
test('daily saves isolated by immutable puzzle ID; existing practice data untouched',()=>{
 const storage=memory();storage.setItem('tippuzzle.blueprint.practice.v1','original practice');
 const p=day1[0],i=p.board.indexOf('.'),s=edit(p,restoreDaily(p,null),i,BUNKER);
 assert.equal(writeDaily(storage,p,s),true);assert.deepEqual(readDaily(storage,p).state,s.state);
 assert.equal(dailyStatus(p,readDaily(storage,p)),'Resume');assert.equal(dailyStatus(day2[0],readDaily(storage,day2[0])),'Play');
 assert.equal(storage.getItem('tippuzzle.blueprint.practice.v1'),'original practice');
 assert.equal(Object.keys(loadDaily(storage,inv)).length,1);
 storage.setItem(progressKey(p),JSON.stringify({version:1,id:p.id,state:s.state,complete:true,completedOn:p.date}));
 assert.equal(readDaily(storage,p).complete,false);
 storage.setItem(progressKey(p),'unreadable');assert.equal(readDaily(storage,p).complete,false);
 assert.equal(writeDaily({getItem(){throw Error()},setItem(){throw Error()}},p,s),false);
});
test('daily completion is credited only on its ET date; late completion preserved and future submission blocked',()=>{
 const p=day1[0],s=solve(p);
 assert.equal(submitDaily(p,s,'2026-12-24T04:59:59Z').result.status,'unavailable');
 const official=submitDaily(p,s,'2026-12-25T04:59:59Z');assert.equal(official.session.completedOn,date);assert.equal(official.session.complete,true);
 const late=submitDaily(p,s,'2026-12-25T05:00:00Z');assert.equal(late.session.completedOn,'2026-12-25');assert.equal(late.session.complete,true);
 assert.equal(dailyStatus(p,late.session),'Complete · practice');
 const storage=memory();assert.ok(writeDaily(storage,p,official.session));assert.ok(writeDaily(storage,p,restoreDaily(p,null)));
 assert.equal(readDaily(storage,p).completedOn,date,'stale writes must not erase completed daily results');
 assert.equal(restoreDaily(p,{...official.session,completedOn:'2026-12-23'}).complete,false);
});
test('streak needs all three on-time puzzles and persists through the next day until a day is missed',()=>{
 const sessions={};for(const p of day1)sessions[p.id]=submitDaily(p,solve(p),'2026-12-25T04:59:59Z').session;
 assert.deepEqual(dayProgress(inv,sessions,date),{total:3,completed:3,onTime:3});assert.equal(currentStreak(inv,sessions,date),1);
 assert.equal(currentStreak(inv,sessions,'2026-12-25'),1);
 for(const p of day2)sessions[p.id]=submitDaily(p,solve(p),'2026-12-26T04:59:59Z').session;
 assert.equal(currentStreak(inv,sessions,'2026-12-25'),2);assert.equal(currentStreak(inv,sessions,'2026-12-26'),2);assert.equal(currentStreak(inv,sessions,'2026-12-27'),0);
 const p=day2[0];sessions[p.id]=submitDaily(p,solve(p),'2026-12-26T05:00:00Z').session;
 assert.equal(dayProgress(inv,sessions,'2026-12-25').completed,3);assert.equal(dayProgress(inv,sessions,'2026-12-25').onTime,2);
 assert.equal(currentStreak(inv,sessions,'2026-12-26'),0);
});
test('extended calendar simulation across ten years including leap days always returns three daily levels',()=>{
 const dates=dateRange('2027-01-01',3653);assert.equal(dates.length,3653);
 for(const d of dates){assert.equal(levelsForDay(d).length,3);assert.ok(levelsForDay(d).includes('Hard'));}
 // This is a calendar test, not a claim that ten years of puzzle boards have been generated.
});
