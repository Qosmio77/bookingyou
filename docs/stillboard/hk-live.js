'use strict';

// Hong Kong open data / data.gov.hk. All board times in these cards are HKT.
// Only the active selection is polled. Timetables are never inferred from old ETAs.
(() => {
  const board = window.Stillboard;
  const esc = board.escape;
  const minute = 60000;
  const hour = 60 * minute;
  const localTime = (ms) => new Date(ms + 8 * hour).toISOString().slice(11, 16);
  const hkTime = (s) => Date.parse(String(s).replace(' ', 'T') + '+08:00');
  const selectOptions = (items, choice) =>
    Object.entries(items)
      .map(
        ([key, label]) =>
          '<option value="' +
          esc(key) +
          '"' +
          (String(choice) === key ? ' selected' : '') +
          '>' +
          esc(label) +
          '</option>',
      )
      .join('');
  const link = (url, text) =>
    '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(text) + '</a>';
  const line = (text) => '<div class="hk-line">' + esc(text) + '</div>';
  const footer = (source, ms, stale = false) =>
    '<div class="hk-stamp">' +
    source +
    (Number.isFinite(ms)
      ? '<span' +
        (stale ? ' class="hk-old"' : '') +
        '>' +
        (stale ? '舊資料 · ' : '') +
        (Date.now() - ms > 12 * hour ? new Date(ms + 8 * hour).toISOString().slice(5, 10) + ' ' : '') +
        localTime(ms) +
        '</span>'
      : '') +
    '</div>';
  function panel(title, html) {
    return board.panel(title, '<form class="hk-form">' + html + '</form>').querySelector('.hk-form');
  }
  function apply(id, data) {
    if (save('hk.' + id, data)) {
      board.close();
      board.refresh(id);
    }
  }
  const requests = new Map();
  async function load(url, ttl, decode = (r) => r.json()) {
    const now = Date.now();
    const hit = requests.get(url);
    if (hit && now < hit.expires) return hit.promise;
    for (const [key, value] of requests) if (value.expires <= now) requests.delete(key);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 12000);
    const promise = fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: ctl.signal,
      cache: 'no-cache',
    })
      .then((r) => {
        if (!r.ok) throw Error('unavailable');
        return decode(r);
      })
      .catch((error) => {
        requests.delete(url);
        throw error;
      })
      .finally(() => clearTimeout(timer));
    requests.set(url, { promise, expires: now + ttl });
    return promise;
  }

  // The first entry is active. Changing a choice retains the other saved stops.
  const defaults = {
    mtr: { line: 'TWL', station: 'ADM', dir: 'both' },
    kmb: {
      route: '1A',
      dir: 'O',
      service: '1',
      stop: 'A3ADFCDF8487ADB9',
      seq: 1,
      name: '中秀茂坪',
      dest: '尖沙咀碼頭',
    },
    citybus: { route: '8', dir: 'O', service: '1', stop: '001306', seq: 1, name: '杏花邨', dest: '會展站' },
  };
  function busDefault(id) {
    // Show a running overnight route on first visit. A saved choice always wins.
    const h = new Date(Date.now() + 8 * hour).getUTCHours();
    if (h < 1 || h >= 5) return defaults[id];
    return id === 'kmb'
      ? {
          route: 'N216',
          dir: 'O',
          service: '1',
          stop: 'D024B008AB77435B',
          seq: 1,
          name: '油塘巴士總站',
          dest: '紅磡站',
        }
      : {
          route: 'N8',
          dir: 'O',
          service: '1',
          stop: '002577',
          seq: 1,
          name: '城巴創富道車廠',
          dest: '鰂魚涌',
        };
  }
  const validStop = (id, code) => (id === 'kmb' ? /^[0-9A-F]{16}$/ : /^\d{6}$/).test(code);
  function valid(id, v) {
    if (!v || typeof v !== 'object') return false;
    if (id === 'mtr')
      return (
        Array.isArray(lines[v.line]) &&
        lines[v.line][1].includes(v.station) &&
        ['both', 'UP', 'DOWN'].includes(v.dir)
      );
    return (
      /^[A-Z0-9]{1,8}$/.test(v.route) &&
      /^[OI]$/.test(v.dir) &&
      /^[1-9]\d?$/.test(v.service) &&
      validStop(id, v.stop) &&
      Number.isInteger(v.seq) &&
      v.seq > 0
    );
  }
  const keyOf = (id, v) =>
    (id === 'mtr' ? [v.line, v.station, v.dir] : [v.route, v.dir, v.service, v.stop, v.seq]).join('/');
  function saved(id) {
    const value = get('hk.' + id);
    return Array.isArray(value) ? value.filter((v) => valid(id, v)).slice(0, 6) : [];
  }
  function remember(id, v) {
    if (valid(id, v))
      apply(id, [v, ...saved(id).filter((old) => keyOf(id, old) !== keyOf(id, v))].slice(0, 6));
  }
  function favorites(form, id) {
    const list = saved(id);
    if (!list.length) return;
    const section = document.createElement('div');
    section.className = 'hk-saved';
    section.innerHTML =
      '<p>常用車站 · 最多保留最近六個選擇</p>' +
      list
        .map((v, i) => {
          const label =
            id === 'mtr'
              ? lines[v.line][0] +
                ' · ' +
                station[v.station] +
                (v.dir === 'both' ? '' : ' ' + directions(v.line)[v.dir])
              : v.route + ' ' + v.name + ' → ' + v.dest;
          return (
            '<div><button type="button" data-use="' +
            i +
            '" aria-pressed="' +
            (i === 0) +
            '">' +
            esc(label) +
            '</button><button type="button" data-drop="' +
            i +
            '" aria-label="移除' +
            esc(label) +
            '">移除</button></div>'
          );
        })
        .join('');
    section.onclick = (event) => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.dataset.use !== undefined) remember(id, list[Number(b.dataset.use)]);
      else {
        list.splice(Number(b.dataset.drop), 1);
        if (save('hk.' + id, list)) {
          section.remove();
          favorites(form, id);
          board.refresh(id);
        }
      }
    };
    form.append(section);
  }

  // MTR Next Train Data Dictionary v1.7. UP/DOWN refer to timetable direction,
  // not necessarily a specific terminus on a branched line.
  const lines = {
    TWL: [
      '荃灣綫',
      'CEN中環 ADM金鐘 TST尖沙咀 JOR佐敦 YMT油麻地 MOK旺角 PRE太子 SSP深水埗 CSW長沙灣 LCK荔枝角 MEF美孚 LAK荔景 KWF葵芳 KWH葵興 TWH大窩口 TSW荃灣',
      '#e53a51',
    ],
    ISL: [
      '港島綫',
      'KET堅尼地城 HKU香港大學 SYP西營盤 SHW上環 CEN中環 ADM金鐘 WAC灣仔 CAB銅鑼灣 TIH天后 FOH炮台山 NOP北角 QUB鰂魚涌 TAK太古 SWH西灣河 SKW筲箕灣 HFC杏花邨 CHW柴灣',
      '#2e8edf',
    ],
    KTL: [
      '觀塘綫',
      'WHA黃埔 HOM何文田 YMT油麻地 MOK旺角 PRE太子 SKM石硤尾 KOT九龍塘 LOF樂富 WTS黃大仙 DIH鑽石山 CHH彩虹 KOB九龍灣 NTK牛頭角 KWT觀塘 LAT藍田 YAT油塘 TIK調景嶺',
      '#36b880',
    ],
    EAL: [
      '東鐵綫',
      'ADM金鐘 EXC會展 HUH紅磡 MKK旺角東 KOT九龍塘 TAW大圍 SHT沙田 FOT火炭 RAC馬場 UNI大學 TAP大埔墟 TWO太和 FAN粉嶺 SHS上水 LOW羅湖 LMC落馬洲',
      '#58bcf0',
    ],
    TML: [
      '屯馬綫',
      'WKS烏溪沙 MOS馬鞍山 HEO恆安 TSH大水坑 SHM石門 CIO第一城 STW沙田圍 CKT車公廟 TAW大圍 HIK顯徑 DIH鑽石山 KAT啟德 SUW宋皇臺 TKW土瓜灣 HOM何文田 HUH紅磡 ETS尖東 AUS柯士甸 NAC南昌 MEF美孚 TWW荃灣西 KSR錦上路 YUL元朗 LOP朗屏 TIS天水圍 SIH兆康 TUM屯門',
      '#b58562',
    ],
    TKL: ['將軍澳綫', 'NOP北角 QUB鰂魚涌 YAT油塘 TIK調景嶺 TKO將軍澳 LHP康城 HAH坑口 POA寶琳', '#b06bb9'],
    TCL: ['東涌綫', 'HOK香港 KOW九龍 OLY奧運 NAC南昌 LAK荔景 TSY青衣 SUN欣澳 TUC東涌', '#f5a344'],
    AEL: ['機場快綫', 'HOK香港 KOW九龍 TSY青衣 AIR機場 AWE博覽館', '#30aba7'],
    SIL: ['南港島綫', 'ADM金鐘 OCP海洋公園 WCH黃竹坑 LET利東 SOH海怡半島', '#aac037'],
    DRL: ['迪士尼綫', 'DIS迪士尼 SUN欣澳', '#ed7cae'],
  };
  const station = {};
  for (const line of Object.values(lines)) {
    line[1] = line[1].split(' ').map((s) => {
      station[s.slice(0, 3)] = s.slice(3);
      return s.slice(0, 3);
    });
  }
  function directions(code) {
    const stops = lines[code][1];
    const branch = { EAL: '羅湖／落馬洲', TKL: '寶琳／康城', AEL: '機場／博覽館' };
    return {
      both: '兩個方向',
      UP: '往' + (branch[code] || station[stops[stops.length - 1]]),
      DOWN: '往' + station[stops[0]],
    };
  }
  function configureRail() {
    const active = saved('mtr')[0] || defaults.mtr;
    const form = panel(
      '港鐵到站',
      '<label>路綫<select name="line">' +
        selectOptions(
          Object.fromEntries(Object.entries(lines).map(([id, row]) => [id, row[0]])),
          active.line,
        ) +
        '</select></label><label>車站<select name="station"></select></label>' +
        '<label>方向<select name="dir"></select></label><button class="primary">儲存及顯示</button>',
    );
    const fields = form.elements;
    const change = () => {
      const code = fields.line.value;
      const stop = fields.station.value || active.station;
      fields.station.innerHTML = selectOptions(
        Object.fromEntries(lines[code][1].map((s) => [s, station[s]])),
        stop,
      );
      fields.dir.innerHTML = selectOptions(directions(code), active.line === code ? active.dir : 'both');
    };
    fields.line.onchange = change;
    change();
    favorites(form, 'mtr');
    form.onsubmit = (e) => {
      e.preventDefault();
      remember('mtr', { line: fields.line.value, station: fields.station.value, dir: fields.dir.value });
    };
  }

  function etaRow(label, ms, detail = '') {
    const diff = Math.round((ms - Date.now()) / minute);
    const left =
      diff <= 0
        ? '即將到站'
        : diff < 60
          ? diff + ' 分鐘'
          : Math.floor(diff / 60) + ' 小時 ' + (diff % 60) + ' 分';
    return (
      '<div class="hk-eta"><span>' +
      esc(label) +
      (detail ? '<small> · ' + esc(detail) + '</small>' : '') +
      '</span><b>' +
      left +
      '</b><time>' +
      localTime(ms) +
      '</time></div>'
    );
  }
  function fresh(ms) {
    return Number.isFinite(ms) && Math.abs(Date.now() - ms) < 3 * minute;
  }
  function transitRoot(container, badge, desc, color) {
    container.innerHTML =
      '<div class="hk-transit"><div class="hk-place"><b style="border-color:' +
      color +
      '">' +
      esc(badge) +
      '</b><strong>' +
      esc(desc) +
      '</strong></div><div class="hk-times">更新中…</div></div>';
    return container.querySelector('.hk-times');
  }
  board.register({
    id: 'mtr',
    title: '港鐵到站',
    icon: 'map-pin',
    interval: 20000,
    configure: configureRail,
    async render(el, { expanded }) {
      const v = saved('mtr')[0] || defaults.mtr;
      const times = transitRoot(el, lines[v.line][0], station[v.station] + '站', lines[v.line][2]);
      const source = link('https://www.mtr.com.hk/ch/customer/main/index.html', '港鐵 · 香港時間');
      try {
        const data = await load(
          'https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?lang=TC&line=' +
            v.line +
            '&sta=' +
            v.station,
          10000,
        );
        const stamp = hkTime(data.curr_time || data.sys_time);
        if (!fresh(stamp)) throw Error();
        const rows = data.data?.[v.line + '-' + v.station];
        const html = (v.dir === 'both' ? ['UP', 'DOWN'] : [v.dir])
          .map((dir) =>
            (rows?.[dir] || [])
              .filter((row) => hkTime(row.time) >= Date.now() - 30000)
              .slice(0, expanded || v.dir !== 'both' ? 4 : 1)
              .map((row) =>
                etaRow(
                  '往' + (station[row.dest] || row.dest) + (row.route === 'RAC' ? ' 經馬場' : ''),
                  hkTime(row.time),
                  row.plat ? row.plat + '台' : '',
                ),
              )
              .join(''),
          )
          .join('');
        times.innerHTML =
          (data.isdelay === 'Y' ? line('列車服務有延誤') : '') +
          (html ||
            line(data.message && Number(data.status) === 0 ? data.message : '暫無班次，請查看港鐵公告')) +
          footer(source, stamp);
      } catch {
        times.innerHTML = line('未有最新到站資料') + footer(source);
      }
    },
  });

  const buses = {
    kmb: {
      name: '九巴',
      root: 'https://data.etabus.gov.hk/v1/transport/kmb/',
      home: 'https://www.kmb.hk/',
      color: '#f16c62',
    },
    citybus: {
      name: '城巴',
      root: 'https://rt.data.gov.hk/v2/transport/citybus/',
      home: 'https://www.citybus.com.hk/',
      color: '#efb536',
    },
  };
  function busPath(id, v, kind) {
    const root = buses[id].root + kind + '/';
    const prefix = id === 'citybus' ? 'CTB/' : '';
    const service = id === 'kmb' ? '/' + v.service : '';
    if (kind === 'eta') return root + prefix + v.stop + '/' + v.route + service;
    const direction = v.dir === 'O' ? '/outbound' : '/inbound';
    return root + prefix + v.route + (kind === 'route' && id === 'citybus' ? '' : direction + service);
  }
  function configureBus(id) {
    const current = saved(id)[0] || busDefault(id);
    const form = panel(
      buses[id].name + '到站',
      '<div class="fields"><label>路線編號<input name="route" value="' +
        esc(current.route) +
        '" autocapitalize="characters" maxlength="8" required></label>' +
        '<label>方向<select name="direction">' +
        selectOptions({ O: '去程', I: '回程' }, current.dir) +
        '</select></label></div>' +
        (id === 'kmb'
          ? '<label>服務類別（一般班次為 1）<input name="service" type="number" min="1" max="99" value="' +
            esc(current.service) +
            '" required></label>'
          : '') +
        '<button type="button" data-search>查找車站</button><p role="status">輸入路線及選擇方向，再查找沿途車站。</p>' +
        '<label hidden>上車站<select name="stop"></select></label><button class="primary" disabled>儲存及顯示</button>',
    );
    const f = form.elements;
    const status = form.querySelector('p');
    const search = form.querySelector('[data-search]');
    const submit = form.querySelector('.primary');
    let version = 0,
      choices = [];
    const clear = () => {
      version++;
      f.stop.closest('label').hidden = true;
      submit.disabled = true;
      search.disabled = false;
      choices = [];
      status.textContent = '請重新查找車站。';
    };
    f.route.oninput = f.direction.onchange = clear;
    if (f.service) f.service.oninput = clear;
    search.onclick = async () => {
      clear();
      if (!form.reportValidity()) return;
      const target = {
        route: f.route.value.trim().toUpperCase(),
        dir: f.direction.value,
        service: f.service?.value || '1',
      };
      if (!/^[0-9A-Z]{1,8}$/.test(target.route) || !/^[1-9]\d?$/.test(target.service)) {
        status.textContent = '請用英文字母或數字填寫路線編號，服務類別請用正整數。';
        return;
      }
      const token = version;
      const live = () => form.isConnected && token === version;
      search.disabled = true;
      status.textContent = '正在查找車站…';
      try {
        const [route, stops] = await Promise.all(
          ['route', 'route-stop'].map((k) => load(busPath(id, target, k), 6 * hour).then((r) => r.data)),
        );
        if (!live()) return;
        if (!route?.dest_tc || !Array.isArray(stops) || !stops.length || stops.length > 150) throw Error();
        const dest = id === 'citybus' && target.dir === 'I' ? route.orig_tc : route.dest_tc;
        choices = stops
          .filter(
            (s) => validStop(id, s.stop) && (s.dir || s.bound) === target.dir && s.route === target.route,
          )
          .map(({ seq, stop }) => ({ ...target, seq: Number(seq), stop, dest, name: stop }));
        if (!choices.length) throw Error();
        status.textContent = target.route + ' 往' + dest + ' · 正在載入站名…';
        const options = choices.map((s) => s.seq + '. ' + s.name);
        f.stop.innerHTML = selectOptions(
          options,
          Math.max(
            0,
            choices.findIndex((s) => s.stop === current.stop),
          ),
        );
        f.stop.closest('label').hidden = false;
        submit.disabled = false;
        // KMB provides a single stop table. Citybus offers individual stop lookups,
        // so cap concurrent requests and stop when this dialog is no longer active.
        let kmbNames;
        if (id === 'kmb') {
          const result = await load(buses.kmb.root + 'stop', 12 * hour).catch(() => null);
          if (result?.data?.length) kmbNames = new Map(result.data.map((s) => [s.stop, s.name_tc]));
        }
        let next = 0;
        async function resolveNames() {
          while (live() && next < choices.length) {
            const i = next++,
              row = choices[i];
            const name = kmbNames
              ? kmbNames.get(row.stop)
              : await load(buses[id].root + 'stop/' + row.stop, 12 * hour)
                  .then((r) => r.data?.name_tc)
                  .catch(() => null);
            if (!live()) return;
            if (name) {
              row.name = name;
              f.stop.options[i].textContent = row.seq + '. ' + name;
            }
          }
        }
        await Promise.all([resolveNames(), resolveNames(), resolveNames()]);
        if (live()) status.textContent = target.route + ' 往' + dest + ' · ' + choices.length + ' 個車站';
      } catch {
        if (live()) status.textContent = '未能取得車站，請核對路線、方向或網絡連線。';
      } finally {
        if (live()) search.disabled = false;
      }
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      if (choices.length) remember(id, choices[Number(f.stop.value)]);
      else if (!search.disabled) search.click();
    };
    favorites(form, id);
  }
  for (const [id, bus] of Object.entries(buses)) {
    board.register({
      id,
      title: bus.name + '到站',
      icon: 'map-pin',
      interval: 60000,
      configure: () => configureBus(id),
      async render(el, { expanded }) {
        const v = saved(id)[0] || busDefault(id);
        const times = transitRoot(el, v.route, v.name + ' → ' + v.dest, bus.color);
        const source = link(bus.home, bus.name + ' · 香港時間');
        try {
          const result = await load(busPath(id, v, 'eta'), 30000);
          const stamp = Date.parse(result.generated_timestamp);
          if (!fresh(stamp) || !Array.isArray(result.data)) throw Error();
          const route = result.data.filter(
            (row) =>
              row.dir === v.dir &&
              Number(row.seq) === v.seq &&
              row.route === v.route &&
              (id === 'citybus' || String(row.service_type) === v.service),
          );
          const rows = route.filter(
            (row) =>
              row.eta &&
              Date.parse(row.eta) >= Date.now() - 30000 &&
              (!row.data_timestamp || fresh(Date.parse(row.data_timestamp))),
          );
          const html = rows
            .slice(0, expanded ? 3 : 2)
            .map((r, i) =>
              etaRow(r.rmk_tc || (i === 0 ? '下一班' : '第 ' + (i + 1) + ' 班'), Date.parse(r.eta)),
            )
            .join('');
          times.innerHTML =
            (html || line(route.find((r) => !r.eta && r.rmk_tc)?.rmk_tc || '暫無預計班次')) +
            footer(source, stamp);
        } catch {
          times.innerHTML = line('未有最新到站資料') + footer(source);
        }
      },
    });
  }

  // Environmental Protection Department via the City Dashboard JSON feed.
  const districts = {
    'Central/Western': '中西區',
    Southern: '南區',
    Eastern: '東區',
    'Kwun Tong': '觀塘',
    'Sham Shui Po': '深水埗',
    'Kwai Chung': '葵涌',
    'Tsuen Wan': '荃灣',
    'Tseung Kwan O': '將軍澳',
    'Yuen Long': '元朗',
    'Tuen Mun': '屯門',
    'Tung Chung': '東涌',
    'Tai Po': '大埔',
    'Sha Tin': '沙田',
    North: '北區',
    'Tap Mun': '塔門',
    'Causeway Bay': '銅鑼灣（路邊）',
    Central: '中環（路邊）',
    'Mong Kok': '旺角（路邊）',
  };
  const risks = { low: '低', moderate: '中', high: '高', 'very high': '甚高', serious: '嚴重' };
  const aqhiSource = link('https://www.aqhi.gov.hk/', '環保署 AQHI');
  function simpleConfig(id, name, label, options, fallback) {
    const form = panel(
      name,
      '<label>' +
        label +
        '<select name="choice">' +
        selectOptions(options, get('hk.' + id, fallback)) +
        '</select></label><button class="primary">套用</button>',
    );
    form.onsubmit = (e) => {
      e.preventDefault();
      apply(id, form.elements.choice.value);
    };
  }
  async function report(key, url, ttl, maxAge, validate) {
    try {
      const data = await load(url, ttl);
      if (!validate(data)) throw Error();
      try {
        localStorage.setItem('still.hk.cache.' + key, JSON.stringify({ at: Date.now(), data }));
      } catch {}
      return { data, stale: false };
    } catch {
      const cached = get('hk.cache.' + key);
      if (cached && Date.now() - cached.at < maxAge && validate(cached.data))
        return { data: cached.data, stale: true };
      return {};
    }
  }
  board.register({
    id: 'aqhi',
    title: '空氣質素',
    icon: 'cloud',
    interval: 10 * minute,
    configure: () => simpleConfig('aqhi', '空氣質素', '監測站', districts, 'Central/Western'),
    async render(el, { expanded }) {
      const district = get('hk.aqhi', 'Central/Western');
      const { data, stale } = await report(
        'aqhi',
        'https://dashboard.data.gov.hk/api/aqhi-individual?format=json',
        9 * minute,
        12 * hour,
        (r) => Array.isArray(r) && r.length > 0 && r.every((s) => s && typeof s.station === 'string'),
      );
      const item = data?.find((s) => s.station === district);
      const stamp = hkTime(item?.publish_date);
      const current = (s) => /^(?:[1-9]|10\+?)$/.test(s?.aqhi);
      if (!current(item) || !Number.isFinite(stamp)) {
        el.innerHTML = line((districts[district] || '監測站') + ' · 暫無指數') + footer(aqhiSource);
        return;
      }
      const risk = (s) => risks[String(s.health_risk).toLowerCase()] || s.health_risk || '未提供';
      const index = parseInt(item.aqhi, 10);
      const color = ['#30af77', '#eac658', '#ef8446', '#cc394e', '#a873de'][
        item.aqhi === '10+' ? 4 : index >= 8 ? 3 : index >= 7 ? 2 : index >= 4 ? 1 : 0
      ];
      el.innerHTML =
        '<div class="hk-air"><strong style="border-color:' +
        color +
        '">' +
        esc(item.aqhi) +
        '</strong><span>' +
        esc(districts[district]) +
        '<small>健康風險 · ' +
        esc(risk(item)) +
        '</small></span></div>' +
        footer(aqhiSource, stamp, stale || Date.now() - stamp > 2 * hour) +
        (expanded
          ? '<div class="hk-grid">' +
            data
              .filter(current)
              .map(
                (s) =>
                  '<div><span>' +
                  esc(districts[s.station] || s.station) +
                  '</span><b>' +
                  esc(s.aqhi) +
                  ' · ' +
                  esc(risk(s)) +
                  '</b></div>',
              )
              .join('') +
            '</div>'
          : '');
    },
  });

  // Camera coordinates and descriptions: Transport Department Traffic Snapshot Images.
  // Ignore remote URL columns and permit only camera identifiers on the TD image host.
  const cameras = {
    K205F: '彌敦道近荔枝角道',
    H106F: '干諾道中近交易廣場',
    TK701F: '跨灣大橋近康城',
    TR706F: '屯門公路近兆康站',
    TC003F: '屯赤隧道北面出入口',
  };
  const cameraCode = (s) => /^[A-Z0-9]{3,18}$/.test(s);
  const cameraLocation = () => {
    const s = get('hk.streetcam');
    return s && cameraCode(s.code) && typeof s.name === 'string' ? s : { code: 'K205F', name: cameras.K205F };
  };
  const cameraSource = 'https://data.gov.hk/tc-data/dataset/hk-td-tis_2-traffic-snapshot-images';
  function configureCamera() {
    const active = cameraLocation();
    const form = panel(
      '交通快拍',
      '<label>搜尋地點<input name="search" type="search" placeholder="地區、街道或鏡頭編號"></label>' +
        '<label>運輸署鏡頭<select name="camera"></select></label><p role="status">正在更新全港鏡頭清單…</p>' +
        '<button class="primary">套用</button>',
    );
    const fields = form.elements;
    const status = form.querySelector('p');
    const list = { ...cameras, [active.code]: active.name };
    let complete;
    const filter = () => {
      const q = fields.search.value.trim().toUpperCase();
      const visible = Object.fromEntries(Object.entries(list).filter(([k, v]) => (k + ' ' + v).includes(q)));
      const count = Object.keys(visible).length;
      fields.camera.innerHTML = selectOptions(visible, fields.camera.value || active.code);
      form.querySelector('button').disabled = !count;
      if (complete !== undefined)
        status.textContent =
          (complete ? '' : '未能更新，使用常用鏡頭 · ') + (count ? count + ' 個鏡頭' : '找不到相符鏡頭');
    };
    fields.search.oninput = filter;
    filter();
    form.onsubmit = (e) => {
      e.preventDefault();
      const code = fields.camera.value;
      if (cameraCode(code) && list[code]) apply('streetcam', { code, name: list[code] });
    };
    load(
      'https://static.data.gov.hk/td/traffic-snapshot-images/code/Traffic_Camera_Locations_Tc.csv',
      6 * hour,
      async (r) => new TextDecoder('utf-16le').decode(await r.arrayBuffer()),
    )
      .then((csv) => {
        let count = 0;
        for (const row of csv.split(/\r?\n/)) {
          const [code, , district, desc] = row.split('\t');
          if (cameraCode(code) && desc && district) {
            list[code] = district + ' · ' + desc;
            count++;
          }
        }
        complete = count > 0;
      })
      .catch(() => {
        complete = false;
      })
      .finally(() => {
        if (form.isConnected) filter();
      });
  }
  board.register({
    id: 'streetcam',
    title: '交通快拍',
    icon: 'map-pin',
    interval: 2 * minute,
    configure: configureCamera,
    render(el) {
      const { code, name } = cameraLocation();
      const url = 'https://tdcctv.data.one.gov.hk/' + code + '.JPG';
      const source = link(cameraSource, '運輸署 · 快拍');
      const image = new Image();
      image.referrerPolicy = 'no-referrer';
      image.alt = name + '交通快拍';
      const box = document.createElement('div');
      box.className = 'hk-camera';
      box.innerHTML =
        '<a target="_blank" rel="noopener noreferrer" href="' +
        url +
        '"></a><div><strong>' +
        esc(name) +
        '</strong>' +
        footer(source) +
        '</div>';
      box.querySelector('a').append(image);
      el.textContent = '正在載入快拍…';
      const fail = () => {
        el.innerHTML = line(name + ' · 暫時未有畫面') + footer(source);
      };
      const timeout = setTimeout(fail, 14000);
      image.onerror = () => {
        clearTimeout(timeout);
        fail();
      };
      image.onload = () => {
        clearTimeout(timeout);
        box.querySelector('.hk-stamp').innerHTML += '<span>讀取 ' + localTime(Date.now()) + '</span>';
        el.replaceChildren(box);
      };
      image.src = url;
      return () => {
        clearTimeout(timeout);
        image.onload = image.onerror = null;
      };
    },
  });

  // Radar and flights use the providers' supported embed widgets without modifying
  // their data or attribution. Always include direct links independent of embeds.
  const hkoRadar = 'https://www.hko.gov.hk/tc/wxinfo/radars/radar.htm';
  const hkoNowcast = 'https://maps.weather.gov.hk/ocf/?data=ncrf';
  const radarModes = { radar: '雷達回波', rain: '雨量預報' };
  function frame(url, title) {
    return (
      '<iframe title="' +
      esc(title) +
      '" src="' +
      esc(url) +
      '" loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer"></iframe>'
    );
  }
  board.register({
    id: 'radar',
    title: '香港降雨',
    icon: 'umbrella',
    interval: 10 * minute,
    configure: () => simpleConfig('radar', '香港降雨', 'Windy 地圖圖層', radarModes, 'radar'),
    async render(el, { expanded }) {
      const mode = get('hk.radar') === 'rain' ? 'rain' : 'radar';
      const url =
        'https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km%2Fh&zoom=9&overlay=' +
        mode +
        '&product=' +
        (mode === 'radar' ? 'radar' : 'ecmwf') +
        '&level=surface&lat=22.34&lon=114.15';
      const source = link(hkoRadar, '天文台雷達') + link(hkoNowcast, '兩小時預報');
      if (el.dataset.map !== mode) {
        el.dataset.map = mode;
        el.innerHTML =
          '<div class="hk-radar">' +
          frame(url, 'Windy 香港' + radarModes[mode]) +
          '<div class="hk-outlook">' +
          footer(source) +
          '</div></div>';
      }
      const { data, stale } = await report(
        'forecast',
        'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=flw&lang=tc',
        9 * minute,
        6 * hour,
        (f) => f && typeof f.forecastDesc === 'string' && Number.isFinite(Date.parse(f.updateTime)),
      );
      const stamp = Date.parse(data?.updateTime);
      const summary = data
        ? expanded
          ? data.forecastDesc
          : data.forecastDesc.split('。')[0]
        : '未有最新天氣預報';
      el.querySelector('.hk-outlook').innerHTML =
        footer(source, stamp, stale || Date.now() - stamp > 6 * hour) + line(summary);
    },
  });

  const airport = 'https://www.hongkongairport.com/tc/flights/';
  const flightModes = { brief: '精簡航班表', full: '較多航班', links: '只顯示香港機場官方連結' };
  board.register({
    id: 'flights',
    title: '香港航班',
    icon: 'world',
    interval: 10 * minute,
    configure: () => simpleConfig('flights', '香港航班', '航班表顯示方式', flightModes, 'brief'),
    render(el) {
      const dep = link(airport + 'departures/passenger.page', '離港 ↗');
      const arr = link(airport + 'arrivals/passenger.page', '抵港 ↗');
      const mode = get('hk.flights', 'brief');
      const links = '<div class="hk-stamp"><strong>香港機場</strong>' + arr + dep + '</div>';
      const source =
        'https://www.aboutairports.com/widget/board/HKG?theme=dark' + (mode === 'full' ? '' : '&rows=3');
      if (mode === 'links') {
        el.innerHTML = '<div class="hk-transit">' + links + line('按抵港或離港查詢官方航班資料。') + '</div>';
        return;
      }
      el.innerHTML =
        '<div class="hk-flights">' +
        links +
        frame(source, 'HKG 抵港及離港 · AboutAirports.com') +
        '<div class="hk-stamp">' +
        link('https://www.aboutairports.com/', 'Flight information by AboutAirports.com') +
        '</div></div>';
    },
  });
})();
