"""Validate generated industry guides against their actual linked content."""
from pathlib import Path
import sys,json
from urllib.parse import urlsplit
from lxml import html,etree
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from industry_guides.content import GUIDES
from industry_guides.build import UI,route,BASE,GUIDE_GROUPS,last_modified
from landing.localization import LOCALES
from app_suite.content import PAGES as APP_PAGES
DOCS=Path(__file__).resolve().parents[2]
checks=0
def check(ok,label):
 global checks
 checks+=1
 if not ok:raise AssertionError(label)
entries=etree.parse(str(DOCS/'sitemap.xml')).xpath('//*[local-name()="url"]')
sitemap={entry.findtext('{*}loc'):entry for entry in entries}
check(len(sitemap)==len(entries),'unique sitemap routes')
# Check the actual industry inventory rather than freezing the unrelated
# number of product, legal or marketing pages in the rest of the sitemap.
slugs=['']+[g['slug'] for g in GUIDES]
check({url for url in sitemap if '/industries/' in urlsplit(url).path}==
      {BASE+route(lang,slug) for lang in UI for slug in slugs},'sitemap industry routes')
fragment_ids={}
titles=[];descriptions=[]
for lang,u in UI.items():
 home=html.parse(str(DOCS/u['home'].strip('/')/'index.html'))
 links=home.xpath('//*[@id="industries-overview"]//a/@href')
 for g in GUIDES:check(route(lang,g['slug']) in links,'homepage discovery '+g['slug'])
 for slug in slugs:
  path=DOCS/route(lang,slug).strip('/')/'index.html';doc=html.parse(str(path));raw=path.read_text()
  check(doc.getroot().get('lang')==u['lang'],'correct lang '+str(path))
  check(len(doc.xpath('//h1'))==1,'one h1')
  check(doc.xpath('//link[@rel="canonical"]/@href')==[BASE+route(lang,slug)],'canonical')
  url=BASE+route(lang,slug)
  entry=sitemap[url]
  expected={v['lang']:BASE+route(k,slug) for k,v in UI.items()}
  expected['x-default']=BASE+route('zh',slug)
  for links in [doc.xpath('//head/link[@rel="alternate"][@hreflang]'),entry.findall('{*}link')]:
   check(len(links)==len(expected) and {a.get('hreflang'):a.get('href') for a in links}==expected,
         'correct reciprocal locale cluster for '+url)
  check(doc.xpath('//meta[@property="og:locale"]/@content')==[LOCALES[lang]['og']],'share locale')
  check(not any('noindex' in v for v in doc.xpath('//meta[@name="robots"]/@content')),'indexable')
  titles+=doc.xpath('//title/text()');descriptions+=doc.xpath('//meta[@name="description"]/@content')
  ids=doc.xpath('//*[@id]/@id');check(len(ids)==len(set(ids)),'unique IDs')
  for a in doc.xpath('//a[@href] | //img[@src] | //link[@rel="stylesheet"]'):
   value=a.get('src') or a.get('href');parts=urlsplit(value)
   if parts.scheme or parts.netloc:continue
   if not parts.path:check(not parts.fragment or parts.fragment in ids,'anchor exists '+value);continue
   target=DOCS/parts.path.strip('/')
   if parts.path.endswith('/'):target=target/'index.html'
   check(target.is_file(),'internal route/asset exists '+value)
   if parts.fragment:
    if target not in fragment_ids:fragment_ids[target]=set(html.parse(str(target)).xpath('//*[@id]/@id'))
    check(parts.fragment in fragment_ids[target],'cross-page target exists '+value)
  check(doc.xpath('//p[@class="facts-links"]/a/@href')==[
      u['home']+'pricing/',u['home']+'#web-booking',u['home']+'qr-booking/',APP_PAGES[LOCALES[lang]['source']]+'#booking-pos'],
      'localized pricing, web booking, QR tutorial and point of sale links')
  graph=json.loads(doc.xpath('//script[@type="application/ld+json"]/text()')[0])['@graph']
  page=next(x for x in graph if x['@type']==('WebPage' if slug else 'CollectionPage'))
  crumb=next(x for x in graph if x['@type']=='BreadcrumbList')
  check(page['breadcrumb']=={'@id':crumb['@id']},'page references breadcrumb')
  check(page['url']==url and page['inLanguage']==u['lang'],'page URL and language')
  check(page['dateModified']==last_modified(lang,slug)==entry.findtext('{*}lastmod')==
        doc.xpath('//footer//time/@datetime')[0],'editorial date matches sitemap and visible date')
  check(page['description']==doc.xpath('//p[@class="intro"]')[0].text_content().strip()==
        doc.xpath('//meta[@name="description"]/@content')[0]==
        doc.xpath('//meta[@property="og:description"]/@content')[0],'search and social summaries match the visible lead')
  visible_crumb=doc.xpath('//nav[@class="crumb"]/a | //nav[@class="crumb"]/*[@aria-current="page"]')
  check([(x['position'],x['name'],x['item']) for x in crumb['itemListElement']]==
        [(i,x.text_content().strip(),BASE+(x.get('href') or route(lang,slug)))
         for i,x in enumerate(visible_crumb,1)],'breadcrumb matches visible trail')
  if slug:
   guide=next(g for g in GUIDES if g['slug']==slug)
   check('BookingYou' in page['description'],'lead identifies the product')
   check(doc.xpath('//a[@class="industry-hub-link"]/@href')==[
          route(lang)+'#industry-'+GUIDE_GROUPS[slug]],'relevant group in catalogue')
   check(doc.xpath('//nav[@class="jump-links"]/a/@href')==['#services','#booking-facts','#faq'],'guide shortcuts')
   check(doc.xpath('//section[@class="hero"]//img/@fetchpriority')==['high'],'priority hero')
   check(guide[lang]['title'] in ' '.join(doc.xpath('//h1//text()')),'guide topic visible in h1')
   image=BASE+'/preview-assets/industry-'+guide['image']+'-v8.webp'
   check(doc.xpath('//meta[@property="og:image"]/@content')==[image],'industry share image')
   check(doc.xpath('//meta[@name="twitter:image"]/@content')==[image],'industry Twitter image')
   check(page.get('primaryImageOfPage',{}).get('contentUrl')==image,'industry schema image')
   check((DOCS/urlsplit(image).path.strip('/')).is_file(),'industry image exists')
   check(len(doc.xpath('//*[@id="customer"]//li'))==3,'customer steps')
   check(len(doc.xpath('//*[@id="merchant"]//li'))==3,'merchant steps')
   check(len(doc.xpath('//*[@id="challenges"]//article'))==4,'four industry pains')
   faq=next(x for x in graph if x['@type']=='FAQPage');visible=doc.xpath('//*[@id="faq"]')[0].text_content()
   check(page['hasPart']=={'@id':faq['@id']} and faq['isPartOf']=={'@id':page['@id']},'FAQ references guide')
   for q in faq['mainEntity']:
    check(q['name'] in visible and q['acceptedAnswer']['text'] in visible,'FAQ matches visible copy')
   check(len(visible)>160,'substantial specific FAQ')
  else:
   listing=next(x for x in graph if x['@id']==page['mainEntity']['@id'])
   directory=next(x for x in graph if x['@id']==page['mentions']['@id'])
   check(doc.xpath('//nav[@class="jump-links"]/a/@href')==['#guides','#who','#booking-facts','#capacity'],'directory shortcuts')
   check(listing['@id']==url+'#guides' and directory['@id']==url+'#who','directory and guide IDs')
   check(doc.xpath('//*[@id="who"]/*/@data-lang')==[lang],'correct catalogue language')
   groups=doc.xpath('//*[@id="who"]//details')
   check(directory['numberOfItems']==len(groups)==12,'all 12 industry groups in structured data')
   check([(x['position'],x['name'],x['description'],x['url']) for x in directory['itemListElement']]==
         [(i,x.xpath('./summary//b')[0].text_content(),x.xpath('.//*[@class="industry-context"]')[0].text_content(),
           url+'#'+x.get('id')) for i,x in enumerate(groups,1)],'catalogue matches visible industry examples')
   check({(x.get('id'),a) for x in groups for a in x.xpath('./a[@class="catalogue-guide"]/@href')}==
         {('industry-'+GUIDE_GROUPS[g['slug']],route(lang,g['slug'])) for g in GUIDES},'catalogue to guide links')
   cards=doc.xpath('//a[@class="hub-card"]')
   check(page['mainEntity']=={'@id':listing['@id']} and listing['numberOfItems']==len(cards),
         'hub references its guide list')
   check([(x['position'],x['name'],x['url']) for x in listing['itemListElement']]==
         [(i,x.xpath('.//h2')[0].text_content().strip(),BASE+x.get('href'))
          for i,x in enumerate(cards,1)],'hub list matches visible guide cards')
   check(len(doc.xpath('//*[@id="who"]//details'))==12,'preserved twelve industry groups')
   check(len(doc.xpath('//*[@id="who"]//li'))==122,'preserved 122 service examples')
  check('/Users/' not in raw and '127.0.0.1' not in raw,'no local references')
check(len(titles)==len(set(titles))==len(UI)*(len(GUIDES)+1),'unique titles')
check(len(descriptions)==len(set(descriptions))==len(UI)*(len(GUIDES)+1),'unique descriptions')
print(f'{checks} checks passed across {len(UI)*len(GUIDES)} guides, {len(UI)} hubs and homepage links')
