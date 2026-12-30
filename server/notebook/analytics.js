import {requireThat} from './model.js';
export const definitions={views:'Consented eligible page lifecycles; deliberate refresh creates a new view, retries do not.',uniqueVisitors:'Estimated distinct consented browser IDs within the selected retained period, not people or anonymous identity.',engaged:'At least 30 focused active seconds AND at least 50% article-body scroll.',completion:'Estimate: at least 30 active seconds AND at least 90% body scroll.',average:'Sum of active seconds / all eligible measured views including zero.',retention:'Pseudonymous detail expires after 90 days (hourly physical purge). Non-identifying daily totals support longer view/engagement trends from installation onward. Exact annual unique visitors unavailable; daily uniques must never be summed.',returning:'Repeat browser IDs with more than one measured view in the selected period; not proof of separate visits or people.',sources:'Bounded source class only; no full URLs, campaign values, names, emails or IP addresses stored.',limitations:'Opt-in sample only. Bot/internal filtering is best effort. No fingerprinting. Consent withdrawal stops collection; deletion removes the current browser ID records.'};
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
 requireThat(Number.isFinite(Date.parse(start))&&Number.isFinite(Date.parse(end))&&Date.parse(end)<=Date.now()&&Date.parse(end)-Date.parse(start)<=5*366*86400000,'Select a valid range of up to five years');
 if(Date.parse(start)<Date.now()-89*86400000)return aggregateReport(db,url,start,end);
 const where=['started_at>=?','started_at<datetime(?,\'+1 day\')',"started_at>=datetime('now','-90 days')"],params=[start,end];
 for(const [key,col] of [['article','slug'],['category','category'],['source','source']]){const value=url.searchParams.get(key);if(value){requireThat(value.length<=160,'Invalid filter');where.push(col+'=?');params.push(value);}}
 const w=where.join(' AND ');
 const metrics="COUNT(*) AS views,COUNT(DISTINCT visitor_id) AS estimated_visitors,COALESCE(SUM(active_seconds),0) AS active_seconds,COALESCE(SUM(active_seconds>=30 AND scroll>=50),0) AS engaged,COALESCE(SUM(active_seconds>=30 AND scroll>=90),0) AS completed,COALESCE(SUM(scroll>=25),0) AS scroll25,COALESCE(SUM(scroll>=50),0) AS scroll50,COALESCE(SUM(scroll>=75),0) AS scroll75,COALESCE(SUM(scroll>=90),0) AS scroll90";
 const total=await db.prepare('SELECT '+metrics+' FROM notebook_views WHERE '+w).bind(...params).first();
 const group=async(field,alias)=> (await db.prepare('SELECT '+field+' AS '+alias+','+metrics+' FROM notebook_views WHERE '+w+' GROUP BY '+field+' ORDER BY views DESC LIMIT 2000').bind(...params).all()).results;
 const publications=await db.prepare("SELECT COUNT(*) AS n FROM notebook_articles WHERE published_at>=? AND published_at<datetime(?,'+1 day')").bind(start,end).first();
 const returning=await db.prepare('SELECT COUNT(*) AS n FROM (SELECT visitor_id FROM notebook_views WHERE '+w+' GROUP BY visitor_id HAVING COUNT(*)>1)').bind(...params).first();
 return {available:true,scope:{start,end},definitions,totals:{articlesPublished:publications.n,...total,averageActiveSeconds:total.views?total.active_seconds/total.views:null,engagementRate:total.views?total.engaged/total.views:null,estimatedReturningBrowsers:returning.n},articles:await group('slug','article'),categories:await group('category','category'),sources:await group('source','source'),daily:(await group('date(started_at)','date')).sort((a,b)=>a.date.localeCompare(b.date)),weekly:await group("strftime('%Y-W%W',started_at)",'week'),monthly:await group("strftime('%Y-%m',started_at)",'month'),yearly:await group("strftime('%Y',started_at)",'year'),note:'Actual consented records only. Empty connected data is zero; no measurement is not evidence of no readers. Group distinct counts cannot be summed.'};
}

async function aggregateReport(db,url,start,end){
 const where=['day>=?','day<=?'],params=[start,end];
 for(const [key,col] of [['article','slug'],['category','category'],['source','source']]){const value=url.searchParams.get(key);if(value){requireThat(value.length<=160,'Invalid filter');where.push(col+'=?');params.push(value);}}
 // Completed-day snapshots are refreshed hourly. Current day stays live from raw data.
 const sql="SELECT * FROM notebook_daily WHERE day<date('now') UNION ALL SELECT date(started_at) AS day,slug,category,source,COUNT(*) AS views,SUM(active_seconds) AS active_seconds,SUM(active_seconds>=30 AND scroll>=50) AS engaged,SUM(active_seconds>=30 AND scroll>=90) AS completed,SUM(scroll>=25) AS scroll25,SUM(scroll>=50) AS scroll50,SUM(scroll>=75) AS scroll75,SUM(scroll>=90) AS scroll90 FROM notebook_views WHERE date(started_at)=date('now') GROUP BY day,slug,category,source";
 const fields=['views','active_seconds','engaged','completed','scroll25','scroll50','scroll75','scroll90'];
 const metrics=fields.map(f=>'COALESCE(SUM('+f+'),0) AS '+f).join(','),w=where.join(' AND '),query=(select,tail='')=>db.prepare('WITH history AS ('+sql+') SELECT '+select+' FROM history WHERE '+w+tail).bind(...params);
 const totals=await query(metrics).first();
 const grouped=async(field,name)=>(await query(field+' AS '+name+','+metrics,' GROUP BY '+field+' ORDER BY '+field+' LIMIT 2000').all()).results;
 const published=await db.prepare("SELECT COUNT(*) AS n FROM notebook_articles WHERE published_at>=? AND published_at<datetime(?,'+1 day')").bind(start,end).first();
 const coverage=await db.prepare("SELECT value FROM notebook_measurement_settings WHERE key='history_available_from'").first();
 return {available:true,mode:'non-identifying-aggregates',scope:{start,end,historyAvailableFrom:coverage?.value||null},definitions,totals:{articlesPublished:published.n,...totals,estimated_visitors:null,estimatedReturningBrowsers:null,averageActiveSeconds:totals.views?totals.active_seconds/totals.views:null,engagementRate:totals.views?totals.engaged/totals.views:null},articles:(await grouped('slug','article')).sort((a,b)=>b.views-a.views),categories:await grouped('category','category'),sources:await grouped('source','source'),daily:await grouped('day','date'),weekly:await grouped("strftime('%Y-W%W',day)",'week'),monthly:await grouped("substr(day,1,7)",'month'),yearly:await grouped("substr(day,1,4)",'year'),note:'Non-identifying daily totals, refreshed hourly; history begins at installation with no backfill. Browser distinct/returning estimates unavailable across expired raw history; not reconstructed by summing daily estimates.'};
}
