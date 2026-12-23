"""Owner-approved factual identities. No fabricated titles, social accounts or credentials."""
ORIGIN = 'https://vitaflexbusinessgroup.com'
ORG = ORIGIN + '/#organization'
SITE = ORIGIN + '/#website'
PERSON = ORIGIN + '/sony/#person'
PROFILE = ORIGIN + '/sony/#profile'
PROFILE_TITLE = 'Sony Alexis | Personal Profile, Leadership & Learning'
PROFILE_DESCRIPTION = 'Meet Sony Alexis: his business education, interests in fitness and technology, continuing personal development, connection to Haiti, and VitaFlex Business Group.'
BUSINESS_DESCRIPTION = 'VitaFlex Business Group is a developing business initiative shaped by Sony Alexis’s interests in business, fitness, technology, and learning.'
SOCIAL_IMAGE = ORIGIN + '/assets/sony/sony-alexis-black-polo-social.jpg'


def organization():
    return {'@type': 'Organization', '@id': ORG, 'name': 'VitaFlex Business Group', 'url': ORIGIN+'/', 'description': BUSINESS_DESCRIPTION, 'logo': {'@type':'ImageObject', 'url': ORIGIN+'/assets/group/vitaflex-business-group.png'}}


def website():
    return {'@type':'WebSite', '@id':SITE, 'name':'VitaFlex Business Group', 'url':ORIGIN+'/', 'publisher':{'@id':ORG}}


def breadcrumbs(items, identifier):
    return {'@type':'BreadcrumbList', '@id':identifier, 'itemListElement':[{'@type':'ListItem', 'position':i, 'name':name, 'item':ORIGIN+path} for i,(name,path) in enumerate(items,1)]}


def homepage_graph():
    crumbs=ORIGIN+'/#breadcrumb'
    return {'@context':'https://schema.org','@graph':[organization(),website(),{'@type':'WebPage','@id':ORIGIN+'/#webpage','url':ORIGIN+'/', 'name':'VitaFlex Business Group','description':BUSINESS_DESCRIPTION,'isPartOf':{'@id':SITE},'mainEntity':{'@id':ORG},'breadcrumb':{'@id':crumbs}},breadcrumbs([('VitaFlex Business Group','/')],crumbs)]}


def profile_graph(profile, image):
    url=ORIGIN+'/sony/'
    crumbs=url+'#breadcrumb'
    return {'@context':'https://schema.org','@graph':[
      {'@type':'Person','@id':PERSON,'name':'Sony Alexis','alternateName':profile['alternateName'],'url':url,'description':PROFILE_DESCRIPTION,'image':ORIGIN+image['src'],'affiliation':{'@id':ORG},'mainEntityOfPage':{'@id':PROFILE},'knowsAbout':['Business administration','Leadership','Fitness','Technology','Artificial intelligence','Continuous learning']},
      {'@type':['ProfilePage','WebPage'],'@id':PROFILE,'url':url,'name':PROFILE_TITLE,'description':PROFILE_DESCRIPTION,'inLanguage':'en','mainEntity':{'@id':PERSON},'isPartOf':{'@id':SITE},'breadcrumb':{'@id':crumbs}},organization(),website(),breadcrumbs([('VitaFlex Business Group','/'),('Sony Alexis','/sony/')],crumbs)]}


def notebook_graph(path, title, description, article=None):
    url=ORIGIN+path; publication=ORIGIN+'/sony/open-notebook/#publication'; crumbs=url+'#breadcrumb'
    trail=[('Sony Alexis','/sony/'),('The Open Notebook','/sony/open-notebook/')]
    if article:trail.append((title,path))
    nodes=[{'@type':'Person','@id':PERSON,'name':'Sony Alexis','url':ORIGIN+'/sony/'},
      {'@type':'CreativeWorkSeries','@id':publication,'name':'The Open Notebook','url':ORIGIN+'/sony/open-notebook/','description':'Monthly reflections on the pursuit of understanding.','author':{'@id':PERSON},'publisher':{'@id':PERSON}},
      {'@type':'WebPage' if article else ['CollectionPage','WebPage'],'@id':url+'#webpage','url':url,'name':title,'description':description,'inLanguage':'en','about':{'@id':publication},'breadcrumb':{'@id':crumbs},'mainEntity':{'@id':url+'#article' if article else publication}},breadcrumbs(trail,crumbs)]
    if article:
        node={'@type':'BlogPosting','@id':url+'#article','url':url,'headline':title,'description':description,'author':{'@id':PERSON},'publisher':{'@id':PERSON},'datePublished':article['date'],'mainEntityOfPage':{'@id':url+'#webpage'},'isPartOf':{'@id':publication},'image':SOCIAL_IMAGE,'inLanguage':'en'}
        if article.get('dateModified'):node['dateModified']=article['dateModified']
        if article.get('sources'):node['citation']=[{'@type':'CreativeWork','name':s['title'],'url':s['url']} for s in article['sources']]
        nodes.append(node)
    return {'@context':'https://schema.org','@graph':nodes}
