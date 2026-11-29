import * as THREE from '/vendor/three.module.js';
import { WORLD, SEATS, STUDY_SEATS, floorHeightAt, isInsideLibrary, isWalkable, nearestSeat, roomAt, stairEntryDestination, surfaceAt } from '../../shared/world.js';
import { findPath, hasObstacleClearance, nearestWalkable } from '../domain/navigation.js';
import { createStepGait } from '../domain/step-gait.js';
import { buildWorld } from './world-model.js';
import { createAvatar } from './avatar.js';
import { createCameraClearance } from './camera-clearance.js';

const WALK_SPEED = 2.65;
const WALK_BRAKE = 8;
const MIN_ZOOM = 2.2;
const MAX_ZOOM = 15;
const DEFAULT_ZOOM = 10.5;
const DEFAULT_PITCH = .33;

// Picking and perspective follow the Three.js reference:
// https://threejs.org/docs/pages/Raycaster.html
const SIDESTEP_ANGLES = [.9, -.9, 1.35, -1.35, Math.PI / 2, -Math.PI / 2];

export function createCampusScene(container, { onPosition, onNearby, onSeat, onError, onFootstep }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#adc5c6');
  scene.fog = new THREE.Fog('#adc5c6', 45, 108);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.append(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '三维校园。点击地面行走，WASD 移动，拖动环顾。滚轮或双指滑动触控板缩放。靠近座位后按 E 或点击坐下。');
  const camera = new THREE.PerspectiveCamera(52, 1, .1, 120);
  scene.add(new THREE.HemisphereLight('#dfebed', '#827059', 1.95));
  const sun = new THREE.DirectionalLight('#ffe6be', 2.45);
  sun.position.set(-14, 24, 13); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 50, bottom: -62, near: 1, far: 130 });
  sun.shadow.bias = -.00035; sun.shadow.normalBias = .04; scene.add(sun);
  const world = buildWorld(scene);
  const clearance = createCameraClearance(world.cameraBlockers);
  const self = createAvatar({ isSelf: true }); scene.add(self.group);
  self.group.position.set(WORLD.spawn.x, .08, WORLD.spawn.z);
  self.group.rotation.y = WORLD.spawn.yaw;
  const labels = document.createElement('div'); labels.className = 'world-labels'; container.append(labels);
  const selfLabel = document.createElement('span'); selfLabel.className = 'avatar-label is-self'; selfLabel.textContent = '我'; labels.append(selfLabel);
  const others = new Map();
  const targetMarker = new THREE.Mesh(new THREE.RingGeometry(.26, .34, 32), new THREE.MeshBasicMaterial({ color: '#fff1bc', side: THREE.DoubleSide, depthWrite: false }));
  targetMarker.rotation.x = -Math.PI / 2; targetMarker.visible = false; scene.add(targetMarker);
  let path = [], keys = new Set(), seated = false, ready = false, lastRoom, lastSeat, roomStates = [], me;
  let yaw = 0, pitch = DEFAULT_PITCH, zoom = DEFAULT_ZOOM, distance = zoom, interiorBlend = 0;
  let destroyed = false, lastTime = performance.now(), lastSend = 0, lastNearby;
  let speed = 0, headingX = 0, headingZ = -1, wasMoving = false;
  const cameraTarget = self.group.position.clone();
  const cameraAnchor = new THREE.Vector3();
  const desiredCamera = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const labelPoint = new THREE.Vector3();
  const projected = new THREE.Vector3();
  let cameraDistance = distance;
  camera.position.set(0, 5.4, WORLD.spawn.z + DEFAULT_ZOOM);
  const pointers = new Map();
  let pointerStart, dragged = false, pinchStart;
  const raycaster = new THREE.Raycaster();
  const chairFootprints = [...SEATS, ...STUDY_SEATS].map((seat) => ({ ...seat, clearance: .69 }));
  const obstaclePositions = () => [...chairFootprints, ...Array.from(others.values(), (other) => other.avatar.group.position)];
  function planPath(player, destination, obstacles = obstaclePositions()) {
    return findPath(player, destination, (x, z) => isWalkable(x, z) && hasObstacleClearance(x, z, obstacles, player));
  }
  const gait = createStepGait();
  function clearPathTarget() { path = []; targetMarker.visible = false; }
  function stopWalking() { clearPathTarget(); speed = 0; gait.reset(); }
  let lastPick = null;
  function pointAt(clientX, clientY) {
    lastPick = { reason: 'guarded' };
    if (seated || !ready || document.body.classList.contains('panel-open')) return;
    const bounds = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2((clientX - bounds.left) / bounds.width * 2 - 1, -(clientY - bounds.top) / bounds.height * 2 + 1), camera);
    const player = self.group.position;
    const chair = raycaster.intersectObjects(world.seatTargets, false).find(({ object, point }) => object.visible && !clearance.blocksView(camera.position, point));
    const seat = chair?.object.userData.seat;
    if (seat) {
      const seatRoom = seat.room === 'rain' && me?.roomId === 'forest' ? 'forest' : seat.room;
      const taken = roomStates.find((state) => state.id === seatRoom)?.seats.some((item) => item.seatId === seat.id && !item.isSelf);
      if (taken) { onError('这个座位已经有人使用，请选旁边的空位。'); return; }
      if (Math.hypot(player.x - seat.x, player.z - seat.z) <= 1.8 && me?.roomId === seatRoom) {
        onSeat({ ...seat, room: seatRoom });
        return;
      }
    }

    const hit = seat ? null : raycaster.intersectObjects(world.walkTargets, false)[0];
    // Ground clicks skip the occlusion guard: findPath already routes around walls,
    // and the guard silently dead-clicked floors seen past stair stringers and edges.
    if (!seat && !hit) { lastPick = { reason: 'no-hit' }; return; }
    const side = seat && player.z < seat.z ? -1 : 1;
    // Clicks on solid tops (tree trunks, earth mass, pond) snap to the nearest
    // walkable spot so the reader still heads toward where they pointed.
    const snapped = seat ? null : nearestWalkable(hit.point.x, hit.point.z);
    const ground = (snapped && stairEntryDestination(snapped.x, snapped.z)) || snapped;
    const destinations = seat ? [side, -side].map((direction) => ({ x: seat.x, z: seat.z + direction })) : ground ? [ground] : [];
    let nextPath = [];
    for (const destination of destinations) {
      nextPath = planPath(player, destination);
      if (nextPath.length) break;
    }
    lastPick = { reason: nextPath.length ? 'ok' : 'no-path', hit: hit && [hit.point.x, hit.point.z], ground, len: nextPath.length };
    if (!nextPath.length) { onError('这里暂时过不去，请选一块空地。'); return; }
    path = nextPath;
    const end = nextPath.at(-1);
    targetMarker.position.set(end.x, floorHeightAt(end.x, end.z) + .13, end.z); targetMarker.visible = true;
  }
  canvas.addEventListener('pointerdown', (event) => {
    canvas.focus({ preventScroll: true }); canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) { pointerStart = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY }; dragged = false; }
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchStart = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)); dragged = true; }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]; const length = Math.hypot(a.x - b.x, a.y - b.y);
      setZoom(zoom * pinchStart / Math.max(1, length));
      pinchStart = Math.max(1, length);
    } else if (pointerStart) {
      if (Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 7) dragged = true;
      if (dragged) { yaw -= (event.clientX - pointerStart.lastX) * .006; pitch = THREE.MathUtils.clamp(pitch + (event.clientY - pointerStart.lastY) * .004, .16, .95); }
      pointerStart.lastX = event.clientX; pointerStart.lastY = event.clientY;
    }
  });
  canvas.addEventListener('pointerup', (event) => {
    if (pointers.size === 1 && !dragged) pointAt(event.clientX, event.clientY);
    pointers.delete(event.pointerId); if (!pointers.size) pointerStart = null;
  });
  canvas.addEventListener('pointercancel', (event) => { pointers.delete(event.pointerId); dragged = true; pointerStart = null; });
  function setZoom(value) { zoom = THREE.MathUtils.clamp(value, MIN_ZOOM, MAX_ZOOM); }
  function wheel(event) {
    if (!event.deltaY || document.querySelector('dialog[open]') || event.target.closest?.('.reading-sidebar')) return;
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? container.clientHeight : 1);
    event.preventDefault();
    setZoom(zoom * Math.exp(THREE.MathUtils.clamp(pixels * .0028, -.65, .65)));
  }
  // The full-screen scene still owns zoom when the pointer is over a HUD panel.
  window.addEventListener('wheel', wheel, { passive: false });
  const keydown = (event) => {
    if (document.activeElement !== canvas || !['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) return;
    event.preventDefault(); keys.add(event.code); clearPathTarget();
  };
  const keyup = (event) => keys.delete(event.code);
  const blur = () => keys.clear();
  window.addEventListener('keydown', keydown); window.addEventListener('keyup', keyup); window.addEventListener('blur', blur);
  function resize() { const { width, height } = container.getBoundingClientRect(); renderer.setSize(width, height); camera.aspect = width / height; camera.updateProjectionMatrix(); }
  const observer = new ResizeObserver(resize); observer.observe(container); resize();
  function labelPosition(label, position, sitting) {
    labelPoint.copy(position); labelPoint.y += sitting ? 2 : 2.33;
    projected.copy(labelPoint).project(camera);
    label.hidden = projected.z > 1 || projected.z < -1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1 || clearance.blocksView(camera.position, labelPoint);
    label.style.transform = `translate(-50%, -100%) translate(${(projected.x + 1) / 2 * container.clientWidth}px,${(-projected.y + 1) / 2 * container.clientHeight}px)`;
  }
  function animate(now) {
    if (destroyed) return;
    const dt = THREE.MathUtils.clamp((now - lastTime) / 1000, 0, .05); lastTime = now;
    let dx = 0, dz = 0;
    if (!seated && ready && !document.querySelector('dialog[open]') && !document.body.classList.contains('panel-open') && !document.hidden) {
      const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
      const right = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
      const position = self.group.position;
      while (path.length && Math.hypot(path[0].x - position.x, path[0].z - position.z) < (path.length > 1 ? .08 : .035)) {
        path.shift();
        if (!path.length) speed = 0;
      }
      if (!path.length) targetMarker.visible = false;
      if (forward || right) { dx = -Math.sin(yaw) * forward + Math.cos(yaw) * right; dz = -Math.cos(yaw) * forward - Math.sin(yaw) * right; }
      else if (path.length) {
        dx = path[0].x - position.x; dz = path[0].z - position.z;
      }
      const length = Math.hypot(dx, dz);
      if (length) { headingX = dx / length; headingZ = dz / length; }
      const targetSpeed = path.length === 1 ? Math.min(WALK_SPEED, Math.sqrt(2 * WALK_BRAKE * length)) : length ? WALK_SPEED : 0;
      speed += THREE.MathUtils.clamp(targetSpeed - speed, -WALK_BRAKE * dt, 6 * dt);
      if (speed > .01) {
        const travel = path.length ? Math.min(speed * dt, length) : speed * dt;
        dx = headingX * travel; dz = headingZ * travel;
        const obstacles = obstaclePositions();
        const canStep = (x, z) => isWalkable(position.x + x, position.z + z) && hasObstacleClearance(position.x + x, position.z + z, obstacles, position);
        if (!canStep(dx, dz)) {
          // Slide along the obstacle first; replanning alone vibrates when pressed
          // against a desk edge because every straight micro-step stays blocked.
          const sidestep = SIDESTEP_ANGLES.map((angle) => [dx * Math.cos(angle) - dz * Math.sin(angle), dx * Math.sin(angle) + dz * Math.cos(angle)]).find(([x, z]) => canStep(x, z));
          if (sidestep) [dx, dz] = sidestep;
          else if (path.length) {
            path = planPath(position, path.at(-1), obstacles);
            if (!path.length) { stopWalking(); onError('这里暂时过不去，请选一块空地。'); }
            dx = 0; dz = 0;
          } else [dx, dz] = [0, 0];
        }
        if (dx || dz) {
          position.x += dx; position.z += dz;
          position.y = floorHeightAt(position.x, position.z) + .08;
          const turn = Math.atan2(dx, dz) - self.group.rotation.y;
          self.group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 13));
        } else if (!path.length) speed = 0;
      } else { dx = 0; dz = 0; }
    } else {
      speed = 0;
    }
    const traveled = Math.hypot(dx, dz);
    const walking = traveled > .0001;
    if (ready && ((wasMoving && !walking) || now - lastSend > (walking ? 250 : 1000))) {
      lastSend = now;
      onPosition({ x: self.group.position.x, z: self.group.position.z, yaw: self.group.rotation.y });
    }
    wasMoving = walking;
    if (walking && !seated && gait.advance(traveled)) onFootstep?.(surfaceAt(self.group.position.x, self.group.position.z));
    self.animate(traveled, WALK_SPEED, seated, dt);
    for (const other of others.values()) {
      const position = other.avatar.group.position;
      const previousX = position.x, previousZ = position.z;
      position.lerp(other.target, 1 - Math.exp(-dt * 9));
      position.y = floorHeightAt(position.x, position.z) + .08;
      const angle = Math.atan2(Math.sin(other.yaw - other.avatar.group.rotation.y), Math.cos(other.yaw - other.avatar.group.rotation.y));
      other.avatar.group.rotation.y += angle * Math.min(dt * 12, 1);
      other.avatar.animate(Math.hypot(position.x - previousX, position.z - previousZ), WALK_SPEED, other.seated, dt);
    }
    canvas.dataset.playerX = self.group.position.x.toFixed(2);
    canvas.dataset.playerZ = self.group.position.z.toFixed(2);
    canvas.dataset.playerY = self.group.position.y.toFixed(2);
    canvas.dataset.seated = String(seated);
    const physicalRoom = roomAt(self.group.position.x, self.group.position.z);
    const seatRoom = physicalRoom === 'rain' && me?.roomId === 'forest' ? 'forest' : physicalRoom;
    const seat = seated || !seatRoom ? null : nearestSeat(self.group.position.x, self.group.position.z, 1.8, seatRoom);
    const nearby = seat && { ...seat, room: seatRoom };
    const nearbyKey = nearby ? physicalRoom + ':' + nearby.id : '';
    if (nearbyKey !== lastNearby) { lastNearby = nearbyKey; onNearby(nearby); }
    if (!window.__lamplit?.freeze) cameraTarget.lerp(self.group.position, 1 - Math.exp(-dt * 12));
    const player = self.group.position;
    const inside = isInsideLibrary(player.x, player.z);
    distance = THREE.MathUtils.damp(distance, zoom, 11, dt);
    interiorBlend = THREE.MathUtils.damp(interiorBlend, Number(inside), 7, dt);
    const close = 1 - THREE.MathUtils.smoothstep(distance, MIN_ZOOM, 5.2);
    const wide = THREE.MathUtils.smoothstep(distance, 5, MAX_ZOOM);
    const shoulder = close * (camera.aspect < .8 ? .35 : .68);
    const sine = Math.sin(yaw), cosine = Math.cos(yaw);
    const roomDistance = THREE.MathUtils.lerp(distance, MIN_ZOOM + (distance - MIN_ZOOM) * .52, interiorBlend);
    const orbit = Math.cos(pitch) * roomDistance;
    const headHeight = seated ? 1.46 : 1.73;
    cameraAnchor.set(player.x, player.y + (seated ? 1.0 : 1.27), player.z);
    desiredCamera.set(sine * orbit + cosine * shoulder, .8 + Math.sin(pitch) * roomDistance + close * .45, cosine * orbit - sine * shoulder).add(cameraTarget);
    desiredCamera.y = Math.max(desiredCamera.y, player.y + headHeight + .15);
    if (!window.__lamplit?.freeze) cameraDistance = clearance.place(cameraAnchor, desiredCamera, cameraDistance, dt, camera.position);
    canvas.dataset.cameraDistance = camera.position.distanceTo(cameraAnchor).toFixed(2);
    const ahead = 1.15 * close + 2.5 * wide;
    lookAt.set(player.x - sine * ahead + cosine * shoulder, player.y + .96 + .35 * close + .34 * wide, player.z - cosine * ahead - sine * shoulder);
    const fov = 51 + 9 * wide + 6 * close;
    if (!window.__lamplit?.freeze) {
      if (Math.abs(camera.fov - fov) > .05) { camera.fov = fov; camera.updateProjectionMatrix(); }
      camera.lookAt(lookAt);
      camera.updateMatrixWorld();
    }
    labelPosition(selfLabel, self.group.position, seated);
    for (const other of others.values()) labelPosition(other.label, other.avatar.group.position, other.seated);
    world.update({ inside, roomStates, reader: me });
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
  // Test hook so automated sweeps can click exact world points and jump viewpoints.
  window.__lamplit = {
    freeze: false,
    project(x, y, z) {
      const v = new THREE.Vector3(x, y, z).project(camera);
      const bounds = canvas.getBoundingClientRect();
      return [bounds.left + (v.x + 1) / 2 * bounds.width, bounds.top + (1 - v.y) / 2 * bounds.height];
    },
    setView(x, y, z) {
      camera.lookAt(x, y, z);
      camera.updateMatrixWorld();
    },
    pickInfo: () => lastPick,
    camInfo: () => [camera.position.x, camera.position.y, camera.position.z],
    plan: (x, z) => planPath(self.group.position, { x, z }),
    othersCount: () => others.size,
    pathInfo: () => path.map((point) => [point.x, point.z]),
    teleport(x, z) {
      path = []; keys.clear(); speed = 0; gait.reset(); targetMarker.visible = false;
      self.group.position.set(x, floorHeightAt(x, z) + .08, z);
      self.group.rotation.y = 0; yaw = 0;
      cameraTarget.copy(self.group.position);
      // Snap the camera so test projections match click rays on slow renderers.
      zoom = 4.2; distance = 4.2; interiorBlend = 1;
      const inside = isInsideLibrary(x, z);
      camera.position.set(x, floorHeightAt(x, z) + (inside ? 1.9 : 5.1), z + (inside ? 2.2 : 4));
      camera.lookAt(x, floorHeightAt(x, z) + 1.2, z - 2);
      camera.updateMatrixWorld();
      onPosition({ x, z, yaw: 0 });
    },
  };
  return {
    canvas,
    setState(rooms, reader, connected) {
      roomStates = rooms; me = reader; ready = connected && Boolean(reader);
      if (!reader) return;
      const distant = Math.hypot(reader.x - self.group.position.x, reader.z - self.group.position.z) > 2;
      if ((lastRoom !== reader.roomId && (distant || !lastRoom)) || lastSeat !== reader.seatId) {
        stopWalking(); keys.clear();
        self.group.position.set(reader.x, floorHeightAt(reader.x, reader.z) + .08, reader.z);
        self.group.rotation.y = reader.yaw;
        if (lastRoom !== reader.roomId) { cameraTarget.copy(self.group.position); yaw = 0; }
      }
      seated = reader.seatId !== null;
      lastRoom = reader.roomId; lastSeat = reader.seatId;
      self.setAppearance(reader.avatar);
      selfLabel.textContent = `我 · ${reader.name}`;
      const active = new Set();
      const visibleRooms = reader.roomId === 'forest' ? ['forest', 'lamplight', 'vault'] : ['rain', 'lamplight', 'vault'];
      const readers = rooms.filter((room) => visibleRooms.includes(room.id)).flatMap((room) => room.readers || []);
      for (const [index, remote] of readers.entries()) {
        if (remote.isSelf || !remote.publicId) continue;
        active.add(remote.publicId);
        let other = others.get(remote.publicId);
        if (!other) {
          const avatar = createAvatar({ index }); scene.add(avatar.group);
          avatar.group.position.set(remote.x, floorHeightAt(remote.x, remote.z) + .08, remote.z);
          const label = document.createElement('span'); label.className = 'avatar-label'; label.textContent = remote.name; labels.append(label);
          other = { avatar, label, target: avatar.group.position.clone(), yaw: remote.yaw, seated: false };
          others.set(remote.publicId, other);
        }
        other.avatar.setAppearance(remote.avatar);
        other.target.set(remote.x, floorHeightAt(remote.x, remote.z) + .08, remote.z); other.yaw = remote.yaw; other.seated = remote.seatId !== null;
      }
      for (const [id, other] of others) if (!active.has(id)) { scene.remove(other.avatar.group); other.avatar.dispose(); other.label.remove(); others.delete(id); }
    },
    position: () => ({ x: self.group.position.x, z: self.group.position.z, yaw: self.group.rotation.y }),
    walkTo(x, z) {
      const next = planPath(self.group.position, { x, z });
      if (!next.length) return false;
      path = next;
      const end = next.at(-1);
      targetMarker.position.set(end.x, floorHeightAt(end.x, end.z) + .13, end.z);
      targetMarker.visible = true;
      return true;
    },
    setAppearance: (avatar) => self.setAppearance(avatar),
    focus() { canvas.focus({ preventScroll: true }); },
    lookAtLibrary() { yaw = 0; pitch = DEFAULT_PITCH; setZoom(DEFAULT_ZOOM); },
    stop() { stopWalking(); keys.clear(); },
    destroy() { destroyed = true; observer.disconnect(); window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup); window.removeEventListener('blur', blur); window.removeEventListener('wheel', wheel); renderer.dispose(); container.replaceChildren(); },
  };
}
