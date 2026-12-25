"""Generate the merchant QR tutorial with shareable, language-specific URLs."""
import hashlib
import json
from html import escape as esc
from pathlib import Path

from PIL import Image
from app_suite.content import PAGES
from booking_guide.copy import COPY
from industry_guides.build import UI
from landing.analytics import inject_analytics
from landing.localization import LOCALES
from seo import BASE

HERE = Path(__file__).parent
DOCS = HERE.parents[1]
RATIOS = ('3:4', '1:1', '9:16')
PATH = 'qr-booking/'


def guide(code, css):
    lang, c, ui = LOCALES[code], COPY[code], UI[code]
    description = c.description or c.summary
    home = '/' + lang['path']
    url = BASE + lang['path'] + PATH
    title = c.title + ' | BookingYou'
    heading = esc(c.title)
    for phrase in ('QRコード', 'QR Code'):
        heading = heading.replace(phrase, f'<span class="term">{phrase}</span>')
    screenshot = 'assets/webbook/' + lang['source'] + '-1.jpg'
    with Image.open(DOCS / screenshot) as image:
        width, height = image.size
    alternates = {item['language']: BASE + item['path'] + PATH for item in LOCALES.values()}
    alternates['x-default'] = BASE + PATH
    links = ''.join(f'<link rel="alternate" hreflang="{key}" href="{link}">' for key, link in alternates.items())
    choices = ''.join(
        f"""<a lang="{entry['language']}" hreflang="{entry['language']}" href="/{entry['path']}{PATH}"
        {'aria-current="page"' if code == key else ''}>{esc(entry['name'])}</a>"""
        for key, entry in LOCALES.items()
    )
    schema = [
        {'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': title,
         'description': description, 'inLanguage': lang['language'], 'about': {'@id': BASE + '#app'},
         'isPartOf': {'@id': BASE + '#website'}, 'publisher': {'@id': BASE + '#organization'},
         'breadcrumb': {'@id': url + '#breadcrumb'}, 'hasPart': {'@id': url + '#faq'},
         'primaryImageOfPage': {'@type': 'ImageObject', 'contentUrl': BASE + screenshot,
                                'width': width, 'height': height, 'caption': c.caption}},
        {'@type': 'BreadcrumbList', '@id': url + '#breadcrumb', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'BookingYou', 'item': BASE + lang['path']},
            {'@type': 'ListItem', 'position': 2, 'name': c.label, 'item': url}]},
        {'@type': 'FAQPage', '@id': url + '#faq', 'url': url + '#faq', 'inLanguage': lang['language'],
         'isPartOf': {'@id': url + '#webpage'}, 'mainEntity': [
             {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}}
             for q, a in c.questions]},
    ]
    graph = json.dumps({'@context': 'https://schema.org', '@graph': schema}, ensure_ascii=False).replace('<', '\\u003c')
    steps = ''.join(f'<li>{esc(step)}</li>' for step in c.steps)
    formats = ''.join(
        f'<div><dt><span aria-hidden="true"></span>{ratio}</dt><dd>{esc(use)}</dd></div>'
        for ratio, use in zip(RATIOS, c.uses, strict=True)
    )
    faq = ''.join(f'<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in c.questions)
    next_links = ''.join(
        f'<a href="{home}{path}">{esc(label)} <span aria-hidden="true">→</span></a>'
        for label, path in zip(c.next_links, ('#web-booking', 'industries/', 'pricing/', '#download'), strict=True)
    )
    return inject_analytics(f'''<!doctype html>
<html lang="{lang['language']}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(description)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="{url}">{links}
<link rel="icon" href="/assets/logo.png"><link rel="stylesheet" href="/assets/{css}">
<meta property="og:type" content="website"><meta property="og:site_name" content="BookingYou">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(description)}">
<meta property="og:locale" content="{lang['og']}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}{screenshot}"><meta property="og:image:alt" content="{esc(c.caption)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{BASE}{screenshot}">
<meta name="twitter:image:alt" content="{esc(c.caption)}">
<script type="application/ld+json">{graph}</script>
</head>
<body>
<a class="skip" href="#main">{esc(ui['skip'])}</a>
<header><div class="wrap bar">
  <a href="{home}" class="brand"><img src="/assets/logo.png" width="40" height="38" alt="">Booking<em>You</em></a>
  <details><summary>{esc(lang['name'])}</summary><nav aria-label="Languages">{choices}</nav></details>
</div></header>
<main id="main" class="wrap">
  <nav class="trail" aria-label="{esc(c.label)}"><a href="{home}">BookingYou</a> <span aria-hidden="true">/</span> <span aria-current="page">{esc(c.label)}</span></nav>
  <div class="intro">
    <div><h1>{heading}</h1><p class="lead">{esc(c.summary)}</p>
      <section id="setup"><h2>{esc(c.setup)}</h2><ol>{steps}</ol></section>
    </div>
    <figure><img src="/{screenshot}" alt="{esc(c.caption)}" width="{width}" height="{height}" fetchpriority="high">
      <figcaption>{esc(c.caption)}</figcaption></figure>
  </div>
  <section id="formats"><h2>{esc(c.formats)}</h2><dl>{formats}</dl></section>
  <section id="faq"><h2>FAQ</h2>{faq}</section>
  <nav class="next" aria-label="BookingYou">{next_links}</nav>
</main>
<footer><div class="wrap"><a href="{home}about/">{esc(ui['about'])}</a><a href="{PAGES[lang['source']]}">BOOKING-POS</a>
<a href="/privacy/">{esc(ui['privacy'])}</a><a href="/terms/">{esc(ui['terms'])}</a><a href="mailto:contact@bookingyou.app">contact@bookingyou.app</a></div></footer>
</body></html>''')


def build():
    if set(COPY) != set(LOCALES):
        raise ValueError('QR guide copy must cover each homepage locale')
    style = (HERE / 'guide.css').read_bytes()
    css = 'qr-booking-' + hashlib.sha256(style).hexdigest()[:12] + '.css'
    (DOCS / 'assets' / css).write_bytes(style)
    for code, locale in LOCALES.items():
        folder = DOCS / locale['path'] / PATH
        folder.mkdir(exist_ok=True)
        (folder / 'index.html').write_text(guide(code, css), encoding='utf-8')
    print(f'Built {len(COPY)} QR booking guides')
