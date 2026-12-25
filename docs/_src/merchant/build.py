"""Price and product-fit information rendered for visitors and search alike."""
from pathlib import Path
from html import escape as esc
import hashlib
import json

from app_suite.content import PAGES
from booking_guide.copy import COPY as QR
from industry_guides.scope import COPY as SCOPE, INDUSTRY_IDS
from landing.analytics import inject_analytics
from landing.localization import LOCALES
from seo import BASE, content_date

HERE = Path(__file__).resolve().parent
DOCS = HERE.parents[1]
REVIEW = "2026-12-18"
COPY = json.loads((HERE / 'copy.json').read_text())
RECIPES = json.loads((HERE / 'examples.json').read_text())
STORES = ['https://apps.apple.com/app/id6782119326',
          'https://play.google.com/store/apps/details?id=com.bookingyou.app']


def offer(code):
    return {'@type': 'Offer', 'name': COPY[code]['badge'], 'price': 0,
            'priceCurrency': 'JPY' if code == 'ja' else 'USD',
            'url': BASE + LOCALES[code]['path'] + 'pricing/'}


def metadata(code, title, description):
    locale = LOCALES[code]
    root = BASE + locale['path']
    url = root + 'pricing/'
    graph = [
        {'@type': 'WebPage', '@id': url+'#webpage', 'url': url, 'name': title,
         'inLanguage': locale['language'], 'description': description, 'dateModified': content_date(locale['source'], 'pricing/'),
         'isPartOf': {'@id': BASE+'#website'}, 'mainEntity': {'@id': BASE+'#app'},
         'publisher': {'@id': BASE+'#organization'}, 'breadcrumb': {'@id': url+'#breadcrumb'},
         'relatedLink': [root+'industries/', root+'qr-booking/']},
        {'@type': 'BreadcrumbList', '@id': url+'#breadcrumb', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'BookingYou', 'item': root},
            {'@type': 'ListItem', 'position': 2, 'name': SCOPE[code]['facts'][0][0], 'item': url}]},
        {'@type': 'SoftwareApplication', '@id': BASE+'#app', 'name': 'BookingYou', 'url': BASE,
         'applicationCategory': 'BusinessApplication', 'operatingSystem': ['iOS','iPadOS','Android'],
         'image': BASE+'apps/assets/bookingyou-icon.png', 'description': description,
         'isAccessibleForFree': True, 'offers': offer(code), 'publisher': {'@id': BASE+'#organization'},
         'downloadUrl': STORES},
    ]
    return json.dumps({'@context':'https://schema.org', '@graph': graph},ensure_ascii=False).replace('<','\\u003c')


def pricing(code, stylesheet):
    from industry_guides.build import UI
    loc, ui, qr = LOCALES[code], UI[code], QR[code]
    c = {k:esc(v) for k,v in COPY[code].items()}
    home = '/' + loc['path']
    url = BASE + loc['path'] + 'pricing/'
    alt = ''.join(f'<link rel="alternate" hreflang="{l["language"]}" href="{BASE}{l["path"]}pricing/">' for l in LOCALES.values())
    choices = ''.join(f'<a lang="{l["language"]}" hreflang="{l["language"]}" href="/{l["path"]}pricing/"'
                      + (' aria-current="page"' if k == code else '') + f'>{esc(l["name"])}</a>' for k,l in LOCALES.items())
    rows = ''.join(f'<tr><th scope="row">{c[k]}</th><td>{c[w]}</td><td>{c[a]}</td></tr>'
                   for k,w,a in [('entry','webStart','appStart'),('confirmation','webRule','appRule'),
                                 ('after','webAfter','appAfter')])
    heading = c['heading']
    if code in {'zh','zh-CN','ko','ja'}:
        heading = heading.replace('BookingYou ', '<span class="wordmark">BookingYou</span> ', 1)
    cost = '0円' if code == 'ja' else 'US$0'
    description = COPY[code].get('description', COPY[code]['summary'])
    graph = metadata(code, COPY[code]['heading'], description)
    return inject_analytics(f'''<!doctype html>
<html lang="{loc['language']}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{c['heading']}</title><meta name="description" content="{esc(description)}">
<meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="{url}">
{alt}<link rel="alternate" hreflang="x-default" href="{BASE}pricing/">
<link rel="icon" href="/assets/logo.png"><link rel="stylesheet" href="/assets/{stylesheet}">
<meta property="og:type" content="website"><meta property="og:site_name" content="BookingYou">
<meta property="og:url" content="{url}"><meta property="og:locale" content="{loc['og']}">
<meta property="og:title" content="{c['heading']}"><meta property="og:description" content="{esc(description)}">
<meta property="og:image" content="{BASE}apps/assets/bookingyou-icon.png"><meta property="og:image:alt" content="BookingYou">
<meta name="twitter:card" content="summary"><meta name="twitter:title" content="{c['heading']}">
<meta name="twitter:description" content="{esc(description)}"><meta name="twitter:image" content="{BASE}apps/assets/bookingyou-icon.png">
<script type="application/ld+json">{graph}</script></head><body>
<a class="skip" href="#main">{esc(ui['skip'])}</a>
<header><div class="wrap bar"><a class="brand" href="{home}"><img src="/assets/logo.png" width="40" height="38" alt="">Booking<em>You</em></a>
<details><summary>{esc(loc['name'])}</summary><nav aria-label="Languages">{choices}</nav></details></div></header>
<main class="wrap" id="main">
<nav class="trail" aria-label="BookingYou"><a href="{home}">BookingYou</a><span aria-hidden="true">/</span><span aria-current="page">{esc(SCOPE[code]['facts'][0][0])}</span></nav>
<div class="price-hero">
<div><h1>{heading}</h1><p class="lead">{c['summary']}</p>
<a class="start" href="{home}#download">{esc(ui['start'])} <span aria-hidden="true">→</span></a></div>
<section class="price-card" id="basic"><div class="plan-top"><img src="/apps/assets/bookingyou-icon.png" width="46" height="46" alt=""><h2>{c['badge']}</h2></div>
<div class="numbers"><div><span>{c['monthly']}</span><strong>{cost}</strong></div><div><span>{c['commission']}</span><strong>0%</strong></div></div>
<h3>{c['exampleTitle']}</h3><p>{c['example']}</p></section></div>
<section id="included" class="inclusions"><div><h2>{c['included']}</h2><p>{c['core']}</p>
<a href="{home}qr-booking/">{esc(qr.label)} →</a></div>
<div><h2>{c['termsTitle']}</h2><p>{c['pay']}</p><p>{c['pro']}</p>
<a href="{PAGES[loc['source']]}#pricing">BOOKING-POS →</a></div></section>
<section id="compare"><h2 id="channel-title">{c['channels']}</h2>
<table aria-labelledby="channel-title"><thead><tr><td></td><th scope="col">{c['web']}</th><th scope="col">{c['app']}</th></tr></thead>
<tbody>{rows}</tbody></table>
<p class="tutorial"><a href="{home}#web-booking">{esc(SCOPE[code]['web'])} →</a></p></section>
<section id="limits"><h2>{c['limitsTitle']}</h2><p>{c['limits']}</p>
<a href="{home}industries/#capacity">{c['capacityLink']} →</a></section>
<nav class="next" aria-label="BookingYou"><a href="{home}industries/#who">{c['learn']} →</a><a href="{home}#download">{esc(qr.next_links[3])} →</a></nav>
</main>
<footer><div class="wrap"><span>{c['updated']} <time datetime="{REVIEW}">{REVIEW}</time></span>
<a href="{home}about/">{esc(ui['about'])}</a><a href="/privacy/">{esc(ui['privacy'])}</a>
<a href="/terms/">{esc(ui['terms'])}</a><a href="mailto:contact@bookingyou.app">contact@bookingyou.app</a></div></footer></body></html>''')


def setup_example(card, code, industry):
    from lxml import html
    item = html.Element('div', {'class': 'setup-example'})
    label = html.Element('strong')
    label.text = COPY[code]['exampleLabel']
    label.tail = RECIPES[code][industry]
    item.append(label)
    if industry in {'fitness-sports', 'food-workshops', 'travel-venues'}:
        link = html.Element('a', href='#capacity')
        link.text = COPY[code]['capacityLink'] + ' →'
        item.append(link)
    card.insert(1, item)


def capacity(code, script):
    c = {k:esc(v) for k,v in COPY[code].items()}
    labels = [('capacityTotal',1,6), ('capacityTaken',0,4), ('capacityAsk',1,2)]
    inputs = ''.join(f'<label>{c[key]}<input type="number" min="{lo}" step="1" inputmode="numeric" required value="{initial}"></label>'
                     for key,lo,initial in labels)
    return f'''<section class="section" id="capacity"><div class="wrap">
<div><h2>{c['capacityHeading']}</h2><p>{c['limits']}</p><p class="calc-note">{c['capacityNote']}</p></div>
<div hidden class="calc" data-calc data-left="{c['capacityLeft']}" data-yes="{c['capacityYes']}" data-no="{c['capacityNo']}" data-invalid="{c['capacityInvalid']}">
<div class="calc-inputs">{inputs}</div>
<div class="calc-answer" role="status" aria-live="polite" aria-atomic="true"><strong></strong><span></span></div></div>
</div></section><script defer src="/assets/{script}"></script>'''


def asset(prefix, data, extension):
    name = f'{prefix}-{hashlib.sha256(data).hexdigest()[:12]}.{extension}'
    (DOCS / 'assets' / name).write_bytes(data)
    return name


def build():
    if not (COPY.keys() == RECIPES.keys() == LOCALES.keys()):
        raise ValueError('Missing merchant locale')
    style = (HERE.parent/'booking_guide/guide.css').read_bytes() + b'\n' + (HERE/'pricing.css').read_bytes()
    sheet = asset('pricing', style, 'css')
    for code,loc in LOCALES.items():
        if set(RECIPES[code]) != set(INDUSTRY_IDS):
            raise ValueError(f'Incomplete setup examples for {code}')
        path = DOCS / loc['path'] / 'pricing'
        path.mkdir(exist_ok=True)
        (path/'index.html').write_text(pricing(code,sheet),encoding='utf-8')
    print(f'Built {len(COPY)} BookingYou pricing pages')
