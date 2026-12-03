import {authorize} from './auth.js';
import {categories,validateRecord,transition,requireThat,NotebookError} from './model.js';
import {editorHTML,editorJS} from './editor.js';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{...headers,'Content-Type':'application/json'}});
const text=(v,type='text/html')=>new Response(v,{headers:{...headers,'Content-Type':type+'; charset=utf-8'}});
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
async function body(request){requireThat(request.headers.get('Content-Type')?.startsWith('application/json'),'JSON required',415);requireThat(request.headers.get('X-Notebook-Request')==='editor','Request verification required',403);requireThat(request.headers.get('Origin')===new URL(request.url).origin,'Same-origin request required',403);requireThat(!request.headers.get('Sec-Fetch-Site')||request.headers.get('Sec-Fetch-Site')==='same-origin','Same-origin request required',403);const reader=request.body?.getReader();requireThat(reader,'Body required');let size=0,chunks=[];while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>180000){await reader.cancel();throw new NotebookError('Request too large',413);}chunks.push(value);}const merged=new Uint8Array(size);let offset=0;for(const c of chunks){merged.set(c,offset);offset+=c.length;}try{return JSON.parse(new TextDecoder().decode(merged));}catch{throw new NotebookError('Invalid JSON');}}
export async function handleNotebook({request,env},deps={}){
 try{
  const url=new URL(request.url);
  const adminPage=url.pathname==='/sony/open-notebook/admin/'||url.pathname==='/sony/open-notebook/admin';
  const base='/api/notebook/admin';
  requireThat(adminPage||url.pathname===base||url.pathname.startsWith(base+'/'),'Not found',404);
  const actor=await (deps.authorize||authorize)(request,env);
  requireThat(['GET','POST','PUT'].includes(request.method),'Method not allowed',405);
  if(adminPage){requireThat(request.method==='GET','Method not allowed',405);return text(editorHTML);}
  const path=url.pathname.slice(base.length);
  if(path==='/editor.js'){requireThat(request.method==='GET','Method not allowed',405);return text(editorJS,'text/javascript');}
  if(path==='/status'){requireThat(request.method==='GET','Method not allowed',405);return json({editor:'ready',owner:actor.email,categories,analytics:{available:false,message:'Tracking is not yet available',provider:null,collectionActive:false}});}
  const db=env.NOTEBOOK_DB;
  if(path==='/articles'&&request.method==='GET'){
   const rows=await db.prepare('SELECT id,slug,status,revision,created_at,updated_at,json_extract(document,\'$.title\') AS title FROM notebook_articles ORDER BY updated_at DESC LIMIT 200').all();
   return json({articles:rows.results||[],limit:200});
  }
  if(path==='/articles'&&request.method==='POST'){
   const data=await body(request),document=validateRecord(data.article),id=crypto.randomUUID(),now=new Date().toISOString();
   await db.batch([db.prepare('INSERT INTO notebook_articles(id,slug,document,created_at,updated_at) VALUES(?,?,?,?,?)').bind(id,document.slug,JSON.stringify(document),now,now),db.prepare('INSERT INTO notebook_audit(article_id,actor_subject,action,revision,created_at) VALUES(?,?,?,1,?)').bind(id,actor.subject,'create-draft',now)]);
   return json({id},201);
  }
  const m=/^\/articles\/([a-f0-9-]{36})(?:\/(state|preview|export))?$/.exec(path);requireThat(m,'Not found',404);
  const row=await db.prepare('SELECT * FROM notebook_articles WHERE id=?').bind(m[1]).first();requireThat(row,'Article not found',404);
  const document=JSON.parse(row.document);
  if(!m[2]&&request.method==='GET')return json({article:{...row,document}});
  if(m[2]==='preview'&&request.method==='GET')return text('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Private preview</title><link rel="stylesheet" href="/sony/profile.css"><link rel="stylesheet" href="/sony/notebook.css"></head><body class="notebook-page"><main class="profile-frame notebook-article"><p>PRIVATE SAVED PREVIEW — NOT PUBLISHED</p><h1>'+escape(document.title)+'</h1><p>'+escape(document.excerpt)+'</p>'+document.sections.map(s=>'<section><p>'+escape(s.kind)+'</p><h2>'+escape(s.heading)+'</h2>'+s.paragraphs.map(p=>'<p>'+escape(p)+'</p>').join('')+'</section>').join('')+'</main></body></html>');
  if(m[2]==='export'&&request.method==='GET'){
   requireThat(row.status==='approved'&&row.approved_at&&row.approved_by,'Only an approved saved revision may be exported',409);
   return json({releaseRequired:true,id:row.id,revision:row.revision,approvedAt:row.approved_at,article:{...document,status:'approved',approved:true},note:'Private handoff only. Owner must choose actual publication date and explicitly authorize release. Export is not publication.'});
  }
  requireThat((!m[2]&&request.method==='PUT')||(m[2]==='state'&&request.method==='POST'),'Method not allowed',405);
  const data=await body(request);requireThat(Number.isInteger(data.revision)&&data.revision===row.revision,'Article changed; reload before editing',409);
  requireThat(row.status!=='published','Live content requires an approved release/unpublish coordinator; public output cannot be changed by saving privately',409);
  const now=new Date().toISOString();let nextDoc=document,nextStatus,action;
  if(!m[2]){nextDoc=validateRecord(data.article);requireThat(!row.published_at||nextDoc.slug===row.slug,'Published slugs are permanent',409);nextStatus='draft';action='save-draft';}
  else {nextStatus=transition(row.status,data.status,document);action='state-'+nextStatus;}
  const approved=nextStatus==='approved';
  // One optimistic update: no lost edits and approvals always bind to this exact saved revision.
  const result=await db.batch([
   db.prepare('UPDATE notebook_articles SET slug=?,document=?,status=?,revision=revision+1,updated_at=?,approved_at=?,approved_by=? WHERE id=? AND revision=?').bind(nextDoc.slug,JSON.stringify(nextDoc),nextStatus,now,approved?now:null,approved?actor.subject:null,row.id,row.revision),
   db.prepare('INSERT INTO notebook_audit(article_id,actor_subject,action,revision,created_at) SELECT ?,?,?,?,? WHERE changes()=1').bind(row.id,actor.subject,action,row.revision+1,now)
  ]);
  requireThat(result[0].meta?.changes===1,'Article changed; reload before editing',409);
  return json({id:row.id,revision:row.revision+1,status:nextStatus});
 }catch(e){if(e instanceof NotebookError)return json({error:e.message},e.status);if(e.status&&[401,403,503].includes(e.status))return json({error:'Notebook authentication unavailable or access denied'},e.status);return json({error:'Notebook request could not be completed'},503);}
}
