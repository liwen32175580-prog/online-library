import * as THREE from '/vendor/three.module.js';

/** A small original character rig, animated procedurally, with no external model. */
export function createAvatar({ isSelf = false, index = 0 } = {}) {
  const group = new THREE.Group();
  const body = new THREE.Group(); group.add(body);
  const torso = new THREE.Group(); torso.position.y = .98; body.add(torso);
  const head = new THREE.Group(); head.position.set(0, .71, 0); torso.add(head);
  const skin = new THREE.MeshStandardMaterial({ color: '#e5bc91', roughness: .85 });
  const defaultColor = isSelf ? '#3e715b' : ['#b2956f', '#7c9189', '#aa816b', '#647f9a'][index % 4];
  const sweater = new THREE.MeshStandardMaterial({ color: defaultColor });
  const pants = new THREE.MeshStandardMaterial({ color: '#e1dccb' });
  const hair = new THREE.MeshStandardMaterial({ color: '#4b493d' });
  function part(geometry, material, x, y, z, parent = body) {
    const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh;
  }
  part(new THREE.CapsuleGeometry(.27, .22, 4, 8), sweater, 0, .28, 0, torso);
  part(new THREE.SphereGeometry(.37, 14, 10), skin, 0, 0, 0, head);
  const hairCap = part(new THREE.SphereGeometry(.385, 14, 8, 0, Math.PI * 2, 0, Math.PI * .52), hair, 0, .05, -.02, head);
  hairCap.rotation.x = -.07;
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#30352c' });
  part(new THREE.SphereGeometry(.025, 6, 6), eyeMat, -.12, .02, .335, head);
  part(new THREE.SphereGeometry(.025, 6, 6), eyeMat, .12, .02, .335, head);
  const arms = [-1, 1].map((side) => {
    const shoulder = new THREE.Group(); shoulder.position.set(side * .32, .5, 0); torso.add(shoulder);
    part(new THREE.CapsuleGeometry(.105, .16, 3, 6), sweater, 0, -.14, 0, shoulder);
    const elbow = new THREE.Group(); elbow.position.y = -.28; shoulder.add(elbow);
    part(new THREE.CapsuleGeometry(.09, .13, 3, 6), sweater, 0, -.12, 0, elbow);
    part(new THREE.SphereGeometry(.08, 8, 6), skin, 0, -.28, 0, elbow);
    return { shoulder, elbow };
  });
  const legs = [-1, 1].map((side) => {
    const hip = new THREE.Group(); hip.position.set(side * .14, .98, 0); body.add(hip);
    part(new THREE.CapsuleGeometry(.12, .23, 3, 6), pants, 0, -.15, 0, hip);
    const knee = new THREE.Group(); knee.position.y = -.38; hip.add(knee);
    part(new THREE.CapsuleGeometry(.105, .36, 3, 6), pants, 0, -.26, 0, knee);
    const shoe = part(new THREE.CapsuleGeometry(.105, .12, 4, 8), hair, 0, -.54, .075, knee);
    shoe.scale.set(1, 1, .63);
    return { hip, knee, shoe };
  });
  const backpack = part(new THREE.BoxGeometry(.4, .4, .13), new THREE.MeshStandardMaterial({ color: '#b8a174' }), 0, .28, -.31, torso);
  const flap = part(new THREE.BoxGeometry(.36, .15, .035), new THREE.MeshStandardMaterial({ color: '#d0b886' }), 0, .105, -.065, backpack);
  flap.castShadow = false;
  const robe = new THREE.Group(); torso.add(robe);
  const trim = new THREE.MeshStandardMaterial({ color: '#e5d3ae' });
  const hem = part(new THREE.CylinderGeometry(.235, .31, .43, 12), sweater, 0, -.12, 0, robe);
  part(new THREE.CylinderGeometry(.283, .274, .085, 12), trim, 0, .16, 0, robe);
  for (const side of [-1, 1]) {
    const lapel = part(new THREE.BoxGeometry(.055, .35, .05), trim, side * .085, .39, .232, robe);
    lapel.rotation.z = side * -.43;
  }
  const poetHair = new THREE.Group(); head.add(poetHair);
  const hat = part(new THREE.CylinderGeometry(.18, .26, .25, 10), hair, 0, .35, -.05, poetHair);
  hat.rotation.x = -.13;
  part(new THREE.SphereGeometry(.095, 10, 8), hair, 0, .505, -.06, poetHair);
  const scribeHair = new THREE.Group(); head.add(scribeHair);
  const bun = part(new THREE.SphereGeometry(.19, 12, 8), hair, -.08, .36, -.24, scribeHair);
  bun.scale.set(1.02, 1.05, .88);
  const pin = part(new THREE.CylinderGeometry(.017, .02, .55, 8), trim, -.035, .38, -.29, scribeHair);
  pin.rotation.z = 1.24;
  const ornament = new THREE.MeshStandardMaterial({ color: '#ae6d5d' });
  part(new THREE.SphereGeometry(.053, 9, 6), ornament, -.285, .47, -.29, scribeHair);
  for (const side of [-1, 1]) {
    const lock = part(new THREE.CapsuleGeometry(.065, .18, 4, 8), hair, side * .307, -.02, .029, scribeHair);
    lock.rotation.z = side * .18;
  }
  robe.visible = poetHair.visible = scribeHair.visible = false;
  const book = new THREE.Group(); book.position.set(0, 1.254, .68); group.add(book);
  const paper = new THREE.MeshStandardMaterial({ color: '#ece3bf' });
  for (const side of [-1, 1]) {
    const page = part(new THREE.BoxGeometry(.23, .023, .28), paper, side * .115, .014, 0, book);
    page.rotation.z = side * .08;
  }
  book.visible = false;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.4, 24), new THREE.MeshBasicMaterial({ color: '#344330', transparent: true, opacity: .14, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .018; group.add(shadow);
  let sitting = 0;
  let gait = 0;
  let phase = 0;
  let appearance = 'default';
  return {
    group,
    setAppearance(next = 'default') {
      if (next === appearance) return;
      appearance = next;
      sweater.color.set(appearance === 'poet' ? '#49686e' : appearance === 'scribe' ? '#a26665' : defaultColor);
      robe.visible = appearance !== 'default';
      poetHair.visible = appearance === 'poet';
      scribeHair.visible = appearance === 'scribe';
    },
    animate(traveled, cruiseSpeed, isSeated, dt) {
      sitting = THREE.MathUtils.lerp(sitting, Number(isSeated), 1 - Math.exp(-dt * 14));
      gait = THREE.MathUtils.damp(gait, isSeated ? 0 : Math.min(1, traveled / Math.max(.001, dt) / cruiseSpeed), 13, dt);
      const stepLength = .71;
      if (!isSeated) phase = (phase + traveled / (2 * stepLength)) % 1;
      const stride = Math.cos(phase * Math.PI * 2) * gait * (1 - sitting);
      const rise = (Math.abs(stride) * .025 - .079) * gait;
      legs.forEach(({ hip, knee, shoe }, index) => {
        const cycle = (phase + index * .5) % 1;
        const swinging = cycle >= .5;
        const swing = (cycle - .5) * 2;
        // During stance, the foot travels backward relative to the body at its groundspeed.
        const forward = stepLength * (swinging ? -.5 + THREE.MathUtils.smoothstep(swing, 0, 1) : .5 - cycle * 2) * gait;
        const lift = swinging ? Math.sin(swing * Math.PI) * .17 * gait : 0;
        const down = .911 + rise - lift;
        const thigh = .38, shin = .54;
        const reach = Math.min(thigh + shin - .001, Math.hypot(forward, down));
        const hipBend = Math.acos(THREE.MathUtils.clamp((thigh ** 2 + reach ** 2 - shin ** 2) / (2 * thigh * reach), -1, 1));
        const kneeBend = Math.PI - Math.acos(THREE.MathUtils.clamp((thigh ** 2 + shin ** 2 - reach ** 2) / (2 * thigh * shin), -1, 1));
        hip.rotation.x = THREE.MathUtils.lerp(-Math.atan2(forward, down) - hipBend, -1.3, sitting);
        knee.rotation.x = THREE.MathUtils.lerp(kneeBend, 1.34, sitting);
        shoe.rotation.x = Math.PI / 2 - hip.rotation.x - knee.rotation.x - lift;
      });
      arms.forEach(({ shoulder, elbow }, index) => {
        shoulder.rotation.x = (index === 0 ? stride : -stride) * .31 - 1.3 * sitting;
        elbow.rotation.x = -.2 - 1.04 * sitting;
      });
      body.position.y = -.26 * sitting + rise;
      torso.rotation.x = .14 * sitting + .07 * gait;
      torso.rotation.y = -.12 * stride;
      head.rotation.x = .18 * sitting;
      backpack.visible = appearance === 'default' && sitting < .3;
      hem.scale.y = 1 - .7 * sitting;
      hem.position.y = -.12 + .18 * sitting;
      book.visible = sitting > .78;
    },
    dispose() { group.traverse((child) => { if (child.isMesh) { child.geometry.dispose(); child.material.dispose(); } }); },
  };
}
