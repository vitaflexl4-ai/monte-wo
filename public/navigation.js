/* Local navigation and search only. No remote queries or visitor tracking. */
(()=>{
 const entries=[['Home','/','Business growth strategy development'],['About','/about-the-group/','VitaFlex Business Group'],['Services','/divisions/','Consulting digital technology'],['Business & Finance','/divisions/business-financial-consulting/','Planning feasibility financial projections funding'],['Digital Solutions','/divisions/digital-solutions-innovation/','Websites applications AI automation personal biography'],['Technology & Security','/divisions/technology-cybersecurity/','Cybersecurity infrastructure risk'],['Ventures','/ventures/','Opportunities collaboration'],['Contact','/business-contact/','Enquiry get in touch'],['Meet Sony Alexis','/sony/','Personal profile'],['Open Notebook','/sony/open-notebook/','Personal learning journal']];
 const menu=document.querySelector('.menu'),searchButton=document.querySelector('.site-search-toggle');
 const drawer=document.createElement('dialog');drawer.id='site-drawer';drawer.className='site-drawer';drawer.setAttribute('aria-labelledby','drawer-title');
 drawer.innerHTML='<div class="drawer-top"><h2 id="drawer-title">Menu</h2><button class="drawer-close" aria-label="Close menu" type="button" autofocus>×</button></div><form class="drawer-search" role="search"><label for="drawer-query">Search VitaFlex</label><div><input id="drawer-query" type="search" placeholder="Search VitaFlex" maxlength="120"><button type="submit" aria-label="Search pages">⌕</button></div></form><div class="drawer-results" aria-live="polite" hidden></div><nav aria-label="All pages" class="drawer-links"></nav><p class="drawer-brand">VITAFLEX<br><small>BUSINESS GROUP</small></p>';
 const links=drawer.querySelector('.drawer-links');
 for(const [name,path]of entries){const a=document.createElement('a');a.href=path;a.textContent=name;if(location.pathname===path)a.setAttribute('aria-current','page');links.append(a);}
 const results=drawer.querySelector('.drawer-results'),input=drawer.querySelector('input');
 function search(){const q=input.value.trim().toLocaleLowerCase();results.replaceChildren();results.hidden=!q;links.hidden=!!q;if(!q)return;const matches=entries.filter(entry=>entry.join(' ').toLocaleLowerCase().includes(q));const title=document.createElement('p');title.textContent=matches.length?`${matches.length} matching pages`:'No matching pages. Try services, digital or contact.';results.append(title);for(const [name,path]of matches){const a=document.createElement('a');a.href=path;a.textContent=name;results.append(a);}}
 drawer.querySelector('form').onsubmit=e=>{e.preventDefault();search();};input.addEventListener('input',search);
 let opener;function open(button,focusSearch=false){opener=button;drawer.showModal();document.body.classList.add('drawer-open');menu.setAttribute('aria-expanded','true');if(focusSearch)input.focus();}
 menu.onclick=()=>open(menu);searchButton.onclick=()=>open(searchButton,true);
 drawer.querySelector('.drawer-close').onclick=()=>drawer.close();
 drawer.addEventListener('click',e=>{if(e.target===drawer){const b=drawer.getBoundingClientRect();if(e.clientX>b.right||e.clientX<b.left||e.clientY<b.top||e.clientY>b.bottom)drawer.close();}});
 drawer.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation();});
 drawer.addEventListener('close',()=>{document.body.classList.remove('drawer-open');menu.setAttribute('aria-expanded','false');if(!document.querySelector('.contact-dialog[open]'))opener?.focus({preventScroll:true});});
 // Close before the contact handler opens its own modal, avoiding stacked dialogs.
 drawer.addEventListener('click',e=>{if(e.target.closest('a[href="/business-contact/"]')){opener=menu;drawer.close();}});
 document.body.append(drawer);
})();
