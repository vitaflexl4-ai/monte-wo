// Approved corporate layer; product generation runs first. No infrastructure mutation.
import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const src='previews/corporate/',out='public/';
const routes=['/','/about-the-group/','/divisions/','/divisions/business-financial-consulting/','/divisions/digital-solutions-innovation/','/divisions/technology-cybersecurity/','/ventures/','/insights/','/business-contact/'];
const titles=['Business Growth, Development & Technology','About the Group','Services','Business & Financial Consulting','Digital Solutions & Innovation','Technology & Cybersecurity','Ventures','Insights','Contact'];
let shell=readFileSync(src+'index.html','utf8').replace('<meta name="robots" content="noindex,nofollow">','');
// Content-version assets so returning browsers cannot reuse an earlier masthead.
for(const asset of ['preview.css','preview.js','contact.js']){
 const version=createHash('sha256').update(readFileSync(src+asset)).digest('hex').slice(0,12);
 shell=shell.replaceAll('/'+asset+'"','/'+asset+'?v='+version+'"');
}
const source=readFileSync(src+'preview.js','utf8'),render=source.slice(0,source.indexOf('document.body.classList'));
for(let i=0;i<routes.length;i++){
 const route=routes[i],context={location:{pathname:route}};vm.createContext(context);vm.runInContext(render+';globalThis.result={content,active};',context);
 const {content,active}=context.result;
 let html=shell.replace('<main id="main" tabindex="-1"></main>','<main id="main" tabindex="-1">'+content+'</main>').replace('<body>','<body'+(active==='home'?' class="is-home"':'')+'>').replace(/<title>.*?<\/title>/,'<title>'+titles[i]+' | VitaFlex Business Group</title>');
 if(i===0)html=html.replace('</head>','<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'Organization','@id':'https://vitaflexbusinessgroup.com/#organization',name:'VitaFlex Business Group',url:'https://vitaflexbusinessgroup.com/',description:'A business growth, development and technology group.',logo:'https://vitaflexbusinessgroup.com/vitaflex-logo.png'})+'</script></head>');
 html=html.replace('</head>','<meta name="description" content="'+(i===0?'We help businesses grow through strategic consulting, financial analysis, digital innovation and technology solutions.':titles[i]+' — VitaFlex Business Group. Business growth, development and technology.')+'"><link rel="canonical" href="https://vitaflexbusinessgroup.com'+route+'"><meta property="og:title" content="'+titles[i]+' | VitaFlex Business Group"><meta property="og:url" content="https://vitaflexbusinessgroup.com'+route+'"><meta property="og:image" content="https://vitaflexbusinessgroup.com/vitaflex-logo.png"><meta property="og:type" content="website"><meta name="twitter:card" content="summary"></head>');
 const dir=out+route.slice(1);mkdirSync(dir,{recursive:true});writeFileSync(dir+'index.html',html);
}
for(const name of ['preview.css','preview.js','contact.js','vitaflex-logo.png','business-hero.jpg','business-loop.mp4','contact-atmosphere.jpg'])copyFileSync(src+name,out+name);
// Existing biography remains untouched except the approved explicit corporate return paths.
const p=out+'sony/index.html';writeFileSync(p,readFileSync(p,'utf8').replaceAll('href="/#ventures">Back to Ventures','href="/">Back to VitaFlex Business Group'));
let sitemap=readFileSync(out+'sitemap.xml','utf8');for(const route of routes){const loc='https://vitaflexbusinessgroup.com'+route;if(!sitemap.includes('<loc>'+loc+'</loc>'))sitemap=sitemap.replace('</urlset>','<url><loc>'+loc+'</loc></url></urlset>');}writeFileSync(out+'sitemap.xml',sitemap);
let sw=readFileSync(out+'sw.js','utf8').replace(/const CORE='[^']+';/,"const CORE='montewo-core-v33-persistent-header';");writeFileSync(out+'sw.js',sw);
console.log('Corporate reposition built: '+routes.length+' static routes; no enquiry delivery or infrastructure changes.');
