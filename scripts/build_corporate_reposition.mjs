// Approved corporate layer; product generation runs first. No infrastructure mutation.
import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const src='previews/corporate/',out='public/';
const routes=['/','/about-the-group/','/divisions/','/divisions/business-financial-consulting/','/divisions/digital-solutions-innovation/','/divisions/technology-cybersecurity/','/ventures/','/insights/','/business-contact/'];
const origin='https://vitaflexbusinessgroup.com';
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('\"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const descriptions=[
 'Business growth through strategic consulting, financial analysis, digital innovation and technology solutions.',
 'Meet VitaFlex Business Group and explore its connected business, digital and technology capabilities.',
 'Explore business consulting, digital solutions and technology advisory services from VitaFlex Business Group.',
 'Business strategy, feasibility analysis, financial projections and funding readiness support, with scope agreed before engagement.',
 'Website and application development, personal websites, AI solutions, automation and digital infrastructure.',
 'Cybersecurity consulting, digital risk assessment, security strategy and technology infrastructure support.',
 'Explore venture opportunities and collaborations with VitaFlex Business Group.',
 'Business and technology perspectives, with a link to Sony Alexis’s personal Open Notebook.',
 'Start an enquiry with VitaFlex Business Group and choose the department that matches your needs.'
];
const titles=['Business Growth, Development & Technology','About the Group','Services','Business & Financial Consulting','Digital Solutions & Innovation','Technology & Cybersecurity','Ventures','Insights','Contact'];
let shell=readFileSync(src+'index.html','utf8').replace('<meta name="robots" content="noindex,nofollow">','');
// Content-version assets so returning browsers cannot reuse an earlier masthead.
for(const asset of ['preview.css','preview.js','contact.js','navigation.js']){
 const version=createHash('sha256').update(readFileSync(src+asset)).digest('hex').slice(0,12);
 shell=shell.replaceAll('/'+asset+'"','/'+asset+'?v='+version+'"');
}
const source=readFileSync(src+'preview.js','utf8'),render=source.slice(0,source.indexOf('document.body.classList'));
for(let i=0;i<routes.length;i++){
 const route=routes[i],context={location:{pathname:route}};vm.createContext(context);vm.runInContext(render+';globalThis.result={content,active};',context);
 const {content,active}=context.result;
 let html=shell.replace('<main id="main" tabindex="-1"></main>','<main id="main" tabindex="-1">'+content+'</main>').replace('<body>','<body'+(active==='home'?' class="is-home"':'')+'>').replace(/<title>.*?<\/title>/,'<title>'+titles[i]+' | VitaFlex Business Group</title>');
 const title=titles[i]+' | VitaFlex Business Group',url=origin+route,image=origin+'/vitaflex-logo.png',description=descriptions[i];
 html=html.replace(/<title>.*?<\/title>/,'<title>'+escape(title)+'</title>');
 const org={'@type':'Organization','@id':origin+'/#organization',name:'VitaFlex Business Group',url:origin+'/',description:'A business growth, development and technology group.',logo:origin+'/vitaflex-logo.png'};
 const graph={'@context':'https://schema.org','@graph':[
  org,{'@type':'WebSite','@id':origin+'/#website',name:org.name,url:origin+'/',publisher:{'@id':org['@id']}},
  {'@type':'WebPage','@id':url+'#webpage',url,name:title,description,isPartOf:{'@id':origin+'/#website'},breadcrumb:{'@id':url+'#breadcrumb'}},
  {'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:(i===0?[[org.name,origin+'/']]:[[org.name,origin+'/'],[titles[i],url]]).map(([name,item],index)=>({'@type':'ListItem',position:index+1,name,item}))}
 ]};
 const metadata=[['name','description',description],['name','robots','index, follow'],['property','og:title',title],['property','og:description',description],['property','og:url',url],['property','og:image',image],['property','og:image:alt',org.name],['property','og:site_name',org.name],['property','og:type','website'],['name','twitter:card','summary'],['name','twitter:title',title],['name','twitter:description',description],['name','twitter:image',image]];
 html=html.replace('</head>',metadata.map(([attribute,key,value])=>'<meta '+attribute+'="'+key+'" content="'+escape(value)+'">').join('')+'<link rel="canonical" href="'+url+'"><script type="application/ld+json">'+JSON.stringify(graph).replaceAll('<','\\u003c')+'</script></head>');
 // Keep current-page navigation usable even if JavaScript is unavailable.
 html=html.replace('data-page="'+active+'"','data-page="'+active+'" class="active" aria-current="page"');
 const dir=out+route.slice(1);mkdirSync(dir,{recursive:true});writeFileSync(dir+'index.html',html);
}
for(const name of ['preview.css','preview.js','contact.js','navigation.js','holiday.js','vitaflex-logo.png','business-hero.jpg','business-loop.mp4','contact-atmosphere.jpg'])copyFileSync(src+name,out+name);
// Existing biography remains untouched except the approved explicit corporate return paths.
const p=out+'sony/index.html';writeFileSync(p,readFileSync(p,'utf8').replaceAll('href="/#ventures">Back to Ventures','href="/">Back to VitaFlex Business Group'));
let sitemap=readFileSync(out+'sitemap.xml','utf8');for(const route of routes){const loc='https://vitaflexbusinessgroup.com'+route;if(!sitemap.includes('<loc>'+loc+'</loc>'))sitemap=sitemap.replace('</urlset>','<url><loc>'+loc+'</loc></url></urlset>');}writeFileSync(out+'sitemap.xml',sitemap);
let sw=readFileSync(out+'sw.js','utf8').replace(/const CORE='[^']+';/,"const CORE='montewo-core-v33-persistent-header';");writeFileSync(out+'sw.js',sw);
console.log('Corporate reposition built: '+routes.length+' static routes; no enquiry delivery or infrastructure changes.');
