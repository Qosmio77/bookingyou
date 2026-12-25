const SITE = 'https://bookingyou.app';
const ENDPOINTS = new Set([SITE + '/_by/event', 'https://stats.bookingyou.app/_by/event']);
const MAX_BYTES = 256;
const FIELDS = new Set(['event', 'lang', 'page', 'target', 'qa']);
const LANGS = new Set('zh zh-tw zh-cn en ja ko ms th vi de es fr id it pt'.split(' '));
const PAGES = new Set('home apps industry about pricing qr booking legal'.split(' '));
const TARGETS = new Map([
  ['download_clicked', ['ios', 'android']],
  ['download_opened', ['section']],
  ['pricing_clicked', ['page', 'section']],
  ['pricing_viewed', ['page', 'section']],
  ['billing_changed', ['month', 'year']],
  ['booking_clicked', ['submit', 'start']],
  ['booking_guide_clicked', ['web', 'qr', 'customer']],
]);

const INCREMENT = `
  INSERT INTO daily_counts (day, event, lang, page, target, qa, total)
  VALUES (?, ?, ?, ?, ?, ?, 1)
  ON CONFLICT (day, event, lang, page, target, qa)
  DO UPDATE SET total = daily_counts.total + 1
`;

export function hongKongDay(now) {
  return new Date(now + 8 * 3600_000).toISOString().slice(0, 10);
}

function respond(status, allowed = true) {
  const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (allowed) headers['Access-Control-Allow-Origin'] = SITE;
  if (status === 405) headers.Allow = 'POST';
  return new Response(null, { status, headers });
}

// Bound streamed requests as well as those with a declared length.
async function readEvent(body) {
  if (!body) return null;
  const reader = body.getReader();
  const bytes = new Uint8Array(MAX_BYTES);
  let n = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (n + value.length > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    bytes.set(value, n);
    n += value.length;
  }
  const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, n)));
  if (!data || typeof data !== 'object' || Object.keys(data).some(key => !FIELDS.has(key))) return null;
  if ('qa' in data && data.qa !== true) return null;
  if (!LANGS.has(data.lang) || !PAGES.has(data.page) || !TARGETS.get(data.event)?.includes(data.target)) return null;
  return data;
}

export default {
  async fetch(request, env) {
    if (!ENDPOINTS.has(request.url)) return respond(404, false);
    if (request.headers.get('Origin') !== SITE) return respond(403, false);
    if (request.method !== 'POST') return respond(405);
    const type = request.headers.get('Content-Type') || '';
    if (!/^text\/plain(?:\s*;\s*charset\s*=\s*"?utf-8"?)?$/i.test(type)) return respond(415);
    if (Number(request.headers.get('Content-Length')) > MAX_BYTES) return respond(413);
    const day = hongKongDay(Date.now());
    const data = await readEvent(request.body).catch(() => null);
    if (!data) return respond(400);
    try {
      const { event, lang, page, target, qa } = data;
      await env.DB.prepare(INCREMENT).bind(day, event, lang, page, target, qa ? 1 : 0).run();
      return respond(204);
    } catch {
      return respond(503);
    }
  },
};
