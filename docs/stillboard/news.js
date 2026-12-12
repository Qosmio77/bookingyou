'use strict';

// Only the information tab uses the large reader. A compact news widget stays on the overview.
function createNewsBoard({ escape, validArticle, shortcuts = [], reload }) {
  const board = $('news-board');
  const grid = $('news-grid');
  const filter = $('news-filter');
  const rotation = $('news-rotate');
  const cycle = 45;
  let automatic = get('newsRotation', true);
  let deadline = 0,
    offset = 0,
    columns = 1,
    rows = 1;
  let items = [],
    filtered = [],
    data,
    fetching = false;
  const local = 'Yahoo 港聞',
    world = 'Yahoo 國際';
  const isTech = (item) => item.source !== local && item.source !== world;
  const colors = new Map([
    [local, 0],
    [world, 1],
    ['Google 台灣', 2],
    ['Google AI', 2],
    ['WIRED AI', 3],
  ]);
  const capacity = () => columns * rows;
  const pages = () => Math.max(1, Math.ceil(filtered.length / capacity()));
  const resetTimer = () => {
    deadline = seconds() + cycle;
  };
  const selectStories = (source) =>
    items.filter((item) => !source || (source === 'tech' ? isTech(item) : item.source === source));

  function options() {
    const names = [...new Set(items.map((item) => item.source))];
    const choice = (value, label) => '<option value="' + escape(value) + '">' + escape(label) + '</option>';
    return (
      choice('', '全部來源') +
      (items.some(isTech) && items.some((s) => !isTech(s)) ? choice('tech', 'AI 與科技') : '') +
      names.map((name) => choice(name, name)).join('')
    );
  }
  function entry(item) {
    if (!colors.has(item.source)) colors.set(item.source, colors.size % 5);
    const date = item.publishedAt
      ? '<time datetime="' +
        new Date(item.publishedAt * 1000).toISOString() +
        '">' +
        stamp(item.publishedAt) +
        '</time>'
      : '';
    return (
      '<a class="news-story" href="' +
      escape(item.url) +
      '" target="_blank" rel="noopener noreferrer" title="' +
      escape(item.title) +
      '">' +
      '<span class="news-meta"><b data-color="' +
      colors.get(item.source) +
      '">' +
      escape(item.source) +
      '</b>' +
      date +
      '</span>' +
      '<span class="news-title">' +
      escape(item.title) +
      '</span></a>'
    );
  }
  function status() {
    if (fetching) return '更新中…';
    if (!items.length) return data ? '暫時未能取得新聞' : '讀取中…';
    return (data.ok ? '' : '上次 · ') + stamp(data.updatedAt);
  }
  function draw() {
    if (board.hidden) return;
    const count = capacity();
    const page = Math.min(Math.floor(offset / count), pages() - 1);
    offset = page * count;
    const visible = filtered.slice(offset, offset + count);
    $('news-count').textContent = filtered.length ? filtered.length + ' 則' : '';
    $('news-updated').textContent = status();
    $('news-refresh').disabled = fetching;
    $('news-position').textContent = page + 1 + ' / ' + pages();
    $('news-controls').hidden = pages() < 2;
    rotation.setAttribute('aria-pressed', String(automatic));
    rotation.title = automatic ? '暫停新聞輪播' : '每 45 秒輪播新聞';
    rotation.setAttribute('aria-label', rotation.title);
    filter.hidden = !items.length;
    // Redistribute short result sets instead of leaving empty rows below a filtered feed.
    let across = Math.min(columns, visible.length || 1);
    if (visible.length <= count / 2) {
      across = Math.min(across, Math.max(1, Math.ceil(Math.sqrt((visible.length * columns) / rows))));
      if (across > 2 && visible.length % across && visible.length % (across - 1) === 0) across--;
    }
    const down = Math.max(1, Math.ceil(visible.length / across));
    grid.style.setProperty('--columns', across);
    grid.style.setProperty('--rows', down);
    grid.classList.toggle('spacious', rows >= down * 1.55);
    const html =
      visible.map(entry).join('') ||
      '<div class="news-empty">' + (fetching ? '正在讀取新聞…' : '未能取得新聞，請稍後再試。') + '</div>';
    if (html !== draw.previous) {
      const focused = grid.contains(document.activeElement) ? document.activeElement : null;
      grid.innerHTML = html;
      draw.previous = html;
      if (focused) {
        const same = [...grid.children].find((a) => a.href === focused.href);
        (same || $('news-all')).focus({ preventScroll: true });
      }
    }
  }
  // Fit the real available space after browser zoom, custom fonts and weather text have been laid out.
  function measure() {
    if (board.hidden || !grid.clientWidth || !grid.clientHeight) return;
    const size = parseFloat(getComputedStyle(grid).fontSize);
    columns = Math.max(1, Math.min(5, Math.floor(grid.clientWidth / (size * 20))));
    rows = Math.max(1, Math.min(8, Math.floor(grid.clientHeight / (size * 4.85))));
    draw();
  }
  if (window.ResizeObserver) new ResizeObserver(measure).observe(grid);
  else window.addEventListener('resize', measure);
  new MutationObserver(measure).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-size'],
  });
  function sync(feed, pending) {
    const changed = feed !== data;
    fetching = pending;
    if (changed) {
      data = feed;
      items = (data?.items || []).filter((item) => item.title && item.source && validArticle(item.url));
      const previous = filter.value || get('newsSource', '');
      filter.innerHTML = options();
      filter.value = previous;
      if (filter.selectedIndex < 0) filter.value = '';
      filtered = selectStories(filter.value);
      if (offset >= filtered.length) offset = 0;
      resetTimer();
    }
    if (currentPanel === 'news') renderReader(changed);
    measure();
  }
  function move(direction) {
    offset = ((Math.floor(offset / capacity()) + direction + pages()) % pages()) * capacity();
    resetTimer();
    draw();
  }
  function tick() {
    if (board.hidden || !automatic || pages() < 2 || grid.contains(document.activeElement)) {
      resetTimer();
      return;
    }
    if (seconds() >= deadline) move(1);
  }
  filter.onchange = () => {
    filtered = selectStories(filter.value);
    save('newsSource', filter.value);
    offset = 0;
    resetTimer();
    draw();
  };
  $('news-prev').onclick = () => move(-1);
  $('news-next').onclick = () => move(1);
  rotation.onclick = () => {
    automatic = !automatic;
    save('newsRotation', automatic);
    resetTimer();
    draw();
  };
  $('news-refresh').onclick = reload;
  $('news-all').onclick = () => openReader(filter.value);
  board.addEventListener('pointerdown', resetTimer);
  board.addEventListener('pointermove', resetTimer);
  board.addEventListener('focusin', resetTimer);

  // The full list is also available on a phone. It never rotates or truncates a title.
  function renderReader(updateOptions) {
    const select = $('reader-filter');
    if (updateOptions) {
      const previous = select.value;
      select.innerHTML = options();
      select.value = previous;
      if (select.selectedIndex < 0) select.value = '';
    }
    select.hidden = !items.length;
    $('reader-refresh').disabled = fetching;
    const list = selectStories(select.value);
    $('reader-status').textContent = (list.length ? list.length + ' 則 · ' : '') + status();
    const body = $('reader-list');
    const visible = list.length ? list : fetching ? [] : shortcuts;
    if (updateOptions || !items.length) body.innerHTML = visible.map(entry).join('');
  }
  function openReader(source = '') {
    openPanel(
      'news',
      '新聞速覽',
      '<div class="reader-tools"><select id="reader-filter" aria-label="篩選新聞來源">' +
        options() +
        '</select>' +
        '<span id="reader-status"></span><button id="reader-refresh" aria-label="更新新聞">' +
        icon('refresh') +
        '</button></div>' +
        '<button id="open-photo-news">圖文新聞與二維碼</button><div id="reader-list"></div>',
    );
    const select = $('reader-filter');
    select.value = source;
    if (select.selectedIndex < 0) select.value = '';
    select.onchange = () => {
      renderReader(true);
      dialog.scrollTop = 0;
    };
    $('open-photo-news').onclick = () => Stillboard.newsGallery();
    $('reader-refresh').onclick = reload;
    renderReader(true);
  }
  return { sync, tick, resetTimer, openReader, isTech };
}
