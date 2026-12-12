'use strict';
const $ = (id) => document.getElementById(id);
const icon = (name) =>
  '<svg aria-hidden="true" class="icon"><use href="assets/icons.svg#' +
  name +
  '" xlink:href="assets/icons.svg#' +
  name +
  '"></use></svg>';
document.querySelectorAll('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon)));
const services = {
  chatgpt: ['ChatGPT', 'openai', 'https://chatgpt.com/', 'https://status.openai.com/'],
  claude: ['Claude', 'claude-color', 'https://claude.ai/settings/usage', 'https://status.claude.com/'],
  gemini: [
    'Gemini',
    'gemini-color',
    'https://gemini.google.com/app',
    'https://www.google.com/appsstatus/dashboard/products/npdyhgECDJ6tB66MxXyo/history',
  ],
};
const cities = {
  hk: ['香港', 22.32, 114.17, 'Asia/Hong_Kong', 'HKT'],
  taipei: ['台北', 25.04, 121.56, 'Asia/Taipei', 'UTC+8'],
  tokyo: ['東京', 35.68, 139.69, 'Asia/Tokyo', 'JST'],
  singapore: ['新加坡', 1.35, 103.82, 'Asia/Singapore', 'SGT'],
  london: ['倫敦', 51.51, -0.13, 'Europe/London', 'UK'],
  ny: ['紐約', 40.71, -74, 'America/New_York', 'ET'],
  sydney: ['悉尼', -33.87, 151.21, 'Australia/Sydney', 'AET'],
};
const periods = { 300: '5 小時', 1440: '每日', 10080: '每週', 43200: '每月', 0: '本期' };
function get(name, fallback = null) {
  try {
    return JSON.parse(localStorage.getItem('still.' + name)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(name, value) {
  try {
    localStorage.setItem('still.' + name, JSON.stringify(value));
    return true;
  } catch {
    toast('瀏覽器無法儲存，請檢查網站儲存空間。');
    return false;
  }
}
let settings = {
  skin: 'harbour',
  size: 'regular',
  secondZone: 'off',
  layout: 'board',
  city: 'hk',
  zone: 'hk',
  h12: false,
  seconds: true,
  theme: 'light',
  remaining: false,
  weatherPicture: 'auto',
  clockCard: 'regular',
  weatherCard: 'regular',
  ...get('settings', {}),
};
// First run and existing installations start with a matching photograph.
// An explicit empty string keeps an illustration or minimalist theme.
const photos = {
  auto: ['維港一日', 'harbour'],
  harbour: ['維港日光', 'harbour'],
  golden: ['帆影金光', 'harbour'],
  twilight: ['維港夜景', 'twilight'],
  sunset: ['海島日落', 'sunset'],
  fuji: ['富士倒影', 'fuji'],
};
if (settings.photo === undefined) {
  settings.photo = settings.skin === 'harbour' ? 'auto' : photos[settings.skin] ? settings.skin : '';
}
let toastId;
function toast(message) {
  clearTimeout(toastId);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastId = setTimeout(() => ($('toast').hidden = true), 4200);
}
let previous,
  currentPanel = '';
const dialog = document.querySelector('.dialog');
function openPanel(type, title, body) {
  if (!currentPanel) previous = document.activeElement;
  $('overlay').dataset.panel = type;
  currentPanel = type;
  $('body').innerHTML = body;
  $('panel-title').textContent = title;
  $('overlay').hidden = false;
  document.body.classList.add('showing');
  dialog.focus();
  dialog.scrollTop = 0;
}
function closePanel() {
  if (currentPanel === 'card-size' || currentPanel === 'settings') applyCardSizes(settings);
  if (currentPanel === 'look') appearance(settings.skin, settings.size);
  currentPanel = '';
  $('overlay').hidden = true;
  document.body.classList.remove('showing');
  $('body').replaceChildren();
  if (previous?.isConnected) previous.focus({ preventScroll: true });
}
$('close').onclick = closePanel;
$('overlay').onclick = (e) => {
  if (e.target === $('overlay')) closePanel();
};
document.addEventListener('keydown', (e) => {
  if (!currentPanel) return;
  if (e.key === 'Escape') closePanel();
  if (e.key !== 'Tab') return;
  const focusable = [...dialog.querySelectorAll('button:not(:disabled),select,input,a')].filter(
    (x) => x.offsetWidth,
  );
  const a = focusable[0],
    b = focusable[focusable.length - 1];
  if (e.shiftKey && [dialog, a].includes(document.activeElement)) {
    b.focus();
    e.preventDefault();
  } else if (!e.shiftKey && document.activeElement === b) {
    a.focus();
    e.preventDefault();
  }
});
const two = (x) => String(x).padStart(2, '0');
const stamp = (unix) => {
  const d = new Date(unix * 1000);
  return (
    (d.toDateString() === new Date().toDateString() ? '' : d.getMonth() + 1 + '/' + d.getDate() + ' ') +
    two(d.getHours()) +
    ':' +
    two(d.getMinutes())
  );
};
const seconds = () => Math.floor(Date.now() / 1000);
let formatter,
  secondFormatter,
  night = false;
// The foreground uses the photograph's intrinsic dimensions, including in automatic mode.
function syncClockPhoto() {
  const { photo, phase } = document.body.dataset;
  const name = photo === 'auto' ? phase : photo;
  if (!name || !Object.hasOwnProperty.call(photos, name) || name === 'auto') return;
  const path = 'assets/' + name + '-photo.jpg';
  const image = $('clock-photo');
  if (image.getAttribute('src') !== path) image.src = path;
}
const materials = { liquid: '液態玻璃', frost: '柔霧', solid: '實色' };
const reduceTransparency = window.matchMedia(
  '(prefers-reduced-transparency: reduce), (forced-colors: active)',
);
function syncMaterial() {
  const { skin, finish } = document.body.dataset;
  const monochrome = skin === 'oled' || skin === 'ink';
  const locked = reduceTransparency.matches || monochrome;
  const active = locked ? 'solid' : finish;
  document.body.dataset.material = active;
  document.body.classList.toggle('glass-ui', active !== 'solid');
  const note = $('material-note');
  if (!note) return;
  note.hidden = !locked && (!night || active === 'solid');
  note.textContent = reduceTransparency.matches
    ? '跟隨裝置的顯示設定，暫時使用實色。'
    : monochrome
      ? '純黑及電子墨水主題固定使用實色。'
      : '夜間模式暫用實色。返回日間模式就會顯示所選質感。';
  document.querySelectorAll('.materials button').forEach((button) => {
    button.disabled = locked;
    button.setAttribute('aria-pressed', String(button.dataset.material === active));
  });
}
if (reduceTransparency.addEventListener) reduceTransparency.addEventListener('change', syncMaterial);
else reduceTransparency.addListener(syncMaterial);
function appearance(skin, size, photo = settings.photo, material = settings.material) {
  document.body.dataset.skin = skin;
  document.body.dataset.finish = Object.hasOwnProperty.call(materials, material) ? material : 'liquid';
  syncMaterial();
  if (photo) document.body.dataset.photo = photo;
  else delete document.body.dataset.photo;
  syncClockPhoto();
  document.documentElement.dataset.size = size;
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.body)
    .getPropertyValue('--bg')
    .trim();
}
const themes = {
  harbour: '薄荷維港',
  twilight: '維港月色',
  sunset: '琥珀日落',
  fuji: '富士晴空',
  paper: '暖白簡約',
  oled: '純黑高對比',
  wood: '日式木紋',
  flip: '復古翻頁鐘',
  neon: '霓虹城市',
  glass: '玻璃透明',
  ink: '黑白電子墨水',
  space: '太空星球',
  ocean: '動態海洋',
  rain: '雨天窗景',
};
const sizes = { small: '細字', regular: '標準', large: '大字', huge: '特大' };
$('look').onclick = () => {
  let skin = settings.skin,
    photo = settings.photo,
    material = settings.material,
    size = settings.size;
  const choices = (group, map) =>
    Object.entries(map)
      .map(
        ([key, label]) =>
          '<button data-' +
          group +
          '="' +
          key +
          '">' +
          (group === 'size' ? '' : '<i aria-hidden="true"></i>') +
          '<span>' +
          (group === 'photo' ? label[0] : label) +
          '</span></button>',
      )
      .join('');
  openPanel(
    'look',
    '主題與字體',
    '<div class="pick-title">卡片質感</div><div class="materials" role="group" aria-label="卡片質感">' +
      choices('material', materials) +
      '</div><p id="material-note" hidden></p>' +
      '<div class="pick-title">文字大小</div><div class="sizes">' +
      choices('size', sizes) +
      '</div>' +
      '<div class="pick-title">時鐘背景</div>' +
      '<div class="scene-tabs" role="group" aria-label="背景類別">' +
      '<button id="show-photos">實景相片</button><button id="show-art">插畫及簡約</button></div>' +
      '<div id="photo-grid" class="skins">' +
      choices('photo', photos) +
      '</div>' +
      '<div id="art-grid" class="skins">' +
      choices('skin', themes) +
      '</div>' +
      '<p id="scene-tip">「維港一日」跟主時鐘自動切換日景、晨昏及夜景。</p>' +
      '<div class="buttons"><button id="undo">取消</button><button class="primary" id="keep">套用</button></div>',
  );
  const showGroup = (showPhotos) => {
    $('photo-grid').hidden = !showPhotos;
    $('art-grid').hidden = showPhotos;
    $('scene-tip').hidden = !showPhotos;
    $('show-photos').setAttribute('aria-pressed', String(showPhotos));
    $('show-art').setAttribute('aria-pressed', String(!showPhotos));
  };
  $('show-photos').onclick = () => showGroup(true);
  $('show-art').onclick = () => showGroup(false);
  showGroup(Boolean(photo));
  const preview = () => {
    appearance(skin, size, photo, material);
    document.querySelectorAll('.skins button,.sizes button').forEach((btn) => {
      const selected =
        btn.dataset.size === size || (photo ? btn.dataset.photo === photo : btn.dataset.skin === skin);
      btn.setAttribute('aria-pressed', String(selected));
    });
  };
  document.querySelectorAll('.skins button,.sizes button,.materials button').forEach(
    (btn) =>
      (btn.onclick = () => {
        if (btn.dataset.photo || btn.dataset.skin) {
          photo = btn.dataset.photo || '';
          skin = photo ? photos[photo][1] : btn.dataset.skin;
          if (skin === 'glass') material = 'liquid';
        }
        material = btn.dataset.material || material;
        size = btn.dataset.size || size;
        preview();
      }),
  );
  $('undo').onclick = closePanel;
  $('keep').onclick = () => {
    Object.assign(settings, { size, skin, photo, material });
    save('settings', settings);
    closePanel();
  };
  preview();
};
const cardOptions = { small: '細卡', regular: '標準', large: '大卡' };
function applyCardSizes({ clockCard, weatherCard }) {
  const body = document.body;
  for (const [name, value] of Object.entries({ clockCard, weatherCard })) {
    if (value === 'small' || value === 'large') body.dataset[name] = value;
    else delete body.dataset[name];
  }
}
$('card-sizes').onclick = () => {
  const draft = {
    clockCard: settings.clockCard || 'regular',
    weatherCard: settings.weatherCard || 'regular',
  };
  const row = (key, label, symbol) =>
    '<div class="size-row" role="group" aria-label="' +
    label +
    '大小"><strong>' +
    icon(symbol) +
    label +
    '</strong>' +
    Object.entries(cardOptions)
      .map(
        ([value, title]) =>
          '<button aria-label="' +
          label +
          title +
          '" data-card="' +
          key +
          '" value="' +
          value +
          '">' +
          title +
          '</button>',
      )
      .join('') +
    '</div>';
  openPanel(
    'card-size',
    '卡片大小',
    row('clockCard', '時鐘', 'clock') +
      row('weatherCard', '天氣', 'cloud') +
      '<div class="buttons"><button id="card-reset">還原預設</button><button class="primary" id="card-apply">套用</button></div>',
  );
  const buttons = [...document.querySelectorAll('.size-row button')];
  const preview = () => {
    applyCardSizes(draft);
    for (const button of buttons)
      button.setAttribute('aria-pressed', String(draft[button.dataset.card] === button.value));
  };
  for (const button of buttons)
    button.onclick = () => {
      draft[button.dataset.card] = button.value;
      preview();
    };
  $('card-reset').onclick = () => {
    draft.clockCard = draft.weatherCard = 'regular';
    preview();
  };
  $('card-apply').onclick = () => {
    Object.assign(settings, draft);
    save('settings', settings);
    closePanel();
  };
  preview();
};

function chooseLayout(layout) {
  settings.layout = layout;
  const only = layout === 'clock';
  document.body.classList.toggle('clock-only', only);
  $('clock-toggle').setAttribute('aria-pressed', String(only));
  $('clock-toggle').setAttribute('aria-label', only ? '返回資訊板' : '切換純時鐘模式');
}
$('clock-toggle').onclick = () => {
  chooseLayout(settings.layout === 'clock' ? 'board' : 'clock');
  save('settings', settings);
  if (settings.layout === 'clock') toast('再按一下時鐘，返回資訊板。');
};

function applySettings() {
  const [name, , , timeZone, short] = cities[settings.zone] || ['本地時間', 0, 0, undefined, ''];
  formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  chooseLayout(settings.layout);
  applyCardSizes(settings);
  document.body.classList.toggle('plain-weather', settings.weatherPicture === 'off');
  appearance(settings.skin, settings.size);
  secondFormatter = cities[settings.secondZone]
    ? new Intl.DateTimeFormat('en-GB', {
        timeZone: cities[settings.secondZone][3],
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hourCycle: 'h23',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;
  $('world').hidden = !secondFormatter;
  $('zone').textContent = name;
  $('zone-short').textContent = short;
  $('kind').textContent = settings.remaining ? '剩餘' : '已用';
  $('seconds').hidden = !settings.seconds;
  tick();
}
function harbourPhase(hour) {
  if (hour < 5 || hour >= 19) return 'twilight';
  if (hour < 7 || hour >= 17) return 'golden';
  return 'harbour';
}
function tick() {
  const t = {};
  const now = new Date();
  for (const p of formatter.formatToParts(now)) t[p.type] = Number(p.value);
  const phase = harbourPhase(t.hour);
  if (document.body.dataset.phase !== phase) {
    document.body.dataset.phase = phase;
    syncClockPhoto();
  }
  if (secondFormatter) {
    const u = {};
    for (const p of secondFormatter.formatToParts(now)) u[p.type] = Number(p.value);
    const dayIndex = (value) => Date.UTC(value.year, value.month - 1, value.day) / 86400000;
    const difference = dayIndex(u) - dayIndex(t);
    const suffix =
      difference === 0 ? '' : difference > 0 ? ' +' + difference + '日' : ' ' + difference + '日';
    $('world').textContent =
      cities[settings.secondZone][0] + ' ' + two(u.hour) + ':' + two(u.minute) + suffix;
  }
  const clockText = two(settings.h12 ? t.hour % 12 || 12 : t.hour) + ':' + two(t.minute);
  if ($('clock').textContent !== clockText) {
    $('clock').textContent = clockText;
    if (document.body.dataset.skin === 'flip' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      $('clock').animate?.(
        [{ transform: 'perspective(6em) rotateX(-50deg)' }, { transform: 'perspective(6em) rotateX(0deg)' }],
        { duration: 420 },
      );
  }
  $('seconds').textContent = two(t.second);
  $('ap').textContent = settings.h12 ? (t.hour < 12 ? 'AM' : 'PM') : '';
  $('date').textContent = t.year + '年' + t.month + '月' + t.day + '日';
  $('weekday').textContent = '星期' + '日一二三四五六'[new Date(t.year, t.month - 1, t.day).getDay()];
  const dim = settings.theme === 'night' || (settings.theme === 'auto' && (t.hour >= 23 || t.hour < 7));
  if (night !== dim) {
    night = dim;
    document.body.classList.toggle('night', night);
    syncMaterial();
    $('theme').innerHTML = icon(night ? 'sun' : 'moon');
    $('theme').setAttribute('aria-pressed', String(night));
  }
  updateTimer();
  updateResets();
}
$('theme').onclick = () => {
  settings.theme = night ? 'light' : 'night';
  save('settings', settings);
  tick();
  toast(night ? '已切換至夜間模式' : '已切換至日間模式');
};
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement)
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else
      await (
        document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen
      ).call(document.documentElement);
  } catch {
    toast('這個瀏覽器不支援全螢幕，請從分享選單加入主畫面。');
  }
};
for (const event of ['fullscreenchange', 'webkitfullscreenchange'])
  document.addEventListener(event, () => {
    $('full').innerHTML = icon(
      document.fullscreenElement || document.webkitFullscreenElement ? 'arrows-minimize' : 'arrows-maximize',
    );
  });
let wakeLock,
  keepOn = false;
async function keepAwake() {
  if (!navigator.wakeLock) return toast('此連線無法保持亮屏。請在裝置的顯示設定延長自動鎖定時間。');
  try {
    const lock = await navigator.wakeLock.request('screen');
    wakeLock = lock;
    keepOn = true;
    $('wake').classList.add('active');
    $('wake').lastElementChild.textContent = '亮屏中';
    lock.addEventListener('release', () => {
      if (wakeLock !== lock) return;
      wakeLock = null;
      $('wake').classList.remove('active');
      $('wake').lastElementChild.textContent = '保持亮屏';
    });
  } catch {
    toast('無法保持亮屏，請檢查省電模式或裝置設定。');
  }
}
$('wake').onclick = () => {
  if (wakeLock) {
    keepOn = false;
    wakeLock.release();
  } else keepAwake();
};

let timer = get('timer');
function updateTimer() {
  const left = timer ? Math.max(0, timer.until ? timer.until - seconds() : timer.paused) : null;
  const label =
    left === null ? '專注計時' : left === 0 ? '專注完成' : two(Math.floor(left / 60)) + ':' + two(left % 60);
  $('timer').lastElementChild.textContent = label;
  $('timer').classList.toggle('active', !!timer);
  if ($('countdown')) $('countdown').textContent = label;
  if (timer?.until && left === 0) {
    timer = { paused: 0 };
    save('timer', timer);
    toast('專注時間到，休息一下。');
    if (currentPanel === 'timer') showTimer();
  }
}
function showTimer() {
  openPanel(
    'timer',
    '專注計時',
    timer
      ? '<div id="countdown"></div><div class="buttons"><button id="end">結束</button>' +
          (timer.paused === 0
            ? ''
            : '<button class="primary" id="pause">' + (timer.until ? '暫停' : '繼續') + '</button>') +
          '</div>'
      : '<p>選擇專注時間，倒數會留在資訊板底部。</p><div class="buttons">' +
          [15, 25, 50].map((n) => '<button data-duration="' + n + '">' + n + ' 分鐘</button>').join('') +
          '</div>',
  );
  updateTimer();
  const commit = (value) => {
    timer = value;
    save('timer', timer);
    closePanel();
    updateTimer();
  };
  $('body')
    .querySelectorAll('[data-duration]')
    .forEach((b) => (b.onclick = () => commit({ until: seconds() + Number(b.dataset.duration) * 60 })));
  if ($('end')) $('end').onclick = () => commit(null);
  if ($('pause'))
    $('pause').onclick = () =>
      commit(timer.until ? { paused: timer.until - seconds() } : { until: timer.paused + seconds() });
}
$('timer').onclick = showTimer;

function select(id, label, items, value) {
  return (
    '<label>' +
    label +
    '<select id="' +
    id +
    '">' +
    Object.entries(items)
      .map(
        ([k, v]) =>
          '<option value="' + k + '"' + (String(value) === k ? ' selected' : '') + '>' + v + '</option>',
      )
      .join('') +
    '</select></label>'
  );
}
$('settings').onclick = () => {
  let names = Object.fromEntries(Object.keys(cities).map((key) => [key, cities[key][0]]));
  openPanel(
    'settings',
    '顯示設定',
    '<form id="options"><div class="fields">' +
      select('choose-zone', '時鐘地區', { ...names, device: '裝置本地時間' }, settings.zone) +
      select('choose-city', '天氣地區', { hk: '香港天文台' }, 'hk') +
      select('choose-second', '第二時區', { off: '關閉', ...names }, settings.secondZone) +
      select('choose-layout', '顯示模式', { board: '資訊板', clock: '純時鐘' }, settings.layout) +
      select('choose-hour', '時間格式', { 24: '24 小時', 12: '12 小時' }, settings.h12 ? 12 : 24) +
      select('choose-sec', '秒數', { show: '顯示', hide: '隱藏' }, settings.seconds ? 'show' : 'hide') +
      select('choose-clock-card', '時鐘卡片大小', cardOptions, settings.clockCard || 'regular') +
      select('choose-weather-card', '天氣卡片大小', cardOptions, settings.weatherCard || 'regular') +
      '</div>' +
      select(
        'choose-weather-picture',
        '天氣背景',
        { auto: '跟隨天氣轉換實景相', off: '只顯示天氣圖示' },
        settings.weatherPicture,
      ) +
      select(
        'choose-theme',
        '畫面亮度',
        { light: '日間', night: '夜間', auto: '按時鐘地區自動調暗（23:00 至 07:00）' },
        settings.theme,
      ) +
      '<p>輕按時鐘切換顯示模式。按調色盤更改主題及字體大小。</p><button class="primary wide">儲存設定</button></form>',
  );
  $('options').insertAdjacentHTML(
    'afterbegin',
    '<button type="button" id="settings-studio" class="sb-jump">' +
      icon('layout-dashboard') +
      '資訊牆、情景及提醒' +
      icon('chevron-right') +
      '</button>',
  );
  $('settings-studio').onclick = () => {
    closePanel();
    Stillboard.hub();
  };
  $('choose-clock-card').onchange = $('choose-weather-card').onchange = () =>
    applyCardSizes({
      clockCard: $('choose-clock-card').value,
      weatherCard: $('choose-weather-card').value,
    });
  $('options').onsubmit = (e) => {
    e.preventDefault();
    Object.assign(settings, {
      secondZone: $('choose-second').value,
      layout: $('choose-layout').value,
      city: $('choose-city').value,
      zone: $('choose-zone').value,
      h12: $('choose-hour').value === '12',
      seconds: $('choose-sec').value === 'show',
      theme: $('choose-theme').value,
      weatherPicture: $('choose-weather-picture').value,
      clockCard: $('choose-clock-card').value,
      weatherCard: $('choose-weather-card').value,
    });
    save('settings', settings);
    applySettings();
    closePanel();
  };
};
function condition(code, light = true) {
  const side = light ? 'day' : 'night';
  if (code === 0) return ['天晴', 'clear-' + side];
  if (code === 1 || code === 2) return [code === 1 ? '大致天晴' : '局部多雲', 'partly-cloudy-' + side];
  if (code === 3) return ['多雲', 'overcast'];
  if ([45, 48].includes(code)) return ['有霧', 'fog'];
  if ([51, 53, 55].includes(code)) return ['微雨', 'partly-cloudy-' + side + '-drizzle'];
  if ([56, 57, 66, 67].includes(code)) return ['凍雨', 'sleet'];
  if ([61, 63, 65].includes(code)) return [code === 65 ? '大雨' : '有雨', 'rain'];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ['下雪', 'snow'];
  if ([80, 81, 82].includes(code)) return ['驟雨', 'partly-cloudy-' + side + '-rain'];
  if ([95, 96, 99].includes(code)) return ['雷雨', 'thunderstorms-rain'];
  return ['未知天氣', null];
}
function weatherImage(code, isDay) {
  const [label, src] = condition(code, isDay);
  return src ? '<img class="sky" src="assets/' + src + '.svg" alt="' + label + '">' : icon('cloud-off');
}
function escapeText(value) {
  const label = document.createElement('span');
  label.textContent = value;
  return label.innerHTML;
}
const quantity = (v, unit = '°') => (Number.isFinite(v) ? Math.round(v) + unit : '—');
const hkToday = () => new Date(Date.now() + 28800000).toISOString().slice(0, 10);
let weatherDay = '',
  weatherId = 0,
  weatherAt = 0;
// Both providers supply the same weather codes and a day/night flag for the weather location.
function weatherScene({ weather_code: code, is_day: daylight, description }) {
  if ([95, 96, 99].includes(code)) return 'storm';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([45, 48].includes(code)) return 'fog';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rain';
  if (code === 3 || description === '有風') return 'overcast';
  if (!daylight) return 'night';
  if (code === 0 || description === '炎熱' || description === '乾燥') return 'sun';
  if (code === 1 || code === 2 || ['清涼', '溫暖', '潮濕', '寒冷'].includes(description)) return 'clouds';
  return '';
}
function showWeather(payload, failed = false) {
  const target = $('weather');
  const tile = target.closest('.weather');
  const scene = payload?.data?.current && weatherScene(payload.data.current);
  if (scene) {
    tile.dataset.scene = scene;
    tile.dataset.daylight = payload.data.current.is_day ? 'day' : 'night';
  } else {
    delete tile.dataset.scene;
    delete tile.dataset.daylight;
  }
  if (!payload) {
    target.innerHTML =
      '<div class="no-weather">' +
      icon(failed ? 'cloud-off' : 'cloud') +
      (failed ? '未能取得天氣，按右上角再試。' : '讀取天氣中…') +
      '</div>';
    $('weather-time').textContent = failed ? '重試' : '';
    return;
  }
  const {
    data: { current: c, daily: d },
    at,
  } = payload;
  const stale = failed || seconds() - at > 5400 || d.time[0] !== hkToday();
  const observation = new Date(at * 1000 + 28800000).toISOString().slice(11, 16);
  $('weather-time').textContent = (stale ? '上次 ' : '') + observation;
  $('weather-time').classList.toggle('stale', stale);
  target.innerHTML =
    '<div class="conditions"><div class="temp">' +
    quantity(c.temperature_2m) +
    '</div><div class="temp-detail"><strong>' +
    escapeText(c.description || condition(c.weather_code, c.is_day)[0]) +
    '</strong><span>天文台總部</span></div>' +
    (c.weather_code === null ? '' : weatherImage(c.weather_code, c.is_day)) +
    '</div>' +
    '<div class="details"><span>' +
    icon('droplet') +
    '濕度 ' +
    quantity(c.relative_humidity_2m, '%') +
    '</span><span>' +
    icon('umbrella') +
    (stale ? '顯著降雨 ' : '明日顯著降雨 ') +
    escapeText(d.psr?.[1] || '—') +
    '</span></div>' +
    '<div class="forecast">' +
    [1, 2, 3]
      .map((i) => {
        const day = stale
          ? escapeText(d.time[i].slice(5).replace('-', '/'))
          : i === 1
            ? '明天'
            : '週' + '日一二三四五六'[new Date(d.time[i] + 'T12:00:00').getDay()];
        return (
          '<div><span>' +
          day +
          '</span>' +
          (d.weather_code[i] === null
            ? '<small>' + escapeText(d.description[i] || '—') + '</small>'
            : weatherImage(d.weather_code[i])) +
          '<b>' +
          quantity(d.temperature_2m_max[i]) +
          ' <small>' +
          quantity(d.temperature_2m_min[i]) +
          '</small></b></div>'
        );
      })
      .join('') +
    '</div>';
}

let warningId = 0;
async function loadWarnings() {
  const token = ++warningId,
    node = $('warning');
  if (settings.city !== 'hk') {
    node.hidden = true;
    return;
  }
  try {
    const report = await BoardWeather.warnings();
    if (token !== warningId) return;
    if (!report.ok) throw Error();
    const labels = report.items.map((item) => item.name);
    node.hidden = !labels.length;
    node.lastElementChild.textContent =
      (labels[0] || '') + (labels.length > 1 ? ' +' + (labels.length - 1) : '');
    node.title = '香港天文台 ' + stamp(report.updatedAt) + ' ' + labels.join('、');
    node.setAttribute('aria-label', node.title);
    node.classList.remove('missing');
  } catch {
    if (token !== warningId) return;
    node.hidden = false;
    node.lastElementChild.textContent = '查閱警告';
    node.title = '暫時未能更新，按此查看香港天文台警告';
    node.setAttribute('aria-label', node.title);
    node.classList.add('missing');
  }
}
async function loadWeather() {
  loadWarnings();
  const id = ++weatherId,
    key = 'weather.hk',
    cached = get(key);
  $('weather-refresh').classList.add('busy');
  showWeather(cached);
  try {
    const data = await BoardWeather.current();
    if (id !== weatherId) return;
    if (!Number.isFinite(data.current?.temperature_2m) || !data.daily?.time?.[3] || !data.daily.weather_code)
      throw Error();
    weatherAt = seconds();
    weatherDay = data.daily.time[0];
    const payload = { data, at: data.updatedAt };
    showWeather(payload);
    save(key, payload);
  } catch {
    if (id === weatherId) {
      showWeather(cached, true);
      if (cached) toast('天氣更新失敗，暫時顯示上次預報。');
    }
  } finally {
    if (id === weatherId) $('weather-refresh').classList.remove('busy');
  }
}
$('weather-refresh').onclick = loadWeather;
$('share').onclick = () => {
  openPanel(
    'share',
    '分享資訊板',
    '<div class="pairing"><div id="qr"><img src="assets/share.png" alt="開啟 Stillboard 的公開網址"></div>' +
      '<p id="address">https://bookingyou.app/stillboard/</p>' +
      '<p>用另一部手機或平板掃碼，再於瀏覽器選單加入主畫面。只會分享網址，你的紀錄和設定會留在這部裝置。</p>' +
      '<button id="copy-address" class="primary">複製網址</button></div>',
  );
  $('copy-address').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('address').textContent);
      toast('已複製資訊板網址');
    } catch {
      toast('請長按網址複製。');
    }
  };
};
$('about').onclick = () => {
  openPanel(
    'about',
    'Stillboard · BookingYou',
    '<p>輕按時間進入純時鐘。左右掃即可換頁，按「模組」選擇內容及輪播時間。</p>' +
      '<p>用量、日程、便條與設定只存於目前瀏覽器。共用裝置的其他使用者也可以看到。清除網站資料會移除這些紀錄。</p>' +
      '<h3>新聞速覽</h3>' +
      '<p>標題來自 Yahoo 香港新聞、Google 台灣、Google AI 及 WIRED AI 的公開 RSS。每 20 分鐘檢查更新，時間按裝置時區顯示。按標題可開啟原文。</p>' +
      '<h3>政府開放數據</h3>' +
      '<p>天氣、警告及日出日落 © 香港特別行政區政府香港天文台。觀測時間以香港時間顯示。' +
      '<a href="https://www.hko.gov.hk/tc/" target="_blank" rel="noreferrer">香港天文台</a></p>' +
      '<p>2025 至 2027 年公眾假期 © 香港特別行政區政府數字政策辦公室 ' +
      '<a href="https://www.1823.gov.hk/tc/hong-kong-public-holidays-ical" target="_blank" rel="noreferrer">1823</a>。' +
      '以上數據經 <a href="https://data.gov.hk/tc/terms-and-conditions" target="_blank" rel="noreferrer">DATA.GOV.HK</a> 提供，知識產權屬香港特別行政區政府所有。</p>' +
      '<p>時鐘及天氣相片按時段和天氣狀況切換，並非即時影像。<a href="assets/credits.txt" target="_blank" rel="noreferrer">相片、圖示及字型來源</a></p>' +
      '<p>「自訂」提供交通、環境、新聞及市場卡。載入時，瀏覽器會連線至所選供應商。相片保留在本機，移除網站資料會同時移除相片及記錄。</p>' +
      '<p>熱門科技來自 Hacker News。農曆宜忌用於民俗參考。<a href="lib/lunar-license.txt" target="_blank" rel="noreferrer">農曆</a>、<a href="lib/suncalc-license.txt" target="_blank" rel="noreferrer">月相</a>及<a href="lib/qrcode-license.txt" target="_blank" rel="noreferrer">二維碼</a>授權。</p>' +
      '<p><a href="/" target="_blank" rel="noopener">BookingYou 主頁</a></p>',
  );
};
$('update').onclick = () => {
  openPanel(
    'usage-info',
    '用量說明',
    '<p>按「記錄用量」輸入平台顯示的已用百分比。每個平台可設定兩個週期和重置時間。按「已用」切換剩餘額度。</p>' +
      '<p>數值由你手動更新，時間到會提示重新記錄。白色刻度表示 5 小時或每週週期的時間進度。服務狀態連結可開啟平台的官方報告。</p>' +
      '<p>資料只儲存在這部裝置的瀏覽器，毋須提供帳戶密碼或 API 密鑰。</p>',
  );
};
$('toggle-metric').onclick = () => {
  settings.remaining = !settings.remaining;
  save('settings', settings);
  applySettings();
  render();
};
function record(id) {
  const entry = get('manual', {})[id];
  const windows = (Array.isArray(entry?.windows) ? entry.windows : [])
    .filter(
      (w) =>
        w &&
        Number.isInteger(w.minutes) &&
        Object.prototype.hasOwnProperty.call(periods, w.minutes) &&
        Number.isFinite(w.used) &&
        w.used >= 0 &&
        w.used <= 100 &&
        (w.resetAt == null || (Number.isFinite(w.resetAt) && w.resetAt > 0 && w.resetAt < 4102444800)),
    )
    .slice(0, 2);
  return { windows, updatedAt: Number(entry?.updatedAt) || 0 };
}
function resetText(at) {
  const remaining = Math.ceil((at - seconds()) / 60);
  if (remaining <= 0) return '已到重置時間，待更新';
  const d = Math.floor(remaining / 1440),
    h = Math.floor(remaining / 60) % 24,
    m = remaining % 60;
  return (d ? d + ' 日 ' + h + ' 小時' : (h ? h + ' 小時 ' : '') + m + ' 分鐘') + '後重置';
}
function updateResets() {
  document.querySelectorAll('[data-reset]').forEach((el) => {
    const at = Number(el.dataset.reset);
    if (at <= seconds() && !el.classList.contains('expired')) {
      render();
      return;
    }
    const label = resetText(at);
    if (el.textContent !== label) el.textContent = label;
  });
}
function meter(item) {
  const { used, minutes, resetAt } = item;
  const left = resetAt - seconds();
  const expired = resetAt && left <= 0;
  const n = Math.round((settings.remaining ? 100 - used : used) * 10) / 10;
  const label = periods[minutes] || '本期';
  const status = expired ? 'expired' : used >= 90 ? 'high' : used >= 75 ? 'warn' : '';
  let caption = '',
    tick = '';
  if ([300, 10080].includes(minutes) && left > 0 && left <= minutes * 60) {
    const fraction = left / (minutes * 60);
    const pace = Math.round(100 * (settings.remaining ? fraction : 1 - fraction));
    const text = (settings.remaining ? '時間尚餘 ' : '時間已過 ') + pace + '%';
    caption = '<small class="pace-slot"><i>' + text + '</i></small>';
    tick = '<i class="pace-tick" style="left:' + pace + '%" title="' + text + '"></i>';
  }
  return (
    '<div class="meter ' +
    status +
    '"><div class="row"><span>' +
    label +
    (minutes === 0 ? '額度' : '') +
    '</span>' +
    caption +
    '<b>' +
    (expired ? '—' : n + '<small>%</small>') +
    '</b></div>' +
    '<div class="track"><div style="width:' +
    (expired ? 0 : n) +
    '%"></div>' +
    tick +
    '</div>' +
    (resetAt
      ? '<div class="reset">' +
        icon('clock') +
        '<span title="' +
        stamp(resetAt) +
        '" data-reset="' +
        resetAt +
        '" class="' +
        status +
        '">' +
        resetText(resetAt) +
        '</span></div>'
      : '') +
    '</div>'
  );
}
function card(id) {
  const [name, img, , href] = services[id];
  const data = record(id);
  const windows = data.windows;
  const message = id === 'gemini' ? '在 Gemini 設定查看用量限制' : '輸入已用百分比及重置時間';
  let contents;
  if (windows.length) {
    contents =
      '<div class="meters ' +
      (windows.length === 2 ? 'double' : '') +
      '">' +
      windows.map(meter).join('') +
      '</div>';
  } else {
    contents =
      '<div class="empty"><button data-edit="' +
      id +
      '">' +
      icon('plus') +
      '記錄用量</button><p>' +
      message +
      '</p></div>';
  }
  return (
    '<article class="tile ' +
    id +
    '"><div class="row card-top"><h2><img alt="" src="assets/' +
    img +
    '.svg">' +
    name +
    '</h2>' +
    '<button data-edit="' +
    id +
    '" aria-label="編輯 ' +
    name +
    ' 用量">' +
    icon('pencil') +
    '</button></div>' +
    contents +
    '<div class="row card-footer"><span>' +
    '手動記錄' +
    (windows.length ? ' · ' + stamp(data.updatedAt) : '') +
    '</span><a class="health" href="' +
    href +
    '" target="_blank" rel="noreferrer" title="查看 ' +
    name +
    ' 官方服務狀態">服務狀態' +
    icon('arrow-up-right') +
    '</a></div></article>'
  );
}
function render() {
  $('sync').textContent = navigator.onLine ? '本機記錄' : '離線';
  $('sync').parentElement.classList.toggle('online', navigator.onLine);
  const focus = document.activeElement;
  const html = Object.keys(services).map(card).join('');
  if (render.html !== html) {
    $('cards').innerHTML = html;
    render.html = html;
    if (focus?.dataset.edit)
      document.querySelector('[data-edit="' + focus.dataset.edit + '"]').focus({ preventScroll: true });
  }
}
$('cards').onclick = (e) => {
  const id = e.target.closest('[data-edit]')?.dataset.edit;
  if (id) editUsage(id);
};

function dateInput(unix) {
  if (!unix) return '';
  const d = new Date(unix * 1000);
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function quotaRow(i, item) {
  return (
    '<div class="limit"><div class="fields">' +
    select('period' + i, '週期', periods, item?.minutes ?? (i ? 10080 : 300)) +
    '<label>已用百分比<input id="pct' +
    i +
    '" type="number" inputmode="decimal" min="0" max="100" step="0.1" placeholder="0 – 100" value="' +
    (item?.used ?? '') +
    '"></label></div>' +
    '<label>重置時間（可選，按裝置時間）<input type="datetime-local" id="reset' +
    i +
    '" value="' +
    dateInput(item?.resetAt) +
    '"></label></div>'
  );
}
function editUsage(id) {
  const [name, , link] = services[id];
  const initial = record(id);
  openPanel(
    'editor',
    name + ' 用量',
    '<form id="edit"><div id="manual"><a class="guide" href="' +
      link +
      '" target="_blank" rel="noreferrer">開啟 ' +
      name +
      ' ' +
      icon('arrow-up-right') +
      '</a><p>按平台提供的額度填寫。若顯示剩餘 80%，請填已用 20%。留空可移除該項紀錄。</p>' +
      quotaRow(0, initial.windows[0]) +
      quotaRow(1, initial.windows[1]) +
      '</div>' +
      '<p>' +
      '只儲存在此瀏覽器，請在額度重置後手動更新。</p>' +
      '<button class="primary wide" id="submit">儲存</button></form>',
  );
  $('edit').onsubmit = (e) => {
    e.preventDefault();
    const windows = [];
    for (let i = 0; i < 2; i++) {
      const pct = $('pct' + i).value;
      if (!pct) continue;
      const minutes = Number($('period' + i).value);
      if (windows.some((w) => w.minutes === minutes)) return toast('請選擇兩個不同的週期。');
      const time = $('reset' + i).value;
      const resetAt = time ? Math.floor(+new Date(time) / 1000) : null;
      if (time && (!Number.isFinite(resetAt) || resetAt >= 4102444800 || resetAt <= 0))
        return toast('請檢查重置日期。');
      windows.push({ minutes, used: Number(pct), resetAt });
    }
    if (!save('manual', { ...get('manual', {}), [id]: { windows, updatedAt: seconds() } })) return;
    closePanel();
    render();
    toast('已儲存 ' + name + ' 用量設定');
  };
}
function resume() {
  if (document.hidden) return;
  tick();
  render();
  if (seconds() - weatherAt >= 900 || weatherDay !== hkToday()) loadWeather();
  else loadWarnings();
  if (keepOn && !wakeLock) keepAwake();
}
document.addEventListener('visibilitychange', resume);
window.addEventListener('online', () => {
  weatherAt = 0;
  resume();
});
window.addEventListener('offline', render);
window.addEventListener('storage', (e) => {
  if (e.key === 'still.settings') {
    settings = get('settings', settings);
    applySettings();
  }
  if (e.key === 'still.timer') timer = get('timer');
  if (e.key === 'still.manual' || e.key === 'still.settings') render();
});
applySettings();
render();
loadWeather();
setInterval(() => {
  if (!document.hidden) tick();
}, 1000);
setInterval(() => {
  if (document.hidden) return;
  if (seconds() - weatherAt >= 900 || weatherDay !== hkToday()) loadWeather();
  else loadWarnings();
  render();
}, 300000);
