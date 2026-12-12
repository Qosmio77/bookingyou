'use strict';
(() => {
  const B = Stillboard,
    esc = B.escape;
  const examples = ['harbour', 'sunset', 'fuji', 'golden', 'twilight'].map(
    (n) => 'assets/' + n + '-photo.jpg',
  );
  let db,
    index = 0,
    cycleAt = 0;
  function album() {
    return (db ??= new Promise((resolve, reject) => {
      const req = indexedDB.open('stillboard.photos', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('files', { autoIncrement: true });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
  }
  async function photosQuery(op, items) {
    const database = await album();
    return new Promise((resolve, reject) => {
      const trx = database.transaction(
        'files',
        op === 'getAll' || op === 'getAllKeys' ? 'readonly' : 'readwrite',
      );
      const store = trx.objectStore('files');
      let result;
      if (op === 'add') items.forEach((file) => store.add(file));
      else result = store[op](...(items || []));
      trx.oncomplete = () => resolve(result?.result);
      trx.onabort = () => reject(trx.error);
    });
  }
  const time = () => Math.max(5, Number(get('photoInterval', 30)) || 30);
  function updateFrame(el) {
    const display = el.querySelector('.sb-frame-info');
    if (!display) return;
    display.querySelector('b').textContent = $('clock').textContent;
    display.querySelector('span').textContent = [
      $('date').textContent,
      document.querySelector('#weather .temp')?.textContent,
      document.querySelector('#weather .temp-detail strong')?.textContent,
      $('weather-time').classList.contains('stale') ? '上次天氣' : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  const frame = document.createElement('section');
  frame.hidden = true;
  frame.id = 'sb-frame';
  frame.setAttribute('aria-label', '電子相架');
  document.body.append(frame);
  let disposeFrame;
  function stop() {
    disposeFrame?.();
    disposeFrame = null;
    frame.replaceChildren();
    frame.hidden = true;
    $('shell').removeAttribute('inert');
    document.body.classList.remove('sb-gallery');
  }
  function play() {
    if (currentPanel) B.close();
    if (!frame.hidden) return;
    if (document.body.classList.contains('wall-zoom')) B.designer.refresh();
    frame.hidden = false;
    document.body.classList.add('sb-gallery');
    $('shell').setAttribute('inert', '');
    frame.innerHTML = '<div id="sb-slide"></div><button aria-label="返回資訊板">' + icon('x') + '</button>';
    const back = frame.querySelector('button');
    back.onclick = stop;
    back.focus();
    disposeFrame = B.mount('photos', $('sb-slide'), { expanded: true, full: true });
  }
  B.frame = { play, stop, active: () => !frame.hidden };
  document.addEventListener('keydown', (e) => {
    if (!frame.hidden && e.key === 'Escape') stop();
  });
  function next() {
    index++;
    cycleAt = Date.now() + time() * 1000;
    B.refresh('photos');
  }
  setInterval(() => {
    if (document.hidden) return;
    const elements = document.querySelectorAll('.sb-photos');
    if (!elements.length) return;
    if (Date.now() >= cycleAt) next();
    else elements.forEach(updateFrame);
  }, 1000);
  async function manage() {
    B.panel(
      '電子相架',
      `<div id="album"><p>預設播放五張實景相。加入自己的相片後只播放你的選擇，檔案只留在這個瀏覽器，清除網站資料會移除副本。</p><label>加入相片<input id="sb-upload" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple></label>${select('sb-speed', '每張停留時間', { 5: '5 秒', 15: '15 秒', 30: '30 秒', 60: '1 分鐘', 300: '5 分鐘' }, time())}<div id="sb-photo-list"></div><div class="buttons"><button id="sb-next">下一張</button><button id="sb-play" class="primary">全屏相架</button></div></div>`,
    );
    const list = $('sb-photo-list'),
      upload = $('sb-upload');
    $('sb-play').onclick = play;
    $('sb-next').onclick = () => {
      next();
      B.close();
    };
    $('sb-speed').onchange = (e) => {
      save('photoInterval', +e.target.value);
      cycleAt = Date.now() + time() * 1000;
    };
    async function show() {
      const files = await photosQuery('getAll'),
        keys = await photosQuery('getAllKeys');
      list.replaceChildren();
      files.forEach((file, i) => {
        const row = document.createElement('button');
        row.innerHTML = icon('trash') + '移除 · ' + esc(file.name);
        row.onclick = async () => {
          try {
            await photosQuery('delete', [keys[i]]);
            await show();
            next();
          } catch {
            toast('未能移除副本');
          }
        };
        list.append(row);
      });
    }
    upload.onchange = async () => {
      const files = Array.from(upload.files);
      if (!files.length) return;
      if (files.some((f) => !/^image\/(jpeg|png|webp|avif)$/.test(f.type) || f.size > 20 * 1024 * 1024))
        return toast('請選擇每張 20 MB 或以下的 JPEG、PNG、WebP 或 AVIF。');
      try {
        upload.disabled = true;
        for (const f of files) {
          const src = URL.createObjectURL(f);
          try {
            const test = new Image();
            test.src = src;
            await test.decode();
          } finally {
            URL.revokeObjectURL(src);
          }
        }
        await photosQuery('add', files);
        upload.value = '';
        await show();
        index = 0;
        cycleAt = 0;
        B.refresh('photos');
        toast('已加入 ' + files.length + ' 張相片');
      } catch {
        toast('無法儲存，請檢查相片格式及裝置空間。');
      } finally {
        upload.disabled = false;
      }
    };
    try {
      await show();
    } catch {
      upload.disabled = true;
      list.textContent = '瀏覽器未開放相片儲存，可繼續播放內置相片。';
    }
  }
  B.register({
    id: 'photos',
    title: '電子相架',
    icon: 'layout-dashboard',
    interval: 3600000,
    configure: manage,
    async render(el, ctx) {
      if (!cycleAt) cycleAt = Date.now() + time() * 1000;
      let src = examples[index % examples.length],
        url;
      try {
        const keys = await photosQuery('getAllKeys');
        if (keys.length) {
          const f = await photosQuery('get', [keys[index % keys.length]]);
          if (f) src = url = URL.createObjectURL(f);
        }
      } catch {}
      el.innerHTML = `<button class="sb-picture" aria-label="${ctx.full ? '下一張相片' : '全屏播放相架'}"><img src="${esc(src)}" alt=""><span class="sb-frame-info"><b></b><span></span></span></button>`;
      updateFrame(el);
      el.querySelector('button').onclick = ctx.full ? next : play;
      return () => {
        if (url) URL.revokeObjectURL(url);
      };
    },
  });
  // Never forward the user's article selections to a QR service.
  const isHN = (item) => /^https:\/\/news\.ycombinator\.com\/item\?id=\d+$/.test(item?.url);
  B.newsGallery = () => {
    openPanel(
      'gallery-news',
      '新聞圖片牆',
      select('sb-channel', '新聞分類', groups, get('articleCategory', 'all')) +
        '<div id="sb-all-news"></div>',
    );
    const host = $('sb-all-news');
    const cleanup = B.mount('headlines', host, { expanded: true, reader: true });
    const watch = new MutationObserver(() => {
      if (!host.isConnected) {
        cleanup();
        watch.disconnect();
      }
    });
    watch.observe($('body'), { childList: true });
    $('sb-channel').onchange = (e) => {
      save('articleCategory', e.target.value);
      B.refresh('headlines');
    };
  };
  function showQR(item) {
    if (!B.validArticle(item.url) && !isHN(item)) return;
    const returnToGallery = currentPanel === 'gallery-news';
    try {
      const code = qrcode(0, 'L');
      code.addData(new URL(item.url).href);
      code.make();
      B.panel(
        '掃碼閱讀',
        '<div class="sb-qr">' +
          code.createSvgTag(5, 24) +
          '</div><p>' +
          esc(item.title) +
          '</p><a class="sb-link" href="' +
          esc(item.url) +
          '" target="_blank" rel="noopener noreferrer">用這部裝置開啟文章 ' +
          icon('arrow-up-right') +
          '</a>' +
          (returnToGallery ? '<button id="sb-back-news">返回圖片牆</button>' : ''),
      );
      if (returnToGallery) $('sb-back-news').onclick = B.newsGallery;
    } catch {
      toast('網址太長，請直接按標題開啟。');
    }
  }
  let job;
  async function popular() {
    const cached = get('popular');
    if (cached?.at > Date.now() - 1200000) return cached;
    if (job) return job;
    job = (async () => {
      const controller = new AbortController(),
        alarm = setTimeout(() => controller.abort(), 9000);
      try {
        const response = await fetch('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30', {
          credentials: 'omit',
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        const items = data.hits
          .filter((x) => /^\d+$/.test(x.objectID) && x.title && Number.isFinite(x.points))
          .sort((a, b) => b.points - a.points)
          .map((x) => ({
            url: 'https://news.ycombinator.com/item?id=' + x.objectID,
            title: String(x.title).slice(0, 180),
            source: 'Hacker News · ' + x.points + ' 分',
          }));
        if (!items.length) throw Error();
        const out = { at: Date.now(), items };
        save('popular', out);
        return out;
      } catch {
        return cached?.at > Date.now() - 86400000 ? { ...cached, stale: true } : null;
      } finally {
        clearTimeout(alarm);
        job = null;
      }
    })();
    return job;
  }
  const groups = { all: '最新', hk: '港聞', world: '國際', tech: 'AI 與科技', hot: '熱門科技' };
  function editNews() {
    B.panel(
      '新聞圖片牆',
      select('sb-category', '新聞分類', groups, get('articleCategory', 'all')) +
        '<p>熱門科技按 Hacker News 首頁文章得分排列。報道有提供縮圖時顯示原圖，其他文章顯示分類封面。按二維碼可用手機接續閱讀。</p><button class="primary" id="sb-save-news">套用</button>',
    );
    $('sb-save-news').onclick = () => {
      save('articleCategory', $('sb-category').value);
      B.close();
      B.refresh('headlines');
    };
  }
  const photoAllowed = (s) =>
    /^https:\/\/(storage\.googleapis\.com\/gweb-uniblog-publish-prod|s\.yimg\.com|media\.wired\.com|technews\.tw|img\.technews\.tw)\//.test(
      s,
    );
  B.register({
    id: 'headlines',
    title: '新聞圖片牆',
    icon: 'news',
    configure: editNews,
    interval: 90000,
    async render(el, ctx) {
      const filter = get('articleCategory', 'all'),
        hot = filter === 'hot';
      const data = hot ? await popular() : B.articles();
      const items = (data?.items || []).filter((a) => {
        if (hot) return isHN(a);
        if (!B.validArticle(a.url)) return false;
        const cat = a.source === 'Yahoo 港聞' ? 'hk' : a.source === 'Yahoo 國際' ? 'world' : 'tech';
        return filter === 'all' || filter === cat;
      });
      const offset = ctx.expanded ? 0 : Math.floor(Date.now() / 90000) % Math.max(1, items.length);
      const shown = [...items.slice(offset), ...items.slice(0, offset)].slice(0, ctx.expanded ? 48 : 4);
      const at = hot ? data?.at / 1000 : data?.updatedAt;
      el.innerHTML = `<button class="sb-link sb-filter">${esc(groups[filter])} · ${data?.stale || data?.ok === false ? '上次 ' : ''}${at ? stamp(at) : '切換分類'} ${icon('chevron-right')}</button><div class="sb-stories">${shown.map((a, i) => `<div class="sb-story"><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${photoAllowed(a.image) ? '<img loading="lazy" referrerpolicy="no-referrer" src="' + esc(a.image) + '" alt="">' : '<i>' + icon(hot ? 'chart-dots-3' : 'news') + '</i>'}<span><small>${esc(a.source)}</small>${esc(a.title)}</span></a><button data-code="${i}" aria-label="掃碼閱讀第 ${i + 1} 則">${icon('qrcode')}</button></div>`).join('') || (data || hot ? '暫時未有新聞，可切換分類。' : '讀取中…')}</div>`;
      if (ctx.reader) {
        const filterLabel = el.querySelector('.sb-filter');
        filterLabel.disabled = true;
        filterLabel.querySelector('svg')?.remove();
      }
      el.querySelectorAll('img').forEach(
        (img) =>
          (img.onerror = () => {
            img.replaceWith(Object.assign(document.createElement('i'), { innerHTML: icon('news') }));
          }),
      );
      el.onclick = (e) => {
        const target = e.target.closest('button');
        if (!target) return;
        if (target.classList.contains('sb-filter')) editNews();
        else showQR(shown[+target.dataset.code]);
      };
    },
  });
})();
