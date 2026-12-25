import {mountClubhouseHeader} from '../vendor/tipcore-clubhouse-0.1.0/menu.mjs';
import {puzzleRegistry,PRODUCT_ID} from './product-registry.mjs';
export function mountPuzzleShell(root,beforeNavigate){
 const mounted=mountClubhouseHeader(root,{currentId:PRODUCT_ID,homeHref:'#home',
   registryData:puzzleRegistry(root.ownerDocument.location.hostname),beforeNavigate});
 return {
  show(visible){if(mounted.header.hidden===!visible)return;mounted.setDiscoveryEnabled(visible);mounted.header.hidden=!visible;},
  close:mounted.close
 };
}
