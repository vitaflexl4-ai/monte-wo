"""Personal, static publication. Only explicitly approved articles are rendered."""
from pathlib import Path
from datetime import date
import html
import json
import re
from identity_seo import notebook_graph, SOCIAL_IMAGE

ROOT = Path(__file__).resolve().parent.parent
BASE = '/sony/open-notebook/'
ORIGIN = 'https://vitaflexbusinessgroup.com'
SUBTITLE = 'Monthly reflections on the pursuit of understanding.'
PHILOSOPHY = 'Not writing because I know everything, but because I believe there is always something worth learning.'
TOPICS = ['Faith, Scripture, and wisdom.', 'Leadership and human nature.', 'Business and entrepreneurship.', 'Fitness and personal discipline.', 'Technology and artificial intelligence.', 'Books, research, and intellectual development.']
CATEGORIES = json.loads((ROOT/'content/sony/open-notebook/categories.json').read_text())
E = lambda s: html.escape(str(s), quote=True)


def validate(entries):
    """Reject ambiguous dates, duplicate issues, unsafe links and uncited research."""
    if not isinstance(entries, list):
        raise ValueError('Article manifest must be a list')
    slugs, months = set(), set()
    published = []
    for article in entries:
        if article.get('status') != 'published':
            if article.get('status') not in ('draft', 'in-review', 'approved', 'archived'):
                raise ValueError('Unknown editorial status')
            continue
        if article.get('approved') is not True:
            raise ValueError('Publication requires explicit owner approval')
        slug = article.get('slug', '')
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', slug) or slug in slugs or slug in ('admin','api','preview','assets'):
            raise ValueError('Use a unique lowercase hyphenated slug')
        if article.get('category') not in CATEGORIES:
            raise ValueError('Published articles require an approved category')
        image=article.get('featuredImage')
        if image and (not isinstance(image,dict) or not re.fullmatch(r'/assets/sony/[a-zA-Z0-9_-]+\.(?:webp|jpg|png|avif)',image.get('src','')) or not image.get('alt')):
            raise ValueError('Use an approved local featured image and alt text')
        when = date.fromisoformat(article['date'])
        if when.isoformat() != article['date'] or when > date.today() or article['date'][:7] in months:
            raise ValueError('Use an actual publication date; one article per month, no future dates')
        if article.get('dateModified'):
            modified = date.fromisoformat(article['dateModified'])
            if modified.isoformat() != article['dateModified'] or modified < when or modified > date.today():
                raise ValueError('Modification date must be actual, on/after publication and not in the future')
        for field in ('title', 'summary'):
            if not isinstance(article.get(field), str) or not article[field].strip():
                raise ValueError(f'Article requires {field}')
        sources = article.get('sources', [])
        for source in sources:
            if not re.fullmatch(r'https://[^\s<>"\x27]+', source['url']) or not source['title'].strip():
                raise ValueError('Sources require a title and HTTPS URL')
        if not article.get('sections'):
            raise ValueError('Article requires readable sections')
        for section in article['sections']:
            if section['kind'] not in ('reflection', 'research', 'biblical-interpretation'):
                raise ValueError('Label reflection, research or biblical interpretation')
            if not section.get('heading') or not section.get('paragraphs') or not all(isinstance(p, str) and p.strip() for p in section['paragraphs']):
                raise ValueError('Each section needs a heading and paragraphs')
            citations = section.get('citations', [])
            if section['kind'] == 'research' and not citations:
                raise ValueError('Research sections require citations')
            if any(type(i) is not int or i < 1 or i > len(sources) for i in citations):
                raise ValueError('Citation does not resolve to a source')
            if section['kind'] == 'biblical-interpretation' and not section.get('scripture'):
                raise ValueError('Identify Scripture reference and translation')
        slugs.add(slug)
        months.add(article['date'][:7])
        published.append(article)
    return sorted(published, key=lambda a: a['date'], reverse=True)


def shell(title, description, path, content, article=None):
    graph=json.dumps(notebook_graph(path,title,description,article),ensure_ascii=False).replace("<", "\\u003c")
    extra=f'<script type="application/ld+json">{graph}</script><meta name="robots" content="index, follow, max-image-preview:large"><meta property="og:image" content="{SOCIAL_IMAGE}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Sony Alexis in a black polo shirt, alongside his name and official personal profile address"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{E(title)}"><meta name="twitter:description" content="{E(description)}"><meta name="twitter:image" content="{SOCIAL_IMAGE}"><meta name="twitter:image:alt" content="Sony Alexis in a black polo shirt, alongside his name and official personal profile address">'
    if article:
        extra += f'<meta property="article:published_time" content="{article["date"]}">'
        if article.get("dateModified"): extra += f'<meta property="article:modified_time" content="{article["dateModified"]}">'
    scripts = '<script type="module" src="/sony/notebook-archive.js"></script>' if path == BASE else ''
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{E(title)} | Sony Alexis</title><meta name="description" content="{E(description)}"><link rel="canonical" href="{ORIGIN}{path}"><meta property="og:type" content="{'website' if path == BASE else 'article'}"><meta property="og:site_name" content="Sony Alexis — The Open Notebook"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(description)}"><meta property="og:url" content="{ORIGIN}{path}">{extra}<meta name="theme-color" content="#0b0c0b"><link rel="icon" href="/assets/group/favicon.png"><link rel="stylesheet" href="/sony/profile.css"><link rel="stylesheet" href="/sony/notebook.css">{scripts}</head><body class="notebook-page"><a class="personal-skip" href="#main">Skip to content</a><header class="notebook-header profile-frame"><a class="personal-brand" href="/sony/">Sony Alexis</a><nav aria-label="Publication navigation"><a href="{BASE}"{' aria-current="page"' if path == BASE else ''}>THE OPEN NOTEBOOK</a><a href="/sony/">Meet Sony</a></nav></header><main id="main" class="profile-frame notebook-main" tabindex="-1">{content}</main><footer class="personal-footer profile-frame"><span>© SONY ALEXIS / THE OPEN NOTEBOOK</span><a href="/sony/">Back to Sony Alexis</a></footer></body></html>'''


def long_date(value):
    d = date.fromisoformat(value)
    return f'{d.strftime("%B")} {d.day}, {d.year}'


def render_archive(articles):
    def card(a, index):
        image=a.get('featuredImage')
        picture='<img src="'+E(image['src'])+'" alt="'+E(image['alt'])+'" width="768" height="512" loading="lazy">' if image else ''
        latest='<span class="eyebrow">LATEST ARTICLE</span>' if index==0 else ''
        search=' '.join([a['title'],a['summary'],a['category'],*a.get('tags',[])])
        return f'<li class="notebook-issue" data-category="{E(a["category"])}" data-search="{E(search.lower())}">{latest}{picture}<p class="eyebrow">{E(a["category"])}</p><time datetime="{a["date"]}">{long_date(a["date"])}</time><h3><a href="{BASE}{E(a["slug"])}/">{E(a["title"])}</a></h3><p>{E(a["summary"])}</p></li>'
    entries=''.join(card(a,i) for i,a in enumerate(articles))
    filters='<form id="notebook-filters" hidden role="search"><label for="article-search">Search articles</label><input type="search" id="article-search" maxlength="200" placeholder="Search titles, excerpts and tags"><label for="article-category">Category</label><select id="article-category"><option value="">All categories</option>'+''.join('<option>'+E(c)+'</option>' for c in CATEGORIES)+'</select><button type="reset">Clear filters</button></form><p id="archive-result" role="status" aria-live="polite"></p>'
    listing = filters+f'<ol class="notebook-issues">{entries}</ol><p id="archive-no-results" hidden>No articles match these filters.</p><button id="archive-more" hidden>Load more articles</button>' if entries else '<div class="notebook-empty"><h3>The notebook is open.</h3><p>No articles have been published yet. Once published, each monthly reflection will appear here with its title, date, and a link to read it.</p></div>'
    return shell('The Open Notebook', SUBTITLE, BASE, f'''<section class="notebook-masthead" aria-labelledby="notebook-name"><p class="eyebrow">SONY ALEXIS / A PERSONAL LEARNING JOURNAL</p><h1 id="notebook-name">THE OPEN<br><em>NOTEBOOK</em></h1><p class="notebook-subtitle">{SUBTITLE}</p><p>A personal publication documenting ongoing learning, research, questions, ideas, and reflections.</p><p class="notebook-cadence">The intention: one thoughtful article each month.</p></section><section class="notebook-purpose" aria-labelledby="approach"><p class="eyebrow">THE APPROACH</p><h2 id="approach">Always something worth learning.</h2><blockquote>{PHILOSOPHY}</blockquote><p>This is a learning journal, not an expert-advice platform. I hope to approach each subject with curiosity, humility, thoughtful research, and a willingness to reconsider my assumptions.</p><p>Personal reflection, researched information, and biblical interpretation will be identified where relevant. When an article draws on external research, it will include sources. My opinions are not established facts.</p></section><section class="notebook-topics" aria-labelledby="topics"><h2 id="topics">Questions across everyday life.</h2><p>Topics may include:</p><ul>{''.join('<li>'+E(topic)+'</li>' for topic in TOPICS)}</ul></section><section id="archive" class="notebook-archive" aria-labelledby="archive-title"><p class="eyebrow">MONTH BY MONTH</p><h2 id="archive-title">The archive</h2>{listing}</section>''')


def render_article(article, articles):
    labels = {'reflection': 'Personal reflection', 'research': 'Researched information', 'biblical-interpretation': 'Biblical interpretation'}
    sections = ''
    for section in article['sections']:
        citations = ''.join(f'<a href="#source-{i}" aria-label="Source {i}">[{i}]</a> ' for i in section.get('citations', []))
        scripture = '<p class="notebook-scripture">Scripture: '+E(section['scripture'])+'</p>' if section.get('scripture') else ''
        sections += '<section><p class="eyebrow">'+labels[section['kind']]+'</p><h2>'+E(section['heading'])+'</h2>'+scripture+''.join('<p>'+E(p)+'</p>' for p in section['paragraphs'])+('<p class="notebook-citations">Sources: '+citations+'</p>' if citations else '')+'</section>'
    sources = ''.join(f'<li id="source-{i}"><a href="{E(s["url"])}">{E(s["title"])}</a></li>' for i, s in enumerate(article.get('sources', []), 1))
    sources = '<section aria-labelledby="sources"><h2 id="sources">Sources</h2><ol class="notebook-sources">'+sources+'</ol></section>' if sources else ''
    index = articles.index(article)
    neighbors = ''
    for position, label in ((index+1, 'Older article'), (index-1, 'Newer article')):
        if 0 <= position < len(articles):
            a = articles[position]
            neighbors += f'<a href="{BASE}{E(a["slug"])}/"><span>{label}</span>{E(a["title"])}</a>'
    related=[a for a in articles if a['slug']!=article['slug'] and (a.get('category')==article.get('category') or set(a.get('tags',[])) & set(article.get('tags',[])))][:3]
    related_html='<aside class="notebook-related" aria-labelledby="related-title"><h2 id="related-title">Related reflections</h2><ul>'+''.join('<li><a href="'+BASE+E(a['slug'])+'/">'+E(a['title'])+'</a></li>' for a in related)+'</ul></aside>' if related else ''
    modified = f'<p class="notebook-byline">Updated <time datetime="{article["dateModified"]}">{long_date(article["dateModified"])}</time></p>' if article.get('dateModified') else ''
    return shell(article.get('seoTitle') or article['title'], article.get('seoDescription') or article['summary'], BASE+article['slug']+'/', f'''<article class="notebook-article"><header><a class="notebook-link" href="{BASE}">← THE OPEN NOTEBOOK</a><p class="eyebrow">SONY ALEXIS / MONTHLY REFLECTION</p><h1>{E(article['title'])}</h1><p class="notebook-byline">By Sony Alexis · <time datetime="{article['date']}">{long_date(article['date'])}</time></p>{modified}<p class="notebook-subtitle">{E(article['summary'])}</p></header><div class="notebook-prose">{sections}{sources}</div>{related_html}</article><nav class="notebook-pagination" aria-label="Article navigation">{neighbors}<a href="{BASE}#archive">All monthly reflections</a></nav>''', article=article)


def build_notebook(output=None, manifest=None):
    destination = Path(output) if output else ROOT/'public/sony/open-notebook'
    entries = json.loads((Path(manifest) if manifest else ROOT/'content/sony/open-notebook/articles.json').read_text())
    articles = validate(entries)
    # Never remove unrelated output; stale publication URLs require explicit editorial handling.
    expected = {a['slug'] for a in articles}
    if destination.exists() and any(p.parent.name not in expected for p in destination.glob('*/index.html')):
        raise ValueError('Stale article output found; review removals or redirects explicitly')
    destination.mkdir(parents=True, exist_ok=True)
    (destination/'index.html').write_text(render_archive(articles))
    for article in articles:
        folder = destination/article['slug']
        folder.mkdir(exist_ok=True)
        (folder/'index.html').write_text(render_article(article, articles))
    return [BASE] + [BASE+a['slug']+'/' for a in articles]


if __name__ == '__main__':
    build_notebook()
