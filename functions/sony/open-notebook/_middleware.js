import {publicNotebook} from '../../../server/notebook/public.js';
import {handleNotebook} from '../../../server/notebook/api.js';
// Exact private route only; existing archive/articles pass through untouched.
export async function onRequest(context){
 const path=new URL(context.request.url).pathname;
 if(path==='/sony/open-notebook/admin'||path==='/sony/open-notebook/admin/')return handleNotebook(context);
 return publicNotebook(context);
}
