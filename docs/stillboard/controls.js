'use strict';
(() => {
  const B = Stillboard,
    privateMode = B.private;
  const buttons = {
    auto: ['layout-dashboard', '自動排列', '按畫面大小分頁'],
    library: ['layout-grid-add', '卡片庫', '加入及排列卡片'],
    schedule: ['clock', '智能情景', '自動切換版面'],
    album: ['layout-dashboard', '電子相架', '選擇相片及播放'],
    trends: ['chart-dots-3', '用量趨勢', '7 日或 30 日'],
    habits: ['droplet', '日常提醒', '飲水、休息、伸展'],
    display: ['bulb', '長開顯示', '像素移位及離線'],
    stories: ['news', '圖文新聞', '分類及掃碼閱讀'],
    ...(privateMode
      ? {
          remote: ['switch-horizontal', '遙距控制', '已配對的裝置'],
          business: ['calendar-event', 'BookingYou 商戶', '今日預約及實收'],
          visitors: ['world', '網站訪客', 'Google Analytics 4'],
          music: ['link', '音樂播放', 'Spotify 或 Apple Music'],
        }
      : {}),
  };
  const modes = {
    office: '辦公室',
    work: '工作',
    bedroom: '睡房',
    lounge: '客廳',
    news: '資訊',
    ai: 'AI 用量',
    daily: '日常',
    clock: '純時鐘',
    frame: '全屏相架',
    board: '返回資訊板',
  };
  B.mode = (mode) => {
    if (!Object.prototype.hasOwnProperty.call(modes, mode)) return;
    if (mode === 'frame') {
      B.frame.play();
      return;
    }
    if (B.frame.active()) B.frame.stop();
    if (mode === 'clock') {
      B.designer.close();
      chooseLayout('clock');
      return;
    }
    chooseLayout('board');
    if (['office', 'work', 'bedroom', 'lounge'].includes(mode)) B.designer.open(mode);
    else if (mode === 'board') B.designer.close();
    else document.querySelector('[data-page="' + { news: 2, ai: 0, daily: 1 }[mode] + '"]').click();
  };
  B.modes = modes;
  const defaults = [
    ['07:00', 'office'],
    ['09:00', 'work'],
    ['18:00', 'frame'],
    ['23:00', 'clock'],
  ];
  let last = '';
  function applySchedule() {
    if (
      document.hidden ||
      currentPanel ||
      document.body.classList.contains('wall-zoom') ||
      $('wall-edit')?.getAttribute('aria-pressed') === 'true'
    )
      return;
    const cfg = get('scenes', {});
    if (!cfg.enabled || !cfg.rules?.length) return;
    const d = new Date(),
      time = two(d.getHours()) + ':' + two(d.getMinutes());
    const matches = cfg.rules.filter(([s]) => s <= time);
    const entry = matches[matches.length - 1] || cfg.rules[cfg.rules.length - 1];
    const token = entry.join('.');
    if (token !== last) {
      last = token;
      B.mode(entry[1]);
    }
  }
  function schedule() {
    const cfg = get('scenes', { enabled: false, rules: defaults });
    const html = cfg.rules
      .map(
        ([time, target], i) =>
          '<div class="fields"><label>開始時間<input id="scene-time' +
          i +
          '" type="time" value="' +
          B.escape(time) +
          '" required></label>' +
          select('scene-mode' + i, '顯示版面', modes, target) +
          '</div>',
      )
      .join('');
    B.panel(
      '智能情景',
      '<form id="sb-rules">' +
        select(
          'scene-enabled',
          '按裝置時間每日切換',
          { off: '關閉', on: '開啟' },
          cfg.enabled ? 'on' : 'off',
        ) +
        html +
        '<p>辦公室預設顯示天氣及交通，工作版面顯示 AI 用量。你可以先在「自訂」更改每套版面。手動切換會維持至下一個時段。</p><button class="primary">儲存情景</button></form>',
    );
    $('sb-rules').onsubmit = (e) => {
      e.preventDefault();
      const rules = cfg.rules
        .map((_, i) => [$('scene-time' + i).value, $('scene-mode' + i).value])
        .sort(([a], [b]) => a.localeCompare(b));
      if (new Set(rules.map((r) => r[0])).size !== rules.length) return toast('各時段請選擇不同開始時間。');
      const enabled = $('scene-enabled').value === 'on';
      save('scenes', { enabled, rules });
      B.close();
      last = '';
      applySchedule();
      toast(enabled ? '已啟用智能情景' : '已關閉智能情景');
    };
  }
  function shift() {
    const n = get('shift', false) ? Math.floor(Date.now() / 60000) % 8 : 0;
    const [x, y] = [
      [0, 0],
      [3, 0],
      [3, 3],
      [0, 3],
      [-3, 3],
      [-3, 0],
      [-3, -3],
      [0, -3],
    ][n];
    document.body.style.setProperty('--drift-x', x + 'px');
    document.body.style.setProperty('--drift-y', y + 'px');
    document.body.classList.toggle('sb-shift', !!get('shift', false));
  }
  let offline = '呢個瀏覽器或連線未支援離線重開，已讀取嘅資料仍可在現有頁面查看。';
  if ('serviceWorker' in navigator && window.isSecureContext) {
    offline = '正在準備離線檔案…';
    navigator.serviceWorker
      .register('./sw.js', { scope: './', updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        offline = '已準備離線重開。斷線時天氣及新聞會標示上次記錄，交通等即時服務需要連線。';
      })
      .catch(() => (offline = '未能準備離線重開，請在有網絡時重新整理。'));
  }
  function display() {
    B.panel(
      '長開顯示',
      select(
        'sb-shift',
        'OLED 像素移位',
        { off: '關閉', on: '每分鐘微移 3 像素' },
        get('shift') ? 'on' : 'off',
      ) +
        '<p>略為移動整個版面，減少固定位置長時間顯示同一內容。不能保證避免烙印，亦可定時切換情景和調暗螢幕。</p><h3>離線模式</h3><p>' +
        offline +
        '</p><button id="sb-shift-save" class="primary">套用</button>',
    );
    $('sb-shift-save').onclick = () => {
      save('shift', $('sb-shift').value === 'on');
      B.close();
      shift();
    };
  }
  const showCard = (id) =>
    B.list()
      .find((c) => c.id === id)
      ?.configure?.();
  // #auto is a one-shot shortcut. Later changes to this profile remain the user's choice.
  B.startAuto = () => {
    if (currentPanel) B.close();
    if (location.hash === '#auto') history.replaceState(null, '', location.pathname + location.search);
    const wall = B.designer;
    if (!wall.auto) return wall.open();
    if (
      !get('wall') &&
      wall.profile() === 'work' &&
      Math.min(innerWidth, innerHeight) >= 1300 &&
      innerWidth >= 2300
    ) {
      const profile = wall.exportProfile();
      const extra = 'holidays year sun moon quote photos countdown kmb citybus aqhi streetcam news'.split(
        ' ',
      );
      const cards = profile.cards.concat(extra.map((id) => ({ id, size: '11' })));
      wall.importProfile({ ...profile, auto: true, cards });
    } else wall.auto(true);
  };
  const actions = {
    auto: B.startAuto,
    library: () => B.designer.library(),
    schedule,
    album: () => showCard('photos'),
    trends: () => showCard('trends'),
    habits: () => showCard('health'),
    display,
    stories: () => B.newsGallery(),
    remote: () => B.remotePanel(),
    business: () => showCard('bookings'),
    visitors: () => showCard('visitors'),
    music: () => showCard('music'),
  };
  B.hub = () => {
    const b = B.panel(
      '更多功能',
      '<div class="sb-menu">' +
        Object.entries(buttons)
          .map(
            ([key, [sym, title, info]]) =>
              `<button data-action="${key}">${icon(sym)}<strong>${title}</strong><small>${info}</small></button>`,
          )
          .join('') +
        '</div><p>' +
        (privateMode
          ? '私人版 · 商業、音樂及遙控只可在 Mac 連線後使用。'
          : '公開版 · 設定及個人記錄只存於這個瀏覽器。配對遙控、私人商業資料及音樂功能在 Mac 版提供。') +
        '</p>',
    );
    b.querySelectorAll('button[data-action]').forEach(
      (btn) => (btn.onclick = () => actions[btn.dataset.action]()),
    );
  };
  $('sb-hub').onclick = B.hub;
  shift();
  setInterval(shift, 30000);
  setInterval(applySchedule, 10000);
  document.addEventListener('visibilitychange', applySchedule);
  window.addEventListener('hashchange', () => {
    if (location.hash === '#auto') B.startAuto();
  });
  const firstVisit = !get('wall') && !get('widgets') && !get('settings') && !get('manual') && !get('pair');
  if (location.hash === '#auto' || (!location.hash && firstVisit && !privateMode)) B.startAuto();
  if (!location.hash) applySchedule();
})();
