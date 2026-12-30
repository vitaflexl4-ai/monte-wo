export async function onRequest(context){
 const response=await context.env.ASSETS.fetch(context.request);
 if(context.env.NOTEBOOK_ENABLED!=='true'||!context.env.NOTEBOOK_DB)return response;
 const rows=(await context.env.NOTEBOOK_DB.prepare("SELECT slug,updated_at FROM notebook_articles WHERE status='published'").all()).results||[];
 const xml=await response.text();
 return new Response(xml.replace('</urlset>',rows.map(r=>'<url><loc>https://vitaflexbusinessgroup.com/sony/open-notebook/'+r.slug+'/</loc><lastmod>'+r.updated_at.slice(0,10)+'</lastmod></url>').join('')+'</urlset>'),{headers:{'Content-Type':'application/xml','Cache-Control':'no-store'}});
}
