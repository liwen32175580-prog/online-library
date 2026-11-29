import * as THREE from '/vendor/three.module.js';
import { buildCampusTrees } from './campus-trees.js';
import { CAMPUS_BUILDINGS, CAMPUS_GATE, CAMPUS_POND, DESKS, HALL, SEATS, STUDY_SEATS, TREES, VAULT_SEATS, floorHeightAt } from '../../shared/world.js';
import { buildScholarStudy } from './scholar-study.js';
import { buildBasementVault } from './basement-vault.js';
import { buildCourtyard } from './courtyard.js';
import { batchStaticMeshes } from './static-meshes.js';

function surfaceTexture(wood) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eeeeee';
  ctx.fillRect(0, 0, 192, 192);
  for (let i = 0; i < (wood ? 155 : 1350); i++) {
    const x = (i * 73.29) % 192, y = (i * 107.61) % 192;
    ctx.fillStyle = i % 3 ? '#392b1b17' : '#ffffff88';
    ctx.fillRect(x, y, wood ? .3 + i % 3 * .45 : .5 + i % 7 * .58, wood ? 30 + i % 80 : .5 + i % 4 * .69);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function buildWorld(scene) {
  const geometries = { box: new THREE.BoxGeometry(1, 1, 1), cylinder: new THREE.CylinderGeometry(1, 1, 1, 10), sphere: new THREE.IcosahedronGeometry(1, 1) };
  const materials = new Map();
  const maps = { stone: surfaceTexture(false), wood: surfaceTexture(true) };
  const mat = (color, surface) => {
    const key = `${color}:${surface || ''}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: .86, map: maps[surface] ?? null }));
    return materials.get(key);
  };
  function mesh(shape, color, position, scale, parent = scene) {
    const object = new THREE.Mesh(geometries[shape], mat(color));
    object.position.set(...position);
    object.scale.set(...scale);
    object.castShadow = shape !== 'sphere' || scale[0] < 3;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  const box = (color, x, y, z, w, h, d, parent) => mesh('box', color, [x, y, z], [w, h, d], parent);
  function surfaceBox(surface, color, x, y, z, w, h, d) {
    const object = box(color, x, y, z, w, h, d);
    object.material = mat(color, surface);
    return object;
  }
  const walkTargets = [];
  function floor(...dimensions) {
    const object = box(...dimensions);
    object.castShadow = false;
    walkTargets.push(object);
    return object;
  }
  const cameraBlockers = [];
  function solidBox(color, x, y, z, width, height, depth) {
    const object = box(color, x, y, z, width, height, depth);
    cameraBlockers.push(new THREE.Box3().setFromCenterAndSize(object.position, object.scale));
    return object;
  }
  const lampMaterial = new THREE.MeshStandardMaterial({ color: '#f6d69c', emissive: '#ffc473', emissiveIntensity: .52 });
  function glow(x, y, z, intensity, reach) {
    const light = new THREE.PointLight('#ffcf95', intensity, reach);
    light.position.set(x, y, z);
    scene.add(light);
  }
  function label(text, width = 512, ink = '#f3ead5', background = '#345647') {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = 128;
    const context = canvas.getContext('2d');
    context.fillStyle = background; context.fillRect(0, 0, width, 128);
    context.fillStyle = ink; context.font = '48px "Songti SC", serif'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(text, width / 2, 66);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: texture });
  }
  function textSign(text, x, y, z, width, height, ink, background) {
    const object = new THREE.Mesh(new THREE.PlaneGeometry(width, height), label(text, 512, ink, background));
    object.position.set(x, y, z); scene.add(object);
    return object;
  }
  // Ground and paths are horizontal; walls are vertical and use distinct materials.
  walkTargets.push(box('#a1a17d', 0, -.25, 0, 120, .4, 150));
  floor('#a1a17d', 0, -.075, 17, 76, .12, 58);
  const stone = ['#a7aaa0', '#b4b4a7', '#a1a79e', '#bcb8a3'];
  for (let row = 0; row < 22; row++) {
    for (let column = 0; column < 4; column++) {
      const slab = surfaceBox('stone', stone[(row * 5 + column * 3) % stone.length], (column - 1.5) * 1.35, .012, 6.1 + row * 1.38, 1.31, .09, 1.33);
      slab.rotation.y = ((row * 7 + column) % 5 - 2) * .004;
    }
  }
  for (const side of [-1, 1]) {
    for (const z of [9, 17, 24, 32]) {
      surfaceBox('stone', '#a39e86', side * 3.05, .002, z, .32, .1, 2.35);
    }
    for (let i = 0; i < 64; i++) {
      const x = side * (3.75 + i * 1.73 % 20.5);
      const z = 8 + i * 2.33 % 28;
      if (Math.hypot((x - CAMPUS_POND.x) / 4, (z - CAMPUS_POND.z) / 3) < 1) continue;
      const grass = mesh('sphere', ['#798b62', '#84926a', '#969777'][i % 3], [x, .005, z], [.4 + i % 4 * .16, .065, .26 + i % 5 * .1]);
      grass.castShadow = false;
    }
  }
  // Library floor, walls, oak beams and a wide central entrance.
  floor('#806747', 0, -.04, -3.5, 20, .15, 17);
  for (let x = -9.65; x < 10; x += .72) surfaceBox('wood', Math.round(x * 10) % 3 ? '#b49470' : '#c3a481', x, .04, -3.5, .7, .06, 16.9);
  for (const side of [-1, 1]) {
    solidBox('#e4dec9', side * 6.5, 3.2, HALL.startZ, 7.6, 6.4, .4);
    solidBox('#ddd9c5', side * 10, 3.2, -3.5, .35, 6.4, 17);
    solidBox('#d2c8ac', side * 6.3, 3.1, 5, 7.4, 6.2, .4);
    solidBox('#6f6449', side * 2.65, 2.5, 5, .24, 5, .5);
    box('#88765a', side * 6.42, .38, 5.26, 7.25, .6, .18);
    for (const x of [4.7, 7.7]) {
      box('#665846', side * x, 3.22, 5.26, 2.38, 2.92, .19);
      box('#c5c4a9', side * x, 3.22, 5.37, 2.12, 2.66, .075);
      for (const dx of [-.67, -.22, .22, .67]) box('#6e644c', side * x + dx, 3.22, 5.43, .055, 2.66, .06);
      for (const y of [2.51, 3.93]) box('#6e644c', side * x, y, 5.44, 2.13, .065, .065);
      box('#877255', side * x, 1.75, 5.39, 2.53, .14, .36);
    }
    box('#76816a', side * 9.8, .3, -3.5, .18, .5, 16.9);
    for (const z of [-9, -4, 1]) {
      box('#96b0ad', side * 9.78, 3.5, z, .08, 2.6, 2.3);
      for (const offset of [-1.2, 0, 1.2]) box('#f0e6cc', side * 9.7, 3.5, z + offset, .12, 2.9, .1);
      for (const y of [2.05, 3.5, 4.95]) box('#f0e6cc', side * 9.68, y, z, .14, .1, 2.6);
    }
  }
  solidBox('#6e6248', 0, 5.1, 5, 5.5, .3, .55);
  solidBox('#d4c7a7', 0, 6.2, 5, 20.5, .35, .6);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.25), label('灯 下 图 书 馆'));
  sign.position.set(0, 5.8, 5.34); scene.add(sign);
  const roof = new THREE.Group(); scene.add(roof);
  box('#52705d', 0, 6.6, -3.5, 22, .45, 19, roof);
  box('#395448', 0, 6.9, -3.5, 20.5, .3, 18, roof);
  box('#46594e', 0, 6.44, 5.82, 22.3, .23, .8, roof);
  for (let x = -10.6; x <= 10.6; x += .55) box('#4b665a', x, 6.62, 5.9, .095, .16, .83, roof);
  for (const x of [-8, -4, 0, 4, 8]) box('#827653', x, 6.3, -3.5, .17, .22, 17.1);
  const studyRoof = new THREE.Group(); scene.add(studyRoof);
  buildScholarStudy({ box, surfaceBox, solidBox, floor, mesh, sign: textSign, roof: studyRoof, lampMaterial, glow });
  buildBasementVault({ box, surfaceBox, solidBox, floor, mesh, sign: textSign, glow, lampMaterial });

  // Roofs double as ceilings indoors; blocking them keeps the camera from rising
  // above the roof line and leaving the reader under open sky.
  cameraBlockers.push(
    new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(0, 6.6, -3.5), new THREE.Vector3(22, .45, 19)),
    new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(0, 7.77, -35), new THREE.Vector3(24.1, .27, 29.4)),
  );
  // Shelves, spines and reading tables. Book spines use one instanced draw call.
  const bookMatrices = [];
  for (const x of [-8.95, 8.95]) for (const z of [-8.4, -5.1, -1.8]) {
    solidBox('#71573c', x, 1.8, z, 1, 3.6, 2.7);
    box('#423d2e', x + (x < 0 ? .52 : -.52), 1.8, z, .05, 3.35, 2.45);
    for (let row = 0; row < 4; row++) {
      box('#b18d5e', x, .4 + row * .79, z, 1.15, .09, 2.8);
      for (let col = 0; col < 13; col++) bookMatrices.push({ x: x + (x < 0 ? .45 : -.45), y: .72 + row * .79, z: z - 1.1 + col * .18, height: .36 + (col % 4) * .07 });
    }
  }
  const books = new THREE.InstancedMesh(geometries.box, new THREE.MeshStandardMaterial({ roughness: 1 }), bookMatrices.length);
  const dummy = new THREE.Object3D(); const palette = ['#7c8d71', '#ba9567', '#9b6352', '#64817f', '#d3c6a2'];
  bookMatrices.forEach((book, index) => { dummy.position.set(book.x, book.y, book.z); dummy.scale.set(.5, book.height, .14); dummy.updateMatrix(); books.setMatrixAt(index, dummy.matrix); books.setColorAt(index, new THREE.Color(palette[index % palette.length])); });
  books.castShadow = true; scene.add(books);
  const seatMarkers = new Map();
  const seatTargets = [];
  for (const desk of DESKS) {
    surfaceBox('wood', '#a27a53', desk.x, 1.22, desk.z, 2.65, .16, 1.65);
    box('#c0996c', desk.x, 1.247, desk.z, 2.68, .046, 1.68);
    for (const dx of [-1.12, 1.12]) for (const dz of [-.58, .58]) box('#785e3e', desk.x + dx, .6, desk.z + dz, .11, 1.2, .11);
    const shade = mesh('cylinder', '#447957', [desk.x, 1.98, desk.z], [.37, .15, .28]);
    shade.rotation.z = .07;
    mesh('cylinder', '#ece0b8', [desk.x, 1.905, desk.z], [.28, .024, .21]).material = lampMaterial;
    mesh('cylinder', '#907b4f', [desk.x, 1.63, desk.z], [.035, .65, .035]);
    mesh('cylinder', '#907b4f', [desk.x, 1.33, desk.z], [.2, .045, .2]);
    box('#e9dec0', desk.x + .55, 1.32, desk.z + .2, .44, .04, .56);
    box('#8b9d7b', desk.x - .55, 1.34, desk.z - .2, .4, .1, .55);
    if (desk.z === -2) glow(desk.x, 1.83, desk.z, 6, 3.6);
  }
  for (const [room, seats] of [['rain', SEATS], ['lamplight', STUDY_SEATS], ['vault', VAULT_SEATS]]) {
    for (const seat of seats) {
      const y = floorHeightAt(seat.x, seat.z);
      const study = room === 'lamplight';
      const vault = room === 'vault';
      const backX = seat.x - Math.sin(seat.yaw) * .37;
      const cushion = box(vault ? '#5a2430' : study ? '#6b5740' : '#8b6b47', seat.x, y + .64, seat.z, vault ? .82 : .8, vault ? .15 : .13, vault ? .82 : .8);
      const backrest = box(vault ? '#2b1d16' : study ? '#4f362b' : '#a6865b', backX, y + 1.05, seat.z, .12, .85, .8);
      if (study) box(y > 0 ? '#496971' : '#8b5447', backX + Math.sin(seat.yaw) * .042, y + 1.16, seat.z, .075, .35, .58);
      if (vault) box('#c9a227', backX - Math.sin(seat.yaw) * .08, y + 1.42, seat.z, .06, .08, .84);
      for (const dx of [-.29, .29]) for (const dz of [-.29, .29]) box(vault ? '#c9a227' : '#71563c', seat.x + dx, y + .31, seat.z + dz, .09, .6, .09);
      const ring = new THREE.Mesh(new THREE.RingGeometry(.52, .58, 32), new THREE.MeshBasicMaterial({ color: '#e8dc94', side: THREE.DoubleSide, transparent: true, opacity: .85 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(seat.x, y + .09, seat.z); scene.add(ring);
      const seatLabel = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(String(seat.id).padStart(2, '0'), 128, '#3b5844', '#edeacb').map, transparent: true }));
      seatLabel.position.set(seat.x, y + 1.3, seat.z); seatLabel.scale.set(.42, .42, 1); scene.add(seatLabel);
      for (const target of [cushion, backrest, seatLabel]) {
        target.userData.seat = { ...seat, room };
        seatTargets.push(target);
      }
      ring.userData.label = seatLabel; seatMarkers.set(room + ':' + seat.id, ring);
    }
  }
  const backSign = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.25), label('让心慢下来', 512, '#3a5442', '#e4dec9'));
  backSign.position.set(-6.35, 3.9, -11.76); scene.add(backSign);
  textSign('前 方 · 听 松 阁', 0, 4.59, HALL.startZ + .28, 4.5, .85, '#3a5444', '#e4dec9');
  box('#749073', 0, .1, 2.6, 3.6, .08, 4.5);
  // Campus gate, neighboring buildings, tree avenue and low garden lamps.
  for (const { x, z, width, depth } of CAMPUS_BUILDINGS) {
    solidBox('#adac90', x, 1.45, z, width, 2.9, depth);
    box('#685b47', x, .16, z, width + .15, .32, depth + .1);
    box('#435b52', x, 2.98, z, width + .6, .25, depth + .6);
    for (const dx of [-1.45, 0, 1.45]) {
      box('#5b5847', x + dx, 1.62, z + depth / 2 + .04, .86, 1.36, .14);
      box('#b1b096', x + dx, 1.62, z + depth / 2 + .12, .67, 1.16, .035);
      box('#625b45', x + dx, 1.62, z + depth / 2 + .15, .045, 1.2, .04);
    }
  }
  for (const side of [-1, 1]) {
    const gateX = side * CAMPUS_GATE.postX;
    solidBox('#61594a', gateX, .21, CAMPUS_GATE.z, .86, .42, .86);
    solidBox('#786451', gateX, 1.63, CAMPUS_GATE.z, .46, 2.85, .46);
    box('#4e665c', gateX, 3.08, CAMPUS_GATE.z, .88, .18, .86);
    textSign('灯下', gateX, 2.49, CAMPUS_GATE.z + .252, .58, .37, '#f1e8cd', '#435f55');
    for (const z of [7.4, 12.5, 22.5, 27]) {
      box('#5b633f', side * 3.45, .30, z, .25, .6, .25);
      box('#f3df9d', side * 3.45, .67, z, .37, .32, .37).material = lampMaterial;
      box('#3f554b', side * 3.45, .86, z, .48, .08, .48);
      if (z === 12.5) glow(side * 3.45, .71, z, 4, 3.2);
    }
    const bench = new THREE.Group(); bench.position.set(side * 6.8, 0, 24.6); scene.add(bench);
    for (const y of [.65, .85, 1.05]) box('#a38759', 0, y, .3, 2.6, .15, .12, bench);
    box('#a38759', 0, .55, 0, 2.6, .12, .8, bench);
    for (const dx of [-1, 1]) box('#53654c', dx, .27, 0, .12, .55, .5, bench);
  }
  buildCampusTrees(scene, TREES);
  const { x: pondX, z: pondZ, width: pondWidth, depth: pondDepth } = CAMPUS_POND;
  const pond = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 56), new THREE.MeshStandardMaterial({ color: '#527d7d', roughness: .25, metalness: .16 }));
  pond.position.set(pondX, .02, pondZ);
  pond.scale.set(pondWidth / 2, .06, pondDepth / 2);
  pond.receiveShadow = true;
  scene.add(pond);
  for (let index = 0; index < 29; index++) {
    const angle = index * 2.4;
    const rock = mesh('sphere', ['#85877c', '#a7a28a', '#69796e'][index % 3], [pondX + Math.cos(angle) * pondWidth / 2, .075, pondZ + Math.sin(angle) * pondDepth / 2], [.26 + index % 4 * .09, .14 + index % 3 * .065, .24 + index % 5 * .047]);
    rock.rotation.set(index * .6, angle, index * .17);
  }
  buildCourtyard({ box, solidBox, mesh, sign: textSign });
  const interactive = new Set([...seatTargets, ...walkTargets, pond]);
  for (const group of [scene, roof, studyRoof]) batchStaticMeshes(group, interactive);
  return {
    cameraBlockers,
    seatTargets,
    walkTargets,
    update({ inside, roomStates, reader }) {
      for (const [key, marker] of seatMarkers) {
        const [wing, number] = key.split(':');
        const room = wing === 'rain' && reader?.roomId === 'forest' ? 'forest' : wing;
        const id = Number(number);
        const occupied = roomStates.find((state) => state.id === room)?.seats.find((seat) => seat.seatId === id);
        const reserved = reader?.roomId === room && id === reader.reservedSeatId;
        marker.material.color.set(reserved ? '#eac36b' : occupied ? occupied.isSelf ? '#88c3a0' : '#b6a185' : '#e8dc94');
        marker.material.opacity = occupied && !occupied.isSelf ? .25 : .85;
        marker.userData.label.visible = inside && !occupied;
      }
    },
  };
}
