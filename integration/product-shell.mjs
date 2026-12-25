import {mountClubhouseHeader} from './clubhouse-menu.mjs?v=0.1b.2-nav040';
import {puzzleRegistry,PRODUCT_ID} from './product-registry.mjs?v=0.1b.2-nav040';
export function mountPuzzleShell(root,beforeNavigate){
 const mounted=mountClubhouseHeader(root,{currentId:PRODUCT_ID,homeHref:'#home',
   registryData:puzzleRegistry(root.ownerDocument.location.hostname),beforeNavigate});
 return {
  show(visible){if(mounted.header.hidden===!visible)return;mounted.setDiscoveryEnabled(visible);mounted.header.hidden=!visible;},
  close:mounted.close
 };
}
