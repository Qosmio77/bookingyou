'use strict';

// A profile stores only layout choices. Its cards keep using their own data sources.
(() => {
  const board = window.Stillboard;
  if (!board) return;
  const profiles = {
    work: ['工作', 'chatgpt claude gemini trends agenda:12 tasks headlines:21 mtr note health zones lunar'],
    bedroom: ['睡房', 'photos:22 moon sun quote lunar'],
    lounge: ['客廳', 'photos:22 headlines:21 streetcam:21 holidays quote radar mtr'],
    office: ['辦公室', 'chatgpt claude gemini trends agenda:12 tasks headlines:21 kmb citybus aqhi'],
  };
  const sizes = { 11: '標準', 21: '橫向', 12: '直向', 22: '大卡' };
  const intervals = [0, 15, 30, 60, 300];
  // Never enable account-linked cards as a side effect of filling the wall.
  const optIn = new Set(['markets', 'crypto', 'fx', 'uptime', 'music', 'bookings', 'visitors']);
  const has = (o, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(o, key);
  const escape = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const catalog = () => new Map(board.list().map((item) => [item.id, item]));
  const tab = document.createElement('button');
  tab.dataset.page = '4';
  tab.textContent = '自訂';
  tab.setAttribute('aria-pressed', 'false');
  $('usage-title').append(tab);
  const wall = document.createElement('section');
  wall.id = 'wall';
  wall.hidden = true;
  wall.setAttribute('aria-label', '自訂資訊牆');
  document.querySelector('.quota').append(wall);
  wall.innerHTML =
    '<div id="wall-toolbar"><select id="wall-profile" aria-label="選擇版面">' +
    Object.entries(profiles)
      .map(([id, [name]]) => '<option value="' + id + '">' + name + '</option>')
      .join('') +
    '</select><span id="wall-status" role="status"></span>' +
    '<button id="wall-auto" aria-label="自動排列" aria-pressed="false"></button>' +
    '<button id="wall-library">' +
    icon('layout-grid-add') +
    '卡片庫</button>' +
    '<button id="wall-edit" aria-pressed="false">' +
    icon('pencil') +
    '編排</button>' +
    '<button id="wall-cycle">' +
    icon('switch-horizontal') +
    '輪播</button></div>' +
    '<p id="wall-tip" hidden>按住卡片標題拖動，或輕按標題改大小及位置。用鍵盤可按住 Alt 再按方向鍵移位。</p>' +
    '<div id="wall-grid"></div>';
  const grid = $('wall-grid');
  const pages = document.createElement('div');
  pages.id = 'wall-pages';
  pages.hidden = true;
  pages.innerHTML =
    '<button id="wall-prev" aria-label="前頁">' +
    icon('chevron-left') +
    '<span>前頁</span></button><span id="wall-page" role="status"></span>' +
    '<button id="wall-next" aria-label="下一頁"><span>下一頁</span>' +
    icon('chevron-right') +
    '</button>';
  document.querySelector('.usage-controls').prepend(pages);
  let anchor = 0,
    pageSize = 1,
    pageCount = 1;
  const storage = 'wall';
  const saved = get(storage, {});
  let selected = has(profiles, saved.profile) ? saved.profile : 'work';
  let active = false,
    editing = false,
    current,
    gesture,
    focusCard,
    resizeFrame;
  const layouts = {};
  const mounted = new Map();

  function normalize(data) {
    if (!Array.isArray(data?.cards)) return null;
    const available = catalog(),
      seen = new Set(),
      cards = [];
    for (const card of data.cards) {
      if (!available.has(card?.id) || seen.has(card.id)) continue;
      seen.add(card.id);
      cards.push({ id: card.id, size: has(sizes, card.size) ? card.size : '11' });
      if (cards.length === 24) break;
    }
    return cards.length
      ? {
          cards,
          hero: data.hero !== false,
          auto: data.auto === true,
          cycle: intervals.includes(data.cycle) ? data.cycle : 0,
        }
      : null;
  }
  function preset(id) {
    const cards = profiles[id][1].split(' ').map((pair) => {
      const [key, size] = pair.split(':');
      return { id: key, size };
    });
    return normalize({ cards, auto: true }) || { cards: [], hero: true, auto: true, cycle: 0 };
  }
  // Legacy saved boards without a switch stay manual unless exactly equal to a shipped preset.
  function restored(id) {
    const raw = saved.layouts?.[id],
      layout = normalize(raw);
    if (layout && raw.auto === undefined && layout.hero && !layout.cycle) {
      const base = preset(id).cards;
      const n = layout.cards.length;
      layout.auto =
        (base.length === n || (id === 'work' && n === 10)) &&
        layout.cards.every((card, i) => card.id === base[i]?.id && card.size === base[i]?.size);
    }
    return layout;
  }
  function use(id) {
    if (!has(profiles, id)) return false;
    selected = id;
    if (!layouts[id]) layouts[id] = restored(id) || preset(id);
    current = layouts[id];
    $('wall-profile').value = id;
    return true;
  }
  use(selected);
  function persist() {
    const merged = {};
    for (const id of Object.keys(profiles)) {
      const value = layouts[id] || restored(id);
      if (value) merged[id] = value;
    }
    return save(storage, { active, profile: selected, layouts: merged });
  }

  // Pack wide and tall cards into the first free rectangle without overshooting the grid.
  function pack(cards, cols) {
    const cells = [];
    const free = (x, y, w, h) => {
      for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) if (cells[r]?.[c]) return false;
      return true;
    };
    const places = cards.map(({ size }) => {
      const w = Math.min(cols, Number(size[0])),
        h = Number(size[1]);
      for (let y = 0; ; y++) {
        for (let x = 0; x + w <= cols; x++) {
          if (!free(x, y, w, h)) continue;
          for (let r = y; r < y + h; r++) {
            if (!cells[r]) cells[r] = [];
            for (let c = x; c < x + w; c++) cells[r][c] = true;
          }
          return { x, y, w, h };
        }
      }
    });
    return { places, rows: cells.length };
  }
  // Measure in CSS pixels. Device scaling and browser zoom already reduce the viewport.
  // Keep the user's manual sizes intact. Use them where they fit, then balance shorter rows.
  function autoPlan(cards, width, height, gap, scale, first) {
    const maxCols = Math.max(1, Math.min(6, Math.floor((width + gap) / (268 * scale + gap))));
    const rowTarget = width < 560 ? 130 : 142;
    const maxRows = Math.max(1, Math.min(8, Math.floor((height + gap) / (rowTarget * scale + gap))));
    const capacity = Math.min(24, maxRows * maxCols);
    const start = Math.floor(Math.min(first, cards.length - 1) / capacity) * capacity;
    const visible = cards.slice(start, start + capacity);
    const n = visible.length;
    const area = visible.reduce((sum, c) => sum + c.size[0] * c.size[1], 0);
    let best;
    function consider(cols, rows, placed) {
      if (rows > maxRows) return;
      const ratio = ((width + gap) / cols - gap) / Math.max(1, (height + gap) / rows - gap);
      const cost = Math.abs(Math.log(ratio / 2.12)) + (placed ? -0.38 : ((rows * cols - n) / n) * 0.55);
      if (!best || cost < best.cost) best = { cols, rows, places: placed, start, capacity, cost };
    }
    for (let cols = 1; cols <= Math.min(maxCols, n); cols++) {
      consider(cols, Math.ceil(n / cols));
      if (area > n && area % cols === 0 && area <= maxRows * cols && cols > 1) {
        const fitted = pack(visible, cols);
        if (fitted.rows * cols === area) consider(cols, fitted.rows, fitted.places);
      }
    }
    if (!best.places) {
      const { cols, rows } = best;
      const places = [];
      for (let y = 0; y < rows; y++) {
        const count = Math.ceil((n - places.length) / (rows - y));
        // Give extra width to visual cards when the final row would otherwise have gaps.
        const row = visible.slice(places.length, places.length + count);
        const priority = row.map((c, i) => ({
          i,
          rank:
            (c.size[0] === '2' ? 2 : 0) +
            (['photos', 'headlines', 'radar', 'trends', 'streetcam', 'flights'].includes(c.id) ? 1 : 0),
        }));
        priority.sort((a, b) => b.rank - a.rank);
        const widths = row.map(() => 1);
        for (let i = 0; i < cols - count; i++) widths[priority[i % count].i]++;
        let x = 0;
        for (const w of widths) {
          places.push({ x, y, w, h: 1 });
          x += w;
        }
      }
      best.places = places;
    }
    return best;
  }
  function measure() {
    if (!active || !grid.clientWidth || !current.cards.length) return;
    const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;
    const shell = getComputedStyle($('shell'));
    const foot = document.querySelector('footer');
    const bottom =
      foot.offsetHeight +
      parseFloat(shell.paddingBottom) +
      (parseFloat(shell.rowGap) || 0) +
      parseFloat(getComputedStyle(foot).marginTop);
    const usable = innerHeight - (grid.getBoundingClientRect().top + scrollY) - bottom - 1;
    const scale = parseFloat(shell.getPropertyValue('--detail-scale')) || 1;
    let cols,
      places,
      rows,
      start = 0;
    if (current.auto) {
      const plan = autoPlan(current.cards, grid.clientWidth, usable, gap, scale, anchor);
      ({ cols, places, rows, start, capacity: pageSize } = plan);
      pageCount = Math.ceil(current.cards.length / pageSize);
      anchor = Math.min(anchor, current.cards.length - 1);
      $('wall-page').textContent = start / pageSize + 1 + ' / ' + pageCount;
      $('wall-status').textContent = current.cards.length + ' 張卡片 · ' + cols + ' 欄 × ' + rows + ' 行';
    } else {
      const units = current.cards.reduce((sum, c) => sum + c.size[0] * c.size[1], 0);
      const preferred =
        units <= 3 ? units : units === 6 || units === 9 ? 3 : units <= 16 ? 4 : units <= 20 ? 5 : 6;
      cols = Math.max(1, Math.min(preferred, Math.floor((grid.clientWidth + gap) / (246 + gap))));
      ({ places, rows } = pack(current.cards, cols));
      pageCount = 1;
    }
    pages.hidden = pageCount <= 1;
    const stack = !current.auto && cols === 1;
    const min = current.auto ? 96 : stack ? 178 : 138;
    const height = Math.max(min, Math.floor((usable - (rows - 1) * gap) / rows));
    const width = (grid.clientWidth - (cols - 1) * gap) / cols;
    const unit = Math.max(14, Math.min(42, width / 18, height / 10.5));
    grid.style.setProperty('--wall-cols', cols);
    grid.style.setProperty('--wall-unit', unit + 'px');
    grid.style.gridAutoRows = stack ? 'auto' : height + 'px';
    [...grid.children].forEach((cell, i) => {
      const place = places[i - start],
        entry = mounted.get(cell.dataset.widget);
      cell.hidden = !place;
      if (!place) {
        entry.cleanup?.();
        entry.cleanup = null;
        return;
      }
      const { x, y, w, h } = place;
      cell.style.gridColumn = x + 1 + ' / span ' + w;
      cell.style.gridRow = stack ? 'auto' : y + 1 + ' / span ' + h;
      cell.style.height = stack
        ? Math.round(height * (h + (current.cards[i].size[0] === '2' ? 0.35 : 0))) + 'px'
        : '';
      if (!entry.cleanup)
        entry.cleanup = renderContent(cell.dataset.widget, cell.querySelector('.wall-content'), false);
    });
  }
  function turnWall(step) {
    if (!active || !current.auto || pageCount <= 1) return;
    anchor = ((Math.floor(anchor / pageSize) + step + pageCount) % pageCount) * pageSize;
    nextIndex = anchor;
    measure();
    resetCycle();
  }
  $('wall-prev').onclick = () => turnWall(-1);
  $('wall-next').onclick = () => turnWall(1);
  function resize() {
    cancelAnimationFrame(resizeFrame);
    if (active) resizeFrame = requestAnimationFrame(measure);
  }
  if (typeof ResizeObserver !== 'undefined') {
    const watcher = new ResizeObserver(resize);
    for (const el of [
      document.querySelector('.hero'),
      document.querySelector('header'),
      document.querySelector('.usage-top'),
      $('wall-toolbar'),
      wall,
      document.querySelector('footer'),
    ])
      watcher.observe(el);
  }
  window.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);
  new MutationObserver(resize).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-size'],
  });

  function renderContent(id, host, expanded) {
    try {
      host.classList.toggle('widget-agenda', id === 'agenda');
      const cleanup = board.mount(id, host, { expanded });
      if (typeof cleanup === 'function') return cleanup;
    } catch (error) {
      console.error('Stillboard', id, error);
      host.textContent = '暫時未能顯示，請稍後再試。';
    }
    return () => {};
  }
  function iconButton(action, symbol, title) {
    const label = escape(title);
    return (
      '<button data-action="' +
      action +
      '" title="' +
      label +
      '" aria-label="' +
      label +
      '">' +
      icon(symbol) +
      '</button>'
    );
  }
  function cellFor(item) {
    const cell = document.createElement('div');
    cell.className = 'wall-cell tile';
    cell.dataset.widget = item.id;
    cell.setAttribute('role', 'group');
    cell.setAttribute('aria-label', item.title);
    const symbol = /^[a-z0-9-]+$/.test(item.icon || '') ? item.icon : 'layout-dashboard';
    cell.innerHTML =
      '<div class="wall-bar"><button class="wall-title" data-action="size" title="按住移位，輕按調整卡片" aria-label="調整' +
      escape(item.title) +
      '卡片">' +
      (Object.hasOwnProperty.call(services, item.id)
        ? '<img class="icon provider-logo" alt="" draggable="false" src="assets/' +
          services[item.id][1] +
          '.svg">'
        : icon(symbol)) +
      '<span>' +
      escape(item.title) +
      '</span></button><button class="wall-size" data-action="size" hidden></button>' +
      (item.configure ? iconButton('configure', 'settings', '設定' + item.title) : '') +
      iconButton('expand', 'arrows-maximize', '放大' + item.title) +
      '</div><div class="wall-content"></div>';
    return cell;
  }
  function updateToolbar() {
    wall.classList.toggle('wall-editing', editing);
    const auto = $('wall-auto');
    auto.setAttribute('aria-pressed', String(current.auto));
    auto.title = current.auto ? '自動排列已開啟，按此恢復手動排列' : '按可用空間及字體大小自動排列';
    auto.innerHTML = icon(current.auto ? 'check' : 'layout-dashboard') + '<span>自動<span>排列</span></span>';
    $('wall-tip').hidden = !editing;
    $('wall-edit').setAttribute('aria-pressed', String(editing));
    $('wall-edit').innerHTML = editing ? icon('check') + '完成' : icon('pencil') + '編排';
    $('wall-cycle').setAttribute('aria-pressed', String(!!current.cycle));
    $('wall-cycle').innerHTML = icon('switch-horizontal') + (current.cycle ? '輪播中' : '輪播');
    $('wall-status').textContent = current.cards.length + ' 張卡片';
    for (const [i, cell] of [...grid.children].entries()) {
      const { size } = current.cards[i];
      const sizeBtn = cell.querySelector('.wall-size');
      sizeBtn.textContent = size[0] + ' × ' + size[1];
      sizeBtn.hidden = !editing;
      sizeBtn.setAttribute('aria-label', '第 ' + (i + 1) + ' 張卡片 ' + sizes[size] + '，調整大小及位置');
    }
    resize();
  }
  function unmountAll() {
    for (const { cleanup } of mounted.values()) cleanup?.();
    mounted.clear();
    grid.replaceChildren();
  }
  // Reuse live nodes and subscriptions when a card is reordered or resized.
  function render() {
    if (!active) return;
    const available = catalog();
    document.body.classList.toggle('wall-no-hero', !current.hero);
    for (const [id, entry] of mounted) {
      if (current.cards.some((card) => card.id === id)) continue;
      entry.cleanup?.();
      entry.cell.remove();
      mounted.delete(id);
    }
    current.cards.forEach(({ id }, i) => {
      if (!mounted.has(id)) {
        const cell = cellFor(available.get(id));
        grid.append(cell);
        mounted.set(id, { cell, cleanup: null });
      }
      const { cell } = mounted.get(id);
      if (grid.children[i] !== cell) grid.insertBefore(cell, grid.children[i] || null);
    });
    updateToolbar();
    resetCycle();
  }

  function apply(layout) {
    current = layouts[selected] = layout;
    persist();
    render();
  }
  function open(profile) {
    if (profile && !has(profiles, profile)) return false;
    if (board.frame?.active()) board.frame.stop();
    endGesture();
    collapse();
    editing = false;
    use(profile || selected);
    anchor = nextIndex = 0;
    if (location.hash === '#info') history.replaceState(null, '', location.pathname + location.search);
    if (settings.layout === 'clock') chooseLayout('board');
    active = true;
    wall.hidden = false;
    document.body.classList.remove('mosaic', 'news-view', 'stacked', 'compact-overview');
    document.body.classList.add('wall-page', 'overview');
    for (const b of document.querySelectorAll('.views button'))
      b.setAttribute('aria-pressed', String(b === tab));
    persist();
    render();
    return true;
  }
  function close() {
    if (!active) return;
    endGesture();
    collapse();
    active = editing = false;
    wall.hidden = true;
    pages.hidden = true;
    unmountAll();
    document.body.classList.remove('wall-page', 'wall-no-hero', 'overview');
    if (location.hash === '#wall') history.replaceState(null, '', location.pathname + location.search);
    persist();
    board.restorePage();
  }
  tab.onclick = () => open();
  $('wall-profile').onchange = (event) => open(event.target.value);
  function setAuto(enabled = true) {
    if (!active) open();
    editing = false;
    anchor = nextIndex = 0;
    apply({ ...current, auto: !!enabled });
    return current.auto;
  }
  $('wall-auto').onclick = () => setAuto(!current.auto);
  $('wall-edit').onclick = () => {
    if (current.auto) setAuto(false);
    editing = !editing;
    resetCycle();
    updateToolbar();
  };
  $('usage-title').addEventListener(
    'click',
    (event) => {
      const button = event.target.closest('[data-page]');
      if (active && button && button !== tab) close();
    },
    true,
  );
  window.addEventListener('hashchange', () => {
    if (location.hash === '#info') close();
    if (location.hash === '#wall') open();
  });
  // Prevent horizontal card interactions from turning a regular dashboard page.
  for (const type of ['touchstart', 'touchend'])
    wall.addEventListener(type, (event) => event.stopPropagation(), { passive: true });

  function library() {
    if (currentPanel) closePanel();
    if (!active) open();
    const available = catalog();
    const ordered = [...new Set([...current.cards.map(({ id }) => id), ...available.keys()])];
    let draft = current.cards.map((card) => ({ ...card }));
    openPanel(
      'wall-library',
      profiles[selected][0] + ' · 卡片庫',
      '<form id="wall-form"><div class="wall-library-top"><label>一鍵排列' +
        '<select id="wall-fill"><option value="">保留目前大小</option>' +
        [4, 6, 9, 12, 16, 20, 24].map((n) => '<option value="' + n + '">' + n + ' 張標準卡</option>').join('') +
        '</select></label><label>頂部區域<select id="wall-hero"><option value="yes">時鐘及天氣</option>' +
        '<option value="no">只顯示卡片</option></select></label></div>' +
        '<p>可選 1 至 24 張。一鍵排列會依次保留已選卡片，再補上其他卡片。私人及財經卡片由你自行加入。</p>' +
        '<div class="wall-options">' +
        ordered
          .map(
            (id) =>
              '<label><input type="checkbox" value="' +
              escape(id) +
              '"><span>' +
              escape(available.get(id).title) +
              '</span></label>',
          )
          .join('') +
        '</div>' +
        '<div class="buttons wall-commit"><button type="button" id="wall-reset">還原版面</button>' +
        '<button class="primary" id="wall-apply"></button></div></form>',
    );
    const form = $('wall-form'),
      hero = $('wall-hero'),
      fill = $('wall-fill'),
      submit = $('wall-apply');
    const checkboxes = [...form.querySelectorAll('input')];
    hero.value = current.hero ? 'yes' : 'no';
    const sync = () => {
      for (const checkbox of checkboxes) {
        checkbox.checked = draft.some(({ id }) => id === checkbox.value);
        checkbox.disabled = !checkbox.checked && draft.length >= 24;
        checkbox.parentElement.classList.toggle('chosen', checkbox.checked);
      }
      submit.disabled = !draft.length;
      submit.textContent = '套用 ' + draft.length + ' 張';
    };
    for (const input of checkboxes)
      input.onchange = () => {
        fill.value = '';
        if (input.checked) draft.push({ id: input.value, size: '11' });
        else draft = draft.filter(({ id }) => id !== input.value);
        sync();
      };
    fill.onchange = () => {
      if (!fill.value) {
        draft = current.cards.map((card) => ({ ...card }));
      } else {
        const count = +fill.value;
        const eligible = ordered.filter((id) => !optIn.has(id) && !available.get(id).private);
        const keys = new Set([...draft.map(({ id }) => id), ...eligible]);
        draft = [...keys].slice(0, count).map((id) => ({ id, size: '11' }));
        if (draft.length < count) toast('現有 ' + draft.length + ' 張可自動加入，其餘可手動揀選。');
      }
      sync();
    };
    $('wall-reset').onclick = () => {
      draft = preset(selected).cards;
      hero.value = 'yes';
      fill.value = '';
      sync();
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!draft.length || draft.length > 24) return;
      closePanel();
      apply({ ...current, cards: draft, hero: hero.value === 'yes' });
    };
    sync();
  }
  $('wall-library').onclick = library;

  function move(id, to, size, refocus = false) {
    const cards = [...current.cards];
    const from = cards.findIndex((x) => x.id === id);
    if (from < 0) return;
    const [card] = cards.splice(from, 1);
    cards.splice(Math.min(cards.length, Math.max(0, to)), 0, { id, size: size || card.size });
    apply({ ...current, cards, auto: false });
    if (refocus) mounted.get(id).cell.querySelector('.wall-title').focus();
  }
  function adjust(id) {
    const pos = current.cards.findIndex((card) => card.id === id);
    const items = catalog();
    const currentSize = current.cards[pos].size;
    openPanel(
      'wall-size',
      items.get(id).title,
      '<form id="wall-adjust"><div class="wall-shapes">' +
        ['11', '21', '12', '22']
          .map((size) => {
            const shape = '<i class="wall-shape" data-shape="' + size + '" aria-hidden="true"></i>';
            return (
              '<button type="button" value="' +
              size +
              '">' +
              shape +
              sizes[size] +
              '<small>' +
              size[0] +
              ' × ' +
              size[1] +
              '</small></button>'
            );
          })
          .join('') +
        '</div><p>' +
        (current.auto ? '套用大小或位置後會切換至手動排列。' : '') +
        '小螢幕會排成單欄，較大的卡片會加高。</p>' +
        '<label>排列位置<select id="wall-position">' +
        current.cards
          .map(
            (card, i) =>
              '<option value="' + i + '">' + (i + 1) + ' · ' + escape(items.get(card.id).title) + '</option>',
          )
          .join('') +
        '</select></label><div class="buttons">' +
        (current.cards.length > 1 ? '<button type="button" id="wall-remove">移除卡片</button>' : '') +
        '<button class="primary">套用</button></div></form>',
    );
    let size = currentSize;
    const buttons = [...document.querySelectorAll('.wall-shapes button')];
    const choose = (value) => {
      size = value;
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.value === size));
    };
    for (const button of buttons) button.onclick = () => choose(button.value);
    choose(size);
    $('wall-position').value = String(pos);
    if ($('wall-remove'))
      $('wall-remove').onclick = () => {
        closePanel();
        apply({ ...current, cards: current.cards.filter((card) => card.id !== id) });
        $('wall-library').focus({ preventScroll: true });
      };
    $('wall-adjust').onsubmit = (event) => {
      event.preventDefault();
      const target = Number($('wall-position').value);
      closePanel();
      move(id, target, size, true);
    };
  }
  grid.addEventListener('click', (event) => {
    const button = event.target.closest('.wall-bar button');
    if (!button) return;
    const id = button.closest('.wall-cell').dataset.widget;
    if (button.dataset.action === 'size') adjust(id);
    else if (button.dataset.action === 'configure') catalog().get(id)?.configure?.();
    else expand(id);
  });

  // Only the heading captures touch, so scrolling and buttons inside a card still work.
  let ignoredClick = 0;
  function endGesture() {
    if (!gesture) return;
    const { hold, cell, target, proxy, pointerId } = gesture;
    gesture = null;
    clearTimeout(hold);
    const title = cell.querySelector('.wall-title');
    if (title.hasPointerCapture(pointerId)) title.releasePointerCapture(pointerId);
    target?.classList.remove('wall-target');
    cell.classList.remove('wall-lift');
    if (proxy) {
      proxy.remove();
      ignoredClick = performance.now() + 400;
    }
  }
  function trackPointer(x, y) {
    const { proxy, cell, target } = gesture;
    proxy.style.left = x + 'px';
    proxy.style.top = y + 'px';
    const hit = document.elementFromPoint(x, y)?.closest('#wall-grid .wall-cell');
    target?.classList.remove('wall-target');
    gesture.target = hit === cell ? null : hit;
    gesture.target?.classList.add('wall-target');
  }
  function lift() {
    if (!gesture || gesture.proxy) return;
    const { x, y, cell } = gesture;
    gesture.proxy = document.createElement('span');
    gesture.proxy.className = 'wall-ghost';
    gesture.proxy.textContent = cell.getAttribute('aria-label');
    document.body.append(gesture.proxy);
    cell.classList.add('wall-lift');
    trackPointer(x, y);
  }
  grid.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('.wall-title') || event.button !== 0 || !event.isPrimary) return;
    const cell = event.target.closest('.wall-cell');
    endGesture();
    gesture = {
      cell,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      hold: setTimeout(lift, 350),
    };
    // Capture on the button to preserve a native click on a normal tap.
    const title = cell.querySelector('.wall-title');
    title.setPointerCapture(event.pointerId);
  });
  grid.addEventListener('pointermove', (event) => {
    if (gesture?.pointerId !== event.pointerId) return;
    const x = event.clientX,
      y = event.clientY;
    if (!gesture.proxy && Math.hypot(x - gesture.x, y - gesture.y) > 6) lift();
    if (!gesture.proxy) return;
    const dy = y < 68 ? -20 : y > innerHeight - 54 ? 20 : 0;
    if (dy) window.scrollBy(0, dy);
    trackPointer(x, y);
  });
  grid.addEventListener('pointerup', (event) => {
    if (gesture?.pointerId !== event.pointerId) return;
    const { target, cell } = gesture;
    endGesture();
    if (target)
      move(
        cell.dataset.widget,
        current.cards.findIndex((c) => c.id === target.dataset.widget),
      );
  });
  for (const type of ['pointercancel', 'lostpointercapture'])
    grid.addEventListener(type, (event) => {
      if (gesture?.pointerId === event.pointerId) endGesture();
    });
  grid.addEventListener('contextmenu', (event) => {
    if (event.target.closest('.wall-title')) event.preventDefault();
  });
  grid.addEventListener(
    'click',
    (event) => {
      if (event.detail && performance.now() < ignoredClick && event.target.closest('.wall-title')) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true,
  );
  window.addEventListener('blur', endGesture);
  grid.addEventListener('keydown', (event) => {
    if (!event.altKey || !event.target.closest('.wall-title')) return;
    const cols = +grid.style.getPropertyValue('--wall-cols') || 1;
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[event.key];
    if (!delta) return;
    event.preventDefault();
    const id = event.target.closest('.wall-cell').dataset.widget;
    const from = current.cards.findIndex((card) => card.id === id);
    move(id, from + delta, null, true);
    $('wall-status').textContent = '第 ' + (current.cards.findIndex((card) => card.id === id) + 1) + ' 張';
  });

  // Temporary spotlight uses a separate mount so live tiles retain their scroll and state.
  const spot = document.createElement('div');
  spot.id = 'wall-spot';
  spot.hidden = true;
  spot.setAttribute('role', 'dialog');
  spot.setAttribute('aria-modal', 'true');
  spot.setAttribute('aria-labelledby', 'wall-spot-label');
  spot.innerHTML =
    '<div class="wall-spot-top"><h2 id="wall-spot-label"></h2><span id="wall-index"></span>' +
    iconButton('prev', 'chevron-left', '上一張卡片') +
    iconButton('next', 'chevron-right', '下一張卡片') +
    iconButton('close', 'arrows-minimize', '返回資訊牆') +
    '</div><div class="wall-content"></div>';
  document.body.insertBefore(spot, $('overlay'));
  const detail = spot.querySelector('.wall-content');
  const back = spot.querySelector('[data-action="close"]');
  let nextSpot = Infinity,
    nextIndex = 0;
  function resetCycle() {
    nextSpot = current.cycle ? Date.now() + current.cycle * 1000 : Infinity;
  }
  function collapse() {
    if (!focusCard) return;
    const { cleanup, previous, index } = focusCard;
    focusCard = null;
    cleanup();
    detail.replaceChildren();
    spot.hidden = true;
    $('shell').removeAttribute('inert');
    document.body.classList.remove('wall-zoom');
    if (current.auto) {
      anchor = index;
      nextIndex = (index + 1) % current.cards.length;
      measure();
    }
    if (previous?.isConnected && !previous.closest?.('[hidden]')) previous.focus({ preventScroll: true });
    else if (!pages.hidden) $('wall-next').focus({ preventScroll: true });
    resetCycle();
  }
  function expand(id, automatic = false) {
    const index = current.cards.findIndex((x) => x.id === id);
    const item = catalog().get(id);
    if (!item || index < 0) return;
    const previous = focusCard?.previous || document.activeElement;
    focusCard?.cleanup();
    detail.replaceChildren();
    detail.scrollTop = 0;
    $('wall-spot-label').textContent = item.title;
    $('wall-index').textContent = index + 1 + ' / ' + current.cards.length;
    spot.hidden = false;
    spot.dataset.widget = id;
    $('shell').setAttribute('inert', '');
    document.body.classList.add('wall-zoom');
    focusCard = {
      index,
      previous,
      cleanup: renderContent(id, detail, true),
      until: automatic ? Date.now() + 8000 : Infinity,
    };
    back.focus({ preventScroll: true });
  }
  function stepSpot(delta) {
    const n = current.cards.length;
    expand(current.cards[(focusCard.index + delta + n) % n].id);
  }
  spot.addEventListener('click', (e) => {
    const action = e.target.closest('.wall-spot-top button')?.dataset.action;
    if (action === 'close') collapse();
    if (action === 'prev' || action === 'next') stepSpot(action === 'next' ? 1 : -1);
  });
  for (const type of ['pointerdown', 'wheel'])
    spot.addEventListener(
      type,
      () => {
        if (focusCard) focusCard.until = Infinity;
      },
      { passive: true },
    );
  document.addEventListener(
    'keydown',
    (e) => {
      if (!active || currentPanel || settings.layout === 'clock' || board.frame?.active()) return;
      if (e.key === 'Escape') {
        if (gesture) endGesture();
        else if (focusCard) collapse();
        else if (editing) $('wall-edit').click();
      }
      if (focusCard) focusCard.until = Infinity;
      if (e.target.closest('select,input,textarea') || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (focusCard) stepSpot(e.key === 'ArrowRight' ? 1 : -1);
        else turnWall(e.key === 'ArrowRight' ? 1 : -1);
      }
    },
    true,
  );
  $('wall-cycle').onclick = () => {
    openPanel(
      'wall-cycle',
      '自動放大輪播',
      '<form id="wall-cycle-options"><label>每次返回資訊牆後<select id="wall-delay">' +
        intervals
          .map(
            (s) =>
              '<option value="' +
              s +
              '">' +
              (s ? '等候 ' + (s < 60 ? s + ' 秒' : s / 60 + ' 分鐘') : '關閉輪播') +
              '</option>',
          )
          .join('') +
        '</select></label><p>依次放大每張卡片 8 秒，然後返回資訊牆。輕按放大畫面會暫停，按右上角返回。</p>' +
        '<button class="primary">套用</button></form>',
    );
    $('wall-delay').value = current.cycle;
    $('wall-cycle-options').onsubmit = (event) => {
      event.preventDefault();
      current.cycle = +$('wall-delay').value;
      closePanel();
      editing = false;
      updateToolbar();
      persist();
      resetCycle();
    };
  };
  setInterval(() => {
    if (!active || !current.cycle || !current.cards.length) return;
    if (
      gesture ||
      currentPanel ||
      editing ||
      document.hidden ||
      settings.layout === 'clock' ||
      board.frame?.active()
    ) {
      resetCycle();
      return;
    }
    if (focusCard) {
      if (Date.now() >= focusCard.until) collapse();
    } else if (Date.now() >= nextSpot) {
      expand(current.cards[nextIndex++ % current.cards.length].id, true);
    }
  }, 1000);
  for (const type of ['pointerdown', 'keydown', 'wheel'])
    document.addEventListener(
      type,
      () => {
        if (active) resetCycle();
      },
      { passive: true },
    );

  board.designer = {
    auto: setAuto,
    isAuto: () => current.auto,
    open,
    close,
    library,
    profile: () => selected,
    active: () => active,
    selectProfile: (id) => open(id),
    exportProfile: () => ({ profile: selected, ...normalize(current) }),
    importProfile: (data) => {
      const next = normalize(data);
      if (!next || (data.profile && !has(profiles, data.profile))) return false;
      layouts[data.profile || selected] = next;
      return open(data.profile || selected);
    },
    refresh: () => {
      if (!active) return;
      collapse();
      unmountAll();
      render();
    },
  };
  if (location.hash === '#wall' || (saved.active && !location.hash && settings.layout !== 'clock')) open();
})();
