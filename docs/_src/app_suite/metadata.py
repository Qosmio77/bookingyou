"""Structured data for the public app comparison, based on its visible content."""
import json

from app_suite.content import FRAMES, PAGES, PLANS

OG_LOCALES = {
    'zh-HK': 'zh_HK', 'zh-TW': 'zh_TW', 'zh-CN': 'zh_CN', 'en': 'en_US', 'ja': 'ja_JP',
    'ko': 'ko_KR', 'es': 'es_ES', 'fr': 'fr_FR', 'de': 'de_DE', 'pt': 'pt_BR',
    'it': 'it_IT', 'ms': 'ms_MY', 'th': 'th_TH', 'vi': 'vi_VN', 'id': 'id_ID',
}


def subscription_prices(ui, url):
    """The published USD amounts are US storefront references, not checkout links."""
    for name, monthly, annual, *_ in PLANS:
        for period, amount, term in (('monthly', monthly, 'P1M'), ('annual', annual, 'P1Y')):
            yield {
                '@type': 'Offer', 'name': f'{name} · {ui[period]}',
                'priceCurrency': 'USD', 'price': amount, 'url': url + '#pricing',
                'description': ui['price_note'],
                'priceSpecification': {
                    '@type': 'UnitPriceSpecification', 'priceCurrency': 'USD',
                    'price': amount, 'billingDuration': term,
                },
            }


def page_data(*, base, assets, locale, model, home, pos_media):
    """Language-specific pages share stable site and application identities."""
    ui = model['ui']
    url = base + PAGES[locale]
    publisher = {'@id': base + '/#organization'}
    booking = {'@id': base + '/#app'}
    pos = {'@id': base + '/apps/#booking-pos'}
    faq = {'@id': url + '#faq'}
    breadcrumb = {'@id': url + '#breadcrumb'}
    page = {'@id': url + '#webpage'}
    graph = [
        {
            '@type': 'WebPage', **page, 'url': url, 'name': ui['title'],
            'description': ui['description'], 'inLanguage': locale,
            'isPartOf': {'@id': base + '/#website'}, 'publisher': publisher,
            'about': [booking, pos], 'hasPart': faq, 'breadcrumb': breadcrumb,
        },
        {
            '@type': 'BreadcrumbList', **breadcrumb, 'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': 'BookingYou', 'item': base + home},
                {'@type': 'ListItem', 'position': 2, 'name': ui['series'], 'item': url},
            ],
        },
        {
            '@type': 'SoftwareApplication', **booking, 'name': 'BookingYou', 'url': base + '/',
            'applicationCategory': 'BusinessApplication', 'operatingSystem': ['iOS', 'iPadOS', 'Android'],
            'image': base + assets + '/bookingyou-icon.png', 'description': ui['booking_intro'],
            'featureList': ui['booking_facts'], 'publisher': publisher, 'isAccessibleForFree': True,
            'offers': {'@type': 'Offer', 'name': ui['booking_facts'][1], 'price': 0,
                       'priceCurrency': 'JPY' if home == '/ja/' else 'USD', 'url': base + home + 'pricing/'},
        },
        {
            '@type': 'SoftwareApplication', **pos, 'name': 'BOOKING-POS', 'url': url + '#booking-pos',
            'applicationCategory': 'BusinessApplication', 'operatingSystem': ['iOS', 'iPadOS', 'Android'],
            'image': base + assets + '/app-icon-1024.png', 'description': ui['pos_intro'],
            'screenshot': f'{base}{assets}/ipad-13-{pos_media}/{FRAMES["checkout"][0]}',
            'featureList': [module[0] for module in model['modules']], 'inLanguage': list(PAGES),
            'publisher': publisher, 'offers': list(subscription_prices(ui, url)),
        },
        {
            '@type': 'FAQPage', **faq, 'url': faq['@id'], 'inLanguage': locale, 'isPartOf': page,
            'mainEntity': [
                {'@type': 'Question', 'name': question,
                 'acceptedAnswer': {'@type': 'Answer', 'text': answer}}
                for question, answer in model['faq']
            ],
        },
    ]
    # JSON is embedded in a raw HTML script element, even when the copy contains markup.
    return json.dumps({'@context': 'https://schema.org', '@graph': graph},
                      ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
