// Real pinned TIPClubhouse V0.5A checkout, served alongside the candidate at
// the exact same Pages origin in an isolated browser (never player storage).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium,webkit} from 'playwright';
import {PUZZLES} from '../engine/fixtures.mjs';
import {validate} from '../engine/blueprint.mjs';
import {validateInventory} from '../daily/inventory.mjs';
import {progressKey} from '../daily/progress.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const clubRoot=resolve(process.env.CLUBHOUSE_TEST_ROOT||resolve(root,'.clubhouse-test'));
const inventory=validateInventory(JSON.parse(await readFile(resolve(root,'data/daily-inventory.v1.json'),'utf8')),{exclude:PUZZLES});
const origin='https://gavinolearygh.github.io',puzzle=origin+'/TIPPuzzle/',club=origin+'/TIPClubhouse/';
const day='2026-12-24',now=Date.parse(day+'T18:00:00Z'),midnight=Date.parse('2026-12-25T05:00:00Z');
const [easy,medium,hard]=inventory.byDate.get(day),statusKey='tipcore.activity.v1.tippuzzle';
assert.equal(inventory.byId.size,270);
const pin=JSON.parse(await readFile(resolve(clubRoot,'vendor/tipcore-0.5.0/PIN.json'),'utf8'));
assert.equal(pin.sourceCommit,'48ca31adf43dab821e95dca7d4bcdb4b513037df');
assert.deepEqual(pin,JSON.parse(await readFile(resolve(root,'vendor/tipcore-0.5.0/PIN.json'),'utf8')));
for(const f of pin.files)assert.deepEqual(await readFile(resolve(clubRoot,f.path)),await readFile(resolve(root,f.path)),f.path);
const ledgerPath=origin+'/TIPPuzzle/vendor/tipcore-0.5.0/daily-touch/1.0.0/index.mjs';
async function ledgerSummary(page){return page.evaluate(async path=>(await (await import(path)).createIndexedDBStore().read()).summary,ledgerPath);}
async function waitForEvents(page,expected){
 await page.waitForFunction(async ({path,expected})=>(await (await import(path)).createIndexedDBStore().read()).summary?.totalActivities===expected,{path:ledgerPath,expected});
}
async function configureClock(c,engineName){
 await c.addInitScript(()=>localStorage.setItem('tipclubhouse.install-dismissed.v1','1'));
 // WebKit's fresh-page clock.install can fail; preserve an injected civil clock
 // through independent page loads in this isolated fixture using sessionStorage.
 if(engineName==='WebKit')await c.addInitScript(start=>{
  const NativeDate=Date;
  const savedOffset=sessionStorage.getItem('__testClockOffset');
  let offset=savedOffset===null?start-NativeDate.now():Number(savedOffset);
  sessionStorage.setItem('__testClockOffset',String(offset));
  class TestDate extends NativeDate {constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}}
  window.Date=TestDate;window.advanceTestClock=value=>{offset=value-NativeDate.now();sessionStorage.setItem('__testClockOffset',String(offset));};
 },now);
}
async function attachClock(page,engineName){if(engineName==='Chromium')await page.clock.install({time:new Date(now)});}
async function advanceClock(page,engineName,target){
 if(engineName==='Chromium')await page.clock.fastForward(target-(await page.evaluate(()=>Date.now())));
 else await page.evaluate(target=>{window.advanceTestClock(target);window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('focus'));},target);
}
async function routeProducts(c){
 await c.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin!==origin||route.request().method()!=='GET')return route.abort();
  const [,app,...parts]=u.pathname.split('/');
  const dir=app==='TIPClubhouse'?clubRoot:app==='TIPPuzzle'?root:null;
  if(!dir)return route.abort();const rel=parts.join('/')||'index.html',file=resolve(dir,rel.endsWith('/')?rel+'index.html':rel);
  if(!file.startsWith(dir+'/'))return route.abort();
  try{return route.fulfill({body:await readFile(file),contentType:mime[extname(file)]||'application/octet-stream'});}catch{return route.fulfill({status:404,body:'Not found'});}
 });
}
async function fillSolution(page,p){
 for(const [i,v] of validate(p).exact.first.entries())if(v===1)await page.locator('[data-index="'+i+'"]').click();
}

assert.equal(await readFile(resolve(clubRoot,'vendor/tipcore-activity-1.2.0/status-v1.mjs'),'utf8'),await readFile(resolve(root,'vendor/tipcore-0.3.0/activity/status-v1.mjs'),'utf8'));
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.json':'application/json','.webmanifest':'application/manifest+json'};
for(const [engineName,engine] of [['Chromium',chromium],['WebKit',webkit]]){
 const browser=await engine.launch({headless:true});
 try{
  for(const deviceAppearance of ['light','dark']){
   const c=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,colorScheme:deviceAppearance,timezoneId:'Pacific/Auckland',reducedMotion:'reduce',serviceWorkers:'block'});
   try{
    await configureClock(c,engineName);await routeProducts(c);
    const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await attachClock(page,engineName);
    const row=page.locator('.product-row[data-product="tippuzzle"]'),pill=page.locator('.activity-row:has(.product-row[data-product="tippuzzle"]) .resume-pill');
    const raw=k=>page.evaluate(k=>localStorage.getItem(k),k);
    const put=(k,v)=>page.evaluate(({k,v})=>localStorage.setItem(k,v),{k,v});
    const home=()=>page.locator('#daily-levels').waitFor();
    const noPill=async()=>{await pill.waitFor({state:'hidden'});assert.equal(await pill.getAttribute('href'),null);};
    const turnBack=async()=>{await page.locator('#play-back').click();await home();};
    const clubFromPuzzle=async()=>{
     await page.getByRole('button',{name:'Explore TIP products'}).click();
     const link=page.getByRole('link',{name:/TIPClubhouse/});
     assert.equal(await link.getAttribute('href'),club);
     await link.click();await row.waitFor();assert.equal(new URL(page.url()).pathname,'/TIPClubhouse/');
    };
    const open=async x=>{await page.locator('[data-id="'+x.id+'"]').click();await page.locator('#play').waitFor();};
    const start=async x=>{await open(x);await page.locator('.cell.available').first().click();assert.ok(await raw(progressKey(x)));await turnBack();};
    const target=async x=>{
     await pill.waitFor();const link=new URL(await pill.getAttribute('href'));assert.equal(link.origin+link.pathname,puzzle);
     assert.equal(link.searchParams.get('resume'),'1');assert.equal(link.searchParams.get('activity'),x.id);assert.equal(link.searchParams.get('source'),progressKey(x));return link.href;
    };
    await page.goto(club);await row.waitFor();await noPill();
    assert.equal(await row.getAttribute('href'),puzzle);assert.equal(await page.locator('.product-row').count(),9);
    await page.locator('#daily-touch[data-state=available]').waitFor();assert.match(await page.locator('#daily-touch-status').innerText(),/No activity recorded/);assert.equal((await ledgerSummary(page)).totalActivities,0);
    await row.click();await home();
    // Both products use unmodified Heritage even on a device set to dark.
    const palette=await page.evaluate(()=>({
     scheme:getComputedStyle(document.documentElement).colorScheme,
     paper:getComputedStyle(document.querySelector('.tip-app-header')).backgroundColor,
     bg:getComputedStyle(document.body).backgroundColor,
     title:getComputedStyle(document.querySelector('.tip-app-header__name')).color
    }));
    assert.deepEqual(palette,{scheme:'light',paper:'rgb(255, 255, 255)',bg:'rgb(245, 242, 233)',title:'rgb(7, 62, 40)'});
    await open(easy);await turnBack();await clubFromPuzzle();await noPill();
    await row.click();await home();await start(easy);await start(medium);await start(hard);
    const easyRaw=await raw(progressKey(easy)),mediumRaw=await raw(progressKey(medium)),hardRaw=await raw(progressKey(hard));
    await clubFromPuzzle();await target(hard);assert.equal((await ledgerSummary(page)).totalActivities,0);
    const box=await pill.boundingBox();assert.ok(box.width>=48&&box.height>=48);
    assert.equal(await page.locator('a a').count(),0);
    await pill.click();await page.locator('#play').waitFor();
    assert.equal(new URL(page.url()).hash,'#puzzle='+hard.id);assert.equal(await raw(progressKey(hard)),hardRaw);
    assert.match(await page.locator('#counter').textContent(),/^1 \/ /);await page.locator('#check').click();await page.getByText(/Place .* more/).waitFor();assert.equal((await ledgerSummary(page)).totalActivities,0);
    await page.locator('#reset').click();await turnBack();await clubFromPuzzle();await target(medium);
    await row.click();await home();assert.equal(await page.locator('#play').count(),0); // Normal launcher stays distinct.
    await open(medium);
    const solution=validate(medium).exact.first;
    await page.locator('#reset').click();
    for(let i=0;i<solution.length;i++)if(solution[i]===1)await page.locator('[data-index="'+i+'"]').click();
    await page.locator('#check').click();assert.equal(JSON.parse(await raw(progressKey(medium))).complete,true);
    await waitForEvents(page,1);
    const first=(await ledgerSummary(page));assert.equal(first.today.touched,true);assert.equal(first.totalParticipationDays,1);assert.equal(first.currentStreak,1);
    await turnBack();assert.equal(await page.locator('#today-completed').textContent(),'1 / 3');assert.equal(await page.locator('#daily-streak').textContent(),'0 days');
    // Genuine persisted completion, not a seeded Daily Touch event, appears in V0.5A.
    const beforeReturn=await page.evaluate(()=>Date.now());
    await clubFromPuzzle();const easyLink=await target(easy);
    assert.ok(await page.evaluate(()=>Date.now())>=beforeReturn,'simulated clock cannot move backwards across product navigation');
    await page.getByText("You've touched golf today.",{exact:true}).waitFor();
    assert.equal(await page.locator('#daily-touch-week .is-touched').count(),1);
    assert.equal(await page.locator('#daily-touch-current').textContent(),'1');
    await page.locator('#daily-touch-details summary').click();assert.match(await page.locator('#daily-touch-today').innerText(),/TIPPuzzle/);
    assert.match(await page.locator('#daily-touch-pillars').innerText(),/TIPGames/);
    assert.equal(await raw(progressKey(easy)),easyRaw);assert.notEqual(await raw(progressKey(medium)),mediumRaw);
    const record=await raw(statusKey);await put(progressKey(easy),'bad');
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await noPill();assert.equal(await raw(statusKey),record);
    await page.goto(easyLink);await home();assert.equal(await raw(progressKey(easy)),'bad');
    // Actual practice and tutorial completion must never earn Daily Touch or Resume.
    await page.locator('a[href="#practice"]').click();await page.locator('[data-id]').first().click();
    await fillSolution(page,PUZZLES[0]);await page.locator('#check').click();
    await page.getByText('Blueprint complete! All bunkers are in the right places.').waitFor();
    assert.equal((await ledgerSummary(page)).totalActivities,1);
    await page.locator('#play-back').click();await page.getByRole('heading',{name:'Practice puzzles',exact:true}).waitFor();await page.getByRole('link',{name:'‹ Today',exact:true}).click();await home();
    await page.locator('#home-help').click();await page.locator('#tutorial-action').click();
    await page.locator('#play').waitFor();await page.locator('[data-index="4"]').click();await page.locator('#check').click();await page.getByText('Blueprint complete! All bunkers are in the right places.').waitFor();
    await page.locator('#play-back').click();await home();assert.equal((await ledgerSummary(page)).totalActivities,1);
    await clubFromPuzzle();await noPill();
    await row.click();await home();await start(easy);await clubFromPuzzle();
    const expiryLink=await target(easy),before=await raw(progressKey(easy));
    await advanceClock(page,engineName,midnight+100);
    await noPill();assert.equal(await raw(progressKey(easy)),before);await page.getByText('Did you touch golf today?',{exact:true}).waitFor();
    await page.goto(expiryLink);await home();assert.equal(await page.locator('#play').count(),0);assert.equal(await raw(progressKey(easy)),before);
    // A previous daily solve stays recreational even if it was resumed before midnight.
    await page.goto(puzzle+'#puzzle='+easy.id);await page.locator('#play').waitFor();
    await page.locator('#reset').click();await fillSolution(page,easy);await page.locator('#check').click();
    await page.getByText(/Finished recreationally; no daily streak credit/).waitFor();
    assert.equal((await ledgerSummary(page)).totalActivities,1);
    await page.locator('#play-back').click();await page.getByRole('link',{name:'‹ Today',exact:true}).click();await home();
    // Three genuine solves give three distinct events but only ONE additional participation day.
    for(const p of inventory.byDate.get('2026-12-25')){
     await open(p);await fillSolution(page,p);await page.locator('#check').click();
     await page.getByText('Blueprint complete! All bunkers are in the right places.').waitFor();
     await turnBack();
    }
    await waitForEvents(page,4);assert.equal(await page.locator('#today-completed').textContent(),'3 / 3');assert.equal(await page.locator('#daily-streak').textContent(),'1 day');
    await open(inventory.byDate.get('2026-12-25')[0]);assert.equal(await page.locator('#check').isDisabled(),true);
    await page.reload();await page.locator('#play').waitFor();assert.equal(await page.locator('#check').isDisabled(),true);await turnBack();assert.equal((await ledgerSummary(page)).totalActivities,4);
    await clubFromPuzzle();await noPill();await page.getByText("You've touched golf today.",{exact:true}).waitFor();
    assert.equal(await page.locator('#daily-touch-current').textContent(),'2');assert.equal(await page.locator('#daily-touch-week .is-touched').count(),2);
    const final=await ledgerSummary(page);assert.equal(final.totalParticipationDays,2);assert.equal(final.totalActivities,4);assert.deepEqual(errors,[]);
    console.log(engineName,deviceAppearance,'fixed Heritage, normal launch, actual menu return, Resume, save bytes, recency, reset, genuine Daily Touch, no partial/practice/tutorial/archive/review credit, multi-solve one day, midnight and independent streak passed');
   }finally{await c.close();}
  }
  for(const scenario of ['prior','failed-save','denied-ledger']){
   const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   try{
    await configureClock(c,engineName);await routeProducts(c);
    if(scenario==='failed-save')await c.addInitScript(()=>{
     const original=Storage.prototype.setItem;
     Storage.prototype.setItem=function(key,value){if(key.startsWith('tippuzzle.blueprint.daily.v1.')&&JSON.parse(value).complete===true)throw new Error('test save denied');return original.call(this,key,value);};
    });
    if(scenario==='denied-ledger')await c.addInitScript(()=>Object.defineProperty(window,'indexedDB',{get(){throw Error('test ledger denied');}}));
    const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await attachClock(page,engineName);
    await page.goto(puzzle);await page.locator('#daily-levels').waitFor();
    if(scenario==='prior'){
     // Seed only a legacy product save, never a Daily Touch event.
     const state=validate(easy).exact.first.map(v=>v===1?1:-1);
     const record=JSON.stringify({version:1,id:easy.id,state,complete:true,completedOn:easy.date});
     await page.evaluate(({key,record})=>localStorage.setItem(key,record),{key:progressKey(easy),record});
     await page.reload();await page.locator('#daily-levels').waitFor();await page.locator('[data-id="'+easy.id+'"]').click();await page.locator('#play').waitFor();
     assert.equal(await page.locator('#check').isDisabled(),true);assert.equal((await ledgerSummary(page)).totalActivities,0);
     assert.equal(await page.evaluate(k=>localStorage.getItem(k),progressKey(easy)),record);
    }else{
     await page.locator('[data-id="'+easy.id+'"]').click();await page.locator('#play').waitFor();await fillSolution(page,easy);await page.locator('#check').click();
     await page.getByText(/Blueprint complete! All bunkers/).waitFor();
     const persisted=JSON.parse(await page.evaluate(k=>localStorage.getItem(k),progressKey(easy)));
     if(scenario==='failed-save'){
      assert.equal(persisted.complete,false);await page.getByText(/Progress could not be saved/).waitFor();assert.equal((await ledgerSummary(page)).totalActivities,0);
     }else{assert.equal(persisted.complete,true);assert.match(await page.locator('#feedback').innerText(),/^Blueprint complete!/);assert.doesNotMatch(await page.locator('#feedback').innerText(),/could not be saved/);}
    }
    await page.goto(club);await page.locator('#daily-touch[data-state='+ (scenario==='denied-ledger'?'unavailable':'available')+']').waitFor();
    if(scenario==='denied-ledger')assert.match(await page.locator('#daily-touch-status').innerText(),/unavailable/);
    else assert.match(await page.locator('#daily-touch-status').innerText(),/No activity recorded/);
    assert.deepEqual(errors,[]);console.log(engineName,scenario,'no false Daily Touch credit; existing gameplay and save semantics preserved');
   }finally{await c.close();}
  }
 }finally{await browser.close();}
}
