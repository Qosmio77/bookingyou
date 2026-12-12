'use strict';

// Keep the month on the device's calendar even when the large clock uses a different zone.
function miniMonth(day, holidays = {}) {
  const date = new Date(day + 'T12:00:00');
  if (!Number.isFinite(date.getTime())) return '';
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const week = '日一二三四五六';
  const rows = get('events', []);
  const marked = new Set(Array.isArray(rows) ? rows.map((event) => event.date) : []);
  date.setDate(1);
  const offset = date.getDay();
  date.setMonth(month, 0);
  const count = date.getDate();
  const weeks = Math.ceil((offset + count) / 7);
  const prefix = String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0') + '-';
  const grid = document.createElement('div');
  grid.className = 'mini-month';
  grid.style.setProperty('--weeks', weeks);
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', year + ' 年 ' + month + ' 月');
  grid.innerHTML =
    '<div class="mini-caption"><strong>' +
    month +
    ' 月 <small>' +
    year +
    '</small></strong>' +
    '<span>公眾假期</span><span>日程</span></div>' +
    [...week].map((name) => '<span aria-hidden="true">' + name + '</span>').join('');
  for (let n = 1; n <= count; n++) {
    const key = prefix + String(n).padStart(2, '0');
    const holiday = holidays?.[key];
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.date = key;
    button.textContent = n;
    button.tabIndex = key === day ? 0 : -1;
    if (n === 1) button.style.gridColumnStart = offset + 1;
    if (key === day) button.setAttribute('aria-current', 'date');
    if (holiday) button.classList.add('mini-holiday');
    if (marked.has(key)) button.classList.add('mini-event');
    button.title = [
      month + ' 月 ' + n + ' 日',
      '星期' + week[(offset + n - 1) % 7],
      holiday,
      marked.has(key) && '有日程',
    ]
      .filter(Boolean)
      .join('，');
    button.setAttribute('aria-label', button.title);
    grid.append(button);
  }
  return grid.outerHTML;
}

// One tab stop for the month. Each date opens the full editor via the widget's data-date handler.
document.addEventListener('keydown', (event) => {
  if (!event.target.matches?.('.mini-month > button[data-date]')) return;
  const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
  if (!delta) return;
  event.preventDefault();
  const buttons = [...event.target.parentElement.querySelectorAll('button')];
  const next = buttons[buttons.indexOf(event.target) + delta];
  if (next) {
    event.target.tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
  }
});

function openCalendar(dateString, holidays = {}, onChange = () => {}) {
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) =>
    String(d.getFullYear()).padStart(4, '0') + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  // A date-only ISO string parsed as UTC can display a different day on this device.
  const localDay = (key) => new Date(key + 'T12:00:00');
  const week = '日一二三四五六';
  const events = () => {
    const rows = get('events', []);
    return Array.isArray(rows) ? rows : [];
  };
  let selected = localDay(dateString);
  if (!Number.isFinite(selected.getTime())) selected = new Date();

  function moveMonth(delta) {
    const day = selected.getDate();
    selected.setMonth(selected.getMonth() + delta, 1);
    const end = new Date(selected);
    end.setMonth(end.getMonth() + 1, 0);
    selected.setDate(Math.min(day, end.getDate()));
    renderMonth();
  }

  function renderMonth(focusDay = false) {
    const year = selected.getFullYear();
    const month = selected.getMonth();
    const chosen = dayKey(selected);
    const today = dayKey(new Date());
    const rows = events();
    const marked = new Set(rows.map((event) => event.date));
    const days = $('cal-days');
    $('cal-month').textContent = year + ' 年 ' + (month + 1) + ' 月';
    $('cal-prev').disabled = year === 1 && month === 0;
    $('cal-next').disabled = year === 9999 && month === 11;
    days.replaceChildren();
    const day = new Date(selected);
    day.setDate(1);
    const start = day.getDay();
    while (day.getMonth() === month) {
      const key = dayKey(day);
      const holiday = holidays?.[key];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = day.getDate();
      if (day.getDate() === 1) btn.style.gridColumnStart = start + 1;
      if (day.getDay() === 0) btn.classList.add('cal-sunday');
      if (holiday) {
        btn.classList.add('cal-holiday');
        btn.title = holiday;
      }
      if (marked.has(key)) btn.classList.add('cal-marked');
      if (key === today) btn.setAttribute('aria-current', 'date');
      btn.setAttribute('aria-pressed', String(key === chosen));
      btn.setAttribute(
        'aria-label',
        [key, '星期' + week[day.getDay()], holiday, marked.has(key) && '有日程'].filter(Boolean).join('，'),
      );
      btn.tabIndex = key === chosen ? 0 : -1;
      btn.onclick = () => {
        selected = localDay(key);
        renderMonth(true);
      };
      days.append(btn);
      day.setDate(day.getDate() + 1);
    }
    if (focusDay) days.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    $('cal-date').textContent =
      month + 1 + ' 月 ' + selected.getDate() + ' 日　星期' + week[selected.getDay()];
    $('cal-special').textContent = holidays?.[chosen] || '';
    const agenda = $('cal-agenda');
    agenda.replaceChildren();
    const items = rows.filter((event) => event.date === chosen).sort((a, b) => a.time.localeCompare(b.time));
    if (!items.length) agenda.textContent = '當天未有日程';
    for (const event of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const time = document.createElement('span');
      const title = document.createElement('bdi');
      const edit = document.createElement('small');
      time.textContent = event.time || '全日';
      title.textContent = event.title;
      edit.textContent = '編輯';
      btn.append(time, title, edit);
      btn.onclick = () => showEditor(event);
      agenda.append(btn);
    }
  }

  function showMonth() {
    openPanel(
      'calendar',
      '月曆與日程',
      `
      <div class="cal-toolbar">
        <strong id="cal-month" aria-live="polite"></strong>
        <button id="cal-prev" aria-label="上一個月">‹</button>
        <button id="cal-today">今天</button>
        <button id="cal-next" aria-label="下一個月">›</button>
      </div>
      <div class="cal-week" aria-hidden="true">${[...week].map((d) => '<span>' + d + '</span>').join('')}</div>
      <div id="cal-days" role="group" aria-label="選擇日期"></div>
      <div class="cal-key"><span>香港公眾假期</span><span>有日程</span></div>
      <div class="cal-detail">
        <div aria-live="polite"><strong id="cal-date"></strong><span id="cal-special"></span></div>
        <button id="cal-add" class="primary">新增日程</button>
      </div>
      <div id="cal-agenda"></div>
      <div class="cal-note">使用裝置時間，日程只儲存在此瀏覽器。</div>
    `,
    );
    $('cal-prev').onclick = () => moveMonth(-1);
    $('cal-next').onclick = () => moveMonth(1);
    $('cal-today').onclick = () => {
      selected = new Date();
      renderMonth(true);
    };
    $('cal-add').onclick = () => showEditor(null);
    $('cal-days').onkeydown = (e) => {
      const delta = { ArrowUp: -7, ArrowDown: 7, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!delta) return;
      e.preventDefault();
      const d = new Date(selected);
      d.setDate(d.getDate() + delta);
      if (d.getFullYear() < 1 || d.getFullYear() > 9999) return;
      selected = d;
      renderMonth(true);
    };
    renderMonth();
  }

  function showEditor(event) {
    openPanel(
      'calendar',
      event ? '編輯日程' : '新增日程',
      `
      <form id="cal-editor">
        <label>日程名稱<input id="cal-title" type="text" maxlength="100" required autocomplete="off" placeholder="例如　覆診"></label>
        <label>日期<input id="cal-when" type="date" min="0001-01-01" max="9999-12-31" required></label>
        <label>時間（裝置時間）<input id="cal-time" type="time" required></label>
        <label class="cal-all"><input id="cal-all" type="checkbox">全日</label>
        <div id="cal-error" role="alert"></div>
        <div class="buttons">
          <button type="button" id="cal-cancel">取消</button>
          <button class="primary" type="submit">儲存</button>
        </div>
        <button type="button" id="cal-delete" hidden>刪除日程</button>
        <div id="cal-confirm" hidden>
          <p>確定刪除這項日程？</p>
          <div class="buttons">
            <button type="button" id="cal-keep">保留</button>
            <button type="button" id="cal-remove">確認刪除</button>
          </div>
        </div>
      </form>
    `,
    );
    const name = $('cal-title');
    const date = $('cal-when');
    const time = $('cal-time');
    const all = $('cal-all');
    const error = $('cal-error');
    name.value = event?.title || '';
    date.value = event?.date || dayKey(selected);
    all.checked = event?.time === '';
    time.value = event?.time || '09:00';
    all.onchange = () => {
      time.disabled = all.checked;
    };
    all.onchange();
    $('cal-cancel').onclick = showMonth;

    function commit(remove) {
      // Re-read so a newly added appointment in another tab isn't overwritten.
      const rows = events();
      const index = event ? rows.findIndex((entry) => entry.id === event.id) : -1;
      if (event && (index < 0 || ['title', 'date', 'time'].some((k) => rows[index][k] !== event[k]))) {
        error.textContent = '這項日程已變更，請返回月曆再試。';
        return;
      }
      if (remove) {
        rows.splice(index, 1);
      } else {
        const entry = {
          id: event?.id || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
          title: name.value.trim(),
          date: date.value,
          time: all.checked ? '' : time.value,
        };
        if (!entry.title) {
          error.textContent = '請輸入日程名稱。';
          name.focus();
          return;
        }
        if (index < 0) rows.push(entry);
        else rows[index] = entry;
      }
      save('events', rows);
      if (JSON.stringify(get('events', null)) !== JSON.stringify(rows)) {
        error.textContent = '無法儲存，請檢查瀏覽器的儲存空間。';
        return;
      }
      if (!remove) selected = localDay(date.value);
      onChange();
      showMonth();
    }

    $('cal-editor').onsubmit = (e) => {
      e.preventDefault();
      commit(false);
    };
    if (event) {
      const toggleDelete = (confirm) => {
        $('cal-delete').hidden = confirm;
        $('cal-confirm').hidden = !confirm;
        $(confirm ? 'cal-keep' : 'cal-delete').focus();
      };
      $('cal-delete').hidden = false;
      $('cal-delete').onclick = () => toggleDelete(true);
      $('cal-keep').onclick = () => toggleDelete(false);
      $('cal-remove').onclick = () => commit(true);
    }
    if (!event) name.focus();
  }

  showMonth();
}
