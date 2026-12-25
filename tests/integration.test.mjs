import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PUZZLES} from '../engine/fixtures.mjs';
import {createSession,edit,submit} from '../engine/session.mjs';
import {validate} from '../engine/blueprint.mjs';
import {validateInventory} from '../daily/inventory.mjs';
import {progressKey,writeDaily,submitDaily} from '../daily/progress.mjs';
import {puzzleRegistry,PRODUCT_ID} from '../integration/product-registry.mjs';
import {nextMidnight,syncPuzzleActivity,resolvePuzzleResume,STATUS_KEY,ORDER_KEY} from '../integration/activity.mjs';
import {registry} from '../vendor/tipcore-0.4.0/registry/products.generated.mjs';
import {menuModel,validateRegistry} from '../vendor/tipcore-0.4.0/registry/registry.mjs';
import {readActivity,readProductActivity,ACTIVITY_VERSION,fingerprint} from '../vendor/tipcore-0.3.0/activity/status-v1.mjs';
const raw=JSON.parse(readFileSync(new URL('../data/daily-inventory.v1.json',import.meta.url),'utf8'));
const inv=validateInventory(raw,{exclude:PUZZLES}),now=Date.parse('2026-12-24T18:00:00Z');
const [easy,medium,hard]=inv.byDate.get('2026-12-24');
const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
const start=(storage,p)=>{const s=edit(p,createSession(p),p.board.indexOf('.'),1);assert.ok(writeDaily(storage,p,s));return s;};
const params=p=>new URLSearchParams({resume:'1',activity:p.id,source:progressKey(p)});
test('canonical Registry 2.0.0, exactly one TIPPuzzle, original menu order and exact host projection',()=>{
 const pinned=JSON.parse(readFileSync(new URL('../vendor/tipcore-0.4.0/registry/products.json',import.meta.url),'utf8'));
 assert.deepEqual(registry,pinned);
 const local=puzzleRegistry('gavinolearygh.github.io'),publicR=puzzleRegistry('www.theirishpar.com');
 assert.deepEqual(validateRegistry(local),[]);assert.deepEqual(validateRegistry(publicR),[]);
 assert.deepEqual(local.menuProductIds,['tiplinks','tipdaily','tipwars','tipdots','tippuzzle','tipstudio','tipcoach','tip7','tip9']);
 assert.equal(registry.registryVersion,'2.0.0');assert.equal(registry.menuProductIds.length,9);assert.equal(registry.products.filter(p=>p.id===PRODUCT_ID).length,1);
 const product=registry.products.find(p=>p.id===PRODUCT_ID);assert.equal(product.theme,'heritage');assert.equal(product.descriptor,'Golf Logic Puzzles');assert.equal(product.productionUrl,null);
 assert.equal(publicR,registry);assert.equal(ACTIVITY_VERSION,'1.2.0');
 const model=menuModel(local,PRODUCT_ID);
 const games=model.groups[1].products;
 assert.equal(model.groups[0].products[1].href,'https://gavinolearygh.github.io/TIPOS_V3.0/daily-challenge/');
 assert.equal(games.at(-1).current,true);assert.equal(games.at(-1).href,null);
 assert.equal(menuModel(publicR,PRODUCT_ID).groups[0].products[1].href,'https://www.theirishpar.com/DailyChallenge/');
 assert.equal(menuModel(puzzleRegistry('gavinolearygh.github.io.example.com'),PRODUCT_ID).groups[0].products[1].href,'https://www.theirishpar.com/DailyChallenge/');
});
test('ET activity expiry handles winter and both DST transitions',()=>{
 for(const [instant,midnight] of [['2026-12-24T18:00:00Z','2026-12-25T05:00:00Z'],['2027-03-14T05:00:00Z','2027-03-15T04:00:00Z'],['2027-11-07T04:00:00Z','2027-11-08T05:00:00Z']])assert.equal(nextMidnight(Date.parse(instant)),Date.parse(midnight));
});
test('resume publishes only saved nonempty current-day records; exact existing save bytes retained',()=>{
 const storage=mem();assert.equal(syncPuzzleActivity(storage,inv,null,now),null);
 const s=start(storage,easy),before=storage.getItem(progressKey(easy));
 const next=syncPuzzleActivity(storage,inv,easy.id,now);
 assert.equal(next.p.id,easy.id);assert.equal(storage.getItem(progressKey(easy)),before);
 const status=readActivity(storage,PRODUCT_ID,progressKey(easy),now);
 assert.equal(status.resumeId,easy.id);assert.equal(status.expiresAt,nextMidnight(now));
 assert.deepEqual(readProductActivity(storage,PRODUCT_ID,now),status,'canonical consumer matches producer');
 const restore=resolvePuzzleResume(storage,inv,params(easy),now);
 assert.deepEqual(restore.session.state,s.state);
 assert.equal(resolvePuzzleResume(storage,inv,new URLSearchParams({resume:'1',activity:easy.id,source:progressKey(medium)}),now),null);
 assert.equal(resolvePuzzleResume(storage,inv,params(easy),nextMidnight(now)),null);
 const tomorrow=inv.byDate.get('2026-12-25')[0];start(storage,tomorrow);
 assert.equal(resolvePuzzleResume(storage,inv,params(tomorrow),now),null);
});
test('recency sidecar, fallback on completion/reset, invalid/expired/changed source fail closed',()=>{
 const storage=mem();start(storage,easy);start(storage,medium);start(storage,hard);
 syncPuzzleActivity(storage,inv,easy.id,now);syncPuzzleActivity(storage,inv,hard.id,now);syncPuzzleActivity(storage,inv,medium.id,now);
 assert.equal(JSON.parse(storage.getItem(ORDER_KEY)).ids[0],medium.id);
 const solved={...createSession(medium),state:validate(medium).exact.first};
 assert.ok(writeDaily(storage,medium,submitDaily(medium,solved,new Date(now)).session));
 assert.equal(resolvePuzzleResume(storage,inv,params(medium),now),null);
 assert.equal(syncPuzzleActivity(storage,inv,medium.id,now).p.id,hard.id);
 storage.setItem(progressKey(hard),'{}');assert.equal(resolvePuzzleResume(storage,inv,params(hard),now),null);
 assert.equal(syncPuzzleActivity(storage,inv,null,now).p.id,easy.id);
 const changed=edit(easy,createSession(easy),easy.board.indexOf('.'),0);writeDaily(storage,easy,changed);
 assert.equal(resolvePuzzleResume(storage,inv,params(easy),now),null);
 writeDaily(storage,easy,createSession(easy));assert.equal(syncPuzzleActivity(storage,inv,easy.id,now),null);
 assert.equal(storage.getItem(STATUS_KEY),null);
 start(storage,easy);syncPuzzleActivity(storage,inv,easy.id,now);
 assert.equal(syncPuzzleActivity(storage,inv,null,nextMidnight(now)),null);assert.equal(storage.getItem(STATUS_KEY),null);
});
test('storage denial or inventory unavailable does not advertise resumable activity',()=>{
 const s=mem();start(s,easy);syncPuzzleActivity(s,inv,easy.id,now);syncPuzzleActivity(s,null,null,now);assert.equal(s.getItem(STATUS_KEY),null);
 const denied={getItem(){throw Error('denied')},setItem(){throw Error('denied')},removeItem(){throw Error('denied')}};
 assert.equal(syncPuzzleActivity(denied,inv,easy.id,now),null);assert.equal(resolvePuzzleResume(denied,inv,params(easy),now),null);
});
test('pinned original crest assets and initial inventory hash unchanged',()=>{
 const expected={'favicon.ico':'18aef2656c7efc22875b2d805b4e230921a3bba50f573c60ae354bdf6c9d5df7','favicon-32.png':'555a65fb961f5649ba11d61413bdfb350cba9089ac69ed501063a2380ae3b30b','favicon-48.png':'ca1e12a9a51992a9dcca671af5f7c498d6e2eeb2fb06cc10d1726f3fbecc2c0b','apple-touch-icon.png':'40bfb30f3794e0fe8fca7046b4994733fb22447b8396be6ed1ca4916dd0bf1bc','master-crest.png':'6762ea33f9edc230c98ba3f7c2d002d1f4b2020bbe19546a6e77003feb7d57d9'};
 for(const [name,hash] of Object.entries(expected))assert.equal(createHash('sha256').update(readFileSync(new URL('../assets/'+name,import.meta.url))).digest('hex'),hash);
 assert.equal(createHash('sha256').update(JSON.stringify(raw.days.slice(0,90))).digest('hex'),'1336b7f35be3710e2a297c13811cfddea072cefea7cba994ae4636d342d1d2c0');
});

test('existing Activity 1.1.0 wire record and saved progress are accepted without migration',()=>{
 const storage=mem(),s=start(storage,easy),sourceKey=progressKey(easy),raw=storage.getItem(sourceKey);
 // Exact insertion order and schema of the preceding 1.1.0 producer.
 const legacy=JSON.stringify({schemaVersion:1,productId:PRODUCT_ID,state:'resumable',label:'Easy daily puzzle',sourceFingerprint:fingerprint(raw),sourceKey,resumeId:easy.id,expiresAt:nextMidnight(now)});
 storage.setItem(STATUS_KEY,legacy);
 assert.deepEqual(resolvePuzzleResume(storage,inv,params(easy),now).session.state,s.state);
 assert.ok(syncPuzzleActivity(storage,inv,easy.id,now));
 assert.equal(storage.getItem(STATUS_KEY),legacy);
 assert.equal(storage.getItem(sourceKey),raw);
 assert.equal(readProductActivity(storage,PRODUCT_ID,nextMidnight(now)),null);
});
test('all active vendored TIPCore files match pinned Git blob hashes',()=>{
 const pin=JSON.parse(readFileSync(new URL('../vendor/tipcore-0.3.0/PIN.json',import.meta.url)));
 assert.equal(pin.sourceCommit,'ae7dce5bba0b1aac12b9ab16eb4e5755b048e647');
 for(const [name,sha] of Object.entries(pin.gitBlobSha)){
  const b=readFileSync(new URL('../vendor/tipcore-0.3.0/'+name,import.meta.url));
  assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,name);
 }
});
