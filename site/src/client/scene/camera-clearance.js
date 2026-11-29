import * as THREE from '/vendor/three.module.js';

export function createCameraClearance(blockers) {
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const sweep = new THREE.Vector3();
  const candidate = new THREE.Vector3();
  const view = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const paddedBlockers = blockers.map((box) => box.clone().expandByScalar(.08));

  function unobstructedDistance(origin, end, boxes) {
    offset.subVectors(end, origin);
    let clearance = offset.length();
    if (clearance === 0) return 0;
    ray.set(origin, offset.divideScalar(clearance));
    for (const box of boxes) {
      if (ray.intersectBox(box, hit)) clearance = Math.min(clearance, origin.distanceTo(hit));
    }
    return clearance;
  }

  return {
    place(anchor, desired, distance, dt, cameraPosition) {
      const ideal = anchor.distanceTo(desired);
      let clear = unobstructedDistance(anchor, desired, paddedBlockers);
      if (clear < Math.min(ideal - .12, 2.4)) {
        // Use an open side of a jamb or corner before pushing the camera into the reader.
        sweep.subVectors(desired, anchor);
        for (const angle of [.42, -.42, .85, -.85, 1.35, -1.35, Math.PI]) {
          candidate.copy(sweep).applyAxisAngle(up, angle).add(anchor);
          const opening = unobstructedDistance(anchor, candidate, paddedBlockers);
          if (opening > clear + .18) { clear = opening; desired.copy(candidate); }
          if (clear >= ideal - .08) break;
        }
      }
      const allowed = clear < ideal ? Math.max(.03, clear - .08) : ideal;
      const next = Math.min(allowed, THREE.MathUtils.lerp(distance, allowed, 1 - Math.exp(-dt * 9)));
      view.copy(anchor).lerp(desired, ideal > 0 ? next / ideal : 0);
      cameraPosition.lerp(view, 1 - Math.exp(-dt * 21));
      const actual = anchor.distanceTo(cameraPosition);
      const safe = unobstructedDistance(anchor, cameraPosition, paddedBlockers);
      if (safe + .002 < actual) cameraPosition.lerp(anchor, 1 - Math.max(.03, safe - .08) / actual);
      return next;
    },

    blocksView(origin, end) {
      return unobstructedDistance(origin, end, blockers) < origin.distanceTo(end) - .03;
    },
  };
}
