import { icon } from './icons.js';

const KEY = 'lamplit.weather.v1';
const SIX_HOURS = 6 * 60 * 60 * 1000;

function condition(code, day) {
  if (code === 0) return day ? ['sun', '晴'] : ['moon', '晴夜'];
  if ([1, 2, 3].includes(code)) return ['cloud', code === 3 ? '阴' : '多云'];
  if ([45, 48].includes(code)) return ['fog', '雾'];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ['snow', '雪'];
  if ([95, 96, 99].includes(code)) return ['storm', '雷雨'];
  if (code >= 51 && code <= 82) return ['cloud-rain', '雨'];
  return ['cloud', '天气待更新'];
}

function readCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(KEY));
    if (typeof cached?.city === 'string' && Number.isInteger(cached.code) && Number.isFinite(cached.temperature) &&
        Number.isFinite(cached.savedAt) && cached.savedAt <= Date.now()) return cached;
  } catch { /* The feature can run without storage. */ }
  return null;
}

export function mountWeather({ enabled, save, ready }) {
  const button = document.getElementById('weather-button');
  const panel = document.getElementById('weather-panel');
  const toggle = document.getElementById('weather-switch');
  const report = document.getElementById('weather-report');
  let cached = readCache();
  let request;
  let timeout;
  let lastFailure = 0;

  function paint() {
    const [symbol, label] = enabled && cached ? condition(cached.code, cached.day) : ['cloud', ''];
    button.firstElementChild.innerHTML = icon(symbol);
    button.dataset.enabled = String(enabled);
    button.dataset.condition = symbol;
    const text = cached ? cached.city + ' · ' + label + ' · ' + cached.temperature + ' °C' : '';
    report.textContent = !enabled ? '天气已关闭' : !ready() && !cached ? '正在连接图书馆…' : request && !cached ? '正在获取访问地天气…' :
      cached ? text + (Date.now() - cached.savedAt >= SIX_HOURS ? '（上次数据）' : '') : '暂时无法获取访问地天气';
    button.title = enabled && cached ? report.textContent : '访问地天气';
    button.setAttribute('aria-label', enabled && cached ? '访问地天气，' + report.textContent : '访问地天气');
  }

  async function refresh() {
    if (!enabled || request || !ready()) return;
    clearTimeout(timeout);
    const next = Math.max(cached?.savedAt || 0, lastFailure) + SIX_HOURS;
    if (next > Date.now()) {
      timeout = setTimeout(refresh, next - Date.now());
      paint();
      return;
    }
    const current = new AbortController();
    request = current;
    paint();
    try {
      const response = await fetch('/api/weather', {
        method: 'POST',
        cache: 'no-store',
        signal: AbortSignal.any([current.signal, AbortSignal.timeout(8000)]),
      });
      if (!response.ok) throw new Error('Weather unavailable');
      const { data } = await response.json();
      if (request !== current) return;
      cached = { ...data, savedAt: Date.now() };
      try { localStorage.setItem(KEY, JSON.stringify(cached)); } catch { /* Use the in-memory cache. */ }
    } catch {
      if (request !== current) return;
      lastFailure = Date.now();
    } finally {
      if (request === current) {
        request = null;
        refresh();
      }
    }
  }

  function show(open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }

  toggle.checked = enabled;
  toggle.addEventListener('change', () => {
    enabled = toggle.checked;
    save(enabled);
    if (enabled) { lastFailure = 0; refresh(); return; }
    clearTimeout(timeout);
    request?.abort();
    request = null;
    paint();
  });
  button.addEventListener('click', () => show(panel.hidden));
  document.addEventListener('pointerdown', (event) => {
    if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) show(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) { show(false); button.focus(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  paint();
  return { refresh };
}
