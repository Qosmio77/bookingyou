'use strict';
(() => {
  const board = window.Stillboard;
  const minute = 60000;
  const hour = 60 * minute;
  const positive = (x) => Number.isFinite(x) && x > 0;
  const format = (x, digits = 2) =>
    x.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const hk = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Hong_Kong',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const stamp = (ms) => hk.format(ms).replace(',', '');
  const node = (tag, cls, label) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (label != null) n.textContent = label;
    return n;
  };
  function link(label, url) {
    const a = node('a', '', label);
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  function action(title, callback) {
    const b = node('button', 'market-action', title);
    b.type = 'button';
    b.onclick = callback;
    return b;
  }
  function view(container, expanded) {
    const content = node('div', expanded ? 'market-widget market-detail' : 'market-widget');
    container.replaceChildren(content);
    return content;
  }

  // Only fetch predefined feeds. A rejected request never replaces the last valid observation.
  async function readJSON(url) {
    const abort = new AbortController();
    const time = setTimeout(() => abort.abort(), 10000);
    try {
      const response = await fetch(url, {
        signal: abort.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
      });
      if (!response.ok) throw Error('unavailable');
      return await response.json();
    } finally {
      clearTimeout(time);
    }
  }
  const pending = new Map();
  const retryAfter = new Map();
  function cached(key, ttl, load, valid) {
    const slot = 'feeds.' + key;
    const old = get(slot);
    const age = Date.now() - old?.checked;
    const usable = age >= 0 && age < 7 * 24 * hour && valid(old?.data);
    if (usable && age < ttl && navigator.onLine !== false) return Promise.resolve({ ...old, saved: false });
    if (pending.has(slot)) return pending.get(slot);
    const fallback = usable ? { ...old, saved: true } : null;
    if (navigator.onLine === false || retryAfter.get(slot) > Date.now()) return Promise.resolve(fallback);
    const request = load()
      .then((data) => {
        if (!valid(data)) throw Error('invalid');
        const entry = { data, checked: Date.now() };
        try {
          localStorage.setItem('still.' + slot, JSON.stringify(entry));
        } catch {}
        retryAfter.delete(slot);
        return entry;
      })
      .catch(() => {
        retryAfter.set(slot, Date.now() + minute);
        return fallback;
      })
      .finally(() => pending.delete(slot));
    pending.set(slot, request);
    return request;
  }

  const currencies = { HKD: '港元', CNY: '人民幣', JPY: '日圓', USD: '美元' };
  const fxOptions = () => {
    const prefs = get('fx');
    const base = Object.prototype.hasOwnProperty.call(currencies, prefs?.base) ? prefs.base : 'HKD';
    const amount = positive(prefs?.amount) && prefs.amount <= 1e9 ? prefs.amount : 100;
    return { amount, base };
  };
  function fxForm() {
    const { base, amount } = fxOptions();
    const el = board.panel(
      '匯率換算',
      '<form class="market-form"><label>貨幣<select name="currency"></select></label>' +
        '<label>金額<input type="number" name="amount" required step="0.01" min="0.01" max="1000000000" inputmode="decimal"></label>' +
        '<p>採用歐洲央行每個工作日公布嘅參考匯率，經 Frankfurter 提供。實際兌換價由銀行或找換店決定。</p>' +
        '<button class="primary">儲存設定</button></form>',
    );
    const form = el.querySelector('.market-form');
    const fields = form.elements;
    Object.entries(currencies).forEach(([key, name]) =>
      fields.currency.add(new Option(key + ' · ' + name, key)),
    );
    fields.currency.value = base;
    fields.amount.value = amount;
    form.onsubmit = (e) => {
      e.preventDefault();
      save('fx', { base: fields.currency.value, amount: fields.amount.valueAsNumber });
      board.close();
      board.refresh('fx');
    };
  }
  board.register({
    id: 'fx',
    title: '匯率換算',
    icon: 'switch-horizontal',
    interval: 30 * minute,
    configure: fxForm,
    async render(container, { expanded } = {}) {
      const body = view(container, expanded);
      const { base, amount } = fxOptions();
      body.append(node('small', 'market-source', '讀取每日參考匯率…'));
      const item = await cached(
        'ecb',
        3 * hour,
        async () => {
          const rows = await readJSON(
            'https://api.frankfurter.dev/v2/rates?base=HKD&quotes=USD,JPY,CNY&providers=ECB',
          );
          const day = rows[0].date;
          const rates = { HKD: 1 };
          for (const { date, quote, rate, base } of rows) {
            if (date === day && base === 'HKD' && ['CNY', 'JPY', 'USD'].includes(quote)) rates[quote] = rate;
          }
          return { day, rates };
        },
        (data) =>
          /^\d{4}-\d{2}-\d{2}$/.test(data?.day) &&
          Object.keys(currencies).every((k) => positive(data?.rates?.[k])),
      );
      body.replaceChildren();
      const source = link('ECB · Frankfurter', 'https://frankfurter.dev/');
      if (!item) {
        body.append(node('div', 'market-info', '未能讀取參考匯率'), source);
        return;
      }
      const { day, rates } = item.data;
      const group = node('div', 'market-fx');
      const input = action(base + ' ' + format(amount, Number.isInteger(amount) ? 0 : 2), fxForm);
      input.title = '更改金額或貨幣';
      group.append(input);
      Object.keys(currencies)
        .filter((k) => k !== base)
        .forEach((k) => {
          const v = (amount * rates[k]) / rates[base];
          const row = node('div', 'market-line');
          row.append(node('span', '', k), node('strong', '', format(v, v < 0.01 ? 6 : v < 1 ? 4 : 2)));
          group.append(row);
        });
      const foot = node('small', 'market-source');
      foot.append(source, ' · ' + day + (item.saved ? ' · 上次紀錄' : ''));
      body.append(group, foot);
    },
  });

  const nicknames = { '^HSI': '恒指', '^GSPC': '標普 500', '^IXIC': '納指', '^DJI': '道指' };
  const specs = {
    markets: {
      title: '恒指與自選股',
      icon: 'chart-dots-3',
      source: 'Yahoo 財經',
      cycle: '近一個月',
      defaults: ['^HSI', 'AAPL', 'NVDA'],
      ttl: 15 * minute,
      accepts: (code) =>
        Object.prototype.hasOwnProperty.call(nicknames, code) ||
        /^(?:[A-Z]{1,7}(?:-[A-Z])?|\d{4,5}\.HK)$/.test(code),
      url: (code) => 'https://hk.finance.yahoo.com/quote/' + encodeURIComponent(code) + '/',
      hint: '恒指用 ^HSI，美股可輸入 AAPL 或 NVDA，港股可輸入 0700.HK。指數以點數計，美股用美元，港股用港元。',
      privacy:
        '啟用後會經 cors.dev 向 Yahoo 財經查詢每個代號。目標價只留喺呢部裝置。報價可能延遲，走勢按近一個月首個交易日收市價計算。',
      async load(code) {
        const json = await readJSON(
          'https://proxy.cors.dev/https://query1.finance.yahoo.com/v8/finance/chart/' +
            encodeURIComponent(code) +
            '?interval=1d&range=1mo',
        );
        const { meta, indicators } = json.chart.result[0];
        const unit = code.startsWith('^') ? '點' : code.endsWith('.HK') ? 'HKD' : 'USD';
        if (meta.symbol !== code || (unit !== '點' && meta.currency !== unit)) throw Error('symbol');
        const series = indicators.quote[0].close.filter(positive);
        if (series.length < 2 || !positive(meta.regularMarketPrice)) throw Error('bars');
        series[series.length - 1] = meta.regularMarketPrice;
        return { time: meta.regularMarketTime * 1000, unit, series };
      },
    },
    crypto: {
      title: '加密貨幣',
      icon: 'chart-dots-3',
      source: 'Coinbase',
      cycle: '24 小時',
      defaults: ['BTC', 'ETH', 'SOL'],
      ttl: 30 * minute,
      accepts: (code) => /^[A-Z0-9]{2,10}$/.test(code),
      url: (code) => 'https://exchange.coinbase.com/trade/' + code + '-USD',
      hint: '輸入 Coinbase 上有美元交易對嘅代號，例如 BTC、ETH 或 SOL。價錢以美元顯示。',
      privacy:
        '啟用後會向 Coinbase 查詢每個代號。目標價只留喺呢部裝置。走勢採用最近 24 個已完成小時嘅價格，數字可能延遲。',
      async load(code) {
        const bars = await readJSON(
          'https://api.exchange.coinbase.com/products/' + code + '-USD/candles?granularity=3600',
        );
        const rows = bars
          .filter((row) => row[0] * 1000 + hour <= Date.now() && positive(row[4]))
          .sort((a, b) => a[0] - b[0]);
        const time = rows[rows.length - 1][0] * 1000 + hour;
        const day = rows.filter((row) => row[0] * 1000 >= time - 24 * hour);
        if (day.length !== 24 || !positive(day[0][3])) throw Error('gaps');
        return { time, unit: 'USD', series: [day[0][3], ...day.map((row) => row[4])] };
      },
    },
  };
  const watch = (id) => {
    const pref = get('prices.' + id);
    const list = Array.isArray(pref?.list)
      ? pref.list.filter((x) => typeof x?.code === 'string' && specs[id].accepts(x.code)).slice(0, 8)
      : [];
    return {
      enabled: pref?.enabled === true && list.length > 0,
      list: list.length ? list : specs[id].defaults.map((code) => ({ code })),
    };
  };
  const triggers = new Map();
  function watchForm(id) {
    const spec = specs[id];
    const { enabled, list } = watch(id);
    const el = board.panel(
      spec.title,
      '<form class="market-form"><p>' +
        spec.hint +
        '</p>' +
        '<div class="market-grid"><span>代號</span><span>到價條件</span><span>目標價（選填）</span></div>' +
        '<div class="market-list"></div>' +
        '<p>最多八項。卡片顯示期間，達到目標價會喺畫面提示。離線或報價過舊時暫停提醒。</p>' +
        '<p>' +
        spec.privacy +
        '</p><div class="buttons"><button class="primary">啟用並儲存</button></div></form>',
    );
    const form = el.querySelector('.market-form');
    const wrapper = form.querySelector('.market-list');
    const add = action('＋ 加入代號', () => addRow({}).focus());
    const rowLabel = (n) => '第 ' + n + ' 項';
    const sync = () => {
      add.hidden = wrapper.childElementCount >= 8;
      Array.from(wrapper.children).forEach((row, index) => {
        const title = rowLabel(index + 1);
        row.querySelector('input').setAttribute('aria-label', title + '代號');
        row.querySelector('select').setAttribute('aria-label', title + '到價條件');
        row.querySelector('.market-limit').setAttribute('aria-label', title + '目標價');
        row.querySelector('button').setAttribute('aria-label', '移除' + title);
      });
    };
    function addRow(x) {
      const row = node('div', 'market-grid');
      const code = node('input');
      code.maxLength = 10;
      code.required = true;
      code.value = x.code ?? '';
      code.autocomplete = 'off';
      code.spellcheck = false;
      const dir = node('select');
      dir.add(new Option('≥', 'up'));
      dir.add(new Option('≤', 'down'));
      dir.value = x.dir === 'down' ? 'down' : 'up';
      const limit = node('input', 'market-limit');
      limit.type = 'number';
      limit.step = 'any';
      limit.min = '0.00000001';
      limit.inputMode = 'decimal';
      if (positive(x.limit)) limit.value = x.limit;
      row.append(
        code,
        dir,
        limit,
        action('×', () => {
          row.remove();
          sync();
        }),
      );
      wrapper.append(row);
      sync();
      return code;
    }
    wrapper.after(add);
    list.forEach(addRow);
    const commit = (on, rows) => {
      save('prices.' + id, { enabled: on, list: rows });
      for (const x of list) triggers.delete(id + '.' + x.code);
      board.close();
      board.refresh(id);
    };
    if (enabled) form.querySelector('.buttons').prepend(action('暫停報價', () => commit(false, list)));
    form.onsubmit = (e) => {
      e.preventDefault();
      const next = [];
      for (const row of wrapper.children) {
        const [input, select, limit] = row.children;
        let code = input.value.trim().toUpperCase();
        if (id === 'markets' && /^\d{1,5}$/.test(code)) code = code.padStart(4, '0') + '.HK';
        if (id === 'markets' && code === 'HSI') code = '^HSI';
        if (!spec.accepts(code) || next.some((x) => x.code === code)) {
          input.focus();
          return board.toast('請檢查代號格式，同一代號只可加入一次。');
        }
        next.push({ code, dir: select.value, limit: limit.value ? limit.valueAsNumber : null });
      }
      if (!next.length) return board.toast('請加入至少一個代號。');
      commit(true, next);
    };
  }
  function spark(values) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const line = document.createElementNS(ns, 'polyline');
    const high = Math.max(...values),
      low = Math.min(...values);
    svg.setAttribute('viewBox', '0 0 120 34');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    line.setAttribute(
      'points',
      values
        .map(
          (x, i) =>
            ((120 * i) / (values.length - 1)).toFixed(1) +
            ',' +
            (high === low ? 17 : 31 - (28 * (x - low)) / (high - low)).toFixed(1),
        )
        .join(' '),
    );
    svg.append(line);
    return svg;
  }
  function quoteValid(data) {
    return (
      ['點', 'USD', 'HKD'].includes(data?.unit) &&
      positive(data.time) &&
      data.time <= Date.now() + 5 * minute &&
      Array.isArray(data.series) &&
      data.series.length >= 2 &&
      data.series.length <= 64 &&
      data.series.every(positive)
    );
  }
  async function prices(id, container, { expanded } = {}) {
    const spec = specs[id];
    const { enabled, list } = watch(id);
    const body = view(container, expanded);
    if (!enabled) {
      body.append(
        node('div', 'market-info', id === 'markets' ? '恒指、港股及美股走勢' : '美元報價及 24 小時走勢'),
        action('選擇代號及啟用報價', () => watchForm(id)),
        node('small', 'market-source', spec.source + ' · 延遲報價'),
      );
      return;
    }
    body.append(node('small', 'market-source', '更新報價中…'));
    const data = await Promise.all(
      list.map((x) => cached(id + '.' + x.code, spec.ttl, () => spec.load(x.code), quoteValid)),
    );
    if (body.parentNode !== container || !container.isConnected || !watch(id).enabled) return;
    body.replaceChildren();
    const messages = [];
    for (const [i, x] of list.entries()) {
      const key = id + '.' + x.code;
      const item = data[i];
      const name = nicknames[x.code] || x.code;
      const row = node('div', 'market-price');
      const ticker = link(name, spec.url(x.code));
      row.append(ticker);
      body.append(row);
      if (!item) {
        row.append(node('span', 'market-error'));
        row.lastChild.replaceChildren(link('未能讀取 · 查看來源 ↗', spec.url(x.code)));
        continue;
      }
      const { series, unit, time } = item.data;
      const last = series[series.length - 1];
      const price = format(last, last < 0.01 ? 8 : last < 1 ? 4 : 2);
      const delta = (last / series[0] - 1) * 100;
      const change = (delta > 0 ? '+' : '') + delta.toFixed(2) + '%';
      const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
      const unavailable = item.saved || Date.now() - time > (id === 'crypto' ? 2 * hour : 24 * hour);
      const info =
        (item.saved ? '上次紀錄 · ' : unavailable ? '舊報價 · ' : '') + stamp(time) + ' 香港時間 · ' + unit;
      ticker.title = x.code + ' · ' + info;
      const chart = spark(series);
      const diff = node('span', 'market-change', change);
      row.dataset.direction = direction;
      row.append(chart, node('strong', '', price), diff);
      const hit = !unavailable && positive(x.limit) && (x.dir === 'down' ? last <= x.limit : last >= x.limit);
      if (hit && !triggers.get(key)) messages.push(name + ' 已到價 ' + price + ' ' + unit);
      triggers.set(key, hit);
      const sub = node('small', 'market-sub', info);
      if (hit) sub.append(node('strong', 'market-hit', '已到價'));
      else if (positive(x.limit)) sub.append(' · ' + (x.dir === 'down' ? '≤ ' : '≥ ') + x.limit);
      if (hit || unavailable || expanded || positive(x.limit) || x.code.endsWith('.HK')) row.append(sub);
      row.setAttribute('aria-label', name + ' ' + price + ' ' + unit + ' ' + change + ' ' + info);
    }
    if (messages.length) board.toast(messages.join(' · '));
    const time = Math.max(...data.map((item) => item?.data?.time || 0));
    const origin = spec.source + (id === 'crypto' ? ' USD' : '') + ' · ' + spec.cycle;
    const foot = node(
      'small',
      'market-source',
      origin + ' · 延遲' + (time ? ' · 最新 ' + stamp(time) + ' HKT' : ''),
    );
    body.append(foot);
  }
  for (const [id, spec] of Object.entries(specs))
    board.register({
      id,
      title: spec.title,
      icon: spec.icon,
      interval: spec.ttl,
      configure: () => watchForm(id),
      render: (container, context) => prices(id, container, context),
    });

  // A cross-origin opaque response confirms reachability only, even on HTTP errors.
  const websites = new Map([
    ['bookingyou.app', 'BookingYou'],
    ['ssmpc.com', 'SSMPC'],
    ['openai.com', 'OpenAI'],
    ['claude.ai', 'Claude'],
    ['gemini.google.com', 'Gemini'],
    ['www.apple.com', 'Apple'],
    ['www.microsoft.com', 'Microsoft'],
    ['github.com', 'GitHub'],
    ['www.google.com', 'Google'],
  ]);
  function chosenSites() {
    const saved = get('uptime');
    const choices = Array.isArray(saved) ? [...websites.keys()].filter((k) => saved.includes(k)) : [];
    return choices.length ? choices : ['bookingyou.app'];
  }
  function sitesForm() {
    const el = board.panel(
      '網站連線',
      '<form class="market-form"><p>每五分鐘由呢部裝置向所選首頁發出一次連線檢查。跨網站時，瀏覽器可能只會顯示「有回應」，無法判斷服務是否正常。</p>' +
        '<div class="market-checks"></div><p>時間包括網絡往返。連線失敗亦可能由網絡、私隱設定或網站限制引起。</p>' +
        '<button class="primary">儲存設定</button></form>',
    );
    const form = el.querySelector('.market-form');
    const chosen = chosenSites();
    for (const [host, label] of websites) {
      const field = node('label');
      const tick = node('input');
      tick.type = 'checkbox';
      tick.checked = chosen.includes(host);
      tick.value = host;
      field.append(tick, label);
      form.querySelector('.market-checks').append(field);
    }
    form.onsubmit = (e) => {
      e.preventDefault();
      const picks = Array.from(form.querySelectorAll(':checked'), (x) => x.value);
      if (!picks.length) return board.toast('請選擇至少一個網站。');
      save('uptime', picks);
      board.close();
      board.refresh('uptime');
    };
  }
  const checks = new Map();
  async function checkSite(host) {
    if (navigator.onLine === false) return { label: '裝置離線', status: 'unknown' };
    const last = checks.get(host);
    if (last && performance.now() - last.start < 4.9 * minute) return last.request;
    const start = performance.now();
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 8000);
    const request = fetch('https://' + host + '/', {
      method: 'HEAD',
      mode: 'no-cors',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'follow',
      signal: abort.signal,
      referrerPolicy: 'no-referrer',
    })
      .then((r) => ({
        label: r.type === 'opaque' ? '有回應' : 'HTTP ' + r.status,
        status: r.type === 'opaque' ? 'unknown' : r.ok ? 'up' : 'down',
        ms: Math.max(1, Math.round(performance.now() - start)),
        time: Date.now(),
      }))
      .catch(() => ({
        label: abort.signal.aborted ? '逾時' : '未能確認',
        status: 'down',
        time: Date.now(),
      }))
      .finally(() => clearTimeout(timer));
    checks.set(host, { start, request });
    return request;
  }
  board.register({
    id: 'uptime',
    title: '網站連線',
    icon: 'link',
    interval: 5 * minute,
    configure: sitesForm,
    async render(container, { expanded } = {}) {
      const body = view(container, expanded);
      const hosts = chosenSites();
      const rows = hosts.map((host) => {
        const row = node('div', 'market-line');
        row.append(link(websites.get(host), 'https://' + host + '/'), node('small', '', '檢查中…'));
        body.append(row);
        return row;
      });
      const times = await Promise.all(
        hosts.map(async (host, i) => {
          const item = await checkSite(host);
          const row = rows[i];
          row.lastChild.remove();
          row.dataset.direction = item.status;
          row.append(
            node('span', 'market-change', item.label),
            node('small', '', item.ms ? item.ms + ' ms' : '—'),
          );
          return item.time || 0;
        }),
      );
      const time = Math.max(...times);
      if (hosts.length === 1) body.append(action('選擇網站', sitesForm));
      body.append(
        node(
          'small',
          'market-source',
          (time ? stamp(time) + ' HKT · ' : '') +
            '本機檢查' +
            (hosts.some((_, i) => rows[i].dataset.direction === 'unknown')
              ? ' · 有回應未必代表服務正常'
              : ''),
        ),
      );
    },
  });
})();
