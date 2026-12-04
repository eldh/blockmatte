import * as THREE from 'three';
import { FESTIVALS } from './festivals';

type Rect = { x: number; y: number; w: number; h: number };
type Actor = { root: THREE.Group; limbs: THREE.Group[] };

/** A finite, independently composited toy theatre; never redraws the UI texture. */
export function createFestivalStage(requestFrame: () => void) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-5, 5, 3.5, -1.5, 0.1, 50);
  camera.position.set(0, 3, 12);
  camera.lookAt(0, 1, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x638d87, 2.4));
  const light = new THREE.DirectionalLight(0xffedc4, 3);
  light.position.set(-3, 6, 8);
  scene.add(light);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const gem = new THREE.OctahedronGeometry(0.7);
  const ring = new THREE.TorusGeometry(0.9, 0.075, 4, 16);
  const materials = new Map<number, THREE.MeshStandardMaterial>();
  function material(color: number) {
    let value = materials.get(color);
    if (!value) {
      value = new THREE.MeshStandardMaterial({ color, roughness: 0.65 });
      materials.set(color, value);
    }
    return value;
  }
  function block(parent: THREE.Object3D, color: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    const mesh = new THREE.Mesh(cube, material(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    return mesh;
  }
  function mascot(kind: number): Actor {
    const root = new THREE.Group();
    const limbs: THREE.Group[] = [];
    const cream = 0xfff3d9, dark = 0x263e50, orange = 0xf29a34, green = 0x63bd79;
    function eyes(y: number, z: number, spacing = 0.22) {
      for (const x of [-spacing, spacing]) {
        block(root, cream, x, y, z, 0.18, 0.21, 0.08);
        block(root, dark, x + 0.025, y, z + 0.05, 0.08, 0.12, 0.04);
      }
      block(root, dark, 0, y - 0.25, z, 0.2, 0.055, 0.07);
    }
    function wings(color: number, y: number, size = 0.8) {
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.5, y, 0);
        block(pivot, color, side * size / 2, 0, 0, size, 0.18, 0.65);
        root.add(pivot);
        limbs.push(pivot);
      }
    }
    if (kind === 0) {
      block(root, cream, 0, 1, 0, 1.65, 0.95, 1);
      for (const x of [-0.5, 0.5]) for (const z of [-0.3, 0.3]) block(root, dark, x, 0.35, z, 0.22, 0.65, 0.22);
      block(root, 0x8c777c, 0, 1.35, 0.62, 0.8, 0.75, 0.65);
      block(root, cream, 0, 1.78, 0.55, 1, 0.3, 0.8);
      wings(0x8c777c, 1.55, 0.36);
      eyes(1.48, 0.97);
      block(root, 0xef78bb, 0, 0.88, 0.6, 0.75, 0.16, 0.16);
    } else if (kind === 1) {
      block(root, 0xffdc62, 0, 1, 0, 1, 1.25, 0.85);
      wings(cream, 1.2);
      block(root, orange, 0, 1.15, 0.62, 0.35, 0.2, 0.45);
      block(root, 0xf06e63, 0, 1.78, 0, 0.25, 0.4, 0.3);
      for (const x of [-0.28, 0.28]) block(root, orange, x, 0.25, 0.18, 0.3, 0.18, 0.65);
      eyes(1.4, 0.46);
    } else if (kind === 2) {
      block(root, orange, 0, 1.15, 0, 0.85, 1.65, 0.85);
      block(root, 0xffc054, 0, 0.38, 0, 0.45, 0.4, 0.45);
      for (const x of [-0.4, 0, 0.4]) block(root, green, x, 2.12, 0, 0.19, 0.75, 0.25).rotation.z = -x;
      wings(0xe66166, 0.65, 0.45);
      block(root, 0xffdf64, 0, -0.02, 0, 0.35, 0.55, 0.35);
      eyes(1.45, 0.46);
    } else if (kind === 3) {
      block(root, green, 0, 1, 0, 0.85, 1.9, 0.7);
      wings(green, 1.1, 0.6);
      for (const side of [-1, 1]) block(limbs[side === -1 ? 0 : 1], green, side * 0.5, 0.3, 0, 0.23, 0.7, 0.45);
      for (const y of [0.4, 0.9, 1.4]) block(root, 0xd7e9a1, -0.3, y, 0.38, 0.08, 0.15, 0.1);
      const hoop = new THREE.Mesh(ring, material(0xf786c2));
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = 0.65;
      root.add(hoop);
      block(root, 0xf786c2, 0.25, 2.02, 0, 0.5, 0.23, 0.5);
      eyes(1.55, 0.39);
    } else if (kind === 4) {
      const center = new THREE.Mesh(gem, material(0x9c7af0));
      center.position.y = 1.2;
      center.scale.set(1, 1.6, 1);
      root.add(center);
      eyes(1.3, 0.6);
      for (let i = 0; i < 3; i++) {
        const orbit = new THREE.Group();
        orbit.position.y = 1.1;
        orbit.rotation.y = i * Math.PI * 2 / 3;
        const satellite = new THREE.Mesh(gem, material([0x67dcdf, 0xffcd6a, 0xf49bce][i]));
        satellite.position.set(1.35, 0, 0);
        satellite.scale.setScalar(0.38);
        orbit.add(satellite);
        root.add(orbit);
        limbs.push(orbit);
      }
    } else if (kind === 5) {
      block(root, dark, 0, 1, 0, 1, 1.55, 0.85);
      block(root, cream, 0, 0.85, 0.46, 0.7, 0.95, 0.12);
      wings(dark, 1.1, 0.65);
      block(root, orange, 0, 1.42, 0.59, 0.3, 0.18, 0.35);
      for (const x of [-0.3, 0.3]) {
        block(root, orange, x, 0.2, 0.1, 0.35, 0.2, 0.65);
        block(root, 0xa9dce6, x, 0.05, 0.15, 0.12, 0.12, 1.1);
      }
      block(root, 0xf5788d, 0, 1.1, 0, 1.12, 0.18, 0.95);
      eyes(1.58, 0.47);
    } else if (kind === 6) {
      block(root, cream, 0, 0.65, 0, 0.7, 1.2, 0.7);
      block(root, 0xe9778a, 0, 1.55, 0, 1.85, 0.55, 1.35);
      block(root, 0xe9778a, 0, 1.94, 0, 1.15, 0.25, 0.9);
      for (const x of [-0.6, 0, 0.6]) block(root, cream, x, 1.6, 0.69, 0.25, 0.22, 0.06);
      eyes(0.85, 0.39);
    } else if (kind === 7) {
      block(root, green, 0, 0.85, 0, 1.2, 1.2, 0.9);
      block(root, green, 0, 1.65, 0.25, 1.2, 0.9, 0.85);
      block(root, 0xa4db84, 0, 1.32, 0.85, 1, 0.4, 0.75);
      wings(0xa58aee, 1.05, 1.1);
      for (const x of [-0.42, 0.42]) block(root, 0xffd77d, x, 2.25, 0.2, 0.2, 0.5, 0.2);
      for (let i = 0; i < 3; i++) block(root, green, 0, 0.5 - i * 0.1, -0.7 - i * 0.35, 0.6 - i * 0.15, 0.4, 0.5);
      eyes(1.8, 0.7, 0.3);
    } else if (kind === 8) {
      block(root, 0xf07158, 0, 0.8, 0, 1.35, 0.65, 0.95);
      for (const side of [-1, 1]) {
        for (let leg = 0; leg < 3; leg++) {
          block(root, orange, side * 0.8, 0.3, (leg - 1) * 0.35, 0.65, 0.16, 0.15).rotation.z = side * 0.4;
        }
        block(root, 0xf07158, side * 0.28, 1.27, 0.35, 0.12, 0.5, 0.12);
      }
      wings(0xf07158, 1.05, 0.5);
      for (let j = 0; j < limbs.length; j++) {
        const side = j === 0 ? -1 : 1;
        block(limbs[j], 0xffa180, side * 0.65, 0.2, 0, 0.45, 0.38, 0.4);
        block(limbs[j], 0xffa180, side * 0.8, 0.49, -0.12, 0.15, 0.28, 0.15);
        block(limbs[j], 0xffa180, side * 0.55, 0.49, 0.12, 0.15, 0.28, 0.15);
      }
      eyes(1.48, 0.45, 0.28);
    } else if (kind === 9) {
      block(root, 0xffda49, 0, 1.05, 0, 0.65, 1.3, 0.65);
      block(root, 0xffe681, 0.28, 1.83, 0, 0.55, 0.55, 0.6).rotation.z = -0.4;
      block(root, 0xffda49, 0.28, 0.33, 0, 0.55, 0.5, 0.6).rotation.z = 0.4;
      block(root, 0x75543b, 0.5, 2.15, 0, 0.22, 0.28, 0.3);
      wings(0xffed96, 0.7, 0.65);
      eyes(1.3, 0.36);
    } else if (kind === 10) {
      block(root, 0xe75a50, 0, 0.5, 0, 1, 0.95, 0.8);
      for (const x of [-0.36, 0, 0.36]) block(root, cream, x, 0.5, 0.42, 0.15, 0.9, 0.05);
      block(root, orange, 0, 1.02, 0, 1.2, 0.15, 1);
      for (const x of [-0.38, 0, 0.38]) {
        const kernel = new THREE.Group();
        kernel.position.set(x, 1.35, 0);
        block(kernel, cream, 0, 0, 0, 0.5, 0.45, 0.5);
        block(kernel, 0xffe4a0, 0.12, 0.24, 0.05, 0.3, 0.3, 0.35);
        root.add(kernel);
        limbs.push(kernel);
      }
      eyes(0.65, 0.49);
    } else if (kind === 11) {
      block(root, 0x76b7c9, 0, 1, 0, 0.95, 0.9, 0.6);
      block(root, 0xa2d7dd, 0, 1.8, 0, 1.15, 0.65, 0.7);
      block(root, dark, 0, 1.8, 0.38, 0.95, 0.4, 0.08);
      block(root, orange, 0, 2.3, 0, 0.15, 0.4, 0.15);
      block(root, 0xf278a8, 0, 2.52, 0, 0.28, 0.18, 0.28);
      block(root, 0x74f4ce, 0, 1.05, 0.33, 0.4, 0.2, 0.08);
      wings(0x76b7c9, 1.15, 0.55);
      for (const side of [-1, 1]) {
        const foot = new THREE.Group();
        foot.position.set(side * 0.3, 0.35, 0);
        block(foot, dark, 0, 0, 0, 0.25, 0.55, 0.25);
        block(foot, 0xa2d7dd, 0, -0.2, 0.2, 0.4, 0.18, 0.65);
        root.add(foot);
        limbs.push(foot);
      }
      eyes(1.85, 0.45, 0.28);
    } else if (kind === 12) {
      block(root, cream, 0, 0.75, 0, 0.95, 1.1, 0.8);
      block(root, cream, 0, 1.5, 0.15, 1, 0.75, 0.8);
      for (const side of [-1, 1]) {
        const ear = new THREE.Group();
        ear.position.set(side * 0.3, 1.85, 0.1);
        block(ear, cream, 0, 0.42, 0, 0.26, 0.95, 0.28);
        block(ear, 0xf3acc9, 0, 0.42, 0.16, 0.12, 0.7, 0.05);
        root.add(ear);
        limbs.push(ear);
        block(root, cream, side * 0.4, 0.18, 0.25, 0.4, 0.28, 0.7);
      }
      block(root, 0xf3acc9, 0, 1.38, 0.62, 0.16, 0.12, 0.1);
      block(root, cream, 0, 0.65, -0.55, 0.45, 0.45, 0.45);
      eyes(1.63, 0.59);
    } else {
      block(root, cream, 0, 0.9, 0, 1, 0.8, 1.3);
      block(root, cream, 0, 1.6, 0.35, 0.75, 0.95, 0.65);
      block(root, 0xf5c1e0, 0, 1.35, 0.8, 0.75, 0.4, 0.55);
      for (const x of [-0.32, 0.32]) for (const z of [-0.4, 0.4]) {
        block(root, cream, x, 0.38, z, 0.22, 0.7, 0.22);
        block(root, 0xb19beb, x, 0.1, z, 0.26, 0.18, 0.28);
      }
      for (let k = 0; k < 4; k++) {
        block(root, [0xf183b9, 0xffd66a, 0x7ad4be, 0x9b93ee][k], 0, 1.95 - k * 0.24, -0.04, 0.85, 0.23, 0.28);
        block(root, [0xf183b9, 0xffd66a, 0x7ad4be, 0x9b93ee][k], 0, 0.9 - k * 0.15, -0.8 - k * 0.12, 0.28, 0.3, 0.3);
      }
      block(root, 0xffd66a, 0, 2.27, 0.4, 0.2, 0.6, 0.2);
      block(root, 0xffecad, 0, 2.63, 0.4, 0.11, 0.18, 0.11);
      eyes(1.75, 0.72);
    }
    return { root, limbs };
  }
  const casts: (Actor[] | undefined)[] = new Array(FESTIVALS.length);
  let activeCast: Actor[] | undefined;
  const platform = block(scene, 0xb7d8d1, 0, -0.2, 0, 8, 0.18, 3);
  const particles = Array.from({ length: 36 }, (_, i) => block(scene, [0xffce68, 0xf28ac1, 0x7bcdd7, 0x9bbd78][i % 4], 0, 0, 0, 0.11, 0.18, 0.06));
  const viewport = new THREE.Vector4(), scissor = new THREE.Vector4();
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let identity = '', variant = 0, level = false, started = 0;
  function setReward(key: string, region: number, full: boolean) {
    if (key === identity) return;
    identity = key;
    variant = region;
    level = full;
    started = 0;
    if (activeCast) for (const actor of activeCast) actor.root.visible = false;
    activeCast = undefined;
    if (!key) return;
    let cast = casts[variant];
    if (!cast) {
      cast = Array.from({ length: 3 }, () => mascot(variant));
      casts[variant] = cast;
      for (const actor of cast) scene.add(actor.root);
    }
    activeCast = cast;
    for (let i = 0; i < cast.length; i++) cast[i].root.visible = level || i === 0;
  }
  function render(renderer: THREE.WebGLRenderer, rect: Rect, clip: Rect, width: number, height: number) {
    if (!identity || !activeCast || rect.w <= 0 || rect.h <= 0) return;
    const left = Math.max(0, rect.x, clip.x), top = Math.max(0, rect.y, clip.y);
    const right = Math.min(width, rect.x + rect.w, clip.x + clip.w), bottom = Math.min(height, rect.y + rect.h, clip.y + clip.h);
    if (right <= left || bottom <= top) return;
    if (!started) started = performance.now();
    const duration = level ? 4000 : 2500;
    const elapsed = Math.min(duration, performance.now() - started);
    const moving = !motion.matches && elapsed < duration;
    const t = motion.matches ? 0 : elapsed / 1000;
    const envelope = moving ? Math.sin(Math.PI * elapsed / duration) : 0;
    for (let i = 0; i < 3; i++) {
      const { root, limbs } = activeCast[i];
      const phase = t * (variant === 6 ? 9 : 6) + i * 1.8;
      root.position.set(level ? (i - 1) * 2.5 : 0, 0, 0);
      root.rotation.set(0, -0.15, 0);
      root.scale.setScalar(level ? 0.9 : 1);
      if (variant === 0 || variant === 6) root.position.y = Math.abs(Math.sin(phase)) * envelope * (variant === 6 ? 1 : 0.5);
      if (variant === 1 || variant === 2 || variant === 4) root.position.y = (0.4 + Math.sin(phase) * 0.3) * envelope;
      if (variant === 2) root.rotation.z = Math.sin(phase * 0.6) * envelope * 0.2;
      if (variant === 3 || variant === 7) root.rotation.z = Math.sin(phase) * envelope * 0.15;
      if (variant === 5) { root.position.x += Math.sin(phase * 0.65) * envelope * 0.55; root.rotation.y += Math.sin(phase * 0.65) * envelope * 0.6; }
      if (variant === 8) {
        root.position.x += Math.sin(t * 3) * envelope * 0.65;
        root.position.y = Math.abs(Math.sin(phase)) * envelope * 0.12;
        root.rotation.z = Math.sin(phase) * envelope * 0.08;
      }
      if (variant === 9) {
        root.rotation.z = Math.sin(phase) * envelope * 0.35;
        root.rotation.y += Math.sin(phase * 0.5) * envelope * 0.5;
      }
      if (variant === 10) root.scale.y *= 1 - Math.abs(Math.sin(phase)) * envelope * 0.15;
      if (variant === 11) {
        root.position.x -= Math.sin(t * 2.5) * envelope * 0.75;
        root.rotation.y = -0.55;
        root.rotation.z = Math.sin(phase) * envelope * 0.06;
      }
      if (variant === 12) {
        root.position.y = (0.45 + Math.sin(t * 2 + i) * 0.35) * envelope;
        root.rotation.z = Math.sin(t * 1.5 + i) * envelope * 0.3;
        root.rotation.y += Math.sin(t * 2 + i) * envelope * 0.4;
      }
      if (variant === 13) {
        root.position.y = Math.abs(Math.sin(phase * 0.65)) * envelope * 0.4;
        root.rotation.x = -Math.abs(Math.sin(phase * 0.65)) * envelope * 0.35;
        root.rotation.y += Math.sin(t * 2 + i) * envelope * 0.45;
      }
      for (let j = 0; j < limbs.length; j++) {
        if (variant === 4) limbs[j].rotation.y = j * Math.PI * 2 / 3 + t * envelope * 2;
        else if (variant === 10) {
          limbs[j].position.y = 1.35 + Math.abs(Math.sin(phase + j * 2)) * envelope * 0.85;
          limbs[j].rotation.z = Math.sin(phase + j) * envelope * 0.6;
        } else if (variant === 11 && j >= 2) {
          limbs[j].position.z = Math.sin(phase + (j - 2) * Math.PI) * envelope * 0.3;
          limbs[j].rotation.x = Math.sin(phase + (j - 2) * Math.PI) * envelope * 0.25;
        } else if (variant === 12) limbs[j].rotation.z = (j === 0 ? 1 : -1) * (0.12 + Math.sin(t * 2 + j) * envelope * 0.18);
        else limbs[j].rotation.z = (j === 0 ? -1 : 1) * (0.2 + Math.sin(phase) * envelope * 0.65);
      }
    }
    platform.scale.x = level ? 8 : 4.5;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.visible = level || i < 16;
      const seed = i * 2.39996;
      const spread = level ? 3.7 : 2;
      p.position.set(Math.sin(seed) * spread, 0.35 + (i % 7) * 0.42 + Math.sin(t * 3 + seed) * envelope * 0.4, -0.5 + Math.cos(seed) * 0.7);
      p.rotation.set(seed + t * envelope, seed, seed);
    }
    if (right > left && bottom > top) {
      renderer.getViewport(viewport);
      renderer.getScissor(scissor);
      const oldScissor = renderer.getScissorTest(), oldClear = renderer.autoClear;
      const span = Math.max(variant === 12 ? 5.4 : level ? 4.7 : 4.2, (level ? 9.8 : 5.4) * rect.h / rect.w);
      camera.top = span / 2;
      camera.bottom = -span / 2;
      camera.left = -span * rect.w / rect.h / 2;
      camera.right = -camera.left;
      camera.setViewOffset(rect.w, rect.h, left - rect.x, top - rect.y, right - left, bottom - top);
      camera.updateProjectionMatrix();
      try {
        renderer.autoClear = false;
        renderer.setViewport(left, height - bottom, right - left, bottom - top);
        renderer.setScissor(left, height - bottom, right - left, bottom - top);
        renderer.setScissorTest(true);
        renderer.clearDepth();
        renderer.render(scene, camera);
      } finally {
        renderer.setViewport(viewport);
        renderer.setScissor(scissor);
        renderer.setScissorTest(oldScissor);
        renderer.autoClear = oldClear;
      }
    }
    if (moving) requestFrame();
  }
  const motionChanged = () => requestFrame();
  motion.addEventListener('change', motionChanged);
  return {
    setReward, render,
    dispose() {
      motion.removeEventListener('change', motionChanged);
      cube.dispose(); gem.dispose(); ring.dispose();
      for (const value of materials.values()) value.dispose();
      scene.clear();
      casts.fill(undefined);
      activeCast = undefined;
    },
  };
}
