"""Offline consistency checks for appointment pricing, forms and service examples."""
from pathlib import Path
import json
import sys
from lxml import html, etree

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from merchant.build import BASE, COPY, DOCS, LOCALES, RECIPES, offer
from industry_guides.scope import INDUSTRY_IDS
from industry_guides.content import GUIDES


def body(path):
    return html.parse(str(DOCS / path / 'index.html'))


def app(doc):
    ld, = doc.xpath('//script[@type="application/ld+json"]/text()')
    return next(n for n in json.loads(ld)['@graph'] if n.get('name') == 'BookingYou'
                and n['@type'] == 'SoftwareApplication')


def check(flag, where):
    if not flag:
        raise ValueError(where)


def check_locales():
    sitemap = set(etree.parse(str(DOCS / 'sitemap.xml')).xpath('//*[local-name()="loc"]/text()'))
    summary = (DOCS / 'llms.txt').read_text()
    email = dict(zh='電郵', ja='メールアドレス', en='email', ko='이메일', ms='e-mel',
                 vi='email', th='อีเมล', **{'zh-CN': '邮箱'})
    for code, locale in LOCALES.items():
        path, c = locale['path'], COPY[code]
        root = body(path)
        prices = body(path + 'pricing/')
        url = BASE + path + 'pricing/'
        check(url in sitemap and f'({url})' in summary, url)
        check(prices.xpath('//html/@lang') == [locale['language']], url)
        check(prices.xpath('//header//nav/a/@href') ==
              ['/' + loc['path'] + 'pricing/' for loc in LOCALES.values()], url)
        check(app(prices)['@id'] == app(root)['@id'] == BASE + '#app', url)
        check(app(prices)['offers'] == app(root)['offers'] == offer(code), url)
        check(prices.xpath('//*[@id="basic"]//h2/text()') == [c['badge']], url)
        check(prices.xpath('//*[@class="numbers"]//strong/text()') ==
              ['0円' if code == 'ja' else 'US$0', '0%'], url)
        check(root.xpath('//*[@data-price-guide]/@href') == ['/' + path + 'pricing/'], url)
        check(c['contactBody'] in root.xpath('//*[@id="web-booking"]')[0].text_content(), url)
        for name in ('qr-booking/', 'about/', 'industries/'):
            check('/' + path + 'pricing/' in body(path + name).xpath('//a/@href'), path + name)
        for guide in GUIDES:
            guide_path = path + 'industries/' + guide['slug'] + '/'
            doc = body(guide_path)
            check(email[code] in doc.xpath('//main')[0].text_content(), guide_path)
            check('/' + path + 'pricing/' in doc.xpath('//a/@href'), guide_path)
        for key in ['summary', 'core', 'example', 'pro', 'pay', 'webRule', 'appRule', 'limits']:
            check(c[key] in prices.xpath('//main')[0].text_content(), code + '/' + key)
        hub = body(path + 'industries/')
        check(hub.xpath('//*[@id="capacity"]//input/@value') == ['6', '4', '2'], path)
        check(len(hub.xpath('//a[@href="#capacity"]')) == 4, path)
        for key in INDUSTRY_IDS:
            sample, = hub.xpath('//*[@id=$id]/*[@class="setup-example"]', id='industry-' + key)
            check(RECIPES[code][key] in sample.text_content(), path + key)
    print(f'Checked {len(LOCALES)} pricing pages, {len(LOCALES)*len(INDUSTRY_IDS)} setup examples'
          f' and {len(LOCALES)*len(GUIDES)} industry instructions.')


if __name__ == '__main__':
    check_locales()
