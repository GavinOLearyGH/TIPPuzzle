// Real pinned TIPClubhouse V0.3 checkout, served alongside the candidate at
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
const pin=JSON.parse(await readFile(resolve(clubRoot,'vendor/tipcore-0.3.0/PIN.json'),'utf8'));
assert.ok(JSON.stringify(pin).includes('ae7dce5bba0b1aac12b9ab16eb4e5755b048e647'));
assert.equal(await readFile(resolve(clubRoot,'vendor/tipcore-0.3.0/registry/products.generated.mjs'),'utf8'),await readFile(resolve(root,'vendor/tipcore-0.3.0/registry/products.generated.mjs'),'utf8'));
assert.equal(await readFile(resolve(clubRoot,'vendor/tipcore-activity-1.2.0/status-v1.mjs'),'utf8'),await readFile(resolve(root,'vendor/tipcore-0.3.0/activity/status-v1.mjs'),'utf8'));
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.json':'application/json','.webmanifest':'application/manifest+json'};
for(const [engineName,engine] of [['Chromium',chromium],['WebKit',webkit]]){
 const browser=await engine.launch({headless:true});
 try{
  for(const deviceAppearance of ['light','dark']){
   const c=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,colorScheme:deviceAppearance,timezoneId:'Pacific/Auckland',reducedMotion:'reduce',serviceWorkers:'block'});
   try{
    await c.route('**/*',async route=>{
     const u=new URL(route.request().url());
     if(u.origin!==origin||route.request().method()!=='GET')return route.abort();
     const [,app,...parts]=u.pathname.split('/');
     const dir=app==='TIPClubhouse'?clubRoot:app==='TIPPuzzle'?root:null;
     if(!dir)return route.abort();const rel=parts.join('/')||'index.html',file=resolve(dir,rel.endsWith('/')?rel+'index.html':rel);
     if(!file.startsWith(dir+'/'))return route.abort();
     try{return route.fulfill({body:await readFile(file),contentType:mime[extname(file)]||'application/octet-stream'});}catch{return route.fulfill({status:404,body:'Not found'});}
    });
    const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date(now)});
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
    assert.equal(await row.getAttribute('href'),puzzle);assert.equal(await page.locator('.product-row').count(),8);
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
    await clubFromPuzzle();await target(hard);
    const box=await pill.boundingBox();assert.ok(box.width>=48&&box.height>=48);
    assert.equal(await page.locator('a a').count(),0);
    await pill.click();await page.locator('#play').waitFor();
    assert.equal(new URL(page.url()).hash,'#puzzle='+hard.id);assert.equal(await raw(progressKey(hard)),hardRaw);
    assert.match(await page.locator('#counter').textContent(),/^1 \/ /);
    await page.locator('#reset').click();await turnBack();await clubFromPuzzle();await target(medium);
    await row.click();await home();assert.equal(await page.locator('#play').count(),0); // Normal launcher stays distinct.
    await open(medium);
    const solution=validate(medium).exact.first;
    await page.locator('#reset').click();
    for(let i=0;i<solution.length;i++)if(solution[i]===1)await page.locator('[data-index="'+i+'"]').click();
    await page.locator('#check').click();assert.equal(JSON.parse(await raw(progressKey(medium))).complete,true);
    await turnBack();await clubFromPuzzle();const easyLink=await target(easy);
    assert.equal(await raw(progressKey(easy)),easyRaw);assert.notEqual(await raw(progressKey(medium)),mediumRaw);
    const record=await raw(statusKey);await put(progressKey(easy),'bad');
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await noPill();assert.equal(await raw(statusKey),record);
    await page.goto(easyLink);await home();assert.equal(await raw(progressKey(easy)),'bad');
    // Practice cannot create an advertised daily activity.
    await page.locator('a[href="#practice"]').click();await page.locator('[data-id]').first().click();await page.locator('.cell.available').first().click();
    await page.locator('#play-back').click();await page.getByRole('heading',{name:'Practice puzzles',exact:true}).waitFor();await page.getByRole('link',{name:'‹ Today',exact:true}).click();await home();
    await clubFromPuzzle();await noPill();
    await row.click();await home();await start(easy);await clubFromPuzzle();
    const expiryLink=await target(easy),before=await raw(progressKey(easy));
    await page.clock.fastForward(midnight-(await page.evaluate(()=>Date.now()))+100);
    await noPill();assert.equal(await raw(progressKey(easy)),before);
    await page.goto(expiryLink);await home();assert.equal(await page.locator('#play').count(),0);assert.equal(await raw(progressKey(easy)),before);
    await clubFromPuzzle();await noPill();assert.deepEqual(errors,[]);
    console.log(engineName,deviceAppearance,'fixed Heritage, normal launch, actual menu return, Resume, identical save bytes, recency, completion/reset, practice, invalid source, midnight passed');
   }finally{await c.close();}
  }
 }finally{await browser.close();}
}
