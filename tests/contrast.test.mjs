import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const core=readFileSync(new URL('../vendor/tipcore-0.3.0/design/tokens.css',import.meta.url),'utf8');
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const parse=source=>Object.fromEntries([...source.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{6}|var\(--[\w-]+\))/g)].map(m=>[m[1],m[2]]));
const heritage=core.split('[data-tip-theme="heritage"]')[1].split('[data-tip-theme="competition"]')[0];
const colors={...parse(core.split('/* Theme aliases')[0]),...parse(heritage),...parse(css)};
const resolve=k=>colors[k].startsWith('var(')?resolve(colors[k].slice(4,-1)):colors[k];
const lum=h=>{const rgb=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
test('canonical Heritage palette stays fixed regardless of device appearance',()=>{
 assert.match(heritage,/color-scheme:\s*light/);
 assert.doesNotMatch(css,/prefers-color-scheme|--tip-(?:bg|surface|text|muted|heading|border-control|border-subtle|action-primary|action-text|focus):/);
 assert.match(index,/name="color-scheme" content="light"/);
 assert.match(index,/name="theme-color" content="#F5F2E9"/);
 assert.equal(resolve('--tip-bg'),'#F5F2E9');assert.equal(resolve('--tip-surface'),'#FFFFFF');
 assert.equal(resolve('--tip-heading'),'#073E28');
});
test('Heritage and original blueprint authored palette contrast',()=>{
 for(const [a,b,min] of [
 ['--tip-text','--tip-bg',4.5],['--tip-text','--tip-surface',4.5],['--tip-muted','--tip-bg',4.5],
 ['--tip-muted','--tip-surface',4.5],['--tip-heading','--tip-bg',4.5],['--tip-action-text','--tip-action-primary',4.5],
 ['--tip-border-control','--tip-surface',3],['--tip-heading','--tip-surface',4.5],
 ['--clue-ink','--clue',4.5],['--field-ink','--field',4.5],['--field-ink','--clear',4.5],
 ['--field-ink','--board',4.5],['--line','--field',3],['--sand-line','--sand',3],
 ['--tip-focus','--field',3],['--error','--tip-bg',4.5],['--success','--tip-bg',4.5]
 ]){
  const r=ratio(resolve(a),resolve(b));assert.ok(r>=min,`${a} on ${b}: ${r.toFixed(2)} < ${min}`);
 }
});
