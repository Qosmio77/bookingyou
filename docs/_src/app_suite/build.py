"""Generate the multilingual app series and link to it from BookingYou."""
from decimal import Decimal
from html import escape
import json
from pathlib import Path
import re
from string import Template
from xml.etree import ElementTree as ET

from PIL import Image

from landing.analytics import inject_analytics
from app_suite.metadata import OG_LOCALES, page_data
from app_suite.content import COPY, FAQ, FRAMES, INDUSTRIES, LANGUAGES, LEGAL, MODULES, PAGES, PLANS, PLATFORMS

HERE = Path(__file__).resolve().parent
DOCS = HERE.parents[1]
BASE = 'https://bookingyou.app'
ASSETS = '/apps/assets'
EDITORIAL_DATE = '2026-12-18'  # Last shared product content change, independent of rebuilds.

PARENT_PAGES = {
    '': ('應用系列', 'zh-HK'), 'en': ('Our apps', 'en'), 'zh-cn': ('应用系列', 'zh-CN'),
    'ja': ('関連アプリ', 'ja'), 'ko': ('관련 앱', 'ko'), 'ms': ('Aplikasi kami', 'ms'),
    'th': ('แอปของเรา', 'th'), 'vi': ('Ứng dụng', 'vi'),
}
BOOKING_HOMES = {locale: f'/{folder}/' if folder else '/' for folder, (_, locale) in PARENT_PAGES.items()}
NATIVE_NAMES = dict(LANGUAGES)
LOCALE_MENU = re.compile(r'<a href="[^"]+" data-app-suite-link>[^<]+</a>')
HOME_APPS = re.compile(r'<section\b[^>]*\bid="app-series"[^>]*>.*?</section>\n?', re.S)
HOME_INDUSTRIES = re.compile(r'<section\b[^>]*\bid="industries-overview"[^>]*>')
HOME_APPS_STYLE = '<link rel="stylesheet" href="/apps/home.css">'


def source_copy(locale):
    index = 0 if locale == 'zh-HK' else 1
    return {
        'ui': {key: value for key, value in COPY[locale].items() if key != 'home'},
        'frames': [frame[index + 1] for frame in FRAMES.values()],
        'modules': [module[index + 1] for module in MODULES],
        'plans': [plan[index + 3] for plan in PLANS],
        'platforms': [platform[index + 2] for platform in PLATFORMS],
        'industries': [industry[index] for industry in INDUSTRIES],
        'faq': [entry[index] for entry in FAQ],
    }


def validate_translation(reference, translated, path):
    if isinstance(reference, dict):
        if not isinstance(translated, dict) or reference.keys() != translated.keys():
            raise ValueError(f'Incorrect keys at {path}')
        for key, value in reference.items():
            validate_translation(value, translated[key], f'{path}.{key}')
    elif isinstance(reference, (tuple, list)):
        if not isinstance(translated, (tuple, list)) or len(reference) != len(translated):
            raise ValueError(f'Incorrect item count at {path}')
        for index, (value, item) in enumerate(zip(reference, translated, strict=True)):
            validate_translation(value, item, f'{path}[{index}]')
    elif not isinstance(translated, str) or (reference and not translated.strip()):
        raise ValueError(f'Missing translation at {path}')


def translations(locale):
    if locale in COPY:
        return source_copy(locale)
    path = HERE / 'locales' / f'{locale}.json'
    data = json.loads(path.read_text(encoding='utf-8'))
    validate_translation(source_copy('en'), data, locale)
    return data


def image_locale(locale, supported):
    if locale in supported:
        return locale
    return 'zh-HK' if locale in ('zh-TW', 'zh-CN') else 'en'


def lang_link(code, current, label=None):
    name = escape(NATIVE_NAMES[code])
    active = ' aria-current="page"' if code == current else ''
    return (f'<a href="{PAGES[code]}" lang="{code}" hreflang="{code}" aria-label="{name}" data-lang-link{active}>'
            f'{label or name}</a>')


def items(values):
    return ''.join(f'<li>{escape(text)}</li>' for text in values)


def screenshot(locale, device, scene, alt, *, lazy=False, attrs=''):
    folder = 'ipad-13' if device == 'ipad' else 'iphone-69'
    width, height = (2752, 2064) if device == 'ipad' else (1320, 2868)
    path = f'{ASSETS}/{folder}-{locale}/{FRAMES[scene][0]}'
    loading = 'loading="lazy"' if lazy else 'fetchpriority="high"' if device == 'ipad' else ''
    return (f'<img src="{path}" alt="{escape(alt)}" width="{width}" height="{height}" '
            f'decoding="async" {loading} {attrs}>')


def build_icon_previews():
    """Serve the 30–56 px UI icons at up to 3× density. Keep original files for sharing."""
    folder = DOCS / ASSETS.strip('/')
    for name, source in (('bookingyou-icon', 'bookingyou-icon.png'), ('app-icon', 'app-icon-1024.png')):
        with Image.open(folder / source) as icon:
            icon.resize((168, 168), Image.Resampling.LANCZOS).save(folder / f'{name}-168.png', optimize=True)


def compare_prices(locale):
    """Make both billing terms comparable and readable even with scripting disabled."""
    def price(amount):
        value = format(amount, '.2f')
        label = value.replace('.', ',') if locale in {'de', 'es', 'fr', 'id', 'it', 'pt', 'vi'} else value
        return f'<td><data value="{value}">{label}</data></td>'

    rows = []
    for name, monthly, annual, *_ in PLANS:
        month, year = Decimal(monthly), Decimal(annual)
        rows.append(f'<tr><th scope="row">{escape(name)}</th>'
                    f'{price(month)}{price(year)}{price(12 * month - year)}</tr>')
    return ''.join(rows)


def localized_page(locale):
    model = translations(locale)
    raw = model['ui']
    hero_separator = '' if locale.startswith(('zh-', 'ja')) else ' '
    pos_media = image_locale(locale, ('zh-HK', 'en'))
    booking_media = image_locale(locale, BOOKING_HOMES)
    home_locale = locale if locale in BOOKING_HOMES else 'zh-HK' if locale == 'zh-TW' else 'en'
    home = BOOKING_HOMES[home_locale]
    guide_language = (f' <span lang="{home_locale}">({escape(NATIVE_NAMES[home_locale])})</span>'
                      if locale != home_locale else '')
    labels = dict(zip(FRAMES, model['frames'], strict=True))
    t = {key: escape(value) for key, value in raw.items() if isinstance(value, str)}

    def media_note(media_locale):
        return (f'{t["sample"]} {t["media_note"]} · '
                f'<span lang="{media_locale}">{escape(NATIVE_NAMES[media_locale])}</span>')
    navigation = zip(('products', 'download', 'pricing', 'faq'), raw['nav'], strict=True)
    nav_html = ''.join(f'<a href="#{identifier}">{escape(label)}</a>' for identifier, label in navigation)
    locale_html = lang_link('zh-HK', locale, '繁中') + lang_link('en', locale, 'EN')
    all_locale_html = ''.join(lang_link(code, locale) for code, _ in LANGUAGES)
    device_html = ''.join(
        f'<button type="button" class="hardware {device}" data-zoom aria-label="{t["zoom"]}: {label}"'
        + (' hidden' if device == 'iphone' else '') + '>'
        + screenshot(pos_media, device, 'checkout', f'{label} · {labels["checkout"]}',
                     lazy=device == 'iphone', attrs=f'data-screen="{device}"')
        + '</button>'
        for device, label in (('ipad', 'iPad'), ('iphone', 'iPhone'))
    )
    web_base = f'/assets/webbook/{booking_media}'
    book_html = ''.join(
        f'<button class="booking-screen" type="button" data-zoom aria-label="{t["zoom"]}">'
        f'<img src="{web_base}-{number}.jpg" alt="{t["booking_preview"]}" width="640" height="{height}" loading="lazy" decoding="async"></button>'
        for number, height in ((1, 823), (2, 706 if booking_media in ('en', 'ms', 'vi') else 674))
    )
    scenes_html = ''.join(
        f'<button type="button" data-scene="{key}" data-file="{frame[0]}" data-alt="{escape(labels[key])}"'
        f' aria-pressed="{str(key == "checkout").lower()}">{escape(label)}</button>'
        for (key, frame), label in zip(FRAMES.items(), raw['scene_tabs'], strict=True)
    )

    workflow_html = ''.join(
        f'<li><span>{escape(app)}</span><strong>{escape(action)}</strong></li>'
        for action, app in raw['workflow']
    )
    platforms_html = []
    for (name, compatibility, *_), localized in zip(PLATFORMS, model['platforms'], strict=True):
        access, description, state = map(escape, localized)
        platforms_html.append(
            f'<article class="platform"><header><h3>{name}</h3><p class="compat">{compatibility}</p></header>'
            f'<p class="access">{access}</p><div><p>{description}</p><p class="platform-state">{state}</p></div></article>'
        )
    jump_scenes = {'checkout': 'checkout', 'orders': 'delivery', 'accounting': 'pnl', 'security': 'dashboard'}
    modules_html = []
    for (identifier, *_), localized in zip(MODULES, model['modules'], strict=True):
        title, summary, detail = map(escape, localized)
        scene = jump_scenes.get(identifier)
        jump = (f'<a class="inline-link" href="#preview" data-jump-scene="{scene}">'
                f'{t["preview_cta"]} <span aria-hidden="true">↗</span></a>') if scene else ''
        modules_html.append(f'<article class="module {identifier}"><h3>{title}</h3><p>{summary}</p>'
                            f'<details><summary>{t["details"]}</summary><p>{detail}</p></details>{jump}</article>')

    industry_controls, industry_panels = [], []
    for index, localized in enumerate(model['industries']):
        name, description, tools = map(escape, localized)
        industry_controls.append(
            f'<button type="button" data-industry="{index}" aria-controls="industry-{index}"'
            f' aria-pressed="{str(index == 0).lower()}">{name}</button>'
        )
        hidden = ' hidden' if index else ''
        industry_panels.append(
            f'<article id="industry-{index}" data-industry-panel{hidden}>'
            f'<h3>{name}</h3><p>{description}</p><p class="industry-tools">{tools}</p></article>'
        )
    plans_html = []
    for (name, monthly, annual, *_), localized in zip(PLANS, model['plans'], strict=True):
        subtitle, audience, unlock = map(escape, localized)
        subhead = f'<span class="plan-subtitle">{subtitle}</span>' if subtitle else ''
        plans_html.append(
            f'<article class="plan"><h4>{name}{subhead}</h4><p class="plan-audience">{audience}</p>'
            f'<p class="plan-price"><strong>US$<data value="{monthly}" data-month="{monthly}" data-year="{annual}">{monthly}</data></strong>'
            f'<span data-period data-month-label="{t["month"]}" data-year-label="{t["year"]}">{t["month"]}</span></p>'
            f'<p>{unlock}</p></article>'
        )
    faq_html = ''.join(
        f'<details><summary>{escape(question)}</summary><p>{escape(answer)}</p></details>'
        for question, answer in model['faq']
    )
    alternate = ''.join(
        f'<link rel="alternate" hreflang="{code}" href="{BASE + path}">'
        for code, path in {**PAGES, 'x-default': PAGES['zh-HK']}.items()
    )
    return Template((HERE / 'page.html').read_text(encoding='utf-8')).substitute(
        **t, lang=locale, home=home, pos_media=pos_media, locale_current=escape(NATIVE_NAMES[locale]),
        og_locale=OG_LOCALES[locale], guide_language=guide_language, price_rows=compare_prices(locale),
        structured_data=page_data(base=BASE, assets=ASSETS, locale=locale, model=model, home=home, pos_media=pos_media),
        all_language_links=all_locale_html, pos_note=media_note(pos_media), booking_note=media_note(booking_media), canonical=BASE + PAGES[locale], alternate=alternate,
        social_image=BASE + ASSETS + '/app-icon-1024.png', nav_links=nav_html, language_links=locale_html,
        hero_title=escape(hero_separator.join(raw['hero'])),
        device_images=device_html, booking_preview_images=book_html, scene_tabs_html=scenes_html,
        booking_facts_html=items(raw['booking_facts']), pos_facts_html=items(raw['pos_facts']),
        workflow_html=workflow_html,
        platforms_html=''.join(platforms_html), modules_html=''.join(modules_html),
        pnl_image=screenshot(pos_media, 'ipad', 'pnl', labels['pnl'], lazy=True),
        industry_controls=''.join(industry_controls), industry_panels=''.join(industry_panels),
        languages_html=''.join(f'<li lang="{code}">{escape(name)}</li>' for code, name in LANGUAGES),
        plans_html=''.join(plans_html), faq_html=faq_html, legal_url=LEGAL,
        privacy_url=LEGAL + 'privacy.html', terms_url=LEGAL + 'terms.html'
    )


def homepage_app_section(label, locale):
    ui = translations(locale)['ui']
    copy = {key: escape(ui[key]) for key in (
        'booking_title', 'booking_intro', 'booking_cta', 'pos_title', 'pos_intro', 'pos_cta',
    )}
    return Template((HERE / 'home.html').read_text(encoding='utf-8')).substitute(
        **copy, label=escape(label), booking_link=BOOKING_HOMES[locale] + '#features',
        pos_link=PAGES[locale] + '#booking-pos', assets=ASSETS,
    )


def link_homepages():
    for parent, (label, locale) in PARENT_PAGES.items():
        path = DOCS / parent / 'index.html'
        original = path.read_text(encoding='utf-8')
        link = f'<a href="{PAGES[locale]}" data-app-suite-link>{escape(label)}</a>'
        if 'data-app-suite-link' in original:
            page, count = LOCALE_MENU.subn(link, original)
            if count != 2:
                raise ValueError(f'Expected two product links in {path}')
        else:
            page, count = re.subn(
                r'<nav\b[^>]*\bid="navigation"[^>]*>.*?</nav>',
                lambda match: match[0].removesuffix('</nav>') + link + '</nav>',
                original, count=1, flags=re.S,
            )
            if count != 1 or '<div class="footer-links">' not in page:
                raise ValueError(f'Cannot find homepage navigation in {path}')
            page = page.replace('<div class="footer-links">', '<div class="footer-links">' + link, 1)

        app_section = homepage_app_section(label, locale)
        page, count = HOME_INDUSTRIES.subn(lambda match: app_section + match[0], HOME_APPS.sub('', page), count=1)
        if count != 1:
            raise ValueError(f'Cannot find homepage industry section in {path}')
        if HOME_APPS_STYLE not in page:
            page = page.replace('</head>', HOME_APPS_STYLE + '\n</head>', 1)
        if page != original:
            path.write_text(page, encoding='utf-8')


def extend_sitemap():
    sm = 'http://www.sitemaps.org/schemas/sitemap/0.9'
    xhtml = 'http://www.w3.org/1999/xhtml'
    ET.register_namespace('', sm)
    ET.register_namespace('xhtml', xhtml)
    path = DOCS / 'sitemap.xml'
    tree = ET.parse(path)
    root = tree.getroot()
    urls = {BASE + route for route in PAGES.values()}
    for entry in list(root):
        if entry.findtext(f'{{{sm}}}loc') in urls:
            root.remove(entry)
    for page in PAGES.values():
        entry = ET.SubElement(root, f'{{{sm}}}url')
        ET.SubElement(entry, f'{{{sm}}}loc').text = BASE + page
        ET.SubElement(entry, f'{{{sm}}}lastmod').text = EDITORIAL_DATE
        for code, route in {**PAGES, 'x-default': PAGES['zh-HK']}.items():
            ET.SubElement(entry, f'{{{xhtml}}}link', rel='alternate', hreflang=code, href=BASE + route)
    ET.indent(tree, space='  ')
    tree.write(path, encoding='utf-8', xml_declaration=True)


def build():
    build_icon_previews()
    for locale, route in PAGES.items():
        folder = DOCS / route.strip('/')
        folder.mkdir(parents=True, exist_ok=True)
        (folder / 'index.html').write_text(inject_analytics(localized_page(locale)), encoding='utf-8')
    link_homepages()
    extend_sitemap()
    print(f'Built BookingYou app series in {len(PAGES)} languages.')


if __name__ == '__main__':
    build()
