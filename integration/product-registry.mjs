// Product-owned preview overlay only. TIPCore's authoritative Registry 1.2.0 stays untouched.
import {registry} from '../vendor/tipcore-0.1.3/registry/products.generated.mjs';
import {registryForHost} from '../vendor/tipcore-0.1.3/registry/preview-routing.mjs';
import {validateRegistry} from '../vendor/tipcore-0.1.3/registry/registry.mjs';
export const PRODUCT_ID='tippuzzle';
export const PREVIEW_URL='https://gavinolearygh.github.io/TIPPuzzle/';
export const PRODUCT=Object.freeze({
 id:PRODUCT_ID,name:'TIPPuzzle',descriptor:'Golf Logic Puzzles',pillar:'games',type:'game',theme:'heritage',
 order:6,visible:true,status:'playable-preview',productionUrl:null,previewUrl:PREVIEW_URL,
 repository:'GavinOLearyGH/TIPPuzzle',sourcePath:'.',productVersion:'V0.1B.1',
 sourceCommit:'a4174c7223c82104fe3d887c20ffadc63c85792c',
 evidence:'https://github.com/GavinOLearyGH/TIPPuzzle/actions/runs/51697450475',
 note:'Local preview identity; pending official TIPCore registration. No production destination.'
});
export function puzzleRegistry(hostname){
 const base=registryForHost(registry,hostname);
 const menuProductIds=[...base.menuProductIds];
 menuProductIds.splice(menuProductIds.indexOf('tipdots')+1,0,PRODUCT_ID);
 const local={...base,products:[...base.products,PRODUCT],menuProductIds};
 const problems=validateRegistry(local);if(problems.length)throw Error(problems.join('; '));
 return local;
}
