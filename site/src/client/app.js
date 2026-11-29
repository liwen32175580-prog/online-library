import { ROOMS, findRoom, isAvatar } from '../shared/rooms.js';
import { isInsideLibrary, floorHeightAt, isUpstairs, roomAt, seatsForRoom, upcomingRoom } from '../shared/world.js';
import { createLibraryStore } from './application/library-store.js';
import { ReadingTimer } from './domain/reading-timer.js';
import { createReadingStorage } from './storage/reading-storage.js';
import { createAmbience } from './audio/ambience.js';
import { createFootsteps } from './audio/footsteps.js';
import { hydrateIcons, icon } from './components/icons.js';
import { createDialogs } from './components/dialogs.js';
import { mountRoomOptions } from './components/room-options.js';
import { mountWeather } from './components/weather.js';
import { createCampusScene } from './scene/campus-scene.js';

const $ = (id) => document.getElementById(id);
hydrateIcons();
let toastTimeout;
function toast(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimeout); toastTimeout = setTimeout(() => { $('toast').hidden = true; }, 5000); }
const storage = createReadingStorage(toast);
const preferences = storage.preferences();
const timer = new ReadingTimer([25, 45, 60].includes(preferences.duration) ? preferences.duration * 60 : 1500);
const audio = createAmbience();
const footsteps = createFootsteps();
const dialogs = createDialogs($('app-dialog'), $('dialog-content'));
let roomId = findRoom(new URLSearchParams(location.search).get('room'))?.id || ROOMS[0].id;
let current = { rooms: [], me: null, connected: false, busy: false };
let paintedRoom;
let sessionStartedAt;
let recorded = false;
let sessionTitle = '';
let sessionRoom;
let campus;
let nearbySeat = null;
let autoSeatTarget = null;
let positionSending = false;
let queuedPosition;
let firstPosition;
let approachingRoom;
let savedAvatar = isAvatar(preferences.avatar) ? preferences.avatar : null;
let weather;

async function sendPosition(position) {
  queuedPosition = position;
  firstPosition ||= position;
  if (Math.hypot(position.x - firstPosition.x, position.z - firstPosition.z) > .5) document.body.dataset.moved = 'true';
  const inside = isInsideLibrary(position.x, position.z);
  document.body.dataset.inside = String(inside);
  const inStudy = ['lamplight', 'vault'].includes(roomAt(position.x, position.z));
  const level = floorHeightAt(position.x, position.z);
  const floor = isUpstairs(position.z) ? '二楼藏卷楼' : level > .05 ? '前往藏卷楼的木阶' : level < -.05 ? '地下玄金秘阁 · 玉阶下行' : '一楼松风堂 · 右侧木梯上楼';
  const zoomHelp = matchMedia('(pointer: coarse)').matches ? '双指捏合缩放' : '触控板双指滑动缩放';
  $('world-help').lastElementChild.textContent = `${inStudy ? floor : inside ? '点击空椅子入座' : '点击地面行走 · 拖动环顾'} · ${zoomHelp}`;
  const ahead = upcomingRoom(position.x, position.z, position.yaw);
  if (approachingRoom !== ahead) { approachingRoom = ahead; updateVenueCounts(); }
  if (positionSending || !current.connected || current.me?.seatId) return;
  positionSending = true;
  try {
    while (queuedPosition && current.connected && !current.me?.seatId) {
      const latest = queuedPosition; queuedPosition = null;
      const { roomId: destination } = await store.position(latest);
      if (destination !== current.me?.roomId) await store.refresh();
    }
  } catch { /* Room polling owns reconnection and offline feedback. */ }
  finally { positionSending = false; }
}

function updateVenueCounts() {
  const list = $('world-room-counts');
  list.hidden = !current.connected;
  if (!current.connected) return;
  const preview = approachingRoom === 'rain' && roomId === 'forest' ? 'forest' : approachingRoom;
  const rows = ROOMS.map((room) => {
    const state = current.rooms.find((venue) => venue.id === room.id);
    const readers = state?.readers || [];
    const men = readers.filter((reader) => reader.avatar === 'poet').length;
    const women = readers.filter((reader) => reader.avatar === 'scribe').length;
    const remaining = room.capacity - (state?.seats.length || 0);
    const waiting = state?.waiting || 0;
    const row = document.createElement('li');
    row.dataset.preview = String(room.id === preview);
    row.dataset.current = String(room.id === roomId);
    const name = document.createElement('strong');
    const lamp = document.createElement('i');
    lamp.className = 'venue-lamp';
    lamp.dataset.state = waiting > 0 ? 'waiting' : remaining > 0 ? 'available' : 'full';
    lamp.title = waiting > 0 ? '正在排队' : remaining > 0 ? '有空位' : '已满座';
    lamp.setAttribute('aria-hidden', 'true');
    name.append(lamp, room.id === preview ? '即将进入 · ' + room.name : room.name);
    const seats = document.createElement('span');
    seats.textContent = `${state?.online || 0} 人 · 余 ${remaining} 座 · ${waiting} 人等候`;
    const avatars = document.createElement('small');
    avatars.textContent = `男角色 ${men} · 女角色 ${women} · 默认 ${readers.length - men - women}`;
    row.append(name, seats, avatars);
    return row;
  });
  list.replaceChildren(...rows);
}

function updateContext() {
  const action = $('context-action');
  const state = current.rooms.find((room) => room.id === roomId);
  const me = current.me;
  const full = (state?.seats.length || 0) >= findRoom(roomId).capacity;
  const reservedSeconds = me?.reservationExpiresAt ? Math.max(0, Math.ceil((me.reservationExpiresAt - (current.serverTime || Date.now())) / 1000)) : 0;
  const closeSeat = nearbySeat?.room === roomId ? nearbySeat : null;
  action.hidden = !me || !current.connected || (!me.seatId && !me.queuePosition && !me.reservedSeatId && !closeSeat && !full);
  action.disabled = current.busy;
  if (me?.seatId) action.textContent = '起身，继续走走';
  else if (me?.queuePosition) action.textContent = `等候第 ${me.queuePosition} 位 · 取消等候`;
  else if (me?.reservedSeatId && closeSeat?.id !== me.reservedSeatId) action.textContent = `${me.reservedSeatId} 号座位已为你保留 · 请走近`;
  else if (closeSeat) {
    const occupied = state?.seats.find((seat) => seat.seatId === closeSeat.id && !seat.isSelf);
    action.textContent = occupied ? full ? '暂时满座 · 加入等候' : `${closeSeat.id} 号已有读者 · 请找空位` : `坐在 ${closeSeat.id} 号座位阅读`;
    if (occupied && !full) action.disabled = true;
  } else if (full) action.textContent = '阅览室满座 · 加入等候';
  const status = $('world-status-message');
  status.textContent = !current.connected ? '正在连接本地图书馆…' : me?.reservedSeatId ? `已为你保留 ${me.reservedSeatId} 号座位 · 剩余 ${reservedSeconds} 秒` : me?.queuePosition ? `等候第 ${me.queuePosition} 位` : me?.seatId ? `${findRoom(roomId).name} · 你在 ${me.seatId} 号座位` : '';
  status.hidden = !status.textContent;
}

function timerActive() { return ['running', 'paused'].includes(timer.status); }
function updateToday() {
  const today = new Date().toLocaleDateString('en-CA');
  const seconds = storage.read().filter((record) => new Date(record.endedAt).toLocaleDateString('en-CA') === today).reduce((sum, record) => sum + record.seconds, 0);
  $('today-minutes').textContent = String(Math.floor(seconds / 60));
}

try {
  $('library-scene').replaceChildren();
  campus = createCampusScene($('library-scene'), {
    onPosition: sendPosition,
    onNearby: (seat) => {
      nearbySeat = seat;
      updateContext();
      if (autoSeatTarget && seat?.id === autoSeatTarget.id && seat.room === roomId) {
        const target = autoSeatTarget;
        autoSeatTarget = null;
        sitAt(target);
      }
    },
    onSeat: sitAt,
    onError: toast,
    onFootstep: (surface) => footsteps.step(surface),
  });
} catch {
  const message = document.createElement('div'); message.className = 'scene-failure';
  message.textContent = '当前浏览器无法创建 3D 场景。请启用硬件加速，或使用支持 WebGL 2 的浏览器重新打开。';
  $('library-scene').replaceChildren(message);
}
const updateRooms = mountRoomOptions($('room-options'), async (nextRoom) => {
  if (nextRoom === roomId) return;
  if (timerActive()) { toast('先完成这段阅读，再去另一间书房坐坐。'); return; }
  await perform(() => store.move(nextRoom));
});

function renderLibrary(snapshot) {
  const reconnected = snapshot.connected && !current.connected;
  current = snapshot;
  if (snapshot.me) roomId = snapshot.me.roomId;
  const room = findRoom(roomId);
  if (paintedRoom !== roomId) {
    $('library-scene').dataset.room = roomId;
    $('room-title').textContent = room.name;
    $('room-description').textContent = room.subtitle;
    document.querySelector('.room-symbol').innerHTML = icon({ rain: 'cloud-rain', forest: 'leaf', lamplight: 'lamp', vault: 'spark' }[roomId]);
    const url = new URL(location.href);
    url.searchParams.set('room', roomId);
    history.replaceState(null, '', url);
    paintedRoom = roomId;
  }
  const state = snapshot.rooms.find((item) => item.id === roomId);
  campus?.setState(snapshot.rooms, snapshot.me, snapshot.connected);
  updateVenueCounts();
  updateRooms(roomId, snapshot.rooms, snapshot.busy);
  $('connection-state').dataset.offline = String(!snapshot.connected);
  $('connection-label').textContent = snapshot.connected ? `${state?.online || 0} 人在馆` : '连接中，稍候';
  $('reader-name').textContent = snapshot.me?.name || '正在重新连接';
  const seated = snapshot.me?.seatId;
  $('seat-status').textContent = seated ? `你在 ${String(seated).padStart(2, '0')} 号座位，灯已经亮了` : '选一个座位，开启今晚的阅读';
  $('online-detail').textContent = !snapshot.connected ? '暂时连接不上，正在重试' : state?.online > 1 ? `此刻，有 ${state.online - 1} 位读者和你一起安静待着` : '你是此刻第一位读者，欢迎入馆';
  $('auto-seat-label').textContent = seated ? '离开座位' : '为我选座';
  $('auto-seat').disabled = !snapshot.connected || snapshot.busy || timerActive();
  updateContext();
  renderTimer();
  if (reconnected) weather?.refresh();
  if (savedAvatar && snapshot.connected && !snapshot.busy && snapshot.me?.avatar !== savedAvatar) {
    const avatar = savedAvatar;
    savedAvatar = null;
    perform(() => store.avatar(avatar));
  }
}

const store = createLibraryStore(renderLibrary);
async function perform(operation) {
  try { await operation(); }
  catch (error) { toast(error.message); await store.refresh(); }
}

function renderTimer() {
  const state = timer.snapshot();
  $('timer-value').textContent = `${String(Math.floor(state.remaining / 60)).padStart(2, '0')}:${String(state.remaining % 60).padStart(2, '0')}`;
  $('ring-progress').style.strokeDashoffset = String(559.2 * state.elapsed / timer.target);
  $('timer-caption').textContent = state.status === 'running' ? '书页之间，时间慢下来' : state.status === 'paused' ? '歇一歇，故事会等你' : '让心慢慢安静下来';
  const active = timerActive();
  $('timer-finish').hidden = !active;
  $('book-title').disabled = active;
  document.querySelectorAll('[data-duration]').forEach((button) => { button.disabled = active; button.setAttribute('aria-pressed', String(Number(button.dataset.duration) * 60 === timer.target)); });
  const start = $('timer-start');
  const seated = Boolean(current.me?.seatId);
  start.disabled = !active && current.busy;
  $('start-label').textContent = state.status === 'running' ? '暂停一下' : state.status === 'paused' ? '继续阅读' : seated ? '开始阅读' : '去找座位';
  start.querySelector('[data-icon]').innerHTML = icon(state.status === 'running' ? 'pause' : active || seated ? 'play' : 'armchair');
  document.querySelector('.focus-note').textContent = seated ? '把手机放远一点，让故事离你近一点。' : '坐下后就能开始计时。填写的书名会保留。';
  $('auto-seat').disabled = !current.connected || current.busy || active;
  if (state.status === 'complete' && timer.status === 'running' && !recorded) finishReading();
}

function finishReading() {
  if (recorded || !sessionStartedAt) return;
  recorded = true;
  const result = timer.finish();
  const record = { id: crypto.randomUUID(), title: sessionTitle, roomId: sessionRoom, startedAt: sessionStartedAt, endedAt: Date.now(), seconds: result.elapsed, completed: result.elapsed >= timer.target };
  const saved = storage.save(record);
  timer.reset();
  sessionStartedAt = null;
  updateToday();
  renderTimer();
  $('announcement').textContent = `本次阅读已结束，读了 ${record.seconds} 秒。`;
  dialogs.receipt(record, saved);
}

$('timer-start').addEventListener('click', () => {
  if (timer.status === 'running') { timer.pause(); $('announcement').textContent = '阅读已暂停。'; }
  else {
    if (timer.status === 'idle') {
      if (!current.me?.seatId) { guideToSeats(); return; }
      recorded = false;
      sessionStartedAt = Date.now();
      sessionRoom = roomId;
      sessionTitle = $('book-title').value.trim();
    }
    timer.start();
    $('announcement').textContent = '阅读开始了。';
  }
  renderTimer();
});
$('timer-finish').addEventListener('click', finishReading);
document.querySelectorAll('[data-duration]').forEach((button) => button.addEventListener('click', () => {
  timer.reset(Number(button.dataset.duration) * 60);
  preferences.duration = Number(button.dataset.duration);
  storage.setPreferences(preferences);
  renderTimer();
}));
async function sitAt(seat) {
  autoSeatTarget = null;
  if (!current.connected || current.busy || !campus || current.me?.seatId || seat.room !== roomId) return;
  const reserved = current.me?.reservedSeatId;
  if (reserved && reserved !== seat.id) {
    toast(`你的保留座位是 ${reserved} 号，请走到那把椅子旁。`);
    return;
  }
  campus.stop();
  const position = campus.position();
  await perform(() => store.claim(roomId, seat.id, position));
  if (current.me?.seatId === seat.id) togglePanel(true);
}

async function contextAction() {
  if (current.busy) return;
  if (current.me?.seatId) {
    if (timerActive()) { toast('先结束这一段阅读，再起身走走。'); return; }
    await perform(() => store.release());
    if (!current.me?.seatId) togglePanel(false);
    return;
  }
  if (current.me?.queuePosition) return perform(() => store.leaveQueue());
  if (current.me?.reservedSeatId && nearbySeat?.id !== current.me.reservedSeatId) { toast(`沿着通道走到 ${current.me.reservedSeatId} 号座位旁边，金色圆环标出了位置。`); return; }
  const state = current.rooms.find((room) => room.id === roomId);
  const occupied = nearbySeat && state?.seats.find((seat) => seat.seatId === nearbySeat.id && !seat.isSelf);
  if (nearbySeat && !occupied) await sitAt(nearbySeat);
  else if (state?.seats.length >= findRoom(roomId).capacity) await perform(() => store.joinQueue());
}
$('context-action').addEventListener('click', contextAction);
document.addEventListener('keydown', (event) => { if (event.code === 'KeyE' && document.activeElement === campus?.canvas && !$('context-action').hidden && !$('context-action').disabled) contextAction(); });

const soundButtons = document.querySelectorAll('[data-sound]');
const soundNote = document.querySelector('.sound-note');
const muteButton = $('mute-button');
const volumeLabel = document.querySelector('.volume-control');
const volume = $('volume');
let savedVolume = Number.isFinite(preferences.volume) ? Math.min(100, Math.max(0, preferences.volume)) : 25;
let activeSound;
let pendingSound;
let lastSound;
let soundRequest = 0;
let footstepsOn = preferences.footsteps !== false;
let muted = false;
let mutedWhilePlaying;
const footstepsButton = $('footsteps-toggle');

function updateSound() {
  const playing = Boolean(activeSound);
  for (const button of soundButtons) button.setAttribute('aria-pressed', String(button.dataset.sound === activeSound));
  muteButton.setAttribute('aria-label', muted ? '开启声音' : '静音');
  const speaker = icon(muted || savedVolume === 0 ? 'volume-off' : 'volume');
  for (const control of [muteButton, volumeLabel, $('sound-toggle')]) control.querySelector('[data-icon]').innerHTML = speaker;
  volume.disabled = muted;
  volume.value = muted ? 0 : savedVolume;
  $('volume-label').textContent = muted ? '已静音' : `${savedVolume}%`;
  footstepsButton.setAttribute('aria-pressed', String(footstepsOn));
  soundNote.textContent = pendingSound ? '正在载入环境音…' : activeSound === 'rain' ? '细雨、檐滴和阵雨会自然交替' :
    playing ? '可随时关闭环境音' : footstepsOn ? '环境音已关闭，脚步声仍随走动轻响' : '声音已关闭';
}

async function changeSound(sound) {
  const request = ++soundRequest;
  activeSound = undefined;
  pendingSound = sound;
  if (sound && muted) { muted = false; footsteps.setMuted(false); }
  if (!sound) audio.stop();
  updateSound();
  if (!sound) return;
  try {
    await audio.select(sound);
    if (request !== soundRequest) return;
    activeSound = lastSound = sound;
  } catch {
    if (request !== soundRequest) return;
    audio.stop();
    toast('环境音暂时无法播放，请稍后重试。');
  }
  pendingSound = undefined;
  updateSound();
}

for (const button of soundButtons) button.addEventListener('click', () => {
  const { sound } = button.dataset;
  changeSound(sound === (activeSound || pendingSound) ? undefined : sound);
});
muteButton.addEventListener('click', () => {
  muted = !muted;
  footsteps.setMuted(muted);
  if (muted) { mutedWhilePlaying = activeSound || pendingSound; changeSound(undefined); }
  else changeSound(mutedWhilePlaying ? lastSound || findRoom(roomId).sound : undefined);
});
volume.addEventListener('input', () => {
  savedVolume = Number(volume.value);
  audio.setVolume(savedVolume / 100);
  footsteps.setVolume(savedVolume / 100);
  preferences.volume = savedVolume;
  storage.setPreferences(preferences);
  updateSound();
});
footstepsButton.addEventListener('click', () => {
  footstepsOn = !footstepsOn;
  preferences.footsteps = footstepsOn;
  storage.setPreferences(preferences);
  footsteps.setEnabled(footstepsOn);
  updateSound();
});
footsteps.setEnabled(footstepsOn);
footsteps.setVolume(savedVolume / 100);
// Autoplay policy: the context may only start inside a user gesture.
for (const event of ['pointerdown', 'keydown']) document.addEventListener(event, () => footsteps.unlock());
audio.setVolume(savedVolume / 100);
updateSound();

function showHistory() { dialogs.history(storage.read(), async () => { if (await dialogs.confirm('清空阅读足迹？', '只会删除这台设备的记录，清空后无法恢复。', '确认清空')) { if (storage.clear()) { updateToday(); showHistory(); } } }); }
function togglePanel(open = !document.body.classList.contains('panel-open')) { if (open) { campus?.stop(); autoSeatTarget = null; } document.body.classList.toggle('panel-open', open); $('panel-close').hidden = !open; if (!open) campus?.focus(); }
$('auto-seat').addEventListener('click', async () => {
  if (!current.connected || current.busy || timerActive()) return;
  if (current.me?.seatId) {
    await perform(() => store.release());
    if (!current.me?.seatId) togglePanel(false);
    return;
  }
  const state = current.rooms.find((room) => room.id === roomId);
  const taken = new Set((state?.seats || []).map((seat) => seat.seatId));
  const seats = seatsForRoom(roomId);
  const seat = current.me?.reservedSeatId ? seats.find((item) => item.id === current.me.reservedSeatId) : seats.find((item) => !taken.has(item.id));
  if (!seat) { toast('这间书房已满座，可加入等候。'); return; }
  togglePanel(false);
  autoSeatTarget = { ...seat, room: roomId };
  if (!campus?.walkTo(seat.x, seat.z + 1)) { autoSeatTarget = null; toast('暂时走不过去，请稍后再试。'); }
});
$('reading-toggle').addEventListener('click', () => togglePanel());
$('panel-close').addEventListener('click', () => togglePanel(false));
$('sound-toggle').addEventListener('click', () => { togglePanel(true); document.querySelector('.sound-panel').scrollIntoView({ block: 'nearest' }); });
$('world-history').addEventListener('click', showHistory);
function guideToSeats() {
  togglePanel(false);
  const position = campus?.position();
  const inside = position && isInsideLibrary(position.x, position.z);
  if (!inside) campus?.lookAtLibrary();
  toast((inside ? '' : '沿石径进馆。') + '点击有浅金色圆环的空椅子，走近后再点一下就能坐下。');
}
$('world-guide').addEventListener('click', guideToSeats);
$('history-open').addEventListener('click', showHistory);
$('today-history').addEventListener('click', showHistory);
$('about-open').addEventListener('click', () => dialogs.about());
$('avatar-open').addEventListener('click', () => dialogs.avatars(preferences.avatar || current.me?.avatar || 'default', async (avatar) => {
  preferences.avatar = avatar;
  storage.setPreferences(preferences);
  campus?.setAppearance(avatar);
  if (!current.connected || current.busy) { savedAvatar = avatar; return; }
  await perform(() => store.avatar(avatar));
}));
$('dialog-close').addEventListener('click', () => dialogs.close());
weather = mountWeather({
  enabled: preferences.weather === true,
  ready: () => current.connected,
  save(enabled) { preferences.weather = enabled; storage.setPreferences(preferences); },
});
function quietMode(enabled) { document.body.classList.toggle('is-quiet', enabled); $('quiet-exit').hidden = !enabled; (enabled ? $('quiet-exit') : $('quiet-button')).focus(); }
$('quiet-button').addEventListener('click', () => quietMode(true));
$('quiet-exit').addEventListener('click', () => quietMode(false));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !document.querySelector('dialog[open]')) quietMode(false); });
$('share-button').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(location.href); toast('阅览室地址已复制，邀请朋友来坐坐。'); }
  catch { dialogs.shareFallback(location.href); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderTimer(); store.refresh(); } });
window.addEventListener('online', () => store.refresh());
window.addEventListener('storage', (event) => { if (event.key === 'lamplit.readings.v1') updateToday(); });
window.addEventListener('beforeunload', (event) => { if (timerActive()) { event.preventDefault(); event.returnValue = ''; } });
$('date-label').textContent = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
updateToday();
renderLibrary(current);
setInterval(renderTimer, 250);
store.connect(roomId);
