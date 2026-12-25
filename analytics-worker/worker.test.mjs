import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker, { hongKongDay } from './worker.mjs';

const site = 'https://bookingyou.app';
const url = site + '/_by/event';
const event = { event: 'download_clicked', lang: 'zh', page: 'apps', target: 'ios' };
const headers = { Origin: site, 'Content-Type': 'text/plain;charset=UTF-8' };
function req(data = event, endpoint = url, overrides = {}) {
  const body = typeof data === 'string' ? data : JSON.stringify(data);
  return new Request(endpoint, { method: 'POST', headers, body, ...overrides });
}

function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync(new URL('./migrations/0001_daily_counts.sql', import.meta.url), 'utf8'));
  const DB = { prepare(sql) {
    const stmt = db.prepare(sql);
    return { bind: (...args) => ({ run: () => stmt.run(...args) }) };
  } };
  return { send: request => worker.fetch(request, { DB }), rows: () => db.prepare('SELECT * FROM daily_counts ORDER BY qa').all() };
}

test('HKT day rolls over at 16:00 UTC', () => {
  assert.equal(hongKongDay(Date.parse('2026-12-31T15:59:59.999Z')), '2026-12-31');
  assert.equal(hongKongDay(Date.parse('2026-12-31T16:00:00Z')), '2027-01-01');
});

test('both hosts increment the same counter while QA stays separate', async t => {
  const { send, rows } = fixture(t);
  for (const request of [req(), req(event, 'https://stats.bookingyou.app/_by/event'), req({ ...event, qa: true })]) {
    const res = await send(request);
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), site);
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    assert.equal(res.headers.has('Set-Cookie'), false);
  }
  assert.deepEqual(rows().map(({ day, ...row }) => row), [
    { ...event, qa: 0, total: 2 }, { ...event, qa: 1, total: 1 },
  ]);
});

test('allowed actions support all site locales', async t => {
  const { send, rows } = fixture(t);
  const actions = ['download_clicked:android', 'download_clicked:ios', 'download_opened:section',
    'pricing_clicked:page', 'pricing_clicked:section', 'pricing_viewed:page', 'pricing_viewed:section',
    'billing_changed:month', 'billing_changed:year', 'booking_clicked:submit', 'booking_clicked:start',
    'booking_guide_clicked:web', 'booking_guide_clicked:qr', 'booking_guide_clicked:customer'];
  const langs = 'zh zh-tw zh-cn en ja ko ms th vi de es fr id it pt'.split(' ');
  for (const lang of langs) {
    for (const action of actions) {
      const [event, target] = action.split(':');
      const res = await send(req({ event, target, lang, page: 'home' }));
      assert.equal(res.status, 204);
    }
  }
  assert.equal(rows().length, actions.length * langs.length);
});

test('invalid, oversized, off-origin and unexpected inputs never create a counter', async t => {
  const { send, rows } = fixture(t);
  for (const patch of [{ page: 'unlisted' }, { lang: 'fr-ca' }, { target: 'start' }, { qa: false },
    { qa: 1 }, { event: 'constructor' }, { event: 'toString' }, { page: ['home'] }, { id: 1 }, { referrer: site }]) {
    assert.equal((await send(req({ ...event, ...patch }))).status, 400);
  }
  for (const request of [req('null'), req('{}'), req('[]'), req('{'), req(JSON.stringify(event).padEnd(257)),
    req(event, url + '?x=1'), req(event, url.replace('https:', 'http:')), req(event, url + '/'),
    req(event, url, { headers: { ...headers, Origin: 'https://other.invalid' } }),
    req(event, url, { headers: {} }), req(event, url, { headers: { ...headers, 'Content-Type': 'application/json' } }),
    req(event, url, { headers: { ...headers, 'Content-Length': '257' } }), new Request(url, { headers })]) {
    const res = await send(request);
    assert.ok(res.status >= 400 && res.status < 500);
    assert.equal(await res.text(), '');
  }
  assert.equal(rows().length, 0);
  assert.equal((await send(req(JSON.stringify(event).padEnd(256)))).status, 204);
});

test('database errors do not leak diagnostics', async () => {
  const res = await worker.fetch(req(), {});
  assert.equal(res.status, 503);
  assert.equal(await res.text(), '');
});
