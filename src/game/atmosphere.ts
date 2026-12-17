import * as THREE from 'three';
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
  /** Sky shader linear colors (zenith -> mid -> horizon) */
  skyZenith: THREE.Color;
  skyMid: THREE.Color;
  skyHorizon: THREE.Color;
  sunGlowColor: THREE.Color;
  sunGlowStrength: number;
  cloudColor: THREE.Color;
  cloudOpacity: number;
  /** 0 = full day, 1 = full starry night with moon */
  nightFactor: number;
}

const KEYFRAMES: Record<TimeOfDayPreset, AtmosphereKeyframe> = {
  morning: {
    elevationDeg: 25,
    azimuthDeg: 58,
    sunColor: new THREE.Color(0xffe6bd),
    sunIntensity: 1.85,
    hemiSky: new THREE.Color(0xa6d6ff),
    hemiGround: new THREE.Color(0x6d5f4e),
    hemiIntensity: 0.72,
    rimColor: new THREE.Color(0x8ec5f8),
    rimIntensity: 0.36,
    fogColor: new THREE.Color(0xd2e3f0),
    bgColor: new THREE.Color(0x9bc9ec),
    envIntensity: 0.44,
    exposure: 1.04,
    skyZenith: new THREE.Color(0x2b6eb8),
    skyMid: new THREE.Color(0x74b2e3),
    skyHorizon: new THREE.Color(0xf2e1c8),
    sunGlowColor: new THREE.Color(0xffe8bf),
    sunGlowStrength: 0.72,
    cloudColor: new THREE.Color(0xfff6ea),
    cloudOpacity: 0.48,
    nightFactor: 0.0,
  },
  noon: {
    elevationDeg: 62,
    azimuthDeg: 148,
    sunColor: new THREE.Color(0xfff7eb),
    sunIntensity: 2.1,
    hemiSky: new THREE.Color(0x86c7ff),
    hemiGround: new THREE.Color(0x635a4f),
    hemiIntensity: 0.78,
    rimColor: new THREE.Color(0x9dd0fa),
    rimIntensity: 0.38,
    fogColor: new THREE.Color(0xcce2f2),
    bgColor: new THREE.Color(0x7bb9ee),
    envIntensity: 0.54,
    exposure: 1.08,
    skyZenith: new THREE.Color(0x1f64ba),
    skyMid: new THREE.Color(0x5fa4e0),
    skyHorizon: new THREE.Color(0xcce4f5),
    sunGlowColor: new THREE.Color(0xfffbe8),
    sunGlowStrength: 0.55,
    cloudColor: new THREE.Color(0xffffff),
    cloudOpacity: 0.52,
    nightFactor: 0.0,
  },
  sunset: {
    elevationDeg: 11,
    azimuthDeg: 252,
    sunColor: new THREE.Color(0xff9b54),
    sunIntensity: 2.2,
    hemiSky: new THREE.Color(0x9398c8),
    hemiGround: new THREE.Color(0x5c3e30),
    hemiIntensity: 0.64,
    rimColor: new THREE.Color(0x6c86c4),
    rimIntensity: 0.42,
    fogColor: new THREE.Color(0xdca98c),
    bgColor: new THREE.Color(0xd59e7d),
    envIntensity: 0.32,
    exposure: 1.02,
    // Natural realistic golden-hour sunset: cool blue-indigo zenith -> soft lavender/slate mid -> warm golden peach horizon
    skyZenith: new THREE.Color(0x2d4878),
    skyMid: new THREE.Color(0x7e83a6),
    skyHorizon: new THREE.Color(0xf4b27a),
    sunGlowColor: new THREE.Color(0xffcc88),
    sunGlowStrength: 0.95,
    cloudColor: new THREE.Color(0xffcfa6),
    cloudOpacity: 0.54,
    nightFactor: 0.12,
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
    skyZenith: new THREE.Color(0x040814),
    skyMid: new THREE.Color(0x0a162e),
    skyHorizon: new THREE.Color(0x16294a),
    sunGlowColor: new THREE.Color(0x7aa4e0),
    sunGlowStrength: 0.2,
    cloudColor: new THREE.Color(0x283f66),
    cloudOpacity: 0.28,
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

/**
 * Static 1024x512 RGB mask texture packed ONCE at startup (zero per-frame canvas redraws or GPU uploads!):
 * - Red channel: soft multi-puff daytime/sunset clouds
 * - Green channel: crisp night stars + subtle Milky Way haze
 */
function createSkyDetailMaskTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(44109);

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  // Use 'lighter' additive blending so Red (clouds) and Green (stars) stay cleanly separated
  ctx.globalCompositeOperation = 'lighter';

  // 1. Red channel: soft natural wispy cloud bands in upper sky (y = 35..220)
  const drawCloudPuff = (cx: number, cy: number, rx: number, ry: number, intensity: number) => {
    for (const ox of [-w, 0, w]) {
      const px = cx + ox;
      if (px + rx < 0 || px - rx > w) continue;
      ctx.save();
      ctx.translate(px, cy);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      g.addColorStop(0, `rgba(255, 0, 0, ${intensity})`);
      g.addColorStop(0.55, `rgba(255, 0, 0, ${intensity * 0.42})`);
      g.addColorStop(1, 'rgba(255, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  for (let cl = 0; cl < 24; cl++) {
    const baseX = rand() * w;
    const baseY = 48 + rand() * 155;
    const puffs = 4 + Math.floor(rand() * 4);
    for (let p = 0; p < puffs; p++) {
      const px = baseX + (rand() - 0.5) * 105;
      const py = baseY + (rand() - 0.5) * 24;
      const rx = 34 + rand() * 62;
      const ry = 9 + rand() * 17;
      drawCloudPuff(px, py, rx, ry, 0.22 + rand() * 0.22);
    }
  }

  // 2. Green channel: crisp stars + faint Milky Way band in upper hemisphere
  const starRand = seededRand(202612);
  ctx.save();
  ctx.translate(w * 0.5, h * 0.28);
  ctx.rotate(-0.2);
  for (let i = 0; i < 28; i++) {
    const x = (starRand() - 0.5) * w * 1.1;
    const y = (starRand() - 0.5) * 85;
    const rx = 45 + starRand() * 90;
    const ry = 15 + starRand() * 32;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, 'rgba(0, 255, 0, 0.07)');
    g.addColorStop(1, 'rgba(0, 255, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  for (let i = 0; i < 950; i++) {
    const x = starRand() * w;
    const y = starRand() * h * 0.49;
    const r = starRand() < 0.86 ? 0.55 + starRand() * 0.65 : 1.1 + starRand() * 0.9;
    const a = 0.35 + starRand() * 0.65;
    ctx.fillStyle = `rgba(0, 255, 0, ${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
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

const SKY_VERT_SHADER = /* glsl */ `
  varying vec3 vDir;
  varying vec2 vUv;
  void main() {
    vDir = normalize(position);
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Ultra-fast single-pass opaque atmospheric sky shader (~15 ALU ops + 1 static mask fetch):
 * - Color-accurate linear gradient (zenith -> mid -> horizon, zero double-gamma!)
 * - Razor-sharp Sun disc + soft Mie atmospheric glow aligned with real directional shadows
 * - Slowly drifting tinted clouds (Red channel) + crisp night stars (Green channel)
 */
const SKY_FRAG_SHADER = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform vec3 uSunGlowColor;
  uniform float uSunGlowStrength;
  uniform float uSunDiscAlpha;
  uniform vec3 uCloudColor;
  uniform float uCloudOpacity;
  uniform float uCloudOffset;
  uniform float uStarOpacity;
  uniform sampler2D uMaskTex;

  varying vec3 vDir;
  varying vec2 vUv;

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, 0.0, 1.0);

    // Smooth atmospheric vertical gradient (horizon -> mid -> zenith)
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
    col = mix(col, uZenith, smoothstep(0.18, 0.78, h));

    // Soft directional Mie glow + crisp sun disc aligned with shadows
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float wideGlow = pow(sunDot, 5.0) * 0.42 * uSunGlowStrength;
    float tightGlow = pow(sunDot, 48.0) * 0.75 * uSunGlowStrength;
    float sunDisc = smoothstep(0.9990, 0.99965, sunDot) * 2.4 * uSunDiscAlpha;
    col += uSunGlowColor * (wideGlow + tightGlow) + vec3(1.0, 0.98, 0.92) * sunDisc;

    // Sample packed static mask: R = drifting clouds, G = stars
    float cloudMask = texture2D(uMaskTex, vec2(fract(vUv.x + uCloudOffset), vUv.y)).r;
    float starMask = texture2D(uMaskTex, vUv).g;

    // Stars (dimmed behind clouds and near horizon)
    float starVis = starMask * uStarOpacity * smoothstep(0.03, 0.22, h) * (1.0 - cloudMask * 0.75);
    col += vec3(0.86, 0.92, 1.0) * starVis;

    // Softly tinted clouds (fading smoothly near horizon)
    float cloudAmt = clamp(cloudMask * uCloudOpacity * smoothstep(0.02, 0.16, h), 0.0, 0.92);
    vec3 litCloud = uCloudColor + uSunGlowColor * (pow(sunDot, 8.0) * 0.35 * uSunGlowStrength);
    col = mix(col, litCloud, cloudAmt);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class AtmosphereController {
  private readonly scene: THREE.Scene;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly isSoftwareGl: boolean;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;

  private readonly skyRoot: THREE.Group;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly skyDome: THREE.Mesh;

  private readonly moonGroup: THREE.Group;
  private readonly moonMat: THREE.MeshBasicMaterial;
  private readonly moonGlowMat: THREE.SpriteMaterial;

  private readonly disposables: Array<{ dispose: () => void }> = [];

  private currentMode: GameMode = 'time_attack';
  private arenaCenter = new THREE.Vector3();
  private cycleElapsed = 0;
  private updateThrottle = 0;
  private cloudOffset = 0;
  private debugOverride: TimeOfDayPreset | null = null;
  private fogDensity = 0.0115;

  private readonly tmpSunDir = new THREE.Vector3();
  private readonly tmpFogColor = new THREE.Color();
  private readonly tmpBgColor = new THREE.Color();

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, isSoftwareGl: boolean) {
    this.scene = scene;
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;

    const mazeCenter = (MAZE_GRID.length * CELL_SIZE) / 2;
    this.arenaCenter.set(mazeCenter, 0, mazeCenter);

    // 1. Lights (1024x1024 tight frustum for crisp shadows at high FPS)
    this.hemiLight = new THREE.HemisphereLight(0xa6d6ff, 0x6d5f4e, 0.72);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe6bd, 1.85);
    this.sunLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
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

    // 2. Single-pass opaque GLSL Skydome (zero CPU redraws, zero GPU stalls, zero transparent overdraw!)
    this.skyRoot = new THREE.Group();
    this.scene.add(this.skyRoot);

    const maskTex = createSkyDetailMaskTexture();
    const skyGeo = new THREE.SphereGeometry(320, 24, 14);
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT_SHADER,
      fragmentShader: SKY_FRAG_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: new THREE.Color() },
        uMid: { value: new THREE.Color() },
        uHorizon: { value: new THREE.Color() },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSunGlowColor: { value: new THREE.Color() },
        uSunGlowStrength: { value: 0.7 },
        uSunDiscAlpha: { value: 1.0 },
        uCloudColor: { value: new THREE.Color() },
        uCloudOpacity: { value: 0.5 },
        uCloudOffset: { value: 0.0 },
        uStarOpacity: { value: 0.0 },
        uMaskTex: { value: maskTex },
      },
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyRoot.add(this.skyDome);

    // 3D Moon + Halo (visible only during Night/dusk)
    this.moonGroup = new THREE.Group();
    const moonTex = createMoonTexture();
    const moonGeo = new THREE.SphereGeometry(12.5, 22, 16);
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
    moonHalo.scale.set(74, 74, 1);
    this.moonGroup.add(moonHalo);
    this.moonGroup.visible = false;
    this.skyRoot.add(this.moonGroup);

    this.disposables.push(
      maskTex,
      skyGeo,
      this.skyMat,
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
      this.updateThrottle = 0;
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

  /** Advances gentle cloud UV drift and dynamic time-of-day cycles (throttled to 10Hz). */
  public update(dt: number, advanceCycle: boolean) {
    this.cloudOffset = (this.cloudOffset + dt * 0.0018) % 1.0;
    this.skyMat.uniforms['uCloudOffset'].value = this.cloudOffset;

    if (!advanceCycle || this.debugOverride) return;

    if (this.currentMode === 'free_play' || this.currentMode === 'robot_invasion') {
      if (
        this.currentMode === 'robot_invasion' &&
        this.cycleElapsed >= ATMOSPHERE_TIMING_CONFIG.robotSunsetToNightSeconds
      ) {
        return;
      }

      this.cycleElapsed += dt;
      this.updateThrottle += dt;
      if (this.updateThrottle >= 0.1) {
        this.updateThrottle = 0;
        this.applyCurrentState();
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
      cam.far = Math.max(135, halfExtent * 2.8);
      cam.updateProjectionMatrix();
    }
  }

  private applyCurrentState() {
    if (this.debugOverride) {
      this.applyBlended(KEYFRAMES[this.debugOverride], KEYFRAMES[this.debugOverride], 0);
      return;
    }

    if (this.currentMode === 'time_attack') {
      this.applyBlended(KEYFRAMES.morning, KEYFRAMES.morning, 0);
      return;
    }

    if (this.currentMode === 'can_range' || this.currentMode === 'gallery_range') {
      this.applyBlended(KEYFRAMES.noon, KEYFRAMES.noon, 0);
      return;
    }

    if (this.currentMode === 'robot_invasion') {
      const dur = Math.max(1, ATMOSPHERE_TIMING_CONFIG.robotSunsetToNightSeconds);
      const rawT = Math.max(0, Math.min(1, this.cycleElapsed / dur));
      const t = smoothstep(rawT);
      this.applyBlended(KEYFRAMES.sunset, KEYFRAMES.night, t);
      return;
    }

    // Modo Livre ('free_play'): morning -> noon -> sunset -> night -> morning (3 min per phase by default)
    const phaseDur = Math.max(1, ATMOSPHERE_TIMING_CONFIG.freePlayPhaseSeconds);
    const totalDur = phaseDur * FREE_PLAY_CYCLE.length;
    const wrapped = ((this.cycleElapsed % totalDur) + totalDur) % totalDur;
    const phaseIdx = Math.floor(wrapped / phaseDur) % FREE_PLAY_CYCLE.length;
    const nextIdx = (phaseIdx + 1) % FREE_PLAY_CYCLE.length;
    const localProgress = (wrapped - phaseIdx * phaseDur) / phaseDur;

    const holdFrac = 0.6;
    const blendT = localProgress <= holdFrac ? 0 : smoothstep((localProgress - holdFrac) / (1 - holdFrac));
    this.applyBlended(KEYFRAMES[FREE_PLAY_CYCLE[phaseIdx]], KEYFRAMES[FREE_PLAY_CYCLE[nextIdx]], blendT);
  }

  private applyBlended(a: AtmosphereKeyframe, b: AtmosphereKeyframe, t: number) {
    const elevDeg = lerp(a.elevationDeg, b.elevationDeg, t);
    const azimDeg = lerpAngleDeg(a.azimuthDeg, b.azimuthDeg, t);
    const nightFactor = lerp(a.nightFactor, b.nightFactor, t);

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

    // 6. Update GLSL Sky shader uniforms (pure GPU uniform updates, zero texture upload!)
    const u = this.skyMat.uniforms;
    (u['uZenith'].value as THREE.Color).copy(a.skyZenith).lerp(b.skyZenith, t);
    (u['uMid'].value as THREE.Color).copy(a.skyMid).lerp(b.skyMid, t);
    (u['uHorizon'].value as THREE.Color).copy(a.skyHorizon).lerp(b.skyHorizon, t);
    (u['uSunDir'].value as THREE.Vector3).copy(this.tmpSunDir);
    (u['uSunGlowColor'].value as THREE.Color).copy(a.sunGlowColor).lerp(b.sunGlowColor, t);
    u['uSunGlowStrength'].value = lerp(a.sunGlowStrength, b.sunGlowStrength, t);
    u['uSunDiscAlpha'].value = 1 - smoothstep((nightFactor - 0.16) / 0.5);
    (u['uCloudColor'].value as THREE.Color).copy(a.cloudColor).lerp(b.cloudColor, t);
    u['uCloudOpacity'].value = lerp(a.cloudOpacity, b.cloudOpacity, t);
    u['uStarOpacity'].value = smoothstep((nightFactor - 0.14) / 0.82);

    // 7. 3D Moon + Halo
    const moonAlpha = smoothstep((nightFactor - 0.28) / 0.62);
    this.moonGroup.visible = moonAlpha > 0.01;
    if (this.moonGroup.visible) {
      this.moonGroup.position.copy(this.tmpSunDir).multiplyScalar(260);
      this.moonGroup.lookAt(this.arenaCenter);
      this.moonMat.opacity = moonAlpha;
      this.moonGlowMat.opacity = moonAlpha * 0.85;
    }
  }

  public dispose() {
    this.scene.remove(this.skyRoot, this.hemiLight, this.sunLight, this.sunLight.target, this.rimLight);
    this.disposables.forEach((d) => d.dispose());
  }
}
