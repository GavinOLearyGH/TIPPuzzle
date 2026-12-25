import {createRequire} from 'node:module'; const {chromium}=createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import {PUZZLES} from '../engine/fixtures.mjs';
import {validate} from '../engine/blueprint.mjs';
import {readFileSync} from 'node:fs';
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
   if(width===390&&process.env.SHOT_DIR)await page.screenshot({path:process.env.SHOT_DIR+'/home-'+colorScheme+'.png',fullPage:true});
   await page.getByRole('button',{name:/^Championship/}).click();
   await page.locator('.board').waitFor();
   assert.equal(await page.locator('.cell').count(),49);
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
   console.log(colorScheme,width,'no overflow','tile',dimensions.width.toFixed(1),'contrast',pairs.map(([name,fg,bg])=>name+':'+ratio(fg,bg).toFixed(2)).join(' | '));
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
 assert.deepEqual(errors,[]);
 console.log('Browser gameplay, practice saves, daily ET rollover, late completion, daily streak, weekend difficulty schedule, missing-inventory fallback and isolated labs passed.');
}finally{await browser.close();}
