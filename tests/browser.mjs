import {createRequire} from 'node:module'; const {chromium}=createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import {PUZZLES} from '../engine/fixtures.mjs';
import {validate} from '../engine/blueprint.mjs';
import {readFileSync} from 'node:fs';
import {STATUS_KEY} from '../integration/activity.mjs';
import {progressKey} from '../daily/progress.mjs';
import {validateInventory} from '../daily/inventory.mjs';
const inventory=validateInventory(JSON.parse(readFileSync(new URL('../data/daily-inventory.v1.json',import.meta.url),'utf8')),{exclude:PUZZLES});
const onDate=new Date('2026-12-26T17:00:00Z'); // Saturday in New York
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const url=process.env.PREVIEW_URL||'http://127.0.0.1:8765/';
const errors=[];
function luminance(s){const rgb=s.match(/\d+(?:\.\d+)?/g).slice(0,3).map(x=>Number(x)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
try{
 for(const colorScheme of ['light','dark']){
  for(const width of [320,375,390,430,900]){
   const context=await browser.newContext({viewport:{width,height:width===900?900:844},colorScheme,deviceScaleFactor:1,isMobile:width!==900,hasTouch:width!==900});
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   await page.clock.setFixedTime(onDate);await page.goto(url);await page.getByRole('heading',{name:'Bunker Blueprint',exact:true}).waitFor();
   assert.equal(await page.locator('#daily-levels .level-card').count(),3);
   assert.match(await page.locator('#today-date').textContent(),/Saturday/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
   assert.match(await page.title(),/TIPPuzzle.*The Irish Par/);
   assert.match(await page.locator('.preview-label').textContent(),/V0\.1B\.2\.1$/);
   const palette=await page.evaluate(()=>({
    scheme:getComputedStyle(document.documentElement).colorScheme,
    background:getComputedStyle(document.body).backgroundColor,
    header:getComputedStyle(document.querySelector('.tip-app-header')).backgroundColor,
    card:getComputedStyle(document.querySelector('.level-card')).backgroundColor,
    title:getComputedStyle(document.querySelector('.tip-app-header__name')).color,
    accent:getComputedStyle(document.querySelector('.tip-app-header__name strong')).color
   }));
   assert.deepEqual(palette,{scheme:'light',background:'rgb(245, 242, 233)',header:'rgb(255, 255, 255)',card:'rgb(255, 255, 255)',title:'rgb(7, 62, 40)',accent:'rgb(8, 118, 61)'});

   const header=page.locator('.tip-app-header__row'),toggle=page.getByRole('button',{name:'Explore TIP products'});
   assert.ok(Math.abs((await header.boundingBox()).height-64)<=1);
   assert.equal(await page.locator('.tip-app-header__name strong').textContent(),'Puzzle');
   assert.equal(await page.locator('.tip-app-header__descriptor').textContent(),'Golf Logic Puzzles');
   assert.ok((await toggle.boundingBox()).width>=48);
   if(width===390&&process.env.SHOT_DIR)await page.screenshot({path:process.env.SHOT_DIR+'/home-'+colorScheme+'.png',fullPage:true});
   await toggle.click();const menu=page.getByRole('navigation',{name:'TIP products'});
   await menu.waitFor();assert.equal(await menu.locator('.tip-product-nav__link').count(),9);
   assert.match(await menu.locator('[aria-current=page]').innerText(),/TIPPuzzle.*Current/s);
   assert.deepEqual(await menu.locator('h3').allTextContents(),['TIPGolf · Play the Course','TIPGames · Play the Game','TIPStudio · Build the Bag','TIPTraining · Build the Player']);
   assert.equal(await menu.getByRole('link',{name:/TIPDaily/}).getAttribute('href'),'https://www.theirishpar.com/DailyChallenge/');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
   const menuContrast=await page.evaluate(()=>{
    const header=document.querySelector('.tip-app-header'),name=document.querySelector('.tip-app-header__name strong'),link=document.querySelector('.tip-product-nav__link'),status=document.querySelector('.tip-product-nav__status');
    return [[getComputedStyle(name).color,getComputedStyle(header).backgroundColor],[getComputedStyle(status).color,getComputedStyle(link).backgroundColor]];
   });
   for(const [fg,bg] of menuContrast)assert.ok(ratio(fg,bg)>=4.5);
   if(width===390&&process.env.SHOT_DIR)await page.screenshot({path:process.env.SHOT_DIR+'/menu-'+colorScheme+'.png',fullPage:true});
   await page.keyboard.press('Escape');assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   assert.ok(await toggle.evaluate(el=>el===document.activeElement));
   await page.getByRole('button',{name:/^Championship/}).click();
   await page.locator('.board').waitFor();
   assert.equal(await page.locator('.cell').count(),49);
   assert.equal(await page.getByRole('button',{name:'Explore TIP products'}).count(),0);
   assert.ok(await page.getByRole('button',{name:'How to play'}).isVisible());
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
   const dimensions=await page.locator('.cell.available').first().boundingBox();
   assert.ok(dimensions.width>=36&&dimensions.height>=36);
   const pairs=await page.evaluate(()=>{
     const col=(selector,property)=>getComputedStyle(document.querySelector(selector))[property];
     const root=getComputedStyle(document.documentElement);
     function swatch(v){const e=document.createElement('i');e.style.color='var('+v+')';document.body.append(e);const c=getComputedStyle(e).color;e.remove();return c;}
     return [
       ['clues',col('.cell.clue','color'),col('.cell.clue','backgroundColor')],
       ['body',col('body','color'),col('body','backgroundColor')],
       ['muted',col('.play-head p','color'),col('body','backgroundColor')],
       ['action',col('#check','color'),col('#check','backgroundColor')],
       ['available markers',swatch('--field-ink'),swatch('--clear')],
       ['axis labels',swatch('--field-ink'),swatch('--board')],
       ['grid boundaries',swatch('--line'),swatch('--field')],
       ['bunker border',swatch('--sand-line'),swatch('--sand')],
       ['focus on field',swatch('--tip-focus'),swatch('--field')]
     ];
   });
   for(const [name,fg,bg] of pairs){const r=ratio(fg,bg); const standard=['grid boundaries','bunker border','focus on field'].includes(name)?3:4.5;assert.ok(r>=standard,`${colorScheme} ${name} ${r.toFixed(2)} < ${standard}`);}
   if(width===390&&process.env.SHOT_DIR)await page.screenshot({path:process.env.SHOT_DIR+'/game-'+colorScheme+'.png',fullPage:true});
   console.log(colorScheme,width,'fixed Heritage, no overflow','tile',dimensions.width.toFixed(1),'contrast',pairs.map(([name,fg,bg])=>name+':'+ratio(fg,bg).toFixed(2)).join(' | '));
   await context.close();
  }
 }
 const context=await browser.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.clock.setFixedTime(onDate);await page.goto(url);await page.getByRole('heading',{name:'Bunker Blueprint',exact:true}).waitFor();await page.getByRole('button',{name:'How to play'}).click();await page.getByRole('dialog').waitFor();await page.getByRole('button',{name:'Try a guided example'}).click();
 await page.getByRole('heading',{name:'Guided example'}).waitFor();
 await page.getByRole('button',{name:'B2: Undecided'}).click();
 await page.getByRole('button',{name:'Check solution'}).click();
 await page.getByText('Blueprint complete! All bunkers are in the right places.').waitFor();
 await page.getByRole('button',{name:'Play Easy',exact:true}).click();
 await page.getByRole('heading',{name:'Easy',exact:true}).waitFor();
 const p=PUZZLES[0],solution=validate(p).exact.first;
 const first=page.locator('.cell.available').first();await first.click();assert.match(await first.getAttribute('aria-label'),/Bunker/);
 await page.locator('[data-mode="0"]').click();await first.click();assert.match(await first.getAttribute('aria-label'),/Clear/);
 await page.getByRole('button',{name:/Erase/}).click();await first.click();assert.match(await first.getAttribute('aria-label'),/Undecided/);
 await page.getByRole('button',{name:'Undo',exact:true}).click();assert.match(await first.getAttribute('aria-label'),/Clear/);
 await page.getByRole('button',{name:'Check solution'}).click();await page.getByText(/Place .* more/).waitFor();
 await page.reload();await first.waitFor();assert.match(await first.getAttribute('aria-label'),/Clear/);
 await page.getByRole('button',{name:'Reset',exact:true}).click();assert.match(await first.getAttribute('aria-label'),/Undecided/);
 await page.locator('[data-mode="1"]').click();
 for(let i=0;i<solution.length;i++)if(solution[i]===1)await page.locator('[data-index="'+i+'"]').click();
 await page.getByRole('button',{name:'Check solution'}).click();
 await page.getByText('Blueprint complete! All bunkers are in the right places.').waitFor();
 await page.reload();await page.getByText('Blueprint complete!',{exact:true}).waitFor();
 await page.goto(url+'#practice');await page.getByRole('button',{name:/Easy.*1\/3/}).waitFor();
 await page.goto(url+'dev/');await page.getByRole('button',{name:'Inspect fixture'}).click();await page.getByRole('heading',{name:'Validated · Easy'}).waitFor();
 await page.getByRole('button',{name:'Generate and validate'}).click();await page.getByText('New candidate accepted.').waitFor();
 await page.goto(url+'dev/daily.html');await page.getByRole('heading',{name:'Daily calendar lab'}).waitFor();await page.locator('#daily-report article').first().waitFor();
 await page.locator('#date').fill('2026-12-25');await page.locator('#date').dispatchEvent('change');await page.getByRole('button',{name:'Next day',exact:true}).click();await page.getByRole('heading',{name:/Championship/}).waitFor();
 assert.equal(await page.locator('#daily-report article').count(),3);
 await context.close();
 // Actual browser time simulation; the device uses a different timezone.
 const c2=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Pacific/Auckland',isMobile:true,hasTouch:true});
 const d=await c2.newPage();d.on('pageerror',e=>errors.push(e.message));
 await d.clock.install({time:new Date('2026-12-25T04:58:00Z')});
 await d.goto(url);await d.locator('#daily-levels').waitFor();
 assert.match(await d.locator('#today-date').textContent(),/Thursday, December 24/);
 assert.deepEqual(await d.locator('#daily-levels .label').allTextContents(),['Easy','Medium','Hard']);
 const thursday=inventory.byDate.get('2026-12-24')[0];
 await d.getByRole('button',{name:/^Easy/}).click();await d.locator('.cell.available').first().click();
 const before=await d.locator('#counter').textContent();assert.match(before,/^1 \/ /);
 await d.locator('#play-back').click();await d.getByRole('button',{name:/^Easy.*Resume/}).waitFor();
 await d.getByRole('button',{name:/^Easy.*Resume/}).click();assert.equal(await d.locator('#counter').textContent(),before);
 await d.clock.fastForward(125000);
 await d.getByText(/Previous puzzle · Thursday, December 24/).waitFor();
 assert.equal(await d.locator('#counter').textContent(),before);
 assert.equal(await d.locator('#play-back').getAttribute('href'),'#archive=2026-12-24');
 await d.getByRole('button',{name:'Reset',exact:true}).click();
 for(let i=0;i<thursday.board.length;i++)if(validate(thursday).exact.first[i]===1)await d.locator('[data-index="'+i+'"]').click();
 await d.getByRole('button',{name:'Check solution'}).click();await d.getByText(/Finished recreationally; no daily streak credit/).waitFor();
 await d.locator('#play-back').click();await d.getByRole('heading',{name:'Previous puzzles'}).waitFor();await d.getByText(/Finished later/).waitFor();
 await d.getByRole('link',{name:'‹ Today'}).click();await d.locator('#daily-levels').waitFor();assert.match(await d.locator('#today-date').textContent(),/Friday, December 25/);
 assert.equal(await d.locator('#today-completed').textContent(),'0 / 3');assert.equal(await d.locator('#daily-streak').textContent(),'0 days');
 // Future direct link must never open its puzzle.
 const future=inventory.byDate.get('2026-12-26')[2];
 await d.goto(url+'#puzzle='+future.id);await d.locator('#daily-levels').waitFor();assert.equal(await d.locator('.board').count(),0);
 // Solve all three Friday puzzles; reload and confirm the streak and completion persist.
 for(const p of inventory.byDate.get('2026-12-25')){
  await d.goto(url+'#puzzle='+p.id);await d.locator('.board').waitFor();
  const solution=validate(p).exact.first;
  for(let i=0;i<solution.length;i++)if(solution[i]===1)await d.locator('[data-index="'+i+'"]').click();
  await d.getByRole('button',{name:'Check solution'}).click();await d.getByText('Blueprint complete! All bunkers are in the right places.').waitFor();
  await d.locator('#play-back').click();await d.locator('#daily-levels').waitFor();
 }
 assert.equal(await d.locator('#today-completed').textContent(),'3 / 3');assert.equal(await d.locator('#daily-streak').textContent(),'1 day');
 await d.reload();await d.locator('#daily-levels').waitFor();assert.equal(await d.locator('#today-completed').textContent(),'3 / 3');
 await d.clock.fastForward(24*60*60*1000);
 await d.getByText('Saturday, December 26, 2026',{exact:true}).waitFor();assert.deepEqual(await d.locator('#daily-levels .label').allTextContents(),['Medium','Hard','Championship']);
 assert.equal(await d.locator('#today-completed').textContent(),'0 / 3');assert.equal(await d.locator('#daily-streak').textContent(),'1 day');
 await c2.close();
 // A missing inventory fails closed; it never substitutes an unverified daily puzzle.
 const c3=await browser.newContext();const f=await c3.newPage();
 await f.route('**/data/daily-inventory.v1.json',r=>r.fulfill({status:404,body:'missing'}));await f.goto(url);
 await f.getByRole('heading',{name:'No daily puzzles available'}).waitFor();
 await f.getByRole('link',{name:'Practice puzzles'}).click();await f.getByRole('heading',{name:'Practice puzzles',exact:true}).waitFor();assert.equal(await f.locator('.level-card').count(),4);
 await c3.close();
 // Serve identical player files at the exact Pages hostname from a controlled local test fixture.
 const c4=await browser.newContext({viewport:{width:390,height:844},colorScheme:'light',timezoneId:'America/New_York'});
 const e=await c4.newPage();e.on('pageerror',err=>errors.push(err.message));
 const pages='https://gavinolearygh.github.io/TIPPuzzle/';
 await e.route(pages+'**',async route=>{
  const u=new URL(route.request().url()),name=u.pathname.slice('/TIPPuzzle/'.length)||'index.html';
  const mime=name.endsWith('.mjs')?'text/javascript':name.endsWith('.css')?'text/css':name.endsWith('.json')?'application/json':name.endsWith('.png')?'image/png':name.endsWith('.ico')?'image/x-icon':'text/html';
  try{await route.fulfill({status:200,contentType:mime,body:readFileSync(new URL('../'+name,import.meta.url))});}catch{await route.fulfill({status:404,body:'missing'});}
 });
 await e.clock.setFixedTime(new Date('2026-12-24T18:00:00Z'));await e.goto(pages);await e.locator('#daily-levels').waitFor();
 await e.getByRole('button',{name:'Explore TIP products'}).click();
 const pn=e.getByRole('navigation',{name:'TIP products'});
 assert.equal(await pn.locator('.tip-product-nav__link:not([data-tip-clubhouse])').count(),9);
 assert.equal(await pn.locator('.tip-product-nav__link').first().getAttribute('href'),'https://gavinolearygh.github.io/TIPClubhouse/');
 assert.equal(await pn.getByRole('link',{name:/TIPDaily/}).getAttribute('href'),'https://gavinolearygh.github.io/TIPOS_V3.0/daily-challenge/');
 await pn.getByRole('button',{name:'Close product navigation'}).click();
 const daily=inventory.byDate.get('2026-12-24')[0];await e.getByRole('button',{name:/^Easy/}).click();
 await e.locator('.cell.available').first().click();const snapshot=await e.evaluate(key=>localStorage.getItem(key),progressKey(daily));
 const status=JSON.parse(await e.evaluate(key=>localStorage.getItem(key),STATUS_KEY));assert.equal(status.resumeId,daily.id);
 const direct=pages+'?'+new URLSearchParams({resume:'1',activity:daily.id,source:progressKey(daily)});
 await e.goto(direct);await e.locator('.board').waitFor();assert.match(await e.locator('#counter').textContent(),/^1 \/ /);
 assert.equal(await e.evaluate(key=>localStorage.getItem(key),progressKey(daily)),snapshot);
 assert.equal(new URL(e.url()).searchParams.has('resume'),false);
 await e.goto(pages+'?'+new URLSearchParams({resume:'1',activity:daily.id,source:'unrelated.save'}));await e.locator('#daily-levels').waitFor();
 assert.equal(await e.locator('.board').count(),0);
 await e.goto(direct);await e.locator('.board').waitFor();await e.getByRole('button',{name:'Reset',exact:true}).click();
 assert.equal(await e.evaluate(key=>localStorage.getItem(key),STATUS_KEY),null);
 await e.goto(direct);await e.locator('#daily-levels').waitFor();assert.equal(await e.locator('.board').count(),0);
 assert.equal(await e.evaluate(key=>JSON.parse(localStorage.getItem(key)).state.every(x=>x===-1),progressKey(daily)),true);
 await c4.close();
 assert.deepEqual(errors,[]);
 console.log('Browser gameplay, practice saves, daily ET rollover, late completion, daily streak, weekend difficulty schedule, missing-inventory fallback isolated labs, universal navigation and safe direct resume passed.');
}finally{await browser.close();}
