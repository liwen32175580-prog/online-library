const paths = {
  lamp: '<path d="M7 3h10l4 9H3zM12 12v8M7 21h10M5 15l-1 2m15-2 1 2"/>',
  moon: '<path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  cloud: '<path d="M6 17a4 4 0 0 1-.25-8 6 6 0 0 1 11.5-1.2A4.65 4.65 0 0 1 18 17Z"/>',
  fog: '<path d="M4 8h16M2 12h16M6 16h16M4 20h14"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7m-12-3L12 7l3.3-3m-6.6 16 3.3-3 3.3 3"/>',
  storm: '<path d="M7 15H6a4 4 0 0 1 0-8 6 6 0 0 1 11-1 4.5 4.5 0 0 1 1 9h-1m-4-3-4 5h4l-2 4"/>',
  leaf: '<path d="M20 4C8 1 1 9 6 16c7 6 16-1 14-12ZM4 21 16 9M10 15v-5m0 5h5"/>',
  'cloud-rain': '<path d="M7 14H6a4 4 0 0 1 0-8 6 6 0 0 1 11-1 4.5 4.5 0 0 1 1 9h-1M8 17l-1 3m6-3-1 3m6-3-1 3"/>',
  book: '<path d="M5 3h14v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 14h16M7 7h8M7 10h5"/>',
  'book-open': '<path d="M12 5C9 3 5 3 2 4v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v15M5 8h4M5 12h4m6-4h4m-4 4h4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  share: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-3M9 14l6 3"/>',
  armchair: '<path d="M5 11V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5M5 17v4m14-4v4M3 10a2 2 0 0 1 2 2v3h14v-3a2 2 0 1 1 4 0v7H1v-7a2 2 0 0 1 2-2Z"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  shrink: '<path d="M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5"/>',
  spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/>',
  coffee: '<path d="M4 8h12v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Zm12 1h2a3 3 0 0 1 0 6h-2M8 2v2m4-2v2M2 22h18"/>',
  play: '<path d="m8 4 12 8L8 20V4Z"/>',
  pause: '<path d="M7 4v16M17 4v16"/>',
  volume: '<path d="M11 4 6 8H2v8h4l5 4V4Zm5 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  'volume-off': '<path d="M11 4 6 8H2v8h4l5 4V4Zm5 5 6 6m0-6-6 6"/>',
  fire: '<path d="M12 2c2 6-4 7-2 11 2 0 4-3 4-5 4 3 7 7 4 11-3 4-11 4-13-1C2 12 9 9 12 2Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18M7 15h3m4 0h3m-10 3h3"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v2"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  footprints: '<path d="M8 3c1.8 0 3 1.6 3 3.5S9.8 10 8 10 5 8.4 5 6.5 6.2 3 8 3Zm0 9c1.4 0 2.4 1 2.4 2.2S9.4 16.5 8 16.5s-2.4-1-2.4-2.3S6.6 12 8 12Zm8-6c1.8 0 3 1.6 3 3.5S17.8 13 16 13s-3-1.6-3-3.5S14.2 6 16 6Zm0 9c1.4 0 2.4 1 2.4 2.2s-1 2.3-2.4 2.3-2.4-1-2.4-2.3S14.6 15 16 15Z"/>',
};

export function icon(name) {
  if (name === 'flame') name = 'fire';
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.book}</svg>`;
}

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((element) => { element.innerHTML = icon(element.dataset.icon); });
}
