import {createRequire} from 'node:module'; const {chromium}=createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import {PUZZLES} from '../engine/fixtures.mjs';
import {validate} from '../engine/blueprint.mjs';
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
   await page.goto(url);await page.getByRole('heading',{name:'Bunker Blueprint',exact:true}).waitFor();
   assert.equal(await page.locator('.level-card').count(),4);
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
 await page.goto(url);await page.getByRole('button',{name:'How to play'}).click();await page.getByRole('dialog').waitFor();await page.getByRole('button',{name:'Try a guided example'}).click();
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
 await page.reload();assert.match(await first.getAttribute('aria-label'),/Clear/);
 await page.getByRole('button',{name:'Reset',exact:true}).click();assert.match(await first.getAttribute('aria-label'),/Undecided/);
 await page.locator('[data-mode="1"]').click();
 for(let i=0;i<solution.length;i++)if(solution[i]===1)await page.locator('[data-index="'+i+'"]').click();
 await page.getByRole('button',{name:'Check solution'}).click();
 await page.getByText('Blueprint complete! All bunkers are in the right places.').waitFor();
 await page.reload();await page.getByText('Blueprint complete!',{exact:true}).waitFor();
 await page.goto(url+'#home');await page.getByRole('button',{name:/Easy.*1\/3/}).waitFor();
 await page.goto(url+'dev/');await page.getByRole('button',{name:'Inspect fixture'}).click();await page.getByRole('heading',{name:'Validated · Easy'}).waitFor();
 await page.getByRole('button',{name:'Generate and validate'}).click();await page.getByText('New candidate accepted.').waitFor();
 assert.deepEqual(errors,[]);
 console.log('Browser gameplay, persisted progress, tutorial, and isolated lab passed.');
 await context.close();
}finally{await browser.close();}
