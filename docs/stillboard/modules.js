'use strict';
// Non-AI pages share the clock, theme, weather and focus timer. Personal entries stay on this display.
(() => {
  const modules = {
    agenda: ['我的日程', 'calendar-event'],
    tasks: ['待辦清單', 'list-check'],
    holidays: ['香港公眾假期', 'beach'],
    news: ['AI 與科技', 'news'],
    year: ['今年餘下', 'calendar-week'],
    zones: ['世界時間', 'world'],
    countdown: ['重要日子', 'hourglass'],
    note: ['便條', 'notes'],
    sun: ['日出日落', 'sunrise'],
  };
  const defaults = ['agenda', 'tasks', 'holidays', 'news', 'year', 'zones'];
  const config = get('widgets', { slots: defaults, rotate: 0, page: 0 });
  // Use the space available to this window after device scaling and browser zoom.
  const canExpand = matchMedia('(min-width: 1121px) and (min-height: 660px) and (min-aspect-ratio: 4/5)');
  const mediumScreen = matchMedia('(min-width: 1280px) and (min-height: 720px)');
  const largeScreen = matchMedia('(min-width: 1600px) and (min-height: 860px)');
  const overviewButton = document.querySelector('[data-page="3"]');
  // Honour a rotation already set up before the overview was introduced.
  if (!config.display) config.display = config.rotate ? 'tabs' : 'auto';
  const overviewMode = (choice) =>
    canExpand.matches && (choice === 'auto' ? mediumScreen.matches : choice === '9' || choice === '12');
  const compactView = () => config.display === '9' || (config.display === 'auto' && !largeScreen.matches);
  const mosaic = () => page === 3 && config.pattern !== 'equal';
  let page = config.page,
    nextSwitch = 0,
    newsIndex = 0,
    nextStory = 0;
  const escape = (x) =>
    String(x).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const iso = (d) => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  const today = () => iso(new Date());
  const hkDate = () => new Date(Date.now() + 28800000).toISOString().slice(0, 10);
  const days = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
  const shortDate = (d) => Number(d.slice(5, 7)) + '月' + Number(d.slice(-2)) + '日';
  const weekday = (d) => '星期' + '日一二三四五六'[new Date(d + 'T12:00:00').getDay()];
  const fetches = {},
    feeds = {};
  const feedInfo = {
    news: { seconds: 1200, limit: 86400 },
    holidays: { seconds: 43200, limit: 7 * 86400 },
  };
  const shortcuts = [
    { title: 'OpenAI 最新消息', url: 'https://openai.com/news/' },
    { title: 'Anthropic 官方新聞', url: 'https://www.anthropic.com/news' },
    { title: 'Google 台灣官方消息', url: 'https://blog.google/intl/zh-tw/' },
  ].map((item) => ({ ...item, source: '官方新聞捷徑' }));

  async function readPublic(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8500);
    try {
      const response = await fetch(url, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        cache: 'no-cache',
        signal: controller.signal,
      });
      if (!response.ok) throw Error();
      return await response.text();
    } finally {
      clearTimeout(timer);
    }
  }

  async function readHolidays() {
    const data = JSON.parse(await readPublic('holidays.json'));
    const keys = Object.keys(data?.days || {});
    if (
      !data?.ok ||
      !keys.length ||
      !keys.every((day) => /^\d{4}-\d{2}-\d{2}$/.test(day) && typeof data.days[day] === 'string')
    )
      throw Error();
    return data;
  }

  const newsSources = [
    ['Yahoo 港聞', 'https://hk.news.yahoo.com/rss/hong-kong'],
    ['Yahoo 國際', 'https://hk.news.yahoo.com/rss/world'],
    ['Google 台灣', 'https://blog.google/intl/zh-tw/rss/'],
    ['Google AI', 'https://blog.google/innovation-and-ai/technology/ai/rss/'],
    ['WIRED AI', 'https://www.wired.com/feed/tag/ai/latest/rss'],
  ];
  const origins = new Set(newsSources.map(([, url]) => new URL(url).origin));
  function validArticle(url, origin) {
    try {
      const link = new URL(url);
      return (
        link.protocol === 'https:' &&
        origins.has(link.origin) &&
        (!origin || origin === link.origin) &&
        !link.username &&
        !link.password
      );
    } catch {
      return false;
    }
  }

  async function headlines(source, url) {
    const xml = await readPublic(url);
    if (xml.length > 1000000 || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error();
    const feed = new DOMParser().parseFromString(xml, 'application/xml');
    if (feed.querySelector('parsererror')) throw Error();
    const origin = new URL(url).origin;
    return [...feed.querySelectorAll('channel > item')]
      .map((item) => {
        const field = (tag) => item.querySelector(tag)?.textContent.trim() || '';
        return {
          title: field('title').replace(/\s+/g, ' ').slice(0, 240),
          url: field('link'),
          image:
            [...item.children]
              .find(
                (n) =>
                  ['thumbnail', 'content', 'enclosure'].includes(n.localName) &&
                  n.getAttribute('url')?.startsWith('https://'),
              )
              ?.getAttribute('url') || '',
          publishedAt: Math.floor(Date.parse(field('pubDate')) / 1000),
          source,
        };
      })
      .filter(
        (item) =>
          item.title &&
          validArticle(item.url, origin) &&
          item.publishedAt > seconds() - 30 * 86400 &&
          item.publishedAt <= seconds() + 300 &&
          (source !== 'Google 台灣' ||
            /AI|Gemini|人工智慧|人工智能|NotebookLM|DeepMind|Gemma|模型|生成式/i.test(item.title)),
      )
      .slice(0, 30);
  }

  async function readNews() {
    const groups = await Promise.all(newsSources.map((args) => headlines(...args).catch(() => [])));
    const urls = new Set(),
      titles = new Set();
    const items = groups
      .flat()
      .sort((a, b) => b.publishedAt - a.publishedAt)
      .filter((item) => {
        const url = item.url.split(/[?#]/)[0].replace(/\/$/, '');
        const title = item.title.toLowerCase().replace(/\s/g, '');
        if (urls.has(url) || titles.has(title)) return false;
        urls.add(url);
        titles.add(title);
        return true;
      });
    if (!items.length) throw Error();
    return { ok: true, items, updatedAt: seconds() };
  }

  const usable = (name, entry) =>
    entry &&
    Number.isFinite(entry.fetchedAt) &&
    entry.fetchedAt <= seconds() &&
    seconds() - entry.fetchedAt < feedInfo[name].limit;
  const newsBoard = createNewsBoard({
    escape,
    validArticle,
    shortcuts,
    reload: () => load('news', true),
  });
  const newsPage = () => page === 2 && canExpand.matches && config.slots.slice(3, 6).includes('news');
  const cacheKey = (name) => (name === 'news' ? 'cache.news.v2' : 'cache.' + name);
  for (const name in feedInfo) {
    const cached = get(cacheKey(name));
    if (usable(name, cached)) feeds[name] = cached;
  }
  function load(name, force = false) {
    if (!Object.hasOwnProperty.call(feedInfo, name) || fetches[name]) return;
    const entry = feeds[name];
    if (entry?.fetchedAt && !usable(name, entry)) delete feeds[name];
    if (!force && feeds[name] && seconds() - entry.checked < (entry.ok ? feedInfo[name].seconds : 180))
      return;
    fetches[name] = true;
    if (name === 'news') newsBoard.sync(feeds.news, true);
    (name === 'holidays' ? readHolidays() : readNews())
      .then((result) => {
        // The date of a static government snapshot is distinct from the browser's last check.
        const now = seconds();
        feeds[name] = { ...result, checked: now, fetchedAt: now };
        save(cacheKey(name), feeds[name]);
      })
      .catch(() => {
        feeds[name] = { ...(usable(name, entry) ? entry : {}), ok: false, checked: seconds() };
      })
      .finally(() => {
        fetches[name] = false;
        if (name === 'news') newsBoard.sync(feeds.news, false);
        if (page || window.Stillboard?.designer?.active()) paint();
        if (name === 'news') window.Stillboard?.refresh('headlines');
      });
  }
  function waitFor(name) {
    return feeds[name]?.ok === false
      ? '<button data-do="retry-' + name + '">' + icon('refresh') + '未能更新，按此重試</button>'
      : '<span>讀取中…</span>';
  }
  function action(cmd, label, ic = 'plus') {
    return '<button class="quick" data-do="' + cmd + '">' + icon(ic) + label + '</button>';
  }
  function localList(id, empty, renderItem) {
    const values = get(id, []);
    return values.length ? values.map(renderItem).join('') : '<p>' + empty + '</p>';
  }
  function progress(ratio) {
    return (
      '<div class="track"><div style="width:' + Math.min(100, Math.max(0, ratio * 100)) + '%"></div></div>'
    );
  }
  function line(label, content) {
    return (
      '<div class="item"><span>' + escape(label) + '</span><strong>' + escape(content) + '</strong></div>'
    );
  }
  function number(n, label) {
    return '<div class="big-value">' + n + '<small>' + label + '</small></div>';
  }
  function daysLeft(n) {
    return n === 0 ? number('今日', '') : number(Math.abs(n), n < 0 ? '日前' : '日後');
  }
  function content(id) {
    const day = today(),
      year = Number(day.slice(0, 4));
    const holidays = feeds.holidays?.days;
    switch (id) {
      case 'agenda': {
        const events = get('events', [])
          .filter((e) => e.date >= day)
          .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
        if (mosaic() || window.Stillboard?.designer?.active()) {
          const next = events[0];
          return [
            miniMonth(day, holidays),
            next
              ? (next.date === day ? next.time || '今日' : shortDate(next.date)) + ' · ' + next.title
              : '按日期新增日程',
            '月曆',
          ];
        }
        return [
          events.length
            ? events
                .slice(0, 3)
                .map(
                  (e) =>
                    '<button class="row-link" data-date="' +
                    escape(e.date) +
                    '">' +
                    line(e.date === day ? e.time || '整日' : shortDate(e.date), e.title) +
                    '</button>',
                )
                .join('')
            : '<div class="agenda-day">' +
              shortDate(day) +
              '<small>' +
              weekday(day) +
              '</small></div>' +
              action('agenda', '新增日程'),
          events.length ? '今日起 ' + events.length + ' 項日程' : '本機日曆',
          '月曆',
        ];
      }
      case 'tasks': {
        const tasks = get('tasks', []),
          done = tasks.filter((x) => x.done).length;
        return [
          !tasks.length
            ? action('tasks', '加入待辦')
            : tasks
                .map((t, i) => ({ ...t, i }))
                .sort((a, b) => Number(a.done) - Number(b.done))
                .slice(0, 3)
                .map(
                  (t) =>
                    '<button class="task ' +
                    (t.done ? 'done' : '') +
                    '" data-check="' +
                    t.i +
                    '">' +
                    icon(t.done ? 'square-check' : 'square') +
                    '<span>' +
                    escape(t.text) +
                    '</span></button>',
                )
                .join(''),
          tasks.length ? '已完成 ' + done + ' / ' + tasks.length : '本機清單',
          '編輯',
        ];
      }
      case 'holidays': {
        const n = Object.keys(holidays || {})
          .sort()
          .find((date) => date >= hkDate());
        return [
          n
            ? daysLeft(days(n, hkDate())) + '<strong class="subject">' + escape(holidays[n]) + '</strong>'
            : holidays
              ? '暫無後續假期資料'
              : waitFor('holidays'),
          n ? (feeds.holidays.ok ? '' : '上次 · ') + shortDate(n) + ' ' + weekday(n) : '香港政府 1823',
          '假期表',
        ];
      }
      case 'news': {
        const data = feeds.news;
        const items = (data?.items || []).filter((item) => page === 2 || newsBoard.isTech(item));
        const available = items.length ? items : data ? shortcuts : [];
        const story = available[newsIndex % available.length];
        return [
          story ? newsLink(story) : waitFor('news'),
          story
            ? (data.ok || available === shortcuts ? '' : '上次 · ') +
              story.source +
              (story.publishedAt ? ' · ' + shortDate(iso(new Date(story.publishedAt * 1000))) : '')
            : '公開 RSS',
          page === 2 ? '更多新聞' : '全部',
        ];
      }
      case 'year': {
        const elapsed = days(day, year + '-01-01'),
          count = days(year + 1 + '-01-01', year + '-01-01');
        return [
          number(count - elapsed - 1, '日（不計今日）') + progress(elapsed / count),
          year + ' 年已過 ' + ((elapsed / count) * 100).toFixed(1) + '%',
          '詳情',
        ];
      }
      case 'zones': {
        return [
          get('zones', ['tokyo', 'london', 'ny'])
            .map((k) => {
              const [name, , , zone] = cities[k];
              const time = new Intl.DateTimeFormat('en-GB', {
                timeZone: zone,
                hourCycle: 'h23',
                hour: '2-digit',
                minute: '2-digit',
              }).format(new Date());
              return line(name, time);
            })
            .join(''),
          '24 小時制',
          '選擇城市',
        ];
      }
      case 'countdown': {
        const event = get('countdown');
        return [
          event
            ? daysLeft(days(event.date, day)) + '<strong class="subject">' + escape(event.title) + '</strong>'
            : action('countdown', '設定日期'),
          event ? event.date : '自訂倒數',
          '編輯',
        ];
      }
      case 'note': {
        const note = get('note', '');
        return [
          note ? '<p class="note-text">' + escape(note) + '</p>' : action('note', '寫便條'),
          '本機便條',
          '編輯',
        ];
      }
      case 'sun': {
        const rec = get('weather.' + settings.city),
          d = rec?.data?.daily;
        const sun = d?.sunrise?.[0]?.slice(-5),
          set = d?.sunset?.[0]?.slice(-5);
        return [
          sun && set ? line('日出', sun) + line('日落', set) : action('sun', '更新天氣', 'refresh'),
          cities[settings.city][0] + ' · ' + (d?.time?.[0] || '當地時間'),
          '更新',
        ];
      }
    }
  }

  function newsLink(item) {
    if (!validArticle(item.url) && !shortcuts.includes(item)) return '';
    return (
      '<a class="headline" target="_blank" rel="noreferrer" href="' +
      escape(item.url) +
      '">' +
      escape(item.title) +
      '</a>'
    );
  }
  function currentSlots() {
    if (page !== 3) return config.slots.slice((page - 1) * 3, page * 3);
    // A module can be selected on both pages. Only draw it once in the overview.
    const order = [...new Set([...config.slots, ...defaults, ...Object.keys(modules)])];
    if (compactView()) {
      const chosen = order.slice(0, 6);
      return mosaic() && chosen.includes('agenda')
        ? ['agenda', ...chosen.filter((id) => id !== 'agenda')]
        : chosen;
    }
    // In a mosaic the tall agenda anchors two rows, and the headline gets a wide slot.
    if (mosaic()) return ['sun', 'agenda', 'tasks', 'holidays', 'news', 'year', 'zones', 'countdown', 'note'];
    return ['sun', ...order.filter((id) => id !== 'sun')];
  }
  function columnSpans(slots) {
    if (!mosaic()) return [];
    if (slots.length === 9) return [3, 3, 3, 2, 4, 2, 2, 2, 3];
    return slots[0] === 'agenda' ? [4, 5, 3, 3, 2, 3] : [5, 4, 3, 3, 4, 5];
  }
  function paint() {
    if (window.Stillboard?.designer?.active()) {
      for (const id of Object.keys(modules)) Stillboard.refresh(id);
      return;
    }
    if (!page) return;
    const slots = currentSlots();
    if (slots.includes('agenda') || slots.includes('holidays')) load('holidays');
    if (slots.includes('news')) {
      load('news');
      newsBoard.sync(feeds.news, !!fetches.news);
    }
    const spans = columnSpans(slots);
    const html = slots
      .filter((id) => id !== 'news' || !newsPage())
      .map((id, i) => {
        const [body, label, button] = content(id);
        return (
          '<section class="widget tile widget-' +
          id +
          (spans[i] ? ' span-' + spans[i] : '') +
          '"><h2>' +
          icon(modules[id][1]) +
          (page === 2 && id === 'news' ? '新聞速覽' : modules[id][0]) +
          '</h2>' +
          '<div class="widget-content">' +
          body +
          '</div><div class="widget-foot"><span>' +
          escape(label) +
          '</span><button data-do="' +
          id +
          '">' +
          button +
          icon('chevron-right') +
          '</button></div></section>'
        );
      })
      .join('');
    if (html !== paint.prev) {
      const active = document.activeElement;
      const focused = $('widgets').contains(active) && active.closest('.widget');
      const buttons = focused ? [...focused.querySelectorAll('a,button')] : [];
      const index = buttons.indexOf(active);
      $('widgets').innerHTML = html;
      paint.prev = html;
      if (index >= 0) {
        const restored = [...$('widgets').children].find((w) => w.className === focused.className);
        restored?.querySelectorAll('a,button')[index]?.focus({ preventScroll: true });
      }
    }
  }
  function restart() {
    nextSwitch = seconds() + Number(config.rotate);
    nextStory = seconds() + 18;
    newsBoard.resetTimer();
  }
  function showPage(n) {
    if (window.Stillboard?.designer?.active()) return;
    page = n;
    const overview = page === 3;
    const reader = newsPage();
    $('news-board').hidden = !reader;
    document.body.classList.toggle('news-view', reader);
    document.body.classList.toggle('overview', overview || reader);
    document.body.classList.toggle('compact-overview', overview && compactView());
    document.body.classList.toggle('mosaic', mosaic());
    document.body.classList.toggle('stacked', !overview && !reader && config.pattern !== 'equal');
    $('cards').hidden = page !== 0 && !overview;
    $('widgets').hidden = page === 0;
    $('toggle-metric').hidden = $('update').hidden = $('cards').hidden;
    document
      .querySelectorAll('.views button')
      .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.page === page)));
    restart();
    paint();
  }
  function refreshView() {
    overviewButton.hidden = !canExpand.matches;
    if (currentPanel === 'modules') $('display-mode')?.onchange?.();
    showPage(location.hash === '#info' ? 2 : overviewMode(config.display) ? 3 : config.page);
  }
  // A bookmark to the information tab does not change the user's saved start page.
  function clearInfoLink() {
    if (location.hash === '#info') history.replaceState(null, '', location.pathname + location.search);
  }
  window.addEventListener('hashchange', refreshView);
  function turn(n) {
    clearInfoLink();
    if (n === 3 && canExpand.matches) {
      if (page === 3) return;
      config.display = config.lastOverview || (largeScreen.matches ? '12' : '9');
    } else {
      if (canExpand.matches) {
        if (page === 3) config.lastOverview = compactView() ? '9' : '12';
        config.display = 'tabs';
      }
      config.page = (n + 3) % 3;
    }
    save('widgets', config);
    refreshView();
  }
  function step(direction) {
    if (window.Stillboard?.designer?.active()) return;
    if (page !== 3) turn(page + direction);
  }
  document.querySelectorAll('.views button').forEach((b) => (b.onclick = () => turn(+b.dataset.page)));
  for (const media of [canExpand, mediumScreen, largeScreen]) {
    if (media.addEventListener) media.addEventListener('change', refreshView);
    else media.addListener(refreshView);
  }
  let startPoint;
  const area = document.querySelector('main');
  area.addEventListener(
    'touchstart',
    (e) => {
      startPoint = e.touches.length === 1 ? e.touches[0] : null;
      restart();
    },
    { passive: true },
  );
  area.addEventListener(
    'touchend',
    (e) => {
      if (!startPoint || currentPanel || settings.layout === 'clock') return;
      const x = e.changedTouches[0].clientX - startPoint.clientX;
      const y = e.changedTouches[0].clientY - startPoint.clientY;
      if (Math.abs(x) > 65 && Math.abs(x) > 1.8 * Math.abs(y)) step(x < 0 ? 1 : -1);
      startPoint = null;
    },
    { passive: true },
  );
  document.addEventListener('keydown', (e) => {
    if (
      e.defaultPrevented ||
      e.target.tagName === 'SELECT' ||
      currentPanel ||
      settings.layout === 'clock' ||
      e.metaKey ||
      e.altKey ||
      e.ctrlKey
    )
      return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') step(e.key === 'ArrowLeft' ? -1 : 1);
  });
  $('modules').onclick = () => {
    const selectMap = Object.fromEntries(Object.entries(modules).map(([k, [name]]) => [k, name]));
    const layout = (slots) =>
      slots
        .map(
          (v, i) =>
            (i === 0 || i === 3 ? '<h3>' + (i ? '資訊' : '日常') + '</h3>' : '') +
            select(
              'slot' + i,
              '第 ' + ((i % 3) + 1) + ' 格',
              i >= 3 ? { ...selectMap, news: '新聞速覽' } : selectMap,
              v,
            ),
        )
        .join('');
    openPanel(
      'modules',
      '管理模組',
      '<form id="layout-form">' +
        select(
          'display-mode',
          '卡片佈局',
          {
            auto: '基本版面 · 自動選擇 3、9 或 12 張',
            12: '總覽 · 12 張（基本模組）',
            9: '總覽 · 9 張（自選模組）',
            tabs: '分頁 · 每頁 3 張',
          },
          config.display,
        ) +
        select(
          'card-pattern',
          '卡片排列',
          { mosaic: '大小卡拼排', equal: '等大卡格' },
          config.pattern || 'mosaic',
        ) +
        '<p id="layout-hint"></p>' +
        select(
          'rotation',
          '自動輪播',
          { 0: '關閉', 15: '每 15 秒', 30: '每 30 秒', 60: '每分鐘', 300: '每 5 分鐘' },
          config.rotate,
        ) +
        '<div id="slots">' +
        layout(config.slots) +
        '</div><p>在「資訊」選擇「新聞速覽」，大螢幕就會顯示多欄新聞。日程、待辦、便條及自訂日期只儲存在這個瀏覽器。</p>' +
        '<div class="buttons"><button id="reset-widgets" type="button">還原預設</button><button class="primary">套用</button></div></form>',
    );
    $('layout-form').insertAdjacentHTML(
      'beforebegin',
      '<button class="sb-jump" id="jump-wall">' +
        icon('layout-dashboard') +
        '自訂資訊牆 · 加入新卡片' +
        icon('chevron-right') +
        '</button>',
    );
    $('jump-wall').insertAdjacentHTML(
      'beforebegin',
      '<button class="sb-jump" id="jump-auto">' +
        icon('layout-dashboard') +
        '自動排列 · 按畫面分頁' +
        icon('chevron-right') +
        '</button>',
    );
    $('jump-auto').onclick = () => studio.startAuto();
    $('jump-wall').onclick = () => studio.designer.library();
    const explainLayout = () => {
      const mode = $('display-mode').value;
      const expanded = overviewMode(mode);
      $('rotation').disabled = expanded;
      $('layout-hint').textContent = expanded
        ? (mode === '9' || (mode === 'auto' && !largeScreen.matches)
            ? '3 張 AI 用量卡加下方 6 格，重複的格會自動補上其他模組。'
            : '同時顯示 3 張 AI 用量卡和全部 9 個模組。') + '總覽會暫停輪播，按頁籤可返回分頁。'
        : !canExpand.matches && (mode === '9' || mode === '12')
          ? '已選總覽。視窗空間不足時會先使用分頁，可試用橫向或全螢幕。'
          : '按頁籤或左右掃換頁。大螢幕可按「總覽」查看所有卡片。';
    };
    $('display-mode').onchange = explainLayout;
    explainLayout();
    $('reset-widgets').onclick = () => {
      $('display-mode').value = 'auto';
      $('card-pattern').value = 'mosaic';
      explainLayout();
      $('rotation').value = '0';
      $('slots').innerHTML = layout(defaults);
    };
    $('layout-form').onsubmit = (e) => {
      e.preventDefault();
      const picked = config.slots.map((_, i) => $('slot' + i).value);
      for (const group of [0, 3])
        if (new Set(picked.slice(group, group + 3)).size < 3) return toast('請在同一頁揀三個不同的模組。');
      const changedPage = picked.findIndex((v, i) => v !== config.slots[i]);
      clearInfoLink();
      config.display = $('display-mode').value;
      config.pattern = $('card-pattern').value;
      if (config.display === '9' || config.display === '12') config.lastOverview = config.display;
      else if (config.display === 'auto') delete config.lastOverview;
      config.rotate = +$('rotation').value;
      config.slots = picked;
      if (changedPage !== -1) config.page = changedPage < 3 ? 1 : 2;
      save('widgets', config);
      closePanel();
      refreshView();
      toast(
        page === 3
          ? '已顯示 ' + (3 + currentSlots().length) + ' 張卡片'
          : config.rotate
            ? '已開啟自動輪播'
            : '已儲存模組',
      );
    };
  };
  function listTasks() {
    openPanel(
      'tasks',
      '待辦清單',
      '<form id="add-task"><label>新待辦<input autocomplete="off" id="new-task" maxlength="72" required placeholder="輸入要做的事"></label><button class="wide primary">加入清單</button></form><div id="all-tasks"></div>',
    );
    showTasks();
    $('add-task').onsubmit = (e) => {
      e.preventDefault();
      const text = $('new-task').value.trim();
      if (!text) return;
      const tasks = get('tasks', []);
      tasks.push({ text, done: false });
      save('tasks', tasks);
      $('new-task').value = '';
      showTasks();
      paint();
    };
    $('all-tasks').onclick = (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.check !== undefined) toggle(btn.dataset.check);
      else {
        const tasks = get('tasks', []);
        tasks.splice(+btn.dataset.remove, 1);
        save('tasks', tasks);
        paint();
      }
      showTasks();
    };
  }
  function showTasks() {
    $('all-tasks').innerHTML = localList(
      'tasks',
      '清單還未有待辦。',
      (task, i) =>
        '<div class="row"><button class="task ' +
        (task.done ? 'done' : '') +
        '" data-check="' +
        i +
        '">' +
        icon(task.done ? 'square-check' : 'square') +
        '<span>' +
        escape(task.text) +
        '</span></button><button aria-label="刪除待辦" data-remove="' +
        i +
        '">' +
        icon('trash') +
        '</button></div>',
    );
  }
  function toggle(i) {
    const tasks = get('tasks', []);
    if (!tasks[i]) return;
    tasks[i].done = !tasks[i].done;
    save('tasks', tasks);
    paint();
  }
  function writeEntry(id) {
    const isNote = id === 'note';
    openPanel(
      id,
      modules[id][0],
      '<form id="entry">' +
        (isNote
          ? '<label>輸入便條<textarea id="memo" maxlength="500" rows="5"></textarea></label>'
          : '<label>名稱<input id="event-name" maxlength="48" required></label><label>日期<input id="event-date" type="date" required></label>') +
        '<div class="buttons"><button id="clear-entry" type="button">清除</button><button class="primary">儲存</button></div></form>',
    );
    const data = get(id);
    if (isNote) $('memo').value = data || '';
    else {
      $('event-date').value = data?.date || today();
      $('event-name').value = data?.title || '';
    }
    const commit = (value) => {
      save(id, value);
      closePanel();
      paint();
    };
    $('clear-entry').onclick = () => commit(null);
    $('entry').onsubmit = (e) => {
      e.preventDefault();
      if (isNote) return commit($('memo').value.trim());
      if (!$('event-name').value.trim()) return toast('請輸入名稱。');
      commit({ title: $('event-name').value.trim(), date: $('event-date').value });
    };
  }

  function openWidget(id, date = today()) {
    if (id === 'agenda') return openCalendar(date, feeds.holidays?.days || {}, paint);
    if (id === 'tasks') return listTasks();
    if (id === 'countdown' || id === 'note') return writeEntry(id);
    if (id === 'sun') return loadWeather().then(paint);
    if (id.startsWith('retry-')) {
      load(id.slice(6), true);
      toast('重新讀取中…');
      return;
    }
    if (id === 'zones') {
      const names = Object.fromEntries(Object.keys(cities).map((k) => [k, cities[k][0]]));
      openPanel(
        id,
        '世界時間',
        '<form id="cities">' +
          get('zones', ['tokyo', 'london', 'ny'])
            .map((k, i) => select('city' + i, '城市 ' + (i + 1), names, k))
            .join('') +
          '<button class="wide primary">儲存</button></form>',
      );
      $('cities').onsubmit = (e) => {
        e.preventDefault();
        const values = [0, 1, 2].map((i) => $('city' + i).value);
        if (new Set(values).size < 3) return toast('請選擇三個不同城市。');
        save('zones', values);
        closePanel();
        paint();
      };
      return;
    }
    if (id === 'holidays') {
      const rows = Object.entries(feeds.holidays?.days || {}).filter(([d]) => d >= hkDate());
      openPanel(
        id,
        '香港公眾假期',
        '<a class="guide" href="https://data.gov.hk/tc-data/dataset/hk-dpo-statistic-cal" target="_blank" rel="noreferrer">© 香港特別行政區政府 · 1823 / DATA.GOV.HK ' +
          icon('arrow-up-right') +
          '</a><div class="long-list">' +
          (rows.map(([d, text]) => line(d + ' ' + weekday(d), text)).join('') ||
            '<p>未取得更多假期資料。</p>') +
          '</div>',
      );
      return;
    }
    if (id === 'news') {
      newsBoard.openReader(page === 2 ? '' : 'tech');
      return;
    }
    if (id === 'year') {
      const y = new Date().getFullYear(),
        count = days(y + 1 + '-01-01', y + '-01-01'),
        elapsed = days(today(), y + '-01-01');
      openPanel(
        id,
        '年度進度',
        '<p>今日是 ' +
          y +
          ' 年第 ' +
          (elapsed + 1) +
          ' 日，全年共 ' +
          count +
          ' 日。</p><div class="year-grid">' +
          Array.from(
            { length: count },
            (_, i) => '<i class="' + (i === elapsed ? 'now' : i < elapsed ? 'past' : '') + '"></i>',
          ).join('') +
          '</div><p>每格代表一日，橙色代表今日。明日起至年底還有 ' +
          (count - elapsed - 1) +
          ' 日。</p>',
      );
    }
  }
  $('widgets').onclick = (e) => {
    restart();
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.check !== undefined) return toggle(btn.dataset.check);
    if (btn.dataset.date) return openWidget('agenda', btn.dataset.date);
    if (btn.dataset.do) openWidget(btn.dataset.do);
  };
  let lastMinute = -1;
  function update() {
    if (window.Stillboard?.designer?.active()) return;
    if (document.hidden || currentPanel || settings.layout === 'clock') {
      restart();
      return;
    }
    if (page !== 3 && location.hash !== '#info' && config.rotate && seconds() >= nextSwitch) {
      showPage((page + 1) % 3);
      return;
    }
    if (!page) return;
    if (newsPage()) newsBoard.tick();
    else if (seconds() >= nextStory && currentSlots().includes('news')) {
      newsIndex++;
      nextStory = seconds() + 18;
      paint();
    }
    const minute = Math.floor(seconds() / 60);
    if (minute !== lastMinute) {
      lastMinute = minute;
      paint();
    }
  }
  new MutationObserver(() => {
    if (page && currentSlots().includes('sun')) paint();
  }).observe($('weather'), { childList: true });
  window.addEventListener('storage', (e) => {
    if (e.key === 'still.widgets') {
      Object.assign(config, get('widgets', config));
      refreshView();
      return;
    }
    restart();
    paint();
  });
  document.addEventListener('visibilitychange', () => {
    restart();
    if (page && !document.hidden) paint();
  });
  const studio = window.Stillboard;
  studio.restorePage = refreshView;
  studio.articles = () => {
    load('news');
    return feeds.news;
  };
  studio.validArticle = validArticle;
  for (const [id, [title, symbol]] of Object.entries(modules)) {
    studio.register({
      id,
      title,
      icon: symbol,
      configure: () => openWidget(id),
      interval: 30000,
      render(el) {
        if (id === 'agenda' || id === 'holidays') load('holidays');
        if (id === 'news') load('news');
        const [body, label] = content(id);
        el.innerHTML = '<div class="widget-content">' + body + '</div><small>' + escape(label) + '</small>';
        el.onclick = $('widgets').onclick;
      },
    });
  }
  refreshView();
  setInterval(update, 1000);
})();
