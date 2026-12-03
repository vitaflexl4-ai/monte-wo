import {requireThat} from './model.js';
export const definitions={views:'Consented eligible page lifecycles; deliberate refresh creates a new view, retries do not.',uniqueVisitors:'Estimated distinct consented browser IDs within the selected retained period, not people or anonymous identity.',engaged:'At least 30 focused active seconds AND at least 50% article-body scroll.',completion:'Estimate: at least 30 active seconds AND at least 90% body scroll.',average:'Sum of active seconds / all eligible measured views including zero.',retention:'Detailed pseudonymous data retained for at most 90 days. Exact annual unique visitors unavailable; daily uniques must not be summed.',returning:'Repeat browser IDs with more than one measured view in the selected period; not proof of separate visits or people.',sources:'Bounded source class only; no full URLs, campaign values, names, emails or IP addresses stored.',limitations:'Opt-in sample only. Bot/internal filtering is best effort. No fingerprinting. Consent withdrawal stops collection; deletion removes the current browser ID records.'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function validateEvent(v){
 requireThat(v&&v.consent===true&&uuid.test(v.viewId)&&uuid.test(v.visitorId),'Invalid measurement');
 requireThat(typeof v.slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.slug)&&v.slug.length<=160,'Invalid article');
 requireThat(Number.isInteger(v.activeSeconds)&&v.activeSeconds>=0&&v.activeSeconds<=7200&&Number.isInteger(v.scroll)&&v.scroll>=0&&v.scroll<=100,'Invalid measurement');
 requireThat(['direct','search','social','external','campaign'].includes(v.source),'Invalid source');
 return {viewId:v.viewId,visitorId:v.visitorId,slug:v.slug,activeSeconds:v.activeSeconds,scroll:v.scroll,source:v.source};
}
export async function collect(request,env){
 const response=(status)=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
 if(env.NOTEBOOK_ANALYTICS_ENABLED!=='true'||!env.NOTEBOOK_DB)return response(503);
 if(request.method!=='POST')return response(405);
 if(request.headers.get('Origin')!==new URL(request.url).origin||!request.headers.get('Content-Type')?.startsWith('application/json'))return response(403);
 if(/bot|crawler|spider|headless|preview/i.test(request.headers.get('User-Agent')||'')||request.headers.has('Cf-Access-Jwt-Assertion')||/CF_Authorization=/.test(request.headers.get('Cookie')||'')||request.headers.get('DNT')==='1'||request.headers.get('Sec-GPC')==='1')return response(204);
 try{
 const reader=request.body.getReader();let text='',length=0;const decoder=new TextDecoder();while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>2048){await reader.cancel();return response(413);}text+=decoder.decode(value,{stream:true});}
 const raw=JSON.parse(text),db=env.NOTEBOOK_DB;
 if(raw.action==='delete'&&uuid.test(raw.visitorId)){await db.prepare('DELETE FROM notebook_views WHERE visitor_id=?').bind(raw.visitorId).run();return response(204);}
 const v=validateEvent(raw);
 const article=await db.prepare("SELECT json_extract(document,'$.category') AS category FROM notebook_articles WHERE slug=? AND status='published'").bind(v.slug).first();
 if(!article)return response(404);
 await db.batch([
 db.prepare("DELETE FROM notebook_views WHERE started_at < datetime('now','-90 days')").bind(),
 db.prepare("INSERT INTO notebook_views(view_id,visitor_id,slug,category,source,started_at,active_seconds,scroll) VALUES(?,?,?,?,?,datetime('now'),?,?) ON CONFLICT(view_id) DO UPDATE SET active_seconds=MAX(active_seconds,excluded.active_seconds),scroll=MAX(scroll,excluded.scroll) WHERE visitor_id=excluded.visitor_id AND slug=excluded.slug AND started_at>=datetime('now','-24 hours')").bind(v.viewId,v.visitorId,v.slug,article.category,v.source,v.activeSeconds,v.scroll)
 ]);return response(204);
 }catch{return response(400);}
}
export async function report(db,url){
 const end=url.searchParams.get('end')||new Date().toISOString().slice(0,10),start=url.searchParams.get('start')||new Date(Date.now()-29*86400000).toISOString().slice(0,10);
 requireThat(/^\d{4}-\d{2}-\d{2}$/.test(start)&&/^\d{4}-\d{2}-\d{2}$/.test(end)&&start<=end,'Invalid date range');
 requireThat(Date.parse(start)>=Date.now()-90*86400000&&Date.parse(end)<=Date.now(),'Select a retained date range (last 90 days)');
 const where=['started_at>=?','started_at<datetime(?,\'+1 day\')',"started_at>=datetime('now','-90 days')"],params=[start,end];
 for(const [key,col] of [['article','slug'],['category','category'],['source','source']]){const value=url.searchParams.get(key);if(value){requireThat(value.length<=160,'Invalid filter');where.push(col+'=?');params.push(value);}}
 const w=where.join(' AND ');
 const metrics="COUNT(*) AS views,COUNT(DISTINCT visitor_id) AS estimated_visitors,COALESCE(SUM(active_seconds),0) AS active_seconds,COALESCE(SUM(active_seconds>=30 AND scroll>=50),0) AS engaged,COALESCE(SUM(active_seconds>=30 AND scroll>=90),0) AS completed,COALESCE(SUM(scroll>=25),0) AS scroll25,COALESCE(SUM(scroll>=50),0) AS scroll50,COALESCE(SUM(scroll>=75),0) AS scroll75,COALESCE(SUM(scroll>=90),0) AS scroll90";
 const total=await db.prepare('SELECT '+metrics+' FROM notebook_views WHERE '+w).bind(...params).first();
 const group=async(field,alias)=> (await db.prepare('SELECT '+field+' AS '+alias+','+metrics+' FROM notebook_views WHERE '+w+' GROUP BY '+field+' ORDER BY views DESC LIMIT 200').bind(...params).all()).results;
 const publications=await db.prepare("SELECT COUNT(*) AS n FROM notebook_articles WHERE published_at>=? AND published_at<datetime(?,'+1 day')").bind(start,end).first();
 const returning=await db.prepare('SELECT COUNT(*) AS n FROM (SELECT visitor_id FROM notebook_views WHERE '+w+' GROUP BY visitor_id HAVING COUNT(*)>1)').bind(...params).first();
 return {available:true,scope:{start,end},definitions,totals:{articlesPublished:publications.n,...total,averageActiveSeconds:total.views?total.active_seconds/total.views:null,engagementRate:total.views?total.engaged/total.views:null,estimatedReturningBrowsers:returning.n},articles:await group('slug','article'),categories:await group('category','category'),sources:await group('source','source'),daily:(await group('date(started_at)','date')).sort((a,b)=>a.date.localeCompare(b.date)),weekly:await group("strftime('%Y-W%W',started_at)",'week'),monthly:await group("strftime('%Y-%m',started_at)",'month'),note:'Actual consented records only. Empty connected data is zero; no measurement is not evidence of no readers. Group distinct counts cannot be summed.'};
}
