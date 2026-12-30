import {rollupSQL,purgeSQL,refreshSQL} from '../server/notebook/rollup.js';
// Aggregate completed days without IDs, then expire pseudonymous detail. No publication rights.
export default {async scheduled(_event,env,ctx){ctx.waitUntil(env.NOTEBOOK_DB.batch([env.NOTEBOOK_DB.prepare(refreshSQL),env.NOTEBOOK_DB.prepare(rollupSQL),env.NOTEBOOK_DB.prepare(purgeSQL)]));},async fetch(){return new Response('Not found',{status:404});}};
