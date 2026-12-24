import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const parse=source=>Object.fromEntries([...source.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map(m=>[m[1],m[2]]));
const light=parse(css.split('@media(prefers-color-scheme:dark)')[0]);
const dark=parse(css.split('@media(prefers-color-scheme:dark)')[1].split('/* Explicit')[0]);
const lum=h=>{const rgb=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
for(const [theme,colors] of [['light',light],['dark',dark]])test(theme+' authored palette contrast',()=>{
 for(const [a,b,min] of [
 ['--tip-text','--tip-bg',4.5],['--tip-text','--tip-surface',4.5],['--tip-muted','--tip-bg',4.5],
 ['--tip-muted','--tip-surface',4.5],['--tip-heading','--tip-bg',4.5],['--tip-action-text','--tip-action-primary',4.5],
 ['--clue-ink','--clue',4.5],['--field-ink','--field',4.5],['--field-ink','--clear',4.5],
 ['--field-ink','--board',4.5],['--line','--field',3],['--sand-line','--sand',3],
 ['--tip-focus','--field',3],['--error','--tip-bg',4.5],['--success','--tip-bg',4.5]
 ]){
  const r=ratio(colors[a],colors[b]);assert.ok(r>=min,`${theme} ${a} on ${b}: ${r.toFixed(2)} < ${min}`);
 }
});
