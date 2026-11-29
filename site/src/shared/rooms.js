export const ROOMS = Object.freeze([
  { id: 'rain', name: '雨窗阅览室', subtitle: '窗外有雨，心里有晴', tag: '雨夜 · 靠窗', sound: 'rain', capacity: 12 },
  { id: 'forest', name: '林间书房', subtitle: '把书翻到有风的那页', tag: '森林 · 静谧', sound: 'forest', capacity: 12 },
  { id: 'lamplight', name: '听松阁', subtitle: '一楼松风堂 · 二楼藏卷楼', tag: '中式书房 · 二层', sound: 'fire', capacity: 12 },
  { id: 'vault', name: '玄金秘阁', subtitle: '鎏金暗木 · 玉阶生凉', tag: '地下 · 华装', sound: 'fire', capacity: 12 },
]);

export const findRoom = (id) => ROOMS.find((room) => room.id === id);
export const PRESENCE_TTL_MS = 75_000;
export const AVATARS = Object.freeze([
  { id: 'default', name: '卡通读者', detail: '原版毛衣和背包' },
  { id: 'poet', name: '青衣诗客', detail: '男角色 · 青袍与束发' },
  { id: 'scribe', name: '绛衣墨客', detail: '女角色 · 绛袍与簪发' },
]);
export const isAvatar = (id) => AVATARS.some((avatar) => avatar.id === id);
