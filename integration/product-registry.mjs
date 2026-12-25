// Canonical TIPCore 0.3.0 registry; only the upstream exact Pages-host routing projection.
import {registry} from '../vendor/tipcore-0.3.0/registry/products.generated.mjs';
import {registryForHost} from '../vendor/tipcore-0.3.0/registry/preview-routing.mjs';
export const PRODUCT_ID='tippuzzle';
export const PRODUCT=registry.products.find(product=>product.id===PRODUCT_ID);
export const PREVIEW_URL=PRODUCT.previewUrl;
export function puzzleRegistry(hostname){return registryForHost(registry,hostname);}
