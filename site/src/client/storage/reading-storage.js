const KEY = 'lamplit.readings.v1';
const PREFS = 'lamplit.preferences.v1';

export function createReadingStorage(onError) {
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (!Array.isArray(data)) return [];
      return data.filter((item) => item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.roomId === 'string' && Number.isFinite(item.seconds) && item.seconds >= 0 && Number.isFinite(item.endedAt)).slice(0, 200);
    } catch { onError('无法读取本机记录，仍可以正常阅读。'); return []; }
  }
  function write(records) {
    try { localStorage.setItem(KEY, JSON.stringify(records.slice(0, 200))); return true; }
    catch { onError('这台设备暂时无法保存记录，请勿关闭阅读小票。'); return false; }
  }
  return {
    read,
    save(record) { const records = read(); if (!records.some((item) => item.id === record.id)) records.unshift(record); return write(records); },
    clear: () => write([]),
    preferences() { try { return JSON.parse(localStorage.getItem(PREFS) || '{}') || {}; } catch { return {}; } },
    setPreferences(value) { try { localStorage.setItem(PREFS, JSON.stringify(value)); } catch { /* Preferences are optional. */ } },
  };
}
