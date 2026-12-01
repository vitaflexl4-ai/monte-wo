"""Sony-only editorial profile. Owner-approved biography is rendered verbatim from its content source."""
from pathlib import Path
import html, json
from identity_seo import profile_graph, PROFILE_TITLE, PROFILE_DESCRIPTION
ROOT=Path(__file__).resolve().parent.parent
E=lambda value: html.escape(str(value),quote=True)

# Exact sentences excerpted from the existing biography, not newly attributed quotations.
PHILOSOPHY=[
 ('Discretion & substance','I value discretion over unnecessary attention, substance over appearances, and thoughtful action over the desire to be seen.'),
 ('Judgment & character','I have come to appreciate that leadership is not measured solely by position, visibility, or influence, but by judgment, character, consistency, and the manner in which we treat others.'),
 ('Ambition & humility','I remain ambitious, but I have come to understand that ambition is most meaningful when accompanied by patience, discipline, gratitude, and consideration for others.'),
]
RESOURCES=[('three-daily-wins','The Three Daily Wins','THREE DAILY COMMITMENTS','Spiritual, physical, and intellectual development.')]

def render_founder(page):
    profile=json.loads((ROOT/'content/group/founder.json').read_text())
    media=json.loads((ROOT/'content/sony/profile-media.json').read_text())
    hero,secondary,social=media['hero'],media['secondary'],media['social']
    source=' '.join(p for c in profile['chapters'] for p in c['paragraphs'])
    for _,quote in PHILOSOPHY:
        if quote not in source: raise ValueError('Philosophy excerpts must be exact biography wording')
    chapters=''.join(f'<a href="#{E(c["id"])}"><span>0{i+1}</span>{E(c["title"])}</a>' for i,c in enumerate(profile['chapters']))
    sections=''.join(f'<section class="founder-chapter" id="{E(c["id"])}" tabindex="-1" aria-labelledby="{E(c["id"])}-title"><span class="chapter-number" aria-hidden="true">0{i+1}</span><div class="chapter-prose"><h3 id="{E(c["id"])}-title">{E(c["title"])}</h3>'+''.join(f'<p>{E(p)}</p>' for p in c['paragraphs'])+''.join('<section class="continuing-education"><h4>'+E(sub['title'])+'</h4>'+''.join('<p>'+E(p)+'</p>' for p in sub['paragraphs'])+'</section>' for sub in c.get('subsections',[]))+'</div></section>' for i,c in enumerate(profile['chapters']))
    excerpts=''.join(f'<div class="philosophy-excerpt"><span class="eyebrow">0{i+1} / {E(title)}</span><blockquote><p>{E(quote)}</p></blockquote></div>' for i,(title,quote) in enumerate(PHILOSOPHY))
    cards=''.join(f'<a class="resource-card resource-{slug}" href="/sony/{slug}/"><div class="resource-top"><span class="eyebrow">RESOURCE 0{i+1}</span><span class="resource-symbol" aria-hidden="true">{"III"}</span></div><div><span class="resource-kicker">{kicker}</span><h3>{title}</h3><p>{description}</p></div><span class="resource-bottom">{"Spirit. Body. Mind."}<span aria-hidden="true">↗</span></span></a>' for i,(slug,title,kicker,description) in enumerate(RESOURCES))
    srcset=', '.join(f'{E(v["src"])} {v["width"]}w' for v in hero['variants'])
    header='''<header class="personal-header"><div class="profile-frame header-inner"><a class="personal-brand" href="#top" aria-label="Sony Alexis home">Sony Alexis</a><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="personal-navigation" hidden><span>Menu</span><i aria-hidden="true"></i></button><nav id="personal-navigation" class="personal-nav" aria-label="Personal navigation"><a href="#top">Home</a><a href="#story">My Story</a><a href="#philosophy">Philosophy</a><a href="#personal-resources">Resources</a><a href="/#ventures">Back to Ventures <span aria-hidden="true">↗</span></a></nav></div></header>'''
    body=f'''<article class="personal-publication" aria-labelledby="founder-name">
<section class="personal-hero" id="top" tabindex="-1" aria-label="Introduction"><div class="hero-portrait"><img src="{E(hero['src'])}" srcset="{srcset}" sizes="{E(hero.get('sizes', '(max-width: 760px) 100vw, 62vw'))}" width="{hero['width']}" height="{hero['height']}" alt="{E(hero['alt'])}" style="object-position:{E(hero['position'])}" fetchpriority="high" decoding="async"></div><div class="hero-shade" aria-hidden="true"></div><div class="profile-frame hero-inner"><div class="hero-copy"><h1 id="founder-name"><span>Sony</span> <span>Alexis</span></h1><p class="founder-subtitle">{E(profile['title'])}</p></div></div></section>
<section class="profile-section story-section profile-frame" id="story" tabindex="-1" aria-labelledby="story-title"><div class="section-intro"><p class="eyebrow">01 / MY STORY</p><h2 id="story-title">About me</h2></div><div class="story-layout"><aside class="story-aside"><nav class="founder-chapters" aria-label="Biography chapters"><p class="eyebrow">IN THIS STORY</p>{chapters}</nav></aside><div class="founder-prose">{sections}<div class="story-coda"><p class="founder-conviction">{E(profile['closing'])}</p><p class="founder-postscript"><em>{E(profile['postscript'])}</em></p></div></div></div></section>
<section class="philosophy-section" id="philosophy" tabindex="-1" aria-labelledby="philosophy-title"><div class="profile-frame"><div class="section-intro"><p class="eyebrow">02 / PERSONAL PHILOSOPHY</p><h2 id="philosophy-title">What matters to me</h2></div><div class="philosophy-layout"><figure class="perspective-portrait"><img src="{E(secondary['src'])}" width="{secondary['width']}" height="{secondary['height']}" alt="{E(secondary['alt'])}" loading="lazy" decoding="async"><figcaption>SONY ALEXIS</figcaption></figure><div class="philosophy-copy">{excerpts}</div></div></div></section>
<section class="profile-section resources-section profile-frame" id="personal-resources" tabindex="-1" aria-labelledby="resources-title"><div class="section-intro"><p class="eyebrow">03 / PERSONAL RESOURCES</p><h2 id="resources-title">Daily practice</h2></div><div class="personal-resources">{cards}</div></section><!-- end-personal-resources -->
<section class="profile-section profile-frame notebook-intro" aria-labelledby="notebook-title"><p class="eyebrow">A PERSONAL PUBLICATION / SONY ALEXIS</p><h2 id="notebook-title">THE OPEN NOTEBOOK</h2><p class="notebook-subtitle">Monthly reflections on the pursuit of understanding.</p><p>A place for my ongoing learning, research, questions, ideas, and reflections.</p><a class="notebook-link" href="/sony/open-notebook/">Explore the notebook <span aria-hidden="true">↗</span></a></section>
<section class="closing-section profile-frame" aria-labelledby="closing-title"><p class="eyebrow">THE JOURNEY CONTINUES</p><h2 id="closing-title">There is still much to learn,<br>much to understand,<br><em>and much to give.</em></h2><p class="founder-signature">Sony Alexis</p><a class="back-to-top" href="#top">Back to the beginning <span aria-hidden="true">↑</span></a></section></article>'''
    footer='<footer class="personal-footer profile-frame"><span>© SONY ALEXIS</span><a href="/#ventures">Back to Ventures <span aria-hidden="true">↗</span></a></footer>'
    url='https://vitaflexbusinessgroup.com/sony/'
    structured_data=profile_graph(profile,social)
    head=page(PROFILE_TITLE,PROFILE_DESCRIPTION,'','/sony/',structured_data=structured_data,exact_title=True).split('</head>')[0]
    head=head.replace('<link rel="stylesheet" href="/group.css">','<link rel="preload" href="/assets/inter-400.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/sony/profile.css"><link rel="stylesheet" href="/sony/notebook.css"><script type="module" src="/sony/profile.js"></script>')
    head=head.replace('content="https://vitaflexbusinessgroup.com/assets/group/vitaflex-business-group.png"','content="https://vitaflexbusinessgroup.com'+E(social['src'])+'"').replace('content="VitaFlex Business Group — gold VF emblem"','content="'+E(social['alt'])+'"').replace('property="og:image:width" content="1024"','property="og:image:width" content="1200"').replace('property="og:image:height" content="1024"','property="og:image:height" content="630"').replace('name="twitter:card" content="summary"','name="twitter:card" content="summary_large_image"').replace('property="og:site_name" content="VitaFlex Business Group"','property="og:site_name" content="Sony Alexis"')
    return head+'</head><body class="sony-profile"><a class="personal-skip" href="#main">Skip to content</a>'+header+'<main id="main" tabindex="-1">'+body+'</main>'+footer+'</body></html>'
