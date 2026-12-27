import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { City, GRID } from './city.js';
import { installPlaces } from './places.js';
import { Car, CAR_TYPES, CAR_COLORS, resolveCarCollisions, setVehicleNight, trafficColor } from './vehicles.js';
import { Humanoid, Ped, OUTFITS, randomCivilOutfit, makeCivilianRoute } from './characters.js';
import { FXManager, MarkerSystem } from './effects.js';
import { AudioManager } from './audio.js';
import { getWeaponGeo, weaponMaterial } from './weapons.js';
import { makeRng, createGlowTexture } from './textures.js';

/* ------------------------------------------------------------------ */
/* DOM                                                                 */
/* ------------------------------------------------------------------ */
const $ = (id) => document.getElementById(id);
const els = {
  hud: $('hud'), menu: $('menu'), pause: $('pause'), controlsModal: $('controlsModal'), loader: $('loader'),
  touch: $('touch'), fade: $('fade'), fadeKicker: $('fadeKicker'), fadeTitle: $('fadeTitle'), fadeSub: $('fadeSub'),
  banner: $('banner'), bannerKicker: $('bannerKicker'), bannerTitle: $('bannerTitle'), bannerSub: $('bannerSub'),
  missionTag: $('missionTag'), missionTitle: $('missionTitle'), missionObjective: $('missionObjective'),
  missionProgress: $('missionProgress'), missionProgressText: $('missionProgressText'), missionProgressValue: $('missionProgressValue'),
  missionProgressBar: $('missionProgressBar'), wantedStars: $('wantedStars'), clock: $('clock'), money: $('money'),
  weaponCard: $('weaponCard'), weaponName: $('weaponName'), ammoCurrent: $('ammoCurrent'), scope: $('scope'),
  tWeapon: $('tWeapon'), tPhone: $('tPhone'), tCam: $('tCam'), phone: $('phone'), phoneView: $('phoneView'), phoneClock: $('phoneClock'),
  phoneFoot: $('phoneFoot'), phoneClose: $('phoneClose'),
  ammoReserve: $('ammoReserve'), reloadLabel: $('reloadLabel'), weaponAmmoRow: document.querySelector('.weapon-ammo'),
  minimap: $('minimap'), zoneName: $('zoneName'), healthBar: $('healthBar'), armorBar: $('armorBar'),
  healthNum: $('healthNum'), armorNum: $('armorNum'), vehicleHud: $('vehicleHud'), speedNum: $('speedNum'),
  speedBar: $('speedBar'), vehicleName: $('vehicleName'), vehicleHealthBar: $('vehicleHealthBar'), radioStation: $('radioStation'),
  crosshair: $('crosshair'), hitmarker: $('hitmarker'), prompt: $('prompt'), promptKey: $('promptKey'), promptText: $('promptText'),
  holdBarWrap: $('holdBarWrap'), holdBar: $('holdBar'), toasts: $('toasts'), controlsHint: $('controlsHint'), lockHint: $('lockHint'),
  joy: $('joy'), joyKnob: $('joyKnob'), tFire: $('tFire'), tEnter: $('tEnter'), tSprint: $('tSprint'), tJump: $('tJump'),
  tReload: $('tReload'), tGas: $('tGas'), tBrake: $('tBrake'), tHand: $('tHand'),
  btnContinue: $('btnContinue'), btnNew: $('btnNew'), btnQuality: $('btnQuality'), qualityLabel: $('qualityLabel'),
  qualitySub: $('qualitySub'), btnControlsMain: $('btnControlsMain'), saveInfo: $('saveInfo'), continueInfo: $('continueInfo'),
  pauseMoney: $('pauseMoney'), pauseMission: $('pauseMission'), pauseWanted: $('pauseWanted'), btnResume: $('btnResume'),
  btnRestartMission: $('btnRestartMission'), btnPauseControls: $('btnPauseControls'), btnPauseQuality: $('btnPauseQuality'),
  pauseQualityLabel: $('pauseQualityLabel'), btnMenu: $('btnMenu'), btnCloseControls: $('btnCloseControls'),
  vignette: $('vignette'), loaderText: $('loaderText'),
  evadeWrap: $('evadeWrap'), evadeBar: $('evadeBar'), reloadBar: $('reloadBar'),
  shop: $('shop'), shopKicker: $('shopKicker'), shopTitle: $('shopTitle'), shopSub: $('shopSub'), shopCash: $('shopCash'),
  shopBody: $('shopBody'), shopResult: $('shopResult'), shopClose: $('shopClose'),
  cheatCode: $('cheatCode'), cheatApply: $('cheatApply'), cheatMsg: $('cheatMsg'), cheatBadge: $('cheatBadge'),
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad2 = (n) => String(n).padStart(2, '0');
const formatMoney = (n) => '$' + Math.round(n).toLocaleString('fr-FR');
const isTouch = window.matchMedia('(pointer: coarse)').matches;

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
function setText(el, text) {
  if (el && el._novaText !== text) { el._novaText = text; el.textContent = text; }
}
function setWidth(el, pct) {
  const v = (Math.round(pct * 10) / 10) + '%';
  if (el && el._novaW !== v) { el._novaW = v; el.style.width = v; }
}

/* ------------------------------------------------------------------ */
/* Renderer, scene, world                                              */
/* ------------------------------------------------------------------ */
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(40, 70, 40);
scene.add(camera);

const world = new City(scene, renderer);
const places = installPlaces(world);
const fx = new FXManager(scene);
fx.setFlashLight(world.fxLights[1]); // les explosions réutilisent une lumière de la ville
const markers = new MarkerSystem(scene);
const audio = new AudioManager();

// cible de rendu avec anticrénelage matériel (MSAA 2x) : contours lisses sans escaliers de pixels, deux fois plus léger que 4x
const msaaTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { samples: 2, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, msaaTarget);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.34, 0.55, 0.84);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Étalonnage « film » style GTA : ombres froides, hautes lumières chaudes, contraste,
// vignette, grain léger et flou radial de vitesse (quand on roule vite).
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uBlur: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uBlur;
    varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main() {
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      float r2 = dot(c, c);
      vec3 base = texture2D(tDiffuse, uv).rgb;
      vec3 col = base;
      if (uBlur > 0.004) {
        float amt = uBlur * 0.085 * smoothstep(0.015, 0.45, r2);
        col = vec3(0.0);
        float wsum = 0.0;
        for (int i = 0; i < 6; i++) {
          float t = float(i) / 5.0;
          float w = 1.0 - t * 0.55;
          col += texture2D(tDiffuse, uv - c * amt * t).rgb * w;
          wsum += w;
        }
        col /= wsum;
      }
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col += vec3(-0.014, 0.002, 0.030) * (1.0 - smoothstep(0.0, 0.46, luma));
      col += vec3(0.036, 0.016, -0.018) * smoothstep(0.46, 1.0, luma);
      col = mix(vec3(luma), col, 1.12);
      col = (col - 0.42) * 1.07 + 0.42;
      float vig = smoothstep(0.32, 0.92, length(c * vec2(1.08, 1.0)));
      col *= mix(1.0, 0.8, vig);
      float g = hash(uv * vec2(1920.0, 1080.0) + fract(uTime) * 97.0) - 0.5;
      col += g * 0.007;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};
const gradePass = new ShaderPass(GradeShader);
composer.addPass(gradePass);

/* ------------------------------------------------------------------ */
/* Persistent state                                                    */
/* ------------------------------------------------------------------ */
const SAVE_KEY = 'novacity-save-v1';
// Appareil modeste (peu de mémoire ou peu de cœurs) : on démarre directement en mode fluide.
const LOW_END = (typeof navigator !== 'undefined') && (((navigator.deviceMemory || 8) <= 4) || ((navigator.hardwareConcurrency || 8) <= 4));
function clampInt(v, a, b) { v = Number.isFinite(v) ? Math.round(v) : a; return Math.max(a, Math.min(b, v)); }
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { save: { money: 500, missionIndex: 0, quality: LOW_END ? 'perf' : 'high', outfit: 'player', custom: null, bank: 0, stocks: null, collectibles: [] }, stored: false };
    const d = JSON.parse(raw);
    return {
      save: {
        money: Number.isFinite(+d.money) ? Math.max(0, +d.money) : 500,
        missionIndex: clampInt(+d.missionIndex, 0, 4),
        quality: d.quality === 'perf' ? 'perf' : 'high',
        outfit: typeof d.outfit === 'string' ? d.outfit : 'player',
        custom: (d.custom && typeof d.custom === 'object') ? d.custom : null,
        bank: Number.isFinite(+d.bank) ? Math.max(0, Math.round(+d.bank)) : 0,
        stocks: (d.stocks && typeof d.stocks === 'object') ? d.stocks : null,
        collectibles: Array.isArray(d.collectibles) ? d.collectibles.filter((n) => Number.isInteger(n) && n >= 0 && n < 40) : [],
      },
      stored: true,
    };
  } catch (e) {
    return { save: { money: 500, missionIndex: 0, quality: LOW_END ? 'perf' : 'high', outfit: 'player', custom: null, bank: 0, stocks: null, collectibles: [] }, stored: false };
  }
}
const loadedSave = loadSave();
const save = loadedSave.save;
let hasProgress = loadedSave.stored && (save.missionIndex > 0 || save.money > 500);
let money = save.money;
let missionIndex = save.missionIndex;
let quality = save.quality;
function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* stockage indisponible */ }
}
function contractLabel(idx) {
  return idx >= 4 ? 'Mode libre' : `Contrat ${pad2(idx + 1)} / 04`;
}

// mode: menu | playing | paused | transition
let mode = 'menu';
let gameClock = 0;
let transitionTimer = 0;
let transitionCallback = null;
let transitionDone = false;
let bannerTimeout = null;
let missionCooldown = 0;
let missionCooldownAnnounce = true;
let toastSeq = 0;

/* ------------------------------------------------------------------ */
/* Weapons & player resources                                          */
/* ------------------------------------------------------------------ */
const WEAPONS = [
  { id: 'pistol', name: 'Pistolet 9 mm', icon: '✦', mag: 12, dmg: 34, rate: 0.22, auto: false, spread: 0.011, pellets: 1, range: 95, reload: 1.05, kick: 0.016, hip: 1.0, zoom: 8, sound: 'pistol' },
  { id: 'magnum', name: 'Revolver .44', icon: '✧', mag: 6, dmg: 82, rate: 0.62, auto: false, spread: 0.018, pellets: 1, range: 110, reload: 1.7, kick: 0.055, hip: 1.2, zoom: 10, sound: 'magnum', falloff: 0.25 },
  { id: 'smg', name: 'SMG Vector', icon: '⌁', mag: 30, dmg: 17, rate: 0.075, auto: true, spread: 0.024, pellets: 1, range: 78, reload: 1.35, kick: 0.008, hip: 1.0, zoom: 6, sound: 'smg', falloff: 0.45 },
  { id: 'shotgun', name: 'Fusil à pompe', icon: '✹', mag: 6, dmg: 13, rate: 0.72, auto: false, spread: 0.062, pellets: 9, range: 34, reload: 1.95, kick: 0.048, hip: 1.0, zoom: 8, sound: 'shotgun', falloff: 1.3 },
  { id: 'rifle', name: "Carabine d'assaut", icon: '➤', mag: 30, dmg: 29, rate: 0.095, auto: true, spread: 0.016, pellets: 1, range: 150, reload: 1.55, kick: 0.015, hip: 2.2, zoom: 13, sound: 'rifle', falloff: 0.3 },
  { id: 'sniper', name: 'Fusil de précision', icon: '✜', mag: 5, dmg: 190, rate: 1.3, auto: false, spread: 0.0016, pellets: 1, range: 320, reload: 2.4, kick: 0.075, hip: 7.0, zoom: 34, sound: 'sniper', falloff: 0 },
];
const START_AMMO = [12, 6, 30, 6, 30, 5];
const START_RESERVE = [72, 36, 150, 36, 150, 25];
let ammo = START_AMMO.slice();
let reserve = START_RESERVE.slice();
const recoilReturn = { pitch: 0, yaw: 0 };
let reload = null;
let fireCooldown = 0;
let aimTimer = 0;
let recoilLock = 0;
let hitmarkerTimer = 0;
let emptyCooldown = 0;
let switchCooldown = 0;

const SPAWN = { x: 33, z: 318.2, heading: Math.PI, yaw: Math.PI };
const player = {
  pos: new THREE.Vector3(SPAWN.x, world.surfaceHeight(SPAWN.x, SPAWN.z), SPAWN.z),
  heading: SPAWN.heading, vx: 0, vz: 0, vy: 0, jumpY: 0, onGround: true, speed: 0,
  health: 100, armor: 50, maxHealth: 100, maxArmor: 100, weapon: 0,
  lastDamageTime: -100, throttleInput: 0, handbrake: false, aim: false,
};
let lookYaw = SPAWN.yaw;
let lookPitch = 0.14;
let zoomCur = 0;
let smoothFov = 62;
const camPos = new THREE.Vector3();
const tmpLook = new THREE.Vector3(), tmpTarget = new THREE.Vector3(), tmpDesired = new THREE.Vector3();
let menuT = 0;
let shake = 0;

// Tenues du joueur : classiques + tenue de soldat (passe inaperçu à Fort Nova).
const MILITARY_OUTFIT = {
  skin: 0xd6a37e, nose: 0xbb8763, hair: 0x2a2118, jacket: 0x4f5c3c, sleeve: 0x4f5c3c, shirt: 0x3b4630, accent: 0x8a8f4a,
  pants: 0x3f4a34, shoes: 0x1f221c, gloves: 0x2f3528, belt: 0x23281c, vest: 0x38422c, collar: 0x38422c,
  hat: { color: 0x4f5c3c, accent: 0x2c3524 }, wide: 1.02,
};
const OUTFIT_SETS = {
  player: OUTFITS.player, business: OUTFITS.business, worker: OUTFITS.worker, jogger: OUTFITS.jogger,
  tourist: OUTFITS.tourist, shopper: OUTFITS.shopper, medic: OUTFITS.medic, punk: OUTFITS.punk, soldat: MILITARY_OUTFIT,
};
let playerOutfitId = OUTFIT_SETS[save.outfit] ? save.outfit : 'player';
let playerCustom = {
  hair: (save.custom && save.custom.hair != null) ? save.custom.hair : null,
  hat: (save.custom && save.custom.hat) || 'base',
  sunglasses: !!(save.custom && save.custom.sunglasses),
};
function currentPlayerOutfit() {
  const base = { ...(OUTFIT_SETS[playerOutfitId] || OUTFITS.player) };
  if (playerCustom.hair != null) base.hair = playerCustom.hair;
  if (playerCustom.hat === 'none') { base.hat = null; base.beanie = null; base.beanieCuff = null; }
  else if (playerCustom.hat === 'cap') { base.hat = { color: 0x2f3f55, accent: 0xe8e2d2 }; base.beanie = null; base.beanieCuff = null; }
  else if (playerCustom.hat === 'beanie') { base.hat = null; base.beanie = 0x7b3030; base.beanieCuff = 0x5a2222; }
  if (playerCustom.sunglasses) base.sunglasses = true;
  return base;
}
function rebuildPlayerHuman(outfit) {
  scene.remove(playerHuman.root);
  playerHuman.dispose();
  playerHuman = new Humanoid({ ...outfit, gun: true, scale: 1.0, lit: true });
  playerHuman.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  playerHuman.root.position.set(player.pos.x, player.pos.y + player.jumpY, player.pos.z);
  playerHuman.root.rotation.y = player.heading;
  scene.add(playerHuman.root);
  playerHuman.setWeapon(WEAPONS[player.weapon].id);
  syncPlayerVisibility();
}
let playerHuman = new Humanoid({ ...currentPlayerOutfit(), gun: true, scale: 1.0, lit: true });
playerHuman.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
playerHuman.root.position.copy(player.pos);
playerHuman.root.rotation.y = player.heading;
playerHuman.setGunVisible(true);
scene.add(playerHuman.root);

const playerLight = new THREE.SpotLight(0xfff0d2, 0, 70, 0.5, 0.6, 1.4);
scene.add(playerLight);
scene.add(playerLight.target);

/* Arme vue à la première personne : modèle 3D affiché devant la caméra. */
const FP_GUN_POSES = {
  pistol: { x: 0.165, y: -0.175, z: -0.36 },
  magnum: { x: 0.165, y: -0.185, z: -0.34 },
  smg: { x: 0.15, y: -0.19, z: -0.30 },
  shotgun: { x: 0.14, y: -0.20, z: -0.26 },
  rifle: { x: 0.14, y: -0.20, z: -0.26 },
  sniper: { x: 0.13, y: -0.21, z: -0.24 },
};
const fpGunGeos = {};
function getFpGunGeo(id) {
  if (!fpGunGeos[id]) {
    // Géométrie d'origine : canon vers -Y, haut vers +Z. On la tourne : canon vers -Z (devant la caméra), haut vers +Y.
    const g = getWeaponGeo(id).clone();
    g.rotateX(-Math.PI / 2); g.rotateY(Math.PI);
    fpGunGeos[id] = g;
  }
  return fpGunGeos[id];
}
const fpGunMat = weaponMaterial.clone();
fpGunMat.roughness = 0.42; fpGunMat.metalness = 0.58;
const fpGun = new THREE.Group();
const fpGunMesh = new THREE.Mesh(getFpGunGeo(WEAPONS[player.weapon].id), fpGunMat);
fpGunMesh.frustumCulled = false;
fpGun.add(fpGunMesh);
fpGun.visible = false;
camera.add(fpGun);
const fpGunState = { id: WEAPONS[player.weapon].id, kick: 0 };
// Petite lumière solidaire de la caméra : l'arme reste lisible même à l'ombre.
const fpGunLight = new THREE.PointLight(0xfff1dc, 2.2, 1.8, 2);
fpGunLight.position.set(0.12, 0.22, -0.08);
fpGunLight.visible = false;
camera.add(fpGunLight);
function syncFpGun() {
  const id = WEAPONS[player.weapon].id;
  if (fpGunState.id !== id) { fpGunState.id = id; fpGunMesh.geometry = getFpGunGeo(id); }
}
function updateFpGun(dt) {
  const w = WEAPONS[player.weapon];
  syncFpGun();
  const scoped = document.body.classList.contains('scoped');
  const show = mode === 'playing' && !currentCar && footCamMode === 1 && !phoneOpen && !shopOpen && !scoped && player.health > 0;
  fpGun.visible = show;
  fpGunLight.visible = show;
  if (!show) return;
  const p = FP_GUN_POSES[w.id] || FP_GUN_POSES.pistol;
  const spd = clamp(player.speed / 5.2, 0, 1.4);
  const bobX = Math.sin(footBob) * 0.012 * spd;
  const bobY = Math.abs(Math.cos(footBob)) * 0.013 * spd;
  const aim = zoomCur;
  fpGunState.kick = Math.max(0, fpGunState.kick - dt * 8);
  const kick = Math.sin(fpGunState.kick * Math.PI * 0.5);
  const dipK = reload ? Math.sin(clamp(1 - reload.t / reload.total, 0, 1) * Math.PI) : 0;
  const slide = clamp(switchCooldown / 0.25, 0, 1);
  fpGun.position.set(
    p.x * (1 - aim * 0.78) + bobX,
    p.y + aim * 0.085 - bobY - dipK * 0.15 - slide * 0.22 + kick * 0.012,
    p.z + kick * (0.025 + w.kick * 0.5)
  );
  fpGun.rotation.set(
    kick * (0.08 + w.kick * 4.0) - dipK * 0.5,
    (1 - aim * 0.6) * 0.055,
    -dipK * 0.5
  );
}

/* ------------------------------------------------------------------ */
/* Quality, labels, helpers                                            */
/* ------------------------------------------------------------------ */
const QUALITY_TEXT = {
  high: { label: 'Qualité : Élevée', sub: 'Bloom, ombres douces, météo complète, lampes dynamiques' },
  perf: { label: 'Qualité : Fluide', sub: 'Sans bloom, ombres rapides, résolution adaptative' },
};
let useBloom = true;
let renderScale = 1;          // résolution adaptative : 0.5 à 1
let manualPixelRatio = null;  // réglage manuel (tests)
let govAcc = 0, govN = 0, govGoodMs = 0, govSkipUntil = 0, autoFluidNoted = false;
const basePixelRatio = () => Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.5 : 1.25);
function applyRenderSize() {
  const pr = manualPixelRatio ?? basePixelRatio() * renderScale;
  renderer.setPixelRatio(pr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setPixelRatio(pr);
  composer.setSize(window.innerWidth, window.innerHeight);
}
function applyQuality(q, persist = true) {
  quality = q === 'perf' ? 'perf' : 'high';
  useBloom = quality === 'high';
  manualPixelRatio = null;
  renderer.shadowMap.type = useBloom ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  renderer.shadowMap.needsUpdate = true;
  world.setQuality(useBloom);
  bloomPass.enabled = useBloom;
  bloomPass.strength = 0.34;
  renderScale = 1;
  applyRenderSize();
  govAcc = 0; govN = 0; govGoodMs = 0; govSkipUntil = performance.now() + 1200;
  const qt = QUALITY_TEXT[quality];
  setText(els.qualityLabel, qt.label);
  setText(els.qualitySub, qt.sub);
  setText(els.pauseQualityLabel, qt.label);
  if (persist) { save.quality = quality; writeSave(); }
}
function pulseClass(el, cls, ms = 450) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}
function toast(message, kind = 'info', duration = 3500) {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  els.toasts.appendChild(el);
  while (els.toasts.children.length > 4) els.toasts.removeChild(els.toasts.firstChild);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 320);
  }, duration);
}
function showBanner(kicker, title, sub, style = '', duration = 2800) {
  clearTimeout(bannerTimeout);
  setText(els.bannerKicker, kicker);
  setText(els.bannerTitle, title);
  setText(els.bannerSub, sub);
  els.banner.className = `banner ${style}`;
  void els.banner.offsetWidth;
  els.banner.classList.add('show');
  bannerTimeout = setTimeout(() => els.banner.classList.remove('show'), duration);
}
function showLockHint(message, autoHide = 7000) {
  if (isTouch) return;
  els.lockHint.textContent = message;
  els.lockHint.classList.remove('hidden');
  clearTimeout(showLockHint._t);
  showLockHint._t = setTimeout(() => els.lockHint.classList.add('hidden'), autoHide);
}
function hideLockHint() { clearTimeout(showLockHint._t); els.lockHint.classList.add('hidden'); }

/* ------------------------------------------------------------------ */
/* Camera helpers                                                      */
/* ------------------------------------------------------------------ */
function rayBoxT(ox, oy, oz, dx, dy, dz, c) {
  let tmin = 0, tmax = 1;
  if (Math.abs(dx) < 1e-7) { if (ox < c.minX || ox > c.maxX) return Infinity; }
  else { const inv = 1 / dx; let t1 = (c.minX - ox) * inv, t2 = (c.maxX - ox) * inv; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return Infinity; }
  if (Math.abs(dy) < 1e-7) { if (oy < c.minY || oy > c.maxY) return Infinity; }
  else { const inv = 1 / dy; let t1 = (c.minY - oy) * inv, t2 = (c.maxY - oy) * inv; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return Infinity; }
  if (Math.abs(dz) < 1e-7) { if (oz < c.minZ || oz > c.maxZ) return Infinity; }
  else { const inv = 1 / dz; let t1 = (c.minZ - oz) * inv, t2 = (c.maxZ - oz) * inv; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return Infinity; }
  return tmin;
}
function cameraRayFraction(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  let best = 1;
  for (const c of world.colliders) {
    const t = rayBoxT(from.x, from.y, from.z, dx, dy, dz, c);
    if (t > 0.001 && t < best) best = t;
  }
  return best;
}
function computeLookDir(yaw, pitch, out) {
  const cp = Math.cos(pitch);
  return out.set(Math.sin(yaw) * cp, -Math.sin(pitch), Math.cos(yaw) * cp);
}
function applyShakeToCamera(dt, look, yaw) {
  if (shake > 0.001) {
    const s = shake;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s * 0.7;
    camera.position.z += (Math.random() - 0.5) * s;
    camera.rotation.z += (Math.random() - 0.5) * s * 0.02;
    shake *= Math.exp(-dt * 7);
  }
  void look; void yaw;
}
function updateMenuCamera(dt) {
  menuT += dt;
  const t = menuT * 0.026;
  const r = 238;
  camera.position.set(20 + Math.cos(t) * r, 58 + Math.sin(t * 0.6) * 9, 20 + Math.sin(t) * r);
  tmpTarget.set(Math.sin(t * 0.5) * 28, 27 + Math.sin(t * 0.8) * 6, 0);
  camera.lookAt(tmpTarget);
  if (Math.abs(camera.fov - 54) > 0.01) { camera.fov = 54; camera.updateProjectionMatrix(); }
}
function updateOnFootCamera(dt) {
  const aimingMouse = mouse.right;
  zoomCur += ((aimingMouse ? 1 : 0) - zoomCur) * (1 - Math.exp(-dt * (aimingMouse ? 12 : 16)));
  // Zoom différent pour chaque arme (la lunette du fusil de précision zoome fort).
  const zoomAmt = WEAPONS[player.weapon].zoom || 10;
  const look = computeLookDir(lookYaw, lookPitch, tmpLook);
  let fovTarget;
  if (footCamMode === 1) {
    // Vue première personne : caméra à la place des yeux du personnage.
    footBob += dt * (1.5 + player.speed * 2.2);
    const bobY = Math.sin(footBob) * 0.022 * clamp(player.speed / 4, 0, 1);
    const cx = player.pos.x;
    const cy = player.pos.y + player.jumpY + 1.62 + bobY;
    const cz = player.pos.z;
    camPos.set(cx, cy, cz);
    camera.position.copy(camPos);
    camera.lookAt(cx + look.x * 10, cy + look.y * 10, cz + look.z * 10);
    fovTarget = 72 - zoomCur * zoomAmt;
  } else {
    // Vue troisième personne : caméra placée derrière l'épaule.
    const dist = 5.0 - zoomCur * (zoomAmt > 20 ? 3.2 : 2.1);
    const rx = -Math.cos(lookYaw), rz = Math.sin(lookYaw);
    const target = tmpTarget.set(player.pos.x + rx * 0.55, player.pos.y + 1.55 + player.jumpY, player.pos.z + rz * 0.55);
    const desired = tmpDesired.copy(target).addScaledVector(look, -dist);
    const frac = cameraRayFraction(target, desired);
    const f = frac < 1 ? Math.max(0.1, frac - 0.06) : 1;
    let cx = target.x + (desired.x - target.x) * f;
    let cy = target.y + (desired.y - target.y) * f;
    let cz = target.z + (desired.z - target.z) * f;
    const minY = world.surfaceHeight(cx, cz) + 0.35;
    if (cy < minY) cy = minY;
    const k = 1 - Math.exp(-dt * 20);
    camPos.x += (cx - camPos.x) * k; camPos.y += (cy - camPos.y) * k; camPos.z += (cz - camPos.z) * k;
    camera.position.copy(camPos);
    camera.lookAt(camPos.x + look.x * 10, camPos.y + look.y * 10, camPos.z + look.z * 10);
    fovTarget = 62 - zoomCur * zoomAmt;
  }
  smoothFov += (fovTarget - smoothFov) * (1 - Math.exp(-dt * 9));
  if (Math.abs(camera.fov - smoothFov) > 0.02) { camera.fov = smoothFov; camera.updateProjectionMatrix(); }
  applyShakeToCamera(dt, look, lookYaw);
  updateFpGun(dt);
}
function cockpitEye(car, out) {
  const T = car.type;
  const fxw = Math.sin(car.heading), fzw = Math.cos(car.heading);
  const lx = Math.cos(car.heading), lz = -Math.sin(car.heading);
  const seatX = car.width * 0.3;
  const seatZ = T.cabZ + T.cabLen * 0.1;
  const eyeY = T.wheelR * 0.82 + T.bodyH + Math.min(0.62, T.cabH * 0.85);
  return out.set(car.pos.x + lx * seatX + fxw * seatZ, car.pos.y + eyeY, car.pos.z + lz * seatX + fzw * seatZ);
}
function updateCarCamera(dt) {
  const car = currentCar;
  if (!car) return;
  const sf = clamp(Math.abs(car.speed) / car.type.maxSpeed, 0, 1);
  const tSec = gameClock;
  const first = carCamMode === 2;
  const restPitch = first ? 0.02 : 0.14;
  lookIdle += dt;
  if (lookIdle > 2.0 && !dragging) {
    carCamYawOffset *= Math.exp(-dt * 3.0);
    carCamPitch += (restPitch - carCamPitch) * Math.exp(-dt * 2.4);
  }
  const yaw = car.heading + carCamYawOffset;
  const pitch = carCamPitch + (first ? 0.0 : 0.045);
  const look = computeLookDir(yaw, pitch, tmpLook);
  const fxw = Math.sin(car.heading), fzw = Math.cos(car.heading);
  let fovTarget;
  if (first) {
    // Vue première personne : caméra à la place du conducteur (cockpit).
    const eye = cockpitEye(car, tmpDesired);
    const k = 1 - Math.exp(-dt * 28);
    camPos.x += (eye.x - camPos.x) * k; camPos.y += (eye.y - camPos.y) * k; camPos.z += (eye.z - camPos.z) * k;
    camera.position.copy(camPos);
    camera.lookAt(camPos.x + look.x * 10, camPos.y + look.y * 10, camPos.z + look.z * 10);
    fovTarget = 70 + sf * 8;
  } else {
    const dist = (carCamMode === 0 ? 7.4 : 11.3) + sf * 2.0;
    const target = tmpTarget.set(car.pos.x + fxw * 0.4, car.pos.y + 1.5, car.pos.z + fzw * 0.4);
    const desired = tmpDesired.copy(target).addScaledVector(look, -dist);
    const frac = cameraRayFraction(target, desired);
    const f = frac < 1 ? Math.max(0.12, frac - 0.06) : 1;
    let cx = target.x + (desired.x - target.x) * f;
    let cy = target.y + (desired.y - target.y) * f;
    let cz = target.z + (desired.z - target.z) * f;
    const minY = world.surfaceHeight(cx, cz) + 0.45;
    if (cy < minY) cy = minY;
    const k = 1 - Math.exp(-dt * 11);
    camPos.x += (cx - camPos.x) * k; camPos.y += (cy - camPos.y) * k; camPos.z += (cz - camPos.z) * k;
    camera.position.copy(camPos);
    camera.lookAt(camPos.x + look.x * 10, camPos.y + look.y * 10, camPos.z + look.z * 10);
    fovTarget = 64 + sf * 10;
  }
  smoothFov += (fovTarget - smoothFov) * (1 - Math.exp(-dt * 6));
  if (Math.abs(camera.fov - smoothFov) > 0.02) { camera.fov = smoothFov; camera.updateProjectionMatrix(); }
  applyShakeToCamera(dt, look, yaw);
  void tSec;
}
function syncPlayerVisibility() {
  const hidden = !!currentCar || footCamMode === 1;
  playerHuman.root.visible = !hidden;
  playerHuman.setGunVisible(!hidden);
  if (fpGun) { fpGun.visible = !hidden && mode === 'playing' && !phoneOpen && !shopOpen; fpGunLight.visible = fpGun.visible && footCamMode === 1; }
}
function cycleCamera() {
  if (currentCar) {
    carCamMode = (carCamMode + 1) % 3;
    carCamYawOffset = 0; carCamPitch = carCamMode === 2 ? 0.02 : 0.14; lookIdle = 0;
    toast(carCamMode === 0 ? 'Caméra 3e personne (rapprochée)' : carCamMode === 1 ? 'Caméra 3e personne (éloignée)' : 'Caméra 1re personne (cockpit)', 'info', 1600);
  } else {
    footCamMode = 1 - footCamMode; footBob = 0;
    toast(footCamMode === 1 ? 'Caméra 1re personne' : 'Caméra 3e personne', 'info', 1600);
  }
  syncPlayerVisibility(); updateControlsHint(); snapActiveCamera(); audio.uiClick();
}
function snapActiveCamera() {
  smoothFov = currentCar ? (carCamMode === 2 ? 70 : 64) : footCamMode === 1 ? 72 : 62;
  zoomCur = 0;
  if (mode !== 'playing') return;
  if (currentCar) {
    const car = currentCar;
    if (carCamMode === 2) {
      camPos.copy(cockpitEye(car, tmpDesired));
    } else {
      const look = computeLookDir(car.heading + carCamYawOffset, carCamPitch + 0.045, tmpLook);
      const target = tmpTarget.set(car.pos.x, car.pos.y + 1.5, car.pos.z);
      camPos.copy(target).addScaledVector(look, -(carCamMode === 0 ? 7.6 : 11.5));
      if (camPos.y < world.surfaceHeight(camPos.x, camPos.z) + 0.45) camPos.y = world.surfaceHeight(camPos.x, camPos.z) + 0.45;
    }
  } else if (footCamMode === 1) {
    camPos.set(player.pos.x, player.pos.y + player.jumpY + 1.62, player.pos.z);
  } else {
    const look = computeLookDir(lookYaw, lookPitch, tmpLook);
    const rx = -Math.cos(lookYaw), rz = Math.sin(lookYaw);
    const target = tmpTarget.set(player.pos.x + rx * 0.55, player.pos.y + 1.55, player.pos.z + rz * 0.55);
    const desired = tmpDesired.copy(target).addScaledVector(look, -5.0);
    const frac = cameraRayFraction(target, desired);
    const f = frac < 1 ? Math.max(0.1, frac - 0.06) : 1;
    camPos.copy(target).addScaledVector(look, -5.0 * f);
    if (camPos.y < world.surfaceHeight(camPos.x, camPos.z) + 0.35) camPos.y = world.surfaceHeight(camPos.x, camPos.z) + 0.35;
  }
  camera.position.copy(camPos);
}

/* ------------------------------------------------------------------ */
/* World markers, mission locations                                    */
/* ------------------------------------------------------------------ */
let primaryMarker = null;
function setPrimaryMarker(opts) {
  markers.clear();
  const base = { ...opts };
  if (opts.follow) { base.x = opts.follow.pos.x; base.z = opts.follow.pos.z; base.y = opts.follow.pos.y + 0.05; }
  else if (base.y === undefined) base.y = world.surfaceHeight(opts.x, opts.z) + 0.02;
  primaryMarker = markers.add(base);
  return primaryMarker;
}

const SPOTS = {
  carStart: { x: 42, z: 296.35, heading: Math.PI / 2 },
  malik: { x: -86.5, z: -114 },
  malikCar: { x: -83.65, z: -106, heading: 0 },
  startM3: world.freeSpot(190, 216.3, 1.0, true),
  target: world.freeSpot(292.2, 190, 1.1, true),
  guard1: world.freeSpot(291.5, 183.5, 0.9, true),
  guard2: world.freeSpot(291.5, 197.5, 0.9, true),
  extractionM3: world.freeSpot(217.5, 114, 1.3, true),
  bank: world.freeSpot(11.1, 38, 0.9, true),
  extractionM4: { x: 300, z: 76 },
  garage: GRID.GARAGE,
  hospital: world.freeSpot(-86.5, 64.5, 0.9, true),
  police: world.freeSpot(64.5, -88.5, 0.9, true),
  policeCar: { x: 83.65, z: -94, heading: Math.PI },
};
const CHECKPOINTS = [
  { x: -76, z: -114 }, { x: 76, z: -114 }, { x: 152, z: 0 },
  { x: 76, z: 152 }, { x: -76, z: 152 }, { x: -152, z: 76 },
];
const ROAD_POINTS = [
  { x: -76, z: -76 }, { x: 76, z: -76 }, { x: 152, z: 76 }, { x: 76, z: 152 },
  { x: -76, z: 152 }, { x: -152, z: 76 }, { x: -228, z: 0 }, { x: 228, z: 0 },
  { x: 0, z: 228 }, { x: 0, z: -228 }, { x: 76, z: -152 }, { x: -152, z: -76 },
];

/* ------------------------------------------------------------------ */
/* Vehicles & pedestrians                                              */
/* ------------------------------------------------------------------ */
let cars = [];
let copCars = [];
let currentCar = null;
let missionCar = null;
let malikCar = null;
let policeParkedCar = null;
let delivery = null; // véhicule commandé par téléphone : { typeKey, t, total, car }
let carCamMode = 0, carCamYawOffset = 0, carCamPitch = 0.14, lookIdle = 0; // voiture : 0 = 3e pers. proche, 1 = 3e pers. loin, 2 = 1re pers.
let footCamMode = 0, footBob = 0; // à pied : 0 = 3e personne, 1 = 1re personne
let lastExitToast = -10;

function resetCarTo(car, spot) {
  car.pos.set(spot.x, world.surfaceHeight(spot.x, spot.z), spot.z);
  car.heading = spot.heading;
  car.vx = 0; car.vz = 0; car.speed = 0; car.vLat = 0; car.steerAngle = 0; car.steerInput = 0; car.throttle = 0;
  car.health = 100; car.wrecked = false; car.exploded = false; car.wreckTimer = 0; car.smokeTimer = 0;
  car.crashEvent = null; car.crashCooldown = 0; car.retiring = false; car.retireT = 0;
  car.makeParked();
  car.group.visible = true;
  car.group.position.copy(car.pos);
  car.group.rotation.y = car.heading;
  car.bodyGroup.rotation.set(0, 0, 0);
  car.bodyGroup.position.y = 0;
}
function removeCar(car) {
  if (!car || car === currentCar) return;
  if (delivery && delivery.car === car) delivery = null;
  const i = cars.indexOf(car); if (i >= 0) cars.splice(i, 1);
  const j = copCars.indexOf(car); if (j >= 0) copCars.splice(j, 1);
  car.dispose();
}
function spawnTrafficCar(refX, refZ, minD = 58, maxD = 145, rng = Math.random) {
  let pose = world.randomRoadPose(refX, refZ, minD, maxD, rng);
  for (let tries = 0; tries < 8 && cars.some((c) => Math.hypot(c.pos.x - pose.x, c.pos.z - pose.z) < 7.5); tries++) {
    pose = world.randomRoadPose(refX, refZ, minD, maxD, rng);
  }
  if (cars.some((c) => Math.hypot(c.pos.x - pose.x, c.pos.z - pose.z) < 5.5)) return null;
  const types = ['sedan', 'sedan', 'taxi', 'suv', 'suvcoupe', 'sports', 'van', 'pickup', 'hatch', 'cinq', 'mini', 'gti', 'ev', 'muscle', 'offroad', 'limo', 'etoile', 'coupeM', 'classeg', 'toro', 'fiamma', 'sedan', 'taxi', 'suv', 'sports', 'muscle'];
  const type = types[Math.floor(rng() * types.length)];
  const car = new Car(scene, type, { world, x: pose.x, z: pose.z, heading: pose.heading, color: type === 'taxi' ? 0xf2b21f : trafficColor(rng) });
  car.initTrafficAI(pose);
  cars.push(car);
  return car;
}

function createInitialCars() {
  missionCar = new Car(scene, 'sports', { world, x: SPOTS.carStart.x, z: SPOTS.carStart.z, heading: SPOTS.carStart.heading, color: 0xffc21a });
  missionCar.isMission = true; missionCar.makeParked();
  cars.push(missionCar);
  malikCar = new Car(scene, 'sports', { world, x: SPOTS.malikCar.x, z: SPOTS.malikCar.z, heading: SPOTS.malikCar.heading, color: 0x39d5ff });
  malikCar.makeParked();
  cars.push(malikCar);
  policeParkedCar = new Car(scene, 'police', { world, x: SPOTS.policeCar.x, z: SPOTS.policeCar.z, heading: SPOTS.policeCar.heading, color: 0xf1f3f5 });
  policeParkedCar.makeParked();
  cars.push(policeParkedCar);

  const rng = makeRng(20261);
  const placed = [{ x: SPOTS.carStart.x, z: SPOTS.carStart.z }, { x: SPOTS.malikCar.x, z: SPOTS.malikCar.z }, { x: SPOTS.policeCar.x, z: SPOTS.policeCar.z }, { x: SPAWN.x, z: SPAWN.z }];
  const types = ['sedan', 'suv', 'pickup', 'taxi', 'van', 'hatch', 'sports', 'muscle', 'offroad', 'cinq', 'mini', 'gti', 'ev', 'etoile', 'classeg', 'coupeM', 'suvcoupe', 'fiamma', 'toro', 'roadster', 'grantour'];
  let placedCount = 0, attempts = 0;
  while (placedCount < 11 && attempts < 400) {
    attempts++;
    const horizontal = rng() > 0.5;
    const r = Math.floor(rng() * GRID.ROADS.length);
    const s = Math.floor(rng() * (GRID.ROADS.length - 1));
    const side = rng() > 0.5 ? 1 : -1;
    const along = GRID.ROADS[s] + (0.25 + rng() * 0.5) * 76;
    let x, z, heading;
    if (horizontal) { x = along; z = GRID.ROADS[r] + side * GRID.PARK; heading = side > 0 ? Math.PI / 2 : -Math.PI / 2; }
    else { x = GRID.ROADS[r] + side * GRID.PARK; z = along; heading = side > 0 ? Math.PI : 0; }
    if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < 9)) continue;
    if (Math.hypot(x - SPOTS.carStart.x, z - SPOTS.carStart.z) < 14) continue;
    const type = types[placedCount % types.length];
    const car = new Car(scene, type, { world, x, z, heading, color: type === 'taxi' ? 0xf2b21f : trafficColor(rng) });
    car.makeParked();
    cars.push(car);
    placed.push({ x, z });
    placedCount++;
  }
  const trng = makeRng(777);
  for (let i = 0; i < 12; i++) spawnTrafficCar(SPAWN.x, SPAWN.z, 55, 150, trng);
}

// tous les pâtés de maisons sauf les parcs et le garage : les piétons se répartissent dans toute la ville
const CIV_BLOCKS = (() => {
  const out = [];
  for (let i = 0; i < GRID.CENTERS.length; i++) {
    for (let j = 0; j < GRID.CENTERS.length; j++) {
      const key = `${i},${j}`;
      if (GRID.PARK_BLOCKS.includes(key) || key === GRID.LOT_BLOCK || key === GRID.BASE_BLOCK) continue;
      out.push([i, j]);
    }
  }
  return out;
})();
let peds = [];
let copsFoot = [];
let boss = null;
let guards = [];
const wanted = { stars: 0, flash: 0, evade: 0, spawnTimer: 0, footSpawnTimer: 0, bustT: 0 };

function removePed(ped) {
  if (!ped) return;
  let i = peds.indexOf(ped); if (i >= 0) peds.splice(i, 1);
  i = copsFoot.indexOf(ped); if (i >= 0) copsFoot.splice(i, 1);
  i = guards.indexOf(ped); if (i >= 0) guards.splice(i, 1);
  if (ped === boss) boss = null;
  ped.dispose();
}
const pickArr = (rng, arr) => arr[Math.floor(rng() * arr.length)];

// Piéton qui marche (ou jogge / lèche-vitrines) le long d'une boucle de trottoir.
function addCivilianToBlock(bi, bj, rng = Math.random, style = null, activity = 'walk') {
  const cx = GRID.CENTERS[bi], cz = GRID.CENTERS[bj];
  const rr = makeCivilianRoute(cx, cz, rng);
  const t = 0.15 + rng() * 0.6;
  const a = rr.route[0], b = rr.route[1] || rr.route[0];
  const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
  const ped = new Ped(scene, world, {
    role: 'civil', x, z, heading: Math.atan2(b.x - a.x, b.z - a.z), outfit: randomCivilOutfit(rng, style),
    activity, route: rr.route, routeIdx: 1, routeDir: 1,
    walkSpeed: activity === 'jog' ? 2.9 + rng() * 0.6 : activity === 'windowShop' ? 0.85 + rng() * 0.25 : 1.05 + rng() * 0.6,
  });
  ped.homeBlock = [bi, bj];
  peds.push(ped);
  return ped;
}
// Deux pêcheurs / badauds / collègues qui discutent face à face sur le trottoir.
function addCivilianPair(bi, bj, rng, styleA, styleB) {
  const cx = GRID.CENTERS[bi], cz = GRID.CENTERS[bj];
  const rr = makeCivilianRoute(cx, cz, rng);
  const t = 0.2 + rng() * 0.5;
  const a = rr.route[0], b = rr.route[1] || rr.route[0];
  const mx = a.x + (b.x - a.x) * t, mz = a.z + (b.z - a.z) * t;
  let tx = b.x - a.x, tz = b.z - a.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
  const off = 0.62;
  const x1 = mx + tx * off, z1 = mz + tz * off;
  const x2 = mx - tx * off, z2 = mz - tz * off;
  const p1 = new Ped(scene, world, {
    role: 'civil', x: x1, z: z1, outfit: randomCivilOutfit(rng, styleA), activity: 'chat',
    partnerX: x2, partnerZ: z2, heading: Math.atan2(x2 - x1, z2 - z1),
  });
  const p2 = new Ped(scene, world, {
    role: 'civil', x: x2, z: z2, outfit: randomCivilOutfit(rng, styleB), activity: 'chat',
    partnerX: x1, partnerZ: z1, heading: Math.atan2(x1 - x2, z1 - z2),
  });
  p1.partnerPed = p2; p2.partnerPed = p1;
  p1.homeBlock = [bi, bj]; p2.homeBlock = [bi, bj];
  peds.push(p1, p2);
  return [p1, p2];
}
// Ouvrier / vendeur / agent qui travaille au bord du trottoir, tourné vers la rue.
function addCivilianWorker(bi, bj, rng, style, sideIdx = -1) {
  const cx = GRID.CENTERS[bi], cz = GRID.CENTERS[bj];
  const side = sideIdx >= 0 ? sideIdx : Math.floor(rng() * 4);
  const along = (rng() - 0.5) * 24;
  const out = 25.3;
  let x, z, facing;
  if (side === 0) { x = cx + out; z = cz + along; facing = Math.PI / 2; }
  else if (side === 1) { x = cx - out; z = cz + along; facing = -Math.PI / 2; }
  else if (side === 2) { x = cx + along; z = cz + out; facing = 0; }
  else { x = cx + along; z = cz - out; facing = Math.PI; }
  const ped = new Ped(scene, world, {
    role: 'civil', x, z, heading: facing, outfit: randomCivilOutfit(rng, style), activity: 'work', facing,
  });
  ped.homeBlock = [bi, bj];
  peds.push(ped);
  return ped;
}
// Quelqu'un qui attend / regarde autour de lui sur le trottoir.
function addCivilianIdle(bi, bj, rng, style) {
  const cx = GRID.CENTERS[bi], cz = GRID.CENTERS[bj];
  const side = Math.floor(rng() * 4);
  const along = (rng() - 0.5) * 26;
  const out = 25.5;
  let x, z, facing;
  if (side === 0) { x = cx + out; z = cz + along; facing = Math.PI / 2; }
  else if (side === 1) { x = cx - out; z = cz + along; facing = -Math.PI / 2; }
  else if (side === 2) { x = cx + along; z = cz + out; facing = 0; }
  else { x = cx + along; z = cz - out; facing = Math.PI; }
  const ped = new Ped(scene, world, {
    role: 'civil', x, z, heading: facing, outfit: randomCivilOutfit(rng, style), activity: 'idle', facing,
  });
  ped.homeBlock = [bi, bj];
  peds.push(ped);
  return ped;
}
// Promeneur de la promenade du front de mer : va et vient entre deux points.
function addSeafrontWalker(z, rng, style, activity = 'walk') {
  const x = -250 + rng() * 500;
  const dir = rng() > 0.5 ? 1 : -1;
  const len = 22 + rng() * 26;
  const a = { x: x - dir * len * 0.5, z: z + (rng() - 0.5) * 0.8 };
  const b = { x: x + dir * len * 0.5, z: z + (rng() - 0.5) * 0.8 };
  const ped = new Ped(scene, world, {
    role: 'civil', x: a.x, z: a.z, heading: Math.atan2(b.x - a.x, b.z - a.z), outfit: randomCivilOutfit(rng, style),
    activity, route: [a, b], routeIdx: 1, routeDir: 1,
    walkSpeed: activity === 'jog' ? 3.0 + rng() * 0.6 : 1.05 + rng() * 0.5,
  });
  peds.push(ped);
  return ped;
}
// Couple face à la mer qui discute près du parapet.
function addSeafrontPair(z, rng, styleA, styleB) {
  const x = -250 + rng() * 500;
  const off = 0.62;
  const p1 = new Ped(scene, world, {
    role: 'civil', x, z, outfit: randomCivilOutfit(rng, styleA), activity: 'chat',
    partnerX: x, partnerZ: z + off * 2, heading: z > 0 ? 0 : Math.PI,
  });
  const p2 = new Ped(scene, world, {
    role: 'civil', x, z: z + off * 2, outfit: randomCivilOutfit(rng, styleB), activity: 'chat',
    partnerX: x, partnerZ: z, heading: z > 0 ? Math.PI : 0,
  });
  p1.partnerPed = p2; p2.partnerPed = p1;
  peds.push(p1, p2);
  return [p1, p2];
}
function civilianCountOnBlock(bi, bj) {
  let n = 0;
  for (const p of peds) {
    if (p.role === 'civil' && p.homeBlock && p.homeBlock[0] === bi && p.homeBlock[1] === bj) n++;
  }
  return n;
}
function randomCivilBlockFar(minDist = 55, rng = Math.random) {
  // quartier ni trop près du joueur (pour ne pas surgir sous ses yeux) ni trop loin (sinon on le déplacerait en boucle),
  // et jamais déjà bondé : les piétons restent répartis sur plusieurs trottoirs
  const maxDist = 132;
  const good = [], ok = [];
  for (const [bi, bj] of CIV_BLOCKS) {
    const crowd = civilianCountOnBlock(bi, bj);
    if (crowd >= 4) continue;
    const d = Math.hypot(GRID.CENTERS[bi] - player.pos.x, GRID.CENTERS[bj] - player.pos.z);
    ok.push([bi, bj]);
    if (d > minDist && d <= maxDist && crowd < 3) good.push([bi, bj]);
  }
  if (!good.length) {
    for (const [bi, bj] of ok) {
      const d = Math.hypot(GRID.CENTERS[bi] - player.pos.x, GRID.CENTERS[bj] - player.pos.z);
      if (d > 25 && d <= maxDist) good.push([bi, bj]);
    }
  }
  const pool = good.length ? good : ok;
  if (!pool.length) return null;
  return pool[Math.floor(rng() * pool.length)];
}
function relocateCivilian(ped, rng = Math.random) {
  const block = randomCivilBlockFar(55, rng);
  if (!block) return;
  const [bi, bj] = block;
  const cx = GRID.CENTERS[bi], cz = GRID.CENTERS[bj];
  ped.homeBlock = [bi, bj];
  if (ped.activity === 'chat' && ped.partnerPed) {
    // on déplace la paire entière pour qu'elle reste ensemble
    const q = ped.partnerPed;
    const off = 25.9, side = Math.floor(rng() * 4), along = (rng() - 0.5) * 24;
    let x, z;
    if (side === 0) { x = cx + off; z = cz + along; }
    else if (side === 1) { x = cx - off; z = cz + along; }
    else if (side === 2) { x = cx + along; z = cz + off; }
    else { x = cx + along; z = cz - off; }
    const dx = 1.1, dz = 0;
    ped.pos.set(x, world.surfaceHeight(x, z), z); ped.heading = Math.PI / 2;
    q.pos.set(x + dx, world.surfaceHeight(x + dx, z + dz), z + dz); q.heading = -Math.PI / 2;
    ped.partner = { x: q.pos.x, z: q.pos.z }; q.partner = { x: ped.pos.x, z: ped.pos.z };
    q.homeBlock = [bi, bj];
    for (const p of [ped, q]) { p.speed = 0; p.fleeTimer = 0; p.threat = null; p.state = 'chat'; p.idleHeading = p.heading; }
    return;
  }
  if (ped.activity === 'work' || ped.activity === 'idle') {
    const out = 25.3, side = Math.floor(rng() * 4), along = (rng() - 0.5) * 24;
    let x, z, facing;
    if (side === 0) { x = cx + out; z = cz + along; facing = Math.PI / 2; }
    else if (side === 1) { x = cx - out; z = cz + along; facing = -Math.PI / 2; }
    else if (side === 2) { x = cx + along; z = cz + out; facing = 0; }
    else { x = cx + along; z = cz - out; facing = Math.PI; }
    ped.pos.set(x, world.surfaceHeight(x, z), z);
    ped.facing = facing; ped.heading = facing; ped.idleHeading = facing;
    ped.speed = 0; ped.fleeTimer = 0; ped.threat = null; ped.state = ped.activity;
    return;
  }
  const rr = makeCivilianRoute(cx, cz, rng);
  const t = 0.15 + rng() * 0.6;
  const a = rr.route[0], b = rr.route[1];
  ped.pos.set(a.x + (b.x - a.x) * t, world.surfaceHeight(a.x, a.z), a.z + (b.z - a.z) * t);
  ped.heading = Math.atan2(b.x - a.x, b.z - a.z);
  ped.route = rr.route; ped.routeIdx = 1; ped.routeDir = 1;
  ped.state = ped.activity === 'jog' ? 'jog' : 'walk';
  ped.fleeTimer = 0; ped.threat = null; ped.speed = 0;
}
function createInitialPeds() {
  const rng = makeRng(40411);

  // --- Centre d'affaires : cadres, employés, étudiants, clients pressés ---
  const down = [[3, 3], [4, 3], [3, 4], [4, 4], [4, 2], [2, 3], [5, 3], [3, 5]];
  for (const [bi, bj] of down) {
    addCivilianToBlock(bi, bj, rng, pickArr(rng, ['business', 'business', 'business', 'casual', 'shopper', 'student']));
    addCivilianToBlock(bi, bj, rng, pickArr(rng, ['business', 'casual', 'shopper', 'student', 'tourist']), rng() < 0.28 ? 'windowShop' : 'walk');
  }
  addCivilianPair(3, 3, rng, 'business', 'business');
  addCivilianPair(4, 4, rng, 'business', 'shopper');
  addCivilianPair(4, 3, rng, 'student', 'student');
  addCivilianPair(2, 3, rng, 'business', 'tourist');
  addCivilianWorker(4, 2, rng, 'worker', 2);
  addCivilianWorker(3, 4, rng, 'shopper', 0);
  addCivilianIdle(4, 4, rng, 'business');

  // --- Parcs : familles, joggeurs, touristes, anciens ---
  for (const [bi, bj] of [[2, 2], [5, 5]]) {
    addCivilianToBlock(bi, bj, rng, 'casual', 'walk');
    addCivilianToBlock(bi, bj, rng, 'jogger', 'jog');
    addCivilianToBlock(bi, bj, rng, 'tourist', 'windowShop');
    addCivilianToBlock(bi, bj, rng, 'elder', 'walk');
    addCivilianToBlock(bi, bj, rng, 'student', 'walk');
    addCivilianPair(bi, bj, rng, 'elder', 'elder');
    addCivilianPair(bi, bj, rng, 'shopper', 'tourist');
    addCivilianIdle(bi, bj, rng, 'artist');
    addCivilianWorker(bi, bj, rng, 'worker', 1);
  }

  // --- Promenade du front de mer : balade, footing, couples face à la mer ---
  for (let k = 0; k < 4; k++) addSeafrontWalker(k % 2 === 0 ? 317.2 : -317.2, rng, pickArr(rng, ['casual', 'tourist', 'shopper', 'student']), 'walk');
  addSeafrontWalker(318.6, rng, 'jogger', 'jog');
  addSeafrontWalker(-318.4, rng, 'jogger', 'jog');
  addSeafrontWalker(316.4, rng, 'elder', 'walk');
  addSeafrontWalker(-316.4, rng, 'tourist', 'windowShop');
  addSeafrontPair(319.2, rng, 'casual', 'casual');
  addSeafrontPair(-319.2, rng, 'elder', 'elder');
  addSeafrontPair(319.2, rng, 'tourist', 'tourist');

  // --- Zone industrielle : ouvriers au travail et livreurs ---
  addCivilianWorker(6, 5, rng, 'worker', 0);
  addCivilianWorker(6, 5, rng, 'worker', 1);
  addCivilianWorker(5, 6, rng, 'worker', 2);
  addCivilianWorker(6, 6, rng, 'worker', 3);
  addCivilianToBlock(6, 5, rng, 'worker', 'walk');
  addCivilianToBlock(5, 6, rng, 'worker', 'walk');

  // --- Quartier résidentiel nord-ouest : habitants, anciens, étudiants ---
  addCivilianToBlock(1, 1, rng, 'elder', 'walk');
  addCivilianToBlock(1, 1, rng, 'casual', 'walk');
  addCivilianPair(1, 2, rng, 'elder', 'casual');
  addCivilianToBlock(2, 1, rng, 'student', 'walk');
  addCivilianToBlock(1, 2, rng, 'shopper', 'windowShop');
  addCivilianIdle(2, 1, rng, 'punk');
  addCivilianWorker(1, 1, rng, 'worker', 0);

  // --- Quartier sud traditionnel : flâneurs, artisans, touristes ---
  addCivilianToBlock(1, 5, rng, 'artist', 'walk');
  addCivilianToBlock(2, 5, rng, 'tourist', 'windowShop');
  addCivilianPair(1, 6, rng, 'elder', 'shopper');
  addCivilianWorker(2, 5, rng, 'artist', 0);
  addCivilianToBlock(1, 6, rng, 'casual', 'walk');

  // --- Quartier est contemporain : actifs, sportifs, étudiants ---
  addCivilianToBlock(6, 1, rng, 'business', 'walk');
  addCivilianToBlock(6, 1, rng, 'jogger', 'jog');
  addCivilianToBlock(6, 2, rng, 'student', 'walk');
  addCivilianToBlock(5, 1, rng, 'business', 'walk');
  addCivilianToBlock(6, 2, rng, 'tourist', 'windowShop');
  addCivilianPair(5, 1, rng, 'student', 'business');
  addCivilianWorker(6, 2, rng, 'medic', 3);

  // --- Quelques piétons dans les autres rues pour que la ville ne sonne jamais vide ---
  for (const [bi, bj] of [[2, 4], [4, 5], [5, 4], [2, 6], [6, 4], [0, 2], [2, 0], [0, 6], [6, 0]]) {
    addCivilianToBlock(bi, bj, rng, pickArr(rng, ['casual', 'casual', 'shopper', 'student', 'elder', 'tourist']));
  }
}

/* ------------------------------------------------------------------ */
/* Pickups                                                             */
/* ------------------------------------------------------------------ */
const pickupGeo = new THREE.IcosahedronGeometry(0.3, 0);
const pickupGlowTex = createGlowTexture();
const pickupStyles = {
  cash: { color: 0xffc84a, label: 'Argent récupéré' },
  health: { color: 0x74f0a2, label: '+45 vie' },
  armor: { color: 0x5ccfff, label: '+50 armure' },
  ammo: { color: 0xff9b45, label: 'Munitions récupérées' },
};
const pickupDefs = [
  { type: 'cash', value: 250, x: 46, z: 321.0, preferBlock: false },
  { type: 'cash', value: 300, x: 64.5, z: 64.5 },
  { type: 'cash', value: 400, x: -140, z: 114 },
  { type: 'cash', value: 350, x: 64.5, z: -88.0 },
  { type: 'cash', value: 500, x: 217.5, z: 110 },
  { type: 'health', x: 116, z: -110 },
  { type: 'health', x: -100, z: -100 },
  { type: 'health', x: 190, z: 216.5 },
  { type: 'armor', x: -64.5, z: -64.5 },
  { type: 'armor', x: 291.5, z: 190 },
  { type: 'armor', x: 116, z: -100 },
  { type: 'ammo', x: -100, z: -128 },
  { type: 'ammo', x: 64.5, z: 190 },
];
let pickups = [];
function createPickups() {
  for (const def of pickupDefs) {
    const spot = world.freeSpot(def.x, def.z, 1.0, def.preferBlock !== false);
    const style = pickupStyles[def.type];
    const mat = new THREE.MeshStandardMaterial({ color: style.color, emissive: style.color, emissiveIntensity: 1.5, roughness: 0.25, metalness: 0.35 });
    const mesh = new THREE.Mesh(pickupGeo, mat);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: pickupGlowTex, color: style.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    sprite.scale.set(2.3, 2.3, 1);
    const group = new THREE.Group();
    group.add(mesh, sprite);
    group.position.set(spot.x, world.surfaceHeight(spot.x, spot.z) + 1.0, spot.z);
    scene.add(group);
    pickups.push({ ...def, x: spot.x, z: spot.z, group, mesh, mat, active: true, respawn: 0, phase: Math.random() * 6 });
  }
}
function addMoney(n, bump = true) {
  if (cheatInvincible) { money = CHEAT_MONEY; if (bump && n > 0) pulseClass(els.money, 'bump', 450); return; }
  money = Math.max(0, money + n);
  save.money = money;
  writeSave();
  if (bump && n > 0) pulseClass(els.money, 'bump', 450);
}
function updatePickups(dt) {
  for (const p of pickups) {
    if (!p.active) {
      p.respawn -= dt;
      if (p.respawn <= 0) { p.active = true; p.group.visible = true; }
      continue;
    }
    p.group.position.y = world.surfaceHeight(p.x, p.z) + 0.95 + Math.sin(gameClock * 2.2 + p.phase) * 0.13;
    p.mesh.rotation.y += dt * 1.5;
    p.mesh.rotation.x += dt * 0.5;
    if (currentCar) continue;
    if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) > 1.75) continue;
    const style = pickupStyles[p.type];
    if (p.type === 'cash') { addMoney(p.value, true); toast(`+ ${formatMoney(p.value)}`, 'money'); }
    else if (p.type === 'health') { player.health = Math.min(player.maxHealth, player.health + 45); toast('+45 vie', 'good'); }
    else if (p.type === 'armor') { player.armor = Math.min(player.maxArmor, player.armor + 50); toast('+50 armure', 'good'); }
    else if (p.type === 'ammo') { reserve[0] += 24; reserve[1] += 60; reserve[2] += 12; toast('+ munitions', 'good'); }
    fx.pickupBurst(p.x, p.group.position.y, p.z, style.color);
    audio.pickup();
    p.active = false; p.group.visible = false; p.respawn = 45;
  }
}

/* ------------------------------------------------------------------ */
/* Input: keyboard, mouse, pointer lock, touch                         */
/* ------------------------------------------------------------------ */
const keys = new Set();
const mouse = { left: false, right: false };
const touchState = { x: 0, y: 0, active: false, sprint: false, gas: false, brake: false, handbrake: false, interact: false, fireHeld: false };
let fireQueued = false, jumpQueued = false, dragging = false, pointerLocked = false, pointerLockUnavailable = false;
let lookPointerId = null, lastTX = 0, lastTY = 0, joyPointer = null, joyCX = 0, joyCY = 0;
let promptContext = null;
// Téléphone NovaPhone
let phoneOpen = false, phonePage = 'home', phoneFocus = 0, phoneClosedAt = -10000, phoneDialog = null;
let phoneHistory = [];

function applyLook(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
  if (currentCar) {
    carCamYawOffset -= dx * 0.0030;
    carCamPitch = clamp(carCamPitch + dy * 0.0025, -0.28, 0.85);
  } else {
    lookYaw -= dx * 0.0023;
    lookPitch = clamp(lookPitch + dy * 0.0021, -0.55, 0.95);
  }
  lookIdle = 0;
}
function requestPointerLockSafe() {
  if (isTouch || mode !== 'playing' || pointerLockUnavailable || document.pointerLockElement === canvas) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => { pointerLockUnavailable = true; showLockHint('Glissez avec la souris pour orienter la caméra'); });
  } catch (e) {
    pointerLockUnavailable = true;
    showLockHint('Glissez avec la souris pour orienter la caméra');
  }
}
function releasePointer() {
  if (document.pointerLockElement === canvas) { try { document.exitPointerLock(); } catch (e) { /* ignore */ } }
  pointerLocked = false;
}
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) {
    pointerLocked = true;
    hideLockHint();
  } else {
    pointerLocked = false;
    if (mode === 'playing' && !isTouch && !phoneOpen && !shopOpen && performance.now() - phoneClosedAt > 500) pauseGame();
  }
});
document.addEventListener('pointerlockerror', () => {
  pointerLockUnavailable = true;
  pointerLocked = false;
  if (mode === 'playing') showLockHint('Glissez avec la souris pour orienter la caméra');
});
function clearInputState() {
  keys.clear();
  mouse.left = false; mouse.right = false; dragging = false;
  fireQueued = false; jumpQueued = false;
  touchState.x = 0; touchState.y = 0; touchState.active = false; touchState.sprint = false; touchState.gas = false;
  touchState.brake = false; touchState.handbrake = false; touchState.interact = false; touchState.fireHeld = false;
  lookPointerId = null; joyPointer = null;
  if (els.joyKnob) els.joyKnob.style.transform = 'translate(0px, 0px)';
  if (els.touchBtns) els.touchBtns.querySelectorAll('.tbtn').forEach((b) => b.classList.remove('down'));
}

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'Escape') {
    if (!els.controlsModal.classList.contains('hidden')) { closeControlsModal(); return; }
    if (shopOpen) { closeShop(); return; }
    if (phoneOpen) { closePhone(); return; }
    if (mode === 'playing') pauseGame();
    else if (mode === 'paused') resumeGame(false);
    return;
  }
  if (mode !== 'playing') return;
  if (shopOpen) {
    if (code === 'KeyE' || code === 'KeyP') closeShop();
    return;
  }
  if (phoneOpen) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'Backspace'].includes(code)) e.preventDefault();
    if (e.repeat) return;
    if (code === 'KeyP') { closePhone(); return; }
    handlePhoneKey(code);
    return;
  }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) e.preventDefault();
  if (e.repeat) return;
  if (code === 'KeyP') { e.preventDefault(); openPhone(); return; }
  keys.add(code);
  if (code === 'Space') { jumpQueued = true; }
  else if (code === 'KeyF') {
    if (currentCar) exitCar();
    else { const car = findNearestCar(); if (car) enterCar(car); }
  } else if (code === 'KeyE') {
    tryInteract();
  } else if (code === 'KeyR') {
    if (currentCar) nextRadio(); else startReload();
  } else if (code === 'KeyC') {
    cycleCamera();
  } else if (code === 'KeyH') {
    if (currentCar) audio.horn(); else els.controlsHint.classList.toggle('dim');
  } else if (!currentCar && /^Digit[1-6]$/.test(code)) {
    switchWeapon(Number(code.slice(5)) - 1);
  } else if (!currentCar && (code === 'KeyX' || code === 'KeyT')) {
    cycleWeapon(1);
  }
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); });
window.addEventListener('wheel', (e) => {
  if (mode !== 'playing' || currentCar || phoneOpen || shopOpen) return;
  cycleWeapon(e.deltaY > 0 ? 1 : -1);
}, { passive: true });

if (!isTouch) {
  window.addEventListener('mousemove', (e) => {
    if (mode !== 'playing') return;
    if (pointerLocked || dragging) applyLook(e.movementX || 0, e.movementY || 0);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (mode !== 'playing' || phoneOpen || shopOpen) return;
    e.preventDefault();
    if (e.button === 0) {
      mouse.left = true; fireQueued = true; dragging = true;
      if (!pointerLocked) requestPointerLockSafe();
    } else if (e.button === 2) {
      mouse.right = true; dragging = true;
      if (!pointerLocked) requestPointerLockSafe();
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.left = false;
    else if (e.button === 2) mouse.right = false;
    dragging = mouse.left || mouse.right;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// touch camera drag on the 3D view
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || mode !== 'playing' || phoneOpen || shopOpen) return;
  if (e.target !== canvas) return;
  lookPointerId = e.pointerId; lastTX = e.clientX; lastTY = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
document.addEventListener('pointermove', (e) => {
  if (e.pointerId !== lookPointerId) return;
  const dx = e.clientX - lastTX, dy = e.clientY - lastTY;
  lastTX = e.clientX; lastTY = e.clientY;
  applyLook(dx * 1.35, dy * 1.35);
});
const endTouchLook = (e) => { if (e.pointerId === lookPointerId) lookPointerId = null; };
document.addEventListener('pointerup', endTouchLook);
document.addEventListener('pointercancel', endTouchLook);

function updateJoystick(e) {
  const maxR = Math.max(30, els.joy.clientWidth * 0.34);
  let dx = e.clientX - joyCX, dy = e.clientY - joyCY;
  const len = Math.hypot(dx, dy);
  if (len > maxR) { dx = dx / len * maxR; dy = dy / len * maxR; }
  els.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  touchState.x = dx / maxR; touchState.y = dy / maxR;
}
els.joy.addEventListener('pointerdown', (e) => {
  if (mode !== 'playing' || joyPointer !== null) return;
  joyPointer = e.pointerId;
  const r = els.joy.getBoundingClientRect();
  joyCX = r.left + r.width / 2; joyCY = r.top + r.height / 2;
  try { els.joy.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  touchState.active = true;
  updateJoystick(e);
  e.preventDefault();
});
els.joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyPointer) updateJoystick(e); });
function endJoy(e) {
  if (e.pointerId !== joyPointer) return;
  joyPointer = null; touchState.active = false; touchState.x = 0; touchState.y = 0;
  els.joyKnob.style.transform = 'translate(0px, 0px)';
}
els.joy.addEventListener('pointerup', endJoy);
els.joy.addEventListener('pointercancel', endJoy);
els.joy.addEventListener('lostpointercapture', endJoy);

function bindTouchButton(el, onDown, onUp) {
  if (!el) return;
  let activeId = null;
  el.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing' || activeId !== null) return;
    activeId = e.pointerId;
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    el.classList.add('down');
    if (onDown) onDown();
    e.preventDefault();
  });
  const up = (e) => {
    if (e.pointerId !== activeId) return;
    activeId = null; el.classList.remove('down');
    if (onUp) onUp();
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
}
bindTouchButton(els.tFire, () => { fireQueued = true; touchState.fireHeld = true; }, () => { touchState.fireHeld = false; });
bindTouchButton(els.tSprint, () => { touchState.sprint = true; }, () => { touchState.sprint = false; });
bindTouchButton(els.tJump, () => { jumpQueued = true; });
bindTouchButton(els.tReload, () => { if (!currentCar) startReload(); });
bindTouchButton(els.tWeapon, () => { if (!currentCar) cycleWeapon(1); });
bindTouchButton(els.tPhone, () => { if (!phoneOpen) openPhone(); });
bindTouchButton(els.tCam, () => { if (mode === 'playing' && !phoneOpen) cycleCamera(); });
els.weaponCard.addEventListener('click', () => { if (mode === 'playing' && !currentCar && !phoneOpen && !shopOpen) cycleWeapon(1); });
bindTouchButton(els.tGas, () => { touchState.gas = true; }, () => { touchState.gas = false; });
bindTouchButton(els.tBrake, () => { touchState.brake = true; }, () => { touchState.brake = false; });
bindTouchButton(els.tHand, () => { touchState.handbrake = true; }, () => { touchState.handbrake = false; });
bindTouchButton(els.tEnter, () => {
  if (mode !== 'playing' || shopOpen) return;
  if (promptContext && promptContext.type === 'place') { tryInteract(); return; }
  if (currentCar) { exitCar(); return; }
  touchState.interact = true;
  if (promptContext && promptContext.type === 'mission') { tryInteract(); return; }
  if (promptContext && promptContext.type === 'car' && promptContext.car) { enterCar(promptContext.car); return; }
  if (!tryInteract()) { const car = findNearestCar(); if (car) enterCar(car); }
}, () => { touchState.interact = false; });

window.addEventListener('blur', () => {
  clearInputState();
  if (mode === 'playing') pauseGame();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'playing') pauseGame();
});

const FOOT_HINT = '<span><b>ZQSD</b> se déplacer</span><span><b>Maj</b> courir</span><span><b>F</b> véhicule</span><span><b>Clic G</b> tirer</span><span><b>1-6 / molette</b> arme</span><span><b>R</b> recharger</span><span><b>E</b> interagir</span><span><b>C</b> caméra 1re / 3e</span><span><b>P</b> téléphone</span>';
const CAR_HINT = '<span><b>ZQSD</b> conduire</span><span><b>Espace</b> frein à main</span><span><b>F</b> sortir</span><span><b>R</b> radio</span><span><b>C</b> caméra 1re / 3e</span><span><b>H</b> klaxon</span><span><b>P</b> téléphone</span>';
let hintDimTimer = 0;
function updateControlsHint() {
  els.controlsHint.innerHTML = currentCar ? CAR_HINT : FOOT_HINT;
  els.controlsHint.classList.remove('dim');
  clearTimeout(hintDimTimer);
  hintDimTimer = setTimeout(() => els.controlsHint.classList.add('dim'), 10000);
}

/* ------------------------------------------------------------------ */
/* Comptoirs : boutiques, services, casino et base militaire           */
/* ------------------------------------------------------------------ */
let shopOpen = null, shopResult = '', shopResultKind = '';
let energyTimer = 0;
const OUTFIT_SHOP = [
  ['player', 'Tenue classique', 'La tenue de départ'],
  ['business', 'Costume-cravate', 'Élégant, pour les affaires'],
  ['worker', 'Tenue de chantier', 'Gilet fluo et casque'],
  ['jogger', 'Tenue de sport', 'Coupe-vent et short'],
  ['tourist', 'Tenue de touriste', 'Chemise à fleurs et lunettes'],
  ['shopper', 'Tenue chic', 'Veste colorée et sac'],
  ['medic', 'Blouse médicale', 'Tenue de secouriste'],
  ['punk', 'Look punk', 'Crête et perfecto'],
  ['soldat', 'Tenue de soldat', 'Passe inaperçu à Fort Nova'],
];
const OUTFIT_PRICES = { player: 0, business: 180, worker: 140, jogger: 120, tourist: 130, shopper: 160, medic: 220, punk: 200, soldat: 900 };
const HAIR_SHOP = [['Noir', 0x141110], ['Brun', 0x4a3020], ['Blond', 0x9a7a3a], ['Roux', 0xa8452a], ['Gris', 0x9a9a96], ['Bleu', 0x2a6fb0], ['Rose', 0xd14a8a]];
const PAINT_SHOP = [['Rouge course', 0xc21f24], ['Orange', 0xd9641e], ['Jaune', 0xe8c02b], ['Vert olive', 0x4f5c3c], ['Bleu nuit', 0x1e3a6e], ['Turquoise', 0x1f8f8f], ['Blanc perle', 0xe8e6df], ['Noir mat', 0x14161a], ['Violet', 0x5a2f85], ['Rose', 0xd14a8a], ['Argent', 0xb8bcc2], ['Or', 0xc9a227]];
const CAR_PRICES = { cinq: 3500, mini: 4200, gti: 5800, hatch: 5200, sedan: 6500, ev: 12000, sports: 15000, muscle: 13500, offroad: 9000, pickup: 8000, suv: 9500, coupeM: 15000, etoile: 14000, roadster: 13500, super: 65000, classeg: 21000, toro: 36000, fiamma: 32000 };
const DEALER_ORDER = ['cinq', 'mini', 'gti', 'hatch', 'sedan', 'ev', 'sports', 'muscle', 'offroad', 'pickup', 'suv', 'coupeM', 'etoile', 'roadster', 'classeg', 'toro', 'fiamma', 'super'];

function placeById(id) { return world.places ? world.places.find((p) => p.id === id) : null; }
function findNearbyPlace() {
  if (!world.places) return null;
  let best = null, bestD = 1e9;
  const px = currentCar ? currentCar.pos.x : player.pos.x, pz = currentCar ? currentCar.pos.z : player.pos.z;
  for (const pl of world.places) {
    if (pl.mode === 'car' && !currentCar) continue;
    if (pl.mode === 'foot' && currentCar) continue;
    const d = Math.hypot(px - pl.px, pz - pl.pz);
    const rad = pl.mode === 'car' ? 11.5 : 3.2;
    if (d < rad && d < bestD) { best = pl; bestD = d; }
  }
  return best;
}
function openShop(id) {
  if (mode !== 'playing' || shopOpen) return;
  shopOpen = id; shopResult = ''; shopResultKind = '';
  clearInputState(); releasePointer(); hideLockHint();
  document.body.classList.add('shop-open');
  els.shop.classList.remove('hidden');
  if (isTouch) els.touch.classList.add('hidden');
  renderShop();
  audio.uiClick();
}
function closeShop(relock = true) {
  if (!shopOpen) return;
  shopOpen = null;
  document.body.classList.remove('shop-open');
  els.shop.classList.add('hidden');
  if (isTouch && mode === 'playing') els.touch.classList.remove('hidden');
  if (relock) requestPointerLockSafe();
}
function shopBtn(id, label, sub, price, opts = {}) {
  const owned = !!opts.owned, disabled = !!opts.disabled;
  let txt, cls = '';
  if (owned) { txt = opts.priceText || 'Équipé'; cls = 'owned'; }
  else if (opts.gain) { txt = '+' + formatMoney(price); }
  else if (disabled) { txt = opts.priceText || 'Indisponible'; }
  else if (price <= 0) { txt = opts.priceText || 'Gratuit'; }
  else { txt = formatMoney(price); cls = money >= price ? '' : 'poor'; }
  return `<button class="shop-item ${disabled ? 'disabled' : ''}" data-item="${id}" ${disabled ? 'disabled' : ''}><span class="si-main"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="si-price ${cls}">${txt}</span></button>`;
}
function shopSwatch(id, hex, label, priceText) {
  return `<button class="shop-swatch" data-item="${id}"><i style="background:#${(hex >>> 0).toString(16).padStart(6, '0')}"></i>${label}${priceText ? ` · ${priceText}` : ''}</button>`;
}
function carSellValue(car) {
  const t = car.type;
  return Math.max(300, Math.round((500 + t.maxSpeed * 95 + (t.accel || 10) * 110) / 50) * 50);
}
function applyNeon(car, hex) {
  if (car.neonGroup) {
    car.group.remove(car.neonGroup);
    car.neonGroup.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    car.neonGroup = null;
  }
  car.neonColor = hex ?? null;
  if (hex == null) return;
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: hex, toneMapped: false });
  const L = car.length, W = car.width;
  for (const sx of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, L * 0.62), mat);
    strip.position.set(sx * (W / 2 - 0.02), 0.12, 0);
    g.add(strip);
  }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, L * 0.82), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.38, toneMapped: false, depthWrite: false }));
  under.rotation.x = -Math.PI / 2; under.position.y = 0.055;
  g.add(under);
  car.group.add(g);
  car.neonGroup = g;
}
function renderShop() {
  if (!shopOpen) return;
  const place = placeById(shopOpen);
  if (!place) { closeShop(false); return; }
  setText(els.shopKicker, place.mode === 'car' ? 'SERVICE AU VOLANT' : 'COMPTOIR');
  setText(els.shopTitle, place.name);
  setText(els.shopCash, cheatInvincible ? '∞' : formatMoney(money));
  els.shopResult.textContent = shopResult;
  els.shopResult.className = 'shop-result ' + shopResultKind;
  const car = currentCar;
  let sub = place.sub, html = '';
  const B = shopBtn;
  if (place.id === 'armurerie') {
    sub = 'Munitions, protections et soins. Tout est livré immédiatement.';
    const packs = [['9 mm', 'Pistolet', 60, 60], ['.44', 'Revolver', 36, 120], ['SMG', 'Vector', 150, 140], ['Fusil à pompe', 'Cartouches', 36, 110], ['Carabine', 'Assaut', 150, 160], ['Précision', 'Fusil sniper', 25, 200]];
    html = packs.map((p, i) => B('ammo' + i, 'Munitions ' + p[0], `+${p[2]} pour le ${p[1].toLowerCase()}`, p[3])).join('');
    html += B('ammopack', 'Pack munitions complet', 'Toutes les réserves au maximum', 700);
    html += B('armor', 'Gilet pare-balles', 'Armure au maximum (100)', 350, { owned: player.armor >= player.maxArmor });
    html += B('medkit', 'Trousse de soin', 'Santé au maximum', 150, { owned: player.health >= player.maxHealth });
  } else if (place.id === 'vetements') {
    sub = 'Choisissez une tenue : elle s\'affiche tout de suite sur votre personnage.';
    html = OUTFIT_SHOP.map(([id, label, s]) => {
      const owned = playerOutfitId === id;
      return B('outfit:' + id, label, s, OUTFIT_PRICES[id] || 0, { owned, priceText: owned ? 'Porté' : (OUTFIT_PRICES[id] ? undefined : 'Gratuit') });
    }).join('');
  } else if (place.id === 'barbier') {
    sub = 'Coiffure, couvre-chef et lunettes. Le résultat est immédiat.';
    html = `<div class="shop-swatches">${HAIR_SHOP.map(([label, hex]) => shopSwatch('hair:' + hex, hex, label, playerCustom.hair === hex ? 'Porté' : '$90')).join('')}</div>`;
    html += B('hat:base', 'Couvre-chef d\'origine', 'Celui de votre tenue actuelle', 0, { owned: playerCustom.hat === 'base' });
    html += B('hat:cap', 'Casquette', 'Casquette bleu marine', 110, { owned: playerCustom.hat === 'cap' });
    html += B('hat:beanie', 'Bonnet', 'Bonnet rouge tricoté', 90, { owned: playerCustom.hat === 'beanie' });
    html += B('hat:none', 'Tête nue', 'Sans rien sur la tête', 0, { owned: playerCustom.hat === 'none', priceText: 'Gratuit' });
    html += B('shades:on', 'Lunettes de soleil', 'Verres teintés', 130, { owned: playerCustom.sunglasses });
    html += B('shades:off', 'Retirer les lunettes', 'Retour à visage découvert', 0, { disabled: !playerCustom.sunglasses, priceText: 'Gratuit' });
  } else if (place.id === 'casino') {
    sub = 'Bienvenue au Mirage. Machines à sous et roulette européenne : les gains sont versés tout de suite.';
    html = B('slots:50', 'Machine à sous', 'Mise 50 $ · jusqu\'à ×20', 50);
    html += B('slots:100', 'Machine à sous', 'Mise 100 $ · jusqu\'à ×20', 100);
    html += B('slots:250', 'Machine à sous', 'Mise 250 $ · jusqu\'à ×20', 250);
    html += B('rl:red:100', 'Roulette — Rouge', 'Mise 100 $ · paiement ×2', 100);
    html += B('rl:black:100', 'Roulette — Noir', 'Mise 100 $ · paiement ×2', 100);
    html += B('rl:even:100', 'Roulette — Pair', 'Mise 100 $ · paiement ×2', 100);
    html += B('rl:odd:100', 'Roulette — Impair', 'Mise 100 $ · paiement ×2', 100);
    html += B('rl:num:50', 'Roulette — Numéro porte-bonheur', 'Mise 50 $ · paiement ×36', 50);
    html += B('rob', 'Braquer la caisse', 'Butin aléatoire · alarme · 2 étoiles de recherche', 0, { priceText: '⚠ Risqué' });
  } else if (place.id === 'superette') {
    sub = 'De quoi tenir la journée : soins, énergie et trousses de secours.';
    html = B('snack', 'Snack salé', '+35 points de vie', 30, { disabled: player.health >= player.maxHealth });
    html += B('sandwich', 'Sandwich complet', '+70 points de vie', 70, { disabled: player.health >= player.maxHealth });
    html += B('energy', 'Boisson énergisante', 'Sprint accéléré pendant 1 minute', 45, { owned: energyTimer > 0, priceText: 'Déjà active' });
    html += B('kit', 'Trousse de soin', 'Santé au maximum', 120, { owned: player.health >= player.maxHealth });
    html += B('rob', 'Braquer la caisse', 'Butin aléatoire · alarme · 2 étoiles de recherche', 0, { priceText: '⚠ Risqué' });
  } else if (place.id === 'concession') {
    sub = 'Les modèles achetés sont livrés sur la route, devant la concession.';
    const busy = delivery && !delivery.car;
    html = DEALER_ORDER.map((id) => {
      const t = CAR_TYPES[id];
      const speed = Math.round(t.maxSpeed * 3.6);
      return B('car:' + id, t.label, `${speed} km/h · accélération ${t.accel.toFixed(0)}/10`, CAR_PRICES[id] || 5000, { disabled: busy });
    }).join('');
    if (busy) sub += ' Une livraison est déjà en cours.';
  } else if (place.id === 'tuning') {
    if (!car) sub = 'Entrez avec un véhicule pour le personnaliser.';
    else {
      sub = `${car.label} · personnalisez la peinture, ajoutez des néons ou réparez la carrosserie.`;
      html = `<div class="shop-swatches">${PAINT_SHOP.map(([label, hex]) => shopSwatch('paint:' + hex, hex, label, car.color === hex ? 'Actuelle' : '$250')).join('')}</div>`;
      html += B('neon:on', 'Néons sous la caisse', 'Éclairage violet autour du véhicule', 400, { owned: car.neonColor != null });
      html += B('neon:off', 'Retirer les néons', 'Éteint et démonte les néons', 0, { disabled: car.neonColor == null, priceText: 'Gratuit' });
      html += B('repair', 'Réparation complète', 'Carrosserie à 100 %', 200, { disabled: car.health >= 100 });
    }
  } else if (place.id === 'station') {
    if (!car) sub = 'Présentez un véhicule pour l\'entretien.';
    else {
      sub = `${car.label} · état de la carrosserie : ${Math.round(car.health)} %.`;
      html = B('repair', 'Réparation complète', 'Carrosserie à 100 %', 180, { disabled: car.health >= 100 });
      html += B('repair-mini', 'Petit entretien', '+45 % de carrosserie', 70, { disabled: car.health >= 100 });
      html += B('coffee', 'Café et snack', '+25 points de vie', 25, { disabled: player.health >= player.maxHealth });
      html += B('rob', 'Braquer la caisse', 'Butin aléatoire · alarme · 2 étoiles de recherche', 0, { priceText: '⚠ Risqué' });
    }
  } else if (place.id === 'fourriere') {
    if (!car) sub = 'Amenez un véhicule pour le revendre.';
    else {
      const no = car.isMission || car.type.police;
      sub = no ? `${car.label} · ce véhicule n'est pas repris.` : `${car.label} · reprise immédiate, payée comptant.`;
      html = B('sell', 'Vendre le véhicule', no ? 'Véhicule non repris' : `Reprise de votre ${car.label}`, no ? 0 : carSellValue(car), { disabled: no, gain: !no });
    }
  }
  setText(els.shopSub, sub);
  els.shopBody.innerHTML = html;
}
function shopSay(text, kind = 'good') {
  shopResult = text; shopResultKind = kind;
  renderShop();
}
function shopPay(price) {
  if (money < price) { shopSay('Pas assez d\'argent.', 'bad'); return false; }
  if (price > 0) addMoney(-price, false);
  return true;
}
function buyOwnedCar(typeKey) {
  const price = CAR_PRICES[typeKey];
  if (!price || !CAR_TYPES[typeKey]) return;
  if (delivery && !delivery.car) { shopSay('Une livraison est déjà en cours. Attendez-la.', 'bad'); return; }
  if (!shopPay(price)) return;
  delivery = { typeKey, t: 2.4, total: 2.4, car: null };
  const label = CAR_TYPES[typeKey].label;
  closeShop();
  toast(`Nova Motors : ${label} livrée sur la route, près de vous.`, 'good', 3600);
  audio.pickup();
}
function shopAction(item) {
  const place = placeById(shopOpen);
  if (!place) return;
  const car = currentCar;
  if (item.startsWith('ammo')) {
    const idx = Number(item.slice(4));
    if (item === 'ammopack') {
      if (!shopPay(700)) return;
      for (let i = 0; i < WEAPONS.length; i++) reserve[i] = Math.max(reserve[i], WEAPONS[i].mag * 6);
      ammo = ammo.map((a, i) => Math.max(a, WEAPONS[i].mag));
      updateWeaponHUD();
      shopSay('Pack complet livré : toutes les réserves sont pleines.', 'good');
      return;
    }
    const amounts = [60, 36, 150, 36, 150, 25], prices = [60, 120, 140, 110, 160, 200];
    if (!shopPay(prices[idx])) return;
    reserve[idx] += amounts[idx];
    updateWeaponHUD();
    shopSay(`+${amounts[idx]} munitions livrées.`, 'good');
  } else if (item === 'armor') {
    if (player.armor >= player.maxArmor) { shopSay('Votre gilet est déjà neuf.', 'bad'); return; }
    if (!shopPay(350)) return;
    player.armor = player.maxArmor;
    shopSay('Gilet pare-balles enfilé.', 'good');
  } else if (item === 'medkit' || item === 'kit') {
    if (player.health >= player.maxHealth) { shopSay('Vous êtes déjà en pleine forme.', 'bad'); return; }
    if (!shopPay(item === 'kit' ? 120 : 150)) return;
    player.health = player.maxHealth;
    shopSay('Soins appliqués : santé au maximum.', 'good');
  } else if (item === 'snack' || item === 'sandwich' || item === 'coffee') {
    const def = item === 'snack' ? [30, 35, 'Snack mangé'] : item === 'sandwich' ? [70, 70, 'Sandwich mangé'] : [25, 25, 'Café bu'];
    if (player.health >= player.maxHealth) { shopSay('Vous n\'avez plus faim.', 'bad'); return; }
    if (!shopPay(def[0])) return;
    player.health = Math.min(player.maxHealth, player.health + def[1]);
    shopSay(`${def[2]} : +${def[1]} vie.`, 'good');
  } else if (item === 'energy') {
    if (energyTimer > 0) { shopSay('Vous êtes déjà sous énergie.', 'bad'); return; }
    if (!shopPay(45)) return;
    energyTimer = 60;
    shopSay('Boisson énergisante : sprint accéléré pendant 1 minute.', 'good');
  } else if (item.startsWith('outfit:')) {
    const id = item.slice(7);
    if (!OUTFIT_SETS[id] || playerOutfitId === id) return;
    if (!shopPay(OUTFIT_PRICES[id] || 0)) return;
    playerOutfitId = id; save.outfit = id; writeSave();
    rebuildPlayerHuman(currentPlayerOutfit());
    shopSay('Tenue enfilée.', 'good');
  } else if (item.startsWith('hair:')) {
    const hex = Number(item.slice(5));
    if (playerCustom.hair === hex) return;
    if (!shopPay(90)) return;
    playerCustom.hair = hex; save.custom = { ...playerCustom }; writeSave();
    rebuildPlayerHuman(currentPlayerOutfit());
    shopSay('Nouvelle couleur de cheveux.', 'good');
  } else if (item.startsWith('hat:')) {
    const hat = item.slice(4);
    if (playerCustom.hat === hat) return;
    if (!shopPay({ base: 0, cap: 110, beanie: 90, none: 0 }[hat] || 0)) return;
    playerCustom.hat = hat; save.custom = { ...playerCustom }; writeSave();
    rebuildPlayerHuman(currentPlayerOutfit());
    shopSay('Couvre-chef changé.', 'good');
  } else if (item.startsWith('shades:')) {
    const on = item.endsWith('on');
    if (playerCustom.sunglasses === on) return;
    if (!shopPay(on ? 130 : 0)) return;
    playerCustom.sunglasses = on; save.custom = { ...playerCustom }; writeSave();
    rebuildPlayerHuman(currentPlayerOutfit());
    shopSay(on ? 'Lunettes de soleil mises.' : 'Lunettes retirées.', 'good');
  } else if (item === 'rob') {
    const loot = 180 + Math.round(Math.random() * 260);
    const pname = place.name;
    addMoney(loot, true);
    closeShop();
    addWanted(2, 'Braquage de ' + pname);
    showBanner('BRAQUAGE', 'Caisse vidée', `Butin : ${formatMoney(loot)} · la police est prévenue`, '', 2800);
    toast(`Braquage de ${pname} : ${formatMoney(loot)} volés. Fuyez !`, 'bad', 3000);
    audio.radioBlip();
  } else if (item.startsWith('slots:')) {
    const bet = Number(item.split(':')[1]);
    if (!shopPay(bet)) return;
    const reels = ['🍒', '🔔', '💎', '7️⃣', '⭐', '🍀'];
    const pick = () => reels[Math.floor(Math.random() * reels.length)];
    const a = pick(); let b = pick(), c = pick();
    if (Math.random() < 0.3) { b = a; if (Math.random() < 0.32) c = a; }
    let mult = 0;
    if (a === b && b === c) mult = a === '7️⃣' ? 20 : a === '💎' ? 10 : 5;
    else if (a === b || b === c || a === c) mult = 2;
    const win = Math.round(bet * mult);
    if (win > 0) addMoney(win, false);
    shopSay(`${a} ${b} ${c} — ${win > 0 ? 'gain ' + formatMoney(win) : 'perdu'}`, win > 0 ? 'good' : 'bad');
  } else if (item.startsWith('rl:')) {
    const [, kind, betStr] = item.split(':');
    const bet = Number(betStr);
    if (!shopPay(bet)) return;
    const n = Math.floor(Math.random() * 37);
    const reds = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
    let win = 0, extra = '';
    if (kind === 'red' && reds.has(n)) win = bet * 2;
    else if (kind === 'black' && n !== 0 && !reds.has(n)) win = bet * 2;
    else if (kind === 'even' && n !== 0 && n % 2 === 0) win = bet * 2;
    else if (kind === 'odd' && n % 2 === 1) win = bet * 2;
    else if (kind === 'num') { const lucky = 1 + Math.floor(Math.random() * 36); extra = ` (votre numéro : ${lucky})`; if (n === lucky) win = bet * 36; }
    if (win > 0) addMoney(win, false);
    const col = n === 0 ? 'vert' : (reds.has(n) ? 'rouge' : 'noir');
    shopSay(`Tirage : ${n} ${col}${extra} — ${win > 0 ? 'gain ' + formatMoney(win) : 'perdu'}`, win > 0 ? 'good' : 'bad');
  } else if (item.startsWith('car:')) {
    buyOwnedCar(item.slice(4));
  } else if (item.startsWith('paint:')) {
    if (!car) return;
    const hex = Number(item.slice(6));
    if (car.color === hex) return;
    if (!shopPay(250)) return;
    car.repaint(hex);
    applyNeon(car, car.neonColor ?? null);
    shopSay('Nouvelle peinture appliquée.', 'good');
  } else if (item === 'neon:on') {
    if (!car || car.neonColor != null) return;
    if (!shopPay(400)) return;
    applyNeon(car, 0x8a3dff);
    shopSay('Néons installés.', 'good');
  } else if (item === 'neon:off') {
    if (!car || car.neonColor == null) return;
    applyNeon(car, null);
    shopSay('Néons retirés.', 'good');
  } else if (item === 'repair' || item === 'repair-mini') {
    if (!car || car.health >= 100) return;
    const full = item === 'repair';
    if (!shopPay(full ? (place.id === 'station' ? 180 : 200) : 70)) return;
    car.health = full ? 100 : Math.min(100, car.health + 45);
    if (full) { car.wrecked = false; car.exploded = false; car.smokeTimer = 0; }
    shopSay(full ? 'Carrosserie réparée à 100 %.' : 'Petit entretien fait : carrosserie consolidée.', 'good');
  } else if (item === 'sell') {
    if (!car) return;
    if (car.isMission || car.type.police) { shopSay('Ce véhicule n\'est pas repris.', 'bad'); return; }
    const price = carSellValue(car), label = car.label;
    addMoney(price, true);
    exitCar(true);
    removeCar(car);
    closeShop();
    toast(`Fourrière : ${label} vendue pour ${formatMoney(price)}.`, 'good', 3200);
  }
}
if (els.shopClose) els.shopClose.addEventListener('click', () => { audio.uiClick(); closeShop(); });
if (els.shopBody) els.shopBody.addEventListener('click', (e) => {
  const el = e.target && e.target.closest ? e.target.closest('[data-item]') : null;
  if (!el || el.disabled) return;
  audio.uiClick();
  shopAction(el.dataset.item);
});

/* ---- Base militaire Fort Nova : soldats, véhicules et zone interdite ---- */
const BASE = world.base;
const baseGuards = [];
let baseEnterCd = 0;
const BASE_GUARD_SPOTS = [[-6.5, -23, 0], [6.5, -23, 0], [0, -18.5, Math.PI], [10, -13, 0.4], [-9, -12, -0.4], [21, -12, 0], [-12, -25, 0], [9, -27, 0]];
function ensureBaseGuards() {
  for (const g of [...baseGuards]) removePed(g);
  baseGuards.length = 0;
  if (!BASE) return;
  for (const [ox, oz, hd] of BASE_GUARD_SPOTS) {
    const p = new Ped(scene, world, {
      role: 'cop', x: BASE.cx + ox, z: BASE.cz + oz, heading: hd,
      outfit: { ...MILITARY_OUTFIT, scale: 1.0 }, health: 120, gun: true, state: 'idle',
    });
    p.isSoldier = true; p.idleHeading = hd; p.hostile = false; p.alerted = false; p.onShoot = copShoot;
    peds.push(p); baseGuards.push(p);
  }
}
function resetBaseGuards() {
  if (!BASE) return;
  baseGuards.forEach((g, i) => {
    if (g.isDead) return;
    const [ox, oz, hd] = BASE_GUARD_SPOTS[i % BASE_GUARD_SPOTS.length];
    g.pos.set(BASE.cx + ox, world.surfaceHeight(BASE.cx + ox, BASE.cz + oz), BASE.cz + oz);
    g.heading = hd; g.idleHeading = hd; g.hostile = false; g.alerted = false; g.state = 'idle'; g.speed = 0; g.fleeTimer = 0; g.threat = null;
  });
}
const BASE_VEHICLES = [['offroad', -2.5, -21, Math.PI, 0x4f5c3c], ['pickup', 4.5, -21, Math.PI, 0x55613f], ['pickup', 3, -8.5, Math.PI / 2, 0x55613f], ['suv', 8.5, -5, 0, 0x3f4a34], ['van', -3, -13.5, Math.PI / 2, 0x4a5638]];
function createMilitaryVehicles() {
  if (!BASE) return;
  for (const [typeKey, ox, oz, heading, color] of BASE_VEHICLES) {
    const spot = { x: BASE.cx + ox, z: BASE.cz + oz, heading };
    const car = new Car(scene, typeKey, { world, x: spot.x, z: spot.z, heading, color });
    car.makeParked(); car.military = true; car.parkSpot = spot;
    cars.push(car);
  }
}
function resetMilitaryVehicles() {
  for (const car of cars) if (car.military && car.parkSpot) resetCarTo(car, car.parkSpot);
}
function updateMilitaryBase(dt) {
  if (baseEnterCd > 0) baseEnterCd -= dt;
  if (!BASE || mode !== 'playing') return;
  const inside = Math.abs(player.pos.x - BASE.cx) < BASE.inner && Math.abs(player.pos.z - BASE.cz) < BASE.inner;
  if (inside && playerOutfitId !== 'soldat' && wanted.stars < 5 && baseEnterCd <= 0) {
    baseEnterCd = 14;
    addWanted(5, 'Intrusion à Fort Nova');
    showBanner('FORT NOVA', 'ALERTE MAXIMALE', 'Zone militaire interdite : la garnison vous a repéré.');
    toast('Intrusion à Fort Nova : la garnison est alertée !', 'bad', 3000);
    audio.radioBlip();
  }
}

/* ------------------------------------------------------------------ */
/* Player on foot                                                      */
/* ------------------------------------------------------------------ */
let activeMission = null;
let holdProgress = 0;
let stepTimer = 0;

function updatePlayerOnFoot(dt) {
  let ix = 0, iz = 0;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) iz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
  if (isTouch && touchState.active) { ix += touchState.x; iz += -touchState.y; }
  let len = Math.hypot(ix, iz);
  if (len > 1) { ix /= len; iz /= len; len = 1; }
  const aiming = !isTouch && mouse.right;
  const sprint = (keys.has('ShiftLeft') || keys.has('ShiftRight') || touchState.sprint) && !aiming;
  if (energyTimer > 0) energyTimer = Math.max(0, energyTimer - dt);
  const targetSpeed = len < 0.05 ? 0 : aiming ? 2.3 : sprint ? (energyTimer > 0 ? 7.6 : 6.3) : 3.6;
  const fX = Math.sin(lookYaw), fZ = Math.cos(lookYaw);
  const rX = -Math.cos(lookYaw), rZ = Math.sin(lookYaw);
  let mx = fX * iz + rX * ix, mz = fZ * iz + rZ * ix;
  const ml = Math.hypot(mx, mz);
  if (ml > 1) { mx /= ml; mz /= ml; }
  const k = 1 - Math.exp(-dt * 14);
  player.vx += (mx * targetSpeed - player.vx) * k;
  player.vz += (mz * targetSpeed - player.vz) * k;

  if (jumpQueued) {
    if (player.onGround) { player.vy = 5.7; player.onGround = false; audio.jump(); }
    jumpQueued = false;
  }
  if (!player.onGround) {
    player.vy -= 15.5 * dt;
    player.jumpY += player.vy * dt;
    if (player.jumpY <= 0) { player.jumpY = 0; player.vy = 0; player.onGround = true; audio.footstep(true); }
  }

  player.pos.x += player.vx * dt;
  player.pos.z += player.vz * dt;
  const p = { x: player.pos.x, z: player.pos.z };
  const res = world.resolveCircle(p, 0.42);
  player.pos.x = p.x; player.pos.z = p.z;
  if (res.hit) {
    const vn = player.vx * res.nx + player.vz * res.nz;
    if (vn < 0) { player.vx -= res.nx * vn; player.vz -= res.nz * vn; }
  }
  player.pos.y = world.surfaceHeight(player.pos.x, player.pos.z);

  const aimingPose = aiming || aimTimer > 0 || !!reload;
  let targetHeading = player.heading;
  if (aiming) targetHeading = lookYaw;
  else if (len > 0.08) targetHeading = Math.atan2(mx, mz);
  else if (aimTimer > 0) targetHeading = lookYaw;
  player.heading += wrapAngle(targetHeading - player.heading) * Math.min(1, dt * 12);
  if (aiming) aimTimer = Math.max(aimTimer, 0.35);

  const hs = Math.hypot(player.vx, player.vz);
  player.speed = hs;
  playerHuman.root.position.set(player.pos.x, player.pos.y + player.jumpY, player.pos.z);
  playerHuman.root.rotation.set(0, player.heading, 0);
  syncPlayerVisibility();
  playerHuman.animate(dt, hs, { aim: aimingPose, aimPitch: lookPitch });
  if (player.onGround && hs > 0.6) {
    stepTimer -= dt;
    if (stepTimer <= 0) { audio.footstep(hs > 4.5); stepTimer = hs > 4.5 ? 0.29 : 0.46; }
  } else stepTimer = 0.12;
}

/* ------------------------------------------------------------------ */
/* Téléphone NovaPhone                                                 */
/* ------------------------------------------------------------------ */
const CAR_ORDER = [
  'cinq', 'mini', 'gti', 'hatch', 'sedan', 'ev', 'etoile', 'luxcoupe', 'coupeM', 'roadster', 'grantour',
  'fiamma', 'toro', 'sports', 'muscle', 'super', 'suv', 'suvcoupe', 'classeg', 'offroad', 'pickup', 'pickus',
  'van', 'taxi', 'limo', 'police',
];
const PHONE_CAR_TAGS = {
  cinq: 'Citadine rétro · style Fiat 500', mini: 'Mini citadine', gti: 'Compacte sportive', hatch: 'Compacte', sedan: 'Familiale',
  ev: 'Berline électrique', etoile: 'Berline de luxe · style Mercedes', luxcoupe: 'Grand coupé de luxe', coupeM: 'Coupé sportif',
  roadster: 'Sportive intemporelle', grantour: 'Grand tourisme', fiamma: 'Supercar · style Ferrari', toro: 'Supercar · style Lamborghini',
  sports: 'Coupé sportif', muscle: 'Muscle car V8', super: 'Hypercar', suv: '4x4 urbain', suvcoupe: 'SUV coupé de luxe',
  classeg: '4x4 carré de luxe · style Classe G', offroad: 'Tout-terrain', pickup: 'Camionnette', pickus: 'Gros pick-up américain',
  van: 'Utilitaire', taxi: 'Taxi Nova', limo: 'Limousine', police: 'Police NCPD',
};
const PHONE_ICON_CAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11l1.7-4.4A2 2 0 0 1 8.6 5.3h6.8a2 2 0 0 1 1.9 1.3L19 11h.5A1.5 1.5 0 0 1 21 12.5V17a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H6v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4.5A1.5 1.5 0 0 1 4.5 11H5zm2.2 0h9.6l-1.2-3.2a.6.6 0 0 0-.6-.4H8.9a.6.6 0 0 0-.6.4L7.2 11zM6.8 14.3a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2zm10.4 0a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2z"/></svg>';
const PHONE_ICON_CONTACT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4zm0 2c-4 0-7.4 2.2-7.4 5v1.2c0 .7.6 1.3 1.3 1.3h12.2c.7 0 1.3-.6 1.3-1.3V19c0-2.8-3.4-5-7.4-5z"/></svg>';
const PHONE_ICON_BANK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6L2.6 7.4v1.9h18.8V7.4L12 2.6zM4.6 10.6v7.2h2.4v-7.2H4.6zm4.2 0v7.2h2.4v-7.2H8.8zm4.4 0v7.2h2.4v-7.2h-2.4zm4.2 0v7.2h2.4v-7.2h-2.4zM2.6 19.1v2.3h18.8v-2.3H2.6z"/></svg>';
const PHONE_ICON_STOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20h18v-2H3v2zm1.4-4.2l4.2-4.6 3.3 2.8 5-5.9 2.9 2.4 1.3-1.5-4.4-3.7-4.7 5.6-3.2-2.7-5.8 6.4 1.4 1.2z"/></svg>';
const PHONE_ICON_JOB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.2 4.6h5.6a2 2 0 0 1 2 2V8h2.1A1.6 1.6 0 0 1 20.5 9.6v8.8a1.6 1.6 0 0 1-1.6 1.6H5.1a1.6 1.6 0 0 1-1.6-1.6V9.6A1.6 1.6 0 0 1 5.1 8h2.1V6.6a2 2 0 0 1 2-2zm.4 3.4h4.8V6.8H9.6V8z"/></svg>';

/* ---- Banque (Livret Nova), Bourse et missions annexes ---- */
const STOCK_DEFS = [
  { id: 'NVC', name: 'Nova Construction', base: 84, drift: 0.003 },
  { id: 'MRG', name: 'Mirage Loisirs', base: 132, drift: 0.005 },
  { id: 'ATL', name: 'Atlantique Énergie', base: 57, drift: 0.001 },
  { id: 'ZEN', name: 'Zenith Tech', base: 210, drift: 0.006 },
  { id: 'FRT', name: 'Fort Nova Industries', base: 96, drift: 0.002 },
];
let bankBalance = save.bank || 0;
const stocks = {};
for (const s of STOCK_DEFS) {
  const sv = (save.stocks && save.stocks[s.id]) || {};
  const p = Number.isFinite(+sv.price) ? Math.max(4, Math.min(900, +sv.price)) : s.base;
  stocks[s.id] = { price: p, open: p, shares: Math.max(0, Math.round(+sv.shares) || 0) };
}
let stockTimer = 3, bankInterestT = 45, stocksDirty = false;
function persistFinance() {
  save.bank = Math.round(bankBalance);
  save.stocks = {};
  for (const id in stocks) save.stocks[id] = { price: Math.round(stocks[id].price * 100) / 100, shares: stocks[id].shares };
  writeSave();
}
function tickStocks(dt) {
  stockTimer -= dt;
  if (stockTimer > 0) return;
  stockTimer = 3;
  for (const d of STOCK_DEFS) {
    const st = stocks[d.id];
    st.open = st.price;
    const shock = Math.random() < 0.06 ? (Math.random() - 0.5) * 0.22 : 0;
    st.price = Math.max(4, Math.min(900, st.price * (1 + d.drift + (Math.random() - 0.5) * 0.06 + shock)));
  }
  stocksDirty = true;
}
function stockBuy(id) {
  const st = stocks[id]; if (!st) return;
  const cost = st.price;
  if (money < cost) { toast('Pas assez d\'argent pour cette action.', 'bad', 2200); return; }
  addMoney(-cost, false);
  st.shares += 1; persistFinance();
  audio.pickup();
  toast(`Bourse : 1 action ${id} achetée pour ${formatMoney(cost)}.`, 'good', 2200);
}
function stockSell(id) {
  const st = stocks[id]; if (!st) return;
  if (st.shares <= 0) { toast('Vous ne détenez aucune action ' + id + '.', 'bad', 2200); return; }
  const gain = st.price;
  st.shares -= 1;
  addMoney(gain, true); persistFinance();
  audio.pickup();
  toast(`Bourse : 1 action ${id} vendue pour ${formatMoney(gain)}.`, 'good', 2200);
}
function bankMove(deposit, amount) {
  if (deposit) {
    const amt = amount === 'all' ? (cheatInvincible ? 1000 : Math.floor(money)) : Math.min(amount, Math.floor(money));
    if (amt <= 0) { toast('Pas assez d\'argent liquide.', 'bad', 2200); return; }
    addMoney(-amt, false); bankBalance += amt;
    toast(`Livret Nova : ${formatMoney(amt)} déposés.`, 'good', 2200);
  } else {
    const amt = amount === 'all' ? Math.round(bankBalance) : Math.min(amount, Math.round(bankBalance));
    if (amt <= 0) { toast('Le livret est vide.', 'bad', 2200); return; }
    bankBalance -= amt; addMoney(amt, true);
    toast(`Livret Nova : ${formatMoney(amt)} retirés.`, 'good', 2200);
  }
  persistFinance(); audio.uiClick();
}
function renderPhonePage(page) {
  if (page === 'bank') {
    return `<div class="phone-bar"><button class="phone-back" data-act="back" aria-label="Retour">‹</button><b>Livret Nova</b><span class="phone-cash">${formatMoney(bankBalance)}</span></div>
      <p class="phone-sub">Épargne rémunérée : +2 % toutes les 45 secondes (dès 100 $). Argent liquide : ${moneyLabel()}.</p>
      <div class="phone-list">
        <button class="phone-item" data-act="bank" data-id="dep:500"><span>Déposer 500 $</span><small>Sur le livret</small></button>
        <button class="phone-item" data-act="bank" data-id="dep:1000"><span>Déposer 1 000 $</span><small>Sur le livret</small></button>
        <button class="phone-item" data-act="bank" data-id="dep:all"><span>Tout déposer</span><small>${moneyLabel()}</small></button>
        <button class="phone-item" data-act="bank" data-id="wd:500"><span>Retirer 500 $</span><small>En espèces</small></button>
        <button class="phone-item" data-act="bank" data-id="wd:all"><span>Tout retirer</span><small>${formatMoney(Math.round(bankBalance))}</small></button>
      </div>`;
  }
  if (page === 'bourse') {
    let value = 0;
    for (const d of STOCK_DEFS) value += stocks[d.id].price * stocks[d.id].shares;
    return `<div class="phone-bar"><button class="phone-back" data-act="back" aria-label="Retour">‹</button><b>Bourse</b><span class="phone-cash">${formatMoney(value)}</span></div>
      <p class="phone-sub">Cours mis à jour toutes les 3 s. Achetez bas, vendez haut. Espèces : ${moneyLabel()}.</p>
      <div class="phone-list">${STOCK_DEFS.map((d) => {
        const st = stocks[d.id];
        const chg = st.open > 0 ? ((st.price - st.open) / st.open) * 100 : 0;
        const arrow = chg > 0.05 ? '▲' : chg < -0.05 ? '▼' : '■';
        const cls = chg > 0.05 ? 'up' : chg < -0.05 ? 'down' : 'flat';
        return `<div class="phone-row"><div class="phone-row-info"><span>${d.id} · ${d.name}</span><small>${st.price.toFixed(2).replace('.', ',')} $ <i class="${cls}">${arrow} ${Math.abs(chg).toFixed(1).replace('.', ',')} %</i> · ${st.shares} action${st.shares > 1 ? 's' : ''}</small></div><button class="phone-mini" data-act="stock" data-id="buy:${d.id}">Acheter</button><button class="phone-mini sell" data-act="stock" data-id="sell:${d.id}" ${st.shares <= 0 ? 'disabled' : ''}>Vendre</button></div>`;
      }).join('')}</div>`;
  }
  if (page === 'jobs') {
    if (missionIndex < 4) {
      return `<div class="phone-bar"><button class="phone-back" data-act="back" aria-label="Retour">‹</button><b>Missions annexes</b></div>
        <div class="phone-deliver"><div class="phone-deliver-icon">${PHONE_ICON_JOB}</div><h3>Contrats de Malik en cours</h3><p>Terminez les 4 contrats de Malik pour débloquer les missions annexes : taxi, ambulance, coursier.</p></div>`;
    }
    if (sideJob) {
      const jd = JOB_DEFS[sideJob.type];
      return `<div class="phone-bar"><button class="phone-back" data-act="back" aria-label="Retour">‹</button><b>Missions annexes</b></div>
        <div class="phone-deliver"><div class="phone-deliver-icon">${PHONE_ICON_JOB}</div><h3>${jd.label}</h3><p>${sideJob.step === 'pickup' ? jd.tip : 'Livrez la course au point indiqué sur la carte.'} Paye : ${formatMoney(sideJob.pay)} · Temps restant : ${Math.max(0, Math.ceil(sideJob.timeLeft))} s</p><button class="phone-item" data-act="job" data-id="cancel"><span>Abandonner la mission</span><small>Sans paye</small></button></div>`;
    }
    return `<div class="phone-bar"><button class="phone-back" data-act="back" aria-label="Retour">‹</button><b>Missions annexes</b></div>
      <p class="phone-sub">Des petits boulots sans fin, payés comptant. Choisissez-en un : le repère s'affiche sur la carte.</p>
      <div class="phone-list">${Object.keys(JOB_DEFS).map((id) => { const jd = JOB_DEFS[id]; return `<button class="phone-item" data-act="job" data-id="${id}"><span>${jd.label}</span><small>${jd.pay} $ ${jd.needCar ? '· en véhicule' : ''}</small></button>`; }).join('')}</div>`;
  }
  return '';
}

/* ---- Missions annexes : taxi, ambulance, coursier ---- */
const JOB_DEFS = {
  taxi: { label: 'Chauffeur de taxi', icon: 'T', color: '#ffd23f', pay: 320, time: 130, needCar: true, pickup: 'Client', tip: 'Prenez le client à bord de votre véhicule, puis déposez-le à sa destination.' },
  ambulance: { label: 'Ambulance', icon: '+', color: '#ff6b6b', pay: 420, time: 140, needCar: true, pickup: 'Patient', tip: 'Transportez le patient jusqu\'à l\'hôpital Nova.' },
  coursier: { label: 'Coursier express', icon: '!', color: '#39d5ff', pay: 260, time: 100, needCar: false, pickup: 'Colis', tip: 'Récupérez le colis puis livrez-le au destinataire.' },
};
let sideJob = null;
function nearestRoadPoint(x, z) {
  let best = ROAD_POINTS[0], bd = 1e9;
  for (const p of ROAD_POINTS) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
  return best;
}
function restoreFreeRoam() {
  markers.clear();
  hideMissionProgress(); hidePrompt(); promptContext = null;
  setPrimaryMarker({ x: SPOTS.malik.x, z: SPOTS.malik.z, icon: 'M', color: '#ffd23f', radius: 2.8, label: 'Contrats de Malik' });
  setMissionCard('MODE LIBRE', 'Contrats de Malik', "Malik propose des livraisons sans fin. Rejoignez l'atelier au Parc Nova.");
}
function cancelSideJob(silent = false) {
  if (!sideJob) return;
  sideJob = null;
  if (!silent) { restoreFreeRoam(); toast('Mission annexe abandonnée.', 'info', 2200); }
}
function startJob(type) {
  const jd = JOB_DEFS[type];
  if (!jd) return;
  if (missionIndex < 4) { toast('Terminez d\'abord les 4 contrats de Malik.', 'info', 2600); return; }
  if (activeMission && activeMission.step === 'deliver') { toast('Une livraison de Malik est en cours.', 'info', 2600); return; }
  const cand = ROAD_POINTS.filter((p) => { const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z); return d > 55 && d < 240; });
  const from = cand[Math.floor(Math.random() * cand.length)] || ROAD_POINTS[Math.floor(Math.random() * ROAD_POINTS.length)];
  let to;
  if (type === 'ambulance') {
    const hop = nearestRoadPoint(SPOTS.hospital.x, SPOTS.hospital.z);
    to = Math.hypot(hop.x - from.x, hop.z - from.z) > 70 ? hop : null;
  }
  if (!to) {
    const ends = ROAD_POINTS.filter((p) => Math.hypot(p.x - from.x, p.z - from.z) > 95);
    to = ends[Math.floor(Math.random() * ends.length)] || ROAD_POINTS[(ROAD_POINTS.indexOf(from) + 5) % ROAD_POINTS.length];
  }
  sideJob = { type, step: 'pickup', from, to, timeLeft: jd.time, pay: jd.pay };
  markers.clear();
  setPrimaryMarker({ x: from.x, z: from.z, icon: jd.icon, color: jd.color, radius: 5.5, label: jd.pickup });
  setMissionCard('MISSION ANNEXE', jd.label, jd.tip);
  showBanner('MISSION ANNEXE', jd.label, `${jd.pickup} : rejoignez le repère sur la carte.`);
  toast(`${jd.label} : ${jd.pickup} vous attend.`, 'info', 2600);
  audio.radioBlip();
  if (phoneOpen) setPhonePage('jobs');
}
function updateSideJob(dt) {
  const j = sideJob;
  if (!j || missionCooldown > 0) return;
  const jd = JOB_DEFS[j.type];
  j.timeLeft -= dt;
  const pt = j.step === 'pickup' ? j.from : j.to;
  const dx = player.pos.x - pt.x, dz = player.pos.z - pt.z;
  const d = Math.hypot(dx, dz);
  const stopped = currentCar && Math.abs(currentCar.speed) < 8.5;
  const okCar = d < 9.5 && stopped;
  const okFoot = d < 7.0;
  const reached = jd.needCar ? okCar : (okCar || okFoot);
  if (j.step === 'pickup') {
    if (reached) {
      j.step = 'drop';
      setPrimaryMarker({ x: j.to.x, z: j.to.z, icon: jd.icon, color: '#55e58f', radius: 5.5, label: jd.type === 'ambulance' ? 'Hôpital Nova' : (j.type === 'taxi' ? 'Destination' : 'Destinataire') });
      const dropLabel = j.type === 'ambulance' ? 'Hôpital Nova' : (j.type === 'taxi' ? 'Destination' : 'Destinataire');
      setMissionCard('MISSION ANNEXE', jd.label, `LIVREZ : ${dropLabel}. Paye à l'arrivée : ${formatMoney(j.pay)}.`);
      toast(`${jd.pickup} à bord. Livrez au point vert.`, 'good', 2600);
      audio.pickup();
      return;
    }
    if (jd.needCar && d < 30 && !currentCar) setMissionProgress(`${jd.pickup} · ${Math.round(d)} m — prenez un véhicule`, `${Math.max(0, Math.ceil(j.timeLeft))} s`, clamp(j.timeLeft / jd.time, 0, 1), j.timeLeft < 20);
    else setMissionProgress(`${jd.pickup} · ${Math.round(d)} m${jd.needCar ? (currentCar ? ' — arrêtez-vous sur place' : '') : ''}`, `${Math.max(0, Math.ceil(j.timeLeft))} s`, clamp(j.timeLeft / jd.time, 0, 1), j.timeLeft < 20);
  } else {
    if (reached) {
      addMoney(j.pay, true);
      audio.missionComplete();
      const jd2 = jd;
      sideJob = null;
      restoreFreeRoam();
      setMissionCard('MISSION ANNEXE TERMINÉE', jd2.label, 'Prochaine mission dans le menu Jobs du téléphone.');
      showBanner('MISSION ANNEXE TERMINÉE', jd2.label, `+ ${formatMoney(jd2.pay)}`, 'gold', 2800);
      return;
    }
    setMissionProgress(`Livraison · ${Math.round(d)} m${jd.needCar && currentCar ? ' — arrêtez-vous sur place' : ''}`, `${Math.max(0, Math.ceil(j.timeLeft))} s`, clamp(j.timeLeft / jd.time, 0, 1), j.timeLeft < 20);
  }
  if (j.timeLeft <= 0) {
    sideJob = null;
    restoreFreeRoam();
    audio.missionFail();
    toast('Mission annexe échouée : temps écoulé.', 'bad', 2600);
  }
}
function phoneClockText() { return els.clock.textContent || '17:36'; }
function phoneFocusables() { return [...els.phoneView.querySelectorAll('[data-act]')]; }
function applyPhoneFocus() {
  const items = phoneFocusables();
  if (!items.length) { phoneFocus = -1; return; }
  phoneFocus = clamp(phoneFocus, 0, items.length - 1);
  items.forEach((el, i) => el.classList.toggle('focus', i === phoneFocus));
}
function movePhoneFocus(dir) {
  const items = phoneFocusables();
  if (!items.length) return;
  phoneFocus = (phoneFocus + dir + items.length) % items.length;
  applyPhoneFocus();
  const el = items[phoneFocus];
  if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
}
function renderPhone() {
  if (!els.phoneView) return;
  setText(els.phoneClock, phoneClockText());
  if (els.phoneFoot) setText(els.phoneFoot, isTouch ? 'Touchez un élément · ✕ pour fermer' : '↑ ↓ choisir · Entrée valider · P ou Échap fermer');
  let html = '';
  if (phonePage === 'home') {
    html = `<div class="phone-home">
      <div class="phone-logo">NOVA<span>PHONE</span></div>
      <div class="phone-date">NOVA CITY · LUNDI 14 OCTOBRE</div>
      <div class="phone-bigclock">${phoneClockText()}</div>
      <div class="phone-apps">
        <button class="phone-app" data-act="page" data-page="cars">${PHONE_ICON_CAR}<span>Voitures</span></button>
        <button class="phone-app" data-act="page" data-page="contacts">${PHONE_ICON_CONTACT}<span>Contacts</span></button>
        <button class="phone-app" data-act="page" data-page="jobs">${PHONE_ICON_JOB}<span>Jobs</span></button>
        <button class="phone-app" data-act="page" data-page="bank">${PHONE_ICON_BANK}<span>Banque</span></button>
        <button class="phone-app" data-act="page" data-page="bourse">${PHONE_ICON_STOCK}<span>Bourse</span></button>
      </div>
      <div class="phone-home-note">Garage Nova livre une voiture près de vous. Jobs : taxi, ambulance, coursier. Banque : épargne rémunérée. Bourse : achetez et vendez des actions.</div>
    </div>`;
  } else if (phonePage === 'cars') {
    html = `<div class="phone-bar"><button class="phone-back" data-act="back" aria-label="Retour">‹</button><b>Voitures</b><span class="phone-cash">${moneyLabel()}</span></div>
      <p class="phone-sub">Choisissez un modèle. Il arrive sur la route la plus proche.</p>
      <div class="phone-list">${CAR_ORDER.map((id) => `<button class="phone-item" data-act="car" data-id="${id}"><span>${CAR_TYPES[id].label}</span><small>${PHONE_CAR_TAGS[id] || ''}</small></button>`).join('')}</div>`;
  } else if (phonePage === 'contacts') {
    html = `<div class="phone-bar"><button class="phone-back" data-act="back" aria-label="Retour">‹</button><b>Contacts</b></div>
      <div class="phone-list">
        <button class="phone-item" data-act="page" data-page="cars"><span>Garage Nova</span><small>Livrer une voiture</small></button>
        <button class="phone-item" data-act="call" data-id="taxi"><span>Taxi Nova</span><small>Commander un taxi</small></button>
        <button class="phone-item" data-act="call" data-id="malik"><span>Malik</span><small>Mon contrat</small></button>
      </div>`;
  } else if (phonePage === 'delivery') {
    const d = delivery;
    if (!d) {
      html = `<div class="phone-bar"><button class="phone-back" data-act="back" aria-label="Retour">‹</button><b>Livraison</b></div>
        <div class="phone-deliver"><div class="phone-deliver-icon">${PHONE_ICON_CAR}</div><h3>Aucune commande</h3><p>Commandez une voiture au Garage Nova.</p><button class="phone-item" data-act="page" data-page="cars"><span>Commander une voiture</span><small>Voitures</small></button></div>`;
    } else {
      const label = CAR_TYPES[d.typeKey].label;
      const arrived = !!d.car;
      const got = arrived && d.car === currentCar;
      const pct = arrived ? 100 : Math.max(0, Math.min(100, Math.round((1 - d.t / d.total) * 100)));
      const title = got ? 'Véhicule récupéré' : arrived ? `Votre ${label} est livrée` : 'Livraison en cours';
      const text = got ? `${label} · bonne route.` : arrived ? 'Suivez le repère « V » sur la carte. Elle est garée sur la route, près de vous.' : `Un chauffeur du Garage Nova apporte votre ${label}. Restez dans le secteur.`;
      html = `<div class="phone-bar"><button class="phone-back" data-act="back" aria-label="Retour">‹</button><b>Livraison</b></div>
        <div class="phone-deliver ${arrived ? 'done' : ''}"><div class="phone-deliver-icon">${PHONE_ICON_CAR}</div><h3>${title}</h3><p>${text}</p><div class="phone-bar-progress"><i style="width:${pct}%"></i></div></div>`;
    }
  } else if (phonePage === 'message') {
    const m = phoneDialog || { from: 'NovaPhone', initial: 'N', time: 'NOVA CITY', title: 'Message', text: '' };
    html = `<div class="phone-bar"><button class="phone-back" data-act="back" aria-label="Retour">‹</button><b>${m.title}</b></div>
      <div class="phone-msg"><div class="phone-msg-from"><span class="phone-avatar">${m.initial}</span><div><b>${m.from}</b><span>${m.time}</span></div></div><div class="phone-bubble">${m.text}</div></div>`;
  } else if (phonePage === 'bank' || phonePage === 'bourse' || phonePage === 'jobs') {
    html = renderPhonePage(phonePage);
  }
  els.phoneView.innerHTML = html;
  applyPhoneFocus();
}
function setPhonePage(page) {
  if (page === phonePage) { renderPhone(); return; }
  if (phonePage) phoneHistory.push(phonePage);
  phonePage = page; phoneFocus = 0;
  renderPhone();
  if (els.phoneView) els.phoneView.scrollTop = 0;
}
function phoneBack() {
  if (phonePage === 'home') return;
  phonePage = phoneHistory.pop() || 'home'; phoneFocus = 0;
  audio.uiClick();
  renderPhone();
}
function orderCar(id) {
  if (!CAR_TYPES[id]) return;
  if (delivery && !delivery.car) { setPhonePage('delivery'); return; }
  delivery = { typeKey: id, t: 2.4, total: 2.4, car: null };
  setPhonePage('delivery');
  toast('NovaPhone : commande envoyée au Garage Nova.', 'info', 2400);
}
function callContact(id) {
  if (id === 'taxi') {
    if (delivery && !delivery.car) { setPhonePage('delivery'); return; }
    delivery = { typeKey: 'taxi', t: 2.2, total: 2.2, car: null };
    setPhonePage('delivery');
    toast('NovaPhone : un taxi arrive.', 'info', 2400);
  } else if (id === 'malik') {
    const title = els.missionTitle.textContent || 'Contrat';
    const obj = els.missionObjective.textContent || 'Suivez le repère sur la carte.';
    phoneDialog = { from: 'Malik', initial: 'M', time: 'APPEL · NOVA CITY', title: 'Malik', text: `${title} — ${obj}` };
    setPhonePage('message');
  }
}
function activatePhoneEl(el) {
  if (!el) return;
  audio.uiClick();
  const act = el.dataset.act;
  if (act === 'page') setPhonePage(el.dataset.page);
  else if (act === 'back') phoneBack();
  else if (act === 'car') orderCar(el.dataset.id);
  else if (act === 'call') callContact(el.dataset.id);
  else if (act === 'stock') {
    const [what, id] = (el.dataset.id || '').split(':');
    if (what === 'buy') stockBuy(id); else stockSell(id);
    if (phoneOpen && phonePage === 'bourse') renderPhone();
  } else if (act === 'bank') {
    const [what, id] = (el.dataset.id || '').split(':');
    bankMove(what === 'dep', id === 'all' ? 'all' : Number(id) || 0);
    if (phoneOpen && phonePage === 'bank') renderPhone();
  } else if (act === 'job') {
    if (el.dataset.id === 'cancel') { cancelSideJob(false); if (phoneOpen) setPhonePage('jobs'); }
    else startJob(el.dataset.id);
  }
}
function handlePhoneKey(code) {
  if (code === 'ArrowUp' || code === 'KeyZ' || code === 'KeyW') movePhoneFocus(-1);
  else if (code === 'ArrowDown' || code === 'KeyS') movePhoneFocus(1);
  else if (code === 'Backspace' || code === 'ArrowLeft') phoneBack();
  else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space' || code === 'KeyE') {
    const el = phoneFocusables()[phoneFocus];
    if (el) activatePhoneEl(el);
  }
}
// Point de livraison : l'endroit le plus proche sur une voie du quadrillage routier.
function nearestRoadPose(refX, refZ, minD = 14, maxD = 60) {
  const { ROADS, LANE } = GRID;
  const lim = ROADS[ROADS.length - 1] - 12;
  let best = null, bestD = Infinity;
  for (const r of ROADS) {
    for (const dir of [1, -1]) {
      for (const off of [0, 18, -18, 36, -36, 54, -54, 72, -72]) {
        const hx = clamp(refX + off, -lim, lim), hz = r + dir * LANE;
        const hd = Math.hypot(hx - refX, hz - refZ);
        if (hd >= minD && hd <= maxD && hd < bestD) { bestD = hd; best = { x: hx, z: hz, heading: dir > 0 ? Math.PI / 2 : -Math.PI / 2 }; }
        const vx = r - dir * LANE, vz = clamp(refZ + off, -lim, lim);
        const vd = Math.hypot(vx - refX, vz - refZ);
        if (vd >= minD && vd <= maxD && vd < bestD) { bestD = vd; best = { x: vx, z: vz, heading: dir > 0 ? 0 : Math.PI }; }
      }
    }
  }
  return best;
}
function findDeliveryPose() {
  for (const [a, b] of [[14, 60], [22, 90], [30, 130], [45, 220]]) {
    const pose = nearestRoadPose(player.pos.x, player.pos.z, a, b);
    if (!pose) continue;
    if (!cars.some((c) => Math.hypot(c.pos.x - pose.x, c.pos.z - pose.z) < 6.5) && world.isFree(pose.x, pose.z, 1.4)) return pose;
  }
  const raw = world.randomRoadPose(player.pos.x, player.pos.z, 55, 150, Math.random);
  return { x: raw.x, z: raw.z, heading: raw.heading };
}
function spawnDeliveredCar() {
  const d = delivery; if (!d) return;
  const id = CAR_TYPES[d.typeKey] ? d.typeKey : 'sedan';
  const pose = findDeliveryPose();
  const color = id === 'taxi' ? 0xf2b21f : id === 'police' ? 0xf1f3f5 : (CAR_TYPES[id].paint ?? CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)]);
  const car = new Car(scene, id, { world, x: pose.x, z: pose.z, heading: pose.heading, color });
  car.makeParked();
  cars.push(car);
  d.car = car;
  toast(`NovaPhone : ${car.label} livrée sur la route, près de vous.`, 'good', 4200);
  audio.pickup();
  if (phoneOpen && phonePage === 'delivery') renderPhone();
}
function updatePhone(dt) {
  tickStocks(dt);
  if (stocksDirty) {
    stocksDirty = false;
    persistFinance();
    if (phoneOpen && phonePage === 'bourse') {
      const sc = els.phoneView.scrollTop;
      renderPhone();
      els.phoneView.scrollTop = sc;
    }
  }
  if (bankBalance >= 100) {
    bankInterestT -= dt;
    if (bankInterestT <= 0) {
      bankInterestT = 45;
      const gain = Math.round(bankBalance * 0.02);
      if (gain > 0) {
        bankBalance += gain; persistFinance();
        toast(`Livret Nova : +${formatMoney(gain)} d'intérêts.`, 'good', 2600);
        if (phoneOpen && phonePage === 'bank') renderPhone();
      }
    }
  }
  if (delivery) {
    if (delivery.car) {
      if (delivery.car === currentCar || delivery.car.wrecked || !cars.includes(delivery.car)) {
        delivery = null;
        if (phoneOpen && phonePage === 'delivery') renderPhone();
      }
    } else {
      delivery.t -= dt;
      if (phoneOpen && phonePage === 'delivery') {
        const bar = els.phoneView.querySelector('.phone-bar-progress i');
        if (bar) bar.style.width = Math.max(0, Math.min(100, Math.round((1 - delivery.t / delivery.total) * 100))) + '%';
      }
      if (delivery.t <= 0) spawnDeliveredCar();
    }
  }
  if (phoneOpen) {
    setText(els.phoneClock, phoneClockText());
    const bc = els.phoneView.querySelector('.phone-bigclock');
    if (bc) setText(bc, phoneClockText());
  }
}
function openPhone() {
  if (mode !== 'playing' || phoneOpen) return;
  phoneOpen = true; phonePage = 'home'; phoneHistory = []; phoneFocus = 0; phoneDialog = null;
  clearInputState(); releasePointer(); hideLockHint();
  document.body.classList.add('phone-open');
  document.body.classList.remove('scoped');
  els.phone.classList.remove('hidden');
  if (isTouch) els.touch.classList.add('hidden');
  renderPhone();
  audio.uiClick();
}
function closePhone(relock = true) {
  if (!phoneOpen) return;
  phoneOpen = false; phoneClosedAt = performance.now();
  document.body.classList.remove('phone-open');
  els.phone.classList.add('hidden');
  if (isTouch && mode === 'playing') els.touch.classList.remove('hidden');
  if (relock) requestPointerLockSafe();
}
function togglePhone() { if (phoneOpen) closePhone(); else openPhone(); }
els.phoneView.addEventListener('click', (e) => {
  const el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
  if (!el) return;
  const items = phoneFocusables();
  const idx = items.indexOf(el);
  if (idx >= 0) { phoneFocus = idx; applyPhoneFocus(); }
  activatePhoneEl(el);
});
els.phoneClose.addEventListener('click', () => { audio.uiClick(); closePhone(); });

/* ------------------------------------------------------------------ */
/* Weapons                                                             */
/* ------------------------------------------------------------------ */
function startReload() {
  if (currentCar || reload) return;
  const wi = player.weapon, w = WEAPONS[wi];
  if (ammo[wi] >= w.mag) return;
  if (reserve[wi] <= 0) {
    if (emptyCooldown <= 0) { emptyCooldown = 0.8; toast('Plus de munitions de réserve.', 'bad', 1700); audio.uiClick(); }
    return;
  }
  reload = { wi, t: w.reload, total: w.reload };
  audio.reload();
  updateWeaponHUD();
}
function cancelReload() { reload = null; updateWeaponHUD(); }
function switchWeapon(i) {
  if (i === player.weapon || i < 0 || i >= WEAPONS.length || switchCooldown > 0 || currentCar) return;
  player.weapon = i; reload = null; fireCooldown = Math.max(fireCooldown, 0.18); switchCooldown = 0.25; aimTimer = 0;
  recoilReturn.pitch = 0; recoilReturn.yaw = 0;
  playerHuman.setWeapon(WEAPONS[i].id);
  fpGunState.kick = 0;
  syncFpGun();
  audio.uiClick();
  updateWeaponHUD();
}
function cycleWeapon(dir) {
  const n = WEAPONS.length;
  for (let k = 1; k <= n; k++) {
    const i = (player.weapon + dir * k + n * 2) % n;
    if (ammo[i] > 0 || reserve[i] > 0) { switchWeapon(i); return; }
  }
}
function updateWeaponTimers(dt) {
  if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
  if (aimTimer > 0) aimTimer = Math.max(0, aimTimer - dt);
  if (recoilLock > 0) recoilLock = Math.max(0, recoilLock - dt);
  if (emptyCooldown > 0) emptyCooldown -= dt;
  if (switchCooldown > 0) switchCooldown -= dt;
  // Retour du canon après le recul (l'arme se remet en ligne).
  if (recoilReturn.pitch !== 0 || recoilReturn.yaw !== 0) {
    const k = 1 - Math.exp(-dt * 5.5);
    lookPitch = clamp(lookPitch + recoilReturn.pitch * k, -0.6, 0.95);
    lookYaw += recoilReturn.yaw * k;
    recoilReturn.pitch *= (1 - k); recoilReturn.yaw *= (1 - k);
    if (Math.abs(recoilReturn.pitch) < 1e-4) recoilReturn.pitch = 0;
    if (Math.abs(recoilReturn.yaw) < 1e-4) recoilReturn.yaw = 0;
  }
  // Lunette du fusil de précision : cache circulaire quand on vise.
  const scoped = mode === 'playing' && !currentCar && !isTouch && !phoneOpen && mouse.right && !reload && !recoilLock && (WEAPONS[player.weapon].zoom || 0) > 20;
  document.body.classList.toggle('scoped', scoped);
  if (hitmarkerTimer > 0) {
    hitmarkerTimer -= dt;
    if (hitmarkerTimer <= 0) els.hitmarker.classList.remove('show', 'kill');
  }
  if (reload) {
    reload.t -= dt;
    if (reload.t <= 0) {
      const w = WEAPONS[reload.wi];
      const take = Math.min(w.mag - ammo[reload.wi], reserve[reload.wi]);
      ammo[reload.wi] += take; reserve[reload.wi] -= take;
      reload = null;
      audio.uiClick();
      updateWeaponHUD();
    }
  }
}

function raycastSolid(ox, oy, oz, dx, dy, dz, maxT) {
  let bestT = maxT, hit = null;
  if (dy < -1e-5) {
    const t = (0.03 - oy) / dy;
    if (t > 0 && t < bestT) { bestT = t; hit = { t, type: 'solid', nx: 0, ny: 1, nz: 0 }; }
  }
  for (const c of world.colliders) {
    let tmin = 0.001, tmax = bestT, axis = -1, sign = 0, ok = true;
    if (Math.abs(dx) < 1e-6) { if (ox < c.minX || ox > c.maxX) continue; }
    else { const inv = 1 / dx; let t1 = (c.minX - ox) * inv, t2 = (c.maxX - ox) * inv, s = -1; if (t1 > t2) { [t1, t2] = [t2, t1]; s = 1; } if (t1 > tmin) { tmin = t1; axis = 0; sign = s; } tmax = Math.min(tmax, t2); if (tmin > tmax) ok = false; }
    if (!ok) continue;
    if (Math.abs(dy) < 1e-6) { if (oy < c.minY || oy > c.maxY) continue; }
    else { const inv = 1 / dy; let t1 = (c.minY - oy) * inv, t2 = (c.maxY - oy) * inv, s = -1; if (t1 > t2) { [t1, t2] = [t2, t1]; s = 1; } if (t1 > tmin) { tmin = t1; axis = 1; sign = s; } tmax = Math.min(tmax, t2); if (tmin > tmax) ok = false; }
    if (!ok) continue;
    if (Math.abs(dz) < 1e-6) { if (oz < c.minZ || oz > c.maxZ) continue; }
    else { const inv = 1 / dz; let t1 = (c.minZ - oz) * inv, t2 = (c.maxZ - oz) * inv, s = -1; if (t1 > t2) { [t1, t2] = [t2, t1]; s = 1; } if (t1 > tmin) { tmin = t1; axis = 2; sign = s; } tmax = Math.min(tmax, t2); if (tmin > tmax) ok = false; }
    if (!ok) continue;
    if (tmin > 0.001 && tmin < bestT) {
      bestT = tmin;
      let nx = 0, ny = 0, nz = 0;
      if (axis === 0) nx = sign; else if (axis === 1) ny = sign; else if (axis === 2) nz = sign; else ny = 1;
      hit = { t: tmin, type: 'solid', nx, ny, nz };
    }
  }
  return hit;
}
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const ocx = ox - cx, ocy = oy - cy, ocz = oz - cz;
  const b = ocx * dx + ocy * dy + ocz * dz;
  const c = ocx * ocx + ocy * ocy + ocz * ocz - r * r;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t > 0.05 ? t : Infinity;
}
function findShotHit(ox, oy, oz, dx, dy, dz, range) {
  const solid = raycastSolid(ox, oy, oz, dx, dy, dz, range);
  let bestT = solid ? solid.t : range;
  let result = solid
    ? { t: bestT, type: 'solid', target: null, nx: solid.nx, ny: solid.ny, nz: solid.nz }
    : { t: range, type: 'none', target: null, nx: 0, ny: 1, nz: 0 };
  for (const ped of peds) {
    if (ped.isDead) continue;
    const t = raySphere(ox, oy, oz, dx, dy, dz, ped.pos.x, ped.pos.y + 1.0, ped.pos.z, 0.56);
    if (t < bestT) { bestT = t; result = { t, type: 'ped', target: ped, nx: 0, ny: 0, nz: 0 }; }
  }
  for (const car of cars) {
    if (car === currentCar || !car.group.visible) continue;
    const h = car.heading, fxw = Math.sin(h), fzw = Math.cos(h);
    const rad = car.width * 0.6, cy = car.pos.y + 0.72;
    for (const off of [-car.length * 0.3, 0, car.length * 0.3]) {
      const cx = car.pos.x + fxw * off, cz = car.pos.z + fzw * off;
      const t = raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, rad);
      if (t < bestT) { bestT = t; result = { t, type: 'car', target: car, nx: 0, ny: 0, nz: 0 }; }
    }
  }
  result.point = new THREE.Vector3(ox + dx * result.t, oy + dy * result.t, oz + dz * result.t);
  return result;
}
function showHitmarker(kill) {
  els.hitmarker.classList.add('show');
  els.hitmarker.classList.toggle('kill', !!kill);
  hitmarkerTimer = 0.16;
  audio.hitTick();
}
function alertPedsByNoise(x, z, radius) {
  for (const ped of peds) {
    if (ped.isDead) continue;
    const d = Math.hypot(ped.pos.x - x, ped.pos.z - z);
    if (ped.role === 'civil') { if (d < radius) ped.fleeFrom(x, z, 6 + Math.random() * 2); }
    else if (d < radius * 0.85) ped.alert(x, z);
  }
}
function damagePed(ped, amount, dirX = 0, dirZ = 0, byPlayer = true) {
  if (!ped || ped.isDead) return { died: false };
  if (byPlayer) {
    if (ped.role === 'civil' && !ped._wantedHit) { ped._wantedHit = true; addWanted(1, 'Agression sur un civil'); }
    else if (ped.role === 'cop' && !ped._wantedHit) { ped._wantedHit = true; addWanted(1, 'Agression sur un agent'); }
  }
  const res = ped.takeDamage(amount, dirX, dirZ);
  if (res.died) {
    if (byPlayer && ped.role === 'civil') addWanted(1, 'Homicide');
    if (byPlayer && ped.role === 'cop') addWanted(1, 'Agent neutralisé');
    if (byPlayer && ped === boss) onBossDown();
  }
  return res;
}
function checkFiringNearPolice() {
  if (wanted.stars > 0) return;
  for (const ped of copsFoot) if (!ped.isDead && Math.hypot(ped.pos.x - player.pos.x, ped.pos.z - player.pos.z) < 22) { addWanted(1, 'Tirs devant la police'); return; }
  for (const car of copCars) if (!car.wrecked && car.aiMode === 'chase' && Math.hypot(car.pos.x - player.pos.x, car.pos.z - player.pos.z) < 22) { addWanted(1, 'Tirs devant la police'); return; }
}
function tryFire() {
  if (mode !== 'playing' || currentCar || reload || fireCooldown > 0 || switchCooldown > 0) return;
  const wi = player.weapon, w = WEAPONS[wi];
  if (ammo[wi] <= 0) {
    if (reserve[wi] > 0) startReload();
    else if (emptyCooldown <= 0) { emptyCooldown = 0.8; audio.uiClick(); toast('Plus de munitions pour cette arme.', 'bad', 1700); }
    return;
  }
  fireCooldown = w.rate; ammo[wi]--; aimTimer = 1.4;
  audio.gunshot(w.sound);
  const fwd = computeLookDir(lookYaw, lookPitch, new THREE.Vector3());
  const upW = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(fwd, upW).normalize();
  const upv = new THREE.Vector3().crossVectors(right, fwd).normalize();
  const origin = camera.position;
  const aimingNow = mouse.right;
  const moveSpd = Math.hypot(player.vx, player.vz);
  // Précision réaliste : viseur = groupement serré, tir à la hanche = dispersé, course = encore moins précis.
  const spreadMul = (aimingNow ? 0.35 : (w.hip || 1)) * (1 + clamp((moveSpd - 1.5) * 0.12, 0, 1.4));
  const tracerColor = w.id === 'shotgun' ? 0xffc46b : w.id === 'sniper' ? 0xbfe6ff : w.id === 'magnum' ? 0xffd27a : 0xffe3a0;
  const hx = Math.sin(player.heading), hz = Math.cos(player.heading);
  const from = new THREE.Vector3(player.pos.x + hx * 0.68 - Math.cos(player.heading) * 0.2, player.pos.y + 1.4 + player.jumpY, player.pos.z + hz * 0.68 + Math.sin(player.heading) * 0.2);
  let anyHit = false, anyKill = false;
  for (let p = 0; p < w.pellets; p++) {
    const r = Math.sqrt(Math.random()) * w.spread * spreadMul, a = Math.random() * Math.PI * 2;
    const dir = fwd.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(upv, Math.sin(a) * r).normalize();
    const hit = findShotHit(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, w.range);
    const edge = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z);
    if (p < 2) fx.tracer(from, edge, tracerColor);
    // Perte de puissance avec la distance (le fusil à pompe perd vite, la lunette ne perd rien).
    const fall = w.falloff ? clamp(1 - Math.max(0, hit.t - w.range * 0.3) / w.range * w.falloff, 0.3, 1) : 1;
    if (hit.type === 'ped') {
      const ped = hit.target;
      const dmg = w.dmg * fall * (hit.point.y > ped.pos.y + 1.45 ? 1.6 : 1);
      const res = damagePed(ped, dmg, dir.x, dir.z, true);
      anyHit = true; if (res.died) anyKill = true;
      if (p < 4) fx.hitPed(hit.point.x, hit.point.y, hit.point.z);
    } else if (hit.type === 'car') {
      const car = hit.target;
      car.applyDamage(w.dmg * fall * (w.id === 'shotgun' ? 0.75 : 0.95));
      anyHit = true;
      if (p < 4) fx.impact(hit.point.x, hit.point.y, hit.point.z, -dir.x, -dir.z, 'hard');
      if (car.driver === 'ai' && car.ai && car.aiMode === 'traffic') car.ai.cruise = Math.min(17, (car.cruise || 11) + 1.5);
      if (!car._wantedShot && (car.driver === 'ai' || car.driver === 'cop' || car.isPolice)) { car._wantedShot = true; addWanted(1, car.isPolice ? 'Tir sur la police' : 'Tir sur un véhicule occupé'); }
      if (car.health <= 0 && !car.exploded) handleWreck(car);
    } else if (hit.type === 'solid') {
      if (p < 4) fx.impact(hit.point.x, hit.point.y, hit.point.z, hit.nx, hit.nz, 'hard');
    }
  }
  fx.muzzle(from.x, from.y, from.z, hx, hz);
  playerHuman.recoil();
  fpGunState.kick = 1;
  // Recul : monte le canon, décale un peu sur le côté, puis l'arme revient en ligne.
  const kickMul = aimingNow ? 0.72 : 1.15;
  lookPitch = clamp(lookPitch - w.kick * kickMul, -0.6, 0.95);
  const sideKick = (Math.random() - 0.5) * w.kick * 0.9 * (aimingNow ? 0.6 : 1);
  lookYaw += sideKick;
  recoilReturn.pitch += w.kick * (aimingNow ? 0.28 : 0.5);
  recoilReturn.yaw -= sideKick * 0.6;
  if (w.zoom > 20) recoilLock = Math.max(recoilLock, 0.28);
  shake = Math.max(shake, w.id === 'shotgun' ? 0.22 : w.id === 'sniper' ? 0.28 : w.id === 'magnum' ? 0.16 : w.id === 'rifle' ? 0.06 : w.id === 'smg' ? 0.035 : 0.07);
  pulseClass(els.crosshair, 'firing', 90);
  if (anyHit) showHitmarker(anyKill);
  alertPedsByNoise(player.pos.x, player.pos.z, 34);
  checkFiringNearPolice();
  updateWeaponHUD();
}

/* ------------------------------------------------------------------ */
/* Player damage & vehicles                                            */
/* ------------------------------------------------------------------ */
/* ---- Triche : invincibilité (activée seulement par le code secret) ---- */
const CHEAT_INVINCIBLE_CODE = 'bienvenue';
const CHEAT_MONEY = 999999999;
let cheatInvincible = false;
function moneyLabel() { return cheatInvincible ? '∞' : formatMoney(money); }
function setCheatInvincible(on) {
  cheatInvincible = !!on;
  if (els.cheatBadge) els.cheatBadge.classList.toggle('hidden', !cheatInvincible);
  if (cheatInvincible) { player.health = player.maxHealth; player.armor = player.maxArmor; money = CHEAT_MONEY; }
  syncCheatMessage();
}
function syncCheatMessage() {
  if (!els.cheatMsg) return;
  els.cheatMsg.className = 'cheat-msg' + (cheatInvincible ? ' good' : '');
  setText(els.cheatMsg, cheatInvincible ? 'Triche active : invincible, argent infini et jamais arrêté.' : '');
}
function applyCheatCode(raw) {
  const code = String(raw || '').trim().toLowerCase();
  if (!code) return false;
  if (code === CHEAT_INVINCIBLE_CODE) {
    const was = cheatInvincible;
    setCheatInvincible(true);
    els.cheatMsg.className = 'cheat-msg good';
    if (was) setText(els.cheatMsg, 'Triche déjà active : vous êtes invincible et riche.');
    else {
      setText(els.cheatMsg, 'Triche activée : invincible, argent infini et jamais arrêté.');
      if (mode === 'playing') { toast('Triche activée : invincible et argent infini.', 'good', 2600); audio.pickup(); }
    }
    return true;
  }
  els.cheatMsg.className = 'cheat-msg bad';
  setText(els.cheatMsg, 'Code invalide.');
  return false;
}
function submitCheatInput() {
  const value = els.cheatCode ? els.cheatCode.value : '';
  const ok = applyCheatCode(value);
  if (els.cheatCode) els.cheatCode.value = '';
  if (ok) audio.uiClick();
}

function damagePlayer(amount, sourceX, sourceZ, reason = '') {
  if (mode !== 'playing') return;
  if (cheatInvincible) { player.health = player.maxHealth; return; }
  let dmg = amount;
  if (player.armor > 0) { const a = Math.min(player.armor, dmg * 0.7); player.armor -= a; dmg -= a; }
  player.health = Math.max(0, player.health - dmg);
  player.lastDamageTime = gameClock;
  els.vignette.classList.add('hurt');
  clearTimeout(damagePlayer._t);
  damagePlayer._t = setTimeout(() => els.vignette.classList.remove('hurt'), 280);
  if (player.health <= 0) wasted(reason);
  void sourceX; void sourceZ;
}
function findNearestCar() {
  let best = null, bestD = Infinity;
  for (const car of cars) {
    if (car === currentCar || car.wrecked || !car.group.visible) continue;
    if ((car.driver === 'ai' || car.driver === 'cop') && Math.abs(car.speed) > 8) continue;
    const d = Math.hypot(car.pos.x - player.pos.x, car.pos.z - player.pos.z);
    const reach = 2.2 + car.length * 0.42;
    if (d < reach && d < bestD) { bestD = d; best = car; }
  }
  return best;
}
function enterCar(car) {
  if (!car || currentCar || car.wrecked || !car.group.visible) return;
  const occupied = car.driver === 'ai' || car.driver === 'cop';
  if (occupied) {
    if (Math.abs(car.speed) > 9) {
      if (gameClock - lastExitToast > 1.5) { lastExitToast = gameClock; toast('Trop rapide pour monter à bord !', 'info', 1500); }
      return;
    }
    if (car.isPolice) addWanted(2, 'Vol de voiture de police');
    else addWanted(1, 'Vol de véhicule');
    for (const ped of peds) {
      if (!ped.isDead && ped.role === 'civil' && Math.hypot(ped.pos.x - player.pos.x, ped.pos.z - player.pos.z) < 16) ped.fleeFrom(player.pos.x, player.pos.z, 5);
    }
    audio.uiClick();
  } else if (car.isPolice) {
    addWanted(1, 'Vol de voiture de police');
  }
  car.driver = 'player'; car.aiMode = null; car.ai = null; car.passengers = 0; car.retiring = false; car.retireT = 0;
  currentCar = car;
  player.vx = 0; player.vz = 0; player.vy = 0; player.jumpY = 0; player.onGround = true; jumpQueued = false; fireQueued = false;
  reload = null; aimTimer = 0; fireCooldown = 0; zoomCur = 0; smoothFov = 64;
  player.pos.set(car.pos.x, car.pos.y, car.pos.z);
  syncPlayerVisibility();
  carCamYawOffset = 0; carCamPitch = 0.14; carCamMode = 0; lookIdle = 0;
  document.body.classList.remove('on-foot'); document.body.classList.add('in-car');
  document.body.classList.remove('scoped'); recoilReturn.pitch = 0; recoilReturn.yaw = 0;
  els.vehicleHud.classList.remove('hidden'); els.weaponCard.classList.add('hidden');
  els.crosshair.classList.add('in-car'); els.crosshair.classList.remove('aiming', 'reloading', 'firing');
  els.prompt.classList.add('hidden'); promptContext = null;
  updateControlsHint();
  audio.init(); audio.setRadioActive(true); updateRadioHUD();
  lastExitToast = -10;
  snapActiveCamera();
}
function exitCar(force = false) {
  const car = currentCar;
  if (!car) return;
  if (!force && Math.abs(car.speed) > 9) {
    if (gameClock - lastExitToast > 1.5) { lastExitToast = gameClock; toast('Ralentissez pour descendre du véhicule.', 'info', 1600); }
    return;
  }
  const h = car.heading, fxw = Math.sin(h), fzw = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
  const side = car.width / 2 + 0.85, ends = car.length / 2 + 1.1;
  const cands = [
    { x: car.pos.x + lx * side, z: car.pos.z + lz * side },
    { x: car.pos.x - lx * side, z: car.pos.z - lz * side },
    { x: car.pos.x - fxw * ends, z: car.pos.z - fzw * ends },
    { x: car.pos.x + fxw * ends, z: car.pos.z + fzw * ends },
  ];
  let spot = null;
  for (const c of cands) if (world.isFree(c.x, c.z, 0.45)) { spot = c; break; }
  if (!spot) spot = world.freeSpot(car.pos.x, car.pos.z, 0.45, false);
  const camYaw = car.heading + carCamYawOffset;
  car.makeParked();
  currentCar = null;
  player.pos.set(spot.x, world.surfaceHeight(spot.x, spot.z), spot.z);
  player.vx = 0; player.vz = 0; player.vy = 0; player.jumpY = 0; player.onGround = true; player.heading = car.heading;
  lookYaw = camYaw; lookPitch = 0.15; zoomCur = 0; smoothFov = 62; aimTimer = 0; reload = null; fireCooldown = 0;
  syncPlayerVisibility();
  playerHuman.root.position.set(player.pos.x, player.pos.y, player.pos.z);
  playerHuman.root.rotation.set(0, player.heading, 0);
  document.body.classList.add('on-foot'); document.body.classList.remove('in-car');
  els.vehicleHud.classList.add('hidden'); els.weaponCard.classList.remove('hidden'); els.crosshair.classList.remove('in-car');
  updateControlsHint(); updateWeaponHUD();
  audio.updateEngine(0, 0, false, false); audio.setRadioActive(false);
  playerLight.intensity = 0;
  snapActiveCamera();
}
function updateRadioHUD() {
  const st = audio.getStation();
  setText(els.radioStation, st ? st.name : 'RADIO ÉTEINTE');
}
function nextRadio() {
  const st = audio.nextStation();
  audio.setRadioActive(!!currentCar);
  updateRadioHUD();
  if (st.color === 'off') toast('Radio éteinte', 'radio', 1900);
  else { audio.radioBlip(); toast(`♪ ${st.name}`, 'radio', 2300); }
}

/* ------------------------------------------------------------------ */
/* Interactions & prompts                                              */
/* ------------------------------------------------------------------ */
function tryInteract() {
  if (mode !== 'playing' || shopOpen) return false;
  // comptoirs de boutique : à pied ou au volant selon le lieu
  const place = findNearbyPlace();
  if (place) { openShop(place.id); return true; }
  if (currentCar || !activeMission || missionCooldown > 0) return false;
  const m = activeMission;
  const dm = Math.hypot(player.pos.x - SPOTS.malik.x, player.pos.z - SPOTS.malik.z);
  if (m.id === 1 && m.step === 'approach' && dm < 4.4) { startTimeTrial(); return true; }
  if (m.id === 2 && m.step === 'approach' && Math.hypot(player.pos.x - SPOTS.startM3.x, player.pos.z - SPOTS.startM3.z) < 4.6) { startHunt(); return true; }
  if (m.id === 4 && m.step === 'approach' && dm < 4.4) { startDelivery(); return true; }
  return false;
}
function setPrompt(key, text, hold = false) {
  els.prompt.classList.remove('hidden');
  setText(els.promptKey, isTouch ? 'ENTRER' : key);
  setText(els.promptText, text);
  if (hold) {
    els.holdBarWrap.classList.remove('hidden');
    const f = activeMission && activeMission.id === 3 ? clamp((activeMission.hold || 0) / 3, 0, 1) : 0;
    els.holdBar.style.width = (f * 100) + '%';
  } else els.holdBarWrap.classList.add('hidden');
}
function hidePrompt() {
  if (!els.prompt.classList.contains('hidden')) els.prompt.classList.add('hidden');
  els.holdBarWrap.classList.add('hidden');
}
function updatePrompt() {
  promptContext = null;
  if (mode !== 'playing' || shopOpen) { hidePrompt(); return; }
  const m = activeMission;
  let prompt = null;
  if (!currentCar && m && missionCooldown <= 0) {
    const dm = Math.hypot(player.pos.x - SPOTS.malik.x, player.pos.z - SPOTS.malik.z);
    if (m.id === 1 && m.step === 'approach' && dm < 4.4) prompt = { type: 'mission', key: 'E', text: 'Parler à Malik — Lancer le contre-la-montre' };
    else if (m.id === 2 && m.step === 'approach' && Math.hypot(player.pos.x - SPOTS.startM3.x, player.pos.z - SPOTS.startM3.z) < 4.6) prompt = { type: 'mission', key: 'E', text: 'Parler à Malik — Lancer le nettoyage' };
    else if (m.id === 3 && m.step === 'approach' && Math.hypot(player.pos.x - SPOTS.bank.x, player.pos.z - SPOTS.bank.z) < 4.8) prompt = { type: 'mission', key: 'E', text: 'Maintenir pour forcer le coffre', hold: true };
    else if (m.id === 4 && m.step === 'approach' && dm < 4.4) prompt = { type: 'mission', key: 'E', text: 'Parler à Malik — Livraison express' };
  }
  if (!prompt) {
    const place = findNearbyPlace();
    if (place) prompt = { type: 'place', key: 'E', text: (currentCar ? 'Service' : 'Entrer') + ' — ' + place.name + (place.id === 'armurerie' ? ' (armes, munitions)' : place.id === 'vetements' ? ' (vêtements)' : place.id === 'barbier' ? ' (coiffure)' : place.id === 'casino' ? ' (casino)' : place.id === 'superette' ? ' (snacks, boissons)' : place.id === 'concession' ? ' (voitures)' : place.id === 'tuning' ? ' (tuning)' : place.id === 'station' ? ' (réparation)' : place.id === 'fourriere' ? ' (revente)' : '').trim(), place };
  }
  if (!prompt && !currentCar) {
    const car = findNearestCar();
    if (car) {
      const hot = car.driver === 'ai' || car.driver === 'cop' || car.aiMode === 'chase';
      prompt = { type: 'car', key: 'F', text: (hot ? 'Carjacker' : 'Prendre le volant') + ' — ' + car.label, car };
    }
  }
  if (prompt) {
    promptContext = prompt;
    setPrompt(prompt.key, prompt.text, !!prompt.hold);
  } else hidePrompt();
}

/* ------------------------------------------------------------------ */
/* Wanted level, police, wrecks                                        */
/* ------------------------------------------------------------------ */
function addWanted(n, reason) {
  if (mode !== 'playing') return;
  const prev = wanted.stars;
  wanted.stars = clamp(wanted.stars + n, 0, 5);
  wanted.flash = 1.4; wanted.evade = 0; wanted.spawnTimer = Math.min(wanted.spawnTimer, 0.4);
  refreshWantedHUD();
  if (wanted.stars > prev) {
    audio.wantedUp();
    if (reason) toast(`Recherche +${wanted.stars - prev} ★ — ${reason}`, 'bad', 3200);
  }
}
function retireCops() {
  for (const car of copCars) {
    if (car === currentCar || car.wrecked) continue;
    car.wantedSiren = false;
    if (!car.retiring) { car.retiring = true; car.retireT = 2.4; }
  }
  for (const ped of copsFoot) {
    if (!ped.isDead && ped.retireT === undefined) { ped.retireT = 1.1; ped.hostile = false; ped.alerted = false; }
  }
}
function clearWanted(silent = false) {
  const had = wanted.stars > 0 || copCars.some((c) => c !== currentCar && !c.wrecked) || copsFoot.some((p) => !p.isDead);
  wanted.stars = 0; wanted.flash = 0; wanted.evade = 0; wanted.bustT = 0;
  refreshWantedHUD();
  retireCops();
  resetBaseGuards();
  if (had && !silent) toast('Vous êtes libre.', 'good', 2400);
}
function cleanupCops() {
  for (const car of [...copCars]) {
    if (car === currentCar) { car.makeParked(); currentCar = null; }
    else removeCar(car);
  }
  copCars.length = 0;
  for (const ped of [...copsFoot]) removePed(ped);
  copsFoot.length = 0;
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i];
    if (c.isPolice && c !== policeParkedCar && c !== currentCar && (c.wrecked || c.aiMode === 'chase' || c.retiring || c.aiMode === 'wreck')) removeCar(c);
  }
  wanted.stars = 0; wanted.flash = 0; wanted.evade = 0; wanted.spawnTimer = 0; wanted.footSpawnTimer = 0; wanted.bustT = 0;
  refreshWantedHUD();
}
function aliveCopCarCount() {
  let n = 0;
  for (const c of copCars) if (!c.wrecked && !c.retiring && c.aiMode === 'chase' && c !== currentCar) n++;
  return n;
}
function spawnCopCar() {
  const pose = world.randomRoadPose(player.pos.x, player.pos.z, 58, 115, Math.random);
  if (Math.hypot(pose.x - player.pos.x, pose.z - player.pos.z) < 38) return null;
  if (cars.some((c) => Math.hypot(c.pos.x - pose.x, c.pos.z - pose.z) < 5.5)) return null;
  const car = new Car(scene, 'police', { world, x: pose.x, z: pose.z, heading: pose.heading, color: 0xf1f3f5 });
  car.initChaseAI(pose);
  car.wantedSiren = true;
  cars.push(car);
  copCars.push(car);
  return car;
}
function spawnFootCop() {
  for (let tries = 0; tries < 10; tries++) {
    const ang = Math.random() * Math.PI * 2, dist = 25 + Math.random() * 16;
    const x = player.pos.x + Math.cos(ang) * dist, z = player.pos.z + Math.sin(ang) * dist;
    if (Math.abs(x) > 320 || Math.abs(z) > 320) continue;
    const spot = world.freeSpot(x, z, 0.6, tries < 5);
    const d = Math.hypot(spot.x - player.pos.x, spot.z - player.pos.z);
    if (d < 20 || d > 46) continue;
    const ped = new Ped(scene, world, {
      role: 'cop', x: spot.x, z: spot.z, heading: Math.atan2(player.pos.x - spot.x, player.pos.z - spot.z),
      outfit: OUTFITS.police, health: 90, gun: true, state: 'chase',
    });
    ped.hostile = true; ped.alerted = true; ped.onShoot = copShoot; ped.idleHeading = ped.heading;
    peds.push(ped); copsFoot.push(ped);
    return ped;
  }
  return null;
}
function alertCiviliansNear(x, z, radius, time = 6) {
  for (const ped of peds) {
    if (ped.isDead || ped.role !== 'civil') continue;
    if (Math.hypot(ped.pos.x - x, ped.pos.z - z) < radius) ped.fleeFrom(x, z, time + Math.random() * 2);
  }
}
function copShoot(ped, dist) {
  if (mode !== 'playing' || ped.isDead) return;
  const fxw = Math.sin(ped.heading), fzw = Math.cos(ped.heading);
  const from = new THREE.Vector3(ped.pos.x + fxw * 0.6, ped.pos.y + 1.38, ped.pos.z + fzw * 0.6);
  const aimPoint = new THREE.Vector3(player.pos.x, player.pos.y + (currentCar ? 0.9 : 1.25) + player.jumpY, player.pos.z);
  const pSpeed = currentCar ? Math.abs(currentCar.speed) : Math.hypot(player.vx, player.vz);
  let chance = 0.72 - dist * 0.018 - pSpeed * 0.022;
  if (currentCar) chance *= 0.65;
  chance = clamp(chance, 0.1, 0.7);
  const hit = Math.random() < chance;
  if (!hit) { aimPoint.x += (Math.random() - 0.5) * 3.0; aimPoint.y += (Math.random() - 0.5) * 1.4; aimPoint.z += (Math.random() - 0.5) * 3.0; }
  fx.tracer(from, aimPoint, 0xffd28a);
  fx.flash(from.x + fxw * 0.25, from.y, from.z + fzw * 0.25, 0.5, 0xffdca0);
  audio.gunshot('pistol');
  ped.human.recoil();
  if (hit) {
    const dmg = 5.5 + Math.random() * 4.5 + wanted.stars * 0.55;
    damagePlayer(dmg, ped.pos.x, ped.pos.z, 'Tirs de police');
  }
  alertCiviliansNear(ped.pos.x, ped.pos.z, 24, 5);
}

function handleWreck(car) {
  if (!car || car.exploded) return;
  const wasPlayerCar = car === currentCar;
  car.exploded = true; car.wrecked = true; car.wreckTimer = 0; car.driver = null; car.passengers = 0; car.retiring = false;
  car.aiMode = 'wreck'; car.ai = null; car.vx *= 0.3; car.vz *= 0.3;
  fx.explosion(car.pos.x, car.pos.y, car.pos.z, 1.0);
  audio.explosion();
  shake = Math.max(shake, 0.85);
  alertCiviliansNear(car.pos.x, car.pos.z, 34, 9);
  for (const ped of [...peds]) {
    if (ped.isDead) continue;
    const dx = ped.pos.x - car.pos.x, dz = ped.pos.z - car.pos.z, d = Math.hypot(dx, dz);
    if (d > 7.5) continue;
    const nx = d > 0.05 ? dx / d : 1, nz = d > 0.05 ? dz / d : 0;
    damagePed(ped, 220 * (1 - d / 10), nx, nz, wasPlayerCar);
    fx.hitPed(ped.pos.x, ped.pos.y + 1.0, ped.pos.z);
  }
  const chain = [];
  for (const other of cars) {
    if (other === car || other.wrecked) continue;
    const d = Math.hypot(other.pos.x - car.pos.x, other.pos.z - car.pos.z);
    if (d < 7.2) { other.applyDamage(42 * (1 - d / 7.2)); if (other.health <= 0) chain.push(other); }
  }
  for (const other of chain) if (!other.exploded) handleWreck(other);
  if (mode === 'playing') {
    if (wasPlayerCar) {
      damagePlayer(95, car.pos.x, car.pos.z, 'Explosion');
      if (currentCar === car) exitCar(true);
    } else {
      const pd = Math.hypot(player.pos.x - car.pos.x, player.pos.z - car.pos.z);
      if (pd < 8 && !currentCar) damagePlayer(60 * (1 - pd / 8), car.pos.x, car.pos.z, 'Explosion');
      else if (pd < 6 && currentCar) damagePlayer(28 * (1 - pd / 6), car.pos.x, car.pos.z, 'Explosion');
    }
  }
}

function updateWanted(dt) {
  wanted.flash = Math.max(0, wanted.flash - dt);
  if (wanted.stars > 0) {
    const targetCars = Math.min(4, wanted.stars);
    wanted.spawnTimer -= dt;
    if (aliveCopCarCount() < targetCars && wanted.spawnTimer <= 0) {
      if (spawnCopCar()) wanted.spawnTimer = wanted.stars >= 3 ? 2.0 : 3.0;
      else wanted.spawnTimer = 0.9;
    }
    const targetFoot = wanted.stars >= 2 ? Math.min(5, wanted.stars + 1) : 0;
    wanted.footSpawnTimer -= dt;
    const aliveFoot = copsFoot.filter((p) => !p.isDead && p.retireT === undefined).length;
    if (aliveFoot < targetFoot && wanted.footSpawnTimer <= 0) {
      if (spawnFootCop()) wanted.footSpawnTimer = wanted.stars >= 4 ? 1.8 : 2.8;
      else wanted.footSpawnTimer = 0.8;
    }
    let danger = false;
    for (const car of copCars) {
      if (car.wrecked || car.retiring || car === currentCar) continue;
      if (Math.hypot(car.pos.x - player.pos.x, car.pos.z - player.pos.z) < 62) { danger = true; break; }
    }
    if (!danger) {
      for (const ped of copsFoot) {
        if (ped.isDead || ped.retireT !== undefined) continue;
        if (Math.hypot(ped.pos.x - player.pos.x, ped.pos.z - player.pos.z) < 42) { danger = true; break; }
      }
    }
    if (!danger) {
      wanted.evade += dt;
      const threshold = 8 + wanted.stars * 2.2;
      if (wanted.evade > threshold) {
        wanted.stars = Math.max(0, wanted.stars - 1);
        wanted.evade = 0; wanted.flash = 1.2; refreshWantedHUD();
        if (wanted.stars === 0) { retireCops(); toast('Vous êtes libre.', 'good', 2400); audio.radioBlip(); }
        else {
          toast('Recherche réduite', 'good', 1900); audio.radioBlip(); wanted.spawnTimer = 1.4;
          if (wanted.stars === 1) for (const p of copsFoot) if (!p.isDead && p.retireT === undefined) { p.retireT = 1.0; p.hostile = false; p.alerted = false; }
        }
      }
    } else wanted.evade = 0;

    const pSpeed = currentCar ? Math.abs(currentCar.speed) : Math.hypot(player.vx, player.vz);
    let nearFoot = Infinity, nearCar = Infinity;
    for (const p of copsFoot) if (!p.isDead && p.retireT === undefined) nearFoot = Math.min(nearFoot, Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z));
    for (const c of copCars) if (!c.wrecked && !c.retiring && c.aiMode === 'chase' && c !== currentCar) nearCar = Math.min(nearCar, Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z));
    const accumulating = pSpeed < 2.4 && (nearFoot < 2.2 || (nearCar < 6.8 && (!currentCar || Math.abs(currentCar.speed) < 3)));
    wanted.bustT = accumulating ? wanted.bustT + dt : Math.max(0, wanted.bustT - dt * 2.5);
    if (wanted.bustT > 1.15) { wanted.bustT = 0; if (cheatInvincible) return; busted(); return; }
  } else {
    wanted.evade = 0; wanted.bustT = 0;
  }

  for (const car of [...copCars]) {
    if (car === currentCar) continue;
    if (car.wrecked) continue;
    if (wanted.stars === 0 && !car.retiring && car.aiMode === 'chase') { car.retiring = true; car.retireT = 2.4; car.wantedSiren = false; }
    if (car.retiring || car.aiMode !== 'chase') {
      if (!car.retiring) { car.retiring = true; car.retireT = 2.0; car.wantedSiren = false; }
      car.retireT -= dt;
      if (car.retireT <= 0 || Math.hypot(car.pos.x - player.pos.x, car.pos.z - player.pos.z) > 75) removeCar(car);
    }
  }
  for (const ped of [...copsFoot]) {
    if (ped.isDead) continue;
    if (wanted.stars === 0 && ped.retireT === undefined) { ped.hostile = false; ped.alerted = false; ped.retireT = 1.1; }
    if (ped.retireT !== undefined) {
      ped.retireT -= dt;
      if (ped.retireT <= 0 || Math.hypot(ped.pos.x - player.pos.x, ped.pos.z - player.pos.z) > 65) removePed(ped);
    }
  }
}
function processCarEvents(events = []) {
  for (const ev of events) {
    const st = ev.strength;
    const involvesPlayer = ev.a === currentCar || ev.b === currentCar;
    const midX = ev.x, midZ = ev.z;
    const pd = Math.hypot(player.pos.x - midX, player.pos.z - midZ);
    if (involvesPlayer) {
      audio.crash(clamp(st / 18, 0.25, 1));
      shake = Math.max(shake, Math.min(0.55, st * 0.03));
      fx.impact(midX, 0.8, midZ, 0, 1, 'hard');
      if (st > 4.2 && mode === 'playing' && !currentCar?.wrecked) damagePlayer((st - 3.6) * 1.05, midX, midZ, 'Collision');
    } else if (pd < 28 && st > 5) {
      audio.crash(clamp(st / 26, 0.12, 0.55));
    }
    if (ev.a.health <= 0 && !ev.a.exploded) handleWreck(ev.a);
    if (ev.b.health <= 0 && !ev.b.exploded) handleWreck(ev.b);
  }
  for (const car of cars) {
    if (!car.crashEvent) continue;
    const ev = car.crashEvent; car.crashEvent = null;
    const st = ev.strength;
    if (car === currentCar) {
      if (car.wrecked) continue;
      audio.crash(clamp(st / 18, 0.25, 1));
      shake = Math.max(shake, Math.min(0.55, st * 0.032));
      fx.impact(car.pos.x + Math.sin(car.heading) * car.length * 0.5, car.pos.y + 0.6, car.pos.z + Math.cos(car.heading) * car.length * 0.5, ev.nx, ev.nz, 'hard');
      if (st > 4.4 && mode === 'playing' && !car.wrecked) damagePlayer((st - 3.8) * 1.0, car.pos.x, car.pos.z, 'Collision');
    } else if (Math.hypot(car.pos.x - player.pos.x, car.pos.z - player.pos.z) < 30 && st > 5) {
      audio.crash(clamp(st / 24, 0.12, 0.55));
    }
    if (car.health <= 0 && !car.exploded) handleWreck(car);
  }
}
function updateWreckEffects(dt) {
  for (const car of cars) {
    if (!car.wrecked) continue;
    car.wreckTimer = (car.wreckTimer || 0) + dt;
    car.smokeTimer -= dt;
    const pd = Math.hypot(car.pos.x - player.pos.x, car.pos.z - player.pos.z);
    if (pd > 110) continue;
    if (car.smokeTimer <= 0 && car.wreckTimer < 26) {
      car.smokeTimer = 0.13 + Math.random() * 0.1;
      const burning = car.wreckTimer < 10;
      fx.smoke(car.pos.x + (Math.random() - 0.5) * 0.8, car.pos.y + 1.2, car.pos.z + (Math.random() - 0.5) * 0.8, {
        vy: burning ? 2.6 + Math.random() : 1.6 + Math.random(), vx: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.8,
        size: burning ? 1.2 : 1.0, endSize: burning ? 4.6 : 4.0, life: 2.2 + Math.random(), opacity: burning ? 0.72 : 0.5,
        color: burning ? 0x2b2a2c : 0x73777d, gravity: 0.4,
      });
      if (burning) fx.glow(car.pos.x + (Math.random() - 0.5) * 0.6, car.pos.y + 0.9 + Math.random() * 0.4, car.pos.z + (Math.random() - 0.5) * 0.6, {
        vx: (Math.random() - 0.5) * 0.5, vy: 1.8 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 0.5, size: 1.3, endSize: 0.2, life: 0.35, opacity: 0.95, color: Math.random() > 0.4 ? 0xff7a22 : 0xffc24d, drag: 0.6,
      });
    }
    if (car.wreckTimer > 42 || (car.wreckTimer > 24 && pd > 45)) removeCar(car);
  }
}

/* ------------------------------------------------------------------ */
/* Mission flow                                                        */
/* ------------------------------------------------------------------ */
function setMissionCard(tag, title, objective) {
  setText(els.missionTag, tag);
  setText(els.missionTitle, title);
  setText(els.missionObjective, objective);
}
function setMissionProgress(text, value, frac, danger = false) {
  els.missionProgress.classList.remove('hidden');
  setText(els.missionProgressText, text);
  setText(els.missionProgressValue, value);
  els.missionProgressBar.style.width = (clamp(frac, 0, 1) * 100) + '%';
  els.missionProgress.classList.toggle('danger', !!danger);
}
function hideMissionProgress() { els.missionProgress.classList.add('hidden'); }

function cleanupMissionEntities() {
  for (const g of [...guards]) removePed(g);
  guards.length = 0;
  if (boss) { removePed(boss); boss = null; }
}
function makeMissionMob(role, spot, outfit, health) {
  const p = new Ped(scene, world, {
    role, x: spot.x, z: spot.z, heading: Math.atan2(player.pos.x - spot.x, player.pos.z - spot.z),
    outfit: { ...outfit }, health, gun: true, state: 'idle',
  });
  p.hostile = false; p.alerted = false; p.onShoot = copShoot; p.idleHeading = p.heading;
  peds.push(p);
  return p;
}
function spawnMissionTargets() {
  cleanupMissionEntities();
  boss = makeMissionMob('target', SPOTS.target, { ...OUTFITS.target, scale: 1.04 }, 170);
  boss.isStoryTarget = true;
  guards.push(makeMissionMob('guard', SPOTS.guard1, OUTFITS.guard, 85));
  guards.push(makeMissionMob('guard', SPOTS.guard2, OUTFITS.guard, 85));
}
const CONTRACT_TITLES = ['Le premier contrat', 'Contre-la-montre', 'Le nettoyage', 'Le grand braquage', 'Livraison express'];

function setupMission(idx, announce = true) {
  cleanupMissionEntities();
  markers.clear(); primaryMarker = null;
  activeMission = null; holdProgress = 0; promptContext = null; hidePrompt(); hideMissionProgress();
  missionIndex = idx;
  if (idx === 0) {
    resetCarTo(missionCar, SPOTS.carStart);
    setPrimaryMarker({ follow: missionCar, icon: 'M', color: '#ffd23f', radius: 2.2, ring: false, beam: false, floatHeight: 3.4, label: 'Voiture de collection' });
    setMissionCard('CONTRAT 01', 'Le premier contrat', 'Récupérez la voiture de collection jaune, garée sur le front de mer.');
    activeMission = { id: 0, step: 'getCar' };
    if (announce) showBanner('CONTRAT 01', 'Le premier contrat', 'Récupérez la voiture de collection sur le front de mer.');
  } else if (idx === 1) {
    setPrimaryMarker({ x: SPOTS.malik.x, z: SPOTS.malik.z, icon: 'M', color: '#ffd23f', radius: 2.8, label: 'Atelier Malik' });
    setMissionCard('CONTRAT 02', 'Contre-la-montre', 'Retrouvez Malik au Parc Nova. Il a un chrono à battre.');
    activeMission = { id: 1, step: 'approach' };
    if (announce) showBanner('CONTRAT 02', 'Contre-la-montre', 'Retrouvez Malik au Parc Nova.');
  } else if (idx === 2) {
    setPrimaryMarker({ x: SPOTS.startM3.x, z: SPOTS.startM3.z, icon: 'M', color: '#ffd23f', radius: 2.8, label: "Planque de l'Est" });
    setMissionCard('CONTRAT 03', 'Le nettoyage', "Rejoignez la planque de l'Est et retrouvez Malik.");
    activeMission = { id: 2, step: 'approach' };
    if (announce) showBanner('CONTRAT 03', 'Le nettoyage', "Rejoignez la planque de l'Est.");
  } else if (idx === 3) {
    setPrimaryMarker({ x: SPOTS.bank.x, z: SPOTS.bank.z, icon: 'M', color: '#ffd23f', radius: 2.8, label: 'Banque Nationale' });
    setMissionCard('CONTRAT 04', 'Le grand braquage', 'Rejoignez la Banque Nationale sur la place centrale.');
    activeMission = { id: 3, step: 'approach', hold: 0 };
    if (announce) showBanner('CONTRAT 04', 'Le grand braquage', 'Rejoignez la Banque Nationale.');
  } else {
    setPrimaryMarker({ x: SPOTS.malik.x, z: SPOTS.malik.z, icon: 'M', color: '#ffd23f', radius: 2.8, label: 'Contrats de Malik' });
    setMissionCard('MODE LIBRE', 'Contrats de Malik', "Malik propose des livraisons sans fin. Rejoignez l'atelier au Parc Nova.");
    activeMission = { id: 4, step: 'approach' };
    if (announce) showBanner('MODE LIBRE', 'Contrats de Malik', 'Des livraisons sans fin au Parc Nova.');
  }
}

function startTimeTrial() {
  activeMission = { id: 1, step: 'run', cp: 0, timeLeft: 85 };
  const p = CHECKPOINTS[0];
  setPrimaryMarker({ x: p.x, z: p.z, icon: 'C', color: '#39d5ff', radius: 4.0, label: 'Checkpoint' });
  setMissionCard('CONTRAT 02', 'Contre-la-montre', 'Foncez de checkpoint en checkpoint avant la fin du chrono.');
  showBanner('CONTRAT 02', 'Contre-la-montre', '6 checkpoints · 85 s · +5 s par checkpoint');
  toast('Prenez un véhicule et roulez !', 'info', 2400);
  audio.radioBlip();
}
function startHunt() {
  spawnMissionTargets();
  activeMission = { id: 2, step: 'hunt' };
  setPrimaryMarker({ follow: boss, icon: '!', color: '#ff5d5d', radius: 1.8, ring: false, beam: false, floatHeight: 3.0, label: 'Viktor Volkov' });
  setMissionCard('CONTRAT 03', 'Le nettoyage', "Éliminez Viktor Volkov près des entrepôts de l'Est.");
  showBanner('CONTRAT 03', 'Le nettoyage', 'Éliminez Viktor Volkov.');
  toast('Cible : Viktor Volkov', 'bad', 2400);
}
function onBossDown() {
  if (!activeMission || activeMission.id !== 2 || activeMission.step !== 'hunt') return;
  activeMission.step = 'escape';
  for (const g of guards) if (!g.isDead) { g.hostile = false; g.alerted = false; g.idleHeading = g.heading; }
  addWanted(1, 'Élimination de Viktor Volkov');
  setPrimaryMarker({ x: SPOTS.extractionM3.x, z: SPOTS.extractionM3.z, icon: '$', color: '#55e58f', radius: 3.4, label: 'Extraction' });
  setMissionCard('CONTRAT 03', 'Le nettoyage', "Viktor est éliminé. Rejoignez le point d'extraction.");
  toast("Cible éliminée. Rejoignez l'extraction.", 'good', 2800);
}
function startDelivery() {
  if (sideJob) { sideJob = null; }
  const cands = ROAD_POINTS.filter((p) => Math.hypot(p.x - player.pos.x, p.z - player.pos.z) > 90);
  const target = cands[Math.floor(Math.random() * cands.length)] || ROAD_POINTS[0];
  activeMission = { id: 4, step: 'deliver', target, timeLeft: 95 };
  setPrimaryMarker({ x: target.x, z: target.z, icon: '$', color: '#55e58f', radius: 3.4, label: 'Point de livraison' });
  setMissionCard('LIVRAISON EXPRESS', 'Contrat de Malik', 'Livrez le colis au point indiqué avant la fin du chrono.');
  showBanner('LIVRAISON EXPRESS', 'Contrat de Malik', 'Rejoignez le point de livraison.');
  audio.radioBlip();
}

function completeMission(idx, reward) {
  const title = CONTRACT_TITLES[idx];
  addMoney(reward, true);
  audio.missionComplete();
  if (idx < 4) { missionIndex = idx + 1; save.missionIndex = missionIndex; }
  else { missionIndex = 4; save.missionIndex = 4; }
  writeSave();
  activeMission = null; missionCooldown = 3.6; missionCooldownAnnounce = true;
  sideJob = null;
  cleanupMissionEntities(); markers.clear(); hideMissionProgress(); hidePrompt(); promptContext = null;
  if (wanted.stars > 0 || copsFoot.length > 0 || copCars.length > 0) clearWanted(true);
  setMissionCard(idx < 4 ? 'CONTRAT TERMINÉ' : 'LIVRAISON TERMINÉE', title, idx < 4 ? 'Prochain contrat dans un instant…' : 'Malik a d’autres livraisons pour vous.');
  const sub = `+ ${formatMoney(reward)} · ${idx === 3 ? 'Mode libre débloqué' : idx < 3 ? 'Nouveau contrat débloqué' : 'Livraison réussie'}`;
  showBanner('CONTRAT TERMINÉ', title, sub, 'gold', 3000);
}
function failMission(reason, silent = false) {
  const idx = missionIndex;
  cleanupMissionEntities(); markers.clear(); hideMissionProgress(); hidePrompt(); promptContext = null;   activeMission = null; holdProgress = 0;
  sideJob = null;
  if (idx === 0) resetCarTo(missionCar, SPOTS.carStart);
  if (!silent) {
    audio.missionFail();
    setMissionCard('CONTRAT ÉCHOUÉ', CONTRACT_TITLES[idx], `${reason} Nouvelle tentative en cours…`);
    showBanner('CONTRAT ÉCHOUÉ', 'Mission échouée', reason, 'fail', 2500);
  }
  missionCooldown = silent ? 0.2 : 2.4;
  missionCooldownAnnounce = false;
}

function updateMission(dt) {
  if (missionCooldown > 0) {
    missionCooldown -= dt;
    if (missionCooldown <= 0) setupMission(missionIndex, missionCooldownAnnounce);
    return;
  }
  const m = activeMission;
  if (!m) return;
  if (m.id === 0) {
    if (m.step === 'getCar') {
      if (missionCar.wrecked) { resetCarTo(missionCar, SPOTS.carStart); return; }
      if (currentCar === missionCar) {
        m.step = 'deliver';
        addWanted(1, 'Vol de véhicule de collection');
        setPrimaryMarker({ x: SPOTS.garage.x, z: SPOTS.garage.z, icon: '$', color: '#55e58f', radius: 3.2, label: 'Garage Nova' });
        setMissionCard('CONTRAT 01', 'Le premier contrat', 'Livrez la voiture au Garage Nova avant d’être arrêté.');
        toast('Livrez la voiture au Garage Nova.', 'info', 2800);
      }
    } else if (m.step === 'deliver') {
      if (missionCar.wrecked) { failMission('La voiture de collection est détruite.'); return; }
      const dG = Math.hypot(missionCar.pos.x - SPOTS.garage.x, missionCar.pos.z - SPOTS.garage.z);
      if (currentCar === missionCar) {
        if (dG < 6.4 && Math.abs(missionCar.speed) < 10) { completeMission(0, 2500); return; }
        setMissionProgress('Distance jusqu’au garage', `${Math.round(dG)} m`, 1 - clamp(dG / 480, 0, 1), false);
      } else {
        const pd = Math.hypot(player.pos.x - SPOTS.garage.x, player.pos.z - SPOTS.garage.z);
        if (pd < 7.5 && currentCar && currentCar !== missionCar && gameClock - (m.wrongT ?? -10) > 4) {
          m.wrongT = gameClock; toast('Ce n’est pas la voiture du contrat.', 'bad', 2000);
        }
        setMissionProgress('Voiture de collection', `${Math.round(dG)} m`, 1 - clamp(dG / 480, 0, 1), false);
      }
    }
    return;
  }
  if (m.id === 1) {
    if (m.step === 'approach') return;
    if (m.step === 'run') {
      m.timeLeft -= dt;
      const cp = CHECKPOINTS[m.cp];
      const dist = Math.hypot(player.pos.x - cp.x, player.pos.z - cp.z);
      if (currentCar && dist < 7.6) {
        m.cp++; m.timeLeft += 5; audio.pickup();
        if (m.cp >= CHECKPOINTS.length) { completeMission(1, 3500); return; }
        const np = CHECKPOINTS[m.cp];
        setPrimaryMarker({ x: np.x, z: np.z, icon: 'C', color: '#39d5ff', radius: 4.0, label: 'Checkpoint' });
        toast(`Checkpoint ${m.cp}/${CHECKPOINTS.length} · +5 s`, 'good', 1800);
      }
      if (m.timeLeft <= 0) { failMission('Temps écoulé.'); return; }
      const cp2 = CHECKPOINTS[m.cp];
      const d2 = Math.hypot(player.pos.x - cp2.x, player.pos.z - cp2.z);
      setMissionProgress(`Checkpoint ${m.cp + 1}/${CHECKPOINTS.length} · ${Math.round(d2)} m${currentCar ? '' : ' — prenez un véhicule'}`, `${Math.max(0, Math.ceil(m.timeLeft))} s`, clamp(m.timeLeft / 85, 0, 1), m.timeLeft < 15);
    }
    return;
  }
  if (m.id === 2) {
    if (m.step === 'approach') return;
    if (m.step === 'hunt') {
      if (!boss) { failMission('La cible a disparu.'); return; }
      if (!boss.isDead) {
        const d = Math.hypot(boss.pos.x - player.pos.x, boss.pos.z - player.pos.z);
        if (d < 24 && !boss.hostile) { boss.alert(player.pos.x, player.pos.z); for (const g of guards) if (!g.isDead) g.alert(player.pos.x, player.pos.z); }
        setMissionProgress(`État de la cible · ${Math.round(d)} m`, `${Math.ceil(boss.health)} / ${boss.maxHealth} PV`, boss.health / boss.maxHealth, false);
      }
    } else if (m.step === 'escape') {
      const d = Math.hypot(player.pos.x - SPOTS.extractionM3.x, player.pos.z - SPOTS.extractionM3.z);
      if (d < 8.0) { completeMission(2, 5000); return; }
      setMissionProgress(`Point d’extraction · ${Math.round(d)} m`, `${Math.round(d)} m`, 1 - clamp(d / 320, 0, 1), wanted.stars >= 3);
    }
    return;
  }
  if (m.id === 3) {
    if (m.step === 'approach') {
      const d = Math.hypot(player.pos.x - SPOTS.bank.x, player.pos.z - SPOTS.bank.z);
      const holding = !currentCar && d < 4.8 && (keys.has('KeyE') || touchState.interact);
      if (holding) {
        m.hold = (m.hold || 0) + dt;
        if (m.hold >= 3) {
          m.hold = 0; m.step = 'rob';
          addWanted(3, 'Braquage de la Banque Nationale');
          setPrimaryMarker({ x: SPOTS.extractionM4.x, z: SPOTS.extractionM4.z, icon: '$', color: '#55e58f', radius: 3.6, label: 'Point de sortie' });
          setMissionCard('CONTRAT 04', 'Le grand braquage', 'Fuyez avec le butin par le pont de l’Est.');
          hidePrompt();
          showBanner('ALARME DÉCLENCHÉE', 'Fuyez avec le butin', 'Rejoignez le point de sortie avant d’être arrêté.');
        }
      } else m.hold = Math.max(0, (m.hold || 0) - dt * 2.5);
    } else if (m.step === 'rob') {
      const d = Math.hypot(player.pos.x - SPOTS.extractionM4.x, player.pos.z - SPOTS.extractionM4.z);
      if (d < 8.5) { completeMission(3, 15000); return; }
      setMissionProgress(`Fuite · ${Math.round(d)} m`, 'Butin à bord', 1 - clamp(d / 320, 0, 1), wanted.stars >= 3);
    }
    return;
  }
  if (m.id === 4) {
    if (m.step === 'approach') return;
    if (m.step === 'deliver') {
      m.timeLeft -= dt;
      const t = m.target;
      const d = Math.hypot(player.pos.x - t.x, player.pos.z - t.z);
      if (d < 8.5) { completeMission(4, 2000); return; }
      if (m.timeLeft <= 0) { failMission('Livraison en retard.'); return; }
      setMissionProgress(`Livraison · ${Math.round(d)} m`, `${Math.max(0, Math.ceil(m.timeLeft))} s`, clamp(m.timeLeft / 95, 0, 1), m.timeLeft < 15);
    }
  }
}

/* ------------------------------------------------------------------ */
/* HUD & minimap                                                       */
/* ------------------------------------------------------------------ */
function refreshWantedHUD() {
  const stars = els.wantedStars.children;
  for (let i = 0; i < stars.length; i++) stars[i].classList.toggle('on', i < wanted.stars);
  els.wantedStars.classList.toggle('hidden', wanted.stars === 0);
}
function updateWeaponHUD() {
  const wi = player.weapon, w = WEAPONS[wi];
  setText(els.weaponName, w.name);
  setText(els.ammoCurrent, String(ammo[wi]));
  setText(els.ammoReserve, String(reserve[wi]));
  els.weaponAmmoRow.classList.toggle('low', ammo[wi] <= Math.max(1, Math.floor(w.mag * 0.25)));
  setText(els.reloadLabel, reload ? 'RECHARGEMENT' : ammo[wi] === 0 ? 'À RECHARGER' : '');
  els.weaponCard.classList.toggle('reloading', !!reload);
  setWidth(els.reloadBar, reload ? (1 - reload.t / reload.total) * 100 : 0);
  els.crosshair.classList.toggle('reloading', !!reload);
  els.crosshair.classList.toggle('aiming', !isTouch && mouse.right && !currentCar);
}
function updateHUD(dt) {
  setText(els.money, cheatInvincible ? '∞' : formatMoney(money));
  const totalMin = Math.floor(world.time * 60);
  setText(els.clock, `${pad2(Math.floor(totalMin / 60) % 24)}:${pad2(totalMin % 60)}`);
  const hp = clamp(player.health, 0, 100);
  setWidth(els.healthBar, hp);
  setText(els.healthNum, String(Math.ceil(hp)));
  els.healthBar.parentElement.classList.toggle('low', hp < 30);
  setWidth(els.armorBar, clamp(player.armor, 0, 100));
  setText(els.armorNum, String(Math.ceil(player.armor)));
  els.wantedStars.classList.toggle('flash', wanted.flash > 0);
  els.wantedStars.classList.toggle('hidden', wanted.stars === 0);
  // barre d'évasion : se remplit quand la police vous perd de vue
  els.evadeWrap.classList.toggle('hidden', wanted.stars === 0);
  if (wanted.stars > 0) {
    setWidth(els.evadeBar, clamp(wanted.evade / (8 + wanted.stars * 2.2), 0, 1) * 100);
    els.evadeWrap.classList.toggle('searching', wanted.evade <= 0.01);
  }
  // alerte de vie basse
  els.vignette.classList.toggle('danger', hp > 0 && hp < 30);
  updateWeaponHUD();
  if (currentCar) {
    const car = currentCar;
    setText(els.speedNum, String(Math.round(Math.abs(car.speed) * 3.6)));
    setWidth(els.speedBar, clamp(Math.abs(car.speed) / (car.type.maxSpeed * 1.05), 0, 1) * 100);
    setText(els.vehicleName, car.label);
    const chp = clamp(car.health, 0, 100);
    setWidth(els.vehicleHealthBar, chp);
    els.vehicleHealthBar.className = chp < 25 ? 'low' : chp < 55 ? 'mid' : '';
  }
  setText(els.zoneName, world.zoneName(player.pos.x, player.pos.z).toUpperCase());
  drawMinimap(dt);
}

const mapBase = document.createElement('canvas');
mapBase.width = mapBase.height = 1300;
const MAP_EXT = 340, MAP_SIZE = 1300, MAP_S = MAP_SIZE / (MAP_EXT * 2);
function buildBaseMap() {
  const g = mapBase.getContext('2d');
  const { ROADS, CENTERS, BLOCK_HALF, PARK_BLOCKS, LOT_BLOCK } = GRID;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#06121d'; g.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
  g.setTransform(MAP_S, 0, 0, MAP_S, MAP_EXT * MAP_S, MAP_EXT * MAP_S);
  // land, promenade, road base
  g.fillStyle = '#1c2c3b'; g.fillRect(-331, -331, 662, 662);
  g.fillStyle = '#2b3847'; g.fillRect(-313, -313, 626, 626);
  // blocks
  for (let i = 0; i < CENTERS.length; i++) {
    for (let j = 0; j < CENTERS.length; j++) {
      const cx = CENTERS[i], cz = CENTERS[j], key = `${i},${j}`;
      g.fillStyle = PARK_BLOCKS.includes(key) ? '#194632' : key === LOT_BLOCK ? '#4b4028' : '#17222e';
      g.fillRect(cx - BLOCK_HALF, cz - BLOCK_HALF, BLOCK_HALF * 2, BLOCK_HALF * 2);
    }
  }
  // buildings
  g.fillStyle = '#0c151f';
  for (const b of world.buildings) g.fillRect(b.cx - b.collW / 2, b.cz - b.collD / 2, b.collW, b.collD);
  // parks
  for (const key of PARK_BLOCKS) {
    const [i, j] = key.split(',').map(Number);
    const cx = CENTERS[i], cz = CENTERS[j];
    g.strokeStyle = 'rgba(225,205,150,.45)'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(cx - 25, cz); g.lineTo(cx + 25, cz); g.moveTo(cx, cz - 25); g.lineTo(cx, cz + 25); g.stroke();
    g.fillStyle = '#2d7892'; g.beginPath(); g.arc(cx, cz, 4.6, 0, Math.PI * 2); g.fill();
  }
  // garage yard
  { const [i, j] = LOT_BLOCK.split(',').map(Number); const cx = CENTERS[i], cz = CENTERS[j]; g.fillStyle = 'rgba(255,205,100,.12)'; g.fillRect(cx - 24, cz - 11, 48, 27); }
  // subtle lane lines
  g.strokeStyle = 'rgba(255,255,255,.085)'; g.lineWidth = 0.7;
  for (const r of ROADS) {
    g.beginPath(); g.moveTo(-304, r); g.lineTo(304, r); g.stroke();
    g.beginPath(); g.moveTo(r, -304); g.lineTo(r, 304); g.stroke();
  }
  g.strokeStyle = 'rgba(255,195,95,.18)'; g.lineWidth = 0.45;
  for (const r of ROADS) {
    g.beginPath(); g.moveTo(-300, r); g.lineTo(300, r); g.stroke();
    g.beginPath(); g.moveTo(r, -300); g.lineTo(r, 300); g.stroke();
  }
  g.strokeStyle = 'rgba(160,200,235,.28)'; g.lineWidth = 1.0; g.strokeRect(-330.5, -330.5, 661, 661);
  g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1.7; g.strokeRect(-313, -313, 626, 626);
  g.setTransform(1, 0, 0, 1, 0, 0);
  // vignette frame
  const vg = g.createRadialGradient(MAP_SIZE / 2, MAP_SIZE / 2, MAP_SIZE * 0.3, MAP_SIZE / 2, MAP_SIZE / 2, MAP_SIZE * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,8,14,.42)');
  g.fillStyle = vg; g.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
}

let minimapTimer = 0;
function drawMinimap(dt, force = false) {
  minimapTimer -= dt;
  if (minimapTimer > 0 && !force) return;
  minimapTimer = 0.05;
  const cv = els.minimap, ctx = cv.getContext('2d'), S = cv.width;
  const range = 92, cx = S / 2, cy = S / 2, scale = S / (range * 2);
  const px = player.pos.x, pz = player.pos.z;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#06121d'; ctx.fillRect(0, 0, S, S);
  const cropW = 2 * range * MAP_S;
  const sx = (px + MAP_EXT) * MAP_S - cropW / 2, sy = (pz + MAP_EXT) * MAP_S - cropW / 2;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(mapBase, sx, sy, cropW, cropW, 0, 0, S, S);
  const vg = ctx.createRadialGradient(cx, cy, S * 0.24, cx, cy, S * 0.62);
  vg.addColorStop(0, 'rgba(4,9,15,0)'); vg.addColorStop(1, 'rgba(4,9,15,.48)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, S, S);
  const posOf = (wx, wz) => [cx + (wx - px) * scale, cy + (wz - pz) * scale];
  const clampEdge = (mx, my) => {
    const dx = mx - cx, dy = my - cy, m = Math.hypot(dx, dy), max = S / 2 - 24;
    if (m > max) return [cx + (dx / m) * max, cy + (dy / m) * max, true];
    return [mx, my, false];
  };
  // view cone
  const camYaw = currentCar ? currentCar.heading + carCamYawOffset : lookYaw;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(Math.cos(camYaw), Math.sin(camYaw)));
  const cone = ctx.createLinearGradient(0, 0, 150, 0);
  cone.addColorStop(0, 'rgba(255,255,255,.16)'); cone.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 160, -0.4, 0.4); ctx.closePath(); ctx.fill();
  ctx.restore();
  // pickups
  for (const p of pickups) {
    if (!p.active) continue;
    const [mx, my] = posOf(p.x, p.z);
    if (mx < 4 || my < 4 || mx > S - 4 || my > S - 4) continue;
    ctx.fillStyle = p.type === 'cash' ? '#ffc84a' : p.type === 'health' ? '#74f0a2' : p.type === 'armor' ? '#5ccfff' : '#ff9b45';
    ctx.beginPath(); ctx.arc(mx, my, 5, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.stroke();
  }
  // police blips
  const pulse = 0.5 + 0.5 * Math.sin(gameClock * 12);
  const drawCop = (wx, wz) => {
    const [x0, y0] = posOf(wx, wz);
    if (x0 < -10 || y0 < -10 || x0 > S + 10 || y0 > S + 10) return;
    const [mx, my] = clampEdge(x0, y0);
    ctx.beginPath(); ctx.arc(mx, my, 9, 0, Math.PI * 2);
    ctx.fillStyle = pulse > 0.5 ? '#ff4545' : '#3d8bff'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(mx, my, 3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
  };
  for (const c of copCars) if (!c.wrecked && c !== currentCar && !c.retiring) drawCop(c.pos.x, c.pos.z);
  for (const p of copsFoot) if (!p.isDead && p.retireT === undefined) drawCop(p.pos.x, p.pos.z);
  // véhicule livré par le téléphone
  if (delivery && delivery.car && delivery.car !== currentCar && !delivery.car.wrecked) {
    const dc = delivery.car;
    const [x0, y0] = posOf(dc.pos.x, dc.pos.z);
    const [mx, my] = clampEdge(x0, y0);
    ctx.beginPath(); ctx.arc(mx, my, 12, 0, Math.PI * 2); ctx.fillStyle = '#ffb347'; ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(5,9,14,.9)'; ctx.stroke();
    ctx.fillStyle = '#0a0d12'; ctx.font = '900 14px "Arial Black", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('V', mx, my + 1);
  }
  // mission markers
  for (const m of markers.markers) {
    if (m.minimap === false) continue;
    const f = m.follow;
    const wx = f ? f.pos.x : m.group.position.x, wz = f ? f.pos.z : m.group.position.z;
    const [x0, y0] = posOf(wx, wz);
    const [mx, my, out] = clampEdge(x0, y0);
    const col = m.color;
    if (out) {
      const a = Math.atan2(my - cy, mx - cx);
      ctx.save(); ctx.translate(cx + Math.cos(a) * (S / 2 - 4), cy + Math.sin(a) * (S / 2 - 4)); ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(12, 0); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    const r = out ? 15 : 21;
    ctx.beginPath(); ctx.arc(mx, my, r + 7 + Math.sin(gameClock * 4 + m.pulse) * 4, 0, Math.PI * 2);
    ctx.strokeStyle = col; ctx.globalAlpha = 0.32; ctx.lineWidth = 4; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(5,9,14,.9)'; ctx.stroke();
    ctx.fillStyle = '#0a0d12'; ctx.font = `900 ${out ? 20 : 26}px "Arial Black", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(m.icon || 'M', mx, my + 2);
  }
  // player arrow
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI - (currentCar ? currentCar.heading : player.heading));
  ctx.shadowColor = 'rgba(255,255,255,.7)'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#091019'; ctx.lineWidth = 5;
  ctx.beginPath();
  if (currentCar) { ctx.moveTo(0, -32); ctx.lineTo(22, 21); ctx.lineTo(0, 12); ctx.lineTo(-22, 21); }
  else { ctx.moveTo(0, -27); ctx.lineTo(18, 19); ctx.lineTo(0, 10); ctx.lineTo(-18, 19); }
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.shadowBlur = 0;
}

/* ------------------------------------------------------------------ */
/* Simulation, population, audio feedback                              */
/* ------------------------------------------------------------------ */
let trafficTimer = 0;

let carContactCooldown = 0;

// Une voiture ne traverse pas le joueur à pied : elle le pousse et le blesse au choc.
function resolvePlayerCarContacts(dt) {
  carContactCooldown = Math.max(0, carContactCooldown - dt);
  const pr = 0.42;
  for (const car of cars) {
    if (car === currentCar || !car.group.visible) continue;
    const rough = car.length * 0.5 + car.width * 0.5 + 2;
    const ddx = player.pos.x - car.pos.x, ddz = player.pos.z - car.pos.z;
    if (ddx * ddx + ddz * ddz > rough * rough) continue;
    const fxw = Math.sin(car.heading), fzw = Math.cos(car.heading);
    const ahead = ddx * fxw + ddz * fzw;       // axe avant / arrière de la voiture
    const side = ddx * (-fzw) + ddz * fxw;     // axe latéral
    const halfL = car.length / 2, halfW = car.width / 2;
    const penL = halfL + pr - Math.abs(ahead);
    const penS = halfW + pr - Math.abs(side);
    if (penL <= 0 || penS <= 0) continue;
    // On sort le joueur par le côté le plus proche (capot, coffre ou portière).
    let pushX, pushZ, depth;
    if (penS < penL) {
      const s = side >= 0 ? 1 : -1;
      pushX = -fzw * s; pushZ = fxw * s; depth = penS;
    } else {
      const s = ahead >= 0 ? 1 : -1;
      pushX = fxw * s; pushZ = fzw * s; depth = penL;
    }
    player.pos.x += pushX * (depth + 0.01);
    player.pos.z += pushZ * (depth + 0.01);
    const p = { x: player.pos.x, z: player.pos.z };
    const res = world.resolveCircle(p, pr);
    player.pos.x = p.x; player.pos.z = p.z;
    player.pos.y = world.surfaceHeight(player.pos.x, player.pos.z);
    // Le joueur ne peut plus avancer dans la voiture.
    const vin = player.vx * pushX + player.vz * pushZ;
    if (vin < 0) { player.vx -= pushX * vin; player.vz -= pushZ * vin; }
    const carSp = Math.hypot(car.vx, car.vz);
    const closing = car.vx * pushX + car.vz * pushZ; // > 0 : la voiture va vers le joueur
    if (carSp > 2.2 && closing > 1.2) {
      // La voiture perd un peu de vitesse à l'impact.
      if (!car.wrecked) { car.vx *= 0.985; car.vz *= 0.985; }
      if (carContactCooldown <= 0) {
        carContactCooldown = 0.45;
        const dmg = clamp((carSp - 1.5) * 3.0, 4, 60);
        damagePlayer(dmg, car.pos.x, car.pos.z, 'Renversé par une voiture');
        if (mode !== 'playing') return;
        player.vx += pushX * Math.min(carSp * 0.75, 12) + car.vx * 0.35;
        player.vz += pushZ * Math.min(carSp * 0.75, 12) + car.vz * 0.35;
        audio.impact();
        shake = Math.max(shake, 0.22);
      }
    }
  }
}

function runOverCheck() {
  const car = currentCar;
  if (!car || car.wrecked || Math.abs(car.speed) < 2.5) return;
  const fxw = Math.sin(car.heading), fzw = Math.cos(car.heading);
  for (const ped of [...peds]) {
    if (ped.isDead) continue;
    const dx = ped.pos.x - car.pos.x, dz = ped.pos.z - car.pos.z;
    const ahead = dx * fxw + dz * fzw, side = dx * (-fzw) + dz * fxw;
    if (Math.abs(ahead) > car.length / 2 + 0.5 || Math.abs(side) > car.width / 2 + 0.55) continue;
    const d = Math.hypot(dx, dz);
    const nx = d > 0.02 ? dx / d : fxw, nz = d > 0.02 ? dz / d : fzw;
    damagePed(ped, 240, nx, nz, true);
    fx.hitPed(ped.pos.x, ped.pos.y + 1.0, ped.pos.z);
    audio.impact();
    shake = Math.max(shake, 0.25);
    car.vx *= 0.9; car.vz *= 0.9;
  }
}

function updateSimulationAI(dt, ambient = false) {
  for (const car of [...cars]) {
    if (car === currentCar) continue;
    if (car.wrecked) {
      if (Math.abs(car.speed) > 0.2) { car.vx *= Math.exp(-3 * dt); car.vz *= Math.exp(-3 * dt); }
      car._integrateOnly(dt);
      continue;
    }
    if (car.retiring) { car.drive(dt, { throttle: 0, steer: 0, handbrake: true }); continue; }
    if (car.aiMode === 'traffic' || car.aiMode === 'chase') {
      car.driveAI(dt, { world, playerPos: player.pos, cars, rng: Math.random });
    }
  }
  const events = resolveCarCollisions(cars);
  if (ambient) {
    for (const ev of events) {
      if (ev.a.health <= 0) ev.a.wrecked = true;
      if (ev.b.health <= 0) ev.b.wrecked = true;
    }
    for (const car of cars) { car.crashEvent = null; car.updateVisual(dt, world.night, gameClock); }
  } else {
    processCarEvents(events);
    for (const car of cars) car.updateVisual(dt, world.night, gameClock);
  }
  const ctx = { playerPos: player.pos, playerAimY: player.pos.y + (currentCar ? 0.9 : 1.35), wanted: ambient ? 0 : wanted.stars };
  for (const ped of [...peds]) ped.update(dt, ctx);
  if (!ambient) {
    processCarEvents();
    updateWreckEffects(dt);
    runOverCheck();
  }
}

function updatePedPopulation() {
  for (const ped of [...peds]) {
    if (!ped.isDead) {
      if (ped.role === 'civil' && Math.hypot(ped.pos.x - player.pos.x, ped.pos.z - player.pos.z) > 145) relocateCivilian(ped, Math.random);
      continue;
    }
    if (ped.role === 'civil') {
      if (ped.deadTimer > 18) {
        removePed(ped);
        const block = randomCivilBlockFar(45, Math.random);
        if (block) addCivilianToBlock(block[0], block[1], Math.random);
      }
    } else if (ped.deadTimer > 9) removePed(ped);
  }
}
function updateTrafficPopulation(dt) {
  trafficTimer -= dt;
  if (trafficTimer > 0) return;
  trafficTimer = 1.6;
  for (const car of [...cars]) {
    if (car.aiMode === 'traffic' && !car.wrecked && Math.hypot(car.pos.x - player.pos.x, car.pos.z - player.pos.z) > 215) removeCar(car);
  }
  let count = cars.filter((c) => c.aiMode === 'traffic' && !c.wrecked).length;
  let tries = 0;
  while (count < 12 && tries < 3) {
    tries++;
    if (spawnTrafficCar(player.pos.x, player.pos.z, 70, 150, Math.random)) count++;
  }
  // towing very old wrecks
  for (const car of [...cars]) {
    if (car.wrecked && car !== currentCar && (car.wreckTimer || 0) > 60) removeCar(car);
  }
}

function updateAudioAndRegen(dt) {
  if (gameClock - player.lastDamageTime > 7 && player.health > 0 && player.health < 50) player.health = Math.min(50, player.health + dt * 5);
  if (currentCar) {
    const car = currentCar;
    const sf = car.speed / (car.type.maxSpeed * 0.8);
    const drifting = (car.handbrake && Math.abs(car.speed) > 4) || Math.abs(car.vLat) > 3.5;
    audio.updateEngine(clamp(sf, -0.5, 1), player.throttleInput, drifting, true);
  } else audio.updateEngine(0, 0, false, false);

  let nearCop = Infinity, nearCopPos = null;
  for (const c of copCars) {
    if (c.wrecked || c.retiring || c === currentCar) continue;
    const d = Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z);
    if (d < nearCop) { nearCop = d; nearCopPos = c.pos; }
  }
  for (const p of copsFoot) {
    if (p.isDead || p.retireT !== undefined) continue;
    const d = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z);
    if (d < nearCop) { nearCop = d; nearCopPos = p.pos; }
  }
  audio.sirenNear(nearCop, wanted.stars > 0 ? 1 : 0);
  if (nearCop < 70 && wanted.stars > 0 && nearCopPos) {
    const s = Math.sin(gameClock * 16);
    world.pulseLight(0, nearCopPos.x, nearCopPos.y + 2.0, nearCopPos.z, s > 0 ? 1 : 0.12, 0.12, s > 0 ? 0.1 : 1, 55);
  }

  if (currentCar) {
    const car = currentCar;
    const fxw = Math.sin(car.heading), fzw = Math.cos(car.heading);
    playerLight.position.set(car.pos.x + fxw * car.length * 0.5, car.pos.y + 0.9, car.pos.z + fzw * car.length * 0.5);
    playerLight.target.position.set(car.pos.x + fxw * 26, car.pos.y + 0.15, car.pos.z + fzw * 26);
    playerLight.target.updateMatrixWorld();
    playerLight.intensity = car.wrecked ? 0 : (0.03 + world.night) * 300;
  } else playerLight.intensity = 0;
}

function updateGameplay(dt) {
  updateWeaponTimers(dt);
  if (currentCar) {
    const car = currentCar;
    let thr = 0, st = 0;
    if (keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) thr += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) thr -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) st -= 1;
    if (keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft')) st += 1;
    if (isTouch && touchState.active) {
      const jx = touchState.x, jy = -touchState.y;
      if (Math.abs(jy) > 0.15) thr += jy;
      if (Math.abs(jx) > 0.15) st -= jx;
    }
    if (touchState.gas) thr = Math.max(thr, 1);
    if (touchState.brake) thr = Math.min(thr, -1);
    thr = clamp(thr, -1, 1); st = clamp(st, -1, 1);
    const handbrake = keys.has('Space') || touchState.handbrake;
    player.throttleInput = thr; player.handbrake = handbrake;
    car.drive(dt, { throttle: thr, steer: st, handbrake });
    player.pos.set(car.pos.x, car.pos.y, car.pos.z);
    player.vx = car.vx; player.vz = car.vz; player.speed = Math.abs(car.speed);
    jumpQueued = false;
    // fumée de pneus en dérapage (frein à main ou glisse latérale)
    const sliding = !car.wrecked && ((car.handbrake && Math.abs(car.speed) > 4) || Math.abs(car.vLat) > 3.2);
    if (sliding) {
      car.tireSmoke -= dt;
      if (car.tireSmoke <= 0) {
        car.tireSmoke = 0.045;
        const hh = car.heading, fw = Math.sin(hh), fz2 = Math.cos(hh), rw = Math.cos(hh), rz2 = -Math.sin(hh);
        for (const sx of [-1, 1]) {
          const wx = car.pos.x - fw * car.type.wheelbase * 0.5 + rw * sx * car.width * 0.42;
          const wz = car.pos.z - fz2 * car.type.wheelbase * 0.5 + rz2 * sx * car.width * 0.42;
          fx.smoke(wx, car.pos.y + 0.15, wz, {
            vx: -fw * 1.2 + (Math.random() - 0.5), vy: 0.5 + Math.random() * 0.4, vz: -fz2 * 1.2 + (Math.random() - 0.5),
            size: 0.35, endSize: 1.9, life: 0.9, opacity: 0.28, color: 0xb9bcc0, gravity: 0.1,
          });
        }
      }
    } else car.tireSmoke = 0;
    if (car.wrecked && !car.exploded) handleWreck(car);
  } else {
    player.throttleInput = 0; player.handbrake = false;
    updatePlayerOnFoot(dt);
    const w = WEAPONS[player.weapon];
    if (fireQueued) {
      if (fireCooldown <= 0 && !reload) tryFire();
      fireQueued = false;
    }
    if (!reload && mouse.left && w.auto && fireCooldown <= 0) tryFire();
    if (!reload && isTouch && touchState.fireHeld && w.auto && fireCooldown <= 0) tryFire();
  }
  if (mode !== 'playing') return;
  updateSimulationAI(dt, false);
  if (mode !== 'playing') return;
  if (!currentCar) resolvePlayerCarContacts(dt);
  if (mode !== 'playing') return;
  updateMilitaryBase(dt);
  if (mode !== 'playing') return;
  updateWanted(dt);
  if (mode !== 'playing') return;
  updateMission(dt);
  if (mode !== 'playing') return;
  updateSideJob(dt);
  if (mode !== 'playing') return;
  updatePickups(dt);
  updateTrafficPopulation(dt);
  updatePedPopulation();
  updateAudioAndRegen(dt);
  updatePrompt();
  if (currentCar) updateCarCamera(dt); else updateOnFootCamera(dt);
  markers.update(dt);
  updatePhone(dt);
  updateHUD(dt);
  updateWeatherCycle(dt);
}

/* ------------------------------------------------------------------ */
/* Météo : changement automatique au fil du temps (pluie, brouillard…) */
/* ------------------------------------------------------------------ */
let weatherMode = 'clear', weatherTimer = 50;
const WEATHER_LABELS = { clear: 'Dégagé', cloudy: 'Nuageux', rain: 'Pluie', fog: 'Brouillard', storm: 'Orage' };
const WEATHER_NEXT = {
  clear: [['clear', 0.5], ['cloudy', 0.5]],
  cloudy: [['clear', 0.34], ['rain', 0.44], ['fog', 0.22]],
  rain: [['cloudy', 0.5], ['storm', 0.2], ['clear', 0.3]],
  storm: [['rain', 0.6], ['cloudy', 0.4]],
  fog: [['cloudy', 0.55], ['clear', 0.45]],
};
function updateWeatherCycle(dt) {
  weatherTimer -= dt;
  if (weatherTimer > 0) return;
  weatherTimer = 65 + Math.random() * 60;
  const opts = WEATHER_NEXT[weatherMode] || WEATHER_NEXT.clear;
  let roll = Math.random(), next = 'clear';
  for (const [m, p] of opts) { if (roll < p) { next = m; break; } roll -= p; }
  if (next === weatherMode) { weatherTimer = 18; return; }
  weatherMode = next;
  world.setWeather(next);
  toast(`Météo : ${WEATHER_LABELS[next] || next}`, 'info', 2800);
}

/* ------------------------------------------------------------------ */
/* Transitions: WASTED / BUSTED                                       */
/* ------------------------------------------------------------------ */
let fadeOutActive = false;
function beginFade(style, kicker, title, sub, duration, cb) {
  mode = 'transition';
  if (phoneOpen) closePhone(false);
  if (shopOpen) closeShop(false);
  transitionTimer = duration; transitionCallback = cb; fadeOutActive = false;
  clearInputState(); releasePointer(); hidePrompt(); hideLockHint();
  document.body.classList.remove('scoped');
  els.pause.classList.add('hidden'); els.controlsModal.classList.add('hidden'); els.touch.classList.add('hidden');
  setText(els.fadeKicker, kicker); setText(els.fadeTitle, title); setText(els.fadeSub, sub);
  els.fade.className = style; void els.fade.offsetWidth; els.fade.classList.add('show');
}
function tickFadeIn(dt) {
  transitionTimer -= dt;
  if (transitionTimer > 0) return;
  const cb = transitionCallback; transitionCallback = null;
  fadeOutActive = true; transitionTimer = 0.85;
  if (cb) cb(); else mode = 'playing';
}
function tickFadeOut(dt) {
  transitionTimer -= dt;
  if (transitionTimer > 0) return;
  fadeOutActive = false; els.fade.className = '';
  if (mode === 'playing') {
    els.touch.classList.toggle('hidden', !isTouch);
    requestPointerLockSafe();
    if (!isTouch && !pointerLocked && pointerLockUnavailable) showLockHint('Glissez avec la souris pour orienter la caméra', 7000);
  }
}
function respawnPlayer(spot, armor) {
  player.pos.set(spot.x, world.surfaceHeight(spot.x, spot.z), spot.z);
  player.vx = 0; player.vz = 0; player.vy = 0; player.jumpY = 0; player.onGround = true; player.speed = 0; player.speed = 0;
  player.health = player.maxHealth; player.armor = armor; player.lastDamageTime = -100;
  player.heading = Math.atan2(-player.pos.x, -player.pos.z); lookYaw = player.heading; lookPitch = 0.14; zoomCur = 0; smoothFov = 62;
  reload = null; fireCooldown = 0; aimTimer = 0; switchCooldown = 0; hitmarkerTimer = 0; recoilLock = 0;
  recoilReturn.pitch = 0; recoilReturn.yaw = 0; playerHuman.setWeapon(WEAPONS[player.weapon].id);
  syncPlayerVisibility();
  playerHuman.root.position.set(player.pos.x, player.pos.y, player.pos.z); playerHuman.root.rotation.set(0, player.heading, 0);
  document.body.classList.add('on-foot'); document.body.classList.remove('in-car');
  els.vehicleHud.classList.add('hidden'); els.weaponCard.classList.remove('hidden'); els.crosshair.classList.remove('in-car', 'aiming', 'reloading');
  els.hud.classList.remove('hidden');
  playerLight.intensity = 0;
  mode = 'playing'; els.touch.classList.toggle('hidden', !isTouch);
  setupMission(missionIndex, false);
  updateControlsHint(); updateRadioHUD(); updateWeaponHUD(); refreshWantedHUD();
  snapActiveCamera();
}
function wasted() {
  if (mode !== 'playing') return;
  if (cheatInvincible) { player.health = player.maxHealth; return; }
  const fee = Math.min(money, 250);
  beginFade('wasted', 'URGENCES', 'WASTED', fee > 0 ? `Frais d’hôpital : ${formatMoney(fee)}` : 'Aucun frais d’hôpital', 1.5, () => {
    if (currentCar) exitCar(true);
    cleanupCops(); cleanupMissionEntities(); markers.clear(); activeMission = null; missionCooldown = 0; holdProgress = 0; promptContext = null; hidePrompt(); hideMissionProgress();
    if (fee > 0) addMoney(-fee, false);
    respawnPlayer(SPOTS.hospital, 0);
    toast('Vous vous réveillez à l’hôpital.', 'info', 2800);
  });
}
function busted() {
  if (mode !== 'playing') return;
  if (cheatInvincible) { wanted.bustT = 0; return; }
  const fee = Math.min(money, Math.max(150, Math.round(money * 0.1)));
  beginFade('busted', 'POLICE DE NOVA CITY', 'BUSTED', fee > 0 ? `Caution : ${formatMoney(fee)}` : 'Aucune caution', 1.3, () => {
    if (currentCar) exitCar(true);
    cleanupCops(); cleanupMissionEntities(); markers.clear(); activeMission = null; missionCooldown = 0; holdProgress = 0; promptContext = null; hidePrompt(); hideMissionProgress();
    if (fee > 0) addMoney(-fee, false);
    respawnPlayer(SPOTS.police, 50);
    toast('Libéré du commissariat.', 'info', 2800);
  });
}

/* ------------------------------------------------------------------ */
/* Menu, pause, start / restart                                        */
/* ------------------------------------------------------------------ */
function refreshMenuUI() {
  const canContinue = !!hasProgress;
  els.btnContinue.classList.toggle('hidden', !canContinue);
  els.btnNew.classList.toggle('btn-primary', !canContinue);
  els.btnNew.classList.toggle('btn-ghost', canContinue);
  const s1 = els.btnNew.querySelector('span'), s2 = els.btnNew.querySelector('small');
  if (s1) s1.textContent = canContinue ? 'Nouvelle partie' : 'Jouer';
  if (s2) s2.textContent = canContinue ? 'Efface la sauvegarde actuelle' : "Lancer l'aventure";
  setText(els.continueInfo, `${contractLabel(save.missionIndex)} · ${formatMoney(save.money)}`);
  els.saveInfo.innerHTML = canContinue
    ? `<i></i> Sauvegarde locale · ${contractLabel(save.missionIndex)} · ${formatMoney(save.money)}`
    : '<i></i> Nouvelle partie · $500';
}
function updatePauseStats() {
  setText(els.pauseMoney, moneyLabel());
  setText(els.pauseMission, contractLabel(missionIndex));
  setText(els.pauseWanted, wanted.stars > 0 ? '★'.repeat(wanted.stars) + '☆'.repeat(5 - wanted.stars) : 'Aucune');
  syncCheatMessage();
  if (els.cheatBadge) els.cheatBadge.classList.toggle('hidden', !cheatInvincible);
}
function openControlsModal() { els.controlsModal.classList.remove('hidden'); }
function closeControlsModal() { els.controlsModal.classList.add('hidden'); }

function startGame(fresh = false) {
  audio.init();
  if (phoneOpen) closePhone(false);
  if (shopOpen) closeShop(false);
  delivery = null;
  sideJob = null;
  if (fresh) {
    money = 500; missionIndex = 0; save.money = 500; save.missionIndex = 0; writeSave(); hasProgress = true;
    if (cheatInvincible) setCheatInvincible(false);
  } else hasProgress = true;
  if (cheatInvincible) money = CHEAT_MONEY;
  if (currentCar) exitCar(true);
  cleanupCops(); cleanupMissionEntities(); markers.clear();
  activeMission = null; missionCooldown = 0; missionCooldownAnnounce = true; holdProgress = 0; promptContext = null; hidePrompt(); hideMissionProgress();
  transitionCallback = null; fadeOutActive = false; els.fade.className = '';
  // vehicles
  for (const car of [...cars]) if (car !== missionCar && car !== malikCar && car !== policeParkedCar && !car.military) removeCar(car);
  resetMilitaryVehicles();
  resetCarTo(missionCar, SPOTS.carStart); resetCarTo(malikCar, SPOTS.malikCar); resetCarTo(policeParkedCar, SPOTS.policeCar);
  const trng = makeRng(777 + (fresh ? 0 : Math.floor(Math.random() * 997)));
  for (let i = 0; i < 12; i++) spawnTrafficCar(SPAWN.x, SPAWN.z, 55, 150, trng);
  // pedestrians
  for (const ped of [...peds]) {
    if (ped.role !== 'civil') removePed(ped);
    else { ped._wantedHit = false; if (Math.hypot(ped.pos.x - SPAWN.x, ped.pos.z - SPAWN.z) > 145) relocateCivilian(ped, Math.random); }
  }
  ensureBaseGuards(); baseEnterCd = 0;
  for (const p of pickups) { p.active = true; p.group.visible = true; p.respawn = 0; }
  // world & clock
  world.setTime(17.6); gameClock = 0; trafficTimer = 0; minimapTimer = 0;
  // player
  player.pos.set(SPAWN.x, world.surfaceHeight(SPAWN.x, SPAWN.z), SPAWN.z);
  player.heading = SPAWN.heading; lookYaw = SPAWN.yaw; lookPitch = 0.14;
  player.vx = 0; player.vz = 0; player.vy = 0; player.jumpY = 0; player.onGround = true; player.speed = 0;
  player.health = player.maxHealth; player.armor = 50; player.weapon = 0; player.lastDamageTime = -100;
  player.throttleInput = 0; player.handbrake = false; player.aim = false;
  ammo = START_AMMO.slice(); reserve = START_RESERVE.slice();
  reload = null; fireCooldown = 0; aimTimer = 0; emptyCooldown = 0; switchCooldown = 0; hitmarkerTimer = 0; zoomCur = 0; recoilLock = 0;
  recoilReturn.pitch = 0; recoilReturn.yaw = 0; playerHuman.setWeapon(WEAPONS[player.weapon].id);
  carCamMode = 0; carCamYawOffset = 0; carCamPitch = 0.14; lookIdle = 0; lastExitToast = -10;
  syncPlayerVisibility();
  playerHuman.root.position.set(player.pos.x, player.pos.y, player.pos.z); playerHuman.root.rotation.set(0, player.heading, 0);
  document.body.classList.add('on-foot'); document.body.classList.remove('in-car');
  // screens
  els.pause.classList.add('hidden'); els.controlsModal.classList.add('hidden'); hideLockHint();
  els.menu.classList.add('leaving');
  setTimeout(() => { if (mode !== 'menu') els.menu.classList.add('hidden'); els.menu.classList.remove('leaving'); }, 620);
  els.controlsHint.classList.remove('dim');
  els.hud.classList.remove('hidden'); els.touch.classList.toggle('hidden', !isTouch);
  els.vehicleHud.classList.add('hidden'); els.weaponCard.classList.remove('hidden');
  els.crosshair.classList.remove('in-car', 'aiming', 'reloading', 'firing');
  els.toasts.innerHTML = '';
  playerLight.intensity = 0;
  mode = 'playing';
  setupMission(missionIndex, true);
  refreshWantedHUD(); updateWeaponHUD(); updateRadioHUD(); updateControlsHint();
  audio.setRadioActive(false); audio.updateEngine(0, 0, false, false);
  snapActiveCamera(); updateHUD(0); drawMinimap(0, true);
  requestPointerLockSafe();
  if (!isTouch && pointerLockUnavailable) showLockHint('Glissez avec la souris pour orienter la caméra', 8000);
}

function gotoMenu() {
  if (mode === 'playing' || mode === 'paused') {
    if (!cheatInvincible) save.money = money;
    save.missionIndex = missionIndex; writeSave(); hasProgress = true;
  }
  if (phoneOpen) closePhone(false);
  if (shopOpen) closeShop(false);
  delivery = null;
  sideJob = null;
  if (currentCar) exitCar(true);
  cleanupCops(); cleanupMissionEntities(); markers.clear();
  activeMission = null; missionCooldown = 0; holdProgress = 0; transitionCallback = null; fadeOutActive = false; transitionTimer = 0;
  clearInputState(); releasePointer(); hidePrompt(); hideLockHint();
  els.pause.classList.add('hidden'); els.controlsModal.classList.add('hidden'); els.touch.classList.add('hidden');
  els.fade.className = ''; els.hud.classList.add('hidden');
  els.menu.classList.remove('hidden', 'leaving');
  playerLight.intensity = 0;
  document.body.classList.remove('scoped');
  syncPlayerVisibility();
  document.body.classList.add('on-foot'); document.body.classList.remove('in-car');
  audio.setRadioActive(false); audio.updateEngine(0, 0, false, false);
  mode = 'menu'; menuT = 0;
  refreshMenuUI();
}

function pauseGame() {
  if (mode !== 'playing' || fadeOutActive) return;
  mode = 'paused';
  if (phoneOpen) closePhone(false);
  if (shopOpen) closeShop(false);
  clearInputState(); releasePointer(); hideLockHint();
  els.touch.classList.add('hidden'); els.pause.classList.remove('hidden'); updatePauseStats();
  document.body.classList.remove('scoped');
  audio.setRadioActive(false); audio.updateEngine(0, 0, false, false);
}
function resumeGame(reset = false) {
  if (mode !== 'paused') return;
  els.pause.classList.add('hidden'); els.controlsModal.classList.add('hidden');
  if (reset) {
    if (currentCar) exitCar(true);
    cleanupCops(); cleanupMissionEntities(); markers.clear();
    activeMission = null; missionCooldown = 0; holdProgress = 0; promptContext = null; hidePrompt(); hideMissionProgress();
    wanted.stars = 0; wanted.flash = 0; wanted.evade = 0; wanted.bustT = 0; refreshWantedHUD();
    mode = 'playing';
    setupMission(missionIndex, false);
    toast('Contrat réinitialisé.', 'info', 2200);
  }
  mode = 'playing';
  els.touch.classList.toggle('hidden', !isTouch); hideLockHint();
  audio.init(); audio.setRadioActive(!!currentCar);
  updateControlsHint(); updateRadioHUD(); updateWeaponHUD();
  snapActiveCamera(); requestPointerLockSafe();
  if (!isTouch && pointerLockUnavailable) showLockHint('Glissez avec la souris pour orienter la caméra', 8000);
}

/* ------------------------------------------------------------------ */
/* Init, events, main loop                                             */
/* ------------------------------------------------------------------ */
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  applyRenderSize();
}
window.addEventListener('resize', onResize);

els.btnContinue.addEventListener('click', () => { audio.init(); audio.uiClick(); money = save.money; missionIndex = save.missionIndex; hasProgress = true; startGame(false); });
els.btnNew.addEventListener('click', () => { audio.init(); audio.uiClick(); startGame(true); });
els.btnQuality.addEventListener('click', () => { audio.init(); audio.uiClick(); applyQuality(quality === 'high' ? 'perf' : 'high'); });
els.btnPauseQuality.addEventListener('click', () => { audio.uiClick(); applyQuality(quality === 'high' ? 'perf' : 'high'); });
els.btnControlsMain.addEventListener('click', () => { audio.init(); audio.uiClick(); openControlsModal(); });
els.btnPauseControls.addEventListener('click', () => { audio.uiClick(); openControlsModal(); });
els.btnCloseControls.addEventListener('click', () => { audio.uiClick(); closeControlsModal(); });
els.btnResume.addEventListener('click', () => { audio.uiClick(); resumeGame(false); });
els.btnRestartMission.addEventListener('click', () => { audio.uiClick(); resumeGame(true); });
els.btnMenu.addEventListener('click', () => { audio.uiClick(); gotoMenu(); });
els.controlsModal.addEventListener('pointerdown', (e) => { if (e.target === els.controlsModal) closeControlsModal(); });
els.cheatApply.addEventListener('click', (e) => { e.preventDefault(); submitCheatInput(); });
els.cheatCode.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); submitCheatInput(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); els.cheatCode.blur(); }
});
els.cheatCode.addEventListener('input', () => { if (els.cheatMsg && !cheatInvincible && els.cheatMsg.textContent === 'Code invalide.') { els.cheatMsg.textContent = ''; els.cheatMsg.className = 'cheat-msg'; } });

let lastT = performance.now(), fpsAcc = 0, fpsFrames = 0, fps = 60, errLogged = false;
let frameMsAvg = 16.7, shadowTick = 0;
const menuFocus = new THREE.Vector3(0, 0, 0);

// Masque les véhicules et piétons trop loin : moins d'objets à dessiner.
function updateVisibility(focusPos) {
  const px = focusPos.x, pz = focusPos.z;
  for (const car of cars) {
    if (car === currentCar) { car.group.visible = true; continue; }
    const dx = car.pos.x - px, dz = car.pos.z - pz;
    car.group.visible = dx * dx + dz * dz < 175 * 175;
  }
  for (const ped of peds) {
    const dx = ped.pos.x - px, dz = ped.pos.z - pz;
    ped.human.root.visible = dx * dx + dz * dz < 110 * 110;
  }
}

// Qualité automatique : baisse la résolution (puis passe en mode fluide)
// si les images deviennent trop lentes. Remonte doucement si ça redevient rapide.
function updateGovernor(rawMs) {
  if (mode !== 'playing' || fadeOutActive || document.hidden) { govAcc = 0; govN = 0; return; }
  const t = performance.now();
  if (t < govSkipUntil) return;
  if (rawMs > 250 || rawMs <= 0) return; // image isolée (onglet caché, compilation de shader)
  govAcc += rawMs; govN++;
  if (govN < 20 || govAcc < 900) return;
  const avg = govAcc / govN;
  govAcc = 0; govN = 0;
  if (avg > 26) {
    govGoodMs = 0;
    if (quality === 'high' && avg > 29) {
      // passage rapide en mode fluide : le jeu reste jouable, l'image reste nette
      applyQuality('perf', false);
      renderScale = 0.92;
      applyRenderSize();
      if (!autoFluidNoted) { autoFluidNoted = true; toast('Mode fluide activé automatiquement.', 'info', 3200); }
    } else if (renderScale > 0.701) {
      // la résolution baisse un peu pour garder la fluidité, mais jamais assez bas pour pixeliser
      renderScale = Math.max(0.7, renderScale - 0.08);
      applyRenderSize();
      govSkipUntil = t + 500;
    }
  } else if (avg < 16) {
    if (renderScale < 0.999) {
      govGoodMs += 900;
      if (govGoodMs >= 4000) {
        renderScale = Math.min(1, renderScale + 0.06);
        applyRenderSize();
        govGoodMs = 1200;
        govSkipUntil = t + 500;
      }
    }
  } else govGoodMs = 0;
}

function loop(now) {
  requestAnimationFrame(loop);
  const rawMs = now - lastT; lastT = now;
  let dt = rawMs / 1000;
  if (!Number.isFinite(dt) || dt <= 0) dt = 1 / 60;
  const sampleMs = Math.min(Math.max(rawMs || 0, 0), 1000);
  if (sampleMs > 0) {
    fpsAcc += sampleMs; fpsFrames++;
    frameMsAvg += (sampleMs - frameMsAvg) * 0.05;
    if (fpsAcc >= 500) { fps = Math.round(1000 * fpsFrames / fpsAcc); fpsAcc = 0; fpsFrames = 0; }
  }
  if (dt > 0.05) dt = 0.05;
  try {
    if (mode === 'paused') {
      // monde figé : on garde la dernière image sans la redessiner
      return;
    } else if (mode === 'playing' && !fadeOutActive) {
      gameClock += dt;
      updateGameplay(dt);
      world.update(dt, player.pos, true);
      setVehicleNight(world.night);
      fx.update(dt);
      updateGovernor(rawMs);
    } else {
      gameClock += dt;
      const isMenu = mode === 'menu';
      world.update(dt, isMenu ? menuFocus : player.pos, true);
      setVehicleNight(world.night);
      updateSimulationAI(dt, true);
      fx.update(dt);
      if (isMenu) { player.pos.y = world.surfaceHeight(player.pos.x, player.pos.z); updateMenuCamera(dt); }
      if (mode === 'transition') tickFadeIn(dt);
      else if (fadeOutActive) tickFadeOut(dt);
    }
    updateVisibility(mode === 'menu' ? menuFocus : player.pos);
    // flou radial de vitesse : seulement en jeu, quand le véhicule roule vite
    const spd = mode === 'playing' && currentCar ? Math.abs(currentCar.speed) : 0;
    const blurTarget = clamp((spd - 11) / 28, 0, 1) * 0.9;
    gradePass.uniforms.uBlur.value += (blurTarget - gradePass.uniforms.uBlur.value) * Math.min(1, dt * 3.5);
    gradePass.uniforms.uTime.value = gameClock;
    // ombres : 1 image sur 2 dans tous les modes (deux fois plus léger, écart invisible)
    shadowTick++;
    if ((shadowTick & 1) === 0) renderer.shadowMap.needsUpdate = true;
    if (debugCam) { camera.position.set(debugCam[0], debugCam[1], debugCam[2]); camera.lookAt(debugCam[3], debugCam[4], debugCam[5]); camera.updateMatrixWorld(); }
    composer.render();
  } catch (err) {
    if (!errLogged) { errLogged = true; console.error('[NOVA] Erreur dans la boucle de jeu :', err); }
  }
}

let debugCam = null;
window.__nova = {
  freeCam(x, y, z, tx, ty, tz) { debugCam = [x, y, z, tx, ty, tz].map(Number); },
  freeCamOff() { debugCam = null; },
  get mode() { return mode; }, get player() { return player; }, get wanted() { return wanted; },
  get missionIndex() { return missionIndex; }, get money() { return money; }, get currentCar() { return currentCar; },
  get activeMission() { return activeMission; }, get cars() { return cars; }, get peds() { return peds; },
  get world() { return world; }, get audio() { return audio; }, get fps() { return fps; }, get missionCar() { return missionCar; },
  get boss() { return boss; }, get renderer() { return renderer; },
  get scene() { return scene; }, get camera() { return camera; }, get composer() { return composer; }, get fx() { return fx; },
  start(fresh = false) { startGame(fresh); },
  continueGame() { money = save.money; missionIndex = save.missionIndex; hasProgress = true; startGame(false); },
  teleport(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if (currentCar) exitCar(true);
    player.pos.set(x, world.surfaceHeight(x, z), z); player.vx = 0; player.vz = 0; player.vy = 0; player.jumpY = 0;
    if (mode === 'playing') snapActiveCamera();
  },
  setWanted(n) { wanted.stars = clamp(Math.round(n) || 0, 0, 5); wanted.flash = 0; wanted.evade = 0; refreshWantedHUD(); },
  setTime(h) { world.setTime(h); },
  giveMoney(n) { addMoney(Number(n) || 0); },
  setMission(i) { missionCooldown = 0; setupMission(clamp(Math.round(i) || 0, 0, 4), true); },
  get phoneOpen() { return phoneOpen; }, get phonePage() { return phonePage; }, get delivery() { return delivery; },
  get shopOpen() { return shopOpen; }, get places() { return world.places; }, get base() { return BASE; },
  openShop(id) { openShop(id); }, closeShop() { closeShop(false); }, shopAction(item) { shopAction(item); },
  get bank() { return bankBalance; }, get stocks() { return stocks; }, get sideJob() { return sideJob; }, startJob(t) { startJob(t); }, cancelJob() { cancelSideJob(false); },
  get missionIndex() { return missionIndex; }, setMissionIndexForTest(i) { missionIndex = i; save.missionIndex = i; writeSave(); },
  get playerOutfit() { return playerOutfitId; }, setOutfit(id) { if (!OUTFIT_SETS[id]) return; playerOutfitId = id; rebuildPlayerHuman(currentPlayerOutfit()); },
  openPhone() { openPhone(); }, closePhone() { closePhone(true); }, deliverCar(id) { orderCar(id); },
  get footCamMode() { return footCamMode; }, get carCamMode() { return carCamMode; }, cycleCamera() { cycleCamera(); },
  resolveCarContacts(dt) { if (!currentCar) resolvePlayerCarContacts(dt || 1 / 60); },
  setFootCam(m) { if (mode !== 'playing') return; footCamMode = Number(m) ? 1 : 0; footBob = 0; syncPlayerVisibility(); snapActiveCamera(); },
  setCarCam(m) { if (mode !== 'playing') return; carCamMode = clamp(Math.round(Number(m) || 0), 0, 2); carCamYawOffset = 0; carCamPitch = carCamMode === 2 ? 0.02 : 0.14; lookIdle = 0; snapActiveCamera(); },
  get weather() { return world.weather.mode; },
  setWeather(m, immediate = true) {
    if (!world.setWeather(m, immediate)) return false;
    weatherMode = m; weatherTimer = 75 + Math.random() * 50;
    return true;
  },
  get weatherState() { return { ...world.weather }; },
  get weapon() { return WEAPONS[player.weapon]; }, get weapons() { return WEAPONS; },
  get playerHuman() { return playerHuman; },
  get ammo() { return ammo; }, get reserve() { return reserve; },
  giveAmmo() { for (let i = 0; i < WEAPONS.length; i++) { ammo[i] = WEAPONS[i].mag; reserve[i] = Math.max(reserve[i], WEAPONS[i].mag * 4); } updateWeaponHUD(); },
  setWeapon(i) { player.weapon = -1; switchCooldown = 0; switchWeapon(clamp(Math.round(i) || 0, 0, WEAPONS.length - 1)); },
  spawnCar(typeKey, x = player.pos.x + 8, z = player.pos.z, heading = 0) {
    const id = CAR_TYPES[typeKey] ? typeKey : 'sedan';
    if (currentCar) exitCar(true);
    const spot = world.freeSpot(x, z, 1.4, false);
    const car = new Car(scene, id, { world, x: spot.x, z: spot.z, heading, color: CAR_TYPES[id].paint ?? CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)] });
    car.makeParked(); cars.push(car); return car;
  },
  pause() { pauseGame(); }, resume(reset = false) { resumeGame(reset); }, menu() { gotoMenu(); },
  get perf() { return { fps, frameMs: +frameMsAvg.toFixed(1), renderScale: +renderScale.toFixed(2), quality, pixelRatio: +renderer.getPixelRatio().toFixed(2), useBloom, drawSize: [renderer.domElement.width, renderer.domElement.height] }; },
  _governor(ms, k = 50) {
    for (let i = 0; i < k; i++) { govSkipUntil = 0; updateGovernor(ms); }
    return { quality, renderScale: +renderScale.toFixed(2), pixelRatio: +renderer.getPixelRatio().toFixed(2) };
  },
  quality(q) { applyQuality(q === 'perf' ? 'perf' : 'high'); },
  pixelRatio(pr) {
    manualPixelRatio = clamp(Number(pr) || 1, 0.25, 2);
    applyRenderSize();
  },
  shadows(on) { renderer.shadowMap.enabled = !!on; world.sun.castShadow = !!on; renderer.shadowMap.needsUpdate = true; },
  hurt(n) { damagePlayer(Math.abs(Number(n)) || 0, player.pos.x, player.pos.z, 'Test'); },
  get cheat() { return cheatInvincible; }, submitCheat(code) { return applyCheatCode(code); },
  bust() { busted(); },
  bench(k = 20) {
    const t0 = performance.now();
    for (let i = 0; i < k; i++) { updateGameplay(1 / 60); world.update(1 / 60, player.pos, true); setVehicleNight(world.night); fx.update(1 / 60); }
    const js = (performance.now() - t0) / k;
    const gl = renderer.getContext();
    const t1 = performance.now();
    for (let i = 0; i < k; i++) { composer.render(); }
    gl.finish();
    const gpu = (performance.now() - t1) / k;
    let lightsOn = 0;
    scene.traverse((o) => { if (o.isLight && o.visible) lightsOn++; });
    const inf = renderer.info;
    return { js: +js.toFixed(2), gpu: +gpu.toFixed(2), lightsOn, calls: inf.render.calls, tris: inf.render.triangles, programs: inf.programs.length, buf: [gl.drawingBufferWidth, gl.drawingBufferHeight] };
  },
};

// __BOOT__
buildBaseMap();
createInitialCars();
createInitialPeds();
createMilitaryVehicles();
ensureBaseGuards();
createPickups();
applyQuality(quality, false);
world.setTime(17.6);
world.update(0, menuFocus, false);
setVehicleNight(world.night);
refreshWantedHUD();
updateWeaponHUD();
updateRadioHUD();
refreshMenuUI();
updateControlsHint();
if (isTouch) document.body.classList.add('touch');
requestAnimationFrame((t) => { lastT = t; requestAnimationFrame(loop); });
setText(els.loaderText, 'Ville prête');
setTimeout(() => { els.loader.classList.add('done'); setTimeout(() => els.loader.classList.add('hidden'), 700); }, 350);

