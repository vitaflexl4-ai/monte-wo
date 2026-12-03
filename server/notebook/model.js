// Notebook-only editorial model. Public publication still requires an explicit approved release.
export const categories = [
 'Faith, Scripture & Wisdom','Leadership & Human Nature','Business & Entrepreneurship',
 'Fitness & Personal Discipline','Technology & Artificial Intelligence','Books, Research & Intellectual Development'
];
export const states=['draft','in-review','approved','published','archived'];
export class NotebookError extends Error {constructor(message,status=400){super(message);this.status=status;}}
export function requireThat(value,message,status=400){if(!value)throw new NotebookError(message,status);}
export function validateRecord(input){
 requireThat(input&&typeof input==='object'&&!Array.isArray(input),'Article object required');
 const text=(key,max,required=false)=>{const v=input[key]??'';requireThat(typeof v==='string'&&v.length<=max&&(!required||v.trim()),'Invalid '+key);return v.trim();};
 const title=text('title',240,true),slug=text('slug',160,true);
 requireThat(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)&&!['admin','api','preview','assets'].includes(slug),'Invalid or reserved permanent slug');
 requireThat(categories.includes(input.category),'Choose an approved category');
 const tags=input.tags??[];requireThat(Array.isArray(tags)&&tags.length<=12&&tags.every(t=>typeof t==='string'&&t.trim()&&t.length<=60),'Invalid tags');
 const sections=input.sections??[];requireThat(Array.isArray(sections)&&sections.length<=80,'Invalid sections');
 const sources=input.sources??[];requireThat(Array.isArray(sources)&&sources.length<=100,'Invalid sources');
 for(const s of sources)requireThat(typeof s.title==='string'&&s.title.trim()&&s.title.length<=500&&typeof s.url==='string'&&/^https:\/\/[^\s<>"']+$/.test(s.url)&&s.url.length<=2000,'Invalid research source');
 let length=0;
 for(const s of sections){
  requireThat(['reflection','research','biblical-interpretation'].includes(s.kind),'Label each section');
  requireThat(typeof s.heading==='string'&&s.heading.trim()&&s.heading.length<=240,'Section heading required');
  requireThat(Array.isArray(s.paragraphs)&&s.paragraphs.length>0&&s.paragraphs.every(p=>typeof p==='string'&&p.trim()&&p.length<=12000),'Invalid section paragraphs');
  length+=s.paragraphs.join('').length;
  requireThat(Array.isArray(s.citations??[])&&(s.citations??[]).every(i=>Number.isInteger(i)&&i>=1&&i<=sources.length),'Invalid citations');
  if(s.kind==='research')requireThat(s.citations?.length,'Research requires sources');
  if(s.kind==='biblical-interpretation')requireThat(typeof s.scripture==='string'&&s.scripture.trim()&&s.scripture.length<=300,'Identify Scripture and translation');
 }
 requireThat(length<=120000,'Article content too large');
 const image=input.featuredImage??null;
 if(image)requireThat(typeof image==='object'&&typeof image.src==='string'&&/^\/assets\/sony\/[a-zA-Z0-9_-]+\.(webp|jpg|png|avif)$/.test(image.src)&&typeof image.alt==='string'&&image.alt.trim()&&image.alt.length<=300,'Use an approved local image and descriptive alt');
 return {title,slug,excerpt:text('excerpt',600),category:input.category,tags:[...new Set(tags.map(t=>t.trim()))],sections:sections.map(s=>({kind:s.kind,heading:s.heading,paragraphs:s.paragraphs,citations:s.citations??[],...(s.scripture?{scripture:s.scripture}:{})})),sources:sources.map(s=>({title:s.title,url:s.url})),featuredImage:image?{src:image.src,alt:image.alt}:null,author:'Sony Alexis',seoTitle:text('seoTitle',240),seoDescription:text('seoDescription',600)};
}
export function transition(current,next,article){
 const allowed={draft:['in-review','archived'],'in-review':['draft','approved','archived'],approved:['draft','archived'],published:['draft','archived'],archived:['draft']};
 requireThat(allowed[current]?.includes(next),'Transition not allowed',409);
 if(next==='approved')requireThat(article.sections.length>0&&article.excerpt&&article.seoDescription,'Complete content, excerpt and SEO description before approval');
 return next;
}
