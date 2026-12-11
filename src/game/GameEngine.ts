import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { CraftingBenchRig } from './crafting';
import {
  buildMazeGeometry,
  CELL_SIZE,
  cellToWorld,
  CRATE_WORKBENCHES,
  CrateWorkbenchDef,
  isPointInsideWall,
  MAZE_GRID,
  PAPER_SHEET_SPAWNS,
  PICKUP_SPAWNS,
  PLAYER_SPAWN,
  resolveMazeCollision,
  TARGET_SPAWNS,
} from './maze';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  CraftingStage,
  GameHudState,
  GamePhase,
  HudToast,
  MOUTHPIECE_SPECS,
  MouthpieceLevel,
  RadarBlip,
  RadarSnapshot,
  WEAPON_SPECS,
  WeaponLevel,
  WeaponPosture,
} from './types';
import {
  createCollectibleDartDrop,
  createCrumpledDartMesh,
  createFirstPersonHands,
  createFloorPaperSheetMesh,
  createMenuCrateDiorama,
  createPaperDartMesh,
  createPickupDisplay,
  createWeaponMaterials,
  createWeaponModel,
  FirstPersonHands,
  updatePickupComparisonArrow,
  WeaponMaterials,
} from './weapons';

// Pre-allocated math helpers for zero GC in the animation loop
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();
const _reloadHandPos = new THREE.Vector3();
const _reloadHandRot = new THREE.Euler();

interface FloatingTarget {
  id: number;
  group: THREE.Group;
  discMesh: THREE.Mesh;
  discMat: THREE.MeshStandardMaterial;
  baseX: number;
  baseY: number;
  baseZ: number;
  radius: number;
  moveAxis: 'none' | 'x' | 'z';
  moveAmp: number;
  moveSpeed: number;
  phaseOffset: number;
  state: 'alive' | 'hit_spin' | 'destroyed';
  hitTimer: number;
  spinSpeed: number;
}

interface ActivePickup {
  id: string;
  kind: 'weapon' | 'quiver' | 'ammo' | 'mouthpiece';
  weaponLevel?: WeaponLevel;
  mouthpieceLevel?: Exclude<MouthpieceLevel, 0>;
  ammoAmount?: number;
  label: string;
  x: number;
  z: number;
  group: THREE.Group;
  collected: boolean;
}

interface FlyingDart {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  gravity: number;
  drag: number;
  life: number;
  trailTimer: number;
  bounced: boolean;
}

interface CollectibleDropDart {
  mesh: THREE.Group;
  x: number;
  z: number;
  y: number;
  vy: number;
  bounces: number;
  collected: boolean;
}

interface ActivePaperSheet {
  id: string;
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

interface Particle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  gravity: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private onHudChange: (state: GameHudState) => void;
  private onRadarChange: (snapshot: RadarSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private weaponMats: WeaponMaterials;
  private sound = new SoundEngine();

  // Dedicated studio showcase scenes for the Main Menu (Left rotating weapons, Right tumbling 3D dart)
  private menuWeaponScene: THREE.Scene;
  private menuWeaponCam: THREE.PerspectiveCamera;
  private menuWeaponAnchor = new THREE.Group();
  private menuWeaponModels: Record<WeaponLevel, THREE.Group>;
  private menuShowcaseWeapon: WeaponLevel = 1;
  private menuWeaponCycleTimer = 0;

  private menuDartScene: THREE.Scene;
  private menuDartCam: THREE.PerspectiveCamera;
  private menuDartAnchor = new THREE.Group();
  private menuShowcaseTime = 0;

  // First-person weapon rig & crate crafting workbench rig attached to camera
  private weaponPivot = new THREE.Group();
  private currentWeaponGroup: THREE.Group | null = null;
  private hands: FirstPersonHands;
  private reloadDartMesh: THREE.Group;
  private craftingRig: CraftingBenchRig;

  // Dynamic world collections
  private mazeDispose: () => void = () => {};
  private targets: FloatingTarget[] = [];
  private pickups: ActivePickup[] = [];
  private paperSheetsOnFloor: ActivePaperSheet[] = [];
  private flyingDarts: FlyingDart[] = [];
  private collectibleDrops: CollectibleDropDart[] = [];
  private crumpledDarts: THREE.Group[] = [];
  private particles: Particle[] = [];
  private worldDynamicGroup = new THREE.Group();

  // Player state
  private phase: GamePhase = 'menu';
  private playerPos = new THREE.Vector3();
  private playerYaw = PLAYER_SPAWN.yaw;
  private playerPitch = 0;
  private readonly eyeHeight = 1.68;
  private readonly playerRadius = 0.45;
  private playerY = 0;
  private playerVy = 0;
  private isGrounded = true;
  private walkBobTime = 0;
  private lastStepSin = 0;
  private pointerLocked = false;
  private wasPointerLocked = false;
  private lastCursorX: number | null = null;
  private lastCursorY: number | null = null;
  private mouseSensitivity = 1.0;

  // Input flags
  private keys = new Set<string>();
  private rightMouseDown = false;
  private aimToggle = false;

  // Weapon & ammo state machine
  private weaponLevel: WeaponLevel = 1;
  private unlockedWeapons: WeaponLevel[] = [1];
  private hasQuiver = false;
  private mouthpieceLevel: MouthpieceLevel = 0;
  private loadedDarts = 1;
  private reserveDarts = 0;
  private doubleBarrelIndex = 0;
  private posture: WeaponPosture = 'idle';
  private aimProgress = 0;
  private reloadTimer = 0;
  private reloadDuration = 0.82;
  private reloadDartsTarget = 1;
  private reloadSoundStep = 0;
  private recoilKick = 0;
  private swayTime = 0;
  private menuDioramaGroup: THREE.Group;

  // Paper crafting inventory & wooden crate bench state (persists saved strips across exits!)
  private paperSheets = 0;
  private paperStrips = 0;
  private activeCrate: CrateWorkbenchDef | null = null;
  private craftingStage: CraftingStage = 'idle';
  private craftingTimer = 0;
  private craftingDuration = 1.0;
  private craftingExitTimestamp = 0;
  private ammoPulseId = 0;
  private craftCamPos = new THREE.Vector3();
  private craftCamLookAt = new THREE.Vector3();
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  // Scoring & stats
  private score = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private bullseyes = 0;
  private elapsedSeconds = 0;
  private hitMarker: 'none' | 'hit' | 'bullseye' = 'none';
  private hitMarkerTimer = 0;
  private hintText: string | null = null;
  private hintTimer = 0;
  private toast: HudToast | null = null;
  private toastTimer = 0;
  private toastCounter = 0;
  private nearbyPrompt: string | null = null;
  private nearbyPromptTone: 'default' | 'better' | 'worse' | 'item' | 'crate' = 'default';
  private outOfAmmoDelay = 0;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastFrameTime = performance.now();
  private hudThrottle = 0;
  private radarThrottle = 0;
  private menuOrbitTime = 0;

  constructor(
    container: HTMLElement,
    onHudChange: (state: GameHudState) => void,
    onRadarChange: (snapshot: RadarSnapshot) => void,
  ) {
    this.container = container;
    this.onHudChange = onHudChange;
    this.onRadarChange = onRadarChange;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = false;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & Studio IBL
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9fc7e4);
    this.scene.fog = new THREE.FogExp2(0xb6cde0, 0.0175);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTexture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(75, width / height, 0.03, 190);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Warm sun key light + cool sky hemisphere fill + subtle rim
    const hemiLight = new THREE.HemisphereLight(0xbbe0ff, 0x4f493f, 0.85);
    hemiLight.position.set(0, 40, 0);
    this.scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    sunLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      sunLight.shadow.mapSize.width = 2048;
      sunLight.shadow.mapSize.height = 2048;
      const d = 38;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.camera.near = 5;
      sunLight.shadow.camera.far = 110;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.03;
    }
    const mazeCenter = (MAZE_GRID.length * CELL_SIZE) / 2;
    sunLight.position.set(mazeCenter - 16, 44, mazeCenter - 14);
    sunLight.target.position.set(mazeCenter, 0, mazeCenter);
    this.scene.add(sunLight);
    this.scene.add(sunLight.target);

    const rimLight = new THREE.DirectionalLight(0xa3c9ee, 0.42);
    rimLight.position.set(mazeCenter + 24, 18, mazeCenter + 26);
    this.scene.add(rimLight);

    // Procedural Textures & Materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.weaponMats = createWeaponMaterials(this.textures);

    // --- Setup Main Menu Left 3D Weapon Showcase Scene ---
    this.menuWeaponScene = new THREE.Scene();
    this.menuWeaponScene.environment = envTexture;
    this.menuWeaponCam = new THREE.PerspectiveCamera(36, 1, 0.05, 10);
    this.menuWeaponCam.position.set(0, 0.16, 0.92);
    this.menuWeaponCam.lookAt(0, 0, 0);

    const mwKey = new THREE.DirectionalLight(0xfff4e0, 1.65);
    mwKey.position.set(1.8, 2.4, 2.2);
    const mwRim = new THREE.DirectionalLight(0x7dd3fc, 0.75);
    mwRim.position.set(-2.0, 1.0, -1.5);
    const mwHemi = new THREE.HemisphereLight(0xdbeafe, 0x2a241f, 0.72);
    this.menuWeaponScene.add(mwKey, mwRim, mwHemi, this.menuWeaponAnchor);

    const weaponModels = {} as Record<WeaponLevel, THREE.Group>;
    ([1, 2, 3, 4, 5, 6] as WeaponLevel[]).forEach((lvl) => {
      const m = createWeaponModel(lvl, lvl >= 4, this.weaponMats);
      const spec = WEAPON_SPECS[lvl];
      // Center barrel along Z around origin so it spins cleanly in place
      const wrapper = new THREE.Group();
      m.position.set(0, 0.015, spec.lengthMeters / 2);
      wrapper.add(m);
      wrapper.scale.setScalar(lvl === 6 ? 0.88 : 1.08);
      wrapper.visible = lvl === 1;
      this.menuWeaponAnchor.add(wrapper);
      weaponModels[lvl] = wrapper;
    });
    this.menuWeaponModels = weaponModels;

    // --- Setup Main Menu Right 3D Floating Paper Dart Showcase Scene ---
    this.menuDartScene = new THREE.Scene();
    this.menuDartScene.environment = envTexture;
    this.menuDartCam = new THREE.PerspectiveCamera(34, 1, 0.05, 10);
    this.menuDartCam.position.set(0, 0.06, 0.56);
    this.menuDartCam.lookAt(0, 0, 0);

    const mdKey = new THREE.DirectionalLight(0xfff6e6, 1.7);
    mdKey.position.set(1.5, 2.2, 2.0);
    const mdRim = new THREE.DirectionalLight(0x93c5fd, 0.85);
    mdRim.position.set(-1.6, -0.6, -1.6);
    const mdHemi = new THREE.HemisphereLight(0xe0f2fe, 0x262930, 0.75);
    this.menuDartScene.add(mdKey, mdRim, mdHemi, this.menuDartAnchor);

    const heroDart = createPaperDartMesh(this.weaponMats, 2.65);
    this.menuDartAnchor.add(heroDart);

    // Build static labyrinth geometry
    const maze = buildMazeGeometry(this.textures);
    this.scene.add(maze.group);
    this.mazeDispose = maze.dispose;
    this.scene.add(this.worldDynamicGroup);

    // Foreground wooden crate diorama shown exclusively in the Main Menu scene
    this.menuDioramaGroup = createMenuCrateDiorama(this.textures.crateMap, this.weaponMats);
    const menuSpawn = cellToWorld(PLAYER_SPAWN.col, PLAYER_SPAWN.row);
    this.menuDioramaGroup.position.set(menuSpawn.x + 1.18, 0, menuSpawn.z - 0.86);
    this.menuDioramaGroup.rotation.y = 0.44;
    this.scene.add(this.menuDioramaGroup);

    // Setup first-person weapon rig + sculpted hands + animated reload dart + 3D crafting rig
    this.camera.add(this.weaponPivot);
    this.hands = createFirstPersonHands(this.weaponMats);
    this.weaponPivot.add(this.hands.group);

    this.reloadDartMesh = createPaperDartMesh(this.weaponMats, 1.38);
    this.reloadDartMesh.visible = false;
    this.weaponPivot.add(this.reloadDartMesh);

    this.craftingRig = new CraftingBenchRig(this.weaponMats);
    this.camera.add(this.craftingRig.group);

    this.resetWorldEntities();
    this.rebuildEquippedWeaponMesh();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.emitRadar();
    this.lastFrameTime = performance.now();
    this.tick();
  }

  private getReserveMax(): number {
    return this.hasQuiver ? 10 : 5;
  }

  private rebuildEquippedWeaponMesh() {
    if (this.currentWeaponGroup) {
      this.weaponPivot.remove(this.currentWeaponGroup);
      this.currentWeaponGroup = null;
    }
    const model = createWeaponModel(
      this.weaponLevel,
      this.hasQuiver,
      this.weaponMats,
      this.mouthpieceLevel,
    );
    this.currentWeaponGroup = model;
    this.weaponPivot.add(model);
    this.hands.configureForWeapon(this.weaponLevel);
    this.refreshAllWeaponArrows();
  }

  private refreshAllWeaponArrows() {
    for (const p of this.pickups) {
      if (!p.collected && p.kind === 'weapon' && p.weaponLevel) {
        updatePickupComparisonArrow(p.group, p.weaponLevel, this.weaponLevel, this.weaponMats);
      }
    }
  }

  private clearDynamicWorld() {
    while (this.worldDynamicGroup.children.length > 0) {
      this.worldDynamicGroup.remove(this.worldDynamicGroup.children[0]);
    }
    this.targets.forEach((t) => t.discMat.dispose());
    this.targets = [];
    this.pickups = [];
    this.paperSheetsOnFloor = [];
    this.flyingDarts = [];
    this.collectibleDrops = [];
    this.crumpledDarts = [];
    this.particles.forEach((p) => {
      (p.sprite.material as THREE.SpriteMaterial).dispose();
    });
    this.particles = [];
  }

  private resetWorldEntities() {
    this.clearDynamicWorld();

    const spawn = cellToWorld(PLAYER_SPAWN.col, PLAYER_SPAWN.row);
    this.playerPos.set(spawn.x, this.eyeHeight, spawn.z);
    this.playerYaw = PLAYER_SPAWN.yaw;
    this.playerPitch = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.isGrounded = true;
    this.lastCursorX = null;
    this.lastCursorY = null;

    this.weaponLevel = 1;
    this.unlockedWeapons = [1];
    this.hasQuiver = false;
    this.mouthpieceLevel = 0;
    this.loadedDarts = 1;
    this.reserveDarts = 0;
    this.paperSheets = 0;
    this.paperStrips = 0;
    this.activeCrate = null;
    this.craftingStage = 'idle';
    this.craftingTimer = 0;
    this.craftingRig.group.visible = false;
    this.doubleBarrelIndex = 0;
    this.posture = 'idle';
    this.aimProgress = 0;
    this.rightMouseDown = false;
    this.aimToggle = false;
    this.reloadTimer = 0;
    this.recoilKick = 0;
    this.score = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.bullseyes = 0;
    this.elapsedSeconds = 0;
    this.hitMarker = 'none';
    this.hitMarkerTimer = 0;
    this.hintText = null;
    this.hintTimer = 0;
    this.toast = null;
    this.toastTimer = 0;
    this.nearbyPrompt = null;
    this.nearbyPromptTone = 'default';
    this.outOfAmmoDelay = 0;

    // Spawn floating circular bullseye targets
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c22,
      roughness: 0.78,
      metalness: 0.05,
    });
    const hoverRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    TARGET_SPAWNS.forEach((def, idx) => {
      const pos = cellToWorld(def.col, def.row);
      const group = new THREE.Group();
      group.position.set(pos.x, def.height, pos.z);

      const discMat = new THREE.MeshStandardMaterial({
        map: this.textures.targetMap,
        roughness: 0.55,
        metalness: 0.02,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      });

      const rimGeo = new THREE.CylinderGeometry(def.radius + 0.04, def.radius + 0.04, 0.08, 32);
      rimGeo.rotateX(Math.PI / 2);
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      rimMesh.castShadow = true;
      group.add(rimMesh);

      const faceGeo = new THREE.CircleGeometry(def.radius, 32);
      const frontFace = new THREE.Mesh(faceGeo, discMat);
      frontFace.position.z = 0.043;
      group.add(frontFace);

      const backFace = new THREE.Mesh(faceGeo, discMat);
      backFace.position.z = -0.043;
      backFace.rotation.y = Math.PI;
      group.add(backFace);

      const hoverRing = new THREE.Mesh(
        new THREE.RingGeometry(def.radius * 0.45, def.radius * 0.56, 24),
        hoverRingMat,
      );
      hoverRing.rotation.x = -Math.PI / 2;
      hoverRing.position.y = -def.radius - 0.18;
      group.add(hoverRing);

      this.worldDynamicGroup.add(group);
      this.targets.push({
        id: idx,
        group,
        discMesh: frontFace,
        discMat,
        baseX: pos.x,
        baseY: def.height,
        baseZ: pos.z,
        radius: def.radius,
        moveAxis: def.moveAxis,
        moveAmp: def.moveAmp,
        moveSpeed: def.moveSpeed,
        phaseOffset: idx * 1.17,
        state: 'alive',
        hitTimer: 0,
        spinSpeed: 0,
      });
    });

    // Spawn floor weapons (with green/red comparison arrows), Porta-Dardos, Bocais (mouthpieces), and scarce paper dart bundles
    PICKUP_SPAWNS.forEach((def) => {
      const pos = cellToWorld(def.col, def.row);
      const mesh = createPickupDisplay(
        def.kind,
        def.weaponLevel,
        this.weaponMats,
        this.weaponLevel,
        def.mouthpieceLevel,
      );
      mesh.position.set(pos.x, 0, pos.z);
      this.worldDynamicGroup.add(mesh);

      this.pickups.push({
        id: def.id,
        kind: def.kind,
        weaponLevel: def.weaponLevel,
        mouthpieceLevel: def.mouthpieceLevel,
        ammoAmount: def.ammoAmount,
        label: def.label,
        x: pos.x,
        z: pos.z,
        group: mesh,
        collected: false,
      });
    });

    // Spawn hidden loose white paper sheets on the floor (NOT shown on radar)
    PAPER_SHEET_SPAWNS.forEach((def) => {
      const cell = cellToWorld(def.col, def.row);
      const sx = cell.x + def.ox;
      const sz = cell.z + def.oz;
      const sheetMesh = createFloorPaperSheetMesh(this.weaponMats);
      sheetMesh.position.set(sx, 0, sz);
      sheetMesh.rotation.y = def.rotY;
      this.worldDynamicGroup.add(sheetMesh);

      this.paperSheetsOnFloor.push({
        id: def.id,
        x: sx,
        z: sz,
        mesh: sheetMesh,
        collected: false,
      });
    });

    this.rebuildEquippedWeaponMesh();
  }

  // --- Public UI Controls ---

  public startGame() {
    this.sound.unlock();
    if (this.phase === 'victory' || this.phase === 'out_of_ammo') {
      this.resetWorldEntities();
    }
    this.camera.fov = 75;
    this.camera.updateProjectionMatrix();
    this.phase = 'playing';
    this.lastCursorX = null;
    this.lastCursorY = null;
    this.requestPointerLock();
    this.showToast('Segure Botão Direito (ou F) para levar a zarabatana à boca!', 'cyan');
    this.emitHud();
  }

  public resumeGame() {
    this.sound.unlock();
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastCursorX = null;
      this.lastCursorY = null;
      this.requestPointerLock();
      this.emitHud();
    }
  }

  public restartGame() {
    this.sound.unlock();
    this.resetWorldEntities();
    this.camera.fov = 75;
    this.camera.updateProjectionMatrix();
    this.phase = 'playing';
    this.requestPointerLock();
    this.showToast('Labirinto reiniciado — Boa caçada!', 'cyan');
    this.emitHud();
    this.emitRadar();
  }

  public returnToMenu() {
    this.phase = 'menu';
    this.activeCrate = null;
    this.craftingStage = 'idle';
    this.craftingRig.group.visible = false;
    this.wasPointerLocked = false;
    this.keys.clear();
    this.rightMouseDown = false;
    this.aimToggle = false;
    this.lastCursorX = null;
    this.lastCursorY = null;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.camera.fov = 75;
    this.camera.updateProjectionMatrix();
    this.emitHud();
  }

  /** Uses 1 collected white paper sheet on the crate, slicing it horizontally into 4 vertical-stacked strips */
  public craftCutSheet() {
    if (this.phase !== 'crafting' || this.craftingStage !== 'idle') return;
    if (this.paperSheets <= 0) {
      this.showToast('Você não tem folhas de papel! Procure folhas espalhadas no chão do labirinto.', 'red');
      this.emitHud();
      return;
    }

    this.sound.unlock();
    this.paperSheets -= 1;
    this.craftingStage = 'slicing';
    this.craftingTimer = 0;
    this.craftingDuration = 3.1;
    this.craftingRig.resetSequenceTrackers();
    this.sound.playPaperRustle();
    this.emitHud();
  }

  /** Uses 1 stacked paper strip from the bottom-right pile, folds it with both hands into a white dart, and sends it to the ammo HUD */
  public craftDartFromStrip() {
    if (this.phase !== 'crafting' || this.craftingStage !== 'idle') return;
    if (this.paperStrips <= 0) {
      this.showToast('Nenhuma tira recortada disponível. Recorte uma folha primeiro!', 'red');
      this.emitHud();
      return;
    }
    const maxR = this.getReserveMax();
    if (this.reserveDarts >= maxR) {
      this.showToast(`Reserva cheia (${maxR} dardos)! Use ou equipe o Porta-Dardos.`, 'red');
      this.emitHud();
      return;
    }

    this.sound.unlock();
    this.paperStrips -= 1;
    this.craftingStage = 'folding';
    this.craftingTimer = 0;
    this.craftingDuration = 1.68;
    this.craftingRig.resetSequenceTrackers();
    this.craftingRig.syncStackVisibility(this.paperStrips);
    this.sound.playPaperRustle();
    this.emitHud();
  }

  /** Exits wooden crate crafting mode cleanly, preserving any remaining cut strips for future crate visits */
  public exitCrafting(fromEscape = false) {
    if (this.phase !== 'crafting') return;

    // Safeguard: never lose materials if exiting mid-animation
    if (this.craftingStage === 'slicing') {
      this.paperStrips += 4;
    } else if (this.craftingStage === 'folding') {
      this.paperStrips += 1;
    } else if (this.craftingStage === 'flying_to_hud') {
      this.reserveDarts = Math.min(this.getReserveMax(), this.reserveDarts + 1);
    }

    this.craftingStage = 'idle';
    this.craftingTimer = 0;
    this.activeCrate = null;
    this.craftingRig.group.visible = false;
    this.weaponPivot.visible = true;
    this.wasPointerLocked = false;
    this.craftingExitTimestamp = performance.now();
    this.phase = 'playing';
    this.keys.clear();
    this.rightMouseDown = false;
    this.aimToggle = false;
    this.lastCursorX = null;
    this.lastCursorY = null;

    // Restore player FPS camera immediately
    this.camera.fov = 75;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(this.playerPos.x, this.eyeHeight + this.playerY, this.playerPos.z);
    this.camera.rotation.set(this.playerPitch, this.playerYaw, 0, 'YXZ');

    if (this.paperStrips > 0) {
      this.showToast(
        `${this.paperStrips} ${this.paperStrips === 1 ? 'tira guardada' : 'tiras guardadas'} para o próximo caixote.`,
        'cyan',
      );
    }

    // Avoid calling requestPointerLock directly inside an Escape keydown (browsers abort it or fire an unlock event)
    if (!fromEscape) {
      this.requestPointerLock();
    }
    this.emitHud();
  }

  private enterCrafting(crate: CrateWorkbenchDef) {
    this.sound.unlock();
    if (this.posture === 'reloading') {
      this.posture = 'idle';
      this.reloadDartMesh.visible = false;
      this.hands.resetToRestPose();
    }

    this.phase = 'crafting';
    this.activeCrate = crate;
    this.craftingStage = 'idle';
    this.craftingTimer = 0;
    this.keys.clear();
    this.rightMouseDown = false;
    this.aimToggle = false;
    this.aimProgress = 0;

    // Release pointer lock cleanly (without triggering pause!) so the player can click strips & actions
    this.wasPointerLocked = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    // Position camera directly above the crate looking down at the sunlit wooden top (offset toward player to avoid walls)
    let dx = this.playerPos.x - crate.x;
    let dz = this.playerPos.z - crate.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;

    this.craftCamPos.set(crate.x + dx * 0.34, crate.size + 0.72, crate.z + dz * 0.34);
    this.craftCamLookAt.set(crate.x, crate.size + 0.02, crate.z);

    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.craftCamPos);
    this.camera.lookAt(this.craftCamLookAt);

    // Weapon leaves screen -> ONLY sculpted hands & crate workspace remain visible!
    this.weaponPivot.visible = false;
    this.craftingRig.group.visible = true;
    this.craftingRig.syncStackVisibility(this.paperStrips);
    this.sound.playAimShift();
    this.emitHud();
  }

  public toggleMute(): boolean {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    this.emitHud();
    return next;
  }

  public setMouseSensitivity(val: number) {
    this.mouseSensitivity = THREE.MathUtils.clamp(val, 0.4, 2.5);
    this.emitHud();
  }

  public setMenuShowcaseWeapon(level: WeaponLevel) {
    this.menuShowcaseWeapon = level;
    this.menuWeaponCycleTimer = 0;
    ([1, 2, 3, 4, 5, 6] as WeaponLevel[]).forEach((lvl) => {
      this.menuWeaponModels[lvl].visible = lvl === level;
    });
    this.emitHud();
  }

  public selectWeapon(level: WeaponLevel) {
    if (!this.unlockedWeapons.includes(level) || level === this.weaponLevel) return;
    if (this.posture === 'reloading') {
      this.posture = 'idle';
      this.reloadDartMesh.visible = false;
      this.hands.resetToRestPose();
    }
    const newSpec = WEAPON_SPECS[level];
    if (this.loadedDarts > newSpec.capacity) {
      const excess = this.loadedDarts - newSpec.capacity;
      this.loadedDarts = newSpec.capacity;
      this.reserveDarts = Math.min(this.getReserveMax(), this.reserveDarts + excess);
    }
    this.weaponLevel = level;
    this.doubleBarrelIndex = 0;
    this.rebuildEquippedWeaponMesh();
    this.sound.playAimShift();
    this.showToast(`Equipado: ${newSpec.name}`, 'default');
    this.emitHud();
  }

  private requestPointerLock() {
    try {
      const el = this.renderer.domElement;
      if (el.requestPointerLock) {
        const res = el.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
    } catch {
      // Fallback continuous cursor look handles restricted iframes seamlessly
    }
  }

  // --- Event Listeners ---

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.phase === 'crafting') {
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        this.exitCrafting(true);
      } else if (e.code === 'KeyE' && !e.repeat) {
        this.exitCrafting(false);
      }
      return;
    }
    if (this.phase === 'paused') {
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        this.resumeGame();
      }
      return;
    }
    if (this.phase !== 'playing') return;
    this.keys.add(e.code);

    if (e.code === 'Space') {
      e.preventDefault();
      if (this.isGrounded) {
        this.playerVy = 5.4;
        this.isGrounded = false;
        this.sound.playJump();
      }
    } else if (e.code === 'KeyR') {
      this.tryStartReload();
    } else if (e.code === 'KeyE') {
      this.tryManualCollectOrSwap();
    } else if (e.code === 'KeyF') {
      this.aimToggle = !this.aimToggle;
      this.sound.playAimShift();
    } else if (e.code.startsWith('Digit')) {
      const num = parseInt(e.code.replace('Digit', ''), 10) as WeaponLevel;
      if (num >= 1 && num <= 6) {
        this.selectWeapon(num);
      }
    } else if (e.code === 'Escape' && !e.repeat) {
      if (performance.now() - this.craftingExitTimestamp > 220) {
        this.pauseGame();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase === 'crafting') {
      // Allow clicking directly on the 3D vertical paper strip stack in the bottom-right corner!
      if (e.button === 0 && e.target === this.renderer.domElement && this.craftingStage === 'idle' && this.paperStrips > 0) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNdc, this.camera);
        const hits = this.raycaster.intersectObjects(this.craftingRig.getStackHitTargets(), false);
        if (hits.length > 0) {
          this.craftDartFromStrip();
        }
      }
      return;
    }
    if (this.phase !== 'playing') return;
    this.sound.unlock();

    if (!this.pointerLocked && e.target === this.renderer.domElement) {
      this.requestPointerLock();
    }

    if (e.button === 2) {
      this.rightMouseDown = true;
      this.aimToggle = false;
      this.sound.playAimShift();
    } else if (e.button === 0) {
      this.tryFireBlowgun();
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 2) {
      this.rightMouseDown = false;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;

    let dx = 0;
    let dy = 0;

    if (this.pointerLocked) {
      // Raw 1:1 Pointer Lock delta with spike guard (eliminates Chromium jump glitches)
      dx = THREE.MathUtils.clamp(e.movementX, -140, 140);
      dy = THREE.MathUtils.clamp(e.movementY, -140, 140);
    } else {
      // Seamless free-look fallback if iframe/browser doesn't engage Pointer Lock
      if (this.lastCursorX !== null && this.lastCursorY !== null) {
        dx = THREE.MathUtils.clamp(e.clientX - this.lastCursorX, -120, 120);
        dy = THREE.MathUtils.clamp(e.clientY - this.lastCursorY, -120, 120);
      }
      this.lastCursorX = e.clientX;
      this.lastCursorY = e.clientY;
    }

    if (dx === 0 && dy === 0) return;

    const spec = WEAPON_SPECS[this.weaponLevel];
    // Gentle sqrt zoom scaling keeps Sniper & iron sight fluid instead of sluggish
    const zoomFactor = THREE.MathUtils.lerp(1.0, Math.sqrt(spec.aimFov / 75), this.aimProgress);
    const sensitivity = 0.0032 * this.mouseSensitivity * zoomFactor;

    this.playerYaw -= dx * sensitivity;
    this.playerPitch = THREE.MathUtils.clamp(
      this.playerPitch - dy * sensitivity,
      -Math.PI / 2.25,
      Math.PI / 2.25,
    );
    // Apply immediately for zero-latency camera response
    this.camera.rotation.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || this.unlockedWeapons.length <= 1) return;
    const idx = this.unlockedWeapons.indexOf(this.weaponLevel);
    const dir = e.deltaY > 0 ? 1 : -1;
    const nextIdx = (idx + dir + this.unlockedWeapons.length) % this.unlockedWeapons.length;
    this.selectWeapon(this.unlockedWeapons[nextIdx]);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (locked) {
      this.wasPointerLocked = true;
      this.lastCursorX = null;
      this.lastCursorY = null;
    } else if (
      this.wasPointerLocked &&
      this.phase === 'playing' &&
      performance.now() - this.craftingExitTimestamp > 350
    ) {
      // Only auto-pause when the player actively exited Pointer Lock (ESC)
      this.wasPointerLocked = false;
      this.pauseGame();
    }
    this.pointerLocked = locked;
    this.emitHud();
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private pauseGame() {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.keys.clear();
    this.rightMouseDown = false;
    this.aimToggle = false;
    this.emitHud();
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  // --- Gameplay Actions ---

  private showToast(text: string, accent: HudToast['accent'] = 'default') {
    this.toastCounter += 1;
    this.toast = { id: this.toastCounter, text, accent };
    this.toastTimer = 2.6;
  }

  private showHint(text: string, duration = 1.9) {
    this.hintText = text;
    this.hintTimer = duration;
  }

  private tryStartReload() {
    const spec = WEAPON_SPECS[this.weaponLevel];
    if (this.posture === 'reloading') return;
    if (this.loadedDarts >= spec.capacity) {
      this.showHint('Cano já está carregado!', 1.2);
      return;
    }
    if (this.reserveDarts <= 0) {
      this.showHint('Sem dardos reserva! Destrua alvos ou procure pacotes de dardos.', 2.1);
      return;
    }

    const needed = Math.min(spec.capacity - this.loadedDarts, this.reserveDarts);
    this.posture = 'reloading';
    this.reloadDartsTarget = needed;
    this.reloadDuration = needed === 2 ? 1.55 : 1.05;
    this.reloadTimer = 0;
    this.reloadSoundStep = 0;
    this.reloadDartMesh.visible = false;
    this.emitHud();
  }

  private tryFireBlowgun() {
    if (this.posture === 'reloading') return;

    const isAimingIntent =
      this.rightMouseDown ||
      this.aimToggle ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight');
    if (!isAimingIntent || this.aimProgress < 0.52) {
      this.showHint(
        'Segure o Botão Direito (ou F) para levar a zarabatana à boca antes de soprar!',
        2.0,
      );
      return;
    }

    if (this.loadedDarts <= 0) {
      this.sound.playDryBlow();
      this.recoilKick = 0.25;
      if (this.reserveDarts > 0) {
        this.showHint('Cano vazio! Pressione R para inserir um dardo de papel.', 1.9);
      } else {
        this.showHint('Sem dardos! Colete dardos derrubados por alvos ou pacotes pelo mapa.', 2.2);
      }
      return;
    }

    const spec = WEAPON_SPECS[this.weaponLevel];
    this.loadedDarts -= 1;
    this.shotsFired += 1;
    this.recoilKick = 1.0;

    const barrelOffsetX = spec.isDoubleBarrel
      ? this.doubleBarrelIndex === 0
        ? -0.0122
        : 0.0122
      : 0;
    if (spec.isDoubleBarrel) {
      this.doubleBarrelIndex = (this.doubleBarrelIndex + 1) % 2;
    }

    this.sound.playBlow(spec.hasScope, spec.isDoubleBarrel);

    this.camera.updateMatrixWorld(true);
    this.weaponPivot.updateMatrixWorld(true);

    const muzzleLocal = _v1.set(barrelOffsetX, 0, -spec.lengthMeters - 0.02);
    const muzzleWorld = muzzleLocal.clone().applyMatrix4(this.weaponPivot.matrixWorld);

    const breechLocal = _v2.set(barrelOffsetX, 0, 0.01);
    const breechWorld = breechLocal.clone().applyMatrix4(this.weaponPivot.matrixWorld);

    this.camera.getWorldDirection(_forward);
    this.spawnBlowParticles(muzzleWorld, _forward, 10, 1.0);
    this.spawnBlowParticles(breechWorld, _forward, 5, 0.55);

    const swayError = spec.swayAmount * 0.4;
    const launchDir = _forward.clone();
    launchDir.x += Math.sin(this.swayTime * 1.9) * swayError;
    launchDir.y += Math.cos(this.swayTime * 2.3) * swayError;
    launchDir.normalize();

    const startPos = this.camera.position
      .clone()
      .addScaledVector(launchDir, 0.58)
      .add(new THREE.Vector3(0, -0.035, 0));

    const dartMesh = createPaperDartMesh(this.weaponMats, 1.35);
    dartMesh.position.copy(startPos);
    const lookTarget = startPos.clone().add(launchDir);
    dartMesh.lookAt(lookTarget);
    dartMesh.rotateY(Math.PI);
    this.worldDynamicGroup.add(dartMesh);

    const bocal = MOUTHPIECE_SPECS[this.mouthpieceLevel];
    this.flyingDarts.push({
      mesh: dartMesh,
      pos: startPos,
      vel: launchDir.multiplyScalar(spec.dartSpeed * bocal.speedMult),
      gravity: 9.81 * spec.gravityScale * bocal.gravityMult,
      drag: spec.airDrag * bocal.dragMult,
      life: 0,
      trailTimer: 0,
      bounced: false,
    });

    this.emitHud();
  }

  private spawnBlowParticles(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    count: number,
    scaleMult: number,
  ) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.puffSprite,
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(origin);
      const startScale = (0.045 + Math.random() * 0.04) * scaleMult;
      sprite.scale.setScalar(startScale);
      this.worldDynamicGroup.add(sprite);

      const spread = 0.65;
      const vel = dir
        .clone()
        .multiplyScalar(2.4 + Math.random() * 2.8)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * spread,
            (Math.random() - 0.5) * spread + 0.15,
            (Math.random() - 0.5) * spread,
          ),
        );

      this.particles.push({
        sprite,
        vel,
        life: 0,
        maxLife: 0.24 + Math.random() * 0.16,
        startScale,
        endScale: startScale * 3.1,
        gravity: -0.35,
      });
    }
  }

  private spawnImpactBurst(origin: THREE.Vector3, isBullseye: boolean) {
    const colors = isBullseye
      ? [0xffd740, 0xef4444, 0xffffff, 0xff9800]
      : [0xef4444, 0xffffff, 0xf1f5f9];

    const count = isBullseye ? 20 : 13;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.puffSprite,
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(origin);
      const startScale = isBullseye ? 0.14 : 0.11;
      sprite.scale.setScalar(startScale);
      this.worldDynamicGroup.add(sprite);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 5.2,
        1.2 + Math.random() * 3.4,
        (Math.random() - 0.5) * 5.2,
      );

      this.particles.push({
        sprite,
        vel,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
        startScale,
        endScale: 0.02,
        gravity: 7.5,
      });
    }
  }

  private tryManualCollectOrSwap() {
    // 1. Prioritize nearest floor weapon within 3.2m (weapons require pressing E to swap!)
    let nearestWeapon: ActivePickup | null = null;
    let nearestWeaponDist = 3.2;
    for (const p of this.pickups) {
      if (p.collected || p.kind !== 'weapon') continue;
      const dist = Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z);
      if (dist <= nearestWeaponDist) {
        nearestWeaponDist = dist;
        nearestWeapon = p;
      }
    }
    if (nearestWeapon) {
      this.swapFloorWeapon(nearestWeapon);
      return;
    }

    // 2. Hidden floor paper sheet within 2.6m
    for (const s of this.paperSheetsOnFloor) {
      if (s.collected) continue;
      const dist = Math.hypot(this.playerPos.x - s.x, this.playerPos.z - s.z);
      if (dist <= 2.6) {
        this.collectFloorPaperSheet(s);
        return;
      }
    }

    // 3. Wooden supply crate crafting workbench within 2.5m
    let nearestCrate: CrateWorkbenchDef | null = null;
    let nearestCrateDist = 2.5;
    for (const c of CRATE_WORKBENCHES) {
      const dist = Math.hypot(this.playerPos.x - c.x, this.playerPos.z - c.z);
      if (dist <= nearestCrateDist) {
        nearestCrateDist = dist;
        nearestCrate = c;
      }
    }
    if (nearestCrate) {
      this.enterCrafting(nearestCrate);
      return;
    }

    // 4. Non-weapon pickups within 2.9m
    for (const p of this.pickups) {
      if (p.collected || p.kind === 'weapon') continue;
      const dist = Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z);
      if (dist <= 2.9) {
        this.collectNonWeaponPickup(p);
        return;
      }
    }

    // 5. Collectible darts dropped at destroyed target positions within 2.8m
    for (const d of this.collectibleDrops) {
      if (d.collected) continue;
      const dist = Math.hypot(this.playerPos.x - d.x, this.playerPos.z - d.z);
      if (dist <= 2.8) {
        this.collectDroppedDart(d);
        return;
      }
    }
  }

  private collectFloorPaperSheet(sheet: ActivePaperSheet) {
    if (sheet.collected) return;
    sheet.collected = true;
    sheet.mesh.visible = false;
    this.paperSheets += 1;
    this.sound.playPaperRustle();
    this.showToast(
      `Folha de papel coletada (${this.paperSheets})! Leve a um caixote para fazer dardos.`,
      'gold',
    );
    this.emitHud();
  }

  /**
   * Swaps the player's current weapon with a floor weapon when pressing E,
   * dropping the old weapon onto the floor in its place and refreshing all green/red arrows!
   */
  private swapFloorWeapon(p: ActivePickup) {
    if (!p.weaponLevel) return;

    const floorLevel = p.weaponLevel;
    const oldLevel = this.weaponLevel;
    if (floorLevel === oldLevel) return;

    if (this.posture === 'reloading') {
      this.posture = 'idle';
      this.reloadDartMesh.visible = false;
      this.hands.resetToRestPose();
    }

    const isFirstUnlock = !this.unlockedWeapons.includes(floorLevel);
    if (isFirstUnlock) {
      this.unlockedWeapons.push(floorLevel);
      this.unlockedWeapons.sort((a, b) => a - b);
    }

    const newSpec = WEAPON_SPECS[floorLevel];
    this.weaponLevel = floorLevel;
    this.doubleBarrelIndex = 0;

    if (isFirstUnlock) {
      this.loadedDarts = newSpec.capacity;
    } else if (this.loadedDarts > newSpec.capacity) {
      const excess = this.loadedDarts - newSpec.capacity;
      this.loadedDarts = newSpec.capacity;
      this.reserveDarts = Math.min(this.getReserveMax(), this.reserveDarts + excess);
    }

    // Drop the old weapon onto the floor at this exact pickup spot
    this.worldDynamicGroup.remove(p.group);
    p.weaponLevel = oldLevel;
    p.label = WEAPON_SPECS[oldLevel].name;
    p.group = createPickupDisplay('weapon', oldLevel, this.weaponMats, this.weaponLevel);
    p.group.position.set(p.x, 0, p.z);
    this.worldDynamicGroup.add(p.group);

    this.rebuildEquippedWeaponMesh();
    this.sound.playPickup('weapon');
    this.showToast(
      `Trocou para: ${newSpec.name}`,
      floorLevel > oldLevel ? 'cyan' : 'default',
    );
    this.emitHud();
    this.emitRadar();
  }

  private collectNonWeaponPickup(p: ActivePickup) {
    if (p.collected || p.kind === 'weapon') return;

    if (p.kind === 'ammo') {
      const maxR = this.getReserveMax();
      if (this.reserveDarts >= maxR) {
        this.showHint(`Reserva cheia (${maxR} dardos)!`, 1.4);
        return;
      }
      p.collected = true;
      p.group.visible = false;
      const added = Math.min(p.ammoAmount ?? 4, maxR - this.reserveDarts);
      this.reserveDarts += added;
      this.sound.playPickup('dart');
      this.showToast(`+${added} Dardos de Papel coletados`, 'default');
    } else if (p.kind === 'quiver') {
      p.collected = true;
      p.group.visible = false;
      this.hasQuiver = true;
      this.reserveDarts = Math.min(this.getReserveMax(), this.reserveDarts + 5);
      this.rebuildEquippedWeaponMesh();
      this.sound.playPickup('quiver');
      this.showToast(
        'PORTA-DARDOS fixado à esquerda! Capacidade aumentada para 10 (+5 dardos)',
        'gold',
      );
    } else if (p.kind === 'mouthpiece' && p.mouthpieceLevel) {
      if (p.mouthpieceLevel <= this.mouthpieceLevel) {
        this.showHint(
          `Você já está usando um Bocal melhor (${MOUTHPIECE_SPECS[this.mouthpieceLevel].name}).`,
          1.6,
        );
        return;
      }
      p.collected = true;
      p.group.visible = false;
      this.mouthpieceLevel = p.mouthpieceLevel;
      this.rebuildEquippedWeaponMesh();
      this.sound.playPickup('quiver');
      const spec = MOUTHPIECE_SPECS[this.mouthpieceLevel];
      this.showToast(`${spec.name} encaixado! ${spec.description}`, 'gold');
    }

    this.emitHud();
    this.emitRadar();
  }

  private collectDroppedDart(d: CollectibleDropDart) {
    if (d.collected) return;
    const maxR = this.getReserveMax();
    if (this.reserveDarts >= maxR) return;
    d.collected = true;
    this.worldDynamicGroup.remove(d.mesh);
    this.reserveDarts += 1;
    this.sound.playPickup('dart');
    this.showToast('Dardo do alvo coletado (+1)', 'cyan');
    this.emitHud();
  }

  // --- Per-Frame Simulation ---

  private updatePlayerMovement(dt: number): number {
    let moveZ = 0;
    let moveX = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;

    const moving = moveX !== 0 || moveZ !== 0;
    let speedNorm = 0;

    if (moving) {
      const len = Math.hypot(moveX, moveZ);
      moveX /= len;
      moveZ /= len;

      const baseSpeed = THREE.MathUtils.lerp(5.2, 3.0, this.aimProgress);
      const sinY = Math.sin(this.playerYaw);
      const cosY = Math.cos(this.playerYaw);

      const dx = (-sinY * moveZ + cosY * moveX) * baseSpeed * dt;
      const dz = (-cosY * moveZ - sinY * moveX) * baseSpeed * dt;

      const resolved = resolveMazeCollision(
        this.playerPos.x + dx,
        this.playerPos.z + dz,
        this.playerRadius,
      );
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;

      speedNorm = baseSpeed / 5.2;
      if (this.isGrounded) {
        this.walkBobTime += dt * (this.aimProgress > 0.5 ? 6.5 : 9.4);

        const curSin = Math.sin(this.walkBobTime);
        if (this.lastStepSin >= 0 && curSin < 0) {
          this.sound.playFootstep();
        }
        this.lastStepSin = curSin;
      }
    } else {
      this.walkBobTime = THREE.MathUtils.damp(
        this.walkBobTime,
        Math.round(this.walkBobTime / Math.PI) * Math.PI,
        4,
        dt,
      );
    }

    // Spacebar jump gravity & smooth landing
    if (!this.isGrounded || this.playerY > 0 || this.playerVy !== 0) {
      this.playerVy -= 15.8 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        if (!this.isGrounded) {
          this.sound.playFootstep();
        }
        this.playerVy = 0;
        this.isGrounded = true;
      }
    }

    const bobAmp =
      moving && this.isGrounded ? THREE.MathUtils.lerp(0.055, 0.018, this.aimProgress) : 0;
    const headBobY = Math.sin(this.walkBobTime * 2) * bobAmp;

    this.camera.position.set(
      this.playerPos.x,
      this.eyeHeight + this.playerY + headBobY,
      this.playerPos.z,
    );
    this.camera.rotation.set(this.playerPitch, this.playerYaw, 0, 'YXZ');

    return speedNorm;
  }

  private updateWeaponStateMachine(dt: number, moveSpeedNorm: number) {
    const spec = WEAPON_SPECS[this.weaponLevel];
    this.swayTime += dt;

    // Choreographed two-hand reload animation:
    // 1) Left hand moves from front grip to cradle the underside of the PVC weapon
    // 2) Right hand leaves rear handle, appears holding the paper cone dart, and pushes it into the rear opening
    // 3) Both hands return smoothly to their normal positions
    let reloadEase = 0;
    if (this.posture === 'reloading') {
      this.reloadTimer += dt;
      const progress = Math.min(1, this.reloadTimer / this.reloadDuration);

      // Weapon tilt & left-hand underside support envelope
      if (progress < 0.18) {
        const t = progress / 0.18;
        reloadEase = t * t * (3 - 2 * t);
      } else if (progress > 0.84) {
        const t = (1 - progress) / 0.16;
        reloadEase = t * t * (3 - 2 * t);
      } else {
        reloadEase = 1;
      }

      // Inner dart-insertion phase runs cleanly while left hand cradles the bottom (16% -> 84%)
      const innerSpan = Math.max(0.001, 0.84 - 0.16);
      const innerNorm = THREE.MathUtils.clamp((progress - 0.16) / innerSpan, 0, 1);
      const isSecondDart = this.reloadDartsTarget === 2 && innerNorm >= 0.5;
      const cycleProg =
        this.reloadDartsTarget === 2 ? (innerNorm * 2) % 1 : innerNorm;

      const barrelX = spec.isDoubleBarrel
        ? isSecondDart
          ? 0.0122
          : -0.0122
        : 0;

      // Sync paper-slide insertion sound right as right hand begins pushing dart into rear opening
      if (this.reloadSoundStep === 0 && innerNorm >= 0.28) {
        this.reloadSoundStep = 1;
        this.sound.playReloadInsert();
      } else if (
        this.reloadDartsTarget === 2 &&
        this.reloadSoundStep === 1 &&
        innerNorm >= 0.76
      ) {
        this.reloadSoundStep = 2;
        this.sound.playReloadInsert();
      }

      let dartVisible = false;
      let dartX = barrelX;
      let dartY = 0;
      let dartZ = 0.22;
      let dartRotY = 0;

      if (progress >= 0.14 && progress <= 0.85) {
        dartVisible = true;
        if (cycleProg < 0.44) {
          // Right hand brings paper cone dart up from side/below into alignment behind rear PVC bore
          const t = cycleProg / 0.44;
          const easeOut = 1 - Math.pow(1 - t, 2);
          dartX = THREE.MathUtils.lerp(barrelX + 0.11, barrelX, easeOut);
          dartY = THREE.MathUtils.lerp(-0.065, 0.0, easeOut);
          dartZ = THREE.MathUtils.lerp(0.22, 0.105, easeOut);
          dartRotY = THREE.MathUtils.lerp(-0.42, 0, easeOut);
        } else {
          // Right hand pushes paper cone dart cleanly into the open rear brown PVC pipe
          const t = Math.min(1, (cycleProg - 0.44) / 0.52);
          const smooth = t * t * (3 - 2 * t);
          dartX = barrelX;
          dartY = 0;
          dartZ = THREE.MathUtils.lerp(0.105, -0.048, smooth);
          dartRotY = 0;
        }
      }

      this.reloadDartMesh.visible = dartVisible;
      this.reloadDartMesh.position.set(dartX, dartY, dartZ);
      this.reloadDartMesh.rotation.set(0, dartRotY, cycleProg * 0.45);

      // Right hand follows the dart's flared base as it lifts & pushes the cone inside the pipe
      _reloadHandPos.set(
        dartX + 0.022,
        dartY - 0.012,
        Math.max(0.022, dartZ + 0.032),
      );
      _reloadHandRot.set(0.32, -0.52 + dartRotY * 0.6, 0.42);
      this.hands.applyReloadPose(reloadEase, reloadEase, _reloadHandPos, _reloadHandRot);

      if (progress >= 1) {
        const actuallyLoaded = Math.min(this.reloadDartsTarget, this.reserveDarts);
        this.loadedDarts = Math.min(spec.capacity, this.loadedDarts + actuallyLoaded);
        this.reserveDarts = Math.max(0, this.reserveDarts - actuallyLoaded);
        this.reloadDartMesh.visible = false;
        this.hands.resetToRestPose();
        const wantAim =
          this.rightMouseDown ||
          this.aimToggle ||
          this.keys.has('ShiftLeft') ||
          this.keys.has('ShiftRight');
        this.posture = wantAim ? 'aiming' : 'idle';
        this.emitHud();
      }
    } else {
      this.reloadDartMesh.visible = false;
      this.hands.resetToRestPose();
      const wantAim =
        this.rightMouseDown ||
        this.aimToggle ||
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight');
      this.posture = wantAim ? 'aiming' : 'idle';
    }

    // Smooth ~0.2s exponential damp between Idle (0) and Aiming/Mouth (1)
    const targetAim = this.posture === 'aiming' ? 1 : 0;
    this.aimProgress = THREE.MathUtils.damp(this.aimProgress, targetAim, spec.aimSpeed, dt);

    // Smooth FOV zoom transition
    const targetFov = THREE.MathUtils.lerp(75, spec.aimFov, this.aimProgress);
    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    // Decay blow recoil spring
    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 16, dt);

    const idleX = 0.245;
    const idleY = -0.225;
    const idleZ = -0.14;
    const idleRotX = -0.14;
    const idleRotY = 0.28;
    const idleRotZ = -0.14;

    const aimX = 0.0;
    const aimY = spec.hasScope ? -0.072 : -0.056;
    const aimZ = spec.hasScope ? -0.045 : -0.02;
    const aimRotX = 0.0;
    const aimRotY = 0.0;
    const aimRotZ = 0.0;

    let px = THREE.MathUtils.lerp(idleX, aimX, this.aimProgress);
    let py = THREE.MathUtils.lerp(idleY, aimY, this.aimProgress);
    let pz = THREE.MathUtils.lerp(idleZ, aimZ, this.aimProgress);
    let rx = THREE.MathUtils.lerp(idleRotX, aimRotX, this.aimProgress);
    let ry = THREE.MathUtils.lerp(idleRotY, aimRotY, this.aimProgress);
    let rz = THREE.MathUtils.lerp(idleRotZ, aimRotZ, this.aimProgress);

    // Reload pose: bring weapon forward & tilt rear mouthpiece clearly into center-right view
    if (reloadEase > 0.001) {
      px = THREE.MathUtils.lerp(px, -0.055, reloadEase);
      py = THREE.MathUtils.lerp(py, -0.105, reloadEase);
      pz = THREE.MathUtils.lerp(pz, -0.44, reloadEase);
      rx = THREE.MathUtils.lerp(rx, 0.22, reloadEase);
      ry = THREE.MathUtils.lerp(ry, 0.68, reloadEase);
      rz = THREE.MathUtils.lerp(rz, -0.14, reloadEase);
    }

    // Hide 3D sniper mesh cleanly at full scope zoom (>0.86)
    if (this.currentWeaponGroup) {
      const hideForScope = spec.hasScope && this.aimProgress > 0.86 && this.posture !== 'reloading';
      this.currentWeaponGroup.visible = !hideForScope;
      this.hands.group.visible = !hideForScope;
    }

    const swayMult = 1 + moveSpeedNorm * spec.moveSwayMultiplier;
    const swayX = Math.sin(this.swayTime * 1.85) * spec.swayAmount * swayMult;
    const swayY = Math.cos(this.swayTime * 2.4) * spec.swayAmount * 0.8 * swayMult;

    const kickZ = this.recoilKick * 0.042;
    const kickY = this.recoilKick * 0.015;
    const kickRotX = this.recoilKick * 0.095;

    this.weaponPivot.position.set(px + swayX, py + swayY + kickY, pz + kickZ);
    this.weaponPivot.rotation.set(rx + kickRotX, ry + swayX * 0.6, rz);
  }

  private updateTargets(dt: number, elapsed: number) {
    for (const t of this.targets) {
      if (t.state === 'destroyed') continue;

      if (t.state === 'alive') {
        const bob = Math.sin(elapsed * 2.1 + t.phaseOffset) * 0.11;
        let ox = 0;
        let oz = 0;
        if (t.moveAxis === 'x') {
          ox = Math.sin(elapsed * t.moveSpeed + t.phaseOffset) * t.moveAmp;
        } else if (t.moveAxis === 'z') {
          oz = Math.sin(elapsed * t.moveSpeed + t.phaseOffset) * t.moveAmp;
        }
        t.group.position.set(t.baseX + ox, t.baseY + bob, t.baseZ + oz);

        const dx = this.camera.position.x - t.group.position.x;
        const dz = this.camera.position.z - t.group.position.z;
        t.group.rotation.y = Math.atan2(dx, dz);
      } else if (t.state === 'hit_spin') {
        t.hitTimer += dt;
        t.group.rotation.y += t.spinSpeed * dt;
        const flash = Math.max(0, 1 - t.hitTimer * 3.0);
        t.discMat.emissive.setHex(0xffe082);
        t.discMat.emissiveIntensity = flash * 1.4;
        const shrink = t.hitTimer > 0.24 ? Math.max(0.01, 1 - (t.hitTimer - 0.24) / 0.14) : 1;
        t.group.scale.setScalar(shrink);

        if (t.hitTimer >= 0.38) {
          t.state = 'destroyed';
          t.group.visible = false;
          this.spawnImpactBurst(t.group.position, true);

          // 25% chance to drop an intact pure white dart right where the target was destroyed
          if (Math.random() < 0.25) {
            this.spawnTargetDartDrop(
              t.group.position.x,
              t.group.position.y,
              t.group.position.z,
            );
          }

          this.checkVictoryCondition();
          this.emitHud();
          this.emitRadar();
        }
      }
    }
  }

  private spawnTargetDartDrop(x: number, startY: number, z: number) {
    const dropMesh = createCollectibleDartDrop(this.weaponMats);
    dropMesh.position.set(x, 0, z);
    const floatChild = dropMesh.getObjectByName('dropFloat');
    if (floatChild) {
      floatChild.position.y = Math.max(0.32, startY);
    }
    this.worldDynamicGroup.add(dropMesh);

    this.collectibleDrops.push({
      mesh: dropMesh,
      x,
      z,
      y: Math.max(0.32, startY),
      vy: 1.45,
      bounces: 0,
      collected: false,
    });
  }

  private updateFlyingDarts(dt: number) {
    for (let i = this.flyingDarts.length - 1; i >= 0; i--) {
      const dart = this.flyingDarts[i];
      dart.life += dt;
      dart.trailTimer += dt;

      const prevPos = _v1.copy(dart.pos);
      // Apply weapon-tier ballistic gravity drop + subtle aerodynamic air drag
      if (!dart.bounced && dart.drag > 0) {
        const dragFactor = Math.max(0.4, 1 - dart.drag * dt);
        dart.vel.x *= dragFactor;
        dart.vel.z *= dragFactor;
      }
      dart.vel.y -= dart.gravity * dt;
      dart.pos.addScaledVector(dart.vel, dt);

      if (!dart.bounced && dart.trailTimer >= 0.025 && dart.life < 1.2) {
        dart.trailTimer = 0;
        const mat = new THREE.SpriteMaterial({
          map: this.textures.puffSprite,
          color: 0xf8fafc,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(mat);
        sprite.position.copy(dart.pos);
        sprite.scale.setScalar(0.045);
        this.worldDynamicGroup.add(sprite);
        this.particles.push({
          sprite,
          vel: new THREE.Vector3(0, 0.08, 0),
          life: 0,
          maxLife: 0.22,
          startScale: 0.045,
          endScale: 0.14,
          gravity: 0,
        });
      }

      // 1. Check swept hit against alive floating targets
      let hitTarget: FloatingTarget | null = null;
      let hitPoint: THREE.Vector3 | null = null;
      let hitRadialDist = 0;

      if (!dart.bounced) {
        for (const t of this.targets) {
          if (t.state !== 'alive') continue;
          const seg = _v2.subVectors(dart.pos, prevPos);
          const segLenSq = seg.lengthSq();
          if (segLenSq < 1e-8) continue;

          const toCenter = _v3.subVectors(t.group.position, prevPos);
          const proj = THREE.MathUtils.clamp(toCenter.dot(seg) / segLenSq, 0, 1);
          const closest = prevPos.clone().addScaledVector(seg, proj);
          const distToCenter = closest.distanceTo(t.group.position);

          if (distToCenter <= t.radius + 0.08) {
            hitTarget = t;
            hitPoint = closest;
            hitRadialDist = distToCenter;
            break;
          }
        }
      }

      if (hitTarget && hitPoint) {
        this.handleTargetHit(hitTarget, dart, hitPoint, hitRadialDist);
        this.flyingDarts.splice(i, 1);
        continue;
      }

      // 2. Wall collision -> paper cone crumples on impact and drops down to the floor!
      if (isPointInsideWall(dart.pos.x, dart.pos.y, dart.pos.z)) {
        dart.pos.copy(prevPos);
        if (!dart.bounced) {
          this.sound.playWallThud();
          dart.bounced = true;
          dart.vel.x *= -0.14;
          dart.vel.z *= -0.14;
          dart.vel.y = Math.min(dart.vel.y * 0.15, 0.4);
          dart.gravity = 12.5;
          // Swap intact mesh to crumpled paper dart immediately on wall impact
          this.worldDynamicGroup.remove(dart.mesh);
          const crumpled = createCrumpledDartMesh(this.weaponMats, 1.35);
          crumpled.position.copy(dart.pos);
          this.worldDynamicGroup.add(crumpled);
          dart.mesh = crumpled;
        } else {
          dart.vel.x = 0;
          dart.vel.z = 0;
        }
      }

      // 3. Floor landing -> stays crumpled & unrecoverable on the stone floor!
      if (dart.pos.y <= 0.025 || dart.life > 7.0) {
        this.sound.playWallThud();
        this.settleCrumpledDartOnFloor(dart);
        this.flyingDarts.splice(i, 1);
        continue;
      }

      dart.mesh.position.copy(dart.pos);
      if (!dart.bounced && dart.vel.lengthSq() > 0.01) {
        _v3.copy(dart.pos).add(dart.vel);
        _lookMat.lookAt(dart.pos, _v3, _up);
        dart.mesh.quaternion.setFromRotationMatrix(_lookMat);
      } else if (dart.bounced) {
        dart.mesh.rotation.x += dt * 7;
        dart.mesh.rotation.z += dt * 5;
      }
    }
  }

  private handleTargetHit(
    target: FloatingTarget,
    dart: FlyingDart,
    worldHitPoint: THREE.Vector3,
    radialDist: number,
  ) {
    this.shotsHit += 1;
    const normR = radialDist / target.radius;
    const isBullseye = normR <= 0.32;
    const points = isBullseye ? 100 : normR <= 0.65 ? 50 : 25;
    this.score += points;
    if (isBullseye) this.bullseyes += 1;

    this.hitMarker = isBullseye ? 'bullseye' : 'hit';
    this.hitMarkerTimer = 0.28;
    this.sound.playTargetHit(isBullseye);
    this.spawnImpactBurst(worldHitPoint, isBullseye);

    this.worldDynamicGroup.remove(dart.mesh);
    const localPos = target.group.worldToLocal(worldHitPoint.clone());
    localPos.z = Math.sign(localPos.z || 1) * 0.055;
    dart.mesh.position.copy(localPos);
    dart.mesh.rotation.set(0, localPos.z > 0 ? 0 : Math.PI, 0);
    target.group.add(dart.mesh);

    target.state = 'hit_spin';
    target.hitTimer = 0;
    target.spinSpeed = isBullseye ? 18 : 13;

    this.showToast(
      isBullseye ? `NO CENTRO! +${points} pts` : `ALVO ATINGIDO! +${points} pts`,
      isBullseye ? 'gold' : 'default',
    );
    this.emitHud();
  }

  /** Missed darts settle crumpled/flattened on the floor and CANNOT be recovered */
  private settleCrumpledDartOnFloor(dart: FlyingDart) {
    this.worldDynamicGroup.remove(dart.mesh);
    const crumpled = createCrumpledDartMesh(this.weaponMats, 1.38);
    crumpled.position.set(dart.pos.x, 0.018, dart.pos.z);
    crumpled.rotation.set(0, Math.random() * Math.PI * 2, 0);
    this.worldDynamicGroup.add(crumpled);
    this.crumpledDarts.push(crumpled);

    // Keep debris count bounded for long sessions
    if (this.crumpledDarts.length > 50) {
      const oldest = this.crumpledDarts.shift();
      if (oldest) this.worldDynamicGroup.remove(oldest);
    }
  }

  private updatePickupsAndProximity(dt: number, elapsed: number) {
    let prompt: string | null = null;
    let promptTone: 'default' | 'better' | 'worse' | 'item' | 'crate' = 'default';

    for (const p of this.pickups) {
      if (p.collected) continue;

      const floatChild = p.group.getObjectByName('pickupFloat');
      if (floatChild) {
        floatChild.rotation.y = elapsed * 1.25;
        floatChild.position.y = 0.58 + Math.sin(elapsed * 2.4 + p.x) * 0.09;
      }

      // Gently bob & spin the 3D green/red comparison arrow above floor weapons
      if (p.kind === 'weapon') {
        const arrow = p.group.getObjectByName('comparisonArrow');
        if (arrow) {
          arrow.position.y = 1.26 + Math.sin(elapsed * 3.8 + p.z) * 0.08;
          arrow.rotation.y = elapsed * 2.2;
        }
      }

      const dist = Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z);

      if (p.kind === 'weapon' && p.weaponLevel) {
        // Weapons NEVER auto-swap on walk-over — user must choose by pressing E!
        if (dist <= 3.2 && p.weaponLevel !== this.weaponLevel) {
          const isBetter = p.weaponLevel > this.weaponLevel;
          prompt = `[E] Trocar por ${p.label} — ${isBetter ? '▲ MELHOR' : '▼ PIOR'}`;
          promptTone = isBetter ? 'better' : 'worse';
        }
      } else if (p.kind === 'mouthpiece' && p.mouthpieceLevel) {
        const isUpgrade = p.mouthpieceLevel > this.mouthpieceLevel;
        if (dist <= 1.25 && isUpgrade) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt = isUpgrade
            ? `[E] ou passe por cima: ${p.label}`
            : `${p.label} (Seu bocal atual já é superior)`;
          promptTone = isUpgrade ? 'better' : 'worse';
        }
      } else {
        // Porta-Dardos & scarce ammo packs can be picked up on walk-over or E
        if (dist <= 1.25) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt = `[E] ou passe por cima: ${p.label}`;
          promptTone = 'item';
        }
      }
    }

    // Hidden floor paper sheets (NOT marked on radar — walk over or press E to collect)
    for (const s of this.paperSheetsOnFloor) {
      if (s.collected) continue;
      const dist = Math.hypot(this.playerPos.x - s.x, this.playerPos.z - s.z);
      if (dist <= 1.25) {
        this.collectFloorPaperSheet(s);
      } else if (dist <= 2.6 && !prompt) {
        prompt = '[E] ou passe por cima: Coletar Folha de Papel';
        promptTone = 'item';
      }
    }

    // Wooden supply crates -> interactive crafting workbenches
    if (!prompt) {
      for (const c of CRATE_WORKBENCHES) {
        const dist = Math.hypot(this.playerPos.x - c.x, this.playerPos.z - c.z);
        if (dist <= 2.45) {
          if (this.paperSheets > 0 || this.paperStrips > 0) {
            prompt = `[E] Usar Caixote — Bancada de Dardos (${this.paperSheets} folha${this.paperSheets === 1 ? '' : 's'}, ${this.paperStrips} tira${this.paperStrips === 1 ? '' : 's'})`;
          } else {
            prompt = '[E] Usar Caixote — Bancada de Dardos (Procure folhas pelo chão)';
          }
          promptTone = 'crate';
          break;
        }
      }
    }

    // Update intact pure white collectible darts dropped where targets were destroyed
    for (const d of this.collectibleDrops) {
      if (d.collected) continue;

      if (d.y > 0.28 || d.vy > 0) {
        d.vy -= 11.2 * dt;
        d.y += d.vy * dt;
        if (d.y <= 0.28) {
          d.y = 0.28;
          if (d.bounces < 1 && Math.abs(d.vy) > 1.2) {
            d.vy = Math.abs(d.vy) * 0.34;
            d.bounces += 1;
          } else {
            d.vy = 0;
          }
        }
      }

      const floatChild = d.mesh.getObjectByName('dropFloat');
      if (floatChild) {
        const settled = d.y <= 0.29 && d.vy === 0;
        floatChild.position.y = d.y + (settled ? Math.sin(elapsed * 3.2 + d.x) * 0.055 : 0);
        floatChild.rotation.y = elapsed * 2.25;
      }

      const dist = Math.hypot(this.playerPos.x - d.x, this.playerPos.z - d.z);
      if (dist <= 1.38 && this.reserveDarts < this.getReserveMax()) {
        this.collectDroppedDart(d);
      } else if (dist <= 2.8 && !prompt) {
        prompt =
          this.reserveDarts < this.getReserveMax()
            ? '[E] ou passe por cima: Coletar Dardo do Alvo (+1)'
            : 'Reserva de dardos cheia';
        promptTone = 'item';
      }
    }

    this.nearbyPrompt = prompt;
    this.nearbyPromptTone = promptTone;
  }

  private updateCraftingState(dt: number) {
    if (this.activeCrate) {
      this.camera.position.copy(this.craftCamPos);
      this.camera.lookAt(this.craftCamLookAt);
    }

    let progress = 0;
    if (this.craftingStage !== 'idle') {
      this.craftingTimer += dt;
      progress = Math.min(1, this.craftingTimer / Math.max(0.01, this.craftingDuration));
    }

    this.craftingRig.update(dt, this.craftingStage, progress, this.paperStrips, {
      onPlayCutSound: () => this.sound.playPaperCut(),
      onPlayPaperRustle: () => this.sound.playPaperRustle(),
      onPlayPaperFold: () => this.sound.playPaperFold(),
      onPlayDartLick: () => this.sound.playDartLickSeal(),
    });

    if (this.craftingStage === 'slicing' && progress >= 1) {
      this.paperStrips += 4;
      this.craftingStage = 'idle';
      this.craftingTimer = 0;
      this.craftingRig.syncStackVisibility(this.paperStrips);
      this.sound.playPaperRustle();
      this.showToast('Folha recortada em 4 tiras! Clique nas tiras para criar dardos.', 'gold');
      this.emitHud();
    } else if (this.craftingStage === 'folding' && progress >= 1) {
      this.craftingStage = 'flying_to_hud';
      this.craftingTimer = 0;
      this.craftingDuration = 0.56;
      this.sound.playCraftComplete();
      this.emitHud();
    } else if (this.craftingStage === 'flying_to_hud' && progress >= 1) {
      this.reserveDarts = Math.min(this.getReserveMax(), this.reserveDarts + 1);
      this.ammoPulseId += 1;
      this.craftingStage = 'idle';
      this.craftingTimer = 0;
      this.sound.playPickup('dart');
      this.emitHud();
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.worldDynamicGroup.remove(p.sprite);
        (p.sprite.material as THREE.SpriteMaterial).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vel.y -= p.gravity * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      const s = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.sprite.scale.setScalar(s);
      (p.sprite.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.85;
    }
  }

  private checkVictoryCondition() {
    const alive = this.targets.filter((t) => t.state !== 'destroyed').length;
    if (alive === 0 && this.phase === 'playing') {
      this.phase = 'victory';
      this.wasPointerLocked = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.sound.playPickup('weapon');
      this.emitHud();
    }
  }

  private checkOutOfAmmo(dt: number) {
    if (this.phase !== 'playing') return;
    const targetsLeft = this.targets.filter((t) => t.state !== 'destroyed').length;
    if (targetsLeft === 0) return;

    const dropsAvailable = this.collectibleDrops.filter((d) => !d.collected).length;
    const ammoPacksAvailable = this.pickups.filter(
      (p) => !p.collected && (p.kind === 'ammo' || p.kind === 'quiver'),
    ).length;
    const floorSheetsAvailable = this.paperSheetsOnFloor.filter((s) => !s.collected).length;
    const craftablePotential = this.paperSheets + this.paperStrips + floorSheetsAvailable;

    if (
      this.loadedDarts === 0 &&
      this.reserveDarts === 0 &&
      this.flyingDarts.length === 0 &&
      dropsAvailable === 0 &&
      ammoPacksAvailable === 0 &&
      craftablePotential === 0
    ) {
      this.outOfAmmoDelay += dt;
      if (this.outOfAmmoDelay > 1.2) {
        this.phase = 'out_of_ammo';
        this.wasPointerLocked = false;
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
        this.emitHud();
      }
    } else {
      this.outOfAmmoDelay = 0;
    }
  }

  private emitHud() {
    const spec = WEAPON_SPECS[this.weaponLevel];
    const targetsRemaining = this.targets.filter((t) => t.state !== 'destroyed').length;
    const recoverableDartsCount = this.collectibleDrops.filter((d) => !d.collected).length;

    this.onHudChange({
      phase: this.phase,
      weaponLevel: this.weaponLevel,
      unlockedWeapons: [...this.unlockedWeapons],
      hasQuiver: this.hasQuiver,
      mouthpieceLevel: this.mouthpieceLevel,
      loadedDarts: this.loadedDarts,
      chamberCapacity: spec.capacity,
      reserveDarts: this.reserveDarts,
      reserveMax: this.getReserveMax(),
      paperSheets: this.paperSheets,
      paperStrips: this.paperStrips,
      craftingStage: this.craftingStage,
      craftingProgress:
        this.craftingStage === 'idle'
          ? 0
          : Math.min(1, this.craftingTimer / Math.max(0.01, this.craftingDuration)),
      ammoPulseId: this.ammoPulseId,
      posture: this.posture,
      aimProgress: this.aimProgress,
      reloadProgress:
        this.posture === 'reloading' ? Math.min(1, this.reloadTimer / this.reloadDuration) : 0,
      score: this.score,
      targetsRemaining,
      targetsTotal: this.targets.length,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      bullseyes: this.bullseyes,
      elapsedSeconds: this.elapsedSeconds,
      recoverableDartsCount,
      nearbyPrompt: this.nearbyPrompt,
      nearbyPromptTone: this.nearbyPromptTone,
      hintText: this.hintText,
      hitMarker: this.hitMarker,
      toast: this.toast,
      muted: this.sound.isMuted(),
      pointerLocked: this.pointerLocked,
      menuShowcaseWeapon: this.menuShowcaseWeapon,
      mouseSensitivity: this.mouseSensitivity,
    });
  }

  private emitRadar() {
    // Radar shows maze walls, player direction, active floating targets, and wooden crafting crates!
    // Weapons, dart refills, Porta-Dardos, Bocais, dropped darts, and paper sheets stay hidden from radar.
    const blips: RadarBlip[] = [];
    for (const c of CRATE_WORKBENCHES) {
      blips.push({ x: c.x, z: c.z, type: 'crate' });
    }
    for (const t of this.targets) {
      if (t.state === 'alive') {
        blips.push({ x: t.group.position.x, z: t.group.position.z, type: 'target' });
      }
    }
    this.onRadarChange({
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      cellSize: CELL_SIZE,
      grid: MAZE_GRID,
      blips,
    });
  }

  // --- Main Render Loop with Software-WebGL afterDraw Pacing ---

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private renderMainMenuShowcases(dt: number) {
    this.menuShowcaseTime += dt;
    this.menuWeaponCycleTimer += dt;

    // Automatically cycle through all 6 PVC weapons every 3.4s on the left menu showcase
    if (this.menuWeaponCycleTimer >= 3.4) {
      this.menuWeaponCycleTimer = 0;
      const next = ((this.menuShowcaseWeapon % 6) + 1) as WeaponLevel;
      this.menuShowcaseWeapon = next;
      ([1, 2, 3, 4, 5, 6] as WeaponLevel[]).forEach((lvl) => {
        this.menuWeaponModels[lvl].visible = lvl === next;
      });
      this.emitHud();
    }

    // Smooth turntable rotation for the left PVC weapon showcase
    this.menuWeaponAnchor.rotation.y = this.menuShowcaseTime * 0.95;
    this.menuWeaponAnchor.rotation.x = Math.sin(this.menuShowcaseTime * 0.7) * 0.16;
    this.menuWeaponAnchor.rotation.z = Math.cos(this.menuShowcaseTime * 0.55) * 0.08;
    this.menuWeaponAnchor.position.y = Math.sin(this.menuShowcaseTime * 1.6) * 0.02;

    // Diverse multi-axis weightless floating tumble for the right 3D paper cone dart!
    const t = this.menuShowcaseTime;
    this.menuDartAnchor.rotation.x = t * 0.78 + Math.sin(t * 0.52) * 0.9;
    this.menuDartAnchor.rotation.y = t * 1.12 + Math.cos(t * 0.41) * 0.85;
    this.menuDartAnchor.rotation.z = Math.sin(t * 0.67) * 1.15 + t * 0.34;
    this.menuDartAnchor.position.set(
      Math.sin(t * 0.9) * 0.025,
      Math.cos(t * 1.35) * 0.032,
      Math.sin(t * 0.65) * 0.02,
    );

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w < 640) return; // Clean mobile fallback

    const sideW = Math.floor(w * 0.29);
    const viewY = Math.floor(h * 0.16);
    const viewH = Math.floor(h * 0.68);
    const aspect = Math.max(0.5, sideW / Math.max(1, viewH));

    this.renderer.setScissorTest(true);

    // Left viewport: Rotating PVC Weapons
    this.menuWeaponCam.aspect = aspect;
    this.menuWeaponCam.updateProjectionMatrix();
    this.renderer.setViewport(16, viewY, sideW, viewH);
    this.renderer.setScissor(16, viewY, sideW, viewH);
    this.renderer.clearDepth();
    this.renderer.render(this.menuWeaponScene, this.menuWeaponCam);

    // Right viewport: Weightless Tumbling 3D Paper Dart
    this.menuDartCam.aspect = aspect;
    this.menuDartCam.updateProjectionMatrix();
    this.renderer.setViewport(w - sideW - 16, viewY, sideW, viewH);
    this.renderer.setScissor(w - sideW - 16, viewY, sideW, viewH);
    this.renderer.clearDepth();
    this.renderer.render(this.menuDartScene, this.menuDartCam);

    // Restore full viewport
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, w, h);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    if (this.phase === 'menu') {
      this.menuOrbitTime += dt * 0.45;
      const spawn = cellToWorld(PLAYER_SPAWN.col, PLAYER_SPAWN.row);
      const target1 = cellToWorld(TARGET_SPAWNS[0].col, TARGET_SPAWNS[0].row);
      // Frame the sunlit mossy corridor with Target #1 on the right and wooden workbench crate on lower-left
      this.camera.fov = 62;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        spawn.x - 0.65 + Math.sin(this.menuOrbitTime * 0.6) * 0.08,
        1.52 + Math.sin(this.menuOrbitTime * 0.85) * 0.04,
        spawn.z - 0.14 + Math.cos(this.menuOrbitTime * 0.5) * 0.05,
      );
      this.camera.lookAt(target1.x, 1.56, spawn.z - 1.55);
      this.menuDioramaGroup.visible = true;
      this.weaponPivot.visible = false;
      this.craftingRig.group.visible = false;
      this.updateTargets(dt, now / 1000);
    } else if (this.phase === 'crafting') {
      this.menuDioramaGroup.visible = false;
      this.weaponPivot.visible = false;
      this.craftingRig.group.visible = true;
      this.elapsedSeconds += dt;
      this.updateCraftingState(dt);
      this.updateTargets(dt, this.elapsedSeconds);
      this.updateParticles(dt);

      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.toast = null;
      }

      this.hudThrottle += dt;
      if (this.hudThrottle >= 0.05) {
        this.hudThrottle = 0;
        this.emitHud();
      }
    } else if (this.phase === 'playing') {
      this.menuDioramaGroup.visible = false;
      this.weaponPivot.visible = true;
      this.craftingRig.group.visible = false;
      this.elapsedSeconds += dt;

      const moveSpeedNorm = this.updatePlayerMovement(dt);
      this.updateWeaponStateMachine(dt, moveSpeedNorm);
      this.updateTargets(dt, this.elapsedSeconds);
      this.updateFlyingDarts(dt);
      this.updatePickupsAndProximity(dt, this.elapsedSeconds);
      this.updateParticles(dt);
      this.checkOutOfAmmo(dt);

      if (this.hitMarkerTimer > 0) {
        this.hitMarkerTimer -= dt;
        if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
      }
      if (this.hintTimer > 0) {
        this.hintTimer -= dt;
        if (this.hintTimer <= 0) this.hintText = null;
      }
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.toast = null;
      }

      this.hudThrottle += dt;
      if (this.hudThrottle >= 0.05) {
        this.hudThrottle = 0;
        this.emitHud();
      }
      this.radarThrottle += dt;
      if (this.radarThrottle >= 0.065) {
        this.radarThrottle = 0;
        this.emitRadar();
      }
    } else {
      this.menuDioramaGroup.visible = false;
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, w, h);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);

    this.clearDynamicWorld();
    this.craftingRig.dispose();
    this.mazeDispose();
    this.weaponMats.dispose();
    this.textures.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
