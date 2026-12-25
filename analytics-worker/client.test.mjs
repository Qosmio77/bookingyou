import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Script } from 'node:vm';
import worker from './worker.mjs';

const source = new URL('../docs/assets/by-events-v1.js', import.meta.url);
const client = new Script(readFileSync(source, 'utf8'), { filename: source.pathname });
const site = 'https://bookingyou.app';
const ios = 'https://apps.apple.com/app/id6782119326';
const android = 'https://play.google.com/store/apps/details?id=com.bookingyou.app';

// Minimal event and intersection harness for the shipped script. No browser or network.
function load(path, { lang = 'en', navigator = {}, hidden = false, section, io = true, transport } = {}) {
  const location = new URL(path, site);
  const requests = [];
  const listeners = new Map();
  let observer;
  const document = {
    documentElement: { lang },
    visibilityState: hidden ? 'hidden' : 'visible',
    querySelector(selector) {
      return section && selector.split(/,\s*/).includes(section) ? { id: section.slice(1) } : null;
    },
    addEventListener(type, handler) { listeners.set(type, handler); },
    removeEventListener(type, handler) {
      if (listeners.get(type) === handler) listeners.delete(type);
    },
  };
  class IntersectionObserver {
    constructor(callback) { this.callback = callback; }
    observe() { observer = this; }
    disconnect() { observer = null; }
  }
  const context = { location, navigator, document, URLSearchParams, fetch(url, options) {
    requests.push({ url, options });
    return transport ? transport() : Promise.resolve();
  } };
  context.window = context;
  if (io) context.IntersectionObserver = IntersectionObserver;
  client.runInNewContext(context);
  const emit = (type, target, extra) => listeners.get(type)?.({ type, target, isTrusted: true, ...extra });
  const activate = (el, extra) => emit(extra?.type || 'click', { closest: () => el }, extra);
  return {
    requests,
    events: () => requests.map(r => JSON.parse(r.options.body)),
    show(visible) {
      document.visibilityState = visible ? 'visible' : 'hidden';
      emit('visibilitychange', document);
    },
    intersect(ratio) {
      observer?.callback([{ isIntersecting: ratio > 0, intersectionRatio: ratio }]);
    },
    link(href, { language = false, ...extra } = {}) {
      const el = new URL(href, location);
      el.tagName = 'A';
      el.hasAttribute = name => name === 'hreflang' && language;
      activate(el, extra);
    },
    button({ billing, pressed = false, service = false, disabled = false } = {}, extra) {
      activate({ tagName: 'BUTTON', disabled, dataset: { billing }, matches(selector) {
        return selector === '.svc' ? service :
          selector === '[data-billing][aria-pressed="false"]' && billing && !pressed;
      } }, extra);
    },
    submit(id, extra) { emit('submit', { id }, extra); },
  };
}

test('pricing documents count one visible view, excluding skip and language navigation', () => {
  const p = load('/ja/pricing/index.html', { hidden: true, lang: 'ja' });
  assert.deepEqual(p.events(), []);
  p.show(true);
  p.show(false);
  p.show(true);
  p.link('/en/pricing/', { language: true });
  const canonical = load('/ja/pricing/', { lang: 'ja' });
  canonical.link('#main');
  const expected = [{ event: 'pricing_viewed', target: 'page', page: 'pricing', lang: 'ja' }];
  assert.deepEqual(p.events(), expected);
  assert.deepEqual(canonical.events(), expected);
});

test('pricing section requires 10% visibility in the foreground and counts once', () => {
  for (const [path, page, section] of [
    ['/', 'home', '#plans'], ['/apps/', 'apps', '#pricing'],
    ['/en/industries/nail-studios/', 'industry', '#booking-facts'],
  ]) {
    const p = load(path, { section, hidden: true });
    p.intersect(0.6);
    p.intersect(0);
    p.show(true);
    p.intersect(0.09);
    assert.deepEqual(p.events(), []);
    p.intersect(0.1);
    p.intersect(0);
    p.intersect(1);
    p.show(false);
    p.show(true);
    assert.deepEqual(p.events(), [{ event: 'pricing_viewed', target: 'section', page, lang: 'en' }]);
  }
});

test('billing toggles, pricing section links and localized page links stay distinct', () => {
  const p = load('/apps/zh-tw/', { lang: 'zh-TW' });
  p.link('#pricing');
  p.link('/en/pricing/');
  p.button({ billing: 'month', pressed: true });
  p.button({ billing: 'year' });
  p.button({ billing: 'month', disabled: true });
  p.button({ billing: 'month' });
  p.link('/apps/de/#pricing', { language: true });
  assert.deepEqual(p.events(), [
    ['pricing_clicked', 'section'], ['pricing_clicked', 'page'],
    ['billing_changed', 'year'], ['billing_changed', 'month'],
  ].map(([event, target]) => ({ event, target, page: 'apps', lang: 'zh-tw' })));
});

test('language switches load the correct counters for each generated Apps document', () => {
  for (const lang of 'zh zh-tw zh-cn en ja ko ms th vi de es fr id it pt'.split(' ')) {
    const path = lang === 'zh' ? '/apps/' : '/apps/' + lang + '/';
    const html = readFileSync(new URL('../docs' + path + 'index.html', import.meta.url), 'utf8');
    const [, htmlLang] = html.match(/<html\b[^>]*\blang="([^"]+)"/);
    assert.equal(html.match(/src="\/assets\/by-events-v1\.js/g)?.length, 1);
    const p = load(path, { lang: htmlLang, section: '#pricing', hidden: true });
    p.link('/apps/fr/#pricing', { language: true });
    p.intersect(0.5);
    assert.deepEqual(p.events(), []);
    p.show(true);
    assert.deepEqual(p.events(), [{ event: 'pricing_viewed', target: 'section', page: 'apps', lang }]);
  }
});

test('store outbound clicks and download section jumps are counted separately', () => {
  const p = load('/about/', { lang: 'zh-Hant' });
  p.link('/#download');
  p.link(ios);
  p.link(android, { type: 'auxclick', button: 1 });
  p.link(android, { type: 'auxclick', button: 2 });
  p.link(ios, { isTrusted: false });
  p.link(ios + '1');
  p.link('https://other.invalid/#download');
  assert.deepEqual(p.events(), [
    ['download_opened', 'section'], ['download_clicked', 'ios'], ['download_clicked', 'android'],
  ].map(([event, target]) => ({ event, target, page: 'about', lang: 'zh' })));
});

test('guides never imply a real booking attempt, including same-page skip links', () => {
  const p = load('/zh-cn/', { lang: 'zh-Hans' });
  p.link('#web-booking');
  p.link('/zh-cn/qr-booking/');
  p.link('#customer');
  p.submit('details');
  assert.deepEqual(p.events(), ['web', 'qr', 'customer'].map(target =>
    ({ event: 'booking_guide_clicked', target, page: 'home', lang: 'zh-cn' })));
  const guide = load('/qr-booking/');
  guide.link('#main');
  assert.deepEqual(guide.events(), []);
});

test('real booking counts first service and form attempt only, with no customer data', async () => {
  const p = load('/b/?id=PRIVATE_SHOP&name=PRIVATE_NAME&lang=zh-HK#by-qa', { lang: 'zh-HK' });
  p.button({ service: true, disabled: true });
  p.button({ service: true });
  p.button({ service: true });
  p.submit('manage');
  p.submit('details', { isTrusted: false });
  p.submit('details', { submitter: { disabled: true } });
  p.submit('details', { submitter: { disabled: false, value: 'PRIVATE_CUSTOMER' } });
  assert.deepEqual(p.events(), ['start', 'submit'].map(target =>
    ({ event: 'booking_clicked', target, page: 'booking', lang: 'zh', qa: true })));
  assert.doesNotMatch(JSON.stringify(p.requests), /PRIVATE/);
  for (const { url, options } of p.requests) {
    assert.equal(url, '/_by/event');
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'origin');
    assert.equal(options.keepalive, true);
    assert.equal(options.redirect, 'error');
    const request = new Request(new URL(url, site), options);
    request.headers.set('Origin', site);
    const DB = { prepare: () => ({ bind: () => ({ run: () => {} }) }) };
    assert.equal((await worker.fetch(request, { DB })).status, 204);
  }
});

test('management tokens, development hosts and privacy opt-outs disable all counters', () => {
  for (const [path, navigator] of [
    ['/b/?t=PRIVATE_TOKEN#by-qa'], ['/b/index.html?lang=ja&t=PRIVATE_TOKEN'],
    ['http://localhost:8080/pricing/'], ['http://127.0.0.1:1234/apps/'],
    ['/pricing/', { doNotTrack: '1' }], ['/pricing/', { globalPrivacyControl: true }],
  ]) {
    const p = load(path, { navigator, section: '#pricing' });
    p.intersect(1);
    p.link(ios);
    p.button({ service: true });
    p.submit('details');
    assert.deepEqual(p.requests, []);
  }
});

test('missing intersection support and failed or pending transport never block navigation', () => {
  for (const transport of [
    () => { throw new Error('offline'); }, () => Promise.reject(new Error('offline')), () => new Promise(() => {}),
  ]) {
    const p = load('/apps/', { io: false, section: '#pricing', transport });
    p.link(ios);
    p.link('#pricing');
    assert.deepEqual(p.events().map(e => e.event), ['download_clicked', 'pricing_clicked']);
  }
});
