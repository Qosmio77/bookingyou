// Anonymous daily counters. No data layer, cookies, IDs, free-form strings or raw URLs.
(() => {
  'use strict';
  if (location.origin !== 'https://bookingyou.app' || typeof fetch !== 'function') return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  const path = location.pathname.replace(/index\.html$/, '');
  const page = path === '/b/' ? 'booking' : path.startsWith('/apps/') ? 'apps'
    : path.includes('/industries/') ? 'industry' : path.endsWith('/pricing/') ? 'pricing'
    : path.endsWith('/qr-booking/') ? 'qr' : path.endsWith('/about/') ? 'about' : 'home';
  const locale = document.documentElement.lang.toLowerCase();
  const lang = ({ 'zh-hant': 'zh', 'zh-hk': 'zh', 'zh-hans': 'zh-cn' })[locale] || locale;
  const qa = location.hash === '#by-qa';
  // Management links can contain private tokens. Do not observe those sessions.
  if (page === 'booking' && new URLSearchParams(location.search).has('t')) return;

  function count(event, target) {
    try {
      const data = { event, lang, page, target };
      if (qa) data.qa = true;
      fetch('/_by/event', {
        method: 'POST', body: JSON.stringify(data), keepalive: true, credentials: 'omit',
        cache: 'no-store', mode: 'same-origin', redirect: 'error', referrerPolicy: 'origin'
      }).catch(() => {});
    } catch { /* Measurement must never interrupt navigation or a booking. */ }
  }

  let started = false;
  function onClick(e) {
    if (!e.isTrusted || (e.type === 'auxclick' && e.button !== 1)) return;
    const el = e.target.closest?.('a[href],button');
    if (!el || el.disabled || (e.type === 'auxclick' && el.tagName !== 'A')) return;
    if (el.tagName === 'BUTTON') {
      if (page === 'booking' && el.matches('.svc') && !started) {
        started = true;
        count('booking_clicked', 'start');
      } else if (page === 'apps' && el.matches('[data-billing][aria-pressed="false"]')) {
        count('billing_changed', el.dataset.billing);
      }
      return;
    }
    if (el.hasAttribute('hreflang')) return;
    if (el.href === 'https://apps.apple.com/app/id6782119326') return count('download_clicked', 'ios');
    if (el.href === 'https://play.google.com/store/apps/details?id=com.bookingyou.app') return count('download_clicked', 'android');
    if (page === 'booking' || el.origin !== location.origin) return;
    if (el.pathname !== location.pathname && el.pathname.endsWith('/pricing/')) return count('pricing_clicked', 'page');
    if (el.pathname !== location.pathname && el.pathname.endsWith('/qr-booking/')) return count('booking_guide_clicked', 'qr');
    switch (el.hash) {
      case '#download': return count('download_opened', 'section');
      case '#booking-facts':
      case '#plans':
      case '#pricing': return count('pricing_clicked', 'section');
      case '#customer': return count('booking_guide_clicked', 'customer');
      case '#web-booking': return count('booking_guide_clicked', 'web');
    }
  }
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
  if (page === 'booking') {
    document.addEventListener('submit', e => {
      if (e.isTrusted && e.target.id === 'details' && !e.submitter?.disabled) {
        count('booking_clicked', 'submit');
      }
    }, true);
    return;
  }

  // One visible impression per document. Ignore background tabs and prerender.
  const pricing = document.querySelector('#plans, #pricing, #booking-facts');
  let inView = page === 'pricing';
  let seen = false;
  let observer;
  function view() {
    if (seen || !inView || document.visibilityState !== 'visible') return;
    seen = true;
    count('pricing_viewed', page === 'pricing' ? 'page' : 'section');
    observer?.disconnect();
    document.removeEventListener('visibilitychange', view);
  }
  if (inView || (pricing && 'IntersectionObserver' in window)) {
    document.addEventListener('visibilitychange', view);
    if (inView) view();
    else {
      observer = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting && entry.intersectionRatio >= 0.10;
        view();
      }, { threshold: [0.1] });
      observer.observe(pricing);
    }
  }
})();
