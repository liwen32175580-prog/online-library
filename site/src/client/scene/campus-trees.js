import * as THREE from '/vendor/three.module.js';
import { CAMPUS_BELT } from '../../shared/world.js';

function leafTexture(random) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  for (let index = 0; index < 105; index++) {
    const angle = random() * Math.PI * 2;
    const offset = Math.sqrt(random()) * 49;
    const size = 5 + random() * 7;
    ctx.save();
    ctx.translate(64 + Math.cos(angle) * offset, 64 + Math.sin(angle) * offset * .8);
    ctx.rotate(angle + (random() - .5) * 2);
    const shade = Math.round(150 + random() * 105);
    ctx.fillStyle = `rgb(${shade} ${shade} ${shade})`;
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    ctx.bezierCurveTo(-size * .35, -size * .74, size * .45, -size * .58, size, 0);
    ctx.bezierCurveTo(size * .34, size * .56, -size * .45, size * .64, -size, 0);
    ctx.fill();
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function buildCampusTrees(scene, trees) {
  let seed = 317;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const branches = [], leaves = [];
  const transform = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const bark = ['#615143', '#71614d', '#836e53'];
  const palettes = [
    ['#668652', '#839957', '#9da968'], ['#8d6242', '#ad754b', '#c58a56'],
    ['#8c8747', '#aba052', '#c6b36e'], ['#517057', '#66846a', '#829573'],
  ];
  function branch(start, end, radius, color) {
    const axis = end.clone().sub(start);
    transform.position.copy(start).addScaledVector(axis, .5);
    transform.quaternion.setFromUnitVectors(up, axis.clone().normalize());
    transform.scale.set(radius, axis.length(), radius);
    transform.updateMatrix();
    branches.push([transform.matrix.clone(), color]);
  }
  function tree({ x, y = -.025, z, scale }, index, distant = false) {
    const base = new THREE.Vector3(x, y, z);
    const crown = new THREE.Vector3(x + (random() - .5) * scale, y + 4.6 * scale, z + (random() - .5) * scale);
    const color = bark[index % bark.length];
    const tones = palettes[index % palettes.length];
    branch(base, crown, .22 * scale, color);
    const forks = distant ? 4 : 7;
    for (let fork = 0; fork < forks; fork++) {
      const angle = 2.4 * fork + index;
      const spread = scale * (.65 + random() * 1.4);
      const start = base.clone().lerp(crown, .46 + fork * .045);
      const tip = new THREE.Vector3(crown.x + Math.cos(angle) * spread, crown.y + (random() - .65) * 1.8 * scale, crown.z + Math.sin(angle) * spread);
      branch(start, tip, (.075 - fork * .005) * scale, color);
      for (let patch = 0; patch < (distant ? 8 : 13); patch++) {
        const direction = random() * Math.PI * 2;
        const width = (.85 + random() * 1.05) * scale;
        const scatter = .3 + random() * .85;
        transform.position.set(tip.x + Math.cos(direction) * scatter * scale, tip.y + (random() - .3) * scale, tip.z + Math.sin(direction) * scatter * scale);
        transform.rotation.set((random() - .5) * 2.4, random() * Math.PI, (random() - .5) * 2);
        transform.scale.set(width, width * (.64 + random() * .24), 1);
        transform.updateMatrix();
        leaves.push([transform.matrix.clone(), tones[Math.floor(random() * tones.length)]]);
      }
    }
  }

  trees.forEach((placement, index) => tree(placement, index));
  CAMPUS_BELT.forEach((placement, index) => tree({ ...placement, y: -.1 }, index + 1, true));

  const branchMaterial = new THREE.MeshStandardMaterial({ roughness: .93 });
  const foliageMaterial = new THREE.MeshStandardMaterial({ map: leafTexture(random), alphaTest: .52, side: THREE.DoubleSide, roughness: .91 });
  foliageMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `
      #include <alphatest_fragment>
      if (length(vViewPosition) < 1.35) {
        float coverage = smoothstep(0.35, 1.35, length(vViewPosition));
        float dither = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        if (coverage < dither) discard;
      }
    `);
  };
  for (const [instances, geometry, material] of [
    [branches, new THREE.CylinderGeometry(.35, 1, 1, 7), branchMaterial],
    [leaves, new THREE.PlaneGeometry(), foliageMaterial],
  ]) {
    const batch = new THREE.InstancedMesh(geometry, material, instances.length);
    instances.forEach(([matrix, color], index) => {
      batch.setMatrixAt(index, matrix);
      batch.setColorAt(index, new THREE.Color(color));
    });
    batch.castShadow = batch.receiveShadow = true;
    batch.computeBoundingSphere();
    scene.add(batch);
  }
}
