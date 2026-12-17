import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { CAN_RANGE_DEPTH, CAN_RANGE_WIDTH } from './canRange';
import { GALLERY_RANGE_BOOTH } from './galleryRange';
import { CELL_SIZE, MAZE_GRID } from './maze';
import { GameMode } from './types';

export type TimeOfDayPreset = 'morning' | 'noon' | 'sunset' | 'night';

/**
 * Configurable time-of-day durations (in seconds).
 * Adjust these values at any time to make the cycles faster or slower:
 * - `freePlayPhaseSeconds`: Duration of EACH phase in Modo Livre (morning -> noon -> sunset -> night). Default: 180s (3 min).
 * - `robotSunsetToNightSeconds`: Duration of the smooth transition from sunset -> night in Invasão Robótica. Default: 240s (4 min).
 */
export const ATMOSPHERE_TIMING_CONFIG = {
  freePlayPhaseSeconds: 180,
  robotSunsetToNightSeconds: 240,
};

interface AtmosphereKeyframe {
  /** Sun or Moon elevation angle above the horizon in degrees */
  elevationDeg: number;
  /** Azimuth angle around Y in degrees (0 = +Z, 90 = +X, 180 = -Z, 270 = -X) */
  azimuthDeg: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  fogColor: THREE.Color;
  bgColor: THREE.Color;
  envIntensity: number;
  exposure: number;
  turbidity: number;
  rayleigh: number;
  mieCoefficient: number;
  mieDirectionalG: number;
  cloudColor: THREE.Color;
  cloudOpacity: number;
  /** 0 = full day, 1 = full starry night with moon */
  nightFactor: number;
}

const KEYFRAMES: Record<TimeOfDayPreset, AtmosphereKeyframe> = {
  morning: {
    elevationDeg: 25,
    azimuthDeg: 58,
    sunColor: new THREE.Color(0xffe4b8),
    sunIntensity: 1.85,
    hemiSky: new THREE.Color(0x9fd2ff),
    hemiGround: new THREE.Color(0x6d5f4e),
    hemiIntensity: 0.72,
    rimColor: new THREE.Color(0x8ec5f8),
    rimIntensity: 0.36,
    fogColor: new THREE.Color(0xcfe0ee),
    bgColor: new THREE.Color(0x8fc1ea),
    envIntensity: 0.44,
    exposure: 1.04,
    turbidity: 4.2,
    rayleigh: 1.55,
    mieCoefficient: 0.0055,
    mieDirectionalG: 0.82,
    cloudColor: new THREE.Color(0xfff4e4),
    cloudOpacity: 0.56,
    nightFactor: 0.0,
  },
  noon: {
    elevationDeg: 62,
    azimuthDeg: 148,
    sunColor: new THREE.Color(0xfff6e8),
    sunIntensity: 2.1,
    hemiSky: new THREE.Color(0x82c4ff),
    hemiGround: new THREE.Color(0x635a4f),
    hemiIntensity: 0.78,
    rimColor: new THREE.Color(0x9dd0fa),
    rimIntensity: 0.38,
    fogColor: new THREE.Color(0xc8dff0),
    bgColor: new THREE.Color(0x74b5eb),
    envIntensity: 0.54,
    exposure: 1.08,
    turbidity: 2.2,
    rayleigh: 0.95,
    mieCoefficient: 0.0035,
    mieDirectionalG: 0.78,
    cloudColor: new THREE.Color(0xffffff),
    cloudOpacity: 0.6,
    nightFactor: 0.0,
  },
  sunset: {
    elevationDeg: 11,
    azimuthDeg: 252,
    sunColor: new THREE.Color(0xff8b42),
    sunIntensity: 2.25,
    hemiSky: new THREE.Color(0x8b7cb8),
    hemiGround: new THREE.Color(0x5c3b2c),
    hemiIntensity: 0.62,
    rimColor: new THREE.Color(0x5c74b8),
    rimIntensity: 0.44,
    fogColor: new THREE.Color(0xd58d6c),
    bgColor: new THREE.Color(0xc97458),
    envIntensity: 0.3,
    exposure: 1.0,
    turbidity: 9.5,
    rayleigh: 3.1,
    mieCoefficient: 0.012,
    mieDirectionalG: 0.88,
    cloudColor: new THREE.Color(0xffb482),
    cloudOpacity: 0.65,
    nightFactor: 0.14,
  },
  night: {
    elevationDeg: 38,
    azimuthDeg: 215,
    sunColor: new THREE.Color(0x9ac0ff),
    sunIntensity: 0.98,
    hemiSky: new THREE.Color(0x1f345c),
    hemiGround: new THREE.Color(0x151c2b),
    hemiIntensity: 0.5,
    rimColor: new THREE.Color(0x3a588c),
    rimIntensity: 0.3,
    fogColor: new THREE.Color(0x0b1426),
    bgColor: new THREE.Color(0x070d1a),
    envIntensity: 0.16,
    exposure: 0.92,
    turbidity: 1.5,
    rayleigh: 0.35,
    mieCoefficient: 0.002,
    mieDirectionalG: 0.7,
    cloudColor: new THREE.Color(0x284068),
    cloudOpacity: 0.32,
    nightFactor: 1.0,
  },
};

const FREE_PLAY_CYCLE: ReadonlyArray<TimeOfDayPreset> = ['morning', 'noon', 'sunset', 'night'];

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngleDeg(a: number, b: number, t: number): number {
  let diff = ((b - a + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return (a + diff * t + 360) % 360;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** Procedural deep-night starry sky dome with subtle Milky Way glow */
function createStarfieldTexture(): THREE.CanvasTexture {
  const w = 2048;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(202612);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#040814');
  grad.addColorStop(0.35, '#091329');
  grad.addColorStop(0.62, '#101f3d');
  grad.addColorStop(0.85, '#17294a');
  grad.addColorStop(1.0, '#0b1426');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal Milky Way nebula band
  ctx.save();
  ctx.translate(w * 0.5, h * 0.34);
  ctx.rotate(-0.22);
  for (let i = 0; i < 42; i++) {
    const x = (rand() - 0.5) * w * 1.1;
    const y = (rand() - 0.5) * 160;
    const rx = 70 + rand() * 160;
    const ry = 24 + rand() * 55;
    const g = ctx.createRadialGradient(x, y, 4, x, y, rx);
    g.addColorStop(0, 'rgba(130, 165, 225, 0.06)');
    g.addColorStop(1, 'rgba(130, 165, 225, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Crisp stars in upper hemisphere
  for (let i = 0; i < 1600; i++) {
    const x = rand() * w;
    const y = rand() * h * 0.62;
    const r = rand() < 0.88 ? 0.7 + rand() * 0.9 : 1.5 + rand() * 1.4;
    const alpha = 0.25 + rand() * 0.75;
    const tint = rand();
    const col =
      tint < 0.7
        ? `rgba(240, 246, 255, ${alpha})`
        : tint < 0.88
          ? `rgba(195, 222, 255, ${alpha})`
          : `rgba(255, 232, 200, ${alpha})`;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural cratered full moon surface texture */
function createMoonTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(8891);

  ctx.fillStyle = '#e7edf7';
  ctx.fillRect(0, 0, size, size);

  // Soft lunar maria (darker basalt plains)
  for (let i = 0; i < 18; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(148, 160, 178, ${0.22 + rand() * 0.22})`);
    g.addColorStop(1, 'rgba(148, 160, 178, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle craters
  for (let i = 0; i < 55; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 3 + rand() * 11;
    ctx.fillStyle = `rgba(130, 142, 160, ${0.14 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial glow sprite for the moon halo */
function createMoonGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 126);
  g.addColorStop(0.0, 'rgba(220, 236, 255, 0.72)');
  g.addColorStop(0.28, 'rgba(165, 200, 255, 0.28)');
  g.addColorStop(0.65, 'rgba(110, 155, 235, 0.08)');
  g.addColorStop(1.0, 'rgba(110, 155, 235, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft translucent cloud layer texture (transparent background so it layers over physical Sky & Night dome) */
function createCloudLayerTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(44109);

  ctx.clearRect(0, 0, w, h);

  const drawCloudPuff = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    for (const ox of [-w, 0, w]) {
      const px = cx + ox;
      if (px + rx < 0 || px - rx > w) continue;
      ctx.save();
      ctx.translate(px, cy);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      g.addColorStop(0.55, `rgba(250, 252, 255, ${alpha * 0.45})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  // Build organic multi-puff cloud clusters in the upper sky band (y = 55..220)
  for (let cl = 0; cl < 22; cl++) {
    const baseX = rand() * w;
    const baseY = 62 + rand() * 145;
    const puffs = 4 + Math.floor(rand() * 4);
    for (let p = 0; p < puffs; p++) {
      const px = baseX + (rand() - 0.5) * 95;
      const py = baseY + (rand() - 0.5) * 24;
      const rx = 32 + rand() * 58;
      const ry = 10 + rand() * 18;
      drawCloudPuff(px, py, rx, ry, 0.22 + rand() * 0.22);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export class AtmosphereController {
  private readonly scene: THREE.Scene;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly isSoftwareGl: boolean;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;

  private readonly skyRoot: THREE.Group;
  private readonly physicalSky: Sky;
  private readonly starDome: THREE.Mesh;
  private readonly starMat: THREE.MeshBasicMaterial;
  private readonly cloudDome: THREE.Mesh;
  private readonly cloudMat: THREE.MeshBasicMaterial;
  private readonly moonGroup: THREE.Group;
  private readonly moonMat: THREE.MeshBasicMaterial;
  private readonly moonGlowMat: THREE.SpriteMaterial;

  private readonly disposables: Array<{ dispose: () => void }> = [];

  private currentMode: GameMode = 'time_attack';
  private arenaCenter = new THREE.Vector3();
  private cycleElapsed = 0;
  private updateThrottle = 0;
  private debugOverride: TimeOfDayPreset | null = null;
  private fogDensity = 0.014;

  // Reusable scratch objects to avoid per-frame allocations
  private readonly tmpSunDir = new THREE.Vector3();
  private readonly tmpColorA = new THREE.Color();
  private readonly tmpColorB = new THREE.Color();
  private readonly tmpFogColor = new THREE.Color();
  private readonly tmpBgColor = new THREE.Color();
  private readonly tmpCloudColor = new THREE.Color();

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, isSoftwareGl: boolean) {
    this.scene = scene;
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;

    const mazeCenter = (MAZE_GRID.length * CELL_SIZE) / 2;
    this.arenaCenter.set(mazeCenter, 0, mazeCenter);

    // 1. Lights (upgraded 2048x2048 shadow map on hardware GPU)
    this.hemiLight = new THREE.HemisphereLight(0x9fd2ff, 0x6d5f4e, 0.72);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe4b8, 1.85);
    this.sunLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      // 1024x1024 with tight frustum (d = 35) keeps crisp shadows at 4x lower GPU cost than 2048x2048
      this.sunLight.shadow.mapSize.width = 1024;
      this.sunLight.shadow.mapSize.height = 1024;
      const d = 35;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 4;
      this.sunLight.shadow.camera.far = 135;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.032;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x8ec5f8, 0.36);
    this.scene.add(this.rimLight);

    // 2. Unified Sky System (Physical Sky + Night Starfield + 3D Moon + Soft Clouds)
    this.skyRoot = new THREE.Group();
    this.scene.add(this.skyRoot);

    this.physicalSky = new Sky();
    this.physicalSky.scale.setScalar(460);
    this.skyRoot.add(this.physicalSky);

    const starTex = createStarfieldTexture();
    const starGeo = new THREE.SphereGeometry(320, 32, 20);
    this.starMat = new THREE.MeshBasicMaterial({
      map: starTex,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.starDome = new THREE.Mesh(starGeo, this.starMat);
    this.skyRoot.add(this.starDome);

    const cloudTex = createCloudLayerTexture();
    const cloudGeo = new THREE.SphereGeometry(290, 24, 16);
    this.cloudMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      color: 0xffffff,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      fog: false,
    });
    this.cloudDome = new THREE.Mesh(cloudGeo, this.cloudMat);
    this.skyRoot.add(this.cloudDome);

    // 3D Moon + Halo
    this.moonGroup = new THREE.Group();
    const moonTex = createMoonTexture();
    const moonGeo = new THREE.SphereGeometry(12.5, 24, 18);
    this.moonMat = new THREE.MeshBasicMaterial({
      map: moonTex,
      color: 0xf4f8ff,
      transparent: true,
      opacity: 0,
      fog: false,
    });
    const moonMesh = new THREE.Mesh(moonGeo, this.moonMat);
    this.moonGroup.add(moonMesh);

    const moonGlowTex = createMoonGlowTexture();
    this.moonGlowMat = new THREE.SpriteMaterial({
      map: moonGlowTex,
      color: 0xaaccff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const moonHalo = new THREE.Sprite(this.moonGlowMat);
    moonHalo.scale.set(76, 76, 1);
    this.moonGroup.add(moonHalo);
    this.moonGroup.visible = false;
    this.skyRoot.add(this.moonGroup);

    this.disposables.push(
      starTex,
      starGeo,
      this.starMat,
      cloudTex,
      cloudGeo,
      this.cloudMat,
      moonTex,
      moonGeo,
      this.moonMat,
      moonGlowTex,
      this.moonGlowMat,
    );

    this.configureForMode('time_attack', true);
  }

  /** Configures atmosphere center, shadow frustum, fog density, and starting time-of-day for a mode. */
  public configureForMode(mode: GameMode, resetClock = true) {
    this.currentMode = mode;
    if (resetClock) {
      this.cycleElapsed = 0;
    }

    const mazeCenter = (MAZE_GRID.length * CELL_SIZE) / 2;
    if (mode === 'can_range') {
      this.arenaCenter.set(CAN_RANGE_WIDTH * 0.5, 0, CAN_RANGE_DEPTH * 0.5);
      this.fogDensity = 0.0034;
      this.updateShadowFrustum(78);
    } else if (mode === 'gallery_range') {
      const b = GALLERY_RANGE_BOOTH;
      this.arenaCenter.set((b.minX + b.maxX) * 0.5, 0, 24);
      this.fogDensity = 0.004;
      this.updateShadowFrustum(46);
    } else {
      this.arenaCenter.set(mazeCenter, 0, mazeCenter);
      this.fogDensity = mode === 'time_attack' ? 0.0115 : 0.0105;
      this.updateShadowFrustum(35);
    }

    this.skyRoot.position.set(this.arenaCenter.x, 12, this.arenaCenter.z);
    this.applyCurrentState();
  }

  /** Optional override for testing/previewing a specific preset (`null` returns to mode schedule). */
  public setDebugOverride(preset: TimeOfDayPreset | null) {
    this.debugOverride = preset;
    this.applyCurrentState();
  }

  /** Advances dynamic time-of-day cycles (when actively playing) and subtle cloud drift. */
  public update(dt: number, advanceCycle: boolean) {
    // Gentle continuous cloud drift even in menus/countdown
    this.cloudDome.rotation.y += dt * 0.0035;
    this.starDome.rotation.y += dt * 0.0006;

    if (advanceCycle && !this.debugOverride) {
      if (this.currentMode === 'free_play' || this.currentMode === 'robot_invasion') {
        this.cycleElapsed += dt;
        // Throttle uniform/light updates to 10Hz (imperceptible on a 3-4 min cycle, saves per-frame CPU/GPU overhead)
        this.updateThrottle += dt;
        if (this.updateThrottle >= 0.1) {
          this.updateThrottle = 0;
          this.applyCurrentState();
        }
      }
    }
  }

  private updateShadowFrustum(halfExtent: number) {
    if (this.isSoftwareGl) return;
    const cam = this.sunLight.shadow.camera;
    if (cam.right !== halfExtent) {
      cam.left = -halfExtent;
      cam.right = halfExtent;
      cam.top = halfExtent;
      cam.bottom = -halfExtent;
      cam.far = Math.max(140, halfExtent * 2.8);
      cam.updateProjectionMatrix();
    }
  }

  private applyCurrentState() {
    if (this.debugOverride) {
      this.applyBlended(KEYFRAMES[this.debugOverride], KEYFRAMES[this.debugOverride], 0);
      return;
    }

    if (this.currentMode === 'time_attack') {
      // Modo Tempo: fixed Morning
      this.applyBlended(KEYFRAMES.morning, KEYFRAMES.morning, 0);
      return;
    }

    if (this.currentMode === 'can_range' || this.currentMode === 'gallery_range') {
      // Shooting Ranges: fixed Noon
      this.applyBlended(KEYFRAMES.noon, KEYFRAMES.noon, 0);
      return;
    }

    if (this.currentMode === 'robot_invasion') {
      // Invasão Robótica: starts at Sunset -> smooth 4-minute transition to Night -> stays Night
      const dur = Math.max(1, ATMOSPHERE_TIMING_CONFIG.robotSunsetToNightSeconds);
      const rawT = Math.max(0, Math.min(1, this.cycleElapsed / dur));
      const t = smoothstep(rawT);
      this.applyBlended(KEYFRAMES.sunset, KEYFRAMES.night, t);
      return;
    }

    // Modo Livre ('free_play'): full dynamic cycle morning -> noon -> sunset -> night -> morning
    // Each phase lasts `freePlayPhaseSeconds` (default 180s = 3 min):
    // holds gently for the first 60% of the phase, then smoothly transitions over the remaining 40%
    const phaseDur = Math.max(1, ATMOSPHERE_TIMING_CONFIG.freePlayPhaseSeconds);
    const totalDur = phaseDur * FREE_PLAY_CYCLE.length;
    const wrapped = ((this.cycleElapsed % totalDur) + totalDur) % totalDur;
    const phaseIdx = Math.floor(wrapped / phaseDur) % FREE_PLAY_CYCLE.length;
    const nextIdx = (phaseIdx + 1) % FREE_PLAY_CYCLE.length;
    const localProgress = (wrapped - phaseIdx * phaseDur) / phaseDur; // 0..1

    const holdFrac = 0.6;
    const blendT = localProgress <= holdFrac ? 0 : smoothstep((localProgress - holdFrac) / (1 - holdFrac));
    this.applyBlended(KEYFRAMES[FREE_PLAY_CYCLE[phaseIdx]], KEYFRAMES[FREE_PLAY_CYCLE[nextIdx]], blendT);
  }

  private applyBlended(a: AtmosphereKeyframe, b: AtmosphereKeyframe, t: number) {
    const elevDeg = lerp(a.elevationDeg, b.elevationDeg, t);
    const azimDeg = lerpAngleDeg(a.azimuthDeg, b.azimuthDeg, t);
    const nightFactor = lerp(a.nightFactor, b.nightFactor, t);

    // Direction vector pointing FROM arena center TOWARD the sun/moon
    const phi = THREE.MathUtils.degToRad(90 - elevDeg);
    const theta = THREE.MathUtils.degToRad(azimDeg);
    this.tmpSunDir.setFromSphericalCoords(1, phi, theta);

    // 1. Key Light (Sun or Moon) + shadows
    const lightDist = 66;
    this.sunLight.position.set(
      this.arenaCenter.x + this.tmpSunDir.x * lightDist,
      Math.max(8, this.tmpSunDir.y * lightDist),
      this.arenaCenter.z + this.tmpSunDir.z * lightDist,
    );
    this.sunLight.target.position.copy(this.arenaCenter);
    this.sunLight.target.updateMatrixWorld();

    this.sunLight.color.copy(a.sunColor).lerp(b.sunColor, t);
    this.sunLight.intensity = lerp(a.sunIntensity, b.sunIntensity, t);

    // 2. Hemisphere fill light
    this.hemiLight.color.copy(a.hemiSky).lerp(b.hemiSky, t);
    this.hemiLight.groundColor.copy(a.hemiGround).lerp(b.hemiGround, t);
    this.hemiLight.intensity = lerp(a.hemiIntensity, b.hemiIntensity, t);

    // 3. Opposite-side subtle rim light
    this.rimLight.position.set(
      this.arenaCenter.x - this.tmpSunDir.x * 48,
      24,
      this.arenaCenter.z - this.tmpSunDir.z * 48,
    );
    this.rimLight.color.copy(a.rimColor).lerp(b.rimColor, t);
    this.rimLight.intensity = lerp(a.rimIntensity, b.rimIntensity, t);

    // 4. IBL environment intensity & exposure
    this.scene.environmentIntensity = lerp(a.envIntensity, b.envIntensity, t);
    this.renderer.toneMappingExposure = lerp(a.exposure, b.exposure, t);

    // 5. Fog & scene background
    this.tmpFogColor.copy(a.fogColor).lerp(b.fogColor, t);
    this.tmpBgColor.copy(a.bgColor).lerp(b.bgColor, t);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.tmpBgColor);
    } else {
      this.scene.background = this.tmpBgColor.clone();
    }
    const existingFog = this.scene.fog;
    if (existingFog instanceof THREE.FogExp2) {
      existingFog.color.copy(this.tmpFogColor);
      existingFog.density = this.fogDensity;
    } else {
      this.scene.fog = new THREE.FogExp2(this.tmpFogColor.getHex(), this.fogDensity);
    }

    // 6. Physical Sky shader uniforms
    const uniforms = this.physicalSky.material.uniforms;
    uniforms['turbidity'].value = lerp(a.turbidity, b.turbidity, t);
    uniforms['rayleigh'].value = lerp(a.rayleigh, b.rayleigh, t);
    uniforms['mieCoefficient'].value = lerp(a.mieCoefficient, b.mieCoefficient, t);
    uniforms['mieDirectionalG'].value = lerp(a.mieDirectionalG, b.mieDirectionalG, t);
    uniforms['sunPosition'].value.copy(this.tmpSunDir);
    this.physicalSky.visible = nightFactor < 0.99;

    // 7. Night Starfield Dome & 3D Moon
    this.starMat.opacity = smoothstep((nightFactor - 0.12) / 0.88);
    this.starDome.visible = this.starMat.opacity > 0.01;

    const moonAlpha = smoothstep((nightFactor - 0.28) / 0.62);
    this.moonGroup.visible = moonAlpha > 0.01;
    if (this.moonGroup.visible) {
      this.moonGroup.position.copy(this.tmpSunDir).multiplyScalar(260);
      this.moonGroup.lookAt(this.arenaCenter);
      this.moonMat.opacity = moonAlpha;
      this.moonGlowMat.opacity = moonAlpha * 0.85;
    }

    // 8. Soft drifting cloud layer
    this.tmpCloudColor.copy(a.cloudColor).lerp(b.cloudColor, t);
    this.cloudMat.color.copy(this.tmpCloudColor);
    this.cloudMat.opacity = lerp(a.cloudOpacity, b.cloudOpacity, t);

    // Keep tmpColorA/B referenced for future extensions
    void this.tmpColorA;
    void this.tmpColorB;
  }

  public dispose() {
    this.scene.remove(this.skyRoot, this.hemiLight, this.sunLight, this.sunLight.target, this.rimLight);
    this.physicalSky.geometry.dispose();
    (this.physicalSky.material as THREE.Material).dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}
