/* Seasonal welcome. One session-only dismissal flag, no tracking or personal data. */
(()=>{
 if(location.pathname!=='/'&&location.pathname!=='/index.html')return;
 const key='vitaflex.holidayGreeting.dismissed';
 try{if(sessionStorage.getItem(key)==='yes')return;}catch{/* Greeting still works when storage is unavailable. */}
 if(document.querySelector('dialog[open]'))return;
 const previous=document.activeElement;
 const greeting=document.createElement('dialog');greeting.className='holiday-dialog';
 greeting.setAttribute('aria-labelledby','holiday-title');greeting.setAttribute('aria-describedby','holiday-message');
 greeting.innerHTML=`<button class="holiday-close" type="button" aria-label="Close holiday greeting" autofocus>×</button><div class="holiday-art" aria-hidden="true"><span>✦</span><span>✧</span><span>✦</span></div><img class="holiday-logo" src="/vitaflex-logo.png" alt="VitaFlex Business Group" width="82" height="82"><p class="eyebrow">WITH WARM WISHES</p><h2 id="holiday-title">Merry Christmas<br><em>&amp; Happy New Year.</em></h2><p id="holiday-message">Wishing you and your loved ones peace, joy, and a wonderful year ahead.</p><p class="holiday-signature">From all of us at VitaFlex Business Group</p><button class="button holiday-continue" type="button">Explore VitaFlex <span aria-hidden="true">↗</span></button>`;
 const close=()=>greeting.close();greeting.querySelector('.holiday-close').onclick=close;greeting.querySelector('.holiday-continue').onclick=close;
 greeting.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation();});
 greeting.addEventListener('close',()=>{try{sessionStorage.setItem(key,'yes');}catch{}document.body.classList.remove('holiday-open');greeting.remove();if(previous instanceof HTMLElement&&previous!==document.body)previous.focus({preventScroll:true});else document.querySelector('.masthead-logo')?.focus({preventScroll:true});});
 document.body.append(greeting);greeting.showModal();document.body.classList.add('holiday-open');
})();
