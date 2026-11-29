import * as THREE from '/vendor/three.module.js';

export function batchStaticMeshes(parent, excluded) {
  const groups = new Map();
  const materials = new Map();
  for (const object of parent.children) {
    if (!object.isMesh || !object.material.isMeshStandardMaterial || object.material.roughness !== .86 || excluded.has(object)) continue;
    // Split the world into strips so the renderer can cull offscreen groups.
    const strip = Math.floor(object.position.z / 12);
    const key = [object.geometry.id, object.material.map?.id, object.castShadow, strip].join(':');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(object);
  }
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const { geometry, material } = meshes[0];
    if (!materials.has(material.map)) materials.set(material.map, material.clone());
    const neutral = materials.get(material.map);
    neutral.color.set(0xffffff);
    const batch = new THREE.InstancedMesh(geometry, neutral, meshes.length);
    batch.castShadow = meshes[0].castShadow;
    batch.receiveShadow = true;
    meshes.forEach((object, index) => {
      object.updateMatrix();
      batch.setMatrixAt(index, object.matrix);
      batch.setColorAt(index, object.material.color);
      object.removeFromParent();
    });
    batch.computeBoundingSphere();
    parent.add(batch);
  }
}
