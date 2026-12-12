'use strict';
(() => {
  const B = Stillboard,
    esc = B.escape;
  // Only actual provider observations go into a separate, time-limited series per source.
  const seriesKey = () => (B.private && typeof key !== 'undefined' && key ? 'trends.shared' : 'trends.local');
  const windowKey = (id, item) => id + '.' + (item.minutes ?? 0);
  const timeLabel = (s) =>
    new Date(s * 1000).toLocaleString('zh-HK', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  function capture() {
    const db = get(seriesKey(), {}),
      now = seconds();
    let changed = false;
    for (const id of Object.keys(services)) {
      const sample = B.sample(id);
      const t = sample?.updatedAt;
      if (!Number.isFinite(t) || t > now + 60 || t < now - 31 * 86400 || sample.stale) continue;
      for (const w of sample.windows || []) {
        if (!Number.isFinite(w.used) || w.used < 0 || w.used > 100) continue;
        const k = windowKey(id, w);
        const points = db[k] || [],
          prev = points[points.length - 1];
        if (prev && t <= prev[0]) continue;
        const reset = w.resetAt || 0;
        if (prev && t - prev[0] < 1200 && prev[1] === w.used && prev[2] === reset) continue;
        points.push([t, w.used, reset]);
        db[k] = points.filter((p) => p[0] >= now - 31 * 86400).slice(-5000);
        changed = true;
      }
    }
    if (changed) {
      save(seriesKey(), db);
      B.refresh('trends');
    }
  }
  B.capture = capture;
  capture();
  setInterval(capture, 60000);
  function prediction(points, mins) {
    const last = points[points.length - 1];
    if (!last) return '等待用量記錄';
    const [t, value, reset] = last;
    if (reset && reset <= seconds()) return '已到重置時間，待更新';
    if (value === 100) return '已達額度';
    let i = points.length - 1;
    while (
      i > 0 &&
      points[i - 1][2] === reset &&
      points[i - 1][1] <= points[i][1] &&
      t - points[i - 1][0] < Math.min(86400 * 7, (mins || 1440) * 60)
    )
      i--;
    const [start, base] = points[i];
    if (
      !reset ||
      t - start < 300 ||
      value <= base ||
      seconds() - t > Math.min(86400, Math.max(1800, mins * 15))
    )
      return '暫未有足夠近期記錄估算';
    const end = t + ((100 - value) * (t - start)) / (value - base);
    if (end < seconds()) return '待更新預測';
    return end >= reset ? '按近期速度，重置前仍有餘額' : '預計用盡 · ' + timeLabel(end);
  }
  function trendPanel() {
    const cfg = get('trendPrefs', { days: 7, period: 'first' });
    B.panel(
      'AI 用量趨勢',
      '<form id="trend-form">' +
        select('trend-span', '查看日數', { 7: '近 7 日', 30: '近 30 日' }, cfg.days) +
        select('trend-period', '額度週期', { first: '各平台第一個週期', ...periods }, cfg.period) +
        '<p>每格顯示當日最高已用百分比，空心點代表未有記錄。估算只使用同一重置週期內，相隔至少五分鐘、用量有增加嘅記錄。資料保留喺呢個瀏覽器。</p><div class="buttons"><button type="button" id="clear-history">清除歷史</button><button class="primary">套用</button></div></form>',
    );
    $('trend-form').onsubmit = (e) => {
      e.preventDefault();
      save('trendPrefs', { days: +$('trend-span').value, period: $('trend-period').value });
      B.close();
      B.refresh('trends');
    };
    $('clear-history').onclick = () => {
      if (confirm('清除這個瀏覽器的趨勢記錄？現有額度會保留。')) {
        save(seriesKey(), {});
        capture();
        B.refresh('trends');
        B.close();
      }
    };
  }
  B.register({
    id: 'trends',
    title: 'AI 用量趨勢',
    icon: 'chart-dots-3',
    configure: trendPanel,
    render(el, ctx) {
      const db = get(seriesKey(), {}),
        { days, period } = get('trendPrefs', { days: 7, period: 'first' });
      const ordinal = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
      const today = ordinal(new Date());
      el.innerHTML =
        Object.keys(services)
          .map((id) => {
            const sample = B.sample(id),
              mins =
                period === 'first'
                  ? (sample?.windows?.[0]?.minutes ??
                    Number(
                      Object.keys(db)
                        .find((k) => k.startsWith(id + '.'))
                        ?.split('.')[1] || 0,
                    ))
                  : +period;
            const bars = Array(days).fill(null),
              points = (db[id + '.' + mins] || []).filter(
                ([t]) => today - ordinal(new Date(t * 1000)) < days,
              );
            for (const [t, p] of points) {
              const j = days - 1 - (today - ordinal(new Date(t * 1000)));
              if (j >= 0 && j < days) bars[j] = Math.max(bars[j] || 0, p);
            }
            const last = points[points.length - 1];
            return `<button class="sb-trend" data-trend="${id}"><span>${services[id][0]} <small>${last ? esc(periods[mins] || '') : ''}</small></span><span class="sb-bars">${bars.map((v, j) => `<i title="${j === days - 1 ? '今日' : days - 1 - j + ' 日前'} · ${v == null ? '未記錄' : v + '%'}" style="height:${Math.max(5, v || 0)}%" class="${v == null ? 'missing' : ''}"></i>`).join('')}</span><b>${last ? last[1] + '%' : '＋'}</b><small>${prediction(points, mins)}${ctx.expanded && last ? ' · ' + timeLabel(last[0]) : ''}</small></button>`;
          })
          .join('') +
        '<button class="sb-link">近 ' +
        days +
        ' 日 · 每日高位</button>';
      el.onclick = (e) => {
        const btn = e.target.closest('button');
        if (btn?.dataset.trend) editUsage(btn.dataset.trend);
        else if (btn) trendPanel();
      };
    },
  });
  const lines = [
    ['留一點空白，讓好主意有地方落腳。', 'Leave a little room for a good idea to land.'],
    [
      '今日做好一件事，就有一件事值得記住。',
      'Do one thing well today and you’ll have something worth remembering.',
    ],
    ['望一望遠處，再讀眼前這一行。', 'Look into the distance, then return to the line in front of you.'],
    ['把難題拆細，先做最清楚的一步。', 'Break it down and take the clearest step first.'],
    ['聽完一個答案，留一點時間給下一個問題。', 'Give the next question a moment to arrive.'],
    ['有些路，慢行才看得到風景。', 'Some views only appear when you slow down.'],
    ['一杯水，一次深呼吸，再出發。', 'A glass of water, a deep breath, and off you go.'],
    ['先把想法寫低，明天再打磨。', 'Write the idea down today. Polish it tomorrow.'],
    ['熟悉的街角，也有沒留意過的光。', 'Even a familiar corner can catch a new light.'],
    ['把最清醒的一小時，留給最重要的事。', 'Save your clearest hour for what matters most.'],
    ['做完一小步，也值得停一停欣賞。', 'Pause to enjoy a small step well taken.'],
    ['換個角度看，問題可能小了一半。', 'A change of angle can make a problem feel smaller.'],
    ['每一天都可以再試一次。', 'Every day offers another try.'],
    ['留心別人未說完的話。', 'Listen for the rest of someone’s story.'],
  ];
  B.register({
    id: 'quote',
    title: '每日一句',
    icon: 'notes',
    render(el) {
      const d = new Date();
      const [ch, en] =
        lines[(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) % lines.length];
      el.innerHTML = `<div class="sb-quote"><strong>${ch}</strong><small lang="en">${en}</small></div>`;
    },
  });
  const hans =
    '农闰惊蛰处种满谷芒节龙马鸡猪开纳财盖扫动针灶饰会亲迁发车买卖仓丧坏墙厕筑经络斋结帐订盟伐树导书谢医祈进验产装垣补垫遗归宁乡坟网断酝酿丑启门矿渔猎畜养蚕学栽种缘寿亲问丧剃余诸无庙画裁缝嗣账阳阴历气风电';
  const hant =
    '農閏驚蟄處種滿穀芒節龍馬雞豬開納財蓋掃動針灶飾會親遷髮車買賣倉喪壞牆廁築經絡齋結帳訂盟伐樹導書謝醫祈進驗產裝垣補墊遺歸寧鄉墳網斷醞釀丑啟門礦漁獵畜養蠶學栽種緣壽親問喪剃餘諸無廟畫裁縫嗣賬陽陰曆氣風電';
  const trad = (x) => Array.from(x, (s) => hant[hans.indexOf(s)] || s).join('');
  B.register({
    id: 'lunar',
    title: '農曆與節氣',
    icon: 'calendar-star',
    render(el, ctx) {
      const [y, m, d] = new Date(Date.now() + 28800000).toISOString().slice(0, 10).split('-').map(Number);
      const l = window.StillSolar.fromYmd(y, m, d).getLunar(),
        next = l.getNextJieQi(true);
      const label = l.getJieQi() || next.getName() + ' ' + next.getSolar().toYmd().slice(5).replace('-', '/');
      const acts = (xs) => xs.slice(0, ctx.expanded ? 20 : 3).join('、');
      el.innerHTML = trad(
        `<div class="sb-lines"><strong>${l.getMonthInChinese()}月${l.getDayInChinese()} <small>${l.getYearInGanZhi()}年 · ${label}</small></strong><span>宜　${acts(l.getDayYi())}</span><span>忌　${acts(l.getDayJi())}</span><small>香港日期 · 傳統民俗參考</small></div>`,
      );
    },
  });
  B.register({
    id: 'moon',
    title: '月相與觀星',
    icon: 'moon',
    render(el) {
      const d = new Date(),
        moon = window.StillSunCalc.getMoonIllumination(d);
      const [name, lat, lon, zone] = cities[settings.city] || cities.hk;
      const { night, nightEnd } = window.StillSunCalc.getTimes(d, lat, lon);
      const hour = (v) =>
        Number.isFinite(+v)
          ? v.toLocaleTimeString('zh-HK', {
              timeZone: zone,
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            })
          : '—';
      const angle = Math.round((window.StillSunCalc.getMoonPosition(d, lat, lon).altitude * 180) / Math.PI);
      const phase = Math.round(moon.phase * 8) % 8;
      const labels = ['新月', '眉月', '上弦月', '盈凸月', '滿月', '虧凸月', '下弦月', '殘月'];
      const radius = Math.abs(2 * moon.fraction - 1) * 46;
      el.innerHTML = `<div class="sb-sky"><svg aria-hidden="true" viewBox="0 0 100 100"><circle fill="#202f45" cx="50" cy="50" r="46"/><path fill="#fff4ce" transform="${moon.phase > 0.5 ? 'translate(100 0) scale(-1 1)' : ''}" d="M50 4A46 46 0 0 1 50 96 A${radius} 46 0 0 ${moon.fraction >= 0.5 ? 1 : 0} 50 4"/></svg><div class="sb-lines"><strong>${labels[phase]} · ${Math.round(moon.fraction * 100)}%</strong><span>${name} · ${angle < 0 ? '月亮在地平線下' : '仰角 ' + angle + '°'}</span><small>天文曙光 ${hour(nightEnd)} · 入夜 ${hour(night)}</small></div></div>`;
    },
  });
  const habits = { water: '飲水', pause: '休息', move: '伸展' };
  const resetDue = (id) => {
    const plan = get('habits', {});
    if (plan[id]) plan[id].due = Date.now() + 60000 * plan[id].every;
    save('habits', plan);
    B.refresh('health');
  };
  function habitPanel() {
    const plan = get('habits', {});
    B.panel(
      '日常提醒',
      '<form id="habit-form">' +
        Object.entries(habits)
          .map(([k, title]) =>
            select(
              'habit-' + k,
              title,
              {
                0: '關閉',
                1: '每分鐘',
                15: '每 15 分鐘',
                30: '每 30 分鐘',
                45: '每 45 分鐘',
                60: '每小時',
                90: '每 90 分鐘',
                120: '每兩小時',
              },
              plan[k]?.every || 0,
            ),
          )
          .join('') +
        '<p>開啟資訊板期間顯示畫面提示。裝置休眠時會暫停檢查。</p><button class="primary">儲存提醒</button></form>',
    );
    $('habit-form').onsubmit = (e) => {
      e.preventDefault();
      const result = {};
      for (const id in habits) {
        const every = +$('habit-' + id).value;
        if (every) result[id] = { every, due: Date.now() + every * 60000 };
      }
      save('habits', result);
      B.refresh('health');
      B.close();
    };
  }
  B.register({
    id: 'health',
    title: '日常提醒',
    icon: 'droplet',
    interval: 15000,
    configure: habitPanel,
    render(el) {
      const p = get('habits', {});
      el.innerHTML =
        Object.keys(habits)
          .filter((k) => p[k])
          .map(
            (k) =>
              `<button class="sb-line" data-habit="${k}">${habits[k]}<strong>${Math.max(0, Math.ceil((p[k].due - Date.now()) / 60000))} 分鐘後</strong>${icon('check')}</button>`,
          )
          .join('') || '<button class="sb-link">設定飲水、休息及伸展提醒</button>';
      el.onclick = (e) => {
        const k = e.target.closest('button')?.dataset.habit;
        if (k) {
          resetDue(k);
          toast('已完成' + habits[k]);
        } else habitPanel();
      };
    },
  });
  setInterval(() => {
    if (document.hidden) return;
    const p = get('habits', {}),
      due = Object.keys(habits).filter((k) => p[k]?.due <= Date.now());
    if (due.length) {
      toast('提提你，係時候' + due.map((k) => habits[k]).join('、') + '喇。');
      due.forEach(resetDue);
    }
  }, 5000);
})();
