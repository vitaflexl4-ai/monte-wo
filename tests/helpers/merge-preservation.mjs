import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const pins=JSON.parse(readFileSync(new URL('../fixtures/corporate-product-merge.json',import.meta.url))).files;
export function assertMergePreserved(path,before,actual){const change=pins[path];if(change){assert.equal(change.before,before,path+' historical baseline');assert.equal(actual,change.after,path+' exact reconciled version');}else assert.equal(actual,before,path);}
