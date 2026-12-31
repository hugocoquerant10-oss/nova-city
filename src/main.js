import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { City, GRID } from './city.js';
import { Car, CAR_TYPES, resolveCarCollisions, setVehicleNight, trafficColor } from './vehicles.js';
import { Humanoid, Ped, OUTFITS, randomCivilOutfit, makeCivilianRoute } from './characters.js';
import { FXManager, MarkerSystem } from './effects.js';
import { AudioManager } from './audio.js';
import { makeRng, createGlowTexture } from './textures.js';
import { WORLD } from './terrain.js';
import { WeatherSystem, WEATHER_INFO } from './weather.js';
import { SpeedRadarSystem } from './extras.js';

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
  weaponCard: $('weaponCard'), weaponName: $('weaponName'), ammoCurrent: $('ammoCurrent'),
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
  btnRestartMission: $('btnRestartMission'), pauseFragments: $('pauseFragments'), btnPauseControls: $('btnPauseControls'), btnPauseQuality: $('btnPauseQuality'),
  pauseQualityLabel: $('pauseQualityLabel'), pauseQualitySub: $('pauseQualitySub'), btnMenu: $('btnMenu'), btnCloseControls: $('btnCloseControls'),
  vignette: $('vignette'), loaderText: $('loaderText'),
  evadeWrap: $('evadeWrap'), evadeBar: $('evadeBar'), reloadBar: $('reloadBar'),
  weatherChip: $('weatherChip'), nitroRow: $('nitroRow'), nitroBar: $('nitroBar'), nitroHint: $('nitroHint'),
  styleHud: $('styleHud'), styleLabel: $('styleLabel'), styleMult: $('styleMult'), styleScore: $('styleScore'), styleBar: $('styleBar'),
  radarFlash: $('radarFlash'), tWeapon: $('tWeapon'), tBoost: $('tBoost'),
  pauseStyle: $('pauseStyle'), pauseWeather: $('pauseWeather'), btnPauseWeather: $('btnPauseWeather'), pauseWeatherLabel: $('pauseWeatherLabel'),
  atelier: $('atelier'), btnCloseAtelier: $('btnCloseAtelier'), atelierCarName: $('atelierCarName'), atelierCarSub: $('atelierCarSub'),
  atelierMoney: $('atelierMoney'), atelierStatSpeed: $('atelierStatSpeed'), atelierStatSpeedNum: $('atelierStatSpeedNum'),
  atelierStatAccel: $('atelierStatAccel'), atelierStatAccelNum: $('atelierStatAccelNum'), atelierStatGrip: $('atelierStatGrip'),
  atelierStatGripNum: $('atelierStatGripNum'), atelierSwatches: $('atelierSwatches'), atelierUpgrades: $('atelierUpgrades'),
  atelierRepairInfo: $('atelierRepairInfo'), btnAtelierRepair: $('btnAtelierRepair'), btnAtelierClose: $('btnAtelierClose'), atelierMsg: $('atelierMsg'),
  newGameTitle: $('newGameTitle'), newGameSub: $('newGameSub'),
  menuProfile: $('menuProfile'), menuProfileTitle: $('menuProfileTitle'), menuProfileBadge: $('menuProfileBadge'),
  menuSaveMoney: $('menuSaveMoney'), menuSaveContract: $('menuSaveContract'), menuSaveFragments: $('menuSaveFragments'),
  menuSaveStyle: $('menuSaveStyle'), menuSaveRadars: $('menuSaveRadars'), menuSaveRally: $('menuSaveRally'),
  menuProgressBar: $('menuProgressBar'), menuProgressText: $('menuProgressText'), menuTip: $('menuTip'),
  btnSound: $('btnSound'), soundLabel: $('soundLabel'), soundSub: $('soundSub'), btnFullscreen: $('btnFullscreen'),
  fullscreenLabel: $('fullscreenLabel'), fullscreenSub: $('fullscreenSub'),
  confirmNew: $('confirmNew'), btnConfirmNewYes: $('btnConfirmNewYes'), btnConfirmNewNo: $('btnConfirmNewNo'),
  pauseZone: $('pauseZone'), pauseClock: $('pauseClock'), pauseVehicle: $('pauseVehicle'), pauseFragmentsBar: $('pauseFragmentsBar'),
  pauseMissionSub: $('pauseMissionSub'), pauseFooterState: $('pauseFooterState'),
  btnPauseSound: $('btnPauseSound'), pauseSoundLabel: $('pauseSoundLabel'), btnPauseFullscreen: $('btnPauseFullscreen'), pauseFullscreenLabel: $('pauseFullscreenLabel'),
  atelierPaintPrice: $('atelierPaintPrice'),
  missionDistance: $('missionDistance'), missionDistanceText: $('missionDistanceText'),
  btnHudMap: $('btnHudMap'), btnHudPause: $('btnHudPause'), btnPauseMap: $('btnPauseMap'),
  mapModal: $('mapModal'), btnCloseMap: $('btnCloseMap'), btnMapClose: $('btnMapClose'), mapCanvas: $('mapCanvas'),
  mapZone: $('mapZone'), mapClock: $('mapClock'), mapObjective: $('mapObjective'), mapFragments: $('mapFragments'),
  mapRadars: $('mapRadars'), mapContract: $('mapContract'), legendPolice: $('legendPolice'), legendRally: $('legendRally'),
  cheatModal: $('cheatModal'), btnCloseCheats: $('btnCloseCheats'), btnCheatClose: $('btnCheatClose'), btnCheatMaster: $('btnCheatMaster'),
  cheatMasterLabel: $('cheatMasterLabel'), cheatGrid: $('cheatGrid'), cheatSummary: $('cheatSummary'), btnCheatAllOff: $('btnCheatAllOff'),
  cheatChip: $('cheatChip'), cheatChipCount: $('cheatChipCount'), menuCheatChip: $('menuCheatChip'), menuCheatChipCount: $('menuCheatChipCount'),
  pauseCheatTag: $('pauseCheatTag'),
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
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 2600);
camera.position.set(40, 70, 40);

const world = new City(scene, renderer);
const fx = new FXManager(scene);
fx.setFlashLight(world.fxLights[1]); // les explosions réutilisent une lumière de la ville
const markers = new MarkerSystem(scene);
const audio = new AudioManager();
const weather = new WeatherSystem(scene, world, { audio, onChange: onWeatherChange });
const radars = new SpeedRadarSystem(scene, world);
let weatherNoticeMode = 'clear';

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.34, 0.55, 0.84);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

/* ------------------------------------------------------------------ */
/* Persistent state                                                    */
/* ------------------------------------------------------------------ */
const SAVE_KEY = 'novacity-save-v1';
function clampInt(v, a, b) { v = Number.isFinite(v) ? Math.round(v) : a; return Math.max(a, Math.min(b, v)); }
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { save: { money: 500, missionIndex: 0, quality: 'perf', fragments: [], rallyBest: 0, styleBest: 0, radarCount: 0, radarTop: 0, muted: false }, stored: false };
    const d = JSON.parse(raw);
    return {
      save: {
        money: Number.isFinite(+d.money) ? Math.max(0, +d.money) : 500,
        missionIndex: clampInt(+d.missionIndex, 0, 4),
        quality: d.quality === 'perf' ? 'perf' : 'high',
        fragments: Array.isArray(d.fragments) ? d.fragments.filter((i) => Number.isInteger(i) && i >= 0 && i < 12) : [],
        rallyBest: Number.isFinite(+d.rallyBest) ? Math.max(0, +d.rallyBest) : 0,
        styleBest: Number.isFinite(+d.styleBest) ? Math.max(0, Math.round(+d.styleBest)) : 0,
        radarCount: clampInt(+d.radarCount, 0, 9999),
        radarTop: clampInt(+d.radarTop, 0, 999),
        muted: !!d.muted,
      },
      stored: true,
    };
  } catch (e) {
    return { save: { money: 500, missionIndex: 0, quality: 'perf', fragments: [], rallyBest: 0, styleBest: 0, radarCount: 0, radarTop: 0, muted: false }, stored: false };
  }
}
const loadedSave = loadSave();
const save = loadedSave.save;
let hasProgress = loadedSave.stored && (save.missionIndex > 0 || save.money > 500 || (save.fragments && save.fragments.length > 0) || (save.rallyBest || 0) > 0 || (save.styleBest || 0) > 0 || (save.radarCount || 0) > 0);
let money = save.money;
let missionIndex = save.missionIndex;
let quality = save.quality;
let soundMuted = !!save.muted;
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
  { id: 'pistol', name: 'Pistolet 9 mm', icon: '✦', mag: 12, dmg: 34, rate: 0.24, auto: false, spread: 0.011, pellets: 1, range: 95, reload: 1.05, kick: 0.015, sound: 'pistol' },
  { id: 'smg', name: 'SMG Vector', icon: '⌁', mag: 30, dmg: 17, rate: 0.078, auto: true, spread: 0.023, pellets: 1, range: 78, reload: 1.35, kick: 0.008, sound: 'smg' },
  { id: 'shotgun', name: 'Fusil à pompe', icon: '✹', mag: 6, dmg: 12, rate: 0.8, auto: false, spread: 0.06, pellets: 8, range: 34, reload: 1.75, kick: 0.035, sound: 'shotgun' },
  { id: 'rifle', name: 'Carabine Nova', icon: '✚', mag: 24, dmg: 27, rate: 0.105, auto: true, spread: 0.013, pellets: 1, range: 120, reload: 1.5, kick: 0.012, sound: 'rifle' },
];
let ammo = [12, 30, 6, 24];
let reserve = [72, 120, 36, 96];
let reload = null;
let fireCooldown = 0;
let aimTimer = 0;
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

const playerHuman = new Humanoid({ ...OUTFITS.player, gun: true, scale: 1.0, lit: true });
playerHuman.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
playerHuman.root.position.copy(player.pos);
playerHuman.root.rotation.y = player.heading;
playerHuman.setGunVisible(true);
scene.add(playerHuman.root);

const playerLight = new THREE.SpotLight(0xfff0d2, 0, 70, 0.5, 0.6, 1.4);
scene.add(playerLight);
scene.add(playerLight.target);

/* ------------------------------------------------------------------ */
/* Quality, labels, helpers                                            */
/* ------------------------------------------------------------------ */
const QUALITY_TEXT = {
  high: { label: 'Qualité : Élevée', sub: 'Bloom, ombres douces, lampes' },
  perf: { label: 'Qualité : Fluide', sub: 'Sans bloom, ombres rapides, fluide' },
};
let useBloom = true;
let renderScale = 1;          // résolution adaptative : 0.5 à 1
let manualPixelRatio = null;  // réglage manuel (tests)
let govAcc = 0, govN = 0, govGoodMs = 0, govSkipUntil = 0, autoFluidNoted = false;
const basePixelRatio = () => Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.5 : 1.0);
function applyRenderSize() {
  const pr = manualPixelRatio ?? basePixelRatio() * renderScale;
  renderer.setPixelRatio(pr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (useBloom) { composer.setPixelRatio(pr); composer.setSize(window.innerWidth, window.innerHeight); }
}
function applyQuality(q, persist = true) {
  quality = q === 'perf' ? 'perf' : 'high';
  useBloom = quality === 'high';
  manualPixelRatio = null;
  renderer.shadowMap.type = useBloom ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  renderer.shadowMap.needsUpdate = true;
  world.setQuality(useBloom);
  bloomPass.strength = 0.34;
  renderScale = 1;
  applyRenderSize();
  govAcc = 0; govN = 0; govGoodMs = 0; govSkipUntil = performance.now() + 1200;
  const qt = QUALITY_TEXT[quality];
  setText(els.qualityLabel, qt.label);
  setText(els.qualitySub, qt.sub);
  setText(els.pauseQualityLabel, qt.label);
  setText(els.pauseQualitySub, qt.sub);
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
/* Météo dynamique                                                     */
/* ------------------------------------------------------------------ */
function updateWeatherUI() {
  const info = WEATHER_INFO[weather.mode] || WEATHER_INFO.clear;
  setText(els.weatherChip, `${info.icon} ${info.label}`);
  setText(els.pauseWeather, `${weather.auto ? 'Auto · ' : ''}${info.label}`);
  setText(els.pauseWeatherLabel, weather.auto ? 'Météo : Auto' : `Météo : ${info.label}`);
}
function onWeatherChange(mode, info, auto) {
  updateWeatherUI();
  if (mode === weatherNoticeMode) {
    if (auto) toast('Météo automatique réactivée.', 'info', 2200);
    return;
  }
  weatherNoticeMode = mode;
  if (mode === 'storm') toast('Orage sur Nova City — la route est glissante !', 'info', 3400);
  else if (mode === 'rain') toast('La pluie arrive sur Nova City — prudence au volant.', 'info', 3000);
  else if (mode === 'cloudy') toast('Le ciel se couvre sur Nova City.', 'info', 2400);
  else toast('Le ciel se dégage sur Nova City.', 'good', 2400);
  if (mode === 'storm' || mode === 'rain') audio.radioBlip();
}
function cycleWeatherSetting() {
  if (!weather.auto && weather.mode === 'storm') { weather.setAuto(true); return; }
  weather.cycle(1);
}

/* ------------------------------------------------------------------ */
/* Style de conduite : dérapages récompensés                           */
/* ------------------------------------------------------------------ */
const style = { active: false, time: 0, score: 0, mult: 1, idle: 0, showT: 0, bankedT: 0, banked: 0, smokeT: 0, best: save.styleBest || 0, total: 0, warnT: 0 };
function updateStyleHud(dt) {
  if (style.showT > 0) style.showT = Math.max(0, style.showT - dt);
  const visible = !!(currentCar && (style.active || style.showT > 0));
  els.styleHud.classList.toggle('show', visible);
  els.styleHud.classList.toggle('banked', !style.active && style.showT > 0);
  if (!visible) return;
  setText(els.styleScore, String(Math.round(style.score)));
  setText(els.styleMult, '×' + style.mult);
  setText(els.styleLabel, style.active ? 'STYLE NOVA' : 'STYLE BANKÉ');
  const frac = style.active ? (style.mult >= 8 ? 1 : (style.time % 1.1) / 1.1) : 1;
  setWidth(els.styleBar, frac * 100);
}
function resetStyleCombo() {
  style.active = false; style.time = 0; style.score = 0; style.mult = 1; style.idle = 0; style.showT = 0; style.warnT = 0;
}
function bankStyle() {
  if (!style.active) { style.score = 0; style.time = 0; style.mult = 1; style.idle = 0; return; }
  const pts = Math.round(style.score);
  style.active = false; style.idle = 0; style.time = 0; style.mult = 1;
  if (pts >= 120) {
    const reward = Math.min(4000, Math.round(pts / 12));
    style.banked = reward; style.total += reward;
    if (pts > style.best) { style.best = pts; save.styleBest = pts; }
    addMoney(reward, true);
    audio.pickup(); audio.radioBlip();
    toast(`Style Nova : ${pts} pts · + ${formatMoney(reward)}`, 'money', 3000);
    style.score = pts; style.showT = 2.4;
  } else {
    style.score = 0; style.showT = 0;
  }
}
function breakStyle() {
  if (!style.active) return;
  const lost = Math.round(style.score);
  style.active = false; style.time = 0; style.score = 0; style.mult = 1; style.idle = 0; style.showT = 0;
  if (lost >= 200 && style.warnT <= 0) { style.warnT = 1.5; toast('Combo brisé !', 'bad', 1600); }
}
function updateStyle(dt) {
  if (style.warnT > 0) style.warnT -= dt;
  const car = currentCar;
  if (!car || car.wrecked) {
    if (style.active) bankStyle();
    updateStyleHud(dt);
    return;
  }
  const spd = Math.abs(car.speed);
  const slip = Math.abs(car.vLat || 0);
  const drifting = !car.wrecked && spd > 7.5 && slip > 3.0;
  if (drifting) {
    if (!style.active) { style.active = true; style.time = 0; style.score = 0; style.mult = 1; style.idle = 0; style.showT = 0.6; }
    style.idle = 0;
    style.time += dt;
    style.mult = clamp(1 + Math.floor(style.time / 1.1), 1, 8);
    style.score += (slip * 9 + spd * 2.2) * style.mult * dt;
    const fxw = Math.sin(car.heading), fzw = Math.cos(car.heading), rx = Math.cos(car.heading), rz = -Math.sin(car.heading);
    style.smokeT -= dt;
    if (style.smokeT <= 0) {
      style.smokeT = 0.06;
      for (const sd of [-1, 1]) {
        const bx = car.pos.x - fxw * car.length * 0.32 + rx * sd * car.width * 0.38;
        const bz = car.pos.z - fzw * car.length * 0.32 + rz * sd * car.width * 0.38;
        fx.smoke(bx, car.pos.y + 0.25, bz, {
          vx: -fxw * 1.2 + (Math.random() - 0.5), vy: 0.7 + Math.random() * 0.6, vz: -fzw * 1.2 + (Math.random() - 0.5),
          size: 0.55, endSize: 2.2, life: 0.8 + Math.random() * 0.4, opacity: 0.3, color: 0xc9ccd1, gravity: 0.1, drag: 0.8,
        });
      }
    }
  } else if (style.active) {
    style.idle += dt;
    if (style.idle > 1.35) bankStyle();
  }
  updateStyleHud(dt);
}

/* ------------------------------------------------------------------ */
/* Nitro : flammes d'échappement                                        */
/* ------------------------------------------------------------------ */
let nitroFxT = 0;
function updateNitroFx(dt) {
  const car = currentCar;
  if (!car || !car.boosting || car.wrecked) { nitroFxT = 0; return; }
  shake = Math.max(shake, 0.016);
  nitroFxT -= dt;
  if (nitroFxT > 0) return;
  nitroFxT = 0.028;
  const fxw = Math.sin(car.heading), fzw = Math.cos(car.heading), rx = Math.cos(car.heading), rz = -Math.sin(car.heading);
  const lvl = (car.tuning && car.tuning.nitro) || 0;
  const color = lvl >= 2 ? 0x58dcff : lvl === 1 ? 0xffb347 : 0xff8a3d;
  for (const sd of [-1, 1]) {
    const ox = car.pos.x - fxw * (car.length * 0.5 + 0.06) + rx * sd * car.width * 0.24;
    const oz = car.pos.z - fzw * (car.length * 0.5 + 0.06) + rz * sd * car.width * 0.24;
    fx.glow(ox, car.pos.y + 0.42, oz, {
      vx: -fxw * (4.5 + Math.random() * 2) + car.vx * 0.55 + (Math.random() - 0.5) * 0.7,
      vy: 0.25 + Math.random() * 0.6,
      vz: -fzw * (4.5 + Math.random() * 2) + car.vz * 0.55 + (Math.random() - 0.5) * 0.7,
      size: 0.42 + Math.random() * 0.15, endSize: 0.05, life: 0.2 + Math.random() * 0.08, opacity: 0.95,
      color: Math.random() > 0.35 ? color : 0xffffff, drag: 0.9, gravity: 0.6,
    });
  }
  if (Math.random() < 0.22) fx.flash(car.pos.x - fxw * (car.length * 0.5 + 0.2), car.pos.y + 0.45, car.pos.z - fzw * (car.length * 0.5 + 0.2), 0.7, color);
}

/* ------------------------------------------------------------------ */
/* Radars de vitesse Nova                                              */
/* ------------------------------------------------------------------ */
const radarStats = { count: save.radarCount || 0, top: save.radarTop || 0 };
function pulseRadarFlash() {
  els.radarFlash.classList.remove('flash');
  void els.radarFlash.offsetWidth;
  els.radarFlash.classList.add('flash');
}
function onRadarHit(hit) {
  const reward = clamp(Math.round(90 + (hit.speedKmh - 86) * 2.2), 100, 420);
  radarStats.count++; radarStats.top = Math.max(radarStats.top, hit.speedKmh);
  save.radarCount = radarStats.count; save.radarTop = radarStats.top;
  addMoney(reward, true);
  pulseRadarFlash();
  audio.pickup(); audio.radioBlip();
  const r = hit.radar;
  fx.flash(r.x, 6.1, r.z, 3.4, 0xfff1c4);
  fx.pickupBurst(player.pos.x, player.pos.y + 1.2, player.pos.z, 0xffb347);
  if (currentCar) shake = Math.max(shake, 0.12);
  toast(`Radar Nova flashé : ${hit.speedKmh} km/h · + ${formatMoney(reward)}`, 'money', 3000);
  if (radarStats.count === 1) showBanner('RADAR NOVA', `${hit.speedKmh} km/h`, `Flashé ! + ${formatMoney(reward)} · Six radars veillent sur la ville.`, 'gold', 2800);
  updatePauseStats();
}

/* ------------------------------------------------------------------ */
/* Atelier Nova : peinture, améliorations, réparation                  */
/* ------------------------------------------------------------------ */
const ATELIER_COLORS = [
  { name: 'Rouge Nova', hex: 0xd21f24 }, { name: 'Orange flamme', hex: 0xff5a1f }, { name: 'Or Sprint', hex: 0xffc21a },
  { name: 'Vert émeraude', hex: 0x1f9d63 }, { name: 'Cyan Nova', hex: 0x24d3e6 }, { name: 'Bleu Orbit', hex: 0x1f5fd6 },
  { name: 'Violet néon', hex: 0x7a45e6 }, { name: 'Blanc perle', hex: 0xeef0f2 }, { name: 'Gris titane', hex: 0x7d8792 },
  { name: 'Noir onyx', hex: 0x15181d },
];
const ATELIER_PAINT_PRICE = 350;
const ATELIER_UPGRADES = {
  engine: { label: 'Moteur', desc: 'Vitesse max et accélération', prices: [1400, 3200] },
  nitro: { label: 'Nitro (NOS)', desc: 'Jauge plus grande, boost plus fort', prices: [900, 2200] },
  grip: { label: 'Châssis & freins', desc: 'Adhérence et freinage', prices: [800, 1900] },
};
const workshop = { open: false, car: null, msgT: null };
const paintHex = (c) => '#' + c.toString(16).padStart(6, '0');
function atelierMsg(text, kind = 'good') {
  clearTimeout(workshop.msgT);
  els.atelierMsg.textContent = text;
  els.atelierMsg.className = 'atelier-msg' + (kind === 'bad' ? ' bad' : '');
  workshop.msgT = setTimeout(() => { if (els.atelierMsg) els.atelierMsg.textContent = ''; }, 2800);
}
function buildAtelierUI() {
  els.atelierSwatches.innerHTML = '';
  for (const c of ATELIER_COLORS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'swatch'; b.title = c.name; b.dataset.hex = String(c.hex);
    b.style.background = paintHex(c.hex);
    b.addEventListener('click', () => buyPaint(c));
    els.atelierSwatches.appendChild(b);
  }
  els.btnAtelierRepair.addEventListener('click', buyRepair);
  els.btnAtelierClose.addEventListener('click', closeAtelier);
  els.btnCloseAtelier.addEventListener('click', closeAtelier);
  els.atelier.addEventListener('pointerdown', (e) => { if (e.target === els.atelier) closeAtelier(); });
}
function renderAtelier() {
  const car = workshop.car;
  if (!car) return;
  const T = car.type, tune = car.tuning || { engine: 0, nitro: 0, grip: 0 };
  const colorInfo = ATELIER_COLORS.find((c) => c.hex === car.paintColor);
  setText(els.atelierCarName, car.label);
  setText(els.atelierCarSub, `${colorInfo ? colorInfo.name : 'Peinture personnalisée'} · État ${Math.round(car.health)} % · Préparation ${tune.engine + tune.nitro + tune.grip}/6`);
  if (els.atelierPaintPrice) setText(els.atelierPaintPrice, cheatActive('money') ? 'Offert' : formatMoney(ATELIER_PAINT_PRICE));
  setText(els.atelierMoney, moneyText());
  const maxKmh = T.maxSpeed * 3.6 * (1 + 0.06 * tune.engine);
  const accel = T.accel * (1 + 0.14 * tune.engine);
  const grip = T.grip * (1 + 0.12 * tune.grip);
  setWidth(els.atelierStatSpeed, clamp(maxKmh / 200, 0, 1) * 100); setText(els.atelierStatSpeedNum, `${Math.round(maxKmh)} km/h`);
  setWidth(els.atelierStatAccel, clamp(accel / 24, 0, 1) * 100); setText(els.atelierStatAccelNum, accel.toFixed(1));
  setWidth(els.atelierStatGrip, clamp(grip / 12, 0, 1) * 100); setText(els.atelierStatGripNum, grip.toFixed(1));
  for (const b of els.atelierSwatches.children) b.classList.toggle('active', Number(b.dataset.hex) === car.paintColor);
  els.atelierUpgrades.innerHTML = '';
  for (const kind of Object.keys(ATELIER_UPGRADES)) {
    const cfg = ATELIER_UPGRADES[kind];
    const lv = tune[kind] || 0, maxed = lv >= 2;
    const price = maxed ? 0 : cfg.prices[lv];
    const row = document.createElement('div'); row.className = 'up-row';
    const info = document.createElement('div'); info.className = 'up-info';
    const name = document.createElement('b'); name.textContent = cfg.label;
    const desc = document.createElement('small'); desc.textContent = cfg.desc;
    info.append(name, desc);
    const pips = document.createElement('div'); pips.className = 'up-pips';
    for (let i = 0; i < 2; i++) { const p = document.createElement('i'); if (i < lv) p.className = 'on'; pips.appendChild(p); }
    const btn = document.createElement('button'); btn.type = 'button';
    btn.className = 'at-btn' + (maxed ? ' maxed' : '') + (!maxed && !cheatActive('money') && money < price ? ' locked' : '');
    btn.innerHTML = maxed ? 'Niveau max ✓' : cheatActive('money') ? 'Améliorer <b>Offert</b>' : `Améliorer <b>${formatMoney(price)}</b>`;
    btn.disabled = maxed;
    if (!maxed) btn.addEventListener('click', () => buyUpgrade(kind));
    row.append(info, pips, btn);
    els.atelierUpgrades.appendChild(row);
  }
  const repairCost = Math.max(60, Math.round((100 - car.health) * 5));
  const clean = car.health >= 99.5;
  setText(els.atelierRepairInfo, `Carrosserie : ${Math.round(car.health)} %`);
  els.btnAtelierRepair.disabled = clean;
  els.btnAtelierRepair.innerHTML = clean ? 'Comme neuf ✓' : cheatActive('money') ? 'Réparer <b>Offert</b>' : `Réparer <b>${formatMoney(repairCost)}</b>`;
}
function buyPaint(c) {
  const car = workshop.car; if (!car) return;
  if (car.paintColor === c.hex) { audio.uiClick(); return; }
  if (!cheatActive('money') && money < ATELIER_PAINT_PRICE) { audio.uiClick(); atelierMsg(`Il manque ${formatMoney(ATELIER_PAINT_PRICE - money)} pour cette peinture.`, 'bad'); return; }
  addMoney(-ATELIER_PAINT_PRICE, false);
  car.setPaintColor(c.hex);
  audio.pickup();
  atelierMsg(`Peinture « ${c.name} » appliquée.`);
  renderAtelier();
}
function buyUpgrade(kind) {
  const car = workshop.car; if (!car) return;
  const cfg = ATELIER_UPGRADES[kind]; if (!cfg) return;
  const lv = car.tuning[kind] || 0;
  if (lv >= 2) return;
  const price = cfg.prices[lv];
  if (!cheatActive('money') && money < price) { audio.uiClick(); atelierMsg(`Il manque ${formatMoney(price - money)} pour améliorer ${cfg.label}.`, 'bad'); return; }
  addMoney(-price, false);
  car.tuning[kind] = lv + 1;
  if (kind === 'nitro') car.nitro = 1;
  audio.pickup();
  atelierMsg(`${cfg.label} : niveau ${lv + 1}/2 installé.`);
  renderAtelier();
}
function buyRepair() {
  const car = workshop.car; if (!car) return;
  if (car.health >= 99.5) return;
  const cost = Math.max(60, Math.round((100 - car.health) * 5));
  if (!cheatActive('money') && money < cost) { audio.uiClick(); atelierMsg(`Il manque ${formatMoney(cost - money)} pour la réparation.`, 'bad'); return; }
  addMoney(-cost, false);
  car.repair();
  audio.pickup();
  atelierMsg('Carrosserie réparée, réservoir NOS plein.');
  renderAtelier();
}
function findWorkshopCar() {
  if (Math.hypot(player.pos.x - SPOTS.garage.x, player.pos.z - SPOTS.garage.z) > 10.5) return null;
  let best = null, bestD = Infinity;
  for (const car of cars) {
    if (car === currentCar || car.wrecked || !car.group.visible || car.isPolice) continue;
    const d = Math.hypot(car.pos.x - SPOTS.garage.x, car.pos.z - SPOTS.garage.z);
    if (d < 13.5 && d < bestD) { bestD = d; best = car; }
  }
  return best;
}
function openAtelier(car) {
  if (!car || workshop.open) return;
  workshop.car = car; workshop.open = true;
  if (els.atelierMsg) els.atelierMsg.textContent = '';
  document.body.classList.add('atelier-open');
  clearInputState(); hidePrompt(); promptContext = null;
  releasePointer();
  renderAtelier();
  els.atelier.classList.remove('hidden');
  audio.uiClick();
}
function closeAtelier() {
  if (!workshop.open) return;
  workshop.open = false; workshop.car = null;
  els.atelier.classList.add('hidden');
  document.body.classList.remove('atelier-open');
  audio.uiClick();
  if (mode === 'playing') {
    updateHUD(0.001); updatePauseStats();
    requestPointerLockSafe();
  }
}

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
  zoomCur += ((aimingMouse ? 1 : 0) - zoomCur) * (1 - Math.exp(-dt * 12));
  const fovTarget = 62 - zoomCur * 10;
  const dist = 5.0 - zoomCur * 2.1;
  const look = computeLookDir(lookYaw, lookPitch, tmpLook);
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
  smoothFov += (fovTarget - smoothFov) * (1 - Math.exp(-dt * 9));
  if (Math.abs(camera.fov - smoothFov) > 0.02) { camera.fov = smoothFov; camera.updateProjectionMatrix(); }
  applyShakeToCamera(dt, look, lookYaw);
}
function updateCarCamera(dt) {
  const car = currentCar;
  if (!car) return;
  const sf = clamp(Math.abs(car.speed) / car.type.maxSpeed, 0, 1);
  const tSec = gameClock;
  lookIdle += dt;
  if (lookIdle > 2.0 && !dragging) {
    carCamYawOffset *= Math.exp(-dt * 3.0);
    carCamPitch += (0.14 - carCamPitch) * Math.exp(-dt * 2.4);
  }
  const yaw = car.heading + carCamYawOffset;
  const pitch = carCamPitch + 0.045;
  const look = computeLookDir(yaw, pitch, tmpLook);
  const dist = (carCamMode === 0 ? 7.4 : 11.3) + sf * 2.0;
  const fxw = Math.sin(car.heading), fzw = Math.cos(car.heading);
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
  const fovTarget = 64 + sf * 10 + (car.boosting ? 6.5 : 0);
  smoothFov += (fovTarget - smoothFov) * (1 - Math.exp(-dt * 6));
  if (Math.abs(camera.fov - smoothFov) > 0.02) { camera.fov = smoothFov; camera.updateProjectionMatrix(); }
  applyShakeToCamera(dt, look, yaw);
  void tSec;
}
function snapActiveCamera() {
  smoothFov = currentCar ? 64 : 62; zoomCur = 0;
  if (mode !== 'playing') return;
  if (currentCar) {
    const car = currentCar;
    const look = computeLookDir(car.heading + carCamYawOffset, carCamPitch + 0.045, tmpLook);
    const target = tmpTarget.set(car.pos.x, car.pos.y + 1.5, car.pos.z);
    camPos.copy(target).addScaledVector(look, -(carCamMode === 0 ? 7.6 : 11.5));
    if (camPos.y < world.surfaceHeight(camPos.x, camPos.z) + 0.45) camPos.y = world.surfaceHeight(camPos.x, camPos.z) + 0.45;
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
  workshopCar: { x: GRID.GARAGE.x + 7.2, z: GRID.GARAGE.z + 3.8, heading: 0 },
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
  { x: -452, z: -432 }, { x: -466, z: 54 }, { x: -908, z: 150 }, { x: 230, z: -736 },
  { x: 478, z: 616 }, { x: 606, z: -182 }, { x: -712, z: -560 },
];

/* ------------------------------------------------------------------ */
/* Fragments Nova & rallye du Mont Nova                                */
/* ------------------------------------------------------------------ */
const FRAG_TOTAL = 12;
const fragments = new Set((save.fragments || []).filter((i) => Number.isInteger(i) && i >= 0 && i < FRAG_TOTAL));
const fragmentObjs = [];
{
  const spots = world.nature.fragmentSpots;
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x63f0ff, emissive: 0x35d4ff, emissiveIntensity: 1.9, roughness: 0.12, metalness: 0.35,
    transparent: true, opacity: 0.94, flatShading: true,
  });
  const haloMat = new THREE.SpriteMaterial({
    map: createGlowTexture(), color: 0x4fe6ff, transparent: true, opacity: 0.5, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const geo = new THREE.OctahedronGeometry(0.52, 0);
  geo.scale(0.8, 1.5, 0.8);
  spots.forEach((sp, idx) => {
    const group = new THREE.Group();
    const baseY = world.surfaceHeight(sp.x, sp.z) + 1.3;
    group.position.set(sp.x, baseY, sp.z);
    const spin = new THREE.Mesh(geo, crystalMat);
    spin.castShadow = true;
    group.add(spin);
    const halo = new THREE.Sprite(haloMat);
    halo.scale.set(2.8, 2.8, 1);
    group.add(halo);
    scene.add(group);
    const taken = fragments.has(idx);
    group.visible = !taken;
    fragmentObjs.push({ idx, group, spin, x: sp.x, z: sp.z, name: sp.name, baseY, phase: idx * 1.37, taken });
  });
}
function collectFragment(f) {
  f.taken = true; f.group.visible = false;
  fragments.add(f.idx); save.fragments = [...fragments]; writeSave();
  audio.pickup(); addMoney(150, false);
  if (fragments.size >= FRAG_TOTAL) {
    addMoney(2000, true); audio.missionComplete();
    showBanner('ÎLE DE NOVA', 'Les 12 fragments sont réunis !', '+ 2 000 $ · Explorateur de l’île', 'gold', 3600);
    toast('Tous les fragments Nova collectés !', 'good', 3200);
  } else {
    toast(`Fragment Nova ${fragments.size}/${FRAG_TOTAL} — ${f.name} · +150 $`, 'good', 2600);
  }
  updatePauseStats();
}
function updateFragments(dt) {
  const t = gameClock;
  for (const f of fragmentObjs) {
    if (f.taken) continue;
    f.spin.rotation.y += dt * 1.7;
    const y = f.baseY + Math.sin(t * 2.1 + f.phase) * 0.2;
    f.group.position.y = y;
    const d = Math.hypot(player.pos.x - f.x, player.pos.z - f.z);
    if (d < 2.6 && Math.abs(player.pos.y + 1.0 - y) < 4.5) collectFragment(f);
  }
}

const rally = { active: false, cp: 0, time: 0, marker: null, best: save.rallyBest || 0, cooldown: 0 };
const RALLY_LIMIT = 230;
const fmtTime = (s) => `${Math.floor(s / 60)}:${pad2(Math.floor(s % 60))}`;
function nearRallyStart() {
  return Math.hypot(player.pos.x - WORLD.RALLY.x, player.pos.z - WORLD.RALLY.z) < 6.8;
}
function ensureRallyMarker() {
  if (rally.active || missionIndex < 4 || !markers) return;
  if (markers.markers.some((m) => m.id === 'rally')) return;
  markers.add({ x: WORLD.RALLY.x, z: WORLD.RALLY.z, icon: 'R', color: '#ff9b45', radius: 2.2, label: 'Rallye du Mont Nova', id: 'rally' });
}
function startRally() {
  if (rally.active) return;
  const cps = world.nature.terrain.rallyCheckpoints;
  rally.active = true; rally.cp = 0; rally.time = 0;
  markers.clear(); primaryMarker = null;
  const p = cps[0];
  setPrimaryMarker({ x: p.x, z: p.z, icon: 'C', color: '#ff9b45', radius: 4.2, label: 'Porte 1' });
  setMissionCard('RALLYE DU MONT NOVA', 'Le défi de la montagne', 'Franchissez les 10 portes jusqu’à l’observatoire. Prenez un véhicule !');
  showBanner('RALLYE DU MONT NOVA', '10 portes · 3 km · sommet à 158 m', 'Départ sous l’arche · objectif : l’observatoire');
  audio.radioBlip();
}
function endRally(ok) {
  if (!rally.active) return;
  rally.active = false; rally.cooldown = 2.5; rally.cp = 0;
  markers.clear(); primaryMarker = null;
  if (ok) {
    const t = rally.time;
    const rec = !rally.best || t < rally.best;
    if (rec) { rally.best = t; save.rallyBest = t; writeSave(); }
    const reward = 1200 + Math.max(0, Math.round((RALLY_LIMIT - t) * 12));
    addMoney(reward, true); audio.missionComplete();
    if (missionIndex >= 4) setupMission(4, false);
    setMissionCard('RALLYE TERMINÉ', 'Sommet atteint !', rec ? `Nouveau record : ${fmtTime(t)}` : `Temps : ${fmtTime(t)} · Record : ${fmtTime(rally.best)}`);
    showBanner('RALLYE TERMINÉ', 'Sommet atteint !', `${fmtTime(t)}${rec ? ' · NOUVEAU RECORD' : ''} · + ${formatMoney(reward)}`, 'gold', 3400);
  } else {
    if (missionIndex >= 4) setupMission(4, false);
    setMissionCard('MODE LIBRE', 'Contrats de Malik', 'Rallye abandonné. Revenez à l’arche pour retenter votre chance.');
    toast('Rallye abandonné.', 'info', 2200);
  }
  updatePauseStats();
}
function updateRally(dt) {
  if (rally.cooldown > 0) rally.cooldown -= dt;
  if (!rally.active) { ensureRallyMarker(); return; }
  rally.time += dt;
  const cps = world.nature.terrain.rallyCheckpoints;
  const cp = cps[rally.cp];
  const d = Math.hypot(player.pos.x - cp.x, player.pos.z - cp.z);
  if (d < 9.5) {
    rally.cp++; audio.pickup();
    if (rally.cp >= cps.length) { endRally(true); return; }
    const np = cps[rally.cp];
    setPrimaryMarker({ x: np.x, z: np.z, icon: 'C', color: '#ff9b45', radius: 4.2, label: `Porte ${rally.cp + 1}` });
    toast(`Porte ${rally.cp}/${cps.length}`, 'info', 1300);
  }
  setMissionProgress(`Porte ${rally.cp + 1}/${cps.length} · ${Math.round(Math.hypot(player.pos.x - cps[rally.cp].x, player.pos.z - cps[rally.cp].z))} m`, fmtTime(rally.time), 1 - clamp(rally.time / RALLY_LIMIT, 0, 1), rally.time > RALLY_LIMIT * 0.8);
  if (rally.time > RALLY_LIMIT) endRally(false);
}


/* ------------------------------------------------------------------ */
/* Vehicles & pedestrians                                              */
/* ------------------------------------------------------------------ */
let cars = [];
let copCars = [];
let currentCar = null;
let missionCar = null;
let malikCar = null;
let policeParkedCar = null;
let scenicCars = [];
let carCamMode = 0, carCamYawOffset = 0, carCamPitch = 0.14, lookIdle = 0;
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
  const types = ['sedan', 'sedan', 'taxi', 'suv', 'sports', 'van', 'pickup', 'hyper', 'taxi', 'suv', 'sports'];
  const type = types[Math.floor(rng() * types.length)];
  const car = new Car(scene, type, { world, x: pose.x, z: pose.z, heading: pose.heading, color: type === 'hyper' ? 0xd21f24 : type === 'taxi' ? 0xf2b21f : trafficColor(rng) });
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
  // véhicules garés dans l'île : atelier, départ du rallye, parking du sommet, village, plage
  scenicCars = [];
  const scenic = [
    ['hyper', SPOTS.workshopCar.x, SPOTS.workshopCar.z, SPOTS.workshopCar.heading, 0x24d3e6],
    ['hyper', 49.2, 299.9, Math.PI / 2, 0xd21f24],
    ['rally', 382, 30, -1.05, 0xd9482b],
    ['suv', 243, -744, 3.14, 0x2f6fb5],
    ['sedan', 214, -742, 3.14, 0xe8e9ea],
    ['rally', 219, -744, 3.14, 0xe4b12f],
    ['pickup', -446, -424, -0.4, 0x3f7a52],
    ['van', 462, 604, 1.4, 0xe4b12f],
    ['suv', -464, -462, 0.2, 0x8d949b],
  ];
  for (const [type, x, z, heading, color] of scenic) {
    const car = new Car(scene, type, { world, x, z, heading, color });
    car.makeParked();
    car._scenic = true;
    car._baseColor = color;
    cars.push(car);
    scenicCars.push({ car, spot: { x, z, heading }, color });
  }

  const rng = makeRng(20261);
  const placed = [{ x: SPOTS.carStart.x, z: SPOTS.carStart.z }, { x: SPOTS.malikCar.x, z: SPOTS.malikCar.z }, { x: SPOTS.policeCar.x, z: SPOTS.policeCar.z }, { x: SPAWN.x, z: SPAWN.z }];
  const types = ['sedan', 'suv', 'pickup', 'taxi', 'van', 'sedan', 'sports', 'suv', 'hyper', 'pickup', 'van'];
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
    const car = new Car(scene, type, { world, x, z, heading, color: type === 'hyper' ? 0xd21f24 : type === 'taxi' ? 0xf2b21f : trafficColor(rng) });
    car.makeParked();
    cars.push(car);
    placed.push({ x, z });
    placedCount++;
  }
  const trng = makeRng(777);
  for (let i = 0; i < 12; i++) spawnTrafficCar(SPAWN.x, SPAWN.z, 55, 150, trng);
}

const CIV_BLOCKS = [[3, 3], [4, 3], [3, 5], [5, 4], [4, 2], [2, 3], [5, 3], [3, 6], [6, 3], [4, 5], [2, 4], [5, 1], [1, 5], [6, 5]];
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
function addCivilianToBlock(bi, bj, rng = Math.random) {
  const cx = GRID.CENTERS[bi], cz = GRID.CENTERS[bj];
  const rr = makeCivilianRoute(cx, cz, rng);
  const t = 0.18 + rng() * 0.55;
  const a = rr.route[0], b = rr.route[1];
  const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
  const ped = new Ped(scene, world, {
    role: 'civil', x, z, heading: Math.atan2(b.x - a.x, b.z - a.z), outfit: randomCivilOutfit(rng),
    route: rr.route, routeIdx: 1, routeDir: 1, state: 'walk', walkSpeed: 1.15 + rng() * 0.55,
  });
  peds.push(ped);
  return ped;
}
function randomCivilBlockFar(minDist = 55, rng = Math.random) {
  for (let k = 0; k < 12; k++) {
    const [bi, bj] = CIV_BLOCKS[Math.floor(rng() * CIV_BLOCKS.length)];
    const cx = GRID.CENTERS[bi], cz = GRID.CENTERS[bj];
    if (Math.hypot(cx - player.pos.x, cz - player.pos.z) > minDist) return [bi, bj];
  }
  return CIV_BLOCKS[Math.floor(rng() * CIV_BLOCKS.length)];
}
function relocateCivilian(ped, rng = Math.random) {
  const [bi, bj] = randomCivilBlockFar(55, rng);
  const cx = GRID.CENTERS[bi], cz = GRID.CENTERS[bj];
  const rr = makeCivilianRoute(cx, cz, rng);
  const t = 0.15 + rng() * 0.6;
  const a = rr.route[0], b = rr.route[1];
  ped.pos.set(a.x + (b.x - a.x) * t, world.surfaceHeight(a.x, a.z), a.z + (b.z - a.z) * t);
  ped.heading = Math.atan2(b.x - a.x, b.z - a.z);
  ped.route = rr.route; ped.routeIdx = 1; ped.routeDir = 1; ped.state = 'walk'; ped.fleeTimer = 0; ped.threat = null; ped.speed = 0;
}
function createInitialPeds() {
  const rng = makeRng(40411);
  for (const [bi, bj] of CIV_BLOCKS) addCivilianToBlock(bi, bj, rng);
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
  if (n < 0 && cheatActive('money')) return;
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
    else if (p.type === 'ammo') { reserve[0] += 24; reserve[1] += 60; reserve[2] += 12; reserve[3] += 30; toast('+ munitions', 'good'); }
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
const touchState = { x: 0, y: 0, active: false, sprint: false, gas: false, brake: false, handbrake: false, interact: false, fireHeld: false, boost: false };
let fireQueued = false, jumpQueued = false, dragging = false, pointerLocked = false, pointerLockUnavailable = false;
let lookPointerId = null, lastTX = 0, lastTY = 0, joyPointer = null, joyCX = 0, joyCY = 0;
let promptContext = null;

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
    if (mode === 'playing' && !isTouch && !workshop.open) pauseGame();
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
  touchState.brake = false; touchState.handbrake = false; touchState.interact = false; touchState.fireHeld = false; touchState.boost = false;
  lookPointerId = null; joyPointer = null;
  if (els.joyKnob) els.joyKnob.style.transform = 'translate(0px, 0px)';
  if (els.touchBtns) els.touchBtns.querySelectorAll('.tbtn').forEach((b) => b.classList.remove('down'));
}

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'Escape') {
    if (!els.cheatModal.classList.contains('hidden')) { closeCheatPanel(); return; }
    if (mapPanel.open) { closeMapPanel(); return; }
    if (confirmNewOpen) { closeNewConfirm(); return; }
    if (!els.controlsModal.classList.contains('hidden')) { closeControlsModal(); return; }
    if (workshop.open) { closeAtelier(); return; }
    if (mode === 'playing') pauseGame();
    else if (mode === 'paused') resumeGame(false);
    return;
  }
  if (code === 'KeyM') {
    if (!els.cheatModal.classList.contains('hidden') || confirmNewOpen) return;
    if (mapPanel.open) { closeMapPanel(); return; }
    if ((mode === 'playing' || mode === 'paused') && els.controlsModal.classList.contains('hidden') && !workshop.open) {
      e.preventDefault();
      openMapPanel();
    }
    return;
  }
  if (code === 'KeyP') {
    if (!els.cheatModal.classList.contains('hidden') || mapPanel.open || confirmNewOpen || !els.controlsModal.classList.contains('hidden')) return;
    if (mode === 'playing' && !workshop.open) { e.preventDefault(); pauseGame(); }
    else if (mode === 'paused') { e.preventDefault(); resumeGame(false); }
    return;
  }
  if (mode !== 'playing') return;
  if (workshop.open) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(code);
  if (code === 'Space') { jumpQueued = true; }
  else if (code === 'KeyF') {
    if (currentCar) exitCar();
    else { const car = findNearestCar(); if (car) enterCar(car); }
  } else if (code === 'KeyE') {
    if (!currentCar) tryInteract();
  } else if (code === 'KeyR') {
    if (currentCar) nextRadio(); else startReload();
  } else if (code === 'KeyC') {
    if (currentCar) { carCamMode = 1 - carCamMode; toast(carCamMode === 0 ? 'Caméra rapprochée' : 'Caméra éloignée', 'info', 1600); }
  } else if (code === 'KeyH') {
    if (currentCar) audio.horn(); else els.controlsHint.classList.toggle('dim');
  } else if (code === 'KeyT') {
    cycleWeatherSetting();
  } else if (code === 'Digit1' && !currentCar) switchWeapon(0);
  else if (code === 'Digit2' && !currentCar) switchWeapon(1);
  else if (code === 'Digit3' && !currentCar) switchWeapon(2);
  else if (code === 'Digit4' && !currentCar) switchWeapon(3);
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); });

if (!isTouch) {
  window.addEventListener('mousemove', (e) => {
    if (mode !== 'playing') return;
    if (pointerLocked || dragging) applyLook(e.movementX || 0, e.movementY || 0);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (mode !== 'playing') return;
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
  window.addEventListener('wheel', (e) => {
    if (mode !== 'playing' || workshop.open) return;
    if (currentCar) nextRadio();
    else cycleWeapon(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });
}

// touch camera drag on the 3D view
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || mode !== 'playing') return;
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
bindTouchButton(els.tGas, () => { touchState.gas = true; }, () => { touchState.gas = false; });
bindTouchButton(els.tBrake, () => { touchState.brake = true; }, () => { touchState.brake = false; });
bindTouchButton(els.tHand, () => { touchState.handbrake = true; }, () => { touchState.handbrake = false; });
bindTouchButton(els.tBoost, () => { touchState.boost = true; }, () => { touchState.boost = false; });
bindTouchButton(els.tWeapon, () => { if (!currentCar) cycleWeapon(1); });
bindTouchButton(els.tEnter, () => {
  if (mode !== 'playing' || workshop.open) return;
  if (currentCar) { exitCar(); return; }
  touchState.interact = true;
  if (promptContext && (promptContext.type === 'mission' || promptContext.type === 'atelier')) { tryInteract(); return; }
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

const FOOT_HINT = '<span><b>ZQSD</b> se déplacer</span><span><b>Maj</b> courir</span><span><b>F</b> véhicule</span><span><b>Clic G</b> tirer</span><span><b>1-4</b> armes</span><span><b>E</b> atelier / interagir</span><span><b>T</b> météo</span>';
const CAR_HINT = '<span><b>ZQSD</b> conduire</span><span><b>Maj</b> NOS</span><span><b>Espace</b> frein à main</span><span><b>F</b> sortir</span><span><b>R</b> radio</span><span><b>C</b> caméra</span><span><b>T</b> météo</span>';
let hintDimTimer = 0;
function updateControlsHint() {
  els.controlsHint.innerHTML = currentCar ? CAR_HINT : FOOT_HINT;
  els.controlsHint.classList.remove('dim');
  clearTimeout(hintDimTimer);
  hintDimTimer = setTimeout(() => els.controlsHint.classList.add('dim'), 10000);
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
  const targetSpeed = len < 0.05 ? 0 : (aiming ? 2.3 : sprint ? 6.3 : 3.6) * (cheatActive('speed') ? 1.9 : 1);
  const fX = Math.sin(lookYaw), fZ = Math.cos(lookYaw);
  const rX = -Math.cos(lookYaw), rZ = Math.sin(lookYaw);
  let mx = fX * iz + rX * ix, mz = fZ * iz + rZ * ix;
  const ml = Math.hypot(mx, mz);
  if (ml > 1) { mx /= ml; mz /= ml; }
  const k = 1 - Math.exp(-dt * 14);
  player.vx += (mx * targetSpeed - player.vx) * k;
  player.vz += (mz * targetSpeed - player.vz) * k;

  if (jumpQueued) {
    if (player.onGround) { player.vy = 5.7 * (cheatActive('jump') ? 2.05 : 1); player.onGround = false; audio.jump(); }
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
  playerHuman.setGunVisible(true);
  playerHuman.animate(dt, hs, { aim: aimingPose, aimPitch: lookPitch });
  if (player.onGround && hs > 0.6) {
    stepTimer -= dt;
    if (stepTimer <= 0) { audio.footstep(hs > 4.5); stepTimer = hs > 4.5 ? 0.29 : 0.46; }
  } else stepTimer = 0.12;
}

/* ------------------------------------------------------------------ */
/* Weapons                                                             */
/* ------------------------------------------------------------------ */
function startReload() {
  if (currentCar || reload) return;
  const wi = player.weapon, w = WEAPONS[wi];
  if (cheatActive('ammo')) { ammo[wi] = w.mag; reload = null; updateWeaponHUD(); return; }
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
  if (i === player.weapon || switchCooldown > 0) return;
  player.weapon = i; reload = null; fireCooldown = Math.max(fireCooldown, 0.18); switchCooldown = 0.25; aimTimer = 0;
  audio.uiClick();
  updateWeaponHUD();
}
function cycleWeapon(dir = 1) {
  if (currentCar) return;
  switchWeapon((player.weapon + dir + WEAPONS.length) % WEAPONS.length);
}
function updateWeaponTimers(dt) {
  if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
  if (aimTimer > 0) aimTimer = Math.max(0, aimTimer - dt);
  if (emptyCooldown > 0) emptyCooldown -= dt;
  if (switchCooldown > 0) switchCooldown -= dt;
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
  if (ammo[wi] <= 0 && cheatActive('ammo')) ammo[wi] = w.mag;
  if (ammo[wi] <= 0) {
    if (reserve[wi] > 0) startReload();
    else if (emptyCooldown <= 0) { emptyCooldown = 0.8; audio.uiClick(); toast('Plus de munitions pour cette arme.', 'bad', 1700); }
    return;
  }
  fireCooldown = w.rate * (cheatActive('rapid') ? 0.4 : 1);
  if (!cheatActive('ammo')) ammo[wi]--;
  aimTimer = 1.4;
  audio.gunshot(w.sound);
  const fwd = computeLookDir(lookYaw, lookPitch, new THREE.Vector3());
  const upW = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(fwd, upW).normalize();
  const upv = new THREE.Vector3().crossVectors(right, fwd).normalize();
  const origin = camera.position;
  const aimingNow = mouse.right;
  const spreadMul = (aimingNow ? 0.45 : 1) * (Math.hypot(player.vx, player.vz) > 4.5 ? 1.25 : 1);
  const hx = Math.sin(player.heading), hz = Math.cos(player.heading);
  const from = new THREE.Vector3(player.pos.x + hx * 0.68 - Math.cos(player.heading) * 0.2, player.pos.y + 1.4 + player.jumpY, player.pos.z + hz * 0.68 + Math.sin(player.heading) * 0.2);
  let anyHit = false, anyKill = false;
  for (let p = 0; p < w.pellets; p++) {
    const r = Math.sqrt(Math.random()) * w.spread * spreadMul, a = Math.random() * Math.PI * 2;
    const dir = fwd.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(upv, Math.sin(a) * r).normalize();
    const hit = findShotHit(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, w.range);
    const edge = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z);
    if (p < 2) fx.tracer(from, edge, w.id === 'shotgun' ? 0xffc46b : 0xffe3a0);
    if (hit.type === 'ped') {
      const ped = hit.target;
      const dmg = w.dmg * (hit.point.y > ped.pos.y + 1.45 ? 1.45 : 1);
      const res = damagePed(ped, dmg, dir.x, dir.z, true);
      anyHit = true; if (res.died) anyKill = true;
      if (p < 4) fx.hitPed(hit.point.x, hit.point.y, hit.point.z);
    } else if (hit.type === 'car') {
      const car = hit.target;
      car.applyDamage(w.dmg * (w.id === 'shotgun' ? 0.75 : 1.0));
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
  lookPitch = clamp(lookPitch - w.kick * (aimingNow ? 0.7 : 1) * (cheatActive('rapid') ? 0.5 : 1), -0.6, 0.95);
  shake = Math.max(shake, w.id === 'shotgun' ? 0.22 : w.id === 'smg' ? 0.035 : 0.07);
  pulseClass(els.crosshair, 'firing', 90);
  if (anyHit) showHitmarker(anyKill);
  alertPedsByNoise(player.pos.x, player.pos.z, 34);
  checkFiringNearPolice();
  updateWeaponHUD();
}

/* ------------------------------------------------------------------ */
/* Player damage & vehicles                                            */
/* ------------------------------------------------------------------ */
function damagePlayer(amount, sourceX, sourceZ, reason = '') {
  if (mode !== 'playing' || cheatActive('health')) return;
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
  playerHuman.root.visible = false; playerHuman.setGunVisible(false);
  carCamYawOffset = 0; carCamPitch = 0.14; carCamMode = 0; lookIdle = 0;
  document.body.classList.remove('on-foot'); document.body.classList.add('in-car');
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
  bankStyle(); style.showT = 0; updateStyleHud(0);
  car.makeParked();
  currentCar = null;
  player.pos.set(spot.x, world.surfaceHeight(spot.x, spot.z), spot.z);
  player.vx = 0; player.vz = 0; player.vy = 0; player.jumpY = 0; player.onGround = true; player.heading = car.heading;
  lookYaw = camYaw; lookPitch = 0.15; zoomCur = 0; smoothFov = 62; aimTimer = 0; reload = null; fireCooldown = 0;
  playerHuman.root.visible = true; playerHuman.setGunVisible(true);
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
  if (mode !== 'playing' || currentCar || workshop.open) return false;
  if (missionCooldown <= 0) {
    const wc = findWorkshopCar();
    if (wc) { openAtelier(wc); return true; }
  }
  if (!activeMission || missionCooldown > 0) return false;
  if (!rally.active && nearRallyStart()) { startRally(); return true; }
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
  if (mode !== 'playing' || currentCar) { hidePrompt(); return; }
  const m = activeMission;
  let prompt = null;
  if (m && missionCooldown <= 0) {
    const dm = Math.hypot(player.pos.x - SPOTS.malik.x, player.pos.z - SPOTS.malik.z);
    if (!rally.active && nearRallyStart()) prompt = { type: 'mission', key: 'E', text: 'Lancer le rallye du Mont Nova' };
    else if (m.id === 1 && m.step === 'approach' && dm < 4.4) prompt = { type: 'mission', key: 'E', text: 'Parler à Malik — Lancer le contre-la-montre' };
    else if (m.id === 2 && m.step === 'approach' && Math.hypot(player.pos.x - SPOTS.startM3.x, player.pos.z - SPOTS.startM3.z) < 4.6) prompt = { type: 'mission', key: 'E', text: 'Parler à Malik — Lancer le nettoyage' };
    else if (m.id === 3 && m.step === 'approach' && Math.hypot(player.pos.x - SPOTS.bank.x, player.pos.z - SPOTS.bank.z) < 4.8) prompt = { type: 'mission', key: 'E', text: 'Maintenir pour forcer le coffre', hold: true };
    else if (m.id === 4 && m.step === 'approach' && dm < 4.4) prompt = { type: 'mission', key: 'E', text: 'Parler à Malik — Livraison express' };
  }
  if (!prompt) {
    const wc = findWorkshopCar();
    if (wc) prompt = { type: 'atelier', key: 'E', text: 'Atelier Nova — préparer ' + wc.label };
  }
  if (!prompt) {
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
  if (mode !== 'playing' || cheatActive('police')) return;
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
  if (car === currentCar && cheatActive('car')) { car.health = 100; car.wrecked = false; return; }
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
    if (wanted.bustT > 1.15) { wanted.bustT = 0; busted(); return; }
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
      if (st > 3.4) breakStyle();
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
      if (st > 3.4) breakStyle();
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
  rally.active = false; rally.cp = 0; rally.marker = null;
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
    setMissionCard('MODE LIBRE', 'Contrats de Malik', "Livraisons dans l'île, rallye du Mont Nova et Atelier Nova au garage. Style, NOS et radars : la ville est à vous.");
    activeMission = { id: 4, step: 'approach' };
    if (announce) showBanner('MODE LIBRE', 'Contrats de Malik', 'Livraisons dans l’île et rallye du Mont Nova.');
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
  const cands = ROAD_POINTS.filter((p) => Math.hypot(p.x - player.pos.x, p.z - player.pos.z) > 90);
  const target = cands[Math.floor(Math.random() * cands.length)] || ROAD_POINTS[0];
  const dist = Math.hypot(target.x - player.pos.x, target.z - player.pos.z);
  const limit = Math.round(Math.max(80, 55 + dist * 0.085));
  activeMission = { id: 4, step: 'deliver', target, timeLeft: limit, timeTotal: limit };
  setPrimaryMarker({ x: target.x, z: target.z, icon: '$', color: '#55e58f', radius: 3.4, label: 'Point de livraison' });
  setMissionCard('LIVRAISON EXPRESS', 'Contrat de Malik', `Livrez le colis à ${world.zoneName(target.x, target.z).toLowerCase()} avant la fin du chrono.`);
  showBanner('LIVRAISON EXPRESS', 'Contrat de Malik', `${Math.round(dist)} m · ${limit} s`);
  audio.radioBlip();
}

function completeMission(idx, reward) {
  const title = CONTRACT_TITLES[idx];
  addMoney(reward, true);
  audio.missionComplete();
  if (idx < 4) { missionIndex = idx + 1; save.missionIndex = missionIndex; }
  else { missionIndex = 4; save.missionIndex = 4; }
  writeSave();
  if (idx === 0) setTimeout(() => { if (mode === 'playing' && !workshop.open) toast('Atelier Nova : approchez une voiture au garage et appuyez sur E.', 'info', 4200); }, 1600);
  activeMission = null; missionCooldown = 3.6; missionCooldownAnnounce = true;
  cleanupMissionEntities(); markers.clear(); hideMissionProgress(); hidePrompt(); promptContext = null;
  if (wanted.stars > 0 || copsFoot.length > 0 || copCars.length > 0) clearWanted(true);
  setMissionCard(idx < 4 ? 'CONTRAT TERMINÉ' : 'LIVRAISON TERMINÉE', title, idx < 4 ? 'Prochain contrat dans un instant…' : 'Malik a d’autres livraisons pour vous.');
  const sub = `+ ${formatMoney(reward)} · ${idx === 3 ? 'Mode libre débloqué' : idx < 3 ? 'Nouveau contrat débloqué' : 'Livraison réussie'}`;
  showBanner('CONTRAT TERMINÉ', title, sub, 'gold', 3000);
}
function failMission(reason, silent = false) {
  const idx = missionIndex;
  cleanupMissionEntities(); markers.clear(); hideMissionProgress(); hidePrompt(); promptContext = null; activeMission = null; holdProgress = 0;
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
      setMissionProgress(`Livraison · ${Math.round(d)} m`, `${Math.max(0, Math.ceil(m.timeLeft))} s`, clamp(m.timeLeft / (m.timeTotal || 95), 0, 1), m.timeLeft < 15);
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
  const infAmmo = cheatActive('ammo');
  setText(els.weaponName, w.name);
  setText(els.ammoCurrent, infAmmo ? '∞' : String(ammo[wi]));
  setText(els.ammoReserve, infAmmo ? '∞' : String(reserve[wi]));
  els.weaponAmmoRow.classList.toggle('low', !infAmmo && ammo[wi] <= Math.max(1, Math.floor(w.mag * 0.25)));
  setText(els.reloadLabel, reload ? 'RECHARGEMENT' : (!infAmmo && ammo[wi] === 0) ? 'À RECHARGER' : '');
  els.weaponCard.classList.toggle('reloading', !!reload);
  setWidth(els.reloadBar, reload ? (1 - reload.t / reload.total) * 100 : 0);
  els.crosshair.classList.toggle('reloading', !!reload);
  els.crosshair.classList.toggle('aiming', !isTouch && mouse.right && !currentCar);
}
function updateMissionDistance() {
  const m = activeMission && primaryMarker && markers.markers.includes(primaryMarker) ? primaryMarker : null;
  const show = !!m && els.missionProgress.classList.contains('hidden');
  els.missionDistance.classList.toggle('hidden', !show);
  if (!show) return;
  const f = m.follow;
  const wx = f ? f.pos.x : m.group.position.x;
  const wz = f ? f.pos.z : m.group.position.z;
  const d = Math.hypot(wx - player.pos.x, wz - player.pos.z);
  setText(els.missionDistanceText, `${m.label || 'Objectif'} · ${Math.round(d)} m`);
}
function updateHUD(dt) {
  setText(els.money, moneyText());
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
    setWidth(els.speedBar, clamp(Math.abs(car.speed) / (Math.max(1, car.maxSpeedNow || car.type.maxSpeed) * 1.01), 0, 1) * 100);
    setText(els.vehicleName, car.label);
    const chp = clamp(car.health, 0, 100);
    setWidth(els.vehicleHealthBar, chp);
    els.vehicleHealthBar.className = chp < 25 ? 'low' : chp < 55 ? 'mid' : '';
    setWidth(els.nitroBar, clamp(car.nitro, 0, 1) * 100);
    els.nitroRow.classList.toggle('active', !!car.boosting);
    els.nitroRow.classList.toggle('empty', !!car.nitroEmpty && !car.boosting);
    setText(els.nitroHint, car.boosting ? 'EN BOOST' : cheatActive('nitro') ? '∞' : car.nitroEmpty ? 'RECHARGE' : 'MAJ');
  }
  const winfo = WEATHER_INFO[weather.mode] || WEATHER_INFO.clear;
  setText(els.weatherChip, `${winfo.icon} ${winfo.label}`);
  setText(els.zoneName, world.zoneName(player.pos.x, player.pos.z).toUpperCase());
  updateMissionDistance();
  drawMinimap(dt);
}

const mapBase = document.createElement('canvas');
mapBase.width = mapBase.height = 1536;
const MAP_EXT = 1200, MAP_SIZE = 1536, MAP_S = MAP_SIZE / (MAP_EXT * 2);
function buildBaseMap() {
  const g = mapBase.getContext('2d');
  const { ROADS, CENTERS, BLOCK_HALF, PARK_BLOCKS, LOT_BLOCK } = GRID;
  const T = world.nature.terrain;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#07141f'; g.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
  // relief de l'île : une couleur par cellule de 8 px (15 m)
  {
    const CELL = 8, N = MAP_SIZE / CELL, mPerPx = (MAP_EXT * 2) / MAP_SIZE;
    for (let iy = 0; iy < N; iy++) {
      for (let ix = 0; ix < N; ix++) {
        const x = -MAP_EXT + (ix + 0.5) * CELL * mPerPx, z = -MAP_EXT + (iy + 0.5) * CELL * mPerPx;
        if (Math.abs(x) < 334 && Math.abs(z) < 334) continue;
        const h = T.rawHeight(x, z);
        if (h < -1.3) continue;
        let c;
        if (h < -0.2) c = '#3a7e93';
        else if (h < 1.6) c = '#b7a173';
        else if (h < 30) c = '#2f5a3c';
        else if (h < 66) c = '#3c683c';
        else if (h < 104) c = '#767264';
        else if (h < 126) c = '#9a968b';
        else c = '#e6edf3';
        g.fillStyle = c;
        g.fillRect(ix * CELL, iy * CELL, CELL + 0.6, CELL + 0.6);
      }
    }
  }
  g.setTransform(MAP_S, 0, 0, MAP_S, MAP_EXT * MAP_S, MAP_EXT * MAP_S);
  const L = WORLD.LAKE;
  // routes de campagne
  for (const r of T.roads) {
    g.strokeStyle = r.paved ? 'rgba(222,230,238,.72)' : 'rgba(206,178,132,.66)';
    g.lineWidth = r.paved ? 3.4 : 2.4;
    g.lineJoin = 'round';
    g.beginPath();
    r.pts.forEach((p, i) => { if (i === 0) g.moveTo(p.x, p.z); else g.lineTo(p.x, p.z); });
    if (r.closed) g.closePath();
    g.stroke();
  }
  // lac
  g.fillStyle = '#2c7a99'; g.beginPath(); g.arc(L.x, L.z, L.r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(225,205,150,.4)'; g.lineWidth = 2.2; g.stroke();
  // village
  {
    const a0 = Math.atan2(WORLD.VILLAGE.z - L.z, WORLD.VILLAGE.x - L.x);
    g.fillStyle = '#e7d9b8';
    for (const [da, rr] of [[-0.26, 139], [-0.09, 148], [0.08, 136], [0.22, 147], [0.34, 138], [0.5, 128], [0.18, 131]]) {
      const a = a0 + da;
      g.fillRect(L.x + Math.cos(a) * rr - 3.2, L.z + Math.sin(a) * rr - 3.2, 6.4, 6.4);
    }
  }
  // jetée
  { const P = WORLD.PIER; g.strokeStyle = '#d9b47a'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(P.x, P.z); g.lineTo(P.x, P.z + P.len); g.stroke(); }
  // repères de l'île
  g.fillStyle = '#eef3f8'; g.beginPath(); g.arc(WORLD.OBSERVATORY.x, WORLD.OBSERVATORY.z, 15, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#8b98a8'; g.beginPath(); g.arc(WORLD.OBSERVATORY.x, WORLD.OBSERVATORY.z, 9, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ff6b5c'; g.beginPath(); g.arc(WORLD.LIGHTHOUSE.x, WORLD.LIGHTHOUSE.z, 13, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffc857';
  for (const [ox, oz] of [[0, 0], [-36, 24], [34, 30], [-22, -34], [40, -28], [-50, -4]]) { g.beginPath(); g.arc(WORLD.WIND.x + ox, WORLD.WIND.z + oz, 3.2, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ff9b45'; g.beginPath(); g.arc(WORLD.RALLY.x, WORLD.RALLY.z, 8.5, 0, Math.PI * 2); g.fill();
  // ---- ville ----
  g.fillStyle = '#1c2c3b'; g.fillRect(-331, -331, 662, 662);
  g.fillStyle = '#2b3847'; g.fillRect(-313, -313, 626, 626);
  for (let i = 0; i < CENTERS.length; i++) {
    for (let j = 0; j < CENTERS.length; j++) {
      const cx = CENTERS[i], cz = CENTERS[j], key = `${i},${j}`;
      g.fillStyle = PARK_BLOCKS.includes(key) ? '#194632' : key === LOT_BLOCK ? '#4b4028' : '#17222e';
      g.fillRect(cx - BLOCK_HALF, cz - BLOCK_HALF, BLOCK_HALF * 2, BLOCK_HALF * 2);
    }
  }
  g.fillStyle = '#0c151f';
  for (const b of world.buildings) g.fillRect(b.cx - b.collW / 2, b.cz - b.collD / 2, b.collW, b.collD);
  for (const key of PARK_BLOCKS) {
    const [i, j] = key.split(',').map(Number);
    const cx = CENTERS[i], cz = CENTERS[j];
    g.strokeStyle = 'rgba(225,205,150,.45)'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(cx - 25, cz); g.lineTo(cx + 25, cz); g.moveTo(cx, cz - 25); g.lineTo(cx, cz + 25); g.stroke();
    g.fillStyle = '#2d7892'; g.beginPath(); g.arc(cx, cz, 4.6, 0, Math.PI * 2); g.fill();
  }
  { const [i, j] = LOT_BLOCK.split(',').map(Number); const cx = CENTERS[i], cz = CENTERS[j]; g.fillStyle = 'rgba(255,205,100,.12)'; g.fillRect(cx - 24, cz - 11, 48, 27); }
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
  const px = player.pos.x, pz = player.pos.z;
  const range = (Math.abs(px) < 322 && Math.abs(pz) < 322) ? 92 : 140;
  const cx = S / 2, cy = S / 2, scale = S / (range * 2);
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
  // fragments proches (moins de 90 m)
  for (const f of fragmentObjs) {
    if (f.taken) continue;
    if (Math.hypot(f.x - px, f.z - pz) > 90) continue;
    const [fx0, fy0] = posOf(f.x, f.z);
    if (fx0 < 10 || fy0 < 10 || fx0 > S - 10 || fy0 > S - 10) continue;
    const rr = 5 + Math.sin(gameClock * 5 + f.phase) * 1.4;
    ctx.save(); ctx.translate(fx0, fy0); ctx.rotate(Math.PI / 4);
    ctx.shadowColor = 'rgba(99,240,255,.9)'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#a8fbff'; ctx.strokeStyle = 'rgba(4,12,18,.9)'; ctx.lineWidth = 2.4;
    ctx.fillRect(-rr, -rr, rr * 2, rr * 2); ctx.strokeRect(-rr, -rr, rr * 2, rr * 2);
    ctx.restore();
  }
  // atelier Nova & radars
  {
    const [ax, ay] = posOf(SPOTS.garage.x, SPOTS.garage.z);
    if (ax > 12 && ay > 12 && ax < S - 12 && ay < S - 12) {
      ctx.beginPath(); ctx.arc(ax, ay, 15, 0, Math.PI * 2);
      ctx.fillStyle = '#39d5ff'; ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(5,9,14,.9)'; ctx.stroke();
      ctx.fillStyle = '#06121d'; ctx.font = '900 20px "Arial Black", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('A', ax, ay + 2);
    }
    for (const r of radars.radars) {
      const [rx0, ry0] = posOf(r.x, r.z);
      if (rx0 < 8 || ry0 < 8 || rx0 > S - 8 || ry0 > S - 8) continue;
      ctx.fillStyle = '#ffb347'; ctx.strokeStyle = 'rgba(5,9,14,.9)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.rect(rx0 - 5, ry0 - 5, 10, 10); ctx.fill(); ctx.stroke();
    }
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
        const [bi, bj] = randomCivilBlockFar(45, Math.random);
        addCivilianToBlock(bi, bj, Math.random);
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
    const sf = car.speed / (car.type.maxSpeed * 0.8) + (car.boosting ? 0.2 : 0);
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
  applyCheatEffects();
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
    const boostIn = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchState.boost;
    player.throttleInput = thr; player.handbrake = handbrake;
    car.drive(dt, { throttle: thr, steer: st, handbrake, boost: boostIn });
    player.pos.set(car.pos.x, car.pos.y, car.pos.z);
    player.vx = car.vx; player.vz = car.vz; player.speed = Math.abs(car.speed);
    jumpQueued = false;
    updateNitroFx(dt);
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
  updateStyle(dt);
  const radarHit = radars.update(dt, currentCar, gameClock);
  if (radarHit) onRadarHit(radarHit);
  updateSimulationAI(dt, false);
  applyCheatEffects();
  if (mode !== 'playing') return;
  updateWanted(dt);
  if (mode !== 'playing') return;
  updateMission(dt);
  if (mode !== 'playing') return;
  updateRally(dt);
  updateFragments(dt);
  updatePickups(dt);
  updateTrafficPopulation(dt);
  updatePedPopulation();
  updateAudioAndRegen(dt);
  updatePrompt();
  if (currentCar) updateCarCamera(dt); else updateOnFootCamera(dt);
  markers.update(dt);
  updateHUD(dt);
}

/* ------------------------------------------------------------------ */
/* Transitions: WASTED / BUSTED                                       */
/* ------------------------------------------------------------------ */
let fadeOutActive = false;
function beginFade(style, kicker, title, sub, duration, cb) {
  mode = 'transition';
  transitionTimer = duration; transitionCallback = cb; fadeOutActive = false;
  clearInputState(); releasePointer(); hidePrompt(); hideLockHint();
  els.pause.classList.add('hidden'); els.controlsModal.classList.add('hidden'); els.cheatModal.classList.add('hidden'); cheat.resumeOnClose = false; els.touch.classList.add('hidden');
  els.mapModal.classList.add('hidden'); mapPanel.open = false; mapPanel.resumeOnClose = false;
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
  reload = null; fireCooldown = 0; aimTimer = 0; switchCooldown = 0; hitmarkerTimer = 0;
  playerHuman.root.visible = true; playerHuman.setGunVisible(true);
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
  const fee = Math.min(money, 250);
  beginFade('wasted', 'URGENCES', 'WASTED', fee > 0 ? `Frais d’hôpital : ${formatMoney(fee)}` : 'Aucun frais d’hôpital', 1.5, () => {
    if (currentCar) exitCar(true);
    cleanupCops(); cleanupMissionEntities(); markers.clear(); activeMission = null; missionCooldown = 0; holdProgress = 0; promptContext = null; hidePrompt(); hideMissionProgress();
    if (fee > 0) addMoney(-fee, false);
    resetStyleCombo();
    respawnPlayer(SPOTS.hospital, 0);
    toast('Vous vous réveillez à l’hôpital.', 'info', 2800);
  });
}
function busted() {
  if (mode !== 'playing') return;
  const fee = Math.min(money, Math.max(150, Math.round(money * 0.1)));
  beginFade('busted', 'POLICE DE NOVA CITY', 'BUSTED', fee > 0 ? `Caution : ${formatMoney(fee)}` : 'Aucune caution', 1.3, () => {
    if (currentCar) exitCar(true);
    cleanupCops(); cleanupMissionEntities(); markers.clear(); activeMission = null; missionCooldown = 0; holdProgress = 0; promptContext = null; hidePrompt(); hideMissionProgress();
    if (fee > 0) addMoney(-fee, false);
    resetStyleCombo();
    respawnPlayer(SPOTS.police, 50);
    toast('Libéré du commissariat.', 'info', 2800);
  });
}

/* ------------------------------------------------------------------ */
/* Mode triche secret : code NOVATRICHE, options sélectionnables       */
/* ------------------------------------------------------------------ */
const CHEAT_CODE = 'NOVATRICHE';
const CHEATS = [
  { id: 'money', label: 'Argent illimité' },
  { id: 'health', label: 'Vie illimitée' },
  { id: 'ammo', label: 'Munitions illimitées' },
  { id: 'nitro', label: 'NOS illimité' },
  { id: 'car', label: 'Voiture indestructible' },
  { id: 'police', label: 'Police ignorée' },
  { id: 'speed', label: 'Course éclair' },
  { id: 'jump', label: 'Super saut' },
  { id: 'rapid', label: 'Tir rapide' },
];
const cheat = {
  enabled: false,
  options: Object.fromEntries(CHEATS.map((c) => [c.id, false])),
  buffer: '', lastKey: 0, resumeOnClose: false,
  tapsBrand: [], tapsPause: [],
};
function cheatActive(id) { return cheat.enabled && cheat.options[id] === true; }
function cheatCount() { return cheat.enabled ? CHEATS.reduce((n, c) => n + (cheat.options[c.id] ? 1 : 0), 0) : 0; }
function moneyText() { return cheatActive('money') ? '$∞' : formatMoney(money); }

function applyCheatEffects() {
  if (!cheat.enabled) return;
  if (cheat.options.health) player.health = player.maxHealth;
  if (cheat.options.ammo) {
    for (let i = 0; i < WEAPONS.length; i++) if (ammo[i] <= 0) ammo[i] = WEAPONS[i].mag;
  }
  if (cheat.options.nitro && currentCar) { currentCar.nitro = 1; currentCar.nitroEmpty = false; }
  if (cheat.options.car && currentCar) {
    if (currentCar.health < 100 || currentCar.wrecked) { currentCar.health = 100; currentCar.wrecked = false; currentCar.exploded = false; }
  }
  if (cheat.options.police && wanted.stars > 0) clearWanted(true);
}
function applyCheatInstant() {
  if (cheatActive('health')) player.health = player.maxHealth;
  if (cheatActive('ammo')) {
    reload = null;
    for (let i = 0; i < WEAPONS.length; i++) if (ammo[i] <= 0) ammo[i] = WEAPONS[i].mag;
  }
  if (cheatActive('nitro') && currentCar) { currentCar.nitro = 1; currentCar.nitroEmpty = false; }
  if (cheatActive('car') && currentCar) { currentCar.health = 100; currentCar.wrecked = false; currentCar.exploded = false; }
  if (cheatActive('police') && (wanted.stars > 0 || copCars.some((c) => c !== currentCar && !c.retiring) || copsFoot.some((p) => p.retireT === undefined))) clearWanted(true);
  updateWeaponHUD();
  if (mode === 'playing' || mode === 'paused') { updateHUD(0); updatePauseStats(); }
  updateCheatUI();
}
function updateCheatUI() {
  if (!els.cheatGrid) return;
  const count = cheatCount();
  els.btnCheatMaster.classList.toggle('on', cheat.enabled);
  els.btnCheatMaster.setAttribute('aria-pressed', cheat.enabled ? 'true' : 'false');
  setText(els.cheatMasterLabel, cheat.enabled ? `Activé · ${count} option${count > 1 ? 's' : ''}` : 'Désactivé');
  for (const item of els.cheatGrid.querySelectorAll('.cheat-item')) {
    const on = cheatActive(item.dataset.cheat);
    item.classList.toggle('on', on);
    item.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  setText(els.cheatSummary, cheat.enabled ? `Mode triche actif · ${count} option${count > 1 ? 's' : ''}` : 'Aucune triche active');
  els.cheatSummary.classList.toggle('off', !cheat.enabled);
  const show = cheat.enabled;
  els.cheatChip.classList.toggle('hidden', !show);
  els.menuCheatChip.classList.toggle('hidden', !show);
  els.pauseCheatTag.classList.toggle('hidden', !show);
  setText(els.cheatChipCount, String(count));
  setText(els.menuCheatChipCount, String(count));
  els.pauseCheatTag.textContent = `MODE TRICHE · ${count}`;
  document.body.classList.toggle('cheating', show);
}
function setCheatMaster(on) {
  if (on) {
    cheat.enabled = true;
    if (!CHEATS.some((c) => cheat.options[c.id])) { cheat.options.money = true; cheat.options.health = true; }
  } else {
    cheat.enabled = false;
    for (const c of CHEATS) cheat.options[c.id] = false;
  }
  applyCheatInstant();
}
function toggleCheatOption(id) {
  if (!CHEATS.some((c) => c.id === id)) return;
  if (!cheat.enabled) {
    for (const c of CHEATS) cheat.options[c.id] = false;
    cheat.enabled = true;
    cheat.options[id] = true;
  } else {
    cheat.options[id] = !cheat.options[id];
    if (!CHEATS.some((c) => cheat.options[c.id])) cheat.enabled = false;
  }
  applyCheatInstant();
}
/* ------------------------------------------------------------------ */
/* Carte de l'île                                                     */
/* ------------------------------------------------------------------ */
const mapPanel = { open: false, resumeOnClose: false };
const MAP_LABELS = [
  { text: 'NOVA CITY', x: 0, z: -8, size: 40, color: 'rgba(255,255,255,.94)', italic: true },
  { text: 'MONT NOVA', x: 230, z: -868, size: 27, color: 'rgba(238,244,250,.92)' },
  { text: 'OBSERVATOIRE', x: 242, z: -706, size: 17, color: 'rgba(205,226,240,.8)' },
  { text: 'LAC MIROIR', x: -540, z: -560, size: 26, color: '#c6f2ff' },
  { text: 'VILLAGE DU LAC', x: -452, z: -384, size: 17, color: 'rgba(242,228,198,.9)' },
  { text: 'CAP DU PHARE', x: -840, z: 214, size: 21, color: 'rgba(255,218,204,.92)' },
  { text: 'PARC ÉOLIEN', x: 640, z: -148, size: 20, color: 'rgba(255,230,168,.92)' },
  { text: 'PLAGE DE NOVA', x: 110, z: 628, size: 24, color: 'rgba(255,232,190,.92)' },
  { text: 'JETÉE', x: 36, z: 776, size: 16, color: 'rgba(255,232,190,.82)' },
  { text: 'MONTS DU NORD', x: -300, z: -990, size: 20, color: 'rgba(220,232,240,.48)' },
  { text: 'MONTS DE L’EST', x: 830, z: -430, size: 20, color: 'rgba(220,232,240,.48)' },
  { text: 'CAMPAGNE SUD', x: -560, z: 380, size: 20, color: 'rgba(220,232,240,.44)' },
];
const mapToCanvas = (x, z) => [(x + MAP_EXT) * MAP_S, (z + MAP_EXT) * MAP_S];

function updateMapUI() {
  const totalMin = Math.floor(world.time * 60);
  const winfo = WEATHER_INFO[weather.mode] || WEATHER_INFO.clear;
  setText(els.mapZone, world.zoneName(player.pos.x, player.pos.z));
  setText(els.mapClock, `${pad2(Math.floor(totalMin / 60) % 24)}:${pad2(totalMin % 60)} · ${winfo.label}`);
  const m = primaryMarker && markers.markers.includes(primaryMarker) ? primaryMarker : null;
  if (m) {
    const f = m.follow;
    const wx = f ? f.pos.x : m.group.position.x, wz = f ? f.pos.z : m.group.position.z;
    setText(els.mapObjective, `${m.label || 'Objectif'} · ${Math.round(Math.hypot(wx - player.pos.x, wz - player.pos.z))} m`);
  } else setText(els.mapObjective, 'Explorer l’île');
  setText(els.mapFragments, `${fragments.size} / ${FRAG_TOTAL}`);
  setText(els.mapRadars, `${radarStats.count} flash${radarStats.count > 1 ? 's' : ''}${radarStats.top > 0 ? ` · max ${radarStats.top} km/h` : ''}`);
  setText(els.mapContract, missionIndex >= 4 ? 'Mode libre' : `${pad2(missionIndex + 1)} / 04`);
  els.legendRally.classList.toggle('hidden', missionIndex < 4);
  const cops = copCars.some((c) => c !== currentCar && !c.wrecked && !c.retiring) || copsFoot.some((p) => !p.isDead && p.retireT === undefined);
  els.legendPolice.classList.toggle('hidden', !cops);
}

function drawIslandMap() {
  const cv = els.mapCanvas;
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const S = cv.width, K = S / MAP_SIZE;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, S, S);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(mapBase, 0, 0, MAP_SIZE, MAP_SIZE, 0, 0, S, S);
  ctx.setTransform(K, 0, 0, K, 0, 0);
  const P = mapToCanvas;
  const drawTag = (text, x, y, color = 'rgba(255,255,255,.94)', size = 17) => {
    ctx.font = `800 ${size}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 20, h = size * 1.55;
    const rx = x - w / 2, ry = y - h / 2, rad = 8;
    ctx.beginPath();
    ctx.moveTo(rx + rad, ry); ctx.arcTo(rx + w, ry, rx + w, ry + h, rad);
    ctx.arcTo(rx + w, ry + h, rx, ry + h, rad); ctx.arcTo(rx, ry + h, rx, ry, rad);
    ctx.arcTo(rx, ry, rx + w, ry, rad); ctx.closePath();
    ctx.fillStyle = 'rgba(4, 10, 16, 0.80)'; ctx.fill();
    ctx.fillStyle = color; ctx.fillText(text, x, y + 1);
  };
  // noms des régions
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const lb of MAP_LABELS) {
    const [x, y] = P(lb.x, lb.z);
    ctx.font = `${lb.italic ? 'italic ' : ''}900 ${lb.size}px "Arial Black", Arial, sans-serif`;
    ctx.lineWidth = lb.size * 0.22;
    ctx.strokeStyle = 'rgba(3, 8, 13, 0.82)';
    ctx.strokeText(lb.text, x, y);
    ctx.fillStyle = lb.color;
    ctx.fillText(lb.text, x, y);
  }
  // radars
  for (const r of radars.radars) {
    const [x, y] = P(r.x, r.z);
    ctx.save();
    ctx.shadowColor = 'rgba(255,179,71,.8)'; ctx.shadowBlur = 13;
    ctx.fillStyle = '#ffb347'; ctx.strokeStyle = 'rgba(8,12,18,.95)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.rect(x - 12, y - 12, 24, 24); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // atelier Nova
  {
    const [x, y] = P(SPOTS.garage.x, SPOTS.garage.z);
    ctx.save();
    ctx.shadowColor = 'rgba(57,213,255,.8)'; ctx.shadowBlur = 15;
    ctx.beginPath(); ctx.arc(x, y, 25, 0, Math.PI * 2);
    ctx.fillStyle = '#39d5ff'; ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(6,13,20,.95)'; ctx.stroke();
    ctx.fillStyle = '#06121d'; ctx.font = '900 28px "Arial Black", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('A', x, y + 2);
    ctx.restore();
    drawTag('ATELIER', x, y + 43, 'rgba(180,240,255,.95)');
  }
  // départ du rallye (si aucun marqueur ne l'affiche déjà)
  if (missionIndex >= 4 && !markers.markers.some((m) => m.id === 'rally')) {
    const [x, y] = P(WORLD.RALLY.x, WORLD.RALLY.z);
    ctx.save();
    ctx.shadowColor = 'rgba(255,155,69,.8)'; ctx.shadowBlur = 15;
    ctx.beginPath(); ctx.arc(x, y, 23, 0, Math.PI * 2); ctx.fillStyle = '#ff9b45'; ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(6,13,20,.95)'; ctx.stroke();
    ctx.fillStyle = '#17120a'; ctx.font = '900 26px "Arial Black", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('R', x, y + 2);
    ctx.restore();
  }
  // fragments : proches ou déjà collectés
  for (const f of fragmentObjs) {
    const [x, y] = P(f.x, f.z);
    const near = !f.taken && Math.hypot(f.x - player.pos.x, f.z - player.pos.z) <= 90;
    if (!f.taken && !near) continue;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    const r = f.taken ? 11 : 15 + Math.sin(gameClock * 5 + f.phase) * 2.5;
    if (!f.taken) { ctx.shadowColor = 'rgba(99,240,255,.95)'; ctx.shadowBlur = 20; }
    ctx.fillStyle = f.taken ? 'rgba(99,240,255,.22)' : '#9afaff';
    ctx.strokeStyle = f.taken ? 'rgba(99,240,255,.55)' : 'rgba(4,12,18,.95)';
    ctx.lineWidth = f.taken ? 4 : 5;
    ctx.fillRect(-r, -r, r * 2, r * 2); ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    if (!f.taken) drawTag(f.name, x, y - 34, 'rgba(190,250,255,.96)', 16);
  }
  // police
  const pulse = 0.5 + 0.5 * Math.sin(gameClock * 12);
  const drawCopMark = (wx, wz) => {
    const [x, y] = P(wx, wz);
    ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fillStyle = pulse > 0.5 ? '#ff4545' : '#3d8bff'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.stroke();
  };
  for (const c of copCars) if (!c.wrecked && c !== currentCar && !c.retiring) drawCopMark(c.pos.x, c.pos.z);
  for (const p of copsFoot) if (!p.isDead && p.retireT === undefined) drawCopMark(p.pos.x, p.pos.z);
  // marqueurs de mission / rallye
  for (const m of markers.markers) {
    if (m.minimap === false) continue;
    const f = m.follow;
    const wx = f ? f.pos.x : m.group.position.x, wz = f ? f.pos.z : m.group.position.z;
    const [x, y] = P(wx, wz);
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, 40 + Math.sin(gameClock * 4 + m.pulse) * 4, 0, Math.PI * 2);
    ctx.strokeStyle = m.color; ctx.globalAlpha = 0.35; ctx.lineWidth = 7; ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.shadowColor = m.color; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(x, y, 27, 0, Math.PI * 2); ctx.fillStyle = m.color; ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(5,9,14,.95)'; ctx.stroke();
    ctx.fillStyle = '#0a0d12'; ctx.font = '900 32px "Arial Black", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(m.icon || 'M', x, y + 2);
    if (m.label) drawTag(m.label, x, y + 52, 'rgba(255,255,255,.95)', 17);
    ctx.restore();
  }
  // joueur
  const [px, py] = P(player.pos.x, player.pos.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.PI - (currentCar ? currentCar.heading : player.heading));
  ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#091019'; ctx.lineWidth = 7;
  ctx.beginPath();
  if (currentCar) { ctx.moveTo(0, -46); ctx.lineTo(30, 30); ctx.lineTo(0, 17); ctx.lineTo(-30, 30); }
  else { ctx.moveTo(0, -38); ctx.lineTo(24, 26); ctx.lineTo(0, 14); ctx.lineTo(-24, 26); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function openMapPanel() {
  if (mapPanel.open) return;
  if (!els.cheatModal.classList.contains('hidden')) return;
  if (mode === 'playing') {
    if (fadeOutActive) return;
    if (workshop.open) closeAtelier();
    if (!els.controlsModal.classList.contains('hidden')) closeControlsModal();
    mapPanel.resumeOnClose = true;
    pauseGame();
    if (mode !== 'paused') { mapPanel.resumeOnClose = false; return; }
  } else if (mode !== 'paused') return;
  mapPanel.open = true;
  els.mapModal.classList.remove('hidden');
  audio.uiClick();
  updateMapUI();
  drawIslandMap();
}
function closeMapPanel() {
  if (!mapPanel.open) return;
  mapPanel.open = false;
  els.mapModal.classList.add('hidden');
  audio.uiClick();
  if (mapPanel.resumeOnClose) {
    mapPanel.resumeOnClose = false;
    if (mode === 'paused') resumeGame(false);
  }
}

function openCheatPanel() {
  if (!els.cheatModal.classList.contains('hidden')) return;
  if (mapPanel.open) {
    if (mapPanel.resumeOnClose) cheat.resumeOnClose = true;
    mapPanel.open = false; mapPanel.resumeOnClose = false;
    els.mapModal.classList.add('hidden');
  }
  if (mode === 'playing') {
    if (fadeOutActive) return;
    if (workshop.open) closeAtelier();
    cheat.resumeOnClose = true;
    pauseGame();
    if (mode !== 'paused') { cheat.resumeOnClose = false; return; }
  } else if (mode !== 'paused' && mode !== 'menu') return;
  if (!els.controlsModal.classList.contains('hidden')) closeControlsModal();
  if (!els.confirmNew.classList.contains('hidden')) closeNewConfirm();
  els.cheatModal.classList.remove('hidden');
  cheat.buffer = '';
  audio.init();
  audio.radioBlip();
  updateCheatUI();
}
function closeCheatPanel() {
  if (els.cheatModal.classList.contains('hidden')) return;
  els.cheatModal.classList.add('hidden');
  audio.uiClick();
  if (cheat.resumeOnClose) {
    cheat.resumeOnClose = false;
    if (mode === 'paused') resumeGame(false);
  }
}
function onCheatKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const k = typeof e.key === 'string' ? e.key.toUpperCase() : '';
  if (k.length !== 1 || k < 'A' || k > 'Z') return;
  const now = performance.now();
  if (now - cheat.lastKey > 4000) cheat.buffer = '';
  cheat.lastKey = now;
  const next = cheat.buffer + k;
  if (CHEAT_CODE.startsWith(next)) {
    cheat.buffer = next;
    if (next === CHEAT_CODE) {
      cheat.buffer = '';
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!els.cheatModal.classList.contains('hidden')) closeCheatPanel(); else openCheatPanel();
    } else if (next.length >= 2) {
      // Début du code secret en cours : les commandes du jeu ne réagissent pas.
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    return;
  }
  let suffix = '';
  for (let i = 1; i < next.length; i++) {
    const part = next.slice(i);
    if (CHEAT_CODE.startsWith(part)) { suffix = part; break; }
  }
  cheat.buffer = suffix;
  if (suffix.length >= 2) { e.preventDefault(); e.stopImmediatePropagation(); }
}
window.addEventListener('keydown', onCheatKey, true);
function cheatTap(list) {
  const now = performance.now();
  list.push(now);
  while (list.length && now - list[0] > 5000) list.shift();
  if (list.length >= 7) {
    list.length = 0;
    if (!els.cheatModal.classList.contains('hidden')) closeCheatPanel(); else openCheatPanel();
  }
}

/* ------------------------------------------------------------------ */
/* Menu, pause, start / restart                                        */
/* ------------------------------------------------------------------ */
const MENU_TIPS = [
  "Maintenez Maj en voiture pour enclencher le NOS et flambez l'asphalte.",
  "Frein à main + virage : enchaînez les dérapages, le style rapporte de l'argent.",
  "Au Garage Nova, approchez une voiture et appuyez sur E pour ouvrir l'Atelier.",
  "Les 6 radars Nova récompensent les excès au-dessus de 86 km/h. Repérez-les sur la carte.",
  "La pluie et l'orage rendent la route glissante : levez le pied sous les éclairs.",
  "Cherchez les 12 fragments de Nova : ils apparaissent sur la carte une fois proches.",
  "Sous la pluie, les lampes de la ville s'allument plus tôt et les reflets changent.",
];
let menuTipIndex = 0, menuTipTimer = null;
function startMenuTips() {
  if (menuTipTimer) return;
  menuTipTimer = setInterval(() => {
    if (mode !== 'menu' || document.hidden || !els.menuTip) return;
    menuTipIndex = (menuTipIndex + 1) % MENU_TIPS.length;
    els.menuTip.classList.add('swap');
    setTimeout(() => { if (els.menuTip) { els.menuTip.textContent = MENU_TIPS[menuTipIndex]; els.menuTip.classList.remove('swap'); } }, 220);
  }, 6500);
}
function updateSoundUI() {
  const on = !soundMuted;
  setText(els.soundLabel, `Son : ${on ? 'Activé' : 'Coupé'}`);
  setText(els.soundSub, on ? 'Effets, radio et ambiance' : 'Silence complet');
  setText(els.pauseSoundLabel, `Son : ${on ? 'Activé' : 'Coupé'}`);
  if (els.btnSound) els.btnSound.classList.toggle('off', !on);
  if (els.btnPauseSound) els.btnPauseSound.classList.toggle('off', !on);
}
function toggleSound(click = true) {
  soundMuted = !soundMuted;
  save.muted = soundMuted; writeSave();
  audio.setMuted(soundMuted);
  updateSoundUI();
  if (!soundMuted) { audio.init(); if (click) audio.uiClick(); }
}
function updateFullscreenUI() {
  const on = !!document.fullscreenElement;
  setText(els.fullscreenLabel, on ? 'Plein écran : Activé' : 'Plein écran');
  setText(els.fullscreenSub, on ? 'Appuyez pour quitter' : 'Masquer le navigateur');
  setText(els.pauseFullscreenLabel, on ? 'Plein écran : Activé' : 'Plein écran');
  if (els.btnFullscreen) els.btnFullscreen.classList.toggle('active', on);
  if (els.btnPauseFullscreen) els.btnPauseFullscreen.classList.toggle('active', on);
}
function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      const res = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      if (res && res.catch) res.catch(() => {});
    } else if (document.exitFullscreen) document.exitFullscreen();
  } catch (e) { /* plein écran indisponible */ }
}
let confirmNewOpen = false;
function openNewConfirm() {
  if (!hasProgress) { startGame(true); return; }
  confirmNewOpen = true; els.confirmNew.classList.remove('hidden'); audio.uiClick();
}
function closeNewConfirm() { confirmNewOpen = false; els.confirmNew.classList.add('hidden'); }

function refreshMenuUI() {
  const canContinue = !!hasProgress;
  els.btnContinue.classList.toggle('hidden', !canContinue);
  els.btnNew.classList.toggle('btn-primary', !canContinue);
  els.btnNew.classList.toggle('btn-ghost', canContinue);
  setText(els.newGameTitle, canContinue ? 'Nouvelle partie' : 'Jouer');
  setText(els.newGameSub, canContinue ? 'Efface la sauvegarde actuelle' : "Lancer l'aventure");
  setText(els.continueInfo, `${contractLabel(save.missionIndex)} · ${formatMoney(save.money)}`);
  els.saveInfo.innerHTML = canContinue
    ? `<i></i> Sauvegarde locale · ${contractLabel(save.missionIndex)} · ${formatMoney(save.money)}`
    : '<i></i> Nouvelle partie · 500 $';
  if (els.menuProfile) els.menuProfile.classList.toggle('empty', !hasProgress);
  setText(els.menuProfileTitle, canContinue ? 'Votre aventure' : 'Nouvelle aventure');
  setText(els.menuProfileBadge, canContinue ? 'EN COURS' : 'PRÊT À JOUER');
  setText(els.menuSaveMoney, formatMoney(save.money));
  setText(els.menuSaveContract, save.missionIndex >= 4 ? 'Mode libre' : `${pad2(save.missionIndex + 1)} / 04`);
  setText(els.menuSaveFragments, `${(save.fragments || []).length} / ${FRAG_TOTAL}`);
  setText(els.menuSaveStyle, `${(save.styleBest || 0).toLocaleString('fr-FR')} pts`);
  setText(els.menuSaveRadars, String(save.radarCount || 0));
  setText(els.menuSaveRally, save.rallyBest > 0 ? fmtTime(save.rallyBest) : '—');
  const story = save.missionIndex >= 4 ? 1 : clamp((save.missionIndex + (save.fragments || []).length / FRAG_TOTAL) / 5, 0, 1);
  setWidth(els.menuProgressBar, story * 100);
  setText(els.menuProgressText, canContinue
    ? (save.missionIndex >= 4 ? 'Histoire terminée · mode libre débloqué' : `Histoire : contrat ${pad2(Math.min(4, save.missionIndex + 1))} sur 04`)
    : 'Lancez une partie pour écrire votre légende');
  updateSoundUI(); updateFullscreenUI(); updateCheatUI();
}
function updatePauseStats() {
  setText(els.pauseMoney, moneyText());
  setText(els.pauseMission, missionIndex >= 4 ? 'Libre' : `${pad2(Math.min(4, missionIndex + 1))} / 04`);
  setText(els.pauseMissionSub, CONTRACT_TITLES[Math.min(missionIndex, 4)]);
  setText(els.pauseWanted, wanted.stars > 0 ? '★'.repeat(wanted.stars) + '☆'.repeat(5 - wanted.stars) : 'Aucune');
  setText(els.pauseFragments, `${fragments.size} / ${FRAG_TOTAL}`);
  setWidth(els.pauseFragmentsBar, (fragments.size / FRAG_TOTAL) * 100);
  setText(els.pauseStyle, `${(style.best || 0).toLocaleString('fr-FR')} pts`);
  const winfo = WEATHER_INFO[weather.mode] || WEATHER_INFO.clear;
  setText(els.pauseWeather, `${weather.auto ? 'Auto · ' : ''}${winfo.label}`);
  setText(els.pauseWeatherLabel, weather.auto ? 'Météo : Auto' : `Météo : ${winfo.label}`);
  setText(els.pauseZone, world.zoneName(player.pos.x, player.pos.z));
  const totalMin = Math.floor(world.time * 60);
  setText(els.pauseClock, `${pad2(Math.floor(totalMin / 60) % 24)}:${pad2(totalMin % 60)}`);
  setText(els.pauseVehicle, currentCar ? currentCar.label : 'À pied');
  setText(els.pauseFooterState, `Partie sauvegardée · ${moneyText()}`);
  updateSoundUI(); updateFullscreenUI(); updateCheatUI();
}
function openControlsModal() { els.controlsModal.classList.remove('hidden'); }
function closeControlsModal() { els.controlsModal.classList.add('hidden'); }

function startGame(fresh = false) {
  audio.init();
  if (fresh) {
    money = 500; missionIndex = 0; save.money = 500; save.missionIndex = 0; writeSave(); hasProgress = true;
    fragments.clear(); save.fragments = [];
    for (const f of fragmentObjs) { f.taken = false; f.group.visible = true; }
  }
  hasProgress = true;
  if (fresh) {
    save.styleBest = 0; save.radarCount = 0; save.radarTop = 0;
    style.best = 0; style.total = 0; radarStats.count = 0; radarStats.top = 0; resetStyleCombo(); writeSave();
  }
  rally.active = false; rally.cp = 0; rally.cooldown = 0;
  if (currentCar) exitCar(true);
  cleanupCops(); cleanupMissionEntities(); markers.clear();
  activeMission = null; missionCooldown = 0; missionCooldownAnnounce = true; holdProgress = 0; promptContext = null; hidePrompt(); hideMissionProgress();
  transitionCallback = null; fadeOutActive = false; els.fade.className = '';
  // vehicles
  for (const car of [...cars]) if (car !== missionCar && car !== malikCar && car !== policeParkedCar && !car._scenic) removeCar(car);
  resetCarTo(missionCar, SPOTS.carStart); resetCarTo(malikCar, SPOTS.malikCar); resetCarTo(policeParkedCar, SPOTS.policeCar);
  for (const s of scenicCars) {
    resetCarTo(s.car, s.spot);
    if (fresh) { s.car.tuning = { engine: 0, nitro: 0, grip: 0 }; s.car.nitro = 1; s.car.setPaintColor(s.color); }
  }
  const trng = makeRng(777 + (fresh ? 0 : Math.floor(Math.random() * 997)));
  for (let i = 0; i < 12; i++) spawnTrafficCar(SPAWN.x, SPAWN.z, 55, 150, trng);
  // pedestrians
  for (const ped of [...peds]) {
    if (ped.role !== 'civil') removePed(ped);
    else { ped._wantedHit = false; if (Math.hypot(ped.pos.x - SPAWN.x, ped.pos.z - SPAWN.z) > 145) relocateCivilian(ped, Math.random); }
  }
  for (const p of pickups) { p.active = true; p.group.visible = true; p.respawn = 0; }
  // world & clock
  world.setTime(17.6); gameClock = 0; trafficTimer = 0; minimapTimer = 0;
  weather.setMode('clear', { instant: true, silent: true, auto: true });
  weather._autoTimer = 65 + Math.random() * 35;
  weatherNoticeMode = 'clear'; radars.reset(); updateWeatherUI();
  // player
  player.pos.set(SPAWN.x, world.surfaceHeight(SPAWN.x, SPAWN.z), SPAWN.z);
  player.heading = SPAWN.heading; lookYaw = SPAWN.yaw; lookPitch = 0.14;
  player.vx = 0; player.vz = 0; player.vy = 0; player.jumpY = 0; player.onGround = true; player.speed = 0;
  player.health = player.maxHealth; player.armor = 50; player.weapon = 0; player.lastDamageTime = -100;
  player.throttleInput = 0; player.handbrake = false; player.aim = false;
  ammo = [12, 30, 6, 24]; reserve = [72, 120, 36, 96];
  reload = null; fireCooldown = 0; aimTimer = 0; emptyCooldown = 0; switchCooldown = 0; hitmarkerTimer = 0; zoomCur = 0;
  carCamMode = 0; carCamYawOffset = 0; carCamPitch = 0.14; lookIdle = 0; lastExitToast = -10;
  playerHuman.root.visible = true; playerHuman.setGunVisible(true);
  playerHuman.root.position.set(player.pos.x, player.pos.y, player.pos.z); playerHuman.root.rotation.set(0, player.heading, 0);
  document.body.classList.add('on-foot'); document.body.classList.remove('in-car');
  // screens
  els.pause.classList.add('hidden'); els.controlsModal.classList.add('hidden'); els.confirmNew.classList.add('hidden'); els.cheatModal.classList.add('hidden'); cheat.resumeOnClose = false; confirmNewOpen = false; hideLockHint();
  els.mapModal.classList.add('hidden'); mapPanel.open = false; mapPanel.resumeOnClose = false;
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
  refreshWantedHUD(); updateWeaponHUD(); updateRadioHUD(); updateControlsHint(); updatePauseStats();
  setTimeout(() => { if (mode === 'playing' && !workshop.open) toast('Maj = NOS · T = météo · 1-4 = armes · Atelier au Garage Nova', 'info', 3800); }, 2400);
  audio.setRadioActive(false); audio.updateEngine(0, 0, false, false);
  snapActiveCamera(); updateHUD(0); drawMinimap(0, true);
  requestPointerLockSafe();
  if (!isTouch && pointerLockUnavailable) showLockHint('Glissez avec la souris pour orienter la caméra', 8000);
}

function gotoMenu() {
  if (mode === 'playing' || mode === 'paused') {
    save.money = money; save.missionIndex = missionIndex; writeSave(); hasProgress = true;
  }
  if (currentCar) exitCar(true);
  cleanupCops(); cleanupMissionEntities(); markers.clear();
  activeMission = null; missionCooldown = 0; holdProgress = 0; transitionCallback = null; fadeOutActive = false; transitionTimer = 0;
  clearInputState(); releasePointer(); hidePrompt(); hideLockHint();
  els.pause.classList.add('hidden'); els.controlsModal.classList.add('hidden'); els.confirmNew.classList.add('hidden'); els.cheatModal.classList.add('hidden'); cheat.resumeOnClose = false; confirmNewOpen = false; els.touch.classList.add('hidden');
  els.mapModal.classList.add('hidden'); mapPanel.open = false; mapPanel.resumeOnClose = false;
  els.fade.className = ''; els.hud.classList.add('hidden');
  els.menu.classList.remove('hidden', 'leaving');
  playerLight.intensity = 0;
  playerHuman.root.visible = true; playerHuman.setGunVisible(true);
  document.body.classList.add('on-foot'); document.body.classList.remove('in-car');
  audio.setRadioActive(false); audio.updateEngine(0, 0, false, false);
  mode = 'menu'; menuT = 0;
  refreshMenuUI();
}

function pauseGame() {
  if (mode !== 'playing' || fadeOutActive) return;
  mode = 'paused'; clearInputState(); releasePointer(); hideLockHint();
  els.touch.classList.add('hidden'); els.pause.classList.remove('hidden'); updatePauseStats();
  audio.setRadioActive(false); audio.updateEngine(0, 0, false, false);
}
function resumeGame(reset = false) {
  if (mode !== 'paused') return;
  if (mapPanel.open) { mapPanel.open = false; mapPanel.resumeOnClose = false; els.mapModal.classList.add('hidden'); }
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
els.btnNew.addEventListener('click', () => { audio.init(); audio.uiClick(); if (hasProgress) openNewConfirm(); else startGame(true); });
els.btnConfirmNewYes.addEventListener('click', () => { if (!confirmNewOpen) return; closeNewConfirm(); audio.uiClick(); startGame(true); });
els.btnConfirmNewNo.addEventListener('click', () => { closeNewConfirm(); audio.uiClick(); });
els.confirmNew.addEventListener('pointerdown', (e) => { if (e.target === els.confirmNew) closeNewConfirm(); });
els.btnSound.addEventListener('click', () => { audio.init(); if (!soundMuted) audio.uiClick(); toggleSound(); });
els.btnPauseSound.addEventListener('click', () => { if (!soundMuted) audio.uiClick(); toggleSound(); });
els.btnFullscreen.addEventListener('click', () => { audio.init(); audio.uiClick(); toggleFullscreen(); });
els.btnPauseFullscreen.addEventListener('click', () => { audio.uiClick(); toggleFullscreen(); });
document.addEventListener('fullscreenchange', updateFullscreenUI);
els.btnCheatMaster.addEventListener('click', () => { audio.init(); audio.uiClick(); setCheatMaster(!cheat.enabled); });
for (const item of els.cheatGrid.querySelectorAll('.cheat-item')) item.addEventListener('click', () => { audio.init(); audio.uiClick(); toggleCheatOption(item.dataset.cheat); });
els.btnCheatAllOff.addEventListener('click', () => { audio.uiClick(); if (cheat.enabled) setCheatMaster(false); });
els.btnCheatClose.addEventListener('click', closeCheatPanel);
els.btnCloseCheats.addEventListener('click', closeCheatPanel);
els.cheatModal.addEventListener('pointerdown', (e) => { if (e.target === els.cheatModal) closeCheatPanel(); });
const brandMark = els.menu.querySelector('.brand-mark');
if (brandMark) brandMark.addEventListener('click', () => cheatTap(cheat.tapsBrand));
const pauseBrandTitle = els.pause.querySelector('.pause-brand h2');
if (pauseBrandTitle) pauseBrandTitle.addEventListener('click', () => cheatTap(cheat.tapsPause));
els.btnQuality.addEventListener('click', () => { audio.init(); audio.uiClick(); applyQuality(quality === 'high' ? 'perf' : 'high'); });
els.btnPauseQuality.addEventListener('click', () => { audio.uiClick(); applyQuality(quality === 'high' ? 'perf' : 'high'); });
els.btnPauseWeather.addEventListener('click', () => { audio.uiClick(); cycleWeatherSetting(); });
els.btnControlsMain.addEventListener('click', () => { audio.init(); audio.uiClick(); openControlsModal(); });
els.btnPauseControls.addEventListener('click', () => { audio.uiClick(); openControlsModal(); });
els.btnCloseControls.addEventListener('click', () => { audio.uiClick(); closeControlsModal(); });
els.btnResume.addEventListener('click', () => { audio.uiClick(); resumeGame(false); });
els.btnRestartMission.addEventListener('click', () => { audio.uiClick(); resumeGame(true); });
els.btnHudMap.addEventListener('click', () => { if (mode === 'playing') { audio.uiClick(); openMapPanel(); } });
els.btnHudPause.addEventListener('click', () => { if (mode === 'playing') { audio.uiClick(); pauseGame(); } });
els.btnPauseMap.addEventListener('click', () => { audio.uiClick(); openMapPanel(); });
els.btnMapClose.addEventListener('click', closeMapPanel);
els.btnCloseMap.addEventListener('click', closeMapPanel);
els.mapModal.addEventListener('pointerdown', (e) => { if (e.target === els.mapModal) closeMapPanel(); });
els.btnMenu.addEventListener('click', () => { audio.uiClick(); gotoMenu(); });
els.controlsModal.addEventListener('pointerdown', (e) => { if (e.target === els.controlsModal) closeControlsModal(); });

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
    if (quality === 'high' && avg > 30) {
      applyQuality('perf', false);
      renderScale = 0.85;
      applyRenderSize();
      if (!autoFluidNoted) { autoFluidNoted = true; toast('Mode fluide activé automatiquement.', 'info', 3200); }
    } else if (renderScale > 0.51) {
      renderScale = Math.max(0.5, renderScale - 0.12);
      applyRenderSize();
      govSkipUntil = t + 500;
    }
  } else if (avg < 15) {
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
    if (mode === 'paused' || (workshop.open && mode === 'playing')) {
      // monde figé : on garde la dernière image sans la redessiner
      return;
    } else if (mode === 'playing' && !fadeOutActive) {
      gameClock += dt;
      updateGameplay(dt);
      world.update(dt, player.pos, true);
      weather.update(dt, player.pos, true);
      setVehicleNight(world.night);
      fx.update(dt);
      updateGovernor(rawMs);
    } else {
      gameClock += dt;
      const isMenu = mode === 'menu';
      world.update(dt, isMenu ? menuFocus : player.pos, true);
      weather.update(dt, isMenu ? menuFocus : player.pos, !isMenu);
      setVehicleNight(world.night);
      updateSimulationAI(dt, true);
      fx.update(dt);
      if (isMenu) { player.pos.y = world.surfaceHeight(player.pos.x, player.pos.z); updateMenuCamera(dt); }
      if (mode === 'transition') tickFadeIn(dt);
      else if (fadeOutActive) tickFadeOut(dt);
    }
    updateVisibility(mode === 'menu' ? menuFocus : player.pos);
    // ombres : 1 image sur 2 en mode fluide
    shadowTick++;
    if (useBloom || (shadowTick & 1) === 0) renderer.shadowMap.needsUpdate = true;
    if (useBloom) composer.render(); else renderer.render(scene, camera);
  } catch (err) {
    if (!errLogged) { errLogged = true; console.error('[NOVA] Erreur dans la boucle de jeu :', err); }
  }
}

window.__nova = {
  get mode() { return mode; }, get player() { return player; }, get wanted() { return wanted; },
  get weather() { return weather; }, get radars() { return radars; }, get style() { return style; }, get workshop() { return workshop; },
  get radarStats() { return { ...radarStats }; },
  get missionIndex() { return missionIndex; }, get money() { return money; }, get currentCar() { return currentCar; },
  get activeMission() { return activeMission; }, get cars() { return cars; }, get peds() { return peds; },
  get world() { return world; }, get audio() { return audio; }, get fps() { return fps; }, get missionCar() { return missionCar; },
  get boss() { return boss; }, get renderer() { return renderer; }, get nature() { return world.nature; },
  get fragments() { return [...fragments]; }, get rally() { return rally; }, startRally() { startRally(); },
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
  look(yaw, pitch) { lookYaw = Number(yaw) || 0; if (Number.isFinite(pitch)) lookPitch = clamp(pitch, -0.4, 1.0); snapActiveCamera(); },
  setTime(h) { world.setTime(h); },
  setWeather(mode, instant = true) { weather.setMode(mode, { instant, silent: false }); updateWeatherUI(); },
  cheat: {
    open: openCheatPanel, close: closeCheatPanel,
    enable(on) { setCheatMaster(!!on); },
    toggle(id) { toggleCheatOption(id); },
    active(id) { return cheatActive(id); },
    get state() {
      return { enabled: cheat.enabled, count: cheatCount(), options: { ...cheat.options }, money, moneyLabel: moneyText(), health: player.health, armor: player.armor, ammo: [...ammo], reserve: [...reserve], nitro: currentCar ? +currentCar.nitro.toFixed(3) : null, carHealth: currentCar ? currentCar.health : null, wanted: wanted.stars, reloading: !!reload };
    },
  },
  map: {
    open: openMapPanel, close: closeMapPanel, redraw: drawIslandMap,
    get open() { return mapPanel.open; },
    get state() {
      const m = primaryMarker && markers.markers.includes(primaryMarker) ? primaryMarker : null;
      return { open: mapPanel.open, zone: world.zoneName(player.pos.x, player.pos.z), canvas: [els.mapCanvas.width, els.mapCanvas.height], objective: m ? m.label : null };
    },
  },
  cycleWeather() { cycleWeatherSetting(); },
  openAtelier(car) { const target = car || findWorkshopCar() || cars.find((c) => c !== currentCar && !c.wrecked && c.group.visible); if (target) openAtelier(target); },
  closeAtelier() { closeAtelier(); },
  giveMoney(n) { addMoney(Number(n) || 0); },
  setMission(i) { missionCooldown = 0; setupMission(clamp(Math.round(i) || 0, 0, 4), true); },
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
  bust() { busted(); },
  bench(k = 20) {
    const t0 = performance.now();
    for (let i = 0; i < k; i++) { updateGameplay(1 / 60); world.update(1 / 60, player.pos, true); setVehicleNight(world.night); fx.update(1 / 60); }
    const js = (performance.now() - t0) / k;
    const gl = renderer.getContext();
    const t1 = performance.now();
    for (let i = 0; i < k; i++) { if (useBloom) composer.render(); else renderer.render(scene, camera); }
    gl.finish();
    const gpu = (performance.now() - t1) / k;
    let lightsOn = 0;
    scene.traverse((o) => { if (o.isLight && o.visible) lightsOn++; });
    const inf = renderer.info;
    return { js: +js.toFixed(2), gpu: +gpu.toFixed(2), lightsOn, calls: inf.render.calls, tris: inf.render.triangles, programs: inf.programs.length, buf: [gl.drawingBufferWidth, gl.drawingBufferHeight] };
  },
};

// __BOOT__
audio.setMuted(soundMuted);
if (!document.documentElement.requestFullscreen) {
  els.btnFullscreen.classList.add('hidden');
  els.btnPauseFullscreen.classList.add('hidden');
}
startMenuTips();
buildBaseMap();
buildAtelierUI();
createInitialCars();
createInitialPeds();
createPickups();
applyQuality(quality, false);
world.setTime(17.6);
world.update(0, menuFocus, false);
weather.update(0, menuFocus, false);
setVehicleNight(world.night);
updateWeatherUI();
refreshWantedHUD();
updateWeaponHUD();
updateRadioHUD();
refreshMenuUI();
updateFullscreenUI();
updateCheatUI();
updateControlsHint();
if (isTouch) document.body.classList.add('touch');
requestAnimationFrame((t) => { lastT = t; requestAnimationFrame(loop); });
setText(els.loaderText, 'Ville prête');
setTimeout(() => { els.loader.classList.add('done'); setTimeout(() => els.loader.classList.add('hidden'), 700); }, 350);

