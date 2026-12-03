// Progressive enhancement only: all published cards remain readable without JavaScript.
const form=document.getElementById('notebook-filters');
if(form){
 const cards=[...document.querySelectorAll('.notebook-issue')],search=document.getElementById('article-search'),category=document.getElementById('article-category'),more=document.getElementById('archive-more'),status=document.getElementById('archive-result'),empty=document.getElementById('archive-no-results');
 let limit=12;
 function update(){
  const terms=search.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches=cards.filter(c=>(!category.value||c.dataset.category===category.value)&&terms.every(t=>c.dataset.search.includes(t)));
  const visible=new Set(matches.slice(0,limit));cards.forEach(c=>{c.hidden=!visible.has(c);});
  status.textContent=matches.length+' matching article'+(matches.length===1?'':'s')+' · '+Math.min(limit,matches.length)+' shown';
  empty.hidden=matches.length>0;more.hidden=matches.length<=limit;
 }
 form.hidden=false;form.addEventListener('submit',e=>e.preventDefault());
 form.addEventListener('input',()=>{limit=12;update();});form.addEventListener('change',()=>{limit=12;update();});
 form.addEventListener('reset',()=>{setTimeout(()=>{limit=12;update();},0);});
 more.addEventListener('click',()=>{limit+=12;update();});update();
}
