/*
 * 天氣資料 © 香港特別行政區政府香港天文台，經 DATA.GOV.HK 提供。
 * https://data.gov.hk/tc/terms-and-conditions
 * https://data.weather.gov.hk/weatherAPI/doc/HKO_Open_Data_API_Documentation.pdf
 * https://www.hko.gov.hk/textonly/v2/explain/wxicon_e.htm
 * https://www.hko.gov.hk/tc/wxinfo/currwx/fnd.htm
 * https://data.gov.hk/en-data/dataset/hk-hko-rss-times-of-sunrise-suntransit-sunset
 *
 * These are public open datasets, not copies of Observatory web page artwork.
 * The display should show the above attribution and use description for labels.
 */
(() => {
  'use strict';

  const endpoint = 'https://data.weather.gov.hk/weatherAPI/opendata/';
  const requests = new Map();
  const psrLevels = ['低', '中低', '中', '中高', '高'];

  // Share in-flight requests between the refresh button and automatic updates.
  function fetchReport(type, path = 'weather.php?dataType=' + type + '&lang=tc') {
    if (requests.has(type)) return requests.get(type);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const request = fetch(endpoint + path, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
      cache: 'no-store',
    })
      .then((res) => {
        if (!res.ok) throw Error('天文台資料暫時未能更新');
        return res.json();
      })
      .finally(() => {
        clearTimeout(timeout);
        requests.delete(type);
      });
    requests.set(type, request);
    return request;
  }

  // WMO-like codes only select a matching local icon in the existing board.
  // Use the HKO description, as several distinct conditions share one pictogram.
  const symbols = {
    50: [0, '天晴'],
    51: [1, '間有陽光'],
    52: [2, '短暫陽光'],
    53: [80, '陽光及驟雨'],
    54: [81, '陽光及驟雨'],
    60: [3, '多雲'],
    61: [3, '陰天'],
    62: [51, '微雨'],
    63: [63, '有雨'],
    64: [65, '大雨'],
    65: [95, '雷暴'],
    76: [3, '大致多雲'],
    77: [1, '大致天晴'],
    80: [null, '有風'],
    81: [null, '乾燥'],
    82: [null, '潮濕'],
    83: [45, '有霧'],
    84: [45, '薄霧'],
    85: [45, '煙霞'],
    90: [null, '炎熱'],
    91: [null, '溫暖'],
    92: [null, '清涼'],
    93: [null, '寒冷'],
  };
  function symbol(code) {
    if (code >= 70 && code <= 75) return [0, '天晴'];
    return symbols[code] || [null, '香港天氣'];
  }

  function value(item, unit) {
    return item?.unit === unit && Number.isFinite(item.value) ? item.value : null;
  }

  function station(group, unit) {
    const reading = group?.data?.find((item) => item.place === '香港天文台');
    return value(reading, unit);
  }

  const hkDate = () => new Date(Date.now() + 8 * 3600000);
  let cachedSun;
  async function sun(date = hkDate().toISOString().slice(0, 10)) {
    if (cachedSun?.date === date) return cachedSun;
    const [year, month, day] = date.split('-');
    const url =
      'opendata.php?dataType=SRS&year=' +
      year +
      '&month=' +
      Number(month) +
      '&day=' +
      Number(day) +
      '&rformat=json';
    const report = await fetchReport('SRS' + date, url);
    const row = report.data?.find((values) => values[0] === date);
    const isTime = (v) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
    if (!row || !isTime(row[1]) || !isTime(row[3])) throw Error('日出日落資料暫缺');
    cachedSun = Object.freeze({ date, sunrise: row[1], sunset: row[3] });
    return cachedSun;
  }

  async function current() {
    // An unavailable forecast must not suppress a valid station observation.
    const [report, forecast, solar] = await Promise.all([
      fetchReport('rhrread'),
      fetchReport('fnd').catch(() => null),
      sun().catch(() => null),
    ]);
    const temperature = station(report.temperature, 'C');
    const observed = Date.parse(report.temperature?.recordTime || report.updateTime);
    if (temperature === null || !Number.isFinite(observed)) throw Error('天文台觀測資料暫缺');

    // All date buckets are fixed to Hong Kong time regardless of the device zone.
    // Before the morning forecast is issued, the previous issue can include today.
    const hkNow = hkDate();
    const dates = [0, 1, 2, 3].map((offset) =>
      new Date(hkNow.getTime() + offset * 86400000).toISOString().slice(0, 10),
    );
    const days = dates.map((date) =>
      forecast?.weatherForecast?.find((row) => row.forecastDate === date.replace(/-/g, '')),
    );
    const icon = report.icon?.[0];
    const [code, description] = symbol(icon);
    const today = solar?.date === dates[0] ? solar : null;
    const time = hkNow.toISOString().slice(11, 16);
    const daylight = today
      ? time >= today.sunrise && time < today.sunset
      : icon >= 70 && icon <= 77
        ? false
        : hkNow.getUTCHours() >= 6 && hkNow.getUTCHours() < 18;

    return {
      updatedAt: Math.floor(observed / 1000),
      current: {
        temperature_2m: temperature,
        relative_humidity_2m: station(report.humidity, 'percent'),
        apparent_temperature: null,
        is_day: Number(daylight),
        weather_code: code,
        description,
      },
      daily: {
        time: dates,
        sunrise: [today?.sunrise || null],
        sunset: [today?.sunset || null],
        weather_code: days.map((day) => symbol(day?.ForecastIcon)[0]),
        description: days.map((day) => (day ? symbol(day.ForecastIcon)[1] : null)),
        temperature_2m_max: days.map((day) => value(day?.forecastMaxtemp, 'C')),
        temperature_2m_min: days.map((day) => value(day?.forecastMintemp, 'C')),
        // PSR is a category for significant rainfall, not a percentage chance of rain.
        psr: days.map((day) => (psrLevels.includes(day?.PSR) ? day.PSR : null)),
        precipitation_probability_max: days.map(() => null),
      },
    };
  }

  async function warnings() {
    try {
      const data = await fetchReport('warnsum');
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error();
      const items = [];
      for (const item of Object.values(data)) {
        const { name, code, actionCode, expireTime } = item;
        if (actionCode === 'CANCEL' || code === 'CANCEL') continue;
        if (
          !['ISSUE', 'REISSUE', 'UPDATE', 'EXTEND'].includes(actionCode) ||
          typeof name !== 'string' ||
          !name.trim() ||
          typeof code !== 'string' ||
          !code.trim()
        ) {
          throw Error();
        }
        if (expireTime != null) {
          const expiry = Date.parse(expireTime);
          if (!Number.isFinite(expiry)) throw Error();
          if (expiry <= Date.now()) continue;
        }
        items.push({ name, code });
      }
      return { ok: true, items, updatedAt: Math.floor(Date.now() / 1000) };
    } catch {
      return { ok: false, items: [], updatedAt: Math.floor(Date.now() / 1000) };
    }
  }

  window.BoardWeather = Object.freeze({ current, warnings, sun: () => sun() });
})();
