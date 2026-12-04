import * as THREE from 'three';
import type { GameWorld, WorldCallbacks } from './types';
import { containsPoint, distanceToPath, getRegionLayout, isTerrainWalkable } from './layouts';
import { rubberPan, setPanBounds, type PanBounds } from './camera-pan';
import { REGIONS } from './regions';

type Obstacle = { x: number; z: number; hx: number; hz: number };
type Point = { x: number; z: number };
type Theme = { grass: string[]; earth: string; leaf: string[]; trunk: string; path: string; water: string; sky: string; stone: string };
const THEMES: Theme[] = [
  { grass: ['#8cba57', '#91bf5b', '#85b351', '#9ac263'], earth: '#a27c51', leaf: ['#4c904a', '#69a64e', '#81b65b'], trunk: '#87613e', path: '#dfca91', water: '#65c9d6', sky: '#d8e9df', stone: '#aab4a2' },
  { grass: ['#91b36a', '#a0bf77', '#96b971', '#abc784'], earth: '#947652', leaf: ['#abc95e', '#bfd373', '#7da456'], trunk: '#e9e3ce', path: '#e1d3a6', water: '#7abdb6', sky: '#e1e9d8', stone: '#a9b0a0' },
  { grass: ['#8caa91', '#94b298', '#a1bba4', '#849f8e'], earth: '#7f8e8d', leaf: ['#456f66', '#577f71', '#679382'], trunk: '#7b6858', path: '#c4c6ad', water: '#78bdcd', sky: '#d9e7ea', stone: '#99a6aa' },
  { grass: ['#e5c886', '#ead091', '#ddbf7c', '#efd79c'], earth: '#bd8b58', leaf: ['#6c9d6d', '#87ad71', '#a3bf7a'], trunk: '#b88b50', path: '#f5e1b4', water: '#69c5bc', sky: '#f0e2cb', stone: '#d4a47b' },
  { grass: ['#8e89b6', '#9993c3', '#8682ac', '#a39dc9'], earth: '#675c89', leaf: ['#8b73b9', '#b69ad8', '#7f8fbd'], trunk: '#68577d', path: '#c6b5d8', water: '#7cafe1', sky: '#d9d4eb', stone: '#a6a0c1' },
  { grass: ['#e6eff1', '#dce9ec', '#edf4f2', '#d3e2e8'], earth: '#9aaab0', leaf: ['#8bb4ac', '#adcac1', '#d2e5df'], trunk: '#8f8177', path: '#c1d9df', water: '#8ecbdc', sky: '#e1edf0', stone: '#b4c6cf' },
  { grass: ['#a7b477', '#b4bd83', '#a0ad70', '#bfca91'], earth: '#a68b73', leaf: ['#d98580', '#eaa294', '#ba6f81'], trunk: '#e3ceb5', path: '#e6d3ad', water: '#9bcbd2', sky: '#ede1df', stone: '#bdb0b5' },
  { grass: ['#c5d9bb', '#d2e1c4', '#bbd2b3', '#dee8ce'], earth: '#a7b8b2', leaf: ['#8cb9ac', '#a8cfb9', '#c4dec2'], trunk: '#c1bba7', path: '#f4e8c5', water: '#b0dce5', sky: '#e4eff4', stone: '#d4d7cc' },
  { grass: ['#eed9ae', '#f4e3bf', '#e7cc9d', '#f7e8cc'], earth: '#c4a378', leaf: ['#48a58c', '#73be96', '#ed998f'], trunk: '#b79363', path: '#fff0d4', water: '#48bfd0', sky: '#d8f0ed', stone: '#e7bcaa' },
  { grass: ['#648d4c', '#709c51', '#5b8245', '#7aa65a'], earth: '#735c43', leaf: ['#286b4b', '#418856', '#7aac59'], trunk: '#73583c', path: '#d1be82', water: '#509e91', sky: '#cedfc6', stone: '#9b9d72' },
  { grass: ['#625966', '#6e6470', '#595260', '#7a6970'], earth: '#403b49', leaf: ['#d98a57', '#eeac63', '#b86b52'], trunk: '#514653', path: '#b5a2a3', water: '#f37c40', sky: '#ead1cb', stone: '#80727d' },
  { grass: ['#91a7b3', '#9eb3bd', '#879eac', '#a8bdc5'], earth: '#617284', leaf: ['#65c7d1', '#a1e2df', '#f2c65c'], trunk: '#526779', path: '#dce4df', water: '#4d9fc6', sky: '#dbe6ed', stone: '#d0dbe1' },
  { grass: ['#b2b0c5', '#bfbcd0', '#a6a4ba', '#cbc7d8'], earth: '#77758e', leaf: ['#8c93ba', '#c4cce1', '#e8d8a1'], trunk: '#8a8ca5', path: '#ebe4da', water: '#8bbed9', sky: '#393958', stone: '#deddea' },
  { grass: ['#bed6bb', '#cce0c4', '#b1cfae', '#d7e8cb'], earth: '#a291b2', leaf: ['#c395da', '#edb4cc', '#90c6dc'], trunk: '#a38cb4', path: '#fff0c8', water: '#a2cde9', sky: '#eee1f2', stone: '#e8dce9' },
];

const GROUND_SCALE = Math.hypot(40, 26) / 40;

export function createWorld(container: HTMLElement, callbacks: WorldCallbacks): GameWorld {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.info.autoReset = false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(THEMES[0].sky);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label', 'Utforska blockvärlden. Gå med piltangenter eller WASD, klicka för att gå och hoppa med mellanslag. Närma dig en kristall för matte.');
  canvas.setAttribute('role', 'img');
  canvas.tabIndex = 0;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none;';
  container.append(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-13, 13, 13, -13, 0.1, 200);
  camera.position.set(0, 40, 26);
  camera.lookAt(0, 0, 0);
  const hemisphere = new THREE.HemisphereLight('#fff8e4', '#819f87', 2.5);
  scene.add(hemisphere);
  const sunlight = new THREE.DirectionalLight('#fff2d6', 3.1);
  sunlight.position.set(-35, 70, 30);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.camera.left = -65;
  sunlight.shadow.camera.right = 65;
  sunlight.shadow.camera.top = 65;
  sunlight.shadow.camera.bottom = -65;
  sunlight.shadow.camera.near = 1;
  sunlight.shadow.camera.far = 180;
  sunlight.shadow.normalBias = 0.05;
  sunlight.shadow.bias = -0.00015;
  sunlight.shadow.radius = 3;
  scene.add(sunlight);

  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const box = new THREE.BoxGeometry(1, 1, 1);
  geometries.add(box);
  function material(color: string, extra: THREE.MeshStandardMaterialParameters = {}) {
    const result = new THREE.MeshStandardMaterial({ color, roughness: 1, ...extra });
    materials.add(result);
    return result;
  }
  function mesh(geometry: THREE.BufferGeometry, mat: THREE.Material) {
    geometries.add(geometry);
    return new THREE.Mesh(geometry, mat);
  }
  function part(parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    const object = mesh(box, mat);
    object.position.set(x, y, z);
    object.scale.set(sx, sy, sz);
    parent.add(object);
    return object;
  }

  const avatar = new THREE.Group();
  avatar.scale.setScalar(1.13);
  const shirt = material(REGIONS[0].skinColors[0]);
  const pants = material(REGIONS[0].skinColors[1]);
  const hair = material(REGIONS[0].skinColors[2]);
  const skin = material('#f4c79e');
  const boots = material('#594b41');
  const eyes = material('#363c3d');
  part(avatar, shirt, 0, 1.04, 0, 0.64, 0.65, 0.38);
  part(avatar, skin, 0, 1.64, -0.015, 0.65, 0.62, 0.59);
  part(avatar, hair, 0, 1.94, 0.025, 0.69, 0.18, 0.66);
  part(avatar, hair, 0, 1.72, 0.28, 0.68, 0.39, 0.12);
  part(avatar, hair, -0.26, 1.81, -0.29, 0.18, 0.19, 0.08);
  part(avatar, eyes, -0.16, 1.65, -0.319, 0.075, 0.085, 0.025);
  part(avatar, eyes, 0.16, 1.65, -0.319, 0.075, 0.085, 0.025);
  part(avatar, material('#ca8e6e'), 0, 1.49, -0.321, 0.16, 0.04, 0.025);
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  leftArm.position.set(-0.45, 1.27, 0);
  rightArm.position.set(0.45, 1.27, 0);
  avatar.add(leftArm, rightArm);
  for (const arm of [leftArm, rightArm]) {
    part(arm, shirt, 0, -0.12, 0, 0.23, 0.34, 0.32);
    part(arm, skin, 0, -0.4, 0, 0.23, 0.24, 0.31);
  }
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.19, 0.74, 0);
  rightLeg.position.set(0.19, 0.74, 0);
  avatar.add(leftLeg, rightLeg);
  for (const leg of [leftLeg, rightLeg]) {
    part(leg, pants, 0, -0.23, 0, 0.27, 0.48, 0.32);
    part(leg, boots, 0, -0.5, -0.045, 0.29, 0.16, 0.42);
  }
  const backpack = material('#9d6b3f');
  part(avatar, backpack, 0, 1.07, 0.29, 0.45, 0.49, 0.22);
  scene.add(avatar);
  const blobMaterial = new THREE.MeshBasicMaterial({ color: '#334d42', transparent: true, opacity: 0.22, depthWrite: false });
  materials.add(blobMaterial);
  const avatarShadow = mesh(new THREE.CircleGeometry(0.7, 24), blobMaterial);
  avatarShadow.rotation.x = -Math.PI / 2;
  scene.add(avatarShadow);
  const selectionMaterial = new THREE.MeshBasicMaterial({ color: '#fff7cc', transparent: true, opacity: 0.85, depthWrite: false });
  materials.add(selectionMaterial);
  const selection = mesh(new THREE.RingGeometry(0.82, 0.9, 32), selectionMaterial);
  selection.rotation.x = -Math.PI / 2;
  scene.add(selection);

  let scenery = new THREE.Group();
  let staticMaterials: THREE.Material[] = [];
  let obstacles: Obstacle[] = [];
  const crystalGeometry = new THREE.OctahedronGeometry(0.6, 0);
  geometries.add(crystalGeometry);
  const crystalMaterial = material('#96f4ee', { emissive: '#40bfc8', emissiveIntensity: 0.55, metalness: 0.15, roughness: 0.3 });
  const completedMaterial = material('#b4c6a9', { emissive: '#6f9d66', emissiveIntensity: 0.12 });
  const haloMaterial = new THREE.MeshBasicMaterial({ color: '#a1f2de', transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false });
  materials.add(haloMaterial);
  const haloGeometry = new THREE.RingGeometry(0.86, 1.02, 4);
  geometries.add(haloGeometry);
  let layout = getRegionLayout(0);
  const crystals = layout.challenges.map((position) => {
    const group = new THREE.Group();
    group.position.set(position.x, 0, position.z);
    const gem = mesh(crystalGeometry, crystalMaterial);
    gem.scale.set(0.78, 1.32, 0.78);
    gem.position.y = 1.35;
    const halo = mesh(haloGeometry, haloMaterial);
    halo.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
    halo.position.y = 0.04;
    group.add(gem, halo);
    scene.add(group);
    return { group, gem, halo };
  });
  const portal = new THREE.Group();
  const portalStone = material('#9ca9a5');
  const portalLight = material('#9caaa8', { emissive: '#61e4cf', emissiveIntensity: 0 });
  part(portal, portalStone, -1.32, 1.65, 0, 0.65, 3.3, 0.75);
  part(portal, portalStone, 1.32, 1.65, 0, 0.65, 3.3, 0.75);
  part(portal, portalStone, 0, 3.45, 0, 3.5, 0.65, 0.9);
  part(portal, portalLight, -0.92, 1.65, 0, 0.16, 2.8, 0.26);
  part(portal, portalLight, 0.92, 1.65, 0, 0.16, 2.8, 0.26);
  part(portal, portalLight, 0, 3.03, 0, 2, 0.16, 0.26);
  const portalVeilMaterial = new THREE.MeshBasicMaterial({ color: '#8ee5da', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  materials.add(portalVeilMaterial);
  const portalVeil = mesh(new THREE.PlaneGeometry(1.7, 2.7), portalVeilMaterial);
  portalVeil.position.y = 1.6;
  portalVeil.visible = false;
  portal.add(portalVeil);
  scene.add(portal);

  const sheep = new THREE.Group();
  sheep.name = 'secret-dancing-sheep';
  const wool = material('#fff4d5');
  part(sheep, wool, 0, 0.8, 0, 0.9, 0.7, 1.2);
  part(sheep, skin, 0, 0.9, 0.75, 0.5, 0.5, 0.5);
  for (const side of [-1, 1]) {
    part(sheep, eyes, side * 0.15, 1, 1.01, 0.07, 0.08, 0.03);
    for (const end of [-1, 1]) part(sheep, boots, side * 0.3, 0.25, end * 0.4, 0.18, 0.5, 0.18);
  }
  const mushroom = new THREE.Group();
  mushroom.name = 'secret-jumping-mushroom';
  part(mushroom, wool, 0, 0.45, 0, 0.45, 0.9, 0.45);
  const mushroomCap = material('#dc78b6');
  part(mushroom, mushroomCap, 0, 1, 0, 1.5, 0.35, 1.5);
  part(mushroom, mushroomCap, 0, 1.25, 0, 0.95, 0.25, 0.95);
  for (const side of [-1, 1]) part(mushroom, wool, side * 0.4, 1.19, 0.4, 0.22, 0.04, 0.22);
  const star = new THREE.Group();
  star.name = 'secret-confetti-star';
  const gold = material('#ffe68a', { emissive: '#e8b94f', emissiveIntensity: 0.4 });
  part(star, gold, 0, 0.85, 0, 0.4, 1.25, 0.4);
  part(star, gold, 0, 0.85, 0, 1.25, 0.4, 0.4);
  const confetti = new THREE.InstancedMesh(box, wool, 12);
  confetti.name = 'secret-confetti';
  const confettiColor = new THREE.Color();
  for (let i = 0; i < confetti.count; i++) confetti.setColorAt(i, confettiColor.setHSL(i / confetti.count, 0.8, 0.65));
  confetti.visible = false;
  confetti.frustumCulled = false;
  scene.add(sheep, mushroom, star, confetti);
  const secrets = [sheep, mushroom, star];
  const secretPaths: [number, number, number, number][] = [];
  const discoveredSecrets = new Uint8Array(REGIONS.length);
  const secretMessages = ['Bää! Du hittade fårets hemliga dans!', 'Boing! Svampen hoppar med dig!', 'En gömd stjärna! Konfetti för dig!'];
  const secretTimers = new Float32Array(3);
  const secretInside = new Uint8Array(3);
  let secretRegion = 0;

  function revealSecret(index: number) {
    secretTimers[index] = 3;
    if (!(discoveredSecrets[secretRegion] & (1 << index))) {
      discoveredSecrets[secretRegion] |= 1 << index;
      callbacks.onSecret?.(secretMessages[index]);
    }
  }

  function placeSecrets(region: number) {
    secretRegion = region;
    secretTimers.fill(0);
    secretInside.fill(0);
    secretPaths.length = 0;
    confetti.visible = false;
    const first = layout.paths[0];
    const length = Math.hypot(first[2] - first[0], first[3] - first[1]);
    const forwardX = (first[2] - first[0]) / length;
    const forwardZ = (first[3] - first[1]) / length;
    for (let i = 0; i < secrets.length; i++) {
      const forward = i === 0 ? 3 : i === 1 ? 4 : -2;
      const side = i === 0 ? -3 : 3;
      const sx = layout.spawn.x + forwardX * forward - forwardZ * side;
      const sz = layout.spawn.z + forwardZ * forward + forwardX * side;
      secrets[i].position.set(sx, 0, sz);
      secrets[i].rotation.set(0, 0, 0);
      secrets[i].scale.setScalar(1);
      secretPaths.push([layout.spawn.x, layout.spawn.z, sx, sz]);
    }
  }

  function animateSecrets(dt: number) {
    for (let i = 0; i < secrets.length; i++) {
      const object = secrets[i];
      const distance = Math.hypot(x - object.position.x, z - object.position.z);
      if (distance > 4) secretInside[i] = 0;
      if (i !== 1 && distance < 2.4 && !secretInside[i]) {
        secretInside[i] = 1;
        revealSecret(i);
      }
      secretTimers[i] = Math.max(0, secretTimers[i] - dt);
    }
    const dance = secretTimers[0] > 0 ? Math.sin((3 - secretTimers[0]) * Math.PI * 6) : 0;
    sheep.position.y = Math.abs(dance) * 0.45;
    sheep.rotation.z = dance * 0.18;
    const bounce = secretTimers[1] > 0 ? Math.sin((3 - secretTimers[1]) * Math.PI * 4) : 0;
    mushroom.position.y = Math.abs(bounce) * 0.8;
    mushroom.scale.set(1 + bounce * 0.12, 1 - bounce * 0.18, 1 + bounce * 0.12);
    const elapsed = 3 - secretTimers[2];
    star.rotation.y = secretTimers[2] > 0 ? elapsed * Math.PI * 2 : 0;
    star.position.y = secretTimers[2] > 0 ? Math.sin(elapsed / 3 * Math.PI) : 0;
    confetti.visible = secretTimers[2] > 0;
    if (confetti.visible) {
      for (let i = 0; i < confetti.count; i++) {
        const angle = i * Math.PI * 2 / confetti.count;
        const spread = elapsed * (0.65 + (i % 3) * 0.15);
        transform.position.set(star.position.x + Math.cos(angle) * spread,
          0.2 + Math.max(0, 1.4 + elapsed * (2.5 + (i % 3) * 0.3) - elapsed * elapsed * 1.1),
          star.position.z + Math.sin(angle) * spread);
        transform.rotation.set(elapsed * 3, angle, elapsed * 2);
        transform.scale.setScalar(0.13 * secretTimers[2] / 3);
        transform.updateMatrix();
        confetti.setMatrixAt(i, transform.matrix);
      }
      confetti.instanceMatrix.needsUpdate = true;
      transform.rotation.set(0, 0, 0);
    }
  }

  const keys = new Set<string>();
  const solved = new Set<string>();
  let unlocked = false;
  let paused = false;
  let disposed = false;
  let inputX = 0;
  let inputZ = 0;
  let nearby: string | null = null;
  let x = layout.spawn.x;
  let z = layout.spawn.z;
  let jumpHeight = 0;
  let jumpVelocity = 0;
  let cameraX = x;
  let cameraZ = z;
  let cameraMarginX = 13;
  let cameraMarginZ = 13 * Math.hypot(40, 26) / 40;
  const panBoundsX: PanBounds = { min: 0, max: 0, hardMin: 0, hardMax: 0 };
  const panBoundsZ: PanBounds = { min: 0, max: 0, hardMin: 0, hardMax: 0 };
  let worldPerPixelX = 1;
  let worldPerPixelZ = 1;
  let panned = false;
  let panTargetX = x;
  let panTargetZ = z;
  const approached = new Set<string>();
  let time = 0;
  let lastTime = 0;
  let frames = 0;
  let lastMove = -1;
  let raf = 0;
  const route: Point[] = [];
  let routeIndex = 0;
  const gridStep = 0.7;
  let gridSize = 0;
  let gridStartX = 0;
  let gridStartZ = 0;
  let navigation = new Uint8Array(0);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const transform = new THREE.Object3D();

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const victory = new THREE.InstancedMesh(box, material('#ffffff'), 64);
  victory.name = 'answer-victory-confetti';
  victory.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  victory.frustumCulled = false;
  victory.visible = false;
  scene.add(victory);
  const victoryVelocity = new Float32Array(64 * 3);
  const victoryColor = new THREE.Color();
  let victoryElapsed = 0;
  let victoryDuration = 0;
  let victoryLevel = false;
  let victoryX = 0;
  let victoryZ = 0;

  function clearVictory() {
    victoryDuration = 0;
    victory.visible = false;
    leftArm.rotation.z = rightArm.rotation.z = 0;
    avatar.position.y = 0.14 + jumpHeight;
  }

  function celebrate(level: boolean) {
    clearVictory();
    if (paused || disposed || reducedMotion.matches) return;
    victoryLevel = level;
    victoryElapsed = 0;
    victoryDuration = level ? 4 : 2;
    victoryX = x;
    victoryZ = z;
    victory.count = level ? 64 : 24;
    for (let i = 0; i < victory.count; i++) {
      const angle = i * 2.399963229728653 + secretRegion * 0.6;
      const speed = (level ? 1.1 : 0.8) + (i % 5) * 0.24;
      victoryVelocity[i * 3] = Math.cos(angle) * speed;
      victoryVelocity[i * 3 + 1] = (level ? 5 : 3.2) + (i % 4) * 0.3;
      victoryVelocity[i * 3 + 2] = Math.sin(angle) * speed;
      victory.setColorAt(i, victoryColor.setHSL((secretRegion / REGIONS.length + (i % 4) * 0.16) % 1, 0.85, 0.65));
    }
    if (victory.instanceColor) victory.instanceColor.needsUpdate = true;
    animateVictory(0);
    requestFrame();
  }

  function animateVictory(dt: number) {
    if (!victoryDuration) return;
    victoryElapsed += dt;
    if (reducedMotion.matches || victoryElapsed >= victoryDuration) { clearVictory(); return; }
    victory.visible = true;
    const gesture = Math.sin(Math.min(1, victoryElapsed / 0.9) * Math.PI);
    leftArm.rotation.z = -gesture * 2.4;
    rightArm.rotation.z = gesture * 2.4;
    // A visual hop only: physical jumping and collision remain player-controlled.
    if (jumpHeight === 0 && jumpVelocity === 0) avatar.position.y += gesture * 0.28;
    for (let i = 0; i < victory.count; i++) {
      const secondWave = victoryLevel && i >= 32;
      const age = victoryElapsed - (secondWave ? 1.3 : 0);
      const lifetime = victoryLevel ? 2.7 : 2;
      const active = age >= 0 && age < lifetime;
      const t = Math.max(0, age);
      const side = victoryLevel ? (secondWave ? 0.65 : -0.65) : 0;
      transform.position.set(victoryX + side + victoryVelocity[i * 3] * t,
        Math.max(0.18, 1 + victoryVelocity[i * 3 + 1] * t - 2.8 * t * t),
        victoryZ + victoryVelocity[i * 3 + 2] * t);
      transform.rotation.set(t * 3 + i, t * 2, t * 4);
      const size = active ? 0.16 * Math.min(1, (lifetime - age) * 2) : 0;
      transform.scale.set(size, size * (secretRegion % 2 ? 0.45 : 1), size);
      transform.updateMatrix();
      victory.setMatrixAt(i, transform.matrix);
    }
    victory.instanceMatrix.needsUpdate = true;
    transform.rotation.set(0, 0, 0);
  }

  function walkable(px: number, pz: number) {
    if (!isTerrainWalkable(layout, px, pz)) return false;
    for (let i = 0; i < obstacles.length; i++) {
      const obstacle = obstacles[i];
      if (Math.abs(px - obstacle.x) < obstacle.hx + 0.35 && Math.abs(pz - obstacle.z) < obstacle.hz + 0.35) return false;
    }
    return true;
  }

  function nearChallenge(activate = false) {
    let next: string | null = null;
    let nearest = 2.5;
    for (const position of layout.challenges) {
      const distance = Math.hypot(x - position.x, z - position.z);
      if (distance > 3.5) approached.delete(position.id);
      if (!solved.has(position.id) && distance < nearest) { nearest = distance; next = position.id; }
    }
    const portalDistance = Math.hypot(x - layout.portal.x, z - layout.portal.z);
    if (portalDistance > 3.5) approached.delete('portal');
    if (unlocked && portalDistance < nearest) next = 'portal';
    if (next !== nearby) {
      nearby = next;
      callbacks.onNearChallenge?.(next);
    }
    if (activate && next && !approached.has(next)) {
      approached.add(next);
      route.length = 0;
      callbacks.onInteract(next);
    }
  }

  function updatePanBounds() {
    const padX = 1.1 + 24 * worldPerPixelX;
    const padZ = 1.1 + 24 * worldPerPixelZ;
    const halfDepth = camera.top * GROUND_SCALE;
    setPanBounds(panBoundsX, x - camera.right + padX, x + camera.right - padX,
      layout.bounds.minX + cameraMarginX, layout.bounds.maxX - cameraMarginX, 42 * worldPerPixelX);
    // Reserve room above the feet for the whole avatar, including a jump/victory hop.
    setPanBounds(panBoundsZ, z - halfDepth + padZ, z + halfDepth - padZ - 4.4 * 26 / 40,
      layout.bounds.minZ + cameraMarginZ, layout.bounds.maxZ - cameraMarginZ, 42 * worldPerPixelZ);
  }

  function updateAvatar(dt = 0) {
    avatar.position.set(x, 0.14 + jumpHeight, z);
    avatarShadow.position.set(x, 0.13, z);
    avatarShadow.scale.setScalar(1 - Math.min(jumpHeight * 0.14, 0.35));
    blobMaterial.opacity = 0.22 - Math.min(jumpHeight * 0.045, 0.1);
    selection.position.set(x, 0.145, z);
    updatePanBounds();
    if (!dragging && dt > 0) {
      const targetX = Math.max(panBoundsX.min, Math.min(panBoundsX.max, panned ? panTargetX : x));
      const targetZ = Math.max(panBoundsZ.min, Math.min(panBoundsZ.max, panned ? panTargetZ : z));
      const blend = reducedMotion.matches ? 1 : 1 - Math.exp(-12 * dt);
      cameraX += (targetX - cameraX) * blend;
      cameraZ += (targetZ - cameraZ) * blend;
    }
    cameraX = Math.max(panBoundsX.hardMin, Math.min(panBoundsX.hardMax, cameraX));
    cameraZ = Math.max(panBoundsZ.hardMin, Math.min(panBoundsZ.hardMax, cameraZ));
    camera.position.set(cameraX, 40, cameraZ + 26);
    camera.lookAt(cameraX, 0, cameraZ);
  }

  function generateRegion(region: number) {
    scene.remove(scenery);
    scenery.traverse((object) => { if (object instanceof THREE.InstancedMesh) object.dispose(); });
    for (const mat of staticMaterials) { mat.dispose(); materials.delete(mat); }
    staticMaterials = [];
    scenery = new THREE.Group();
    obstacles = [];
    placeSecrets(region);
    const theme = THEMES[region];
    renderer.setClearColor(theme.sky);
    hemisphere.groundColor.set(theme.earth);
    const batches = new Map<string, number[]>();
    let seed = 13471 + region * 179;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      return (seed >>> 0) / 4294967296;
    };
    const block = (color: string, bx: number, by: number, bz: number, sx: number, sy: number, sz: number) => {
      let batch = batches.get(color);
      if (!batch) { batch = []; batches.set(color, batch); }
      batch.push(bx, by, bz, sx, sy, sz);
    };
    const bounds = layout.bounds;
    for (let gx = bounds.minX; gx < bounds.maxX; gx++) {
      for (let gz = bounds.minZ; gz < bounds.maxZ; gz++) {
        const bx = gx + 0.5;
        const bz = gz + 0.5;
        const edge = gx === bounds.minX || gx === bounds.maxX - 1 || gz === bounds.minZ || gz === bounds.maxZ - 1;
        const depth = edge ? 1.15 + random() * 0.5 : 1.7;
        block(theme.earth, bx, -depth / 2 - 0.25, bz, 1, depth, 1);
        if (layout.water.some((water) => containsPoint(water, bx, bz))) {
          block(theme.water, bx, -0.17, bz, 1, 0.25, 1);
          if (random() > 0.88) block(region === 10 ? '#ffd178' : '#c1ece6', bx, -0.036, bz, 0.5, 0.015, 0.06);
          continue;
        }
        block(theme.grass[Math.floor(random() * theme.grass.length)], bx, -0.15, bz, 1, 0.3, 1);
        if (layout.paths.some((segment) => distanceToPath(bx, bz, segment) < 1.15)) {
          block(theme.path, bx, 0.015, bz, 1, 0.035, 1);
          if (random() > 0.85) block(theme.earth, bx + 0.24, 0.039, bz - 0.2, 0.13, 0.016, 0.12);
        } else if (random() > 0.975) {
          if (region >= 10 && region <= 12) {
            block(theme.stone, bx, 0.08, bz, 0.32, 0.16, 0.24);
          } else {
            block(theme.leaf[1], bx, 0.14, bz, 0.08, 0.28, 0.08);
            block(region === 5 ? '#f8faf2' : '#f6e5a0', bx, 0.31, bz, 0.22, 0.11, 0.22);
          }
        }
      }
    }
    for (const bridge of layout.bridges) {
      const width = bridge.maxX - bridge.minX;
      const depth = bridge.maxZ - bridge.minZ;
      const horizontal = width > depth;
      const length = horizontal ? width : depth;
      const count = Math.ceil(length / 0.45);
      const cx = (bridge.minX + bridge.maxX) / 2;
      const cz = (bridge.minZ + bridge.maxZ) / 2;
      for (let plank = 0; plank < count; plank++) {
        const offset = -length / 2 + (plank + 0.5) * length / count;
        block(region >= 10 ? theme.stone : '#c79559', cx + (horizontal ? offset : 0), 0.085, cz + (horizontal ? 0 : offset),
          horizontal ? length / count - 0.025 : width, 0.17, horizontal ? depth : length / count - 0.025);
      }
      for (const side of [-1, 1]) {
        for (let post = 0; post <= Math.ceil(length / 2); post++) {
          const offset = -length / 2 + post * length / Math.ceil(length / 2);
          block(region >= 10 ? theme.trunk : '#ab7947', cx + (horizontal ? offset : side * width / 2), 0.48,
            cz + (horizontal ? side * depth / 2 : offset), 0.18, 0.96, 0.18);
        }
      }
    }
    const clear = (bx: number, bz: number, radius: number) => {
      if (!containsPoint(bounds, bx, bz, -radius - 1)) return false;
      if (layout.water.some((water) => containsPoint(water, bx, bz, radius + 0.6))) return false;
      if (layout.bridges.some((bridge) => containsPoint(bridge, bx, bz, radius + 0.6))) return false;
      if (layout.paths.some((segment) => distanceToPath(bx, bz, segment) < radius + 1.65)) return false;
      if (layout.challenges.some((p) => Math.hypot(bx - p.x, bz - p.z) < radius + 2.4)) return false;
      if (Math.hypot(bx - layout.portal.x, bz - layout.portal.z) < radius + 2.6) return false;
      if (Math.hypot(bx - layout.spawn.x, bz - layout.spawn.z) < radius + 2.4) return false;
      if (secretPaths.some((segment) => distanceToPath(bx, bz, segment) < radius + 2.4)) return false;
      if (Math.abs(bx - layout.cottage.x) < radius + 3.5 && Math.abs(bz - layout.cottage.z - 1) < radius + 4) return false;
      return !obstacles.some((p) => Math.abs(bx - p.x) < p.hx + radius + 0.5 && Math.abs(bz - p.z) < p.hz + radius + 0.5);
    };
    const regionalLandmark = (bx: number, bz: number) => {
      if (region === 8) {
        block(theme.stone, bx, 0.2, bz, 4, 0.4, 3.4);
        block('#fff0d4', bx, 1.65, bz, 1.8, 2.9, 1.8);
        block(theme.leaf[2], bx, 1.8, bz, 1.9, 0.45, 1.9);
        block(theme.water, bx, 3.35, bz, 1.2, 0.65, 1.2);
        block(theme.path, bx, 3.8, bz, 2.3, 0.25, 2.3);
        for (const side of [-1, 1]) {
          block(theme.leaf[2], bx + side * 1.5, 0.7, bz, 0.3, 1.1, 0.3);
          block(theme.leaf[2], bx + side * 1.5, 0.8, bz, 0.8, 0.25, 0.3);
        }
      } else if (region === 9) {
        for (let tier = 0; tier < 4; tier++) {
          block(theme.stone, bx, 0.35 + tier * 0.7, bz, 4 - tier * 0.7, 0.7, 3.4 - tier * 0.6);
          block(theme.leaf[1], bx - 1.5 + tier * 0.25, 0.72 + tier * 0.7, bz - 0.9, 0.45, 0.09, 0.6);
        }
        block(theme.path, bx, 3.1, bz, 1.3, 0.65, 1);
        block(theme.earth, bx, 3.05, bz + 0.51, 0.6, 0.6, 0.04);
        for (let step = 0; step < 5; step++) {
          block(theme.path, bx, 0.15 + step * 0.33, bz + 1.55 - step * 0.22, 0.65, 0.3, 0.3);
        }
      } else if (region === 10) {
        for (let tier = 0; tier < 4; tier++) {
          block(theme.stone, bx, 0.35 + tier * 0.7, bz, 4 - tier * 0.6, 0.7, 3.4 - tier * 0.5);
        }
        block(theme.water, bx, 2.82, bz, 1.55, 0.08, 1.25);
        for (const side of [-1, 1]) {
          block(theme.earth, bx + side * 0.95, 2.95, bz, 0.35, 0.35, 1.55);
          block(theme.earth, bx, 2.95, bz + side * 0.7, 1.7, 0.35, 0.3);
        }
      } else if (region === 11) {
        block(theme.stone, bx, 1.25, bz, 3.8, 2.5, 3.2);
        block(theme.trunk, bx, 2.65, bz, 4, 0.3, 3.4);
        for (const side of [-1, 1]) {
          block(theme.leaf[0], bx + side, 1.6, bz + 1.61, 0.8, 0.65, 0.04);
          block(theme.trunk, bx + side, 3.45, bz, 0.14, 1.4, 0.14);
          block(theme.leaf[2], bx + side, 4.2, bz, 0.4, 0.25, 0.4);
        }
        block(theme.leaf[0], bx, 0.8, bz + 1.62, 0.7, 1.6, 0.06);
        block(theme.trunk, bx, 2, bz - 1.62, 2.4, 0.35, 0.08);
      } else if (region === 12) {
        block(theme.trunk, bx, 0.2, bz, 4, 0.4, 3.4);
        for (let tier = 0; tier < 5; tier++) {
          const span = Math.sqrt(1 - (tier / 5) ** 2);
          block(tier === 1 ? theme.water : theme.stone, bx, 0.6 + tier * 0.42, bz,
            3.8 * span, 0.44, 3.2 * span);
        }
        block(theme.trunk, bx, 0.8, bz + 1.56, 1, 1.25, 0.2);
        block(theme.leaf[2], bx, 2.8, bz, 0.12, 0.8, 0.12);
        block(theme.water, bx + 0.35, 3.1, bz, 0.7, 0.4, 0.08);
      } else if (region === 13) {
        block(theme.stone, bx, 1.1, bz, 3.8, 2.2, 3.2);
        block(theme.trunk, bx, 0.9, bz + 1.61, 0.9, 1.8, 0.04);
        for (const side of [-1, 1]) for (const end of [-1, 1]) {
          const tx = bx + side * 1.4;
          const tz = bz + end * 1.05;
          block(theme.stone, tx, 1.8, tz, 1.15, 3.6, 1.15);
          const roofColor = theme.leaf[(side + end + 4) % 3];
          for (let tier = 0; tier < 3; tier++) {
            block(roofColor, tx, 3.7 + tier * 0.3, tz, 1.2 - tier * 0.35, 0.3, 1.2 - tier * 0.35);
          }
          block(theme.path, tx, 4.65, tz, 0.08, 0.6, 0.08);
          block(roofColor, tx + 0.22, 4.82, tz, 0.45, 0.24, 0.05);
        }
        for (let merlon = 0; merlon < 5; merlon++) {
          block(theme.stone, bx - 1.6 + merlon * 0.8, 2.45, bz + 1.4, 0.4, 0.5, 0.4);
        }
      }
    };
    for (let landmark = 0; landmark < 24; landmark++) {
      const bx = bounds.minX + 5 + random() * (bounds.maxX - bounds.minX - 10);
      const bz = bounds.minZ + 5 + random() * (bounds.maxZ - bounds.minZ - 10);
      if (!clear(bx, bz, 2.6)) continue;
      const height = 2.5 + region * 0.25;
      if (region >= 8) {
        regionalLandmark(bx, bz);
      } else if (region === 3) {
        for (let tier = 0; tier < 4; tier++) block(theme.stone, bx, 0.5 + tier, bz, 4 - tier * 0.85, 1, 4 - tier * 0.85);
      } else if (region === 7) {
        for (const side of [-1, 1]) block('#eee6c9', bx + side * 1.4, 2, bz, 0.7, 4, 0.7);
        block(theme.stone, bx, 4.15, bz, 3.8, 0.6, 1);
      } else if (region === 4 || region === 5) {
        block(region === 5 ? '#bce6ed' : '#cbb1ef', bx, height / 2, bz, 1.1, height, 1.1);
        block(theme.stone, bx + 1.1, height / 3, bz + 0.6, 0.8, height * 0.66, 0.8);
      } else {
        block(theme.stone, bx, height / 2, bz, 1.8, height, 1.8);
        block(region === 6 ? '#eaa294' : theme.leaf[1], bx, height, bz, 2.6, 0.5, 2.6);
      }
      obstacles.push({ x: bx, z: bz, hx: 2, hz: 2 });
    }
    for (let index = 0; index < 850; index++) {
      const bx = Math.round((bounds.minX + random() * (bounds.maxX - bounds.minX)) * 2) / 2;
      const bz = Math.round((bounds.minZ + random() * (bounds.maxZ - bounds.minZ)) * 2) / 2;
      if (!clear(bx, bz, 1.05)) continue;
      const height = 1.7 + random() * 1.1;
      obstacles.push({ x: bx, z: bz, hx: region >= 8 ? 1 : 0.43, hz: region >= 8 ? 1 : 0.43 });
      if (region === 8) {
        if (index % 3 === 0) {
          block(theme.leaf[2], bx, 0.65, bz, 0.28, 1.3, 0.28);
          for (const side of [-1, 1]) {
            block(theme.leaf[2], bx + side * 0.45, 0.7, bz, 0.8, 0.22, 0.24);
            block(theme.leaf[2], bx + side * 0.75, 1, bz, 0.22, 0.7, 0.24);
          }
        } else {
          block(theme.trunk, bx, height / 2, bz, 0.38, height, 0.38);
          block(theme.leaf[0], bx, height, bz, 2.6, 0.2, 0.65);
          block(theme.leaf[1], bx, height + 0.16, bz, 0.65, 0.2, 2.6);
          block(theme.earth, bx + 0.2, height - 0.25, bz, 0.4, 0.4, 0.4);
        }
      } else if (region === 9) {
        block(theme.trunk, bx, height / 2, bz, 0.6, height, 0.6);
        block(theme.leaf[0], bx, height + 0.2, bz, 2.6, 0.7, 2.6);
        block(theme.leaf[1], bx, height + 0.8, bz, 1.7, 0.6, 1.7);
        for (const side of [-1, 1]) block(theme.leaf[2], bx + side, height * 0.6, bz + 0.6, 0.12, height, 0.12);
      } else if (region === 10) {
        block(theme.earth, bx, height / 2, bz, 0.9, height, 0.9);
        block(theme.stone, bx + 0.6, height * 0.3, bz + 0.4, 0.7, height * 0.6, 0.7);
        block(theme.leaf[0], bx, height + 0.04, bz, 0.75, 0.08, 0.75);
      } else if (region === 11) {
        block(theme.trunk, bx, 0.35, bz, 1.8, 0.7, 1.8);
        block(theme.stone, bx, 1.3, bz, 0.7, 1.6, 0.7);
        block(theme.leaf[0], bx, 2.1, bz, 1.7, 0.35, 0.6);
        block(theme.leaf[2], bx, 2.6, bz, 0.12, 0.7, 0.12);
      } else if (region === 12) {
        block(theme.earth, bx, 0.025, bz, 1.8, 0.05, 1.8);
        for (const side of [-1, 1]) {
          block(theme.stone, bx + side * 0.9, 0.2, bz, 0.3, 0.4, 1.8);
          block(theme.stone, bx, 0.2, bz + side * 0.9, 1.8, 0.4, 0.3);
        }
      } else if (region === 13) {
        block(theme.stone, bx, 0.3, bz, 1.6, 0.6, 1.6);
        block(theme.trunk, bx, height / 2 + 0.5, bz, 0.16, height, 0.16);
        for (let stripe = 0; stripe < 3; stripe++) {
          block(theme.leaf[stripe], bx + 0.5, height + 0.35 - stripe * 0.24, bz, 1, 0.24, 0.08);
        }
      } else if (region === 3) {
        block(theme.leaf[0], bx, 1.3, bz, 0.65, 2.6, 0.65);
        block(theme.leaf[1], bx + 0.65, 1.4, bz, 0.7, 0.45, 0.45);
        block(theme.leaf[1], bx + 0.95, 1.8, bz, 0.4, 1.1, 0.45);
        block(theme.leaf[2], bx - 0.6, 0.95, bz, 0.8, 0.4, 0.4);
      } else if (region === 4) {
        block(theme.leaf[0], bx, height / 2, bz, 0.7, height, 0.7);
        block(theme.leaf[1], bx + 0.65, height * 0.35, bz, 0.6, height * 0.7, 0.6);
        block(theme.leaf[2], bx - 0.6, height * 0.2, bz + 0.3, 0.5, height * 0.4, 0.5);
      } else {
        block(theme.trunk, bx, height / 2, bz, 0.48, height, 0.48);
        if (region === 1) {
          block('#777b67', bx + 0.25, height * 0.45, bz, 0.02, 0.15, 0.42);
          block('#777b67', bx, height * 0.73, bz + 0.25, 0.3, 0.12, 0.02);
        }
        const crown = region === 6 ? 2.8 : 2.5;
        block(theme.leaf[0], bx, height + 0.3, bz, crown, 0.9, crown);
        block(theme.leaf[1], bx - 0.25, height + 0.95, bz + 0.1, crown - 0.5, 0.6, crown - 0.5);
        if (region !== 6) block(theme.leaf[2], bx + 0.28, height + 1.38, bz - 0.1, crown - 1.2, 0.38, crown - 1.2);
        else {
          block('#fff0d6', bx - 0.65, height + 1.27, bz - 0.4, 0.45, 0.045, 0.5);
          block('#fff0d6', bx + 0.5, height + 1.27, bz + 0.5, 0.4, 0.045, 0.35);
        }
      }
    }
    for (let index = 0; index < 260; index++) {
      const bx = bounds.minX + random() * (bounds.maxX - bounds.minX);
      const bz = bounds.minZ + random() * (bounds.maxZ - bounds.minZ);
      if (!clear(bx, bz, 0.5)) continue;
      const size = 0.4 + random() * 0.65;
      if (index < 110 || (region >= 10 && region <= 12)) {
        block(theme.stone, bx, size * 0.3, bz, size, size * 0.6, size * 0.8);
        block(theme.stone, bx + 0.18, size * 0.64, bz - 0.08, size * 0.6, size * 0.25, size * 0.55);
        obstacles.push({ x: bx, z: bz, hx: size / 2, hz: size * 0.4 });
      } else {
        for (let petal = 0; petal < 3; petal++) {
          const fx = bx + petal * 0.27;
          const fz = bz + (petal % 2) * 0.25;
          block(region === 8 ? theme.leaf[2] : '#6e9950', fx, 0.17, fz, 0.06, 0.34, 0.06);
          block(region >= 8 ? theme.leaf[index % 3] : index % 2 ? '#f4c575' : '#e8a9b9', fx, 0.37, fz, 0.22, 0.14, 0.22);
          block(region >= 8 ? theme.path : '#fff0b7', fx, 0.45, fz, 0.1, 0.03, 0.1);
        }
      }
    }
    const { x: cottageX, z: cottageZ } = layout.cottage;
    if (region >= 8) {
      regionalLandmark(cottageX, cottageZ);
    } else {
      block('#e8d6a8', cottageX, 1.15, cottageZ, 3.6, 2.3, 3);
      block('#9c714e', cottageX, 0.15, cottageZ, 4, 0.3, 3.4);
      for (let roof = 0; roof < 4; roof++) block(region === 5 ? '#e5eeeb' : '#aa6d50', cottageX, 2.42 + roof * 0.3, cottageZ, 4.4 - roof * 0.95, 0.35, 3.8);
      block('#8d6546', cottageX, 0.9, cottageZ + 1.51, 0.8, 1.8, 0.04);
      block('#eed38b', cottageX + 0.25, 0.9, cottageZ + 1.55, 0.09, 0.09, 0.05);
      for (const wx of [cottageX - 1.15, cottageX + 1.15]) {
        block('#faf0d2', wx, 1.45, cottageZ + 1.53, 0.72, 0.78, 0.06);
        block('#92bec2', wx, 1.45, cottageZ + 1.58, 0.51, 0.56, 0.06);
        block('#faf0d2', wx, 1.45, cottageZ + 1.63, 0.07, 0.58, 0.03);
      }
      block('#a58a72', cottageX + 1.1, 3.2, cottageZ - 0.75, 0.55, 1.3, 0.55);
      for (let fence = 0; fence < 6; fence++) {
        const fx = cottageX - 2.5 + fence;
        block('#b79564', fx, 0.52, cottageZ + 4, 0.16, 1.05, 0.16);
        if (fence < 5) for (const fy of [0.35, 0.75]) block('#c6a774', fx + 0.5, fy, cottageZ + 4, 1, 0.12, 0.12);
      }
      for (let crop = 0; crop < 6; crop++) {
        block(theme.earth, cottageX - 1.8 + crop * 0.65, 0.04, cottageZ + 2.8, 0.45, 0.08, 1);
        block('#82a250', cottageX - 1.8 + crop * 0.65, 0.25, cottageZ + 2.8, 0.35, 0.35, 0.7);
      }
    }
    obstacles.push({ x: cottageX, z: cottageZ, hx: 2, hz: 1.7 });
    for (const position of layout.challenges) {
      block(theme.stone, position.x, 0.16, position.z, 1.2, 0.32, 1.2);
      block('#eee4c9', position.x, 0.38, position.z, 0.86, 0.14, 0.86);
      for (const offset of [-0.75, 0.75]) block(theme.path, position.x + offset, 0.035, position.z + 0.9, 0.4, 0.07, 0.4);
    }
    block(theme.stone, layout.portal.x, 0.12, layout.portal.z, 3.8, 0.24, 2);
    for (let animal = 0; animal < 90; animal++) {
      const bx = bounds.minX + random() * (bounds.maxX - bounds.minX);
      const bz = bounds.minZ + random() * (bounds.maxZ - bounds.minZ);
      if (!clear(bx, bz, 1)) continue;
      if (region === 11 || region === 12) {
        block(theme.stone, bx, 0.6, bz, 1, 0.5, 1.3);
        block(theme.water, bx, 1, bz, 0.6, 0.4, 0.7);
        block(theme.leaf[2], bx, 1.5, bz, 0.09, 0.7, 0.09);
        for (const side of [-1, 1]) for (const end of [-1, 1]) {
          block(theme.trunk, bx + side * 0.6, 0.3, bz + end * 0.43, 0.3, 0.6, 0.4);
        }
      } else if (region === 8 || region === 10) {
        block(theme.leaf[2], bx, 0.3, bz, 0.8, 0.4, 0.6);
        for (const side of [-1, 1]) {
          block(theme.trunk, bx + side * 0.2, 0.56, bz + 0.25, 0.1, 0.18, 0.1);
          for (const end of [-1, 1]) block(theme.leaf[2], bx + side * 0.6, 0.15, bz + end * 0.3, 0.6, 0.15, 0.13);
        }
      } else if (region === 9) {
        block(theme.leaf[0], bx, 0.35, bz, 0.5, 0.7, 0.6);
        block(theme.leaf[2], bx, 0.75, bz + 0.2, 0.4, 0.4, 0.4);
        block(theme.path, bx, 0.7, bz + 0.45, 0.2, 0.15, 0.25);
        block(theme.water, bx, 0.23, bz - 0.5, 0.3, 0.15, 0.7);
      } else if (animal % 4 !== 0) {
        block('#f5f0d9', bx, 0.75, bz, 0.9, 0.7, 1.3);
        block('#c3b39a', bx, 0.8, bz + 0.76, 0.48, 0.5, 0.5);
        block('#434e48', bx - 0.15, 0.91, bz + 1.02, 0.07, 0.08, 0.03);
        block('#434e48', bx + 0.15, 0.91, bz + 1.02, 0.07, 0.08, 0.03);
        for (const lx of [-0.3, 0.3]) for (const lz of [-0.42, 0.42]) block('#807766', bx + lx, 0.22, bz + lz, 0.18, 0.44, 0.18);
      } else {
        block('#fff4d5', bx, 0.43, bz, 0.48, 0.5, 0.6);
        block('#fff4d5', bx, 0.78, bz + 0.2, 0.32, 0.4, 0.32);
        block('#db795c', bx, 1, bz + 0.22, 0.12, 0.15, 0.19);
        block('#e3ab4f', bx, 0.76, bz + 0.43, 0.16, 0.12, 0.15);
        for (const lx of [-0.13, 0.13]) block('#dca449', bx + lx, 0.13, bz, 0.07, 0.25, 0.07);
      }
    }
    for (const [color, data] of batches) {
      const mat = material(color, region === 10 && (color === theme.water || color === '#ffd178')
        ? { emissive: color, emissiveIntensity: 0.35 } : {});
      staticMaterials.push(mat);
      const instances = new THREE.InstancedMesh(box, mat, data.length / 6);
      for (let index = 0; index < data.length; index += 6) {
        transform.position.set(data[index], data[index + 1], data[index + 2]);
        transform.scale.set(data[index + 3], data[index + 4], data[index + 5]);
        transform.updateMatrix();
        instances.setMatrixAt(index / 6, transform.matrix);
      }
      instances.castShadow = true;
      instances.receiveShadow = true;
      instances.instanceMatrix.needsUpdate = true;
      instances.computeBoundingSphere();
      scenery.add(instances);
    }
    scene.add(scenery);
    gridSize = Math.ceil(Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / gridStep);
    gridStartX = bounds.minX + gridStep;
    gridStartZ = bounds.minZ + gridStep;
    navigation = new Uint8Array(gridSize * gridSize);
    for (let row = 0; row < gridSize; row++) for (let column = 0; column < gridSize; column++) {
      navigation[row * gridSize + column] = walkable(gridStartX + column * gridStep, gridStartZ + row * gridStep) ? 1 : 0;
    }
    renderer.shadowMap.needsUpdate = true;
  }

  function straightPath(ax: number, az: number, bx: number, bz: number) {
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2));
    for (let step = 1; step <= steps; step++) if (!walkable(ax + (bx - ax) * step / steps, az + (bz - az) * step / steps)) return false;
    return true;
  }

  function navigateTo(targetX: number, targetZ: number) {
    route.length = 0;
    routeIndex = 0;
    const nearestCell = (px: number, pz: number) => {
      let best = -1;
      let bestDistance = Infinity;
      for (let index = 0; index < navigation.length; index++) {
        if (!navigation[index]) continue;
        const dx = gridStartX + (index % gridSize) * gridStep - px;
        const dz = gridStartZ + Math.floor(index / gridSize) * gridStep - pz;
        const distance = dx * dx + dz * dz;
        if (distance < bestDistance) { bestDistance = distance; best = index; }
      }
      return best;
    };
    const start = nearestCell(x, z);
    const goal = nearestCell(targetX, targetZ);
    if (start < 0 || goal < 0) return;
    const previous = new Int32Array(navigation.length).fill(-1);
    const queue = new Int32Array(navigation.length);
    let head = 0;
    let tail = 1;
    queue[0] = start;
    previous[start] = start;
    while (head < tail && previous[goal] < 0) {
      const current = queue[head++];
      const column = current % gridSize;
      const row = Math.floor(current / gridSize);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dz) || column + dx < 0 || column + dx >= gridSize || row + dz < 0 || row + dz >= gridSize) continue;
        const next = current + dz * gridSize + dx;
        if (!navigation[next] || previous[next] >= 0) continue;
        if (dx && dz && (!navigation[current + dx] || !navigation[current + dz * gridSize])) continue;
        if (!straightPath(gridStartX + column * gridStep, gridStartZ + row * gridStep, gridStartX + (column + dx) * gridStep, gridStartZ + (row + dz) * gridStep)) continue;
        previous[next] = current;
        queue[tail++] = next;
      }
    }
    if (previous[goal] < 0) return;
    const reverse: Point[] = [];
    for (let current = goal; current !== start; current = previous[current]) reverse.push({ x: gridStartX + (current % gridSize) * gridStep, z: gridStartZ + Math.floor(current / gridSize) * gridStep });
    reverse.push({ x: gridStartX + (start % gridSize) * gridStep, z: gridStartZ + Math.floor(start / gridSize) * gridStep });
    reverse.reverse();
    let anchorX = x;
    let anchorZ = z;
    for (let index = 0; index < reverse.length;) {
      let next = index;
      while (next + 1 < reverse.length && straightPath(anchorX, anchorZ, reverse[next + 1].x, reverse[next + 1].z)) next++;
      route.push(reverse[next]);
      anchorX = reverse[next].x;
      anchorZ = reverse[next].z;
      index = next + 1;
    }
    if (straightPath(anchorX, anchorZ, targetX, targetZ)) route.push({ x: targetX, z: targetZ });
    requestFrame();
  }

  function jump() {
    if (paused || disposed || jumpHeight > 0 || jumpVelocity > 0) return;
    followCamera();
    jumpVelocity = 7.2;
    if (Math.hypot(x - mushroom.position.x, z - mushroom.position.z) < 2.8) revealSecret(1);
    requestFrame();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.target instanceof HTMLElement && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || (event.target.tagName === 'BUTTON' && event.code === 'Space'))) return;
    if (!['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) return;
    if (paused) return;
    event.preventDefault();
    if (event.code === 'Space') { if (!event.repeat) jump(); return; }
    keys.add(event.code);
    followCamera();
    route.length = 0;
    requestFrame();
  }
  function onKeyUp(event: KeyboardEvent) { keys.delete(event.code); }
  let gesturePointer = -1;
  let gestureX = 0;
  let gestureY = 0;
  let gestureStarted = 0;
  let dragging = false;
  let dragCameraX = 0;
  let dragCameraZ = 0;
  function cancelGesture() {
    const pointerId = gesturePointer;
    gesturePointer = -1;
    if (dragging) {
      panTargetX = Math.max(panBoundsX.min, Math.min(panBoundsX.max, cameraX));
      panTargetZ = Math.max(panBoundsZ.min, Math.min(panBoundsZ.max, cameraZ));
    }
    dragging = false;
    if (pointerId !== -1 && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
  }
  function followCamera() { cancelGesture(); panned = false; }
  function clearInput() { keys.clear(); inputX = 0; inputZ = 0; route.length = 0; followCamera(); }
  function onPointerDown(event: PointerEvent) {
    if (paused || event.button !== 0 || event.defaultPrevented) return;
    if (event.pointerType === 'mouse') { navigatePointer(event); return; }
    if (!event.isPrimary || gesturePointer !== -1) { cancelGesture(); return; }
    gesturePointer = event.pointerId;
    gestureX = event.clientX;
    gestureY = event.clientY;
    gestureStarted = event.timeStamp;
    dragCameraX = cameraX;
    dragCameraZ = cameraZ;
    route.length = 0;
    canvas.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: PointerEvent) {
    if (event.pointerId !== gesturePointer) return;
    const dx = event.clientX - gestureX;
    const dy = event.clientY - gestureY;
    if (!dragging && Math.hypot(dx, dy) <= 10) return;
    dragging = true;
    panned = true;
    updatePanBounds();
    cameraX = rubberPan(dragCameraX - dx * worldPerPixelX, panBoundsX);
    cameraZ = rubberPan(dragCameraZ - dy * worldPerPixelZ, panBoundsZ);
    updateAvatar();
    requestFrame();
  }
  function onPointerUp(event: PointerEvent) {
    if (event.pointerId !== gesturePointer) return;
    const tapped = !dragging && !paused && event.timeStamp - gestureStarted <= 500 &&
      Math.hypot(event.clientX - gestureX, event.clientY - gestureY) <= 10;
    cancelGesture();
    if (tapped) navigatePointer(event);
    else requestFrame();
  }
  function onPointerCancel(event: PointerEvent) {
    if (event.pointerId === gesturePointer) { cancelGesture(); requestFrame(); }
  }
  function navigatePointer(event: PointerEvent) {
    canvas.focus({ preventScroll: true });
    const bounds = canvas.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    if (!raycaster.ray.intersectPlane(groundPlane, hit)) return;
    let targetX = hit.x;
    let targetZ = hit.z;
    // Project raised targets too, so clicking the gem or gate works like clicking its base.
    let bestDistance = 35;
    for (let index = 0; index <= layout.challenges.length; index++) {
      const isPortal = index === layout.challenges.length;
      const target = isPortal ? layout.portal : layout.challenges[index];
      if (isPortal ? !unlocked : solved.has(layout.challenges[index].id)) continue;
      projected.set(target.x, isPortal ? 1.8 : 1.4, target.z).project(camera);
      const distance = Math.hypot((projected.x - pointer.x) * bounds.width / 2, (projected.y - pointer.y) * bounds.height / 2);
      if (distance < bestDistance) {
        bestDistance = distance;
        targetX = target.x;
        targetZ = target.z;
      }
    }
    navigateTo(targetX, targetZ);
    followCamera();
  }

  function frame(now: number) {
    raf = 0;
    if (disposed || document.hidden) return;
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0;
    lastTime = now;
    if (!paused) {
      time += dt;
      const horizontal = inputX + Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
      const vertical = inputZ + Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
      let dx = horizontal;
      let dz = vertical;
      let distance = Math.hypot(dx, dz);
      let step = 6.6 * dt;
      if (distance > 0.05) route.length = 0;
      else if (routeIndex < route.length) {
        const target = route[routeIndex];
        dx = target.x - x;
        dz = target.z - z;
        distance = Math.hypot(dx, dz);
        if (distance < 0.08) { routeIndex++; distance = 0; }
        else step = Math.min(step, distance);
      }
      let moving = false;
      if (distance > 0.05) {
        dx /= distance;
        dz /= distance;
        const nextX = x + dx * step;
        const nextZ = z + dz * step;
        if (walkable(nextX, z)) { moving ||= Math.abs(nextX - x) > 0.0001; x = nextX; }
        if (walkable(x, nextZ)) { moving ||= Math.abs(nextZ - z) > 0.0001; z = nextZ; }
        const targetAngle = Math.atan2(-dx, -dz);
        avatar.rotation.y += Math.atan2(Math.sin(targetAngle - avatar.rotation.y), Math.cos(targetAngle - avatar.rotation.y)) * Math.min(1, dt * 14);
      }
      const swing = moving ? Math.sin(time * 13) * 0.46 : 0;
      leftArm.rotation.x = swing;
      rightArm.rotation.x = -swing;
      leftLeg.rotation.x = -swing;
      rightLeg.rotation.x = swing;
      if (jumpHeight > 0 || jumpVelocity > 0) {
        jumpHeight += jumpVelocity * dt - 10 * dt * dt;
        jumpVelocity -= 20 * dt;
        if (jumpHeight <= 0 && jumpVelocity < 0) { jumpHeight = 0; jumpVelocity = 0; }
      }
      updateAvatar(dt);
      if (moving && jumpHeight === 0) avatar.position.y += Math.abs(Math.sin(time * 13)) * 0.055;
      if (moving && now - lastMove > 100) { lastMove = now; callbacks.onMove?.(x, z); }
      for (let index = 0; index < crystals.length; index++) {
        const crystal = crystals[index];
        if (!solved.has(layout.challenges[index].id)) {
          crystal.gem.position.y = 1.4 + Math.sin(time * 1.8 + index) * 0.13;
          crystal.gem.rotation.y = time * 0.45 + index;
        }
      }
      if (unlocked) portalVeilMaterial.opacity = 0.3 + Math.sin(time * 2) * 0.08;
      animateSecrets(dt);
      animateVictory(dt);
    }
    if (!paused) nearChallenge(true);
    renderer.info.reset();
    renderer.render(scene, camera);
    callbacks.onRender?.(renderer);
    frames++;
    if (!paused) requestFrame();
  }
  function requestFrame() { if (!disposed && !raf && !document.hidden) raf = requestAnimationFrame(frame); }
  function resize() {
    cancelGesture();
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const aspect = width / height;
    const verticalSpan = Math.min(
      Math.max(26, 18 / aspect),
      (layout.bounds.maxX - layout.bounds.minX - 0.2) / aspect,
      (layout.bounds.maxZ - layout.bounds.minZ - 0.2) * 40 / Math.hypot(40, 26),
    );
    camera.left = -verticalSpan * aspect / 2;
    camera.right = verticalSpan * aspect / 2;
    camera.top = verticalSpan / 2;
    camera.bottom = -verticalSpan / 2;
    cameraMarginX = camera.right + 0.05;
    cameraMarginZ = camera.top * Math.hypot(40, 26) / 40 + 0.05;
    worldPerPixelX = (camera.right - camera.left) / width;
    worldPerPixelZ = (camera.top - camera.bottom) * GROUND_SCALE / height;
    camera.updateProjectionMatrix();
    updateAvatar();
    renderer.setSize(width, height, false);
    requestFrame();
  }
  function onVisibilityChange() {
    lastTime = 0;
    if (document.hidden) { clearInput(); if (raf) cancelAnimationFrame(raf); raf = 0; }
    else requestFrame();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', onVisibilityChange);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('lostpointercapture', onPointerCancel);

  function setSolved(ids: string[]) {
    solved.clear();
    for (const id of ids) solved.add(id);
    unlocked = layout.challenges.every((position) => solved.has(position.id));
    for (let index = 0; index < crystals.length; index++) {
      const complete = solved.has(layout.challenges[index].id);
      crystals[index].gem.material = complete ? completedMaterial : crystalMaterial;
      crystals[index].halo.visible = !complete;
      if (complete) { crystals[index].gem.position.y = 1.05; crystals[index].gem.rotation.y = Math.PI / 4; }
    }
    portalLight.color.set(unlocked ? '#9aefcf' : '#9caaa8');
    portalLight.emissiveIntensity = unlocked ? 0.8 : 0;
    portalVeil.visible = unlocked;
    nearChallenge();
    requestFrame();
  }

  function setRegion(index: number) {
    const region = Math.max(0, Math.min(REGIONS.length - 1, Math.floor(Number.isFinite(index) ? index : 0)));
    clearInput();
    clearVictory();
    solved.clear();
    layout = getRegionLayout(region);
    x = layout.spawn.x;
    z = layout.spawn.z;
    cameraX = x;
    cameraZ = z;
    jumpHeight = 0;
    jumpVelocity = 0;
    approached.clear();
    for (let i = 0; i < crystals.length; i++) crystals[i].group.position.set(layout.challenges[i].x, 0, layout.challenges[i].z);
    portal.position.set(layout.portal.x, 0, layout.portal.z);
    avatar.rotation.y = -0.5;
    if (nearby !== null) { nearby = null; callbacks.onNearChallenge?.(null); }
    generateRegion(region);
    setSolved([]);
    resize();
    callbacks.onMove?.(x, z);
    requestFrame();
  }
  setRegion(0);
  resize();

  return {
    setRegion,
    setAvatar(skinId) {
      const colors = (REGIONS.find(region => region.skin === skinId) ?? REGIONS[0]).skinColors;
      shirt.color.set(colors[0]);
      pants.color.set(colors[1]);
      hair.color.set(colors[2]);
      requestFrame();
    },
    setSolved,
    celebrate,
    setPaused(value) {
      paused = value;
      clearInput();
      lastTime = 0;
      if (paused) {
        clearVictory();
        leftArm.rotation.x = rightArm.rotation.x = leftLeg.rotation.x = rightLeg.rotation.x = 0;
      }
      requestFrame();
    },
    setInput(horizontal, vertical) {
      if (paused) return;
      if (horizontal || vertical) followCamera();
      inputX = Number.isFinite(horizontal) ? Math.max(-1, Math.min(1, horizontal)) : 0;
      inputZ = Number.isFinite(vertical) ? Math.max(-1, Math.min(1, vertical)) : 0;
      requestFrame();
    },
    jump,
    requestRender: requestFrame,
    getSnapshot() { return { x, z, y: jumpHeight, cameraX, cameraZ, frames, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInput);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('lostpointercapture', onPointerCancel);
      scenery.traverse((object) => { if (object instanceof THREE.InstancedMesh) object.dispose(); });
      confetti.dispose();
      victory.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const mat of materials) mat.dispose();
      sunlight.shadow.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
