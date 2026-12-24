import {generate} from '../engine/generator.mjs';
import {PUZZLES} from '../engine/fixtures.mjs';
self.onmessage=e=>{
 try{
  const {seed,difficulty,fingerprints}=e.data;
  const result=generate({seed,difficulty,attempts:5000,exclude:new Set(fingerprints)});
  // Fallback is only for this isolated lab, never reused as a published daily definition.
  self.postMessage(result.puzzle?result:generate({seed,difficulty,attempts:0,fallback:PUZZLES}));
 }catch(err){self.postMessage({error:String(err.message)});}
};
