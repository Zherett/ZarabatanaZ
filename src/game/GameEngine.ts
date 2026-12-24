import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AtmosphereController, TimeOfDayPreset } from './atmosphere';
import { SoundEngine } from './audio';
import { createGlassBottleModel } from './bottleModel';
import { createBrownCapyCanModel, createPobrickersBarModel } from './consumableModels';
import { createCanModel } from './canModel';
import { getConstructionPropBoxes } from './constructionProps';
import { createScissorsPickupMesh } from './scissorsModels';
import {
  createCardboardRobotModel,
  createHealthBoostPickupMesh,
  createRobotAmmoCrateMesh,
  RobotModelInstance,
  RobotVariant,
} from './robotModels';
import {
  buildCanRangeGeometry,
  buildCanTargetSpawns,
  CAN_RANGE_AMMO_STATION,
  CAN_RANGE_PLAYER_SPAWN,
  CAN_RANGE_PROPS,
  isPointInsideCanRangeSolid,
  resolveCanRangePlayerCollision,
} from './canRange';
import {
  applyHandPose,
  createStylizedCharacterAvatar,
  StylizedCharacterAvatar,
  updateLocalPlayerBodyRig,
  updateStylizedCharacterAvatar,
} from './characterModels';
import { CraftingBenchRig } from './crafting';
import {
  buildGalleryRangeGeometry,
  GALLERY_RANGE_AMMO_STATION,
  GALLERY_RANGE_PLAYER_SPAWN,
  GalleryRailTarget,
  GalleryScoreboardData,
  GalleryWallInteractable,
  isPointInsideGalleryRangeSolid,
  resolveGalleryRangePlayerCollision,
} from './galleryRange';
import {
  BALLOON_ROAM_CELLS,
  buildMazeGeometry,
  CELL_SIZE,
  cellToWorld,
  CHEST_SPAWNS_FREE,
  CHEST_SPAWNS_TIME,
  CRATE_WORKBENCHES,
  CrateWorkbenchDef,
  DRONE_PATROL_CELLS,
  findVaultCandidate,
  FREE_TARGET_SPAWNS,
  getGridForMode,
  getSpiderClimbSurfaceY,
  getSupportGroundY,
  HALF_WALL_TOP,
  isPointInsideWall,
  isPointOnHalfWall,
  MAZE_GRID,
  PAPER_SHEET_SPAWNS,
  PICKUP_SPAWNS_FREE,
  PICKUP_SPAWNS_TIME,
  PLAYER_SPAWN,
  PLAYER_SPAWN_POINTS,
  RANDOM_WEAPON_SPAWN_CELLS,
  resolveMazeCollision,
  resolvePlatformBoxesCollision,
  SolidPlatformBox,
  TARGET_SPAWNS,
  WALL_THICKNESS,
} from './maze';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  CoopEntityHitPayload,
  LocalNetworkPlayerPayload,
  PlayerDamagedPayload,
  RemoteDartPayload,
} from './multiplayer';
import {
  ActiveBoostHud,
  ActiveSlotNumber,
  AMMO_HOLDER_SPECS,
  AmmoHolderKind,
  ArsenalWeaponId,
  AttachmentKind,
  BAG_SPECS,
  BagLevel,
  BOOST_SPECS,
  BoostKind,
  CraftingStage,
  DEFAULT_GAME_SETTINGS,
  DEFAULT_GAMEPAD_BINDINGS,
  DoubleHitBanner,
  formatGamepadButtonLabel,
  formatKeyCodeLabel,
  GameHudState,
  GameMode,
  GamepadAction,
  GamepadNavAction,
  GamePhase,
  GameSettings,
  HudToast,
  KillFeedItem,
  MOUTHPIECE_SPECS,
  MouthpieceLevel,
  MULTIPLAYER_MODE_SPECS,
  MultiplayerMode,
  MultiplayerScoreEntry,
  RadarBlip,
  RadarSnapshot,
  ReloadSource,
  RemotePlayerState,
  ROBOT_DIFFICULTY_SPECS,
  RobotDifficulty,
  RobotDifficultySpec,
  SCISSORS_SPECS,
  ScissorsLevel,
  TARGET_SIZE_SPECS,
  TargetSize,
  TIER_AURA_SPECS,
  WEAPON_SPECS,
  WeaponLevel,
  WeaponPosture,
  WeaponSlotItem,
  WorkshopItemId,
} from './types';
import { preloadKarambitModel } from './karambitModel';
import {
  createBagPickupMesh,
  createBalloonTargetMesh,
  createBeltHolderMesh,
  createBoostPickupMesh,
  createCardboardKarambitModel,
  createCollectibleDartDrop,
  createCrumpledDartMesh,
  createDrumHolderMesh,
  createFirstPersonHands,
  createFloorPaperSheetMesh,
  createFlyingDroneMesh,
  createItemShowcaseMesh,
  createLootChestMesh,
  createMenuCrateDiorama,
  createMouthpieceMesh,
  createPaperDartMesh,
  createPaperStripBundleMesh,
  createPickupDisplay,
  createQuiverMesh,
  createWeaponMaterials,
  createWeaponModel,
  disposeObject3D,
  FirstPersonHands,
  FIVE_BARREL_OFFSETS,
  PickupVisualKind,
  SHOEBOX_COLOR_ORDER,
  updateBagPickupVisual,
  updatePickupComparisonArrow,
  updatePickupTierAura,
  updateWeaponChamberVisuals,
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

const TARGET_RESPAWN_SECONDS = 18;
const CHEST_RESPAWN_SECONDS = TARGET_RESPAWN_SECONDS * 2; // 36s (double target respawn time!)
const BALLOON_RESPAWN_SECONDS = 14;
const DRONE_RESPAWN_SECONDS = 34;
const SETTINGS_STORAGE_KEY = 'zarabatanaz_settings_v1';
const HIDDEN_SLIDE_TUNING_KEY = 'zarabatanaz_slide_tuning_v1';

interface HiddenSlideTuning {
  slideDuration: number;
  slideStartSpeed: number;
  slideEndSpeed: number;
  prevSlideDuration: number;
  prevSlideStartSpeed: number;
  prevSlideEndSpeed: number;
}

const DEFAULT_HIDDEN_SLIDE_TUNING: HiddenSlideTuning = {
  // Slightly shorter slide reach (~9% reduction) while covertly keeping previous baseline saved
  slideDuration: 0.90,
  slideStartSpeed: 9.0,
  slideEndSpeed: 3.15,
  prevSlideDuration: 0.98,
  prevSlideStartSpeed: 9.6,
  prevSlideEndSpeed: 3.4,
};

function loadHiddenSlideTuning(): HiddenSlideTuning {
  try {
    const raw = window.localStorage.getItem(HIDDEN_SLIDE_TUNING_KEY);
    if (!raw) {
      window.localStorage.setItem(HIDDEN_SLIDE_TUNING_KEY, JSON.stringify(DEFAULT_HIDDEN_SLIDE_TUNING));
      return { ...DEFAULT_HIDDEN_SLIDE_TUNING };
    }
    const p = JSON.parse(raw) as Partial<HiddenSlideTuning>;
    const merged: HiddenSlideTuning = {
      slideDuration:
        typeof p.slideDuration === 'number'
          ? THREE.MathUtils.clamp(p.slideDuration, 0.55, 1.35)
          : DEFAULT_HIDDEN_SLIDE_TUNING.slideDuration,
      slideStartSpeed:
        typeof p.slideStartSpeed === 'number'
          ? THREE.MathUtils.clamp(p.slideStartSpeed, 6.5, 12.0)
          : DEFAULT_HIDDEN_SLIDE_TUNING.slideStartSpeed,
      slideEndSpeed:
        typeof p.slideEndSpeed === 'number'
          ? THREE.MathUtils.clamp(p.slideEndSpeed, 2.2, 5.5)
          : DEFAULT_HIDDEN_SLIDE_TUNING.slideEndSpeed,
      prevSlideDuration: DEFAULT_HIDDEN_SLIDE_TUNING.prevSlideDuration,
      prevSlideStartSpeed: DEFAULT_HIDDEN_SLIDE_TUNING.prevSlideStartSpeed,
      prevSlideEndSpeed: DEFAULT_HIDDEN_SLIDE_TUNING.prevSlideEndSpeed,
    };
    window.localStorage.setItem(HIDDEN_SLIDE_TUNING_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return { ...DEFAULT_HIDDEN_SLIDE_TUNING };
  }
}

function loadSavedSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS, gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS } };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const savedGp = parsed.gamepadBindings ?? {};
    return {
      inputDisplayMode: parsed.inputDisplayMode === 'gamepad' ? 'gamepad' : 'keyboard',
      gamepadIconStyle: parsed.gamepadIconStyle === 'xbox' ? 'xbox' : 'ps',
      sprintMode: parsed.sprintMode === 'toggle' ? 'toggle' : 'hold',
      crouchMode: parsed.crouchMode === 'hold' ? 'hold' : 'toggle',
      keepSprintAfterSlide:
        typeof parsed.keepSprintAfterSlide === 'boolean' ? parsed.keepSprintAfterSlide : true,
      aimStyle: parsed.aimStyle === 'weapon_sight' ? 'weapon_sight' : 'crosshair',
      adsSensitivity:
        typeof parsed.adsSensitivity === 'number'
          ? THREE.MathUtils.clamp(parsed.adsSensitivity, 0.2, 1.5)
          : DEFAULT_GAME_SETTINGS.adsSensitivity,
      sniperAdsSensitivity:
        typeof parsed.sniperAdsSensitivity === 'number'
          ? THREE.MathUtils.clamp(parsed.sniperAdsSensitivity, 0.15, 1.5)
          : DEFAULT_GAME_SETTINGS.sniperAdsSensitivity,
      soundProfile: parsed.soundProfile === 'digital' ? 'digital' : 'real',
      autoReload: typeof parsed.autoReload === 'boolean' ? parsed.autoReload : false,
      centerDot: typeof parsed.centerDot === 'boolean' ? parsed.centerDot : false,
      leftHandedMode: typeof parsed.leftHandedMode === 'boolean' ? parsed.leftHandedMode : false,
      showTelemetry: typeof parsed.showTelemetry === 'boolean' ? parsed.showTelemetry : false,
      autoLootPaper: typeof parsed.autoLootPaper === 'boolean' ? parsed.autoLootPaper : true,
      autoLootAttachments:
        typeof parsed.autoLootAttachments === 'boolean' ? parsed.autoLootAttachments : true,
      autoLootDarts: typeof parsed.autoLootDarts === 'boolean' ? parsed.autoLootDarts : true,
      interactKey: typeof parsed.interactKey === 'string' && parsed.interactKey ? parsed.interactKey : 'KeyE',
      inventoryKey: typeof parsed.inventoryKey === 'string' && parsed.inventoryKey ? parsed.inventoryKey : 'KeyI',
      inspectKey: typeof parsed.inspectKey === 'string' && parsed.inspectKey ? parsed.inspectKey : 'KeyJ',
      meleeKey: typeof parsed.meleeKey === 'string' && parsed.meleeKey ? parsed.meleeKey : 'KeyV',
      chocolateKey:
        typeof parsed.chocolateKey === 'string' && parsed.chocolateKey ? parsed.chocolateKey : 'Digit4',
      energyKey:
        typeof parsed.energyKey === 'string' && parsed.energyKey ? parsed.energyKey : 'Digit5',
      nextWeaponBind:
        typeof parsed.nextWeaponBind === 'string' && parsed.nextWeaponBind
          ? parsed.nextWeaponBind
          : 'WheelUp',
      prevWeaponBind:
        typeof parsed.prevWeaponBind === 'string' && parsed.prevWeaponBind
          ? parsed.prevWeaponBind
          : 'WheelDown',
      gamepadEnabled: typeof parsed.gamepadEnabled === 'boolean' ? parsed.gamepadEnabled : true,
      gamepadSensitivity:
        typeof parsed.gamepadSensitivity === 'number'
          ? THREE.MathUtils.clamp(parsed.gamepadSensitivity, 0.4, 2.5)
          : 1.0,
      gamepadDeadzone:
        typeof parsed.gamepadDeadzone === 'number'
          ? THREE.MathUtils.clamp(parsed.gamepadDeadzone, 0.05, 0.35)
          : 0.15,
      gamepadInvertY: typeof parsed.gamepadInvertY === 'boolean' ? parsed.gamepadInvertY : false,
      gamepadVibration:
        typeof parsed.gamepadVibration === 'boolean' ? parsed.gamepadVibration : true,
      gamepadBindings: {
        ...DEFAULT_GAMEPAD_BINDINGS,
        ...(typeof savedGp === 'object' ? savedGp : {}),
      },
    };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS, gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS } };
  }
}

interface FloatingTarget {
  id: number;
  group: THREE.Group;
  discMesh: THREE.Mesh;
  discMat: THREE.MeshStandardMaterial;
  stuckDarts: THREE.Object3D[];
  baseX: number;
  baseY: number;
  baseZ: number;
  baseRadius: number;
  radius: number;
  sizeTier: TargetSize;
  moveAxis: 'none' | 'x' | 'z';
  moveAmp: number;
  moveSpeed: number;
  wallMount?: 'north' | 'south' | 'east' | 'west';
  fixedYaw: number;
  phaseOffset: number;
  state: 'alive' | 'hit_spin' | 'destroyed';
  hitTimer: number;
  spinSpeed: number;
  respawnTimer: number;
}

interface RoamingBalloon {
  id: number;
  group: THREE.Group;
  mat: THREE.MeshPhysicalMaterial;
  dispose: () => void;
  x: number;
  y: number;
  z: number;
  baseY: number;
  targetX: number;
  targetZ: number;
  speed: number;
  radius: number;
  phaseOffset: number;
  colorHex: number;
  state: 'alive' | 'popped';
  respawnTimer: number;
  isVant?: boolean;
}

interface FlyingDrone {
  id: number;
  group: THREE.Group;
  rotors: THREE.Object3D[];
  dispose: () => void;
  x: number;
  y: number;
  z: number;
  baseY: number;
  targetX: number;
  targetZ: number;
  waypoints: { x: number; z: number }[];
  speed: number;
  radius: number;
  phaseOffset: number;
  state: 'alive' | 'destroyed';
  respawnTimer: number;
}

interface ActiveChest {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  group: THREE.Group;
  lidPivot: THREE.Group;
  glowRing: THREE.Mesh;
  dispose: () => void;
  opened: boolean;
  lidAngle: number;
  respawnTimer: number;
  revealMesh: THREE.Group | null;
  revealTimer: number;
  revealDuration: number;
}

interface ActivePickup {
  id: string;
  kind: PickupVisualKind | 'health_pack';
  weaponLevel?: WeaponLevel;
  weaponLoadedDarts?: number;
  weaponAmmoHolder?: AmmoHolderKind;
  weaponHolderDarts?: number;
  weaponMouthpieceLevel?: MouthpieceLevel;
  mouthpieceLevel?: Exclude<MouthpieceLevel, 0>;
  scissorsLevel?: Exclude<ScissorsLevel, 0>;
  forcedBagLevel?: 1 | 2 | 3;
  holderDarts?: number;
  ammoAmount?: number;
  stripAmount?: number;
  sheetAmount?: number;
  label: string;
  x: number;
  z: number;
  popFromX?: number;
  popFromY?: number;
  popFromZ?: number;
  popProgress?: number;
  noAutoLootUntil?: number;
  group: THREE.Group;
  collected: boolean;
}

interface FlyingDart {
  mesh: THREE.Group;
  originPos: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  gravity: number;
  drag: number;
  life: number;
  trailTimer: number;
  bounced: boolean;
  isSniper: boolean;
  pierceRemaining: number;
  hitBalloonIds: Set<number>;
  hitPointsTotal: number;
  hitLabels: string[];
}

interface EnemyDart {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  gravity: number;
  drag: number;
  life: number;
}

interface ActiveRobot {
  id: number;
  variant: RobotVariant;
  model: RobotModelInstance;
  x: number;
  y: number;
  z: number;
  bodyYaw: number;
  headYaw: number; // Relative to bodyYaw, clamped to [-PI/4, +PI/4] (±45°)
  legPhase: number;
  spiderOrder?: number; // 1..5 for the 5 Cardboard Spider Robots
  hitsRemaining: number;
  hitsMax: number;
  moveSpeed: number;
  visionRange: number;
  proximityRange: number;
  state: 'patrol' | 'investigate' | 'chase';
  awareness: number; // 0..1 stealth detection progress
  investigateX: number;
  investigateZ: number;
  investigateTimer: number;
  speedBoostTimer: number; // 4s burst when hearing a balloon pop
  recentPlayerTimer: number; // remembers spotting/bumping player nearby so distant balloon is ignored
  spottedReactionTimer: number; // 0.8s tanks, 0.6s spider, 0.4s boss before firing 1st shot
  hadVisualLastFrame: boolean;
  waypoints: Array<{ x: number; z: number }>;
  repathTimer: number;
  stuckTimer: number;
  patrolTargetX: number;
  patrolTargetZ: number;
  lastSeenX: number;
  lastSeenZ: number;
  lostSightTimer: number;
  scanPhase: number;
  shotsInClip: number;
  clipMax: number;
  shotCooldown: number;
  reloadTimer: number;
  reloadDuration: number;
  hitFlashTimer: number;
  stepSoundTimer: number;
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
  respawnTimer: number;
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

/** Static crate-workbench + modular construction-prop collision boxes (computed once) */
const CRATE_ONLY_BOXES: SolidPlatformBox[] = [
  ...CRATE_WORKBENCHES.map((c) => ({
    x: c.x,
    z: c.z,
    halfW: c.size * 0.5,
    halfD: c.size * 0.5,
    topY: c.size,
    rotY: c.rotY,
  })),
  ...getConstructionPropBoxes(),
];

export class GameEngine {
  private container: HTMLElement;
  private onHudChange: (state: GameHudState) => void;
  private onRadarChange: (snapshot: RadarSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private atmosphere: AtmosphereController;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private weaponMats: WeaponMaterials;
  private sound = new SoundEngine();

  // First-person viewmodel root (mirrored along X in left-handed mode) + weapon rig & crafting rig
  private viewModelRoot = new THREE.Group();
  private weaponPivot = new THREE.Group();
  private currentWeaponGroup: THREE.Group | null = null;
  private hands: FirstPersonHands;
  private localBodyRig: StylizedCharacterAvatar;
  private reloadDartMesh: THREE.Group;
  private craftingRig: CraftingBenchRig;

  // Arena & dynamic world collections
  private gameMode: GameMode = 'time_attack';
  private builtArenaMode: GameMode = 'time_attack';
  private mazeGroup: THREE.Group | null = null;
  private mazeDispose: () => void = () => {};
  private targets: FloatingTarget[] = [];
  private robots: ActiveRobot[] = [];
  private dyingRobots: Array<{
    group: THREE.Group;
    dispose: () => void;
    age: number;
    duration: number;
    fallDir: number;
    baseY: number;
    bodyYaw: number;
  }> = [];
  private enemyDarts: EnemyDart[] = [];
  private robotDifficulty: RobotDifficulty = 'normal';
  private robotsDefeated = 0;
  private tanksDefeated = 0;
  private robotsSpawnedCommon = 0;
  private spidersSpawned = 0;
  private spidersDefeated = 0;
  private bossDefeated = false;
  private recentTankKillTimes: number[] = [];
  // Pity / progression counters for Invasão Robótica drops
  private balloonsWithoutMouthpiece2 = 0;
  private balloonsWithoutMouthpiece3 = 0;
  private hasDroppedMouthpiece3FromBalloon = false;
  private chestsWithoutAmmoCrate = 0;
  private robotsTotalGoal = 11;
  private robotSpawnTimer = 60;
  private robotSpawnDuration = 60;
  private bossPhase: 'none' | 'countdown' | 'active' = 'none';
  // Reusable VANT special green crazy-face balloon system (1 active max, 50-90s respawn, 10s enemy reveal)
  private vantRevealTimer = 0;
  private readonly vantRevealDuration = 10.0;
  private readonly vantMinSpawnSeconds = 50;
  private readonly vantMaxSpawnSeconds = 90;
  private galleryInteractables: GalleryWallInteractable[] = [];
  private galleryRailTargets: GalleryRailTarget[] = [];
  private galleryInfiniteMode = false;
  private galleryNotebookHoloGroup: THREE.Group | null = null;
  private gallerySetNotebookMode: ((infinite: boolean, keyLabel?: string) => void) | null = null;
  private galleryUpdateScoreboard: ((data: GalleryScoreboardData) => void) | null = null;
  private galleryRunState: 'idle' | 'running' | 'finished' = 'idle';
  private galleryRunElapsed = 0;
  private galleryRunTargetsHit = 0;
  private galleryAutoResetTimer = 0;
  private galleryAwaitingRiseLock = false;
  private galleryLastRunSeconds: number | null = null;
  private galleryBestRunSeconds: number | null = null;
  private galleryRunHistory: number[] = [];
  private lastNotebookHoloKey = 'E';
  // Discreet floating blue hologram above the focused crafting workbench
  private craftHoloGroup: THREE.Group | null = null;
  private craftHoloTex: THREE.CanvasTexture | null = null;
  private craftHoloCanvas: HTMLCanvasElement | null = null;
  private lastCraftHoloKey = '';
  private canTargets: Array<{
    id: number;
    group: THREE.Group;
    radius: number;
    height: number;
    x: number;
    y: number;
    z: number;
    supportSurfaceY: number;
    rangeMeters: number;
    state: 'standing' | 'falling_upright' | 'knocked' | 'settled';
    vel: THREE.Vector3;
    angVel: THREE.Vector3;
    bounces: number;
  }> = [];
  private balloons: RoamingBalloon[] = [];
  private drones: FlyingDrone[] = [];
  private chests: ActiveChest[] = [];
  private pickups: ActivePickup[] = [];
  private paperSheetsOnFloor: ActivePaperSheet[] = [];
  private flyingDarts: FlyingDart[] = [];
  private collectibleDrops: CollectibleDropDart[] = [];
  private crumpledDarts: THREE.Group[] = [];
  private particles: Particle[] = [];
  private worldDynamicGroup = new THREE.Group();
  private dynamicIdCounter = 1;

  // Player state
  private phase: GamePhase = 'menu';
  private playerPos = new THREE.Vector3();
  private playerYaw = PLAYER_SPAWN.yaw;
  private lastMazeSpawnIdx = -1;
  private playerPitch = 0;
  private readonly eyeHeight = 1.68;
  private readonly playerRadius = 0.45;
  private playerY = 0;
  private playerVy = 0;
  private isGrounded = true;
  private isVaulting = false;
  private vaultTimer = 0;
  private vaultDuration = 0.44;
  private vaultProgress = 0;
  private vaultStartX = 0;
  private vaultStartZ = 0;
  private vaultStartY = 0;
  private vaultEndX = 0;
  private vaultEndZ = 0;
  private vaultPeakY = 0.88;
  private readonly vaultHandPos = new THREE.Vector3(-0.22, -0.14, -0.34);
  private readonly vaultHandRot = new THREE.Euler(-0.78, 0.22, -1.12);
  private walkBobTime = 0;
  private lastStepSin = 0;
  private pointerLocked = false;
  private wasPointerLocked = false;
  private lastCursorX: number | null = null;
  private lastCursorY: number | null = null;
  private mouseSensitivity = 1.0;

  // Sprint, Slide & Stamina state
  private stamina = 100;
  private staminaExhausted = false;
  private staminaRegenDelay = 0;
  private isSprinting = false;
  private sprintToggledOn = false;
  private blockSprintUntilRelease = false;
  private isSliding = false;
  private slideTimer = 0;
  private isCrouching = false;
  private crouchProgress = 0; // 0..1 smooth crouch camera height blend
  private playerHealth = 100;
  private readonly playerMaxHealth = 100;
  private damageFlash = 0;
  // Lightweight first-person attachment equip animation (Quiver/Drum snap+sparks & Mouthpiece screw-on)
  private attachAnimKind: 'none' | 'quiver' | 'drum' | 'belt' | 'mouthpiece' = 'none';
  private beltSwayPhase = 0;
  private beltSwayTilt = 0;
  private prevBeltYaw = 0;
  private attachAnimTimer = 0;
  private attachAnimDuration = 1.28;
  private attachAnimSwapped = false;
  private attachAnimSoundPlayed = false;
  private attachAnimHadOldMouthpiece = false;
  private attachAnimOldRemoved = false;
  private attachAnimHideMouthpiece = false;
  private attachAnimHideAmmoHolder = false;
  private attachAnimOldPropMesh: THREE.Group | null = null;
  private attachAnimPropMesh: THREE.Group | null = null;
  private attachAnimSparks: Array<{
    sprite: THREE.Sprite;
    vel: THREE.Vector3;
    life: number;
    maxLife: number;
  }> = [];
  private hiddenSlideTuning: HiddenSlideTuning = loadHiddenSlideTuning();
  private slideCooldown = 0;
  private slideProgress = 0; // 0..1 smooth blend for crouch, tilt, hands & test leg sprite
  private slideDirX = 0;
  private slideDirZ = -1;
  private slideDustTimer = 0;
  private slideBuffered = false;
  private jumpedWhileSprinting = false;
  private airVelX = 0;
  private airVelZ = 0;
  private lastHorizVelX = 0;
  private lastHorizVelZ = 0;
  private currentSpeedMs = 0;

  // Match start countdown, Sniper feel/rangefinder/sway/breath-hold, full map & live telemetry
  private countdownTimer = 0;
  private lastCountdownBeep = -1;
  private sniperKick = 0;
  private sniperPitchRecoil = 0;
  private sniperRangeMeters: number | null = null;
  private sniperRangeThrottle = 0;
  private sniperSwayPhase = 0;
  private sniperSwayYaw = 0;
  private sniperSwayPitch = 0;
  private sniperSwayPxX = 0;
  private sniperSwayPxY = 0;
  private isHoldingBreath = false;
  private wasHoldingBreath = false;
  private mapOpen = false;
  private smoothedFps = 60;
  private smoothedFrameMs = 16.7;
  /** Dynamic resolution scale (1 = full devicePixelRatio, floor 0.6). Only active while playing on real GPUs. */
  private dynResScale = 1;
  private dynResLowTimer = 0;
  private dynResHighTimer = 0;
  private radarDrawCallback: ((snapshot: RadarSnapshot) => void) | null = null;
  private sniperScopeFrameCallback:
    | ((frame: { opacity: number; swayX: number; swayY: number; kick: number }) => void)
    | null = null;

  // Gamepad API state & UI navigation emitter
  private gamepadConnected = false;
  private prevGamepadButtons: boolean[] = [];
  private gpMoveX = 0;
  private gpMoveZ = 0;
  private gpAimHeld = false;
  private gpSprintHeld = false;
  private gamepadNavCallback: ((action: GamepadNavAction) => void) | null = null;
  private gamepadNavSuspended = false;
  private gpNavDir: 'up' | 'down' | 'left' | 'right' | null = null;
  private gpNavRepeatTimer = 0;

  // Player preferences & chest-exclusive temporary boosts
  private stealthNoiseThrottle = 0;
  private soundRipples: Array<{
    x: number;
    z: number;
    maxRadius: number;
    age: number;
    duration: number;
    kind: 'player' | 'balloon';
  }> = [];
  private settings: GameSettings = loadSavedSettings();
  private boostTimers: Record<BoostKind, number> = {
    stamina: 0,
    combat: 0,
    craft: 0,
    brown_capy: 0,
    pobrickers: 0,
  };
  private boostOrder: BoostKind[] = [];
  private pobrickersRegenAccum = 0;

  // Stored consumable counts (POBRICKERS & Brown Capy) + 1st-person consume animation state
  private pobrickersCount = 0;
  private brownCapyCount = 0;
  private consumeKind: 'pobrickers' | 'brown_capy' | null = null;
  private consumeTimer = 0;
  private consumeDuration = 1.5;
  private consumePropMesh: THREE.Group | null = null;

  // Quick-Shot / No-Scope state (firing without holding ADS)
  private quickFireTimer = 0;
  private quickFireRaiseDuration = 0.13;
  private quickFireTotalDuration = 0.26;
  private quickFireFired = false;

  // Input flags
  private keys = new Set<string>();
  private rightMouseDown = false;
  private aimToggle = false;

  // Two-slot independent weapon loadout & personal bag inventory
  private weaponSlots: [WeaponSlotItem, WeaponSlotItem | null] = [
    {
      id: 'wpn-slot-init',
      level: 1,
      loadedDarts: 1,
      ammoHolder: 'none',
      holderDarts: 0,
      mouthpieceLevel: 0,
    },
    null,
  ];
  private activeSlotIndex: 0 | 1 = 0; // Active blowgun slot index (0 = [2] Primary, 1 = [3] Secondary)
  private activeSlot: ActiveSlotNumber = 2; // 1 = Karambit Melee, 2 = Primary Blowgun, 3 = Secondary Blowgun
  private karambitSpinPivot: THREE.Object3D | null = null;
  private karambitSlashTimer = 0;
  private karambitDrawSpinTimer = 0;
  private readonly karambitDrawSpinDuration = 0.68;
  private weaponSwapTimer = 0;
  private readonly weaponSwapDuration = 0.36;
  private pendingSwapSlot: ActiveSlotNumber | null = null;
  private inspectTimer = 0;
  private inspectDuration = 1.6;
  private inspectTapSoundPlayed = false;
  private inspectStages: Array<{ kind: 'weapon' | 'holder' | 'mouthpiece'; duration: number }> = [];
  private inspectStageIndex = 0;
  private inspectStageTimer = 0;
  private inspectHideAmmoHolder = false;
  private inspectHideMouthpiece = false;
  private inspectPropMesh: THREE.Group | null = null;
  private inspectStageDetached = false;
  private inspectStageReattached = false;
  private inspectStageSoundPlayed = false;
  private inspectHoloGroup: THREE.Group | null = null;
  private inspectHoloMat: THREE.MeshBasicMaterial | null = null;
  private inspectHoloCanvas: HTMLCanvasElement | null = null;
  private inspectHoloTex: THREE.CanvasTexture | null = null;
  private lastInspectHoloKey = '';
  private bagLevel: BagLevel = 0;
  private scissorsLevel: ScissorsLevel = 0;
  private reserveDarts = 0; // Personal bag loose darts (separate from chambered & weapon-holder ammo!)
  private doubleBarrelIndex = 0;
  private posture: WeaponPosture = 'idle';
  private aimProgress = 0;
  private reloadTimer = 0;
  private reloadDuration = 0.82;
  private reloadDartsTarget = 1;
  private reloadCommittedCount = 0;
  private reloadStartBarrelIndex = 0;
  private reloadSoundStep = 0;
  private reloadSource: ReloadSource = 'bag';
  private reloadKeyDown = false;
  private reloadKeyHoldTime = 0;
  private reloadKeyHandled = false;
  private holderRefillTimer = 0;
  private holderRefillDuration = 0.52;
  private holderRefillSoundPlayed = false;
  private interactHoldActive = false;
  private interactHoldTimer = 0;
  private interactHoldPickupId: string | null = null;
  private interactHoldCompleted = false;
  private stripAttachmentProgress = 0;
  private stripAttachmentLabel: string | null = null;
  private stripAttachmentColor = '#fbbf24';
  private stripAttachmentKind: 'mouthpiece' | 'ammoHolder' | null = null;
  private recoilKick = 0;
  private swayTime = 0;
  private menuDioramaGroup: THREE.Group;
  private menuShowcaseWeapon: WeaponLevel = 1;

  // Paper crafting inventory & wooden crate bench state
  private paperSheets = 0;
  private paperStrips = 0;
  private activeCrate: CrateWorkbenchDef | null = null;
  private craftingStage: CraftingStage = 'idle';
  private craftingTimer = 0;
  private craftingDuration = 1.0;
  private modalExitTimestamp = 0;
  private ammoPulseId = 0;
  private craftCamPos = new THREE.Vector3();
  private craftCamLookAt = new THREE.Vector3();
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  // Scoring & stats
  private score = 0;
  private targetsDestroyedCount = 0;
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
  private doubleHitBanner: DoubleHitBanner | null = null;
  private doubleHitBannerTimer = 0;
  private doubleHitCounter = 0;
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
  private backgroundRenderPaused = false;

  // Integrated Arsenal 3D inspection stage (reuses existing WebGLRenderer, textures & weaponMats)
  private arsenalActive = false;
  private arsenalScene: THREE.Scene | null = null;
  private arsenalCamera: THREE.PerspectiveCamera | null = null;
  private arsenalPedestal: THREE.Group | null = null;
  private arsenalGlowRingMat: THREE.MeshBasicMaterial | null = null;
  private arsenalWeapons = new Map<WorkshopItemId, THREE.Group>();
  private arsenalWeaponId: WorkshopItemId | null = null;
  private arsenalDragging = false;
  private arsenalYaw = 0;
  private arsenalPitch = 0;
  private arsenalTargetYaw = 0;
  private arsenalTargetPitch = 0;
  private arsenalIdleSpin = 0;
  private arsenalSlideDir = 0;
  private arsenalSlideAnim = 0;

  // Multiplayer state & remote player avatars
  private multiplayerMode: MultiplayerMode | null = null;
  private multiplayerRoomCode: string | null = null;
  private multiplayerPlayerCount = 0;
  private mpKillFeed: KillFeedItem[] = [];
  private mpKillFeedSeq = 1;
  private mpScoreboard: MultiplayerScoreEntry[] = [];
  private mpTeamScore = 0;
  private mpRespawnTimer = 0;
  private mpEliminatedBy: string | null = null;
  private mpMatchWinner: string | null = null;
  private mpVisualDarts: Array<{
    mesh: THREE.Group;
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    gravity: number;
    drag: number;
    life: number;
  }> = [];
  private mpCallbacks: {
    onDartFired: (dart: Omit<RemoteDartPayload, 'shooterId'>) => void;
    onChestOpened: (chestId: string) => void;
    onPickupTaken: (pickupId: string) => void;
    onPlayerHit: (targetId: string, damage: number, isHeadshot: boolean) => void;
    onPlayerRespawn: () => void;
    onCoopEntityHit: (entityKind: 'target' | 'balloon' | 'drone', entityId: number, points: number) => void;
  } | null = null;
  private remotePlayersGroup = new THREE.Group();
  private remoteAvatars = new Map<string, StylizedCharacterAvatar>();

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

    // Camera (far = 950 so physical Sky & night starfield dome never clip in 136m shooting range)
    this.camera = new THREE.PerspectiveCamera(75, width / height, 0.03, 950);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Dynamic Atmosphere, Physical Sky, 3D Moon, Clouds & 2048x2048 Shadows
    this.atmosphere = new AtmosphereController(this.scene, this.renderer, this.isSoftwareGl);

    // Procedural Textures & Materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.weaponMats = createWeaponMaterials(this.textures);

    // Build initial static labyrinth geometry (classic mossy backdrop for Main Menu)
    this.rebuildArenaGeometry('time_attack');
    this.scene.add(this.worldDynamicGroup);
    this.scene.add(this.remotePlayersGroup);

    // Foreground Bar Table diorama + Spider Robot & Boss Tank peeking from maze wall (Main Menu Wallpaper)
    this.menuDioramaGroup = new THREE.Group();
    const menuSpawn = cellToWorld(PLAYER_SPAWN.col, PLAYER_SPAWN.row);

    const barTableDiorama = createMenuCrateDiorama(this.textures.crateMap, this.weaponMats);
    barTableDiorama.position.set(menuSpawn.x + 1.12, 0, menuSpawn.z - 0.92);
    barTableDiorama.rotation.y = 0.44;
    this.menuDioramaGroup.add(barTableDiorama);

    // Spider Robot closer in the foreground corridor
    const menuSpider = createCardboardRobotModel('spider', this.textures);
    menuSpider.group.position.set(menuSpawn.x + 0.45, 0, menuSpawn.z - 2.65);
    menuSpider.group.rotation.y = -0.35;
    menuSpider.headPivot.rotation.y = 0.25;
    this.menuDioramaGroup.add(menuSpider.group);

    // Boss Tank Robot peeking menacingly from behind a maze wall corner further back
    const menuBoss = createCardboardRobotModel('boss', this.textures);
    menuBoss.group.position.set(menuSpawn.x - 1.35, 0, menuSpawn.z - 4.9);
    menuBoss.group.rotation.y = 0.52;
    menuBoss.headPivot.rotation.y = 0.18;
    this.menuDioramaGroup.add(menuBoss.group);

    this.scene.add(this.menuDioramaGroup);

    // Setup first-person viewmodel root (supports left-handed mirroring) + weapon rig + sculpted hands + crafting rig
    this.camera.add(this.viewModelRoot);
    this.viewModelRoot.add(this.weaponPivot);
    this.hands = createFirstPersonHands(this.weaponMats);
    this.weaponPivot.add(this.hands.group);
    this.localBodyRig = createStylizedCharacterAvatar({
      nickname: 'local',
      shortsColor: '#437988',
      mats: this.weaponMats,
      mode: 'local_fp',
    });
    this.localBodyRig.root.visible = false;
    this.scene.add(this.localBodyRig.root);

    this.reloadDartMesh = createPaperDartMesh(this.weaponMats, 1.38);
    this.reloadDartMesh.visible = false;
    this.weaponPivot.add(this.reloadDartMesh);

    this.sound.setSoundProfile(this.settings.soundProfile);
    this.craftingRig = new CraftingBenchRig(this.weaponMats);
    this.viewModelRoot.add(this.craftingRig.group);
    this.applyLeftHandedMode();

    this.resetWorldEntities('time_attack');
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

  private getActiveWeapon(): WeaponSlotItem {
    return this.weaponSlots[this.activeSlotIndex] ?? this.weaponSlots[0];
  }

  private isCraftingEnabled(): boolean {
    if (this.multiplayerMode !== null) {
      return MULTIPLAYER_MODE_SPECS[this.multiplayerMode].craftingEnabled;
    }
    return this.gameMode === 'free_play' || this.gameMode === 'robot_invasion';
  }

  private hasHealthMechanic(): boolean {
    return this.gameMode === 'robot_invasion' || this.multiplayerMode === 'arena';
  }

  /** Reusable gate for the VANT enemy-reveal green balloon (easy to enable in future modes) */
  private supportsVantBalloon(): boolean {
    return this.gameMode === 'robot_invasion' || this.multiplayerMode === 'arena';
  }

  private getNextVantSpawnDelay(): number {
    return (
      this.vantMinSpawnSeconds +
      Math.random() * (this.vantMaxSpawnSeconds - this.vantMinSpawnSeconds)
    );
  }

  private ensureVantBalloon() {
    if (!this.supportsVantBalloon()) return;
    if (this.balloons.some((b) => b.isVant)) return;

    const startCell = BALLOON_ROAM_CELLS[Math.floor(Math.random() * BALLOON_ROAM_CELLS.length)];
    const nextCell = BALLOON_ROAM_CELLS[Math.floor(Math.random() * BALLOON_ROAM_CELLS.length)];
    const pos = cellToWorld(startCell.col, startCell.row);
    const dest = cellToWorld(nextCell.col, nextCell.row);
    const baseY = 2.25;

    const built = createBalloonTargetMesh(this.textures.vantBalloonFaceMap, 0x22c55e);
    built.group.position.set(pos.x, baseY, pos.z);
    built.group.visible = false;
    this.worldDynamicGroup.add(built.group);

    this.balloons.push({
      id: 999,
      group: built.group,
      mat: built.mat,
      dispose: built.dispose,
      x: pos.x,
      y: baseY,
      z: pos.z,
      baseY,
      targetX: dest.x,
      targetZ: dest.z,
      speed: 2.05,
      radius: 0.56,
      phaseOffset: 2.7,
      colorHex: 0x22c55e,
      state: 'popped',
      respawnTimer: this.getNextVantSpawnDelay(),
      isVant: true,
    });
  }

  private hasMovementStamina(): boolean {
    return !(this.gameMode === 'free_play' && this.multiplayerMode === null);
  }

  private getReserveMax(): number {
    // Personal bag loose dart capacity (5 without bag, 15 Lv.1, 18 Lv.2, 21 Lv.3)
    return BAG_SPECS[this.bagLevel].maxDarts;
  }

  private getPaperSheetsMax(): number {
    return BAG_SPECS[this.bagLevel].maxSheets;
  }

  private getPaperStripsMax(): number {
    return BAG_SPECS[this.bagLevel].maxStrips;
  }

  private getConsumablesMax(): number {
    return BAG_SPECS[this.bagLevel].maxConsumables;
  }

  private clearConsumeAnimation() {
    if (this.consumePropMesh) {
      this.consumePropMesh.parent?.remove(this.consumePropMesh);
      this.consumePropMesh = null;
    }
    this.consumeKind = null;
    this.consumeTimer = 0;
    if (this.posture === 'consuming') {
      this.posture = 'idle';
      this.hands.resetToRestPose();
    }
  }

  public useConsumable(kind: 'pobrickers' | 'brown_capy') {
    if (this.phase !== 'playing') return;
    if (
      this.posture === 'reloading' ||
      this.posture === 'refilling_holder' ||
      this.posture === 'consuming' ||
      this.posture === 'quick_firing'
    ) {
      return;
    }
    if (kind === 'pobrickers' && this.pobrickersCount <= 0) {
      this.showHint('Sem POBRICKERS na bolsa!', 1.5);
      return;
    }
    if (kind === 'brown_capy' && this.brownCapyCount <= 0) {
      this.showHint('Sem Brown Capy na bolsa!', 1.5);
      return;
    }

    if (this.posture === 'attaching') {
      this.clearAttachAnimation(true);
    }
    if (this.posture === 'inspecting') {
      this.inspectTimer = 0;
    }

    this.aimToggle = false;
    this.clearConsumeAnimation();
    this.consumeKind = kind;
    this.consumeTimer = 0;
    this.consumeDuration = kind === 'brown_capy' ? 2.5 : 1.5;
    this.posture = 'consuming';

    const mesh = kind === 'brown_capy' ? createBrownCapyCanModel() : createPobrickersBarModel();
    if (kind === 'brown_capy') {
      // Seat can upright inside left hand palm (+X palm face, +Y thumb side, -Z fingers wrap)
      mesh.scale.setScalar(0.86);
      mesh.position.set(0.018, 0.014, -0.032);
      mesh.rotation.set(0.06, -0.35, -0.04);
    } else {
      // Seat chocolate bar in left hand by its wrapped half, peeled chocolate tip pointing upward toward mouth
      mesh.scale.setScalar(0.92);
      mesh.position.set(0.016, 0.022, -0.030);
      mesh.rotation.set(0.08, -0.42, -Math.PI / 2 + 0.14);
    }
    this.consumePropMesh = mesh;
    this.hands.leftHand.add(mesh);

    if (kind === 'brown_capy') {
      this.sound.playDrinkEnergy();
    } else {
      this.sound.playEatChocolate();
    }
    this.emitHud();
  }

  private getActiveAvailableReloadDarts(): number {
    const active = this.getActiveWeapon();
    return active.holderDarts + this.reserveDarts;
  }

  private getActiveTotalDartSpace(): number {
    return Math.max(0, this.getReserveMax() - this.reserveDarts);
  }

  private hasBoost(kind: BoostKind): boolean {
    return this.boostTimers[kind] > 0;
  }

  private grantBoost(kind: BoostKind, overrideDurationSeconds?: number) {
    const isGallery = this.gameMode === 'gallery_range';
    if (kind === 'craft' && !this.isCraftingEnabled() && !isGallery) return;
    if (kind === 'stamina' && !this.hasMovementStamina()) return;
    if (kind === 'pobrickers' && !this.hasHealthMechanic() && !isGallery) return;
    this.boostTimers[kind] = overrideDurationSeconds ?? BOOST_SPECS[kind].durationSeconds;
    if (kind === 'brown_capy') {
      this.staminaExhausted = false;
    }
    if (kind === 'pobrickers') {
      this.pobrickersRegenAccum = 0;
      this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 25);
    }
    if (!this.boostOrder.includes(kind)) {
      this.boostOrder.push(kind);
    }
  }

  /**
   * Stores collected/crafted darts into the personal bag up to its limit.
   * Side ammo holders (Porta-Dardos +3 / Tambor +6) are refilled manually by holding [R]!
   */
  private addDartsToPlayer(amount: number): { added: number; toHolder: number; toBag: number } {
    if (amount <= 0) return { added: 0, toHolder: 0, toBag: 0 };
    const toBag = Math.min(amount, Math.max(0, this.getReserveMax() - this.reserveDarts));
    this.reserveDarts += toBag;
    return { added: toBag, toHolder: 0, toBag };
  }

  /** Pulls darts for reloading: uses active weapon's own holder first, then personal bag. */
  private consumeDartsForReload(count: number): number {
    const active = this.getActiveWeapon();
    const fromHolder = Math.min(count, active.holderDarts);
    active.holderDarts -= fromHolder;

    const rem = count - fromHolder;
    const fromBag = Math.min(rem, this.reserveDarts);
    this.reserveDarts -= fromBag;

    if (fromHolder > 0) {
      this.rebuildEquippedWeaponMesh();
    }
    return fromHolder + fromBag;
  }

  private getCurrentGrid(): number[][] {
    return getGridForMode(this.gameMode);
  }

  private getClimbableBoxes(): SolidPlatformBox[] {
    const boxes: SolidPlatformBox[] = [];
    if (this.gameMode === 'free_play' || this.gameMode === 'robot_invasion') {
      for (const c of CRATE_WORKBENCHES) {
        boxes.push({
          x: c.x,
          z: c.z,
          halfW: c.size * 0.5,
          halfD: c.size * 0.5,
          topY: c.size,
          rotY: c.rotY,
        });
      }
      for (const p of getConstructionPropBoxes()) {
        boxes.push(p);
      }
    }
    for (const ch of this.chests) {
      if (ch.y > 0.2) continue; // Half-wall chests sit at y=1.54m, never block floor movement!
      boxes.push({
        x: ch.x,
        z: ch.z,
        halfW: 0.43,
        halfD: 0.29,
        topY: 0.62,
        rotY: ch.rotY,
      });
    }
    return boxes;
  }

  private resolvePlayerWorldCollision(
    x: number,
    z: number,
    radius: number,
    playerY: number,
    grid: number[][],
    boxes: SolidPlatformBox[],
  ): { x: number; z: number } {
    if (this.gameMode === 'can_range') {
      return resolveCanRangePlayerCollision(x, z, radius);
    }
    if (this.gameMode === 'gallery_range') {
      return resolveGalleryRangePlayerCollision(x, z, radius);
    }
    const m = resolveMazeCollision(x, z, radius, grid, playerY);
    return resolvePlatformBoxesCollision(m.x, m.z, radius, playerY, boxes);
  }

  private rebuildArenaGeometry(mode: GameMode) {
    if (this.mazeGroup) {
      this.scene.remove(this.mazeGroup);
      this.mazeDispose();
      this.mazeGroup = null;
    }
    this.galleryInteractables = [];
    this.galleryRailTargets = [];
    this.galleryNotebookHoloGroup = null;
    this.gallerySetNotebookMode = null;
    this.galleryUpdateScoreboard = null;
    if (mode === 'gallery_range') {
      const built = buildGalleryRangeGeometry(this.textures, this.weaponMats);
      this.mazeGroup = built.group;
      this.mazeDispose = built.dispose;
      this.galleryInteractables = built.interactables;
      this.galleryRailTargets = built.railTargets;
      this.galleryNotebookHoloGroup = built.notebookHoloGroup;
      this.gallerySetNotebookMode = built.setNotebookMode;
      this.galleryUpdateScoreboard = built.updateScoreboard;
      this.syncGalleryScoreboard();
    } else if (mode === 'can_range') {
      const built = buildCanRangeGeometry(this.textures, this.weaponMats);
      this.mazeGroup = built.group;
      this.mazeDispose = built.dispose;
      this.galleryInteractables = built.interactables;
    } else {
      const built = buildMazeGeometry(this.textures, mode);
      this.mazeGroup = built.group;
      this.mazeDispose = built.dispose;
    }
    this.builtArenaMode = mode;
    this.scene.add(this.mazeGroup);

    // Sync atmosphere center, fog density, shadow frustum & mode time-of-day schedule
    this.atmosphere.configureForMode(mode, false);
  }

  private rebuildEquippedWeaponMesh() {
    if (this.posture !== 'attaching' && (this.attachAnimPropMesh || this.attachAnimOldPropMesh)) {
      this.clearAttachAnimation(true);
    }

    if (this.currentWeaponGroup) {
      this.weaponPivot.remove(this.currentWeaponGroup);
      disposeObject3D(this.currentWeaponGroup, this.weaponMats.sharedSet);
      this.currentWeaponGroup = null;
    }
    this.karambitSpinPivot = null;

    if (this.activeSlot === 1) {
      const karambit = createCardboardKarambitModel(this.weaponMats);
      karambit.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = false;
      });
      this.currentWeaponGroup = karambit;
      this.karambitSpinPivot = karambit.getObjectByName('karambitSpinPivot') ?? null;
      this.weaponPivot.add(karambit);
      this.hands.configureForKarambit();
      this.refreshAllWeaponArrows();
      return;
    }

    const active = this.getActiveWeapon();
    const model = createWeaponModel(
      active.level,
      this.attachAnimHideAmmoHolder || this.inspectHideAmmoHolder ? 'none' : active.ammoHolder,
      this.weaponMats,
      this.attachAnimHideMouthpiece || this.inspectHideMouthpiece ? 0 : active.mouthpieceLevel,
      active.holderDarts,
    );
    model.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
    this.currentWeaponGroup = model;
    this.weaponPivot.add(model);
    updateWeaponChamberVisuals(
      model,
      active.loadedDarts,
      WEAPON_SPECS[active.level].capacity,
      this.doubleBarrelIndex,
    );
    this.hands.configureForWeapon(active.level);
    this.refreshAllWeaponArrows();
  }

  private refreshAllWeaponArrows() {
    const activeLevel = this.getActiveWeapon().level;
    for (const p of this.pickups) {
      if (!p.collected && p.kind === 'weapon' && p.weaponLevel) {
        updatePickupComparisonArrow(p.group, p.weaponLevel, activeLevel, this.weaponMats);
      }
    }
  }

  private refreshBagPickupAuras() {
    if (this.bagLevel >= 3) return;
    const nextTier = Math.min(3, this.bagLevel + 1) as 1 | 2 | 3;
    for (const p of this.pickups) {
      if (!p.collected && p.kind === 'bag' && !p.forcedBagLevel) {
        updateBagPickupVisual(p.group, nextTier);
      }
    }
  }
  private clearDynamicWorld() {
    // Detach reusable shared-resource tin cans BEFORE disposeObject3D runs!
    this.canTargets.forEach((c) => this.worldDynamicGroup.remove(c.group));
    this.canTargets = [];
    this.robots.forEach((r) => r.model.dispose());
    this.robots = [];
    this.dyingRobots.forEach((dr) => {
      this.worldDynamicGroup.remove(dr.group);
      dr.dispose();
    });
    this.dyingRobots = [];
    this.enemyDarts = [];
    this.mpVisualDarts = [];
    this.targets.forEach((t) => t.discMat.dispose());
    this.targets = [];
    this.balloons.forEach((b) => b.dispose());
    this.balloons = [];
    this.vantRevealTimer = 0;
    this.drones.forEach((d) => d.dispose());
    this.drones = [];
    this.chests.forEach((c) => c.dispose());
    this.chests = [];
    this.pickups = [];
    this.paperSheetsOnFloor = [];
    this.flyingDarts = [];
    this.collectibleDrops = [];
    this.crumpledDarts = [];
    this.particles.forEach((p) => {
      (p.sprite.material as THREE.SpriteMaterial).dispose();
    });
    this.particles = [];
    disposeObject3D(this.worldDynamicGroup, this.weaponMats.sharedSet);
    while (this.worldDynamicGroup.children.length > 0) {
      this.worldDynamicGroup.remove(this.worldDynamicGroup.children[0]);
    }
  }

  private resetWorldEntities(mode: GameMode) {
    this.gameMode = mode;
    if (this.builtArenaMode !== mode) {
      this.rebuildArenaGeometry(mode);
    }
    this.clearDynamicWorld();

    // Pick a randomized spawn point from PLAYER_SPAWN_POINTS for Modo Tempo & Modo Livre (never repeating the same spot twice in a row)
    let spawnIdx = Math.floor(Math.random() * PLAYER_SPAWN_POINTS.length);
    if (PLAYER_SPAWN_POINTS.length > 1 && spawnIdx === this.lastMazeSpawnIdx) {
      spawnIdx = (spawnIdx + 1 + Math.floor(Math.random() * (PLAYER_SPAWN_POINTS.length - 1))) % PLAYER_SPAWN_POINTS.length;
    }
    this.lastMazeSpawnIdx = spawnIdx;
    const chosenSpawn = PLAYER_SPAWN_POINTS[spawnIdx];
    const spawn = cellToWorld(chosenSpawn.col, chosenSpawn.row);
    this.playerPos.set(spawn.x, this.eyeHeight, spawn.z);
    this.playerYaw = chosenSpawn.yaw;
    this.playerPitch = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.isGrounded = true;
    this.stamina = 100;
    this.staminaExhausted = false;
    this.staminaRegenDelay = 0;
    this.isSprinting = false;
    this.sprintToggledOn = false;
    this.blockSprintUntilRelease = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.slideProgress = 0;
    this.isCrouching = false;
    this.crouchProgress = 0;
    const diffSpec = this.getRobotDiffSpec();
    this.playerHealth = this.playerMaxHealth;
    this.damageFlash = 0;
    this.robotsDefeated = 0;
    this.tanksDefeated = 0;
    this.robotsSpawnedCommon = 0;
    this.spidersSpawned = 0;
    this.spidersDefeated = 0;
    this.bossDefeated = false;
    this.recentTankKillTimes = [];
    this.robotsTotalGoal = diffSpec.enemiesBeforeBoss + 1;
    this.balloonsWithoutMouthpiece2 = 0;
    this.balloonsWithoutMouthpiece3 = 0;
    this.hasDroppedMouthpiece3FromBalloon = false;
    this.chestsWithoutAmmoCrate = 0;
    const initSpawnDelay =
      diffSpec.fixedRespawnSeconds ?? Math.max(5, Math.round(60 * diffSpec.spawnDelayMult));
    this.robotSpawnDuration = initSpawnDelay;
    this.robotSpawnTimer = initSpawnDelay;
    this.bossPhase = 'none';
    this.slideDustTimer = 0;
    this.slideBuffered = false;
    this.jumpedWhileSprinting = false;
    this.airVelX = 0;
    this.airVelZ = 0;
    this.lastHorizVelX = 0;
    this.lastHorizVelZ = 0;
    this.currentSpeedMs = 0;
    this.sniperKick = 0;
    this.sniperPitchRecoil = 0;
    this.sniperRangeMeters = null;
    this.sniperSwayPhase = 0;
    this.sniperSwayYaw = 0;
    this.sniperSwayPitch = 0;
    this.sniperSwayPxX = 0;
    this.sniperSwayPxY = 0;
    this.isHoldingBreath = false;
    this.wasHoldingBreath = false;
    this.mapOpen = false;
    this.boostTimers = { stamina: 0, combat: 0, craft: 0, brown_capy: 0, pobrickers: 0 };
    this.boostOrder = [];
    this.pobrickersRegenAccum = 0;
    this.clearConsumeAnimation();
    this.pobrickersCount = mode === 'robot_invasion' ? diffSpec.startConsumables : 0;
    this.brownCapyCount = mode === 'robot_invasion' ? diffSpec.startConsumables : 0;
    this.quickFireTimer = 0;
    this.quickFireFired = false;
    this.reloadKeyDown = false;
    this.reloadKeyHoldTime = 0;
    this.reloadKeyHandled = false;
    this.holderRefillTimer = 0;
    this.holderRefillSoundPlayed = false;
    this.cancelInteractHold(false);
    this.lastCursorX = null;
    this.lastCursorY = null;

    // Fresh 2-slot loadout: starts with difficulty-specific weapon/mouthpiece/ammo/crafting kit in Robot Invasion
    const initWeaponLevel: WeaponLevel = mode === 'robot_invasion' ? diffSpec.startWeaponLevel : 1;
    const initMouthpieceLevel: MouthpieceLevel =
      mode === 'robot_invasion' ? diffSpec.startMouthpieceLevel : 0;
    this.weaponSlots = [
      {
        id: `wpn-${this.dynamicIdCounter++}`,
        level: initWeaponLevel,
        loadedDarts: 1,
        ammoHolder: 'none',
        holderDarts: 0,
        mouthpieceLevel: initMouthpieceLevel,
      },
      null,
    ];
    this.activeSlotIndex = 0;
    this.activeSlot = 2;
    this.karambitSlashTimer = 0;
    this.karambitDrawSpinTimer = 0;
    this.clearInspectAnimation(false);
    this.clearAttachAnimation(false);
    this.bagLevel = 0;
    this.scissorsLevel = mode === 'robot_invasion' ? diffSpec.startScissorsLevel : 0;
    this.craftingRig.setScissorsLevel(this.scissorsLevel);
    this.reserveDarts = mode === 'robot_invasion' ? diffSpec.startReserveDarts : 0;
    this.paperSheets = mode === 'robot_invasion' ? diffSpec.startSheets : 0;
    this.paperStrips = mode === 'robot_invasion' ? diffSpec.startStrips : 0;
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
    this.targetsDestroyedCount = 0;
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
    this.doubleHitBanner = null;
    this.doubleHitBannerTimer = 0;
    this.nearbyPrompt = null;
    this.nearbyPromptTone = 'default';
    this.outOfAmmoDelay = 0;

    // Dedicated MODO LATAS setup: Sniper loadout + 25 stacked/positioned 3D "Conservas Especiais" cans!
    if (mode === 'can_range') {
      this.playerPos.set(CAN_RANGE_PLAYER_SPAWN.x, this.eyeHeight, CAN_RANGE_PLAYER_SPAWN.z);
      this.playerYaw = CAN_RANGE_PLAYER_SPAWN.yaw;
      this.bagLevel = 2; // 18 reserve darts
      this.reserveDarts = this.getReserveMax();
      this.weaponSlots = [
        {
          id: `wpn-${this.dynamicIdCounter++}`,
          level: 6, // Cano Sniper (70cm + Luneta)
          loadedDarts: 1,
          ammoHolder: 'quiver',
          holderDarts: AMMO_HOLDER_SPECS.quiver.capacity,
          mouthpieceLevel: 1,
        },
        null,
      ];

      const canDefs = buildCanTargetSpawns();
      for (const def of canDefs) {
        const built = createCanModel({ scale: def.scale });
        built.group.position.set(def.x, def.y, def.z);
        built.group.rotation.y = def.rotY;
        this.worldDynamicGroup.add(built.group);
        this.canTargets.push({
          id: def.id,
          group: built.group,
          radius: built.radius,
          height: built.height,
          x: def.x,
          y: def.y,
          z: def.z,
          supportSurfaceY: def.supportSurfaceY,
          rangeMeters: def.rangeMeters,
          state: 'standing',
          vel: new THREE.Vector3(),
          angVel: new THREE.Vector3(),
          bounces: 0,
        });
      }

      this.rebuildEquippedWeaponMesh();
      return;
    }

    // Dedicated GALERIA DE TIRO setup: Full arsenal booth, Bag Lv.3, unlimited ammo & 30m motorized rail targets!
    if (mode === 'gallery_range') {
      this.playerPos.set(GALLERY_RANGE_PLAYER_SPAWN.x, this.eyeHeight, GALLERY_RANGE_PLAYER_SPAWN.z);
      this.playerYaw = GALLERY_RANGE_PLAYER_SPAWN.yaw;
      this.bagLevel = 3; // Max bag (21 reserve darts, up to 3 of each consumable)
      this.reserveDarts = this.getReserveMax();
      this.galleryInfiniteMode = false; // Always starts in Standard Mode (targets stay down!)
      this.galleryRunState = 'idle';
      this.galleryRunElapsed = 0;
      this.galleryRunTargetsHit = 0;
      this.galleryAutoResetTimer = 0;
      this.galleryAwaitingRiseLock = false;
      this.galleryLastRunSeconds = null;
      this.galleryBestRunSeconds = null;
      this.galleryRunHistory = [];
      this.gallerySetNotebookMode?.(false);
      this.syncGalleryScoreboard();
      this.weaponSlots = [
        {
          id: `wpn-${this.dynamicIdCounter++}`,
          level: 1,
          loadedDarts: 1,
          ammoHolder: 'none',
          holderDarts: 0,
          mouthpieceLevel: 0,
        },
        null,
      ];
      for (const rt of this.galleryRailTargets) {
        rt.state = 'standing';
        rt.fallAngle = 0;
        rt.fallVel = 0;
        rt.downTimer = 0;
        rt.hingePivot.rotation.x = 0;
      }
      this.rebuildEquippedWeaponMesh();
      return;
    }

    // 1. Spawn targets (15 floating targets for Modo Tempo; 18 floating + wall-mounted targets for Modo Livre)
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

    const targetDefs =
      mode === 'robot_invasion'
        ? []
        : mode === 'free_play'
          ? FREE_TARGET_SPAWNS
          : TARGET_SPAWNS;
    // Balanced shuffled distribution of all 3 dynamic target sizes across the map!
    const sizePool: TargetSize[] = targetDefs.map((_, i) =>
      i % 3 === 0 ? 'large' : i % 3 === 1 ? 'medium' : 'small',
    );
    for (let i = sizePool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = sizePool[i];
      sizePool[i] = sizePool[j];
      sizePool[j] = tmp;
    }

    targetDefs.forEach((def, idx) => {
      const sizeTier = sizePool[idx];
      const sizeScale = TARGET_SIZE_SPECS[sizeTier].radiusScale;
      const cell = cellToWorld(def.col, def.row);
      let tx = cell.x;
      let tz = cell.z;
      let fixedYaw = 0;
      const wallOffset = CELL_SIZE - WALL_THICKNESS * 0.5 - 0.05;

      if (def.wallMount === 'north') {
        tz = cell.z - wallOffset;
        fixedYaw = 0; // Face +Z into corridor
      } else if (def.wallMount === 'south') {
        tz = cell.z + wallOffset;
        fixedYaw = Math.PI; // Face -Z
      } else if (def.wallMount === 'west') {
        tx = cell.x - wallOffset;
        fixedYaw = Math.PI / 2; // Face +X
      } else if (def.wallMount === 'east') {
        tx = cell.x + wallOffset;
        fixedYaw = -Math.PI / 2; // Face -X
      }

      const group = new THREE.Group();
      group.position.set(tx, def.height, tz);
      group.scale.setScalar(sizeScale);
      if (def.wallMount) {
        group.rotation.y = fixedYaw;
      }

      const targetTex =
        sizeTier === 'large'
          ? this.textures.targetMap
          : sizeTier === 'medium'
            ? this.textures.targetMapMedium
            : this.textures.targetMapSmall;
      const discMat = new THREE.MeshStandardMaterial({
        map: targetTex,
        roughness: 0.55,
        metalness: 0.02,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });

      const rimGeo = new THREE.CylinderGeometry(def.radius + 0.04, def.radius + 0.04, 0.08, 32);
      rimGeo.rotateX(Math.PI / 2);
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      rimMesh.castShadow = true;
      group.add(rimMesh);

      const faceGeo = new THREE.CircleGeometry(def.radius, 32);
      const frontFace = new THREE.Mesh(faceGeo, discMat);
      frontFace.position.z = 0.048;
      group.add(frontFace);

      if (!def.wallMount) {
        const backFace = new THREE.Mesh(faceGeo, discMat);
        backFace.position.z = -0.048;
        backFace.rotation.y = Math.PI;
        group.add(backFace);

        const hoverRing = new THREE.Mesh(
          new THREE.RingGeometry(def.radius * 0.45, def.radius * 0.56, 24),
          hoverRingMat,
        );
        hoverRing.rotation.x = -Math.PI / 2;
        hoverRing.position.y = -def.radius - 0.18;
        group.add(hoverRing);
      }

      this.worldDynamicGroup.add(group);
      this.targets.push({
        id: idx,
        group,
        discMesh: frontFace,
        discMat,
        stuckDarts: [],
        baseX: tx,
        baseY: def.height,
        baseZ: tz,
        baseRadius: def.radius,
        radius: def.radius * sizeScale,
        sizeTier,
        moveAxis: def.moveAxis,
        moveAmp: def.moveAmp,
        moveSpeed: def.moveSpeed,
        wallMount: def.wallMount,
        fixedYaw,
        phaseOffset: idx * 1.17,
        state: 'alive',
        hitTimer: 0,
        spinSpeed: 0,
        respawnTimer: 0,
      });
    });

    // 2. Spawn 4 roaming goofy-face balloons in Modo Livre & Invasão Robótica
    if (mode === 'free_play' || mode === 'robot_invasion') {
      const knotColors = [0xdc2626, 0xd97706, 0x9333ea, 0x2563eb];
      const startIndices = [0, 4, 8, 12];
      for (let i = 0; i < 4; i++) {
        const startCell = BALLOON_ROAM_CELLS[startIndices[i] % BALLOON_ROAM_CELLS.length];
        const nextCell = BALLOON_ROAM_CELLS[(startIndices[i] + 3) % BALLOON_ROAM_CELLS.length];
        const pos = cellToWorld(startCell.col, startCell.row);
        const dest = cellToWorld(nextCell.col, nextCell.row);
        const baseY = 2.0 + (i % 3) * 0.38;

        const built = createBalloonTargetMesh(
          this.textures.balloonFaceMaps[i % this.textures.balloonFaceMaps.length],
          knotColors[i % knotColors.length],
        );
        built.group.position.set(pos.x, baseY, pos.z);
        this.worldDynamicGroup.add(built.group);

        this.balloons.push({
          id: i,
          group: built.group,
          mat: built.mat,
          dispose: built.dispose,
          x: pos.x,
          y: baseY,
          z: pos.z,
          baseY,
          targetX: dest.x,
          targetZ: dest.z,
          speed: 1.55 + i * 0.22,
          radius: 0.52,
          phaseOffset: i * 1.7,
          colorHex: knotColors[i % knotColors.length],
          state: 'alive',
          respawnTimer: 0,
        });
      }
      this.ensureVantBalloon();
    }

    // 2b. Spawn flying tactical drones (2 in Modo Livre, 1 bonus drone in Modo Tempo) with wall-free corridor pathfinding!
    const droneGrid = this.getCurrentGrid();
    const validDroneCells = DRONE_PATROL_CELLS.filter((c) => droneGrid[c.row]?.[c.col] !== 1);
    const dronePool = validDroneCells.length > 0 ? validDroneCells : DRONE_PATROL_CELLS;
    const droneCount = mode === 'robot_invasion' ? 0 : mode === 'free_play' ? 2 : 1;
    for (let i = 0; i < droneCount; i++) {
      const startIdx = (i * 7 + Math.floor(Math.random() * dronePool.length)) % dronePool.length;
      const nextIdx = (startIdx + 4) % dronePool.length;
      const startCell = dronePool[startIdx];
      const nextCell = dronePool[nextIdx];
      const pos = cellToWorld(startCell.col, startCell.row);
      const waypoints = this.computeDroneWaypoints(pos.x, pos.z, nextCell.col, nextCell.row, droneGrid);
      const firstWp = waypoints.shift() ?? cellToWorld(nextCell.col, nextCell.row);
      const baseY = 5.75 + i * 0.55;

      const built = createFlyingDroneMesh();
      built.group.position.set(pos.x, baseY, pos.z);
      this.worldDynamicGroup.add(built.group);

      this.drones.push({
        id: i,
        group: built.group,
        rotors: built.rotors,
        dispose: built.dispose,
        x: pos.x,
        y: baseY,
        z: pos.z,
        baseY,
        targetX: firstWp.x,
        targetZ: firstWp.z,
        waypoints,
        speed: 3.1 + i * 0.45,
        radius: 0.56,
        phaseOffset: i * 2.1,
        state: 'alive',
        respawnTimer: 0,
      });
    }

    // 3. Spawn articulated weathered cardboard loot boxes (4 color variations across the map)
    const chestDefs =
      mode === 'free_play' || mode === 'robot_invasion' ? CHEST_SPAWNS_FREE : CHEST_SPAWNS_TIME;
    chestDefs.forEach((def, idx) => {
      const cell = cellToWorld(def.col, def.row);
      const cx = cell.x + def.ox;
      const cy = def.y ?? 0;
      const cz = cell.z + def.oz;
      const boxVariant = SHOEBOX_COLOR_ORDER[idx % SHOEBOX_COLOR_ORDER.length];
      const built = createLootChestMesh(this.textures.chestMap, this.weaponMats, boxVariant);
      built.group.position.set(cx, cy, cz);
      built.group.rotation.y = def.rotY;
      this.worldDynamicGroup.add(built.group);

      this.chests.push({
        id: def.id,
        x: cx,
        y: cy,
        z: cz,
        rotY: def.rotY,
        group: built.group,
        lidPivot: built.lidPivot,
        glowRing: built.glowRing,
        dispose: built.dispose,
        opened: false,
        lidAngle: 0,
        respawnTimer: 0,
        revealMesh: null,
        revealTimer: 0,
        revealDuration: 2.9,
      });
    });

    // 4. Spawn floor pickups — weapons are randomized across valid arena spots every match!
    const pickupDefs =
      mode === 'robot_invasion'
        ? PICKUP_SPAWNS_FREE.filter((p) => {
            // In Invasão Robótica: 0% floor ammo; NO 2-shot (Lv.5) or 5-shot (Lv.7) weapons on floor; ONLY Lv.1 scissors & Lv.1 mouthpiece on floor!
            if (p.kind === 'ammo') return false;
            if (p.kind === 'weapon' && (p.weaponLevel === 5 || p.weaponLevel === 7)) return false;
            if (p.kind === 'scissors' && (p.scissorsLevel ?? 1) > 1) return false;
            if (p.kind === 'mouthpiece' && (p.mouthpieceLevel ?? 1) > 1) return false;
            return true;
          })
        : mode === 'free_play'
          ? PICKUP_SPAWNS_FREE
          : PICKUP_SPAWNS_TIME;
    const shuffledWeaponCells = [...RANDOM_WEAPON_SPAWN_CELLS];
    for (let i = shuffledWeaponCells.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffledWeaponCells[i];
      shuffledWeaponCells[i] = shuffledWeaponCells[j];
      shuffledWeaponCells[j] = tmp;
    }
    let weaponCellCursor = 0;

    const activeLevel = this.getActiveWeapon().level;
    pickupDefs.forEach((def) => {
      if (
        mode === 'robot_invasion' &&
        !this.canSpawnFloorPickup(def.kind, {
          weaponLevel: def.weaponLevel,
          mouthpieceLevel: def.mouthpieceLevel,
          scissorsLevel: def.scissorsLevel,
          ammoAmount: def.ammoAmount,
        })
      ) {
        return;
      }
      const cellCoord =
        def.kind === 'weapon' && weaponCellCursor < shuffledWeaponCells.length
          ? shuffledWeaponCells[weaponCellCursor++]
          : { col: def.col, row: def.row };
      const pos = cellToWorld(cellCoord.col, cellCoord.row);
      const forcedBagLevel = mode === 'robot_invasion' && def.kind === 'bag' ? 1 : undefined;
      const bagNextTier = (forcedBagLevel ?? Math.min(3, this.bagLevel + 1)) as 1 | 2 | 3;
      const mesh = createPickupDisplay(
        def.kind,
        def.weaponLevel,
        this.weaponMats,
        activeLevel,
        def.mouthpieceLevel,
        'none',
        0,
        undefined,
        def.scissorsLevel,
        bagNextTier,
      );
      mesh.position.set(pos.x, 0, pos.z);
      this.worldDynamicGroup.add(mesh);

      this.pickups.push({
        id: def.id,
        kind: def.kind,
        weaponLevel: def.weaponLevel,
        weaponLoadedDarts: 0,
        weaponAmmoHolder: 'none',
        weaponHolderDarts: 0,
        weaponMouthpieceLevel: 0,
        mouthpieceLevel: def.mouthpieceLevel,
        scissorsLevel: def.scissorsLevel,
        forcedBagLevel,
        ammoAmount: def.ammoAmount,
        label: mode === 'robot_invasion' && def.kind === 'bag' ? 'BOLSA SIMPLES (NV.1)' : def.label,
        x: pos.x,
        z: pos.z,
        group: mesh,
        collected: false,
      });
    });

    // 5. Spawn hidden loose white paper sheets ONLY in crafting modes (9 in Modo Livre; 5 spread spots in Invasão Robótica)
    if (mode === 'free_play' || mode === 'robot_invasion') {
      const sheetDefs =
        mode === 'robot_invasion'
          ? PAPER_SHEET_SPAWNS.filter((d) =>
              d.id === 'paper-1' ||
              d.id === 'paper-3' ||
              d.id === 'paper-4' ||
              d.id === 'paper-7' ||
              d.id === 'paper-9',
            )
          : PAPER_SHEET_SPAWNS;
      sheetDefs.forEach((def) => {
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
          respawnTimer: 0,
        });
      });
    }

    this.rebuildEquippedWeaponMesh();
  }

  // --- Public UI Controls ---

  /** Registers an imperative high-FPS canvas renderer for the minimap (bypasses React state completely!) */
  public setRadarDrawCallback(fn: ((snapshot: RadarSnapshot) => void) | null) {
    this.radarDrawCallback = fn;
    if (fn) {
      this.emitRadar();
    }
  }

  public setSniperScopeFrameCallback(
    fn: ((frame: { opacity: number; swayX: number; swayY: number; kick: number }) => void) | null,
  ) {
    this.sniperScopeFrameCallback = fn;
  }

  /** Registers React UI callback for Gamepad menu/modal navigation (D-Pad, Stick, A/B/Start) */
  public setGamepadNavCallback(fn: ((action: GamepadNavAction) => void) | null) {
    this.gamepadNavCallback = fn;
  }

  /** Temporarily suspends menu navigation events while capturing a gamepad button remap */
  public setGamepadNavSuspended(suspended: boolean) {
    this.gamepadNavSuspended = suspended;
  }

  public setBackgroundRenderPaused(paused: boolean) {
    this.backgroundRenderPaused = paused;
  }

  private ensureArsenalScene() {
    if (this.arsenalScene && this.arsenalCamera) return;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1015);
    if (this.scene.environment) {
      scene.environment = this.scene.environment;
    }

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.05, 25);
    camera.position.set(0, 0.28, 1.78);
    camera.lookAt(0, 0.04, 0);

    const hemi = new THREE.HemisphereLight(0xfff4e0, 0x3b3328, 1.3);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffe9c4, 2.0);
    keyLight.position.set(2.2, 3.4, 2.8);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.95);
    rimLight.position.set(-2.5, 1.2, -2.0);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.55);
    fillLight.position.set(0, -1.5, 2.0);
    scene.add(fillLight);

    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -0.06, 0);

    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x1c2026,
      roughness: 0.45,
      metalness: 0.65,
    });
    const baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.055, 36), baseMat);
    pedestalGroup.add(baseCyl);

    const glowRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
    });
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.011, 10, 44), glowRingMat);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.03;
    pedestalGroup.add(glowRing);

    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.45,
    });
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.0055, 8, 36), innerRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.031;
    pedestalGroup.add(innerRing);
    scene.add(pedestalGroup);

    this.arsenalScene = scene;
    this.arsenalCamera = camera;
    this.arsenalPedestal = pedestalGroup;
    this.arsenalGlowRingMat = glowRingMat;
  }

  private buildWorkshopObject(id: WorkshopItemId): {
    raw: THREE.Object3D;
    fitSize?: number;
    initRot?: [number, number, number];
    keepWeaponSizing?: boolean;
  } {
    if (typeof id === 'number') {
      return {
        raw: createWeaponModel(id, 'none', this.weaponMats, 0, 0),
        keepWeaponSizing: true,
      };
    }
    if (id === 'karambit') {
      return {
        raw: createCardboardKarambitModel(this.weaponMats),
        keepWeaponSizing: true,
      };
    }
    switch (id) {
      // INIMIGOS
      case 'enemy_single':
        return { raw: createCardboardRobotModel('single', this.textures).group, fitSize: 0.72, initRot: [0.04, 0.38, 0] };
      case 'enemy_spider':
        return { raw: createCardboardRobotModel('spider', this.textures).group, fitSize: 0.70, initRot: [0.06, 0.42, 0] };
      case 'enemy_five':
        return { raw: createCardboardRobotModel('five', this.textures).group, fitSize: 0.74, initRot: [0.04, 0.38, 0] };
      case 'enemy_boss':
        return { raw: createCardboardRobotModel('boss', this.textures).group, fitSize: 0.78, initRot: [0.04, 0.36, 0] };
      case 'enemy_spider_boss':
        return { raw: createCardboardRobotModel('spider_boss', this.textures).group, fitSize: 0.78, initRot: [0.06, 0.42, 0] };

      // ALVOS
      case 'target_standard':
      case 'target_standard_medium':
      case 'target_standard_small': {
        const sizeFit = id === 'target_standard' ? 0.44 : id === 'target_standard_medium' ? 0.31 : 0.21;
        const targetTex =
          id === 'target_standard'
            ? this.textures.targetMap
            : id === 'target_standard_medium'
              ? this.textures.targetMapMedium
              : this.textures.targetMapSmall;
        const tg = new THREE.Group();
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.36, 0.36, 0.04, 32),
          new THREE.MeshStandardMaterial({
            map: targetTex,
            roughness: 0.55,
            metalness: 0.02,
          }),
        );
        disc.rotation.x = Math.PI / 2;
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.36, 0.018, 10, 32),
          this.weaponMats.cardboardEdge,
        );
        tg.add(disc, rim);
        return { raw: tg, fitSize: sizeFit, initRot: [0.05, 0.25, 0] };
      }
      case 'target_balloon':
        return { raw: createBalloonTargetMesh(this.textures.balloonFaceMaps[0], 0xdc2626).group, fitSize: 0.66, initRot: [0.04, 0.28, 0] };
      case 'target_balloon_1':
        return { raw: createBalloonTargetMesh(this.textures.balloonFaceMaps[1], 0xd97706).group, fitSize: 0.66, initRot: [0.04, 0.28, 0] };
      case 'target_balloon_2':
        return { raw: createBalloonTargetMesh(this.textures.balloonFaceMaps[2], 0x9333ea).group, fitSize: 0.66, initRot: [0.04, 0.28, 0] };
      case 'target_balloon_3':
        return { raw: createBalloonTargetMesh(this.textures.balloonFaceMaps[3], 0x2563eb).group, fitSize: 0.66, initRot: [0.04, 0.28, 0] };
      case 'target_balloon_vant':
        return { raw: createBalloonTargetMesh(this.textures.vantBalloonFaceMap, 0x16a34a).group, fitSize: 0.66, initRot: [0.04, 0.28, 0] };
      case 'target_can':
        return { raw: createCanModel({ scale: 1.0, castShadow: false, receiveShadow: false }).group, fitSize: 0.56, initRot: [0.06, 0.22, 0] };
      case 'target_bottle':
        return { raw: createGlassBottleModel({ scale: 1.0, castShadow: false, receiveShadow: false }).group, fitSize: 0.66, initRot: [0.06, 0.22, 0] };
      case 'target_drone':
        return { raw: createFlyingDroneMesh().group, fitSize: 0.68, initRot: [0.16, 0.45, 0] };

      // ITENS (todos os 19)
      case 'item_bag_1':
        return { raw: createBagPickupMesh(1), fitSize: 0.62, initRot: [0.06, 0.35, 0] };
      case 'item_bag_2':
        return { raw: createBagPickupMesh(2), fitSize: 0.62, initRot: [0.06, 0.35, 0] };
      case 'item_bag_3':
        return { raw: createBagPickupMesh(3), fitSize: 0.62, initRot: [0.06, 0.35, 0] };
      case 'item_dart':
        return { raw: createPaperDartMesh(this.weaponMats, 1.0), fitSize: 0.64, initRot: [0.18, Math.PI * 0.42, 0.08] };
      case 'item_ammo_crate':
        return { raw: createRobotAmmoCrateMesh(this.textures), fitSize: 0.60, initRot: [0.14, 0.45, 0] };
      case 'item_quiver':
        return { raw: createQuiverMesh(this.weaponMats, 3), fitSize: 0.56, initRot: [0.12, 0.48, 0] };
      case 'item_drum':
        return { raw: createDrumHolderMesh(this.weaponMats, 6), fitSize: 0.58, initRot: [0.16, 0.42, 0] };
      case 'item_belt':
        return { raw: createBeltHolderMesh(this.weaponMats, 10, false), fitSize: 0.64, initRot: [0.22, 0.38, 0.06] };
      case 'item_bocal_1':
        return { raw: createMouthpieceMesh(1, false, this.weaponMats), fitSize: 0.50, initRot: [0.22, Math.PI * 0.4, 0.06] };
      case 'item_bocal_2':
        return { raw: createMouthpieceMesh(2, false, this.weaponMats), fitSize: 0.54, initRot: [0.22, Math.PI * 0.4, 0.06] };
      case 'item_bocal_3':
        return { raw: createMouthpieceMesh(3, false, this.weaponMats), fitSize: 0.58, initRot: [0.22, Math.PI * 0.4, 0.06] };
      case 'item_sheet':
        return { raw: createFloorPaperSheetMesh(this.weaponMats), fitSize: 0.60, initRot: [0.42, 0.35, 0.08] };
      case 'item_strips':
        return { raw: createPaperStripBundleMesh(this.weaponMats), fitSize: 0.58, initRot: [0.38, 0.35, 0.06] };
      case 'item_scissors_1':
        return { raw: createScissorsPickupMesh(1), fitSize: 0.62, initRot: [0.2, 0.35, 0.12] };
      case 'item_scissors_2':
        return { raw: createScissorsPickupMesh(2), fitSize: 0.62, initRot: [0.2, 0.35, 0.12] };
      case 'item_scissors_3':
        return { raw: createScissorsPickupMesh(3), fitSize: 0.62, initRot: [0.2, 0.35, 0.12] };
      case 'item_boost_stamina':
        return { raw: createBoostPickupMesh('stamina', this.weaponMats), fitSize: 0.58, initRot: [0.1, 0.3, 0] };
      case 'item_boost_combat':
        return { raw: createBoostPickupMesh('combat', this.weaponMats), fitSize: 0.58, initRot: [0.1, 0.3, 0] };
      case 'item_boost_craft':
        return { raw: createBoostPickupMesh('craft', this.weaponMats), fitSize: 0.58, initRot: [0.1, 0.3, 0] };
      case 'item_health_pack':
        return { raw: createHealthBoostPickupMesh(), fitSize: 0.58, initRot: [0.14, 0.35, 0] };
      case 'item_brown_capy':
        return { raw: createBrownCapyCanModel(), fitSize: 0.62, initRot: [0.08, 0.25, 0] };
      case 'item_pobrickers':
        return { raw: createPobrickersBarModel(), fitSize: 0.66, initRot: [0.15, 0.25, 0] };
    }
  }

  private fitWorkshopWrapper(
    wrapper: THREE.Group,
    raw: THREE.Object3D,
    heroPivot: THREE.Group,
    opts: { maxHeight: number; maxWidth: number; initRot: [number, number, number] },
  ): boolean {
    // Measure strictly in local space (reset wrapper & pivot transforms first so async GLB refits never offset by world position!)
    const prevPos = wrapper.position.clone();
    const prevRot = wrapper.rotation.clone();
    wrapper.position.set(0, 0, 0);
    wrapper.rotation.set(0, 0, 0);
    heroPivot.scale.setScalar(1);
    heroPivot.rotation.set(0, 0, 0);
    raw.position.set(0, 0, 0);
    wrapper.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(raw);
    if (box.isEmpty()) {
      wrapper.position.copy(prevPos);
      wrapper.rotation.copy(prevRot);
      wrapper.userData.needsRefit = true;
      wrapper.userData.refitArgs = { raw, heroPivot, opts };
      return false;
    }

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    raw.position.sub(center);

    raw.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });

    const horizMax = Math.max(0.001, size.x, size.z);
    const vertMax = Math.max(0.001, size.y);
    const scale = Math.min(opts.maxWidth / horizMax, opts.maxHeight / vertMax);
    heroPivot.scale.setScalar(scale);
    heroPivot.rotation.set(opts.initRot[0], opts.initRot[1], opts.initRot[2]);
    wrapper.position.copy(prevPos);
    wrapper.rotation.copy(prevRot);
    wrapper.userData.needsRefit = false;
    return true;
  }

  private getOrCreateArsenalWeapon(id: WorkshopItemId): THREE.Group {
    const cached = this.arsenalWeapons.get(id);
    if (cached) return cached;

    const wrapper = new THREE.Group();
    const built = this.buildWorkshopObject(id);
    const raw = built.raw;

    raw.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });

    const heroPivot = new THREE.Group();
    heroPivot.add(raw);
    if (built.keepWeaponSizing) {
      const box = new THREE.Box3().setFromObject(raw);
      const center = new THREE.Vector3();
      box.getCenter(center);
      if (!box.isEmpty()) {
        raw.position.sub(center);
      } else if (id === 'karambit') {
        void preloadKarambitModel().then(() => {
          const loadedBox = new THREE.Box3().setFromObject(raw);
          if (!loadedBox.isEmpty()) {
            const c = new THREE.Vector3();
            loadedBox.getCenter(c);
            raw.position.sub(c);
          }
        });
      }
      if (id === 'karambit') {
        heroPivot.scale.setScalar(2.05);
        heroPivot.rotation.set(0.15, -0.45, 0.25);
      } else {
        // Orient sideways 3/4 hero profile so the full length of the blowgun is clearly visible
        heroPivot.scale.setScalar(1.22);
        heroPivot.rotation.set(0.08, Math.PI * 0.44, 0.03);
      }
      wrapper.userData.baseY = 0.25;
      wrapper.userData.needsRefit = false;
    } else {
      const isCompact =
        id === 'item_bocal_1' ||
        id === 'item_bocal_2' ||
        id === 'item_bocal_3' ||
        id === 'item_quiver' ||
        id === 'item_drum' ||
        id === 'item_scissors_1' ||
        id === 'item_scissors_2' ||
        id === 'item_scissors_3';
      const isScissors =
        id === 'item_scissors_1' || id === 'item_scissors_2' || id === 'item_scissors_3';
      let maxHeight = isCompact ? 0.30 : 0.36;
      let maxWidth = isCompact ? 0.46 : 0.56;
      let baseY = isScissors ? 0.24 : 0.19;
      if (id === 'item_scissors_2') {
        maxHeight = 0.335;
        maxWidth = 0.51;
        baseY = 0.255;
      } else if (id === 'item_scissors_3') {
        maxHeight = 0.37;
        maxWidth = 0.56;
        baseY = 0.27;
      } else if (id === 'target_standard') {
        maxHeight = 0.44;
        maxWidth = 0.44;
      } else if (id === 'target_standard_medium') {
        maxHeight = 0.31;
        maxWidth = 0.31;
      } else if (id === 'target_standard_small') {
        maxHeight = 0.21;
        maxWidth = 0.21;
      }
      const initRot = built.initRot ?? [0.08, 0.35, 0];
      wrapper.userData.baseY = baseY;
      this.fitWorkshopWrapper(wrapper, raw, heroPivot, { maxHeight, maxWidth, initRot });
    }
    wrapper.add(heroPivot);
    wrapper.visible = false;
    this.arsenalScene?.add(wrapper);
    this.arsenalWeapons.set(id, wrapper);
    return wrapper;
  }

  public setArsenalActive(active: boolean, initialWeapon?: WorkshopItemId) {
    this.arsenalActive = active;
    this.backgroundRenderPaused = active;
    if (active) {
      this.ensureArsenalScene();
      if (this.arsenalCamera) {
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        this.arsenalCamera.aspect = w / h;
        this.arsenalCamera.updateProjectionMatrix();
      }
      this.arsenalDragging = false;
      this.arsenalYaw = 0;
      this.arsenalPitch = 0;
      this.arsenalTargetYaw = 0;
      this.arsenalTargetPitch = 0;
      this.arsenalIdleSpin = 0;
      this.arsenalSlideAnim = 0;
      if (initialWeapon !== undefined) {
        this.setArsenalWeapon(initialWeapon, 0);
      } else if (this.arsenalWeaponId !== null) {
        this.setArsenalWeapon(this.arsenalWeaponId, 0);
      }
    } else {
      // Clear active showcase item & hide all models when closing any Workshop category
      this.arsenalWeaponId = null;
      this.arsenalWeapons.forEach((g) => {
        g.visible = false;
      });
    }
  }

  public setArsenalWeapon(id: WorkshopItemId, slideDir: -1 | 0 | 1 = 0) {
    this.arsenalWeaponId = id;
    this.arsenalTargetYaw = 0;
    this.arsenalTargetPitch = 0;
    this.arsenalSlideDir = slideDir;
    this.arsenalSlideAnim = slideDir !== 0 ? 1.0 : 0;

    if (!this.arsenalScene) return;
    const activeGroup = this.getOrCreateArsenalWeapon(id);
    this.arsenalWeapons.forEach((g) => {
      g.visible = g === activeGroup && !activeGroup.userData.needsRefit;
    });
  }

  public setArsenalDragging(dragging: boolean) {
    this.arsenalDragging = dragging;
  }

  public rotateArsenalWeapon(dx: number, dy: number) {
    this.arsenalTargetYaw += dx * 0.011;
    this.arsenalTargetPitch = Math.max(-0.85, Math.min(0.85, this.arsenalTargetPitch + dy * 0.009));
  }

  public resetArsenalRotation() {
    this.arsenalTargetYaw = 0;
    this.arsenalTargetPitch = 0;
    this.arsenalIdleSpin = 0;
  }

  private updateAndRenderArsenal(dt: number, now: number) {
    if (!this.arsenalScene || !this.arsenalCamera) return;

    if (!this.arsenalDragging) {
      this.arsenalIdleSpin += dt * 0.38;
    }
    const lerpFactor = Math.min(1, dt * 10);
    this.arsenalYaw += (this.arsenalTargetYaw - this.arsenalYaw) * lerpFactor;
    this.arsenalPitch += (this.arsenalTargetPitch - this.arsenalPitch) * lerpFactor;
    if (this.arsenalSlideAnim > 0) {
      this.arsenalSlideAnim = Math.max(0, this.arsenalSlideAnim - dt * 4.5);
    }

    if (this.arsenalWeaponId !== null) {
      const activeGroup = this.getOrCreateArsenalWeapon(this.arsenalWeaponId);
      if (activeGroup.userData.needsRefit && activeGroup.userData.refitArgs) {
        const { raw, heroPivot, opts } = activeGroup.userData.refitArgs;
        this.fitWorkshopWrapper(activeGroup, raw, heroPivot, opts);
      }
      const slideOffset = this.arsenalSlideAnim * this.arsenalSlideAnim * this.arsenalSlideDir * 0.55;
      const bob = Math.sin(now * 0.0022) * 0.014;
      const baseY = typeof activeGroup.userData.baseY === 'number' ? activeGroup.userData.baseY : 0.22;
      activeGroup.visible = !activeGroup.userData.needsRefit;
      activeGroup.position.set(slideOffset, baseY + bob, 0.04);
      activeGroup.rotation.set(this.arsenalPitch, this.arsenalYaw + this.arsenalIdleSpin, 0);
    }

    if (this.arsenalGlowRingMat) {
      this.arsenalGlowRingMat.opacity = 0.72 + Math.sin(now * 0.003) * 0.16;
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, w, h);
    this.renderer.clear();
    this.renderer.render(this.arsenalScene, this.arsenalCamera);
  }

  public playMenuNavSound(isConfirm = false) {
    this.sound.playMenuNav(isConfirm);
  }

  private beginMatchCountdown(targetMode: GameMode) {
    this.resetWorldEntities(targetMode);
    this.atmosphere.configureForMode(targetMode, true);
    this.camera.fov = 75;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(this.playerPos.x, this.eyeHeight, this.playerPos.z);
    this.camera.rotation.set(0, this.playerYaw, 0, 'YXZ');
    this.phase = 'countdown';
    this.countdownTimer = targetMode === 'time_attack' ? 5.0 : 3.0;
    this.lastCountdownBeep = Math.ceil(this.countdownTimer);
    this.lastCursorX = null;
    this.lastCursorY = null;
    this.sound.playCountdownTick(false);
    this.requestPointerLock();
    this.emitHud();
    this.emitRadar();
  }

  public setTimeOfDayOverride(preset: TimeOfDayPreset | null) {
    this.atmosphere.setDebugOverride(preset);
  }

  public startGame(mode?: GameMode, robotDifficulty?: RobotDifficulty) {
    this.sound.unlock();
    this.multiplayerMode = null;
    this.multiplayerRoomCode = null;
    this.multiplayerPlayerCount = 0;
    this.clearRemoteAvatars();
    const targetMode = mode ?? this.gameMode;
    if (targetMode === 'robot_invasion' && robotDifficulty) {
      this.robotDifficulty = robotDifficulty;
    }
    this.beginMatchCountdown(targetMode);
  }

  public startMultiplayerMatch(
    mode: MultiplayerMode,
    roomCode: string,
    playerCount: number,
    _seed: number,
  ) {
    this.sound.unlock();
    this.multiplayerMode = mode;
    this.multiplayerRoomCode = roomCode;
    this.multiplayerPlayerCount = playerCount;
    this.mpKillFeed = [];
    this.mpScoreboard = [];
    this.mpTeamScore = 0;
    this.mpRespawnTimer = 0;
    this.mpEliminatedBy = null;
    this.mpMatchWinner = null;
    this.clearRemoteAvatars();
    // Both Co-op & Arena use the open 17x17 courtyard (free_play arena geometry)
    this.beginMatchCountdown('free_play');
  }

  public setMultiplayerCallbacks(
    callbacks: {
      onDartFired: (dart: Omit<RemoteDartPayload, 'shooterId'>) => void;
      onChestOpened: (chestId: string) => void;
      onPickupTaken: (pickupId: string) => void;
      onPlayerHit: (targetId: string, damage: number, isHeadshot: boolean) => void;
      onPlayerRespawn: () => void;
      onCoopEntityHit: (entityKind: 'target' | 'balloon' | 'drone', entityId: number, points: number) => void;
    } | null,
  ) {
    this.mpCallbacks = callbacks;
  }

  public spawnRemoteDart(dart: RemoteDartPayload) {
    if (this.phase !== 'playing') return;
    const mesh = createPaperDartMesh(this.weaponMats, dart.isSniper ? 1.55 : 1.32);
    const pos = new THREE.Vector3(dart.ox, dart.oy, dart.oz);
    const vel = new THREE.Vector3(dart.vx, dart.vy, dart.vz);
    mesh.position.copy(pos);
    mesh.lookAt(pos.clone().add(vel));
    mesh.rotateY(Math.PI);
    this.worldDynamicGroup.add(mesh);
    this.mpVisualDarts.push({
      mesh,
      pos,
      vel,
      gravity: dart.gravity,
      drag: dart.drag,
      life: 0,
    });
    const dist = pos.distanceTo(this.playerPos);
    if (dist < 28) {
      this.sound.playBlow(dart.isSniper, dart.isDouble);
    }
  }

  public applyRemoteChestOpened(chestId: string) {
    const ch = this.chests.find((c) => c.id === chestId);
    if (!ch || ch.opened) return;
    ch.opened = true;
    ch.glowRing.visible = false;
    ch.respawnTimer =
      this.multiplayerMode !== null
        ? MULTIPLAYER_MODE_SPECS[this.multiplayerMode].chestRespawnSeconds
        : CHEST_RESPAWN_SECONDS;
  }

  public applyRemotePickupTaken(pickupId: string) {
    const p = this.pickups.find((item) => item.id === pickupId);
    if (!p || p.collected) return;
    p.collected = true;
    p.group.visible = false;
  }

  public applyRemotePlayerDamaged(payload: PlayerDamagedPayload) {
    if (this.multiplayerMode !== 'arena' || this.phase !== 'playing' || this.mpRespawnTimer > 0) return;
    this.playerHealth = Math.max(0, payload.newHealth);
    this.damageFlash = 1.0;
    this.recoilKick = Math.min(1, this.recoilKick + 0.35);
    this.sound.playPlayerDamage();
    this.triggerGamepadRumble(160, 0.65, 0.5);

    if (payload.killed || this.playerHealth <= 0) {
      this.playerHealth = 0;
      this.mpRespawnTimer = 3.0;
      this.mpEliminatedBy = payload.attackerName;
      this.showToast(
        payload.isHeadshot
          ? `Eliminado por ${payload.attackerName} (HEADSHOT)! Renascendo em 3s...`
          : `Eliminado por ${payload.attackerName}! Renascendo em 3s...`,
        'red',
      );
    }
    this.emitHud();
  }

  public pushKillFeed(text: string, accent: 'red' | 'gold' | 'cyan' = 'red') {
    this.mpKillFeed = [
      { id: this.mpKillFeedSeq++, text, accent },
      ...this.mpKillFeed,
    ].slice(0, 5);
    this.emitHud();
  }

  public setMultiplayerScoreboard(scoreboard: MultiplayerScoreEntry[], teamScore: number) {
    this.mpScoreboard = scoreboard;
    this.mpTeamScore = teamScore;
    this.emitHud();
  }

  public applyRemoteCoopEntityHit(payload: CoopEntityHitPayload) {
    if (this.multiplayerMode !== 'coop') return;
    if (payload.entityKind === 'target') {
      const t = this.targets.find((x) => x.id === payload.entityId);
      if (t && t.state === 'alive') {
        t.state = 'destroyed';
        t.group.visible = false;
        t.respawnTimer = TARGET_RESPAWN_SECONDS;
        this.spawnImpactBurst(t.group.position, true);
      }
    } else if (payload.entityKind === 'balloon') {
      const b = this.balloons.find((x) => x.id === payload.entityId);
      if (b && b.state === 'alive') {
        b.state = 'popped';
        b.group.visible = false;
        b.respawnTimer = BALLOON_RESPAWN_SECONDS;
        this.spawnImpactBurst(b.group.position, true, b.colorHex);
      }
    } else if (payload.entityKind === 'drone') {
      const d = this.drones.find((x) => x.id === payload.entityId);
      if (d && d.state === 'alive') {
        d.state = 'destroyed';
        d.group.visible = false;
        d.respawnTimer = DRONE_RESPAWN_SECONDS;
        this.spawnImpactBurst(d.group.position, true, 0x38bdf8);
      }
    }
    this.pushKillFeed(`${payload.byName} acertou (+${payload.points} pts)`, 'cyan');
  }

  public applyMultiplayerMatchWinner(winnerName: string, kills: number) {
    this.mpMatchWinner = `${winnerName} venceu a Arena (${kills} eliminações)!`;
    this.pushKillFeed(this.mpMatchWinner, 'gold');
    this.showToast(this.mpMatchWinner, 'gold');
    this.emitHud();
  }

  private updateMpVisualDartsAndRespawn(dt: number) {
    // 1. Arena PvP Respawn Countdown
    if (this.mpRespawnTimer > 0) {
      this.mpRespawnTimer = Math.max(0, this.mpRespawnTimer - dt);
      if (this.mpRespawnTimer <= 0) {
        // Pick a spawn point farthest from other players
        let bestSpawn = PLAYER_SPAWN_POINTS[0];
        let bestMinDist = -1;
        for (const sp of PLAYER_SPAWN_POINTS) {
          const pos = cellToWorld(sp.col, sp.row);
          let minD = 999;
          for (const av of this.remoteAvatars.values()) {
            const d = Math.hypot(av.targetPos.x - pos.x, av.targetPos.z - pos.z);
            if (d < minD) minD = d;
          }
          if (minD > bestMinDist) {
            bestMinDist = minD;
            bestSpawn = sp;
          }
        }
        const pos = cellToWorld(bestSpawn.col, bestSpawn.row);
        this.playerPos.set(pos.x, this.eyeHeight, pos.z);
        this.playerYaw = bestSpawn.yaw;
        this.playerPitch = 0;
        this.playerY = 0;
        this.playerVy = 0;
        this.playerHealth = this.playerMaxHealth;
        this.mpEliminatedBy = null;
        this.mpCallbacks?.onPlayerRespawn();
        this.showToast('Você renasceu com 100/100 de vida!', 'cyan');
        this.emitHud();
      }
    }

    // 2. Remote visual darts flight
    if (this.mpVisualDarts.length === 0) return;
    const grid = this.getCurrentGrid();
    for (let i = this.mpVisualDarts.length - 1; i >= 0; i--) {
      const d = this.mpVisualDarts[i];
      d.life += dt;
      const dragFactor = Math.max(0.4, 1 - d.drag * dt);
      d.vel.x *= dragFactor;
      d.vel.z *= dragFactor;
      d.vel.y -= d.gravity * dt;
      d.pos.addScaledVector(d.vel, dt);
      d.mesh.position.copy(d.pos);
      d.mesh.lookAt(d.pos.x + d.vel.x, d.pos.y + d.vel.y, d.pos.z + d.vel.z);
      d.mesh.rotateY(Math.PI);
      if (d.pos.y <= 0.04 || d.life > 3.0 || isPointInsideWall(d.pos.x, d.pos.y, d.pos.z, grid)) {
        this.worldDynamicGroup.remove(d.mesh);
        this.mpVisualDarts.splice(i, 1);
      }
    }
  }

  public getLocalNetworkState(): LocalNetworkPlayerPayload {
    const active = this.getActiveWeapon();
    return {
      x: Number(this.playerPos.x.toFixed(3)),
      y: Number((this.camera.position.y || this.eyeHeight).toFixed(3)),
      z: Number(this.playerPos.z.toFixed(3)),
      yaw: Number(this.playerYaw.toFixed(3)),
      pitch: Number(this.playerPitch.toFixed(3)),
      weaponLevel: active.level,
      isMelee: this.activeSlot === 1,
      isSprinting: this.isSprinting,
      isSliding: this.isSliding,
      isCrouching: this.isCrouching,
      isAiming: this.aimProgress > 0.35,
      health: this.playerHealth,
    };
  }

  public setRemotePlayers(players: RemotePlayerState[]) {
    const activeIds = new Set<string>();
    for (const p of players) {
      activeIds.add(p.id);
      let avatar = this.remoteAvatars.get(p.id);
      if (!avatar) {
        avatar = this.createRemoteAvatar(p);
        this.remoteAvatars.set(p.id, avatar);
        this.remotePlayersGroup.add(avatar.root);
      }

      const footY = Math.max(0, p.y - (p.isCrouching ? 1.08 : this.eyeHeight));
      avatar.targetPos.set(p.x, footY, p.z);
      avatar.root.scale.y = p.isCrouching ? 0.72 : 1.0;
      avatar.targetYaw = p.yaw;
      avatar.targetPitch = p.pitch;
      avatar.isSprinting = p.isSprinting;
      avatar.isSliding = p.isSliding;

      const nextKey = p.isMelee ? 'melee' : `w${p.weaponLevel}`;
      if (avatar.weaponKey !== nextKey) {
        if (avatar.weaponMesh) {
          avatar.weaponPivot.remove(avatar.weaponMesh);
        }
        const newMesh = p.isMelee
          ? createCardboardKarambitModel(this.weaponMats)
          : createWeaponModel(p.weaponLevel, 'none', this.weaponMats, 0, 0);
        newMesh.scale.setScalar(p.isMelee ? 1.15 : 0.92);
        avatar.weaponPivot.add(newMesh);
        avatar.weaponMesh = newMesh;
        avatar.weaponKey = nextKey;
        applyHandPose(avatar.rightHand, p.isMelee ? 'grip_karambit' : 'grip_pipe', 1);
      }
    }

    for (const [id, avatar] of Array.from(this.remoteAvatars.entries())) {
      if (!activeIds.has(id)) {
        this.remotePlayersGroup.remove(avatar.root);
        this.remoteAvatars.delete(id);
      }
    }
    if (this.multiplayerMode !== null) {
      this.multiplayerPlayerCount = players.length + 1;
    }
  }

  private clearRemoteAvatars() {
    for (const avatar of this.remoteAvatars.values()) {
      this.remotePlayersGroup.remove(avatar.root);
    }
    this.remoteAvatars.clear();
  }

  private createRemoteAvatar(player: RemotePlayerState): StylizedCharacterAvatar {
    const avatar = createStylizedCharacterAvatar({
      nickname: player.nickname,
      shortsColor: player.color || '#437988',
      mats: this.weaponMats,
    });
    const footY = Math.max(0, player.y - this.eyeHeight);
    avatar.root.position.set(player.x, footY, player.z);
    avatar.root.rotation.y = player.yaw;
    avatar.targetPos.set(player.x, footY, player.z);
    avatar.targetYaw = player.yaw;
    avatar.targetPitch = player.pitch;
    avatar.isSprinting = player.isSprinting;
    avatar.isSliding = player.isSliding;

    const weaponMesh = player.isMelee
      ? createCardboardKarambitModel(this.weaponMats)
      : createWeaponModel(player.weaponLevel, 'none', this.weaponMats, 0, 0);
    weaponMesh.scale.setScalar(player.isMelee ? 1.15 : 0.92);
    avatar.weaponPivot.add(weaponMesh);
    avatar.weaponMesh = weaponMesh;
    avatar.weaponKey = player.isMelee ? 'melee' : `w${player.weaponLevel}`;
    applyHandPose(avatar.rightHand, player.isMelee ? 'grip_karambit' : 'grip_pipe', 1);

    return avatar;
  }

  private updateRemotePlayers(dt: number) {
    if (this.remoteAvatars.size === 0) return;
    for (const avatar of this.remoteAvatars.values()) {
      updateStylizedCharacterAvatar(avatar, dt);
    }
  }

  public resumeGame() {
    this.sound.unlock();
    if (this.phase === 'paused' || this.phase === 'inventory') {
      this.phase = 'playing';
      this.lastCursorX = null;
      this.lastCursorY = null;
      this.requestPointerLock();
      this.emitHud();
    }
  }

  public restartGame() {
    this.sound.unlock();
    this.beginMatchCountdown(this.gameMode);
  }

  public returnToMenu() {
    this.phase = 'menu';
    this.multiplayerMode = null;
    this.multiplayerRoomCode = null;
    this.multiplayerPlayerCount = 0;
    this.clearRemoteAvatars();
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
    if (this.builtArenaMode !== 'time_attack') {
      this.resetWorldEntities('time_attack');
    }
    this.camera.fov = 75;
    this.camera.updateProjectionMatrix();
    this.emitHud();
  }

  public openInventory() {
    if (this.phase !== 'playing') return;
    if (this.posture === 'reloading' || this.posture === 'refilling_holder') {
      this.posture = 'idle';
      this.reloadDartMesh.visible = false;
      this.hands.resetToRestPose();
    }
    this.reloadKeyDown = false;
    this.reloadKeyHoldTime = 0;
    this.reloadKeyHandled = false;
    this.cancelInteractHold(false);
    this.sprintToggledOn = false;
    this.phase = 'inventory';
    this.keys.clear();
    this.rightMouseDown = false;
    this.aimToggle = false;
    this.isSprinting = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.slideProgress = 0;
    this.wasPointerLocked = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.sound.playAimShift();
    this.emitHud();
  }

  public closeInventory(fromEscape = false) {
    if (this.phase !== 'inventory') return;
    this.phase = 'playing';
    this.wasPointerLocked = false;
    this.modalExitTimestamp = performance.now();
    this.keys.clear();
    this.rightMouseDown = false;
    this.aimToggle = false;
    this.lastCursorX = null;
    this.lastCursorY = null;
    if (!fromEscape) {
      this.requestPointerLock();
    }
    this.emitHud();
  }

  /** Transfers (or swaps) a Bocal or Ammo Holder (Porta-Dardos +3 / Tambor +6 + its stored darts) between Slot 1 and Slot 2 */
  public transferAttachment(fromSlot: 0 | 1, toSlot: 0 | 1, kind: AttachmentKind) {
    if (fromSlot === toSlot) return;
    const src = this.weaponSlots[fromSlot];
    const dst = this.weaponSlots[toSlot];
    if (!src || !dst) return;
    if (kind === 'mouthpiece' && !WEAPON_SPECS[dst.level].supportsMouthpiece) {
      this.showToast(`${WEAPON_SPECS[dst.level].shortName} não suporta bocais!`, 'red');
      this.emitHud();
      return;
    }
    if (!WEAPON_SPECS[dst.level].supportsAttachments) {
      this.showToast(`${WEAPON_SPECS[dst.level].shortName} não suporta acessórios de bocal ou munição!`, 'red');
      this.emitHud();
      return;
    }

    if (kind === 'mouthpiece') {
      if (src.mouthpieceLevel === 0 && dst.mouthpieceLevel === 0) return;
      const tmp = src.mouthpieceLevel;
      src.mouthpieceLevel = dst.mouthpieceLevel;
      dst.mouthpieceLevel = tmp;
      this.sound.playPickup('quiver');
      const movedSpec = MOUTHPIECE_SPECS[dst.mouthpieceLevel];
      this.showToast(
        dst.mouthpieceLevel > 0
          ? `${movedSpec.shortName} movido para ${WEAPON_SPECS[dst.level].shortName}`
          : `Bocais trocados entre as armas`,
        'gold',
      );
    } else if (kind === 'ammoHolder') {
      if (src.ammoHolder === 'none' && dst.ammoHolder === 'none') return;
      if (src.ammoHolder === dst.ammoHolder && src.holderDarts === dst.holderDarts) return;
      const tmpHolder = src.ammoHolder;
      const tmpDarts = src.holderDarts;
      src.ammoHolder = dst.ammoHolder;
      src.holderDarts = dst.holderDarts;
      dst.ammoHolder = tmpHolder;
      dst.holderDarts = tmpDarts;
      this.sound.playPickup('quiver');
      const movedSpec = AMMO_HOLDER_SPECS[dst.ammoHolder];
      this.showToast(
        dst.ammoHolder !== 'none'
          ? `${movedSpec.shortName} (${dst.holderDarts}/${movedSpec.capacity}) movido para ${WEAPON_SPECS[dst.level].shortName}`
          : `Acessórios de munição trocados entre as armas`,
        'gold',
      );
    }

    this.rebuildEquippedWeaponMesh();
    this.emitHud();
  }

  /** Unequips a Bocal or Ammo Holder from the chosen weapon slot and drops it in front of the player */
  public unequipAttachment(slotIndex: 0 | 1, kind: AttachmentKind) {
    const weapon = this.weaponSlots[slotIndex];
    if (!weapon) return;

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);
    const sideOffset = kind === 'mouthpiece' ? 0.28 : -0.28;
    const rawDropX = this.playerPos.x + fwdX * 2.25 + rightX * sideOffset;
    const rawDropZ = this.playerPos.z + fwdZ * 2.25 + rightZ * sideOffset;
    const dropSpot = resolveMazeCollision(rawDropX, rawDropZ, 0.35, this.getCurrentGrid());
    const dropX = dropSpot.x;
    const dropZ = dropSpot.z;
    const noAutoLootUntil = this.elapsedSeconds + 3.5;

    const isGalleryNoDrop = this.gameMode === 'gallery_range';

    if (kind === 'mouthpiece') {
      if (weapon.mouthpieceLevel === 0) return;
      const lvl = weapon.mouthpieceLevel;
      weapon.mouthpieceLevel = 0;
      weapon.blockAutoUpgradeMouthpiece = false;
      if (!isGalleryNoDrop) {
        this.spawnDynamicPickup('mouthpiece', dropX, dropZ, {
          mouthpieceLevel: lvl,
          popFromX: this.playerPos.x,
          popFromZ: this.playerPos.z,
          noAutoLootUntil,
          bypassFloorCap: true,
          label: MOUTHPIECE_SPECS[lvl].name,
        });
      }
      this.sound.playAimShift();
    } else if (kind === 'ammoHolder') {
      if (weapon.ammoHolder === 'none') return;
      const oldKind = weapon.ammoHolder;
      const oldDarts = weapon.holderDarts;
      weapon.ammoHolder = 'none';
      weapon.holderDarts = 0;
      weapon.blockAutoUpgradeAmmoHolder = false;
      if (!isGalleryNoDrop) {
        const spec = AMMO_HOLDER_SPECS[oldKind];
        this.spawnDynamicPickup(oldKind, dropX, dropZ, {
          holderDarts: oldDarts,
          popFromX: this.playerPos.x,
          popFromZ: this.playerPos.z,
          noAutoLootUntil,
          bypassFloorCap: true,
          label: `${spec.name} (${oldDarts}/${spec.capacity})`,
        });
      }
      this.sound.playAimShift();
    }

    this.rebuildEquippedWeaponMesh();
    this.emitHud();
  }

  /** Switches active weapon between Slot 1 (Karambit Melee), Slot 2 (Primary Blowgun), and Slot 3 (Secondary Blowgun) */
  public selectSlot(slot: ActiveSlotNumber) {
    if (slot === this.activeSlot && this.pendingSwapSlot === null) return;
    if (slot === this.pendingSwapSlot) return;
    if (slot === 3 && !this.weaponSlots[1]) return;

    if (this.posture === 'attaching') {
      this.clearAttachAnimation(true);
    }
    if (this.posture === 'consuming') {
      this.clearConsumeAnimation();
    }
    if (this.posture === 'quick_firing') {
      this.posture = 'idle';
      this.quickFireTimer = 0;
      this.quickFireFired = false;
    }
    if (
      this.posture === 'reloading' ||
      this.posture === 'refilling_holder' ||
      this.posture === 'inspecting'
    ) {
      this.posture = 'idle';
      this.reloadDartMesh.visible = false;
      this.inspectTimer = 0;
      this.hands.resetToRestPose();
    }
    this.reloadKeyDown = false;
    this.reloadKeyHoldTime = 0;
    this.reloadKeyHandled = false;
    this.karambitSlashTimer = 0;

    // Start smooth holster-down -> swap -> draw-up animation from below
    this.pendingSwapSlot = slot;
    if (this.weaponSwapTimer <= 0) {
      this.weaponSwapTimer = this.weaponSwapDuration;
      this.sound.playAimShift();
      if (this.phase === 'playing') {
        this.emitNoise(this.playerPos.x, this.playerPos.z, 3.0, 'player');
      }
    } else if (this.weaponSwapTimer < this.weaponSwapDuration * 0.55) {
      this.weaponSwapTimer = this.weaponSwapDuration * 0.65;
    }
  }

  private commitSlotSwitch(slot: ActiveSlotNumber) {
    this.activeSlot = slot;

    if (slot === 2) {
      this.activeSlotIndex = 0;
      this.doubleBarrelIndex = 0;
    } else if (slot === 3) {
      this.activeSlotIndex = 1;
      this.doubleBarrelIndex = 0;
    } else {
      // Melee Karambit cancels blowgun ADS immediately
      this.rightMouseDown = false;
      this.aimToggle = false;
      this.gpAimHeld = false;
      this.aimProgress = 0;
    }

    this.rebuildEquippedWeaponMesh();
    if (slot === 1) {
      // Automatically spin the Karambit 1 full turn around the extended index finger on draw!
      this.karambitDrawSpinTimer = this.karambitDrawSpinDuration;
      this.sound.playKarambitSpin();
      this.showToast('Slot [1]: Karambit de Papelão (+14% velocidade de corrida)', 'gold');
    } else {
      this.karambitDrawSpinTimer = 0;
      const target = this.getActiveWeapon();
      const spec = WEAPON_SPECS[target.level];
      this.sound.playAimShift();
      this.showToast(
        `Slot [${slot}]: ${spec.name} (${target.loadedDarts}/${spec.capacity})`,
        'default',
      );
    }
    this.emitHud();
  }

  private updateWeaponSwapMotion(dt: number): { dropY: number; tiltX: number } {
    if (this.weaponSwapTimer <= 0) {
      return { dropY: 0, tiltX: 0 };
    }
    this.weaponSwapTimer = Math.max(0, this.weaponSwapTimer - dt);
    const p = 1 - this.weaponSwapTimer / this.weaponSwapDuration;

    if (p >= 0.45 && this.pendingSwapSlot !== null) {
      const next = this.pendingSwapSlot;
      this.pendingSwapSlot = null;
      this.commitSlotSwitch(next);
    }

    let dropT = 0;
    if (p < 0.45) {
      const u = p / 0.45;
      dropT = u * u * (3 - 2 * u);
    } else {
      const u = (p - 0.45) / 0.55;
      dropT = 1 - u * u * (3 - 2 * u);
    }

    return {
      dropY: -0.28 * dropT,
      tiltX: -0.46 * dropT,
    };
  }

  /** Backward-compatible blowgun slot switcher for Inventory modal (0 = Primary [2], 1 = Secondary [3]) */
  public selectWeaponSlot(slotIndex: 0 | 1) {
    this.selectSlot(slotIndex === 0 ? 2 : 3);
  }

  private cycleWeaponSlot(dir: 1 | -1) {
    // Scroll / swap cycles ONLY between equipped blowguns (Slot 2 & Slot 3) — NEVER Karambit!
    const order: ActiveSlotNumber[] = this.weaponSlots[1] ? [2, 3] : [2];
    if (this.activeSlot === 1) {
      this.selectSlot(this.activeSlotIndex === 1 && this.weaponSlots[1] ? 3 : 2);
      return;
    }
    if (order.length <= 1) return;
    const idx = order.indexOf(this.activeSlot);
    const next = order[(idx + dir + order.length) % order.length];
    this.selectSlot(next);
  }

  private toggleMeleeSlot() {
    if (this.activeSlot === 1) {
      this.selectSlot(this.activeSlotIndex === 1 && this.weaponSlots[1] ? 3 : 2);
    } else {
      this.selectSlot(1);
    }
  }

  private tryStartInspect() {
    if (this.phase !== 'playing') return;
    if (this.posture === 'reloading' || this.posture === 'refilling_holder') return;
    if (this.isSliding) return;
    if (this.activeSlot !== 1 && (this.rightMouseDown || this.aimToggle || this.gpAimHeld)) return;

    this.clearInspectAnimation(true);
    this.clearAttachAnimation(false);
    this.posture = 'inspecting';
    this.inspectTimer = 0;
    this.inspectTapSoundPlayed = false;
    this.inspectStageIndex = 0;
    this.inspectStageTimer = 0;
    this.inspectStageDetached = false;
    this.inspectStageReattached = false;
    this.inspectStageSoundPlayed = false;

    if (this.activeSlot === 1) {
      this.inspectStages = [];
      this.inspectDuration = 1.55;
      this.sound.playKarambitSpin();
    } else {
      const active = this.getActiveWeapon();
      const hasHolder = active.ammoHolder !== 'none';
      const hasMouthpiece = active.mouthpieceLevel > 0;

      if (!hasHolder && !hasMouthpiece) {
        // Sem acessórios: mantém exatamente a animação de inspeção atual
        this.inspectStages = [];
        if (active.level <= 2) {
          this.inspectDuration = 1.4;
        } else if (active.level <= 5) {
          this.inspectDuration = 2.25;
        } else {
          // Level 6 Sniper: full side pan along the 70cm tube & scope
          this.inspectDuration = 2.6;
        }
      } else {
        // Com 1 ou ambos acessórios: breve olhada na arma -> tambor/porta-dardos -> bocal
        const stages: Array<{ kind: 'weapon' | 'holder' | 'mouthpiece'; duration: number }> = [
          { kind: 'weapon', duration: active.level === 6 ? 1.55 : 1.25 },
        ];
        if (hasHolder) {
          // 0.35s remover + 2.30s girar/olhar + 0.42s reencaixar
          stages.push({ kind: 'holder', duration: 3.07 });
        }
        if (hasMouthpiece) {
          // 0.46s desenroscar + 2.30s girar/olhar + 0.50s enroscar de volta
          stages.push({ kind: 'mouthpiece', duration: 3.26 });
        }
        this.inspectStages = stages;
        this.inspectDuration = stages.reduce((acc, s) => acc + s.duration, 0);
      }
      this.sound.playAimShift();
    }
    this.emitHud();
  }

  private tryMeleeSlash() {
    if (this.karambitSlashTimer > 0) return;
    if (this.posture === 'inspecting') {
      this.posture = 'idle';
      this.inspectTimer = 0;
    }
    this.karambitSlashTimer = 0.34;
    this.sound.playKarambitSlash();
    this.triggerGamepadRumble(60, 0.2, 0.15);

    // Fun melee interaction: can pop a nearby balloon or smack a very close target (<= 2.4m)!
    this.camera.getWorldDirection(_forward);
    const ox = this.camera.position.x;
    const oy = this.camera.position.y;
    const oz = this.camera.position.z;

    for (const b of this.balloons) {
      if (b.state !== 'alive') continue;
      const vx = b.group.position.x - ox;
      const vy = b.group.position.y - oy;
      const vz = b.group.position.z - oz;
      const dist = Math.hypot(vx, vy, vz);
      if (dist <= 2.45) {
        const dot = (vx * _forward.x + vy * _forward.y + vz * _forward.z) / Math.max(0.01, dist);
        if (dot > 0.72) {
          const fakeDart: FlyingDart = {
            mesh: new THREE.Group(),
            originPos: this.camera.position.clone(),
            pos: b.group.position.clone(),
            vel: _forward.clone(),
            gravity: 0,
            drag: 0,
            life: 0,
            trailTimer: 0,
            bounced: false,
            isSniper: false,
            pierceRemaining: 1,
            hitBalloonIds: new Set<number>(),
            hitPointsTotal: 0,
            hitLabels: [],
          };
          this.handleBalloonPop(b, fakeDart);
          return;
        }
      }
    }
  }

  /** Uses 1 collected white paper sheet on the crate, slicing it horizontally into 4 vertical-stacked strips */
  public craftCutSheet() {
    if (!this.isCraftingEnabled()) return;
    if (this.phase !== 'crafting' || this.craftingStage !== 'idle') return;
    if (this.scissorsLevel === 0) {
      this.showToast(
        'Você precisa de uma Tesoura (Nv. 1–3) para cortar folhas! Tiras avulsas ainda podem virar dardos.',
        'red',
      );
      this.emitHud();
      return;
    }
    if (this.paperSheets <= 0) {
      this.showToast('Você não tem folhas de papel! Procure folhas espalhadas no chão.', 'red');
      this.emitHud();
      return;
    }
    const maxStrips = this.getPaperStripsMax();
    if (this.paperStrips + 4 > maxStrips) {
      this.showToast(
        `Espaço insuficiente de tiras (${this.paperStrips}/${maxStrips})! Precisa de 4 vagas livres ou uma Bolsa.`,
        'red',
      );
      this.emitHud();
      return;
    }

    const sSpec = SCISSORS_SPECS[this.scissorsLevel];
    this.sound.unlock();
    this.paperSheets -= 1;
    this.craftingStage = 'slicing';
    this.craftingTimer = 0;
    this.craftingDuration = this.hasBoost('craft') ? sSpec.cutDurationBoost : sSpec.cutDurationNormal;
    this.craftingRig.resetSequenceTrackers();
    this.sound.playPaperRustle();
    this.emitHud();
  }

  /** Uses 1 stacked paper strip from the bottom-right pile, folds it with both hands into a white dart, and sends it to the ammo HUD */
  public craftDartFromStrip() {
    if (!this.isCraftingEnabled()) return;
    if (this.phase !== 'crafting' || this.craftingStage !== 'idle') return;
    if (this.paperStrips <= 0) {
      this.showToast('Nenhuma tira recortada disponível. Recorte uma folha primeiro!', 'red');
      this.emitHud();
      return;
    }
    if (this.getActiveTotalDartSpace() <= 0) {
      this.showToast(
        `Bolsa cheia (${this.reserveDarts}/${this.getReserveMax()})! Segure [R] fora da bancada para abastecer o suporte ou encontre uma Bolsa.`,
        'red',
      );
      this.emitHud();
      return;
    }

    this.sound.unlock();
    this.paperStrips -= 1;
    this.craftingStage = 'folding';
    this.craftingTimer = 0;
    this.craftingDuration = this.hasBoost('craft') ? 0.9 : 1.68;
    this.craftingRig.resetSequenceTrackers();
    this.craftingRig.syncStackVisibility(this.paperStrips);
    this.sound.playPaperRustle();
    this.emitHud();
  }

  /** Exits wooden crate crafting mode cleanly, preserving any remaining cut strips for future crate visits */
  public exitCrafting(fromEscape = false) {
    if (this.phase !== 'crafting') return;

    if (this.craftingStage === 'slicing') {
      this.paperStrips = Math.min(this.getPaperStripsMax(), this.paperStrips + 4);
    } else if (this.craftingStage === 'folding') {
      this.paperStrips = Math.min(this.getPaperStripsMax(), this.paperStrips + 1);
    } else if (this.craftingStage === 'flying_to_hud') {
      this.addDartsToPlayer(1);
    }

    this.craftingStage = 'idle';
    this.craftingTimer = 0;
    this.activeCrate = null;
    this.craftingRig.group.visible = false;
    this.weaponPivot.visible = true;
    this.wasPointerLocked = false;
    this.modalExitTimestamp = performance.now();
    this.phase = 'playing';
    this.keys.clear();
    this.rightMouseDown = false;
    this.aimToggle = false;
    this.lastCursorX = null;
    this.lastCursorY = null;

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

    if (!fromEscape) {
      this.requestPointerLock();
    }
    this.emitHud();
  }

  private enterCrafting(crate: CrateWorkbenchDef) {
    if (!this.isCraftingEnabled()) return;
    this.sound.unlock();
    if (this.posture === 'reloading') {
      this.posture = 'idle';
      this.reloadDartMesh.visible = false;
      this.hands.resetToRestPose();
    }

    this.phase = 'crafting';
    if (this.craftHoloGroup) {
      this.craftHoloGroup.visible = false;
    }
    this.activeCrate = crate;
    this.craftingStage = 'idle';
    this.craftingTimer = 0;
    this.keys.clear();
    this.rightMouseDown = false;
    this.aimToggle = false;
    this.aimProgress = 0;
    this.isSprinting = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.slideProgress = 0;

    this.wasPointerLocked = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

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

  private applyLeftHandedMode() {
    this.viewModelRoot.scale.set(this.settings.leftHandedMode ? -1 : 1, 1, 1);
  }

  public updateSettings(partial: Partial<GameSettings>) {
    this.settings = {
      ...this.settings,
      ...partial,
      gamepadBindings: partial.gamepadBindings
        ? { ...this.settings.gamepadBindings, ...partial.gamepadBindings }
        : this.settings.gamepadBindings,
    };
    this.sound.setSoundProfile(this.settings.soundProfile);
    this.applyLeftHandedMode();
    if (this.settings.sprintMode === 'hold') {
      this.sprintToggledOn = false;
    }
    if (!this.settings.gamepadEnabled) {
      this.gpMoveX = 0;
      this.gpMoveZ = 0;
      this.gpAimHeld = false;
      this.gpSprintHeld = false;
    }
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota / privacy restrictions
    }
    this.emitHud();
  }

  public setMenuShowcaseWeapon(level: WeaponLevel) {
    this.menuShowcaseWeapon = level;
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

  private handleWeaponCycleInput(code: string): boolean {
    if (code === this.settings.nextWeaponBind) {
      this.cycleWeaponSlot(1);
      return true;
    }
    if (code === this.settings.prevWeaponBind) {
      this.cycleWeaponSlot(-1);
      return true;
    }
    return false;
  }

  // --- Event Listeners ---

  private onKeyDown = (e: KeyboardEvent) => {
    if (
      this.phase === 'playing' &&
      document.activeElement instanceof HTMLButtonElement
    ) {
      document.activeElement.blur();
    }
    if (this.phase === 'crafting') {
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        this.exitCrafting(true);
      } else if (e.code === this.settings.interactKey && !e.repeat) {
        this.exitCrafting(false);
      }
      return;
    }
    if (this.phase === 'inventory') {
      if ((e.code === 'Escape' || e.code === this.settings.inventoryKey) && !e.repeat) {
        e.preventDefault();
        this.closeInventory(e.code === 'Escape');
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

    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) {
      if (this.settings.sprintMode === 'toggle') {
        this.sprintToggledOn = !this.sprintToggledOn;
      }
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (this.isGrounded && !this.isVaulting) {
        if (this.tryStartVault()) return;
        const shiftHeld =
          this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.gpSprintHeld;
        const wantSprint =
          this.settings.sprintMode === 'toggle'
            ? this.sprintToggledOn
            : shiftHeld && !this.blockSprintUntilRelease;
        this.jumpedWhileSprinting = this.isSprinting || this.isSliding || wantSprint;
        this.slideBuffered = false;
        this.airVelX = this.lastHorizVelX * 0.78;
        this.airVelZ = this.lastHorizVelZ * 0.78;
        if (this.isSliding) {
          this.isSliding = false;
          this.slideCooldown = 0.25;
        }
        if (this.isCrouching) {
          this.isCrouching = false;
        }
        this.playerVy = 8.05;
        this.isGrounded = false;
        this.sound.playJump();
        this.emitNoise(this.playerPos.x, this.playerPos.z, 7.3, 'player');
      }
    } else if (e.code === 'KeyC' && !e.repeat) {
      if (!this.isGrounded) {
        if (
          this.slideCooldown <= 0 &&
          (!this.hasMovementStamina() || (!this.staminaExhausted && this.stamina >= 12))
        ) {
          this.slideBuffered = true;
        }
      } else if (this.isSprinting) {
        this.isCrouching = false;
        this.tryStartSlide();
      } else if (this.settings.crouchMode === 'hold') {
        this.isCrouching = true;
      } else {
        this.isCrouching = !this.isCrouching;
      }
    } else if (e.code === this.settings.inspectKey && !e.repeat) {
      this.tryStartInspect();
    } else if (e.code === this.settings.meleeKey && !e.repeat) {
      this.toggleMeleeSlot();
    } else if (e.code === this.settings.chocolateKey && !e.repeat) {
      this.useConsumable('pobrickers');
    } else if (e.code === this.settings.energyKey && !e.repeat) {
      this.useConsumable('brown_capy');
    } else if (e.code === 'KeyM' && !e.repeat) {
      e.preventDefault();
      this.mapOpen = !this.mapOpen;
      this.sound.playMenuNav(this.mapOpen);
      this.emitHud();
    } else if (!e.repeat && this.handleWeaponCycleInput(e.code)) {
      e.preventDefault();
    } else if (e.code === this.settings.inventoryKey && !e.repeat) {
      e.preventDefault();
      this.openInventory();
    } else if (e.code === 'KeyR' && !e.repeat) {
      if (this.activeSlot === 1) return;
      if (this.posture === 'inspecting') {
        this.posture = 'idle';
        this.inspectTimer = 0;
        this.hands.resetToRestPose();
      }
      const active = this.getActiveWeapon();
      const holderCap = AMMO_HOLDER_SPECS[active.ammoHolder].capacity;
      const canRefillHolder =
        active.ammoHolder !== 'none' && active.holderDarts < holderCap && this.reserveDarts > 0;
      if (canRefillHolder) {
        // Wait briefly to distinguish quick tap R (barrel reload) vs hold R (refill side quiver/drum!)
        this.reloadKeyDown = true;
        this.reloadKeyHoldTime = 0;
        this.reloadKeyHandled = false;
      } else {
        this.reloadKeyDown = false;
        this.reloadKeyHandled = true;
        this.tryStartReload();
      }
    } else if (e.code === this.settings.interactKey && !e.repeat) {
      this.handleInteractPress();
    } else if (e.code === 'KeyF' && !e.repeat) {
      if (this.activeSlot === 1) return;
      if (this.posture === 'inspecting') {
        this.posture = 'idle';
        this.inspectTimer = 0;
        this.hands.resetToRestPose();
      }
      this.aimToggle = !this.aimToggle;
      this.sound.playAimShift();
    } else if (e.code === 'Digit1') {
      this.selectSlot(1);
    } else if (e.code === 'Digit2') {
      this.selectSlot(2);
    } else if (e.code === 'Digit3') {
      this.selectSlot(3);
    } else if (e.code === 'Escape' && !e.repeat) {
      if (this.mapOpen) {
        this.mapOpen = false;
        this.emitHud();
      } else if (performance.now() - this.modalExitTimestamp > 220) {
        this.pauseGame();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyC' && this.settings.crouchMode === 'hold') {
      this.isCrouching = false;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.blockSprintUntilRelease = false;
    }
    if (e.code === this.settings.interactKey) {
      this.handleInteractRelease();
    }
    if (e.code === 'KeyR') {
      if (this.phase === 'playing' && this.reloadKeyDown && !this.reloadKeyHandled) {
        // Quick tap on R -> reload weapon chamber (prioritizing side holder!)
        this.tryStartReload();
      }
      if (this.posture === 'refilling_holder') {
        this.posture = 'idle';
        this.reloadDartMesh.visible = false;
        this.hands.resetToRestPose();
        this.emitHud();
      }
      this.reloadKeyDown = false;
      this.reloadKeyHoldTime = 0;
      this.reloadKeyHandled = false;
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase === 'inventory') {
      const mouseCode = `Mouse${e.button}`;
      if (e.button === 3 || e.button === 4) e.preventDefault();
      if (e.button !== 0 && e.button !== 2 && mouseCode === this.settings.inventoryKey) {
        e.preventDefault();
        this.closeInventory(true);
      }
      return;
    }
    if (this.phase === 'crafting') {
      const mouseCode = `Mouse${e.button}`;
      if (e.button === 3 || e.button === 4) e.preventDefault();
      if (e.button !== 0 && e.button !== 2 && mouseCode === this.settings.interactKey) {
        e.preventDefault();
        this.exitCrafting(false);
        return;
      }
      if (
        e.button === 0 &&
        e.target === this.renderer.domElement &&
        this.craftingStage === 'idle' &&
        this.paperStrips > 0
      ) {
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

    const mouseCode = `Mouse${e.button}`;
    if (e.button === 3 || e.button === 4) {
      // Never let Mouse Back/Forward side buttons navigate away or reload the game!
      e.preventDefault();
    }
    if (e.button !== 0 && e.button !== 2) {
      if (this.handleWeaponCycleInput(mouseCode)) {
        e.preventDefault();
        return;
      }
      if (mouseCode === this.settings.meleeKey) {
        e.preventDefault();
        this.toggleMeleeSlot();
        return;
      }
      if (mouseCode === this.settings.chocolateKey) {
        e.preventDefault();
        this.useConsumable('pobrickers');
        return;
      }
      if (mouseCode === this.settings.energyKey) {
        e.preventDefault();
        this.useConsumable('brown_capy');
        return;
      }
      if (mouseCode === this.settings.interactKey) {
        e.preventDefault();
        this.handleInteractPress();
        return;
      }
      if (mouseCode === this.settings.inventoryKey) {
        e.preventDefault();
        this.openInventory();
        return;
      }
      if (mouseCode === this.settings.inspectKey) {
        e.preventDefault();
        this.tryStartInspect();
        return;
      }
    }

    if (e.button === 2) {
      if (this.posture === 'inspecting') {
        this.posture = 'idle';
        this.inspectTimer = 0;
        this.hands.resetToRestPose();
      }
      this.rightMouseDown = true;
      this.aimToggle = false;
      this.sound.playAimShift();
    } else if (e.button === 0) {
      this.tryFireBlowgun();
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    const mouseCode = `Mouse${e.button}`;
    if (e.button !== 0 && e.button !== 2 && mouseCode === this.settings.interactKey) {
      e.preventDefault();
      this.handleInteractRelease();
      return;
    }
    if (e.button === 3 || e.button === 4) {
      // Prevent browser Back/Forward navigation on mouseup as well (without double-cycling weapon!)
      e.preventDefault();
      return;
    }

    if (e.button === 2) {
      this.rightMouseDown = false;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;

    let dx = 0;
    let dy = 0;

    if (this.pointerLocked) {
      dx = THREE.MathUtils.clamp(e.movementX, -140, 140);
      dy = THREE.MathUtils.clamp(e.movementY, -140, 140);
    } else {
      if (this.lastCursorX !== null && this.lastCursorY !== null) {
        dx = THREE.MathUtils.clamp(e.clientX - this.lastCursorX, -120, 120);
        dy = THREE.MathUtils.clamp(e.clientY - this.lastCursorY, -120, 120);
      }
      this.lastCursorX = e.clientX;
      this.lastCursorY = e.clientY;
    }

    if (dx === 0 && dy === 0) return;

    const spec = WEAPON_SPECS[this.getActiveWeapon().level];
    const zoomFactor = THREE.MathUtils.lerp(1.0, Math.sqrt(spec.aimFov / 75), this.aimProgress);
    const adsMultTarget = spec.hasScope
      ? this.settings.sniperAdsSensitivity
      : this.settings.adsSensitivity;
    const adsMult = THREE.MathUtils.lerp(1.0, adsMultTarget, this.aimProgress);
    const sensitivity = 0.0032 * this.mouseSensitivity * zoomFactor * adsMult;

    this.playerYaw -= dx * sensitivity;
    this.playerPitch = THREE.MathUtils.clamp(
      this.playerPitch - dy * sensitivity,
      -Math.PI / 2.25,
      Math.PI / 2.25,
    );
    this.camera.rotation.set(this.playerPitch, this.playerYaw, this.slideProgress * 0.075, 'YXZ');
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing') return;
    const wheelCode = e.deltaY < 0 ? 'WheelUp' : 'WheelDown';
    this.handleWeaponCycleInput(wheelCode);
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
      performance.now() - this.modalExitTimestamp > 350
    ) {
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
    if (this.arsenalCamera) {
      this.arsenalCamera.aspect = w / h;
      this.arsenalCamera.updateProjectionMatrix();
    }
    this.renderer.setSize(w, h);
  };

  /** Adaptive resolution: lowers pixel ratio when FPS stays low, restores it slowly when there is headroom. */
  private updateDynamicResolution(rawDt: number) {
    if (this.isSoftwareGl) return;
    if (this.phase !== 'playing' || rawDt > 0.25) {
      this.dynResLowTimer = 0;
      this.dynResHighTimer = 0;
      return;
    }
    if (this.smoothedFps < 50) {
      this.dynResLowTimer += rawDt;
      this.dynResHighTimer = 0;
    } else if (this.smoothedFps > 57) {
      this.dynResHighTimer += rawDt;
      this.dynResLowTimer = 0;
    } else {
      this.dynResLowTimer = 0;
      this.dynResHighTimer = 0;
    }

    let next = this.dynResScale;
    if (this.dynResLowTimer >= 2.5 && this.dynResScale > 0.6) {
      next = Math.max(0.6, this.dynResScale - 0.15);
      this.dynResLowTimer = 0;
    } else if (this.dynResHighTimer >= 20 && this.dynResScale < 1) {
      next = Math.min(1, this.dynResScale + 0.1);
      this.dynResHighTimer = 0;
    }
    if (next !== this.dynResScale) {
      this.dynResScale = next;
      const base = Math.min(window.devicePixelRatio, 2);
      this.renderer.setPixelRatio(Math.max(0.75, base * next));
    }
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private pauseGame() {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.keys.clear();
    this.rightMouseDown = false;
    this.aimToggle = false;
    this.isSprinting = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.slideProgress = 0;
    this.slideBuffered = false;
    this.jumpedWhileSprinting = false;
    this.mapOpen = false;
    this.isHoldingBreath = false;
    this.wasHoldingBreath = false;
    if (this.posture === 'inspecting') {
      this.posture = 'idle';
      this.inspectTimer = 0;
    }
    this.emitHud();
  }

  private onGamepadConnected = () => {
    this.gamepadConnected = true;
    // Auto-switch to Controller icons mode if user already has saved settings in localStorage
    try {
      if (window.localStorage.getItem(SETTINGS_STORAGE_KEY) !== null) {
        this.settings = { ...this.settings, inputDisplayMode: 'gamepad' };
      }
    } catch {
      // ignore storage read errors
    }
    this.emitHud();
  };

  private onGamepadDisconnected = () => {
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
    this.gamepadConnected = pads.length > 0;
    if (!this.gamepadConnected) {
      this.gpMoveX = 0;
      this.gpMoveZ = 0;
      this.gpAimHeld = false;
      this.gpSprintHeld = false;
      this.prevGamepadButtons = [];
    }
    this.emitHud();
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('resize', this.onResize);
    window.addEventListener('gamepadconnected', this.onGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnected);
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

  private recordDartHit(dart: FlyingDart, label: string, points: number) {
    dart.hitLabels.push(label);
    dart.hitPointsTotal += points;
    if (dart.hitLabels.length >= 2) {
      const detail =
        dart.hitLabels.length === 2 &&
        dart.hitLabels[0] === 'Balão' &&
        dart.hitLabels[1] === 'Balão'
          ? '2 Balões'
          : dart.hitLabels.join(' + ');
      this.doubleHitCounter += 1;
      this.doubleHitBanner = {
        id: this.doubleHitCounter,
        detail,
        totalPoints: dart.hitPointsTotal,
      };
      this.doubleHitBannerTimer = 2.4;
      this.sound.playDoubleHit();
      this.triggerGamepadRumble(180, 0.55, 0.55);
      this.showToast(`ACERTO DUPLO! ${detail} · +${dart.hitPointsTotal} pts!`, 'gold');
    }
  }

  private showHint(text: string, duration = 1.9) {
    this.hintText = text;
    this.hintTimer = duration;
  }

  private tryStartReload() {
    if (this.weaponSwapTimer > 0) return;
    const active = this.getActiveWeapon();
    const spec = WEAPON_SPECS[active.level];
    if (this.posture === 'reloading' || this.posture === 'refilling_holder') return;
    if (this.posture === 'attaching') {
      this.clearAttachAnimation(true);
    }
    if (active.loadedDarts >= spec.capacity) {
      const holderCap = AMMO_HOLDER_SPECS[active.ammoHolder].capacity;
      if (active.ammoHolder !== 'none' && active.holderDarts < holderCap && this.reserveDarts > 0) {
        this.showHint(
          `Cano carregado! Segure [R] para abastecer o ${AMMO_HOLDER_SPECS[active.ammoHolder].shortName}.`,
          1.8,
        );
      } else {
        this.showHint('Cano já está carregado!', 1.2);
      }
      return;
    }
    const available = this.getActiveAvailableReloadDarts();
    if (available <= 0) {
      this.showHint('Sem dardos disponíveis! Colete dardos, abra baús ou crie no caixote.', 2.1);
      return;
    }

    const needed = Math.min(spec.capacity - active.loadedDarts, available);
    const holderSpec = AMMO_HOLDER_SPECS[active.ammoHolder];

    // Priority: pull from side holder (quiver/drum) when it has darts (faster!), else from personal bag
    const pullingFromHolder = active.ammoHolder !== 'none' && active.holderDarts > 0;
    this.reloadSource = pullingFromHolder ? (active.ammoHolder as ReloadSource) : 'bag';

    const baseDur =
      needed <= 1 ? spec.reloadTime : spec.reloadTime * (1 + (needed - 1) * 0.42);
    const holderMult = pullingFromHolder ? holderSpec.reloadTimeMult : 1.0;
    const boostMult =
      this.hasBoost('combat') && this.hasBoost('brown_capy')
        ? 0.55
        : this.hasBoost('combat') || this.hasBoost('brown_capy')
          ? 0.7
          : 1.0;

    this.posture = 'reloading';
    this.reloadDartsTarget = needed;
    this.reloadCommittedCount = 0;
    this.reloadStartBarrelIndex =
      spec.capacity > 1 ? (this.doubleBarrelIndex + active.loadedDarts) % spec.capacity : 0;
    this.reloadDuration = Math.max(0.38, baseDur * holderMult * boostMult);
    this.reloadTimer = 0;
    this.reloadSoundStep = 0;
    this.reloadDartMesh.visible = false;
    this.emitHud();
  }

  private tryStartHolderRefill() {
    const active = this.getActiveWeapon();
    if (this.posture === 'reloading' || this.posture === 'refilling_holder') return;
    if (this.posture === 'attaching') {
      this.clearAttachAnimation(true);
    }
    const holderSpec = AMMO_HOLDER_SPECS[active.ammoHolder];
    if (active.ammoHolder === 'none' || active.holderDarts >= holderSpec.capacity || this.reserveDarts <= 0) {
      this.tryStartReload();
      return;
    }

    this.posture = 'refilling_holder';
    this.holderRefillTimer = 0;
    const holderBoostMult =
      this.hasBoost('combat') && this.hasBoost('brown_capy')
        ? 0.55
        : this.hasBoost('combat') || this.hasBoost('brown_capy')
          ? 0.7
          : 1.0;
    this.holderRefillDuration = 0.52 * holderBoostMult;
    this.holderRefillSoundPlayed = false;
    this.reloadDartMesh.visible = false;
    this.emitHud();
  }

  private tryFireBlowgun() {
    if (this.weaponSwapTimer > 0) return;
    if (this.activeSlot === 1) {
      this.tryMeleeSlash();
      return;
    }
    if (
      this.posture === 'reloading' ||
      this.posture === 'refilling_holder' ||
      this.posture === 'consuming' ||
      this.posture === 'quick_firing'
    ) {
      return;
    }
    if (this.posture === 'attaching') {
      this.clearAttachAnimation(true);
    }
    if (this.posture === 'inspecting') {
      this.posture = 'idle';
      this.inspectTimer = 0;
      this.hands.resetToRestPose();
    }

    const active = this.getActiveWeapon();
    if (active.loadedDarts <= 0) {
      this.sound.playDryBlow();
      this.recoilKick = 0.25;
      if (this.getActiveAvailableReloadDarts() > 0) {
        this.showHint('Cano vazio! Pressione R para inserir um dardo de papel.', 1.9);
      } else {
        this.showHint('Sem dardos! Colete dardos no mapa ou abra baús.', 2.2);
      }
      return;
    }

    const spec = WEAPON_SPECS[active.level];
    const isAimingIntent = this.rightMouseDown || this.aimToggle || this.gpAimHeld;
    if (!isAimingIntent || this.aimProgress < 0.52) {
      // Quick-Shot / No-Scope: swiftly snap weapon up toward aim line, fire with slight spread, and lower!
      this.posture = 'quick_firing';
      this.quickFireTimer = 0;
      this.quickFireFired = false;
      this.quickFireRaiseDuration = spec.hasScope ? 0.18 : 0.13;
      this.quickFireTotalDuration = spec.hasScope ? 0.34 : 0.26;
      this.sound.playAimShift();
      return;
    }

    this.executeDartShot(false);
  }

  private executeDartShot(isQuickShot: boolean) {
    const active = this.getActiveWeapon();
    if (active.loadedDarts <= 0) return;
    const spec = WEAPON_SPECS[active.level];
    active.loadedDarts -= 1;
    this.shotsFired += 1;
    this.recoilKick = 1.0;

    if (spec.hasScope && !isQuickShot) {
      // Tactile optical scope kick + gentle vertical camera punch on 70cm Sniper!
      this.sniperKick = 1.0;
      this.sniperPitchRecoil = 0.022;
    }

    const barrelOffsetX = spec.isFiveBarrel
      ? FIVE_BARREL_OFFSETS[this.doubleBarrelIndex % 5].x
      : spec.isDoubleBarrel
        ? this.doubleBarrelIndex === 0
          ? -0.0122
          : 0.0122
        : 0;
    const barrelOffsetY = spec.isFiveBarrel
      ? FIVE_BARREL_OFFSETS[this.doubleBarrelIndex % 5].y
      : 0;
    if (spec.isFiveBarrel) {
      this.doubleBarrelIndex = (this.doubleBarrelIndex + 1) % 5;
    } else if (spec.isDoubleBarrel) {
      this.doubleBarrelIndex = (this.doubleBarrelIndex + 1) % 2;
    }
    updateWeaponChamberVisuals(
      this.currentWeaponGroup,
      active.loadedDarts,
      spec.capacity,
      this.doubleBarrelIndex,
    );

    this.sound.playBlow(spec.hasScope, spec.isDoubleBarrel || spec.isFiveBarrel);
    this.emitNoise(this.playerPos.x, this.playerPos.z, 4.0, 'player');
    this.triggerGamepadRumble(spec.hasScope ? 140 : 75, spec.hasScope ? 0.5 : 0.25, spec.hasScope ? 0.45 : 0.15);

    this.camera.updateMatrixWorld(true);
    this.weaponPivot.updateMatrixWorld(true);

    const muzzleLocal = _v1.set(barrelOffsetX, barrelOffsetY, -spec.lengthMeters - 0.02);
    const muzzleWorld = muzzleLocal.clone().applyMatrix4(this.weaponPivot.matrixWorld);

    const breechLocal = _v2.set(barrelOffsetX, barrelOffsetY, 0.01);
    const breechWorld = breechLocal.clone().applyMatrix4(this.weaponPivot.matrixWorld);

    this.camera.getWorldDirection(_forward);
    this.spawnBlowParticles(muzzleWorld, _forward, 10, 1.0);
    this.spawnBlowParticles(breechWorld, _forward, 5, 0.55);

    const isPrecisionSight =
      (spec.hasScope && this.aimProgress > 0.62) ||
      (this.settings.aimStyle === 'weapon_sight' && this.aimProgress > 0.65);
    const launchDir = _forward.clone();
    if (isQuickShot) {
      // Quick-shot trades a bit of accuracy for instant reaction speed
      const baseSpreadRad = spec.hasScope ? 0.042 : 0.031; // ~2.4° Sniper / ~1.8° normal
      const movePenalty = this.isSprinting || this.playerY > 0.05 ? 1.45 : 1.0;
      const spread = baseSpreadRad * movePenalty;
      const rightAxis = new THREE.Vector3().crossVectors(_forward, _up).normalize();
      const upAxis = new THREE.Vector3().crossVectors(rightAxis, _forward).normalize();
      launchDir.addScaledVector(rightAxis, (Math.random() - 0.5) * 2 * spread);
      launchDir.addScaledVector(upAxis, (Math.random() - 0.5) * 2 * spread);
      launchDir.normalize();
    } else if (spec.hasScope && this.aimProgress > 0.58) {
      // Sniper follows the live visible breathing scope sway (steadied ~88% while holding [SHIFT]!)
      const rightAxis = new THREE.Vector3().crossVectors(_forward, _up).normalize();
      const upAxis = new THREE.Vector3().crossVectors(rightAxis, _forward).normalize();
      launchDir.addScaledVector(rightAxis, this.sniperSwayYaw);
      launchDir.addScaledVector(upAxis, this.sniperSwayPitch);
      launchDir.normalize();
    } else {
      const swayError = isPrecisionSight ? spec.swayAmount * 0.08 : spec.swayAmount * 0.4;
      if (swayError > 0) {
        launchDir.x += Math.sin(this.swayTime * 1.9) * swayError;
        launchDir.y += Math.cos(this.swayTime * 2.3) * swayError;
        launchDir.normalize();
      }
    }

    // Safe dart spawn inside playerRadius (0.30m < 0.45m) so peeking a wall corner NEVER clips into walls!
    const grid = this.getCurrentGrid();
    let spawnDist = 0.3;
    const probePos = this.camera.position.clone().addScaledVector(launchDir, spawnDist);
    if (isPointInsideWall(probePos.x, probePos.y, probePos.z, grid)) {
      spawnDist = 0.08;
    }
    const startPos = this.camera.position
      .clone()
      .addScaledVector(launchDir, spawnDist)
      .add(new THREE.Vector3(0, isPrecisionSight ? -0.003 : -0.028, 0));

    const dartMesh = createPaperDartMesh(this.weaponMats, spec.hasScope ? 1.55 : 1.35);
    if (spec.hasScope) {
      // Sleek bright translucent air-tracer tail so Sniper shots stay crystal-clear across the full 65m arena!
      const tracerGeo = new THREE.CylinderGeometry(0.008, 0.02, 1.35, 6);
      tracerGeo.rotateX(Math.PI / 2);
      const tracerMat = new THREE.MeshBasicMaterial({
        color: 0xe0f7ff,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const tracer = new THREE.Mesh(tracerGeo, tracerMat);
      tracer.position.z = -0.72;
      dartMesh.add(tracer);
    }
    dartMesh.position.copy(startPos);
    const lookTarget = startPos.clone().add(launchDir);
    dartMesh.lookAt(lookTarget);
    dartMesh.rotateY(Math.PI);
    this.worldDynamicGroup.add(dartMesh);

    const bocal = MOUTHPIECE_SPECS[active.mouthpieceLevel];
    const capySpeedMult = this.hasBoost('brown_capy') ? 1.25 : 1.0;
    const capyGravMult = this.hasBoost('brown_capy') ? 0.72 : 1.0;
    const capyDragMult = this.hasBoost('brown_capy') ? 0.75 : 1.0;
    const dartVel = launchDir.multiplyScalar(spec.dartSpeed * bocal.speedMult * capySpeedMult);
    const dartGrav = 9.81 * spec.gravityScale * bocal.gravityMult * capyGravMult;
    const dartDrag = spec.airDrag * bocal.dragMult * capyDragMult;
    this.flyingDarts.push({
      mesh: dartMesh,
      originPos: this.camera.position.clone(),
      pos: startPos,
      vel: dartVel,
      gravity: dartGrav,
      drag: dartDrag,
      life: 0,
      trailTimer: 0,
      bounced: false,
      isSniper: spec.hasScope,
      pierceRemaining: 2,
      hitBalloonIds: new Set<number>(),
      hitPointsTotal: 0,
      hitLabels: [],
    });

    if (this.multiplayerMode !== null) {
      this.mpCallbacks?.onDartFired({
        ox: startPos.x,
        oy: startPos.y,
        oz: startPos.z,
        vx: dartVel.x,
        vy: dartVel.y,
        vz: dartVel.z,
        gravity: dartGrav,
        drag: dartDrag,
        isSniper: spec.hasScope,
        isDouble: spec.isDoubleBarrel,
      });
    }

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

  private spawnImpactBurst(origin: THREE.Vector3, isBullseye: boolean, customColor?: number) {
    const colors = customColor
      ? [customColor, 0xffffff, 0xfef08a]
      : isBullseye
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

  /**
   * Canonical crosshair-aim scoring used across ALL modes:
   * returns a lower-is-better score when the camera crosshair ray passes within `hitRadius`
   * of world point (x, y, z) inside `maxDist` meters, or `null` if not aiming at it.
   */
  private getCrosshairAimScore(
    x: number,
    y: number,
    z: number,
    maxDist: number,
    hitRadius: number,
  ): number | null {
    this.camera.getWorldDirection(_forward);
    const ox = this.camera.position.x;
    const oy = this.camera.position.y;
    const oz = this.camera.position.z;
    const vx = x - ox;
    const vy = y - oy;
    const vz = z - oz;
    const along = vx * _forward.x + vy * _forward.y + vz * _forward.z;
    if (along < 0.12 || along > maxDist) return null;
    const px = vx - _forward.x * along;
    const py = vy - _forward.y * along;
    const pz = vz - _forward.z * along;
    const perp = Math.hypot(px, py, pz);
    if (perp > hitRadius) return null;
    return perp / Math.max(0.1, hitRadius) + along * 0.03;
  }

  /**
   * Unified crosshair-guided interactable resolver canonical across ALL game modes!
   * Guarantees zero command conflicts between nearby objects (e.g., Notebook vs. Ammo Box).
   */
  private findCanonicalInteractable():
    | { type: 'gallery_item'; item: GalleryWallInteractable }
    | { type: 'can_ammo' }
    | { type: 'chest'; chest: ActiveChest }
    | { type: 'pickup'; pickup: ActivePickup }
    | { type: 'paper_sheet'; sheet: ActivePaperSheet }
    | { type: 'workbench'; crate: CrateWorkbenchDef }
    | { type: 'dropped_dart'; dart: CollectibleDropDart }
    | null {
    let bestScore = Infinity;
    let best:
      | { type: 'gallery_item'; item: GalleryWallInteractable }
      | { type: 'can_ammo' }
      | { type: 'chest'; chest: ActiveChest }
      | { type: 'pickup'; pickup: ActivePickup }
      | { type: 'paper_sheet'; sheet: ActivePaperSheet }
      | { type: 'workbench'; crate: CrateWorkbenchDef }
      | { type: 'dropped_dart'; dart: CollectibleDropDart }
      | null = null;

    if (this.gameMode === 'gallery_range') {
      for (const item of this.galleryInteractables) {
        const s = this.getCrosshairAimScore(item.x, item.y, item.z, 3.6, item.hitRadius);
        if (s !== null && s < bestScore) {
          bestScore = s;
          best = { type: 'gallery_item', item };
        }
      }
      return best;
    }

    if (this.gameMode === 'can_range') {
      for (const item of this.galleryInteractables) {
        const s = this.getCrosshairAimScore(item.x, item.y, item.z, 3.6, item.hitRadius);
        if (s !== null && s < bestScore) {
          bestScore = s;
          best = { type: 'gallery_item', item };
        }
      }
      const s = this.getCrosshairAimScore(
        CAN_RANGE_AMMO_STATION.x,
        CAN_RANGE_AMMO_STATION.y + 0.2,
        CAN_RANGE_AMMO_STATION.z,
        3.2,
        0.46,
      );
      if (s !== null && s < bestScore) return { type: 'can_ammo' };
      return best;
    }

    for (const ch of this.chests) {
      if (ch.opened) continue;
      const s = this.getCrosshairAimScore(ch.x, ch.y + 0.36, ch.z, 3.4, 0.62);
      if (s !== null && s < bestScore) {
        bestScore = s;
        best = { type: 'chest', chest: ch };
      }
    }

    for (const p of this.pickups) {
      if (p.collected) continue;
      const s = this.getCrosshairAimScore(p.x, 0.56, p.z, 3.4, 0.56);
      if (s !== null && s < bestScore) {
        bestScore = s;
        best = { type: 'pickup', pickup: p };
      }
    }

    if (this.isCraftingEnabled()) {
      for (const sh of this.paperSheetsOnFloor) {
        if (sh.collected) continue;
        const s = this.getCrosshairAimScore(sh.x, 0.08, sh.z, 2.9, 0.52);
        if (s !== null && s < bestScore) {
          bestScore = s;
          best = { type: 'paper_sheet', sheet: sh };
        }
      }
      for (const c of CRATE_WORKBENCHES) {
        const s = this.getCrosshairAimScore(c.x, c.size * 0.65, c.z, 2.9, 0.68);
        if (s !== null && s < bestScore) {
          bestScore = s;
          best = { type: 'workbench', crate: c };
        }
      }
    }

    for (const d of this.collectibleDrops) {
      if (d.collected) continue;
      const s = this.getCrosshairAimScore(d.x, Math.max(0.24, d.y), d.z, 2.9, 0.48);
      if (s !== null && s < bestScore) {
        bestScore = s;
        best = { type: 'dropped_dart', dart: d };
      }
    }

    return best;
  }

  private resetAllGalleryTargetsUpright() {
    for (const rt of this.galleryRailTargets) {
      if (rt.state !== 'standing') {
        rt.state = 'rising';
        rt.downTimer = 0;
      }
    }
    this.sound.playGalleryTargetReset(10);
  }

  private interactWithGalleryWallItem(item: GalleryWallInteractable) {
    if (item.kind === 'ammo_station') {
      this.refillAllCanRangeAmmo();
      return;
    }

    if (item.kind === 'notebook') {
      if (this.isGalleryNotebookLocked()) {
        return;
      }
      this.galleryInfiniteMode = !this.galleryInfiniteMode;
      this.galleryRunState = 'idle';
      this.galleryRunElapsed = 0;
      this.galleryRunTargetsHit = 0;
      this.galleryAutoResetTimer = 0;
      this.galleryAwaitingRiseLock = false;
      this.gallerySetNotebookMode?.(this.galleryInfiniteMode, this.lastNotebookHoloKey);
      this.resetAllGalleryTargetsUpright();
      this.sound.playPickup('dart');
      this.showToast(
        this.galleryInfiniteMode
          ? 'Caderno: MODO INFINITO ativado (alvos reerguem em 10s)!'
          : 'Caderno: MODO PADRÃO ativado (15 alvos — ficam caídos)!',
        'gold',
      );
      this.emitHud();
      return;
    }
    if (item.kind === 'weapon' && item.weaponLevel) {
      const lvl = item.weaponLevel;
      const spec = WEAPON_SPECS[lvl];
      const freshWeapon: WeaponSlotItem = {
        id: `wpn-${this.dynamicIdCounter++}`,
        level: lvl,
        loadedDarts: spec.isFiveBarrel ? 5 : spec.isDoubleBarrel ? 2 : 1,
        ammoHolder: 'none',
        holderDarts: 0,
        mouthpieceLevel: 0,
      };
      if (this.weaponSlots[1] === null && this.weaponSlots[0].level !== lvl) {
        this.weaponSlots[1] = freshWeapon;
        this.activeSlotIndex = 1;
        this.activeSlot = 3;
      } else {
        this.weaponSlots[this.activeSlotIndex] = freshWeapon;
        this.activeSlot = this.activeSlotIndex === 0 ? 2 : 3;
      }
      this.reserveDarts = this.getReserveMax();
      this.posture = 'idle';
      this.clearAttachAnimation(true);
      this.rebuildEquippedWeaponMesh();
      this.sound.playPickup('weapon');
      this.showToast(`Equipado: ${spec.name}`, 'cyan');
      this.emitHud();
      return;
    }

    const active = this.getActiveWeapon();
    if (item.kind === 'quiver' || item.kind === 'drum' || item.kind === 'belt') {
      const spec = WEAPON_SPECS[active.level];
      if (!spec.supportsAttachments) {
        this.showHint(`${spec.shortName} não aceita suporte de munição!`, 1.8);
        return;
      }
      if (active.ammoHolder === item.kind) {
        active.holderDarts = AMMO_HOLDER_SPECS[item.kind].capacity;
        this.sound.playPickup('quiver');
        this.showToast(`${AMMO_HOLDER_SPECS[item.kind].shortName} já equipado (recarregado)!`, 'gold');
        this.emitHud();
        return;
      }
      if (this.activeSlot === 1) {
        this.activeSlot = this.activeSlotIndex === 0 ? 2 : 3;
        this.rebuildEquippedWeaponMesh();
      }
      active.ammoHolder = item.kind;
      active.holderDarts = AMMO_HOLDER_SPECS[item.kind].capacity;
      this.startAttachmentAnimation(item.kind);
      this.sound.playPickup('quiver');
      this.showToast(`Anexando: ${AMMO_HOLDER_SPECS[item.kind].name}`, 'gold');
      this.emitHud();
      return;
    }

    if (item.kind === 'mouthpiece' && item.mouthpieceLevel) {
      const spec = WEAPON_SPECS[active.level];
      if (!spec.supportsMouthpiece) {
        this.showHint(`${spec.shortName} não aceita bocal!`, 1.8);
        return;
      }
      if (active.mouthpieceLevel === item.mouthpieceLevel) {
        this.showHint(`${MOUTHPIECE_SPECS[item.mouthpieceLevel].shortName} já está equipado!`, 1.4);
        return;
      }
      if (this.activeSlot === 1) {
        this.activeSlot = this.activeSlotIndex === 0 ? 2 : 3;
        this.rebuildEquippedWeaponMesh();
      }
      const oldLvl = active.mouthpieceLevel;
      active.mouthpieceLevel = item.mouthpieceLevel;
      this.startAttachmentAnimation('mouthpiece', item.mouthpieceLevel, oldLvl);
      this.sound.playPickup('quiver');
      this.showToast(`Anexando: ${MOUTHPIECE_SPECS[item.mouthpieceLevel].name}`, 'gold');
      this.emitHud();
      return;
    }

    if (item.kind === 'boost' && item.boostKind) {
      // Buffs in GALERIA DE TIRO always last 1 minute (60s)
      this.grantBoost(item.boostKind, 60);
      this.sound.playPickup('quiver');
      this.showToast(`${BOOST_SPECS[item.boostKind].name} ativado (1 min)!`, 'cyan');
      this.emitHud();
      return;
    }

    if (item.kind === 'consumable' && item.consumableKind) {
      const maxCap = this.getConsumablesMax();
      if (item.consumableKind === 'brown_capy') {
        if (this.brownCapyCount >= maxCap) {
          this.showHint(`Bolsa cheia de Brown Capy (${this.brownCapyCount}/${maxCap})!`, 1.5);
          return;
        }
        this.brownCapyCount += 1;
        this.sound.playPickup('dart');
        this.showToast(`Brown Capy coletado (${this.brownCapyCount}/${maxCap})!`, 'cyan');
      } else {
        if (this.pobrickersCount >= maxCap) {
          this.showHint(`Bolsa cheia de POBRICKERS (${this.pobrickersCount}/${maxCap})!`, 1.5);
          return;
        }
        this.pobrickersCount += 1;
        this.sound.playPickup('dart');
        this.showToast(`POBRICKERS coletado (${this.pobrickersCount}/${maxCap})!`, 'gold');
      }
      this.emitHud();
    }
  }

  private getFloorWeaponStripCandidate(p: ActivePickup): {
    kind: 'mouthpiece' | 'ammoHolder';
    shortLabel: string;
    color: string;
  } | null {
    if (p.kind !== 'weapon' || p.collected) return null;
    if (p.weaponMouthpieceLevel && p.weaponMouthpieceLevel > 0) {
      const lvl = p.weaponMouthpieceLevel as 1 | 2 | 3;
      const hex = `#${TIER_AURA_SPECS[lvl].hex.toString(16).padStart(6, '0')}`;
      return {
        kind: 'mouthpiece',
        shortLabel: MOUTHPIECE_SPECS[lvl].shortName,
        color: hex,
      };
    }
    if (p.weaponAmmoHolder && p.weaponAmmoHolder !== 'none') {
      const hSpec = AMMO_HOLDER_SPECS[p.weaponAmmoHolder];
      const color =
        p.weaponAmmoHolder === 'belt'
          ? '#c084fc'
          : p.weaponAmmoHolder === 'drum'
            ? '#f59e0b'
            : '#10b981';
      return {
        kind: 'ammoHolder',
        shortLabel: hSpec.shortName,
        color,
      };
    }
    return null;
  }

  private cancelInteractHold(resetHands = true) {
    const wasStripping = this.stripAttachmentProgress > 0;
    this.interactHoldActive = false;
    this.interactHoldTimer = 0;
    this.interactHoldPickupId = null;
    this.interactHoldCompleted = false;
    this.stripAttachmentProgress = 0;
    this.stripAttachmentLabel = null;
    this.stripAttachmentKind = null;
    if (wasStripping && resetHands) {
      this.hands.resetToRestPose();
    }
  }

  private handleInteractPress() {
    const focused = this.findCanonicalInteractable();
    if (focused && focused.type === 'pickup') {
      const cand = this.getFloorWeaponStripCandidate(focused.pickup);
      if (cand) {
        this.interactHoldActive = true;
        this.interactHoldTimer = 0;
        this.interactHoldPickupId = focused.pickup.id;
        this.interactHoldCompleted = false;
        this.stripAttachmentProgress = 0;
        this.stripAttachmentLabel = `Coletando ${cand.shortLabel}`;
        this.stripAttachmentColor = cand.color;
        this.stripAttachmentKind = cand.kind;
        return;
      }
    }
    this.tryManualCollectOrSwap();
  }

  private handleInteractRelease() {
    if (!this.interactHoldActive) return;
    const wasTap = !this.interactHoldCompleted && this.interactHoldTimer < 0.22;
    const targetId = this.interactHoldPickupId;
    this.cancelInteractHold(true);
    if (wasTap && this.phase === 'playing' && targetId) {
      const focused = this.findCanonicalInteractable();
      if (focused && focused.type === 'pickup' && focused.pickup.id === targetId) {
        this.pickupOrSwapFloorWeapon(focused.pickup);
      }
    }
  }

  private stripOneAttachmentFromFloorWeapon(p: ActivePickup) {
    if (p.kind !== 'weapon' || p.collected || !p.weaponLevel) return;

    const dropAngle = this.playerYaw + (Math.random() - 0.5) * 0.7;
    const dropX = p.x + Math.cos(dropAngle) * 0.45;
    const dropZ = p.z + Math.sin(dropAngle) * 0.45;
    const noAutoLootUntil = this.elapsedSeconds + 2.0;

    let rebuildPlayerWeapon = false;

    if (p.weaponMouthpieceLevel && p.weaponMouthpieceLevel > 0) {
      const extractedLvl = p.weaponMouthpieceLevel as 1 | 2 | 3;
      p.weaponMouthpieceLevel = 0;

      // Pick target weapon: active blowgun first, then secondary blowgun, else drop on floor
      let targetSlotIdx: 0 | 1 | null = null;
      if (this.activeSlot !== 1) {
        const activeW = this.weaponSlots[this.activeSlotIndex];
        if (activeW && WEAPON_SPECS[activeW.level].supportsMouthpiece) {
          targetSlotIdx = this.activeSlotIndex;
        }
      }
      if (targetSlotIdx === null) {
        const otherIdx: 0 | 1 = this.activeSlotIndex === 0 ? 1 : 0;
        const otherW = this.weaponSlots[otherIdx];
        if (otherW && WEAPON_SPECS[otherW.level].supportsMouthpiece) {
          targetSlotIdx = otherIdx;
        }
      }

      if (targetSlotIdx !== null) {
        const targetW = this.weaponSlots[targetSlotIdx]!;
        const prevLvl = targetW.mouthpieceLevel;
        targetW.mouthpieceLevel = extractedLvl;
        targetW.blockAutoUpgradeMouthpiece = false;
        if (prevLvl > 0) {
          this.spawnDynamicPickup('mouthpiece', dropX, dropZ, {
            mouthpieceLevel: prevLvl as 1 | 2 | 3,
            popFromX: p.x,
            popFromZ: p.z,
            noAutoLootUntil,
            bypassFloorCap: true,
            label: MOUTHPIECE_SPECS[prevLvl as 1 | 2 | 3].name,
          });
        }
        if (targetSlotIdx === this.activeSlotIndex && this.activeSlot !== 1) {
          rebuildPlayerWeapon = true;
        }
        const slotNote = targetSlotIdx === this.activeSlotIndex ? '' : ` (Slot [${targetSlotIdx === 0 ? 2 : 3}])`;
        this.showToast(`${MOUTHPIECE_SPECS[extractedLvl].shortName} coletado e equipado${slotNote}!`, 'gold');
      } else {
        this.spawnDynamicPickup('mouthpiece', dropX, dropZ, {
          mouthpieceLevel: extractedLvl,
          popFromX: p.x,
          popFromZ: p.z,
          noAutoLootUntil,
          bypassFloorCap: true,
          label: MOUTHPIECE_SPECS[extractedLvl].name,
        });
        this.showToast(`${MOUTHPIECE_SPECS[extractedLvl].shortName} removido e solto no chão.`, 'cyan');
      }
      this.sound.playMouthpieceScrew();
    } else if (p.weaponAmmoHolder && p.weaponAmmoHolder !== 'none') {
      const extractedKind = p.weaponAmmoHolder;
      const extractedDarts = p.weaponHolderDarts ?? 0;
      p.weaponAmmoHolder = 'none';
      p.weaponHolderDarts = 0;

      let targetSlotIdx: 0 | 1 | null = null;
      if (this.activeSlot !== 1) {
        const activeW = this.weaponSlots[this.activeSlotIndex];
        if (activeW && WEAPON_SPECS[activeW.level].supportsAttachments) {
          targetSlotIdx = this.activeSlotIndex;
        }
      }
      if (targetSlotIdx === null) {
        const otherIdx: 0 | 1 = this.activeSlotIndex === 0 ? 1 : 0;
        const otherW = this.weaponSlots[otherIdx];
        if (otherW && WEAPON_SPECS[otherW.level].supportsAttachments) {
          targetSlotIdx = otherIdx;
        }
      }

      const hSpec = AMMO_HOLDER_SPECS[extractedKind];
      if (targetSlotIdx !== null) {
        const targetW = this.weaponSlots[targetSlotIdx]!;
        const prevKind = targetW.ammoHolder;
        const prevDarts = targetW.holderDarts;
        targetW.ammoHolder = extractedKind;
        targetW.holderDarts = Math.min(hSpec.capacity, extractedDarts);
        targetW.blockAutoUpgradeAmmoHolder = false;
        if (prevKind !== 'none') {
          const prevSpec = AMMO_HOLDER_SPECS[prevKind];
          this.spawnDynamicPickup(prevKind, dropX, dropZ, {
            holderDarts: prevDarts,
            popFromX: p.x,
            popFromZ: p.z,
            noAutoLootUntil,
            bypassFloorCap: true,
            label: `${prevSpec.name} (${prevDarts}/${prevSpec.capacity})`,
          });
        }
        if (targetSlotIdx === this.activeSlotIndex && this.activeSlot !== 1) {
          rebuildPlayerWeapon = true;
        }
        const slotNote = targetSlotIdx === this.activeSlotIndex ? '' : ` (Slot [${targetSlotIdx === 0 ? 2 : 3}])`;
        this.showToast(`${hSpec.shortName} coletado e equipado${slotNote}!`, 'gold');
      } else {
        this.spawnDynamicPickup(extractedKind, dropX, dropZ, {
          holderDarts: extractedDarts,
          popFromX: p.x,
          popFromZ: p.z,
          noAutoLootUntil,
          bypassFloorCap: true,
          label: `${hSpec.name} (${extractedDarts}/${hSpec.capacity})`,
        });
        this.showToast(`${hSpec.shortName} removido e solto no chão.`, 'cyan');
      }
      this.sound.playAttachmentSnap();
    } else {
      return;
    }

    // Rebuild the floor weapon 3D mesh without the stripped attachment!
    this.worldDynamicGroup.remove(p.group);
    const activeLevel = this.getActiveWeapon().level;
    p.group = createPickupDisplay(
      'weapon',
      p.weaponLevel,
      this.weaponMats,
      activeLevel,
      undefined,
      p.weaponAmmoHolder ?? 'none',
      p.weaponMouthpieceLevel ?? 0,
      p.weaponHolderDarts ?? 0,
    );
    p.group.position.set(p.x, 0, p.z);
    this.worldDynamicGroup.add(p.group);

    if (rebuildPlayerWeapon) {
      this.rebuildEquippedWeaponMesh();
    }
    this.emitHud();
  }

  private tryManualCollectOrSwap() {
    const focused = this.findCanonicalInteractable();
    if (!focused) return;

    switch (focused.type) {
      case 'gallery_item':
        this.interactWithGalleryWallItem(focused.item);
        return;
      case 'can_ammo':
        this.refillAllCanRangeAmmo();
        return;
      case 'chest':
        this.openSupplyChest(focused.chest);
        return;
      case 'pickup':
        if (focused.pickup.kind === 'weapon') {
          this.pickupOrSwapFloorWeapon(focused.pickup);
        } else {
          this.collectNonWeaponPickup(focused.pickup);
        }
        return;
      case 'paper_sheet':
        this.collectFloorPaperSheet(focused.sheet);
        return;
      case 'workbench':
        this.enterCrafting(focused.crate);
        return;
      case 'dropped_dart':
        this.collectDroppedDart(focused.dart);
        return;
    }
  }

  /** Spawns a temporary floating 3D preview emerging from inside the hollow chest for ~2.9s */
  private spawnChestReveal(
    chest: ActiveChest,
    kind: PickupVisualKind,
    opts?: {
      weaponLevel?: WeaponLevel;
      mouthpieceLevel?: Exclude<MouthpieceLevel, 0>;
      bagLevel?: Exclude<BagLevel, 0>;
    },
  ) {
    if (chest.revealMesh) {
      this.worldDynamicGroup.remove(chest.revealMesh);
      chest.revealMesh = null;
    }
    const showcase = createItemShowcaseMesh(kind, this.weaponMats, opts);
    showcase.position.set(chest.x, chest.y + 0.28, chest.z);
    showcase.scale.setScalar(0.35);
    this.worldDynamicGroup.add(showcase);
    chest.revealMesh = showcase;
    chest.revealTimer = 0;
    chest.revealDuration = 0.88; // 0.50s float + 0.38s fly-to-player vacuum collect
  }

  private pickRandomBoostKind(): BoostKind {
    const pool: BoostKind[] = [];
    if (this.hasMovementStamina()) pool.push('stamina');
    pool.push('combat');
    if (this.isCraftingEnabled()) pool.push('craft');
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private spawnConsumablePickup(
    kind: 'pobrickers' | 'brown_capy',
    x: number,
    z: number,
    popFromX?: number,
    popFromZ?: number,
    popFromY?: number,
  ) {
    const bSpec = BOOST_SPECS[kind];
    this.spawnDynamicPickup(kind, x, z, {
      label: bSpec.name,
      popFromX,
      popFromY,
      popFromZ,
    });
  }

  private boostKindToVisual(kind: BoostKind): PickupVisualKind {
    if (kind === 'stamina') return 'boost_stamina';
    if (kind === 'combat') return 'boost_combat';
    if (kind === 'brown_capy') return 'brown_capy';
    if (kind === 'pobrickers') return 'pobrickers';
    return 'boost_craft';
  }

  private spawnBoostPickup(
    x: number,
    z: number,
    popFromX?: number,
    popFromZ?: number,
    forcedKind?: BoostKind,
  ): BoostKind {
    const requested = forcedKind ?? this.pickRandomBoostKind();
    const kind: BoostKind =
      (requested === 'craft' && !this.isCraftingEnabled()) ||
      (requested === 'stamina' && !this.hasMovementStamina()) ||
      (requested === 'pobrickers' && !this.hasHealthMechanic())
        ? this.pickRandomBoostKind()
        : requested;
    const bSpec = BOOST_SPECS[kind];
    const visualKind = this.boostKindToVisual(kind);
    const mins = Math.round(bSpec.durationSeconds / 60);
    this.spawnDynamicPickup(visualKind, x, z, {
      label: `${bSpec.name} (${mins} min)`,
      popFromX,
      popFromZ,
    });
    return kind;
  }

  /**
   * Opens a hollow supply chest: animates lid, reveals the 3D loot rising out of the cavity,
   * and grants or drops randomized rewards (Boosts 45%, Bag, Ammo, Paper/Strips, Weapon, or Attachments).
   */
  private openSupplyChest(chest: ActiveChest) {
    if (chest.opened) return;
    chest.opened = true;
    chest.glowRing.visible = false;
    chest.respawnTimer =
      this.multiplayerMode !== null
        ? MULTIPLAYER_MODE_SPECS[this.multiplayerMode].chestRespawnSeconds
        : this.gameMode === 'free_play' || this.gameMode === 'robot_invasion'
          ? CHEST_RESPAWN_SECONDS
          : -1;

    this.sound.playChestOpen();
    this.emitNoise(chest.x, chest.z, 8.0, 'player');
    if (this.multiplayerMode !== null) {
      this.mpCallbacks?.onChestOpened(chest.id);
    }
    this.spawnImpactBurst(new THREE.Vector3(chest.x, chest.y + 0.55, chest.z), true, 0xfbbf24);

    // Compute clean floor drop spot strictly in FRONT of the chest (never behind the lid/hinges!)
    const grid = this.getCurrentGrid();
    const isElevated = chest.y > 0.2;
    const popFromY = isElevated ? chest.y + 0.36 : 0;
    const frontX = Math.sin(chest.rotY);
    const frontZ = Math.cos(chest.rotY);

    let dx = this.playerPos.x - chest.x;
    let dz = this.playerPos.z - chest.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;

    // Only bias gently toward the player when the player is on the front side of the chest
    const forwardDot = dx * frontX + dz * frontZ;
    let dirX = frontX;
    let dirZ = frontZ;
    if (forwardDot > 0.15) {
      dirX = frontX * 0.82 + dx * 0.18;
      dirZ = frontZ * 0.82 + dz * 0.18;
      const dLen = Math.hypot(dirX, dirZ) || 1;
      dirX /= dLen;
      dirZ /= dLen;
    }

    const throwDist = isElevated ? 1.28 : 1.32;
    const colRadius = isElevated ? 0.46 : 0.36;
    const resolved = resolveMazeCollision(
      chest.x + dirX * throwDist,
      chest.z + dirZ * throwDist,
      colRadius,
      grid,
      0,
    );
    const dropX = resolved.x;
    const dropZ = resolved.z;

    const isRobotMode = this.gameMode === 'robot_invasion';
    const diffSpec = this.getRobotDiffSpec();
    const active = this.getActiveWeapon();

    // Invasão Robótica: Ammo Crate (+10 darts) unlocked in chests after 3rd tank robot (ONLY when loose/chest ammo drops are allowed!)
    if (isRobotMode && diffSpec.allowLooseAmmoDrops && this.tanksDefeated >= 3) {
      const pityTriggered = this.chestsWithoutAmmoCrate >= 9;
      if (pityTriggered || Math.random() < 0.05) {
        this.chestsWithoutAmmoCrate = 0;
        this.spawnRobotAmmoBox15(dropX, dropZ, chest.x, chest.z, popFromY);
        this.showToast('Baú aberto! Caixa de Balas (+10 Dardos)!', 'gold');
        this.emitHud();
        return;
      }
      this.chestsWithoutAmmoCrate += 1;
    }

    // Invasão Robótica: Loose dart chance in chests (disabled in Advanced/Hard; boosted up to 3 darts in Easy!)
    if (isRobotMode && diffSpec.allowLooseAmmoDrops) {
      const chestDartChance = diffSpec.extraEasyAmmo
        ? Math.min(0.32, 0.16 + 0.02 * this.robotsDefeated)
        : 0.01 * (1 + this.robotsDefeated);
      if (Math.random() < chestDartChance) {
        const dartAmt = diffSpec.extraEasyAmmo ? 1 + Math.floor(Math.random() * 3) : 2;
        const res = this.addDartsToPlayer(dartAmt);
        if (res.added > 0) {
          this.spawnChestReveal(chest, 'ammo');
          const leftover = dartAmt - res.added;
          if (leftover > 0) {
            this.spawnDynamicPickup('ammo', dropX, dropZ, {
              ammoAmount: leftover,
              label: `DARDOS DO BAÚ (+${leftover})`,
              popFromX: chest.x,
              popFromY,
              popFromZ: chest.z,
            });
          }
          this.showToast(`Baú aberto! +${res.added} Dardos de Papel`, 'gold');
        } else {
          this.spawnDynamicPickup('ammo', dropX, dropZ, {
            ammoAmount: dartAmt,
            label: `DARDOS DO BAÚ (+${dartAmt})`,
            popFromX: chest.x,
            popFromY,
            popFromZ: chest.z,
          });
          this.showToast(`Baú aberto! +${dartAmt} Dardos deixados à frente (bolsa cheia)`, 'gold');
        }
        this.emitHud();
        return;
      }
    }

    const roll = Math.random();
    const chocChance = isRobotMode ? 0.05 * diffSpec.consumableChanceMult : 0.05;
    const capyChance = isRobotMode ? 0.04 * diffSpec.consumableChanceMult : 0.04;

    // Invasão Robótica: Cinturão de Balas (+10) — 5% in Easy/Normal, 1% in Advanced/Hard
    if (isRobotMode && Math.random() < diffSpec.chestBeltChance) {
      if (
        this.spawnDynamicPickup('belt', dropX, dropZ, {
          label: AMMO_HOLDER_SPECS.belt.name,
          popFromX: chest.x,
          popFromY,
          popFromZ: chest.z,
        })
      ) {
        this.showToast('Baú aberto! Acessório: Cinturão de Balas (+10)!', 'gold');
        this.emitHud();
        return;
      }
    }

    if (this.hasHealthMechanic() && roll < chocChance) {
      // 5% base (+50% in Easy): POBRICKERS Chocolate bar!
      this.spawnConsumablePickup('pobrickers', dropX, dropZ, chest.x, chest.z, popFromY);
      this.showToast('Baú aberto! POBRICKERS encontrado!', 'gold');
    } else if (roll < chocChance + capyChance) {
      // 4% base (+50% in Easy): Brown Capy Energy Drink!
      this.spawnConsumablePickup('brown_capy', dropX, dropZ, chest.x, chest.z, popFromY);
      this.showToast('Baú aberto! Brown Capy encontrado!', 'cyan');
    } else if (isRobotMode && this.robotsDefeated >= 5 && Math.random() < 0.10) {
      // Invasão Robótica: 10% chance for Bocal Nv.3 in chests after 5th tank robot
      this.spawnDynamicPickup('mouthpiece', dropX, dropZ, {
        mouthpieceLevel: 3,
        label: MOUTHPIECE_SPECS[3].name,
        popFromX: chest.x,
        popFromY,
        popFromZ: chest.z,
      });
      this.showToast(`Baú aberto! Acessório: ${MOUTHPIECE_SPECS[3].shortName}`, 'gold');
    } else if (isRobotMode && this.robotsDefeated >= 2 && Math.random() < 0.30) {
      // Invasão Robótica: 30% chance for Bocal Nv.2 in chests after 2nd tank robot
      this.spawnDynamicPickup('mouthpiece', dropX, dropZ, {
        mouthpieceLevel: 2,
        label: MOUTHPIECE_SPECS[2].name,
        popFromX: chest.x,
        popFromY,
        popFromZ: chest.z,
      });
      this.showToast(`Baú aberto! Acessório: ${MOUTHPIECE_SPECS[2].shortName}`, 'gold');
    } else if (roll < 0.26) {
      // Loot Type 0: Temporary Boost (Stamina, Combat Agility, or Craft)
      const chosen = this.pickRandomBoostKind();
      this.grantBoost(chosen);
      const bSpec = BOOST_SPECS[chosen];
      const visualKind = this.boostKindToVisual(chosen);
      this.spawnChestReveal(chest, visualKind);
      if (chosen === 'pobrickers') {
        this.sound.playHealthHeal();
      }
      const mins = Math.round(bSpec.durationSeconds / 60);
      this.showToast(`Baú aberto! ${bSpec.name} ativado (${mins} min)!`, 'cyan');
    } else if (this.bagLevel < 3 && !isRobotMode && roll < 0.34) {
      // Loot Type A (8% — disabled in Invasão Robótica where Bag progression is controlled: Lv.1 map, Lv.2 5th robot, Lv.3 4th spider!)
      this.bagLevel = (this.bagLevel + 1) as BagLevel;
      this.refreshBagPickupAuras();
      const bSpec = BAG_SPECS[this.bagLevel];
      this.spawnChestReveal(chest, 'bag', {
        bagLevel: Math.max(1, this.bagLevel) as Exclude<BagLevel, 0>,
      });
      this.showToast(
        `Baú aberto! ${bSpec.name} — Limites: ${bSpec.maxDarts} dardos · ${bSpec.maxSheets} folhas · ${bSpec.maxStrips} tiras`,
        'gold',
      );
    } else if (!isRobotMode && roll < 0.48) {
      // Loot Type B (disabled in Invasão Robótica so players craft more darts!): Ammo bundle (+3 or +4 darts)
      const amount = 3 + Math.floor(Math.random() * 2);
      const res = this.addDartsToPlayer(amount);
      if (res.added > 0) {
        this.spawnChestReveal(chest, 'ammo');
        const leftover = amount - res.added;
        if (leftover > 0) {
          this.spawnDynamicPickup('ammo', dropX, dropZ, {
            ammoAmount: leftover,
            label: `DARDOS DO BAÚ (+${leftover})`,
            popFromX: chest.x,
            popFromY,
            popFromZ: chest.z,
          });
          this.showToast(
            `Baú aberto! +${res.added} Dardos coletados (+${leftover} no chão)`,
            'gold',
          );
        } else {
          this.showToast(`Baú aberto! +${res.added} Dardos de Papel`, 'gold');
        }
      } else {
        this.spawnDynamicPickup('ammo', dropX, dropZ, {
          ammoAmount: amount,
          label: `DARDOS DO BAÚ (+${amount})`,
          popFromX: chest.x,
          popFromY,
          popFromZ: chest.z,
        });
        this.showToast(`Baú aberto! +${amount} Dardos deixados à frente (bolsa cheia)`, 'gold');
      }
    } else if (this.isCraftingEnabled() && roll < (isRobotMode ? 0.56 : 0.54)) {
      // Loot Type C (boosted in Invasão Robótica to encourage crafting!): Paper sheet or cut paper strips
      const giveSheet = Math.random() < 0.5;
      if (giveSheet) {
        if (this.paperSheets < this.getPaperSheetsMax()) {
          this.paperSheets += 1;
          this.spawnChestReveal(chest, 'paper_sheet');
          this.showToast(
            `Baú aberto! +1 Folha de Papel (${this.paperSheets}/${this.getPaperSheetsMax()})`,
            'gold',
          );
        } else {
          this.spawnDynamicPickup('paper_sheet', dropX, dropZ, {
            label: 'FOLHA DE PAPEL (+1)',
            popFromX: chest.x,
            popFromY,
            popFromZ: chest.z,
          });
          this.showToast('Baú aberto! Folha de Papel (limite de folhas cheio)', 'gold');
        }
      } else {
        const stripAmt = 3;
        const maxS = this.getPaperStripsMax();
        if (this.paperStrips < maxS) {
          const added = Math.min(stripAmt, maxS - this.paperStrips);
          this.paperStrips += added;
          this.spawnChestReveal(chest, 'paper_strip');
          this.showToast(`Baú aberto! +${added} Tiras de Papel (${this.paperStrips}/${maxS})`, 'gold');
        } else {
          this.spawnDynamicPickup('paper_strip', dropX, dropZ, {
            stripAmount: stripAmt,
            label: `TIRAS DE PAPEL (+${stripAmt})`,
            popFromX: chest.x,
            popFromY,
            popFromZ: chest.z,
          });
          this.showToast('Baú aberto! Tiras de Papel (limite de tiras cheio)', 'gold');
        }
      }
    } else if (this.isCraftingEnabled() && !isRobotMode && roll < 0.64) {
      // Loot Type C2 (10% in Modo Livre — disabled in Invasão Robótica since only robots drop Lv.2/Lv.3 scissors!)
      const sRoll = Math.random();
      const sLvl: Exclude<ScissorsLevel, 0> =
        this.scissorsLevel === 0
          ? sRoll < 0.55
            ? 1
            : sRoll < 0.85
              ? 2
              : 3
          : this.scissorsLevel === 1
            ? sRoll < 0.65
              ? 2
              : 3
            : sRoll < 0.3
              ? 2
              : 3;
      this.spawnDynamicPickup('scissors', dropX, dropZ, {
        scissorsLevel: sLvl,
        label: SCISSORS_SPECS[sLvl].name,
        popFromX: chest.x,
        popFromY,
        popFromZ: chest.z,
      });
      this.showToast(`Baú aberto! ${SCISSORS_SPECS[sLvl].name}`, 'cyan');
    } else if (roll < 0.92) {
      // Loot Type D (38% — boosted weapon spawn rate in chests, including the new 5-Barrel PVC Cluster!)
      const candidates: WeaponLevel[] = [2, 3, 4, 5, 6, 7];
      const lvl = candidates[Math.floor(Math.random() * candidates.length)];
      this.spawnDynamicPickup('weapon', dropX, dropZ, {
        weaponLevel: lvl,
        label: WEAPON_SPECS[lvl].name,
        popFromX: chest.x,
        popFromY,
        popFromZ: chest.z,
      });
      this.showToast(`Baú aberto! Arma encontrada: ${WEAPON_SPECS[lvl].shortName}`, 'cyan');
    } else {
      // Loot Type E: Attachment (Porta-Dardos +3, Tambor +6, or Mouthpiece respecting robot_invasion progression)
      const attRoll = Math.random();
      if (attRoll < 0.35 && active.ammoHolder !== 'quiver') {
        this.spawnDynamicPickup('quiver', dropX, dropZ, {
          label: 'PORTA-DARDOS (+3 · RECARGA RÁPIDA)',
          popFromX: chest.x,
          popFromY,
          popFromZ: chest.z,
        });
        this.showToast('Baú aberto! Acessório: Porta-Dardos (+3)', 'gold');
      } else if (attRoll < 0.65 && active.ammoHolder !== 'drum') {
        this.spawnDynamicPickup('drum', dropX, dropZ, {
          label: 'TAMBOR IMPROVISADO (+6 · MIRA PESADA)',
          popFromX: chest.x,
          popFromY,
          popFromZ: chest.z,
        });
        this.showToast('Baú aberto! Acessório: Tambor Improvisado (+6)', 'gold');
      } else if (!isRobotMode && attRoll < 0.78 && active.ammoHolder !== 'belt') {
        this.spawnDynamicPickup('belt', dropX, dropZ, {
          label: AMMO_HOLDER_SPECS.belt.name,
          popFromX: chest.x,
          popFromY,
          popFromZ: chest.z,
        });
        this.showToast('Baú aberto! Acessório: Cinturão de Balas (+10)', 'gold');
      } else {
        const tiers: Exclude<MouthpieceLevel, 0>[] = isRobotMode
          ? this.robotsDefeated >= 5
            ? [1, 2, 3]
            : this.robotsDefeated >= 2
              ? [1, 2]
              : [1]
          : [1, 2, 3];
        const tier = tiers[Math.floor(Math.random() * tiers.length)];
        this.spawnDynamicPickup('mouthpiece', dropX, dropZ, {
          mouthpieceLevel: tier,
          label: MOUTHPIECE_SPECS[tier].name,
          popFromX: chest.x,
          popFromY,
          popFromZ: chest.z,
        });
        this.showToast(`Baú aberto! Acessório: ${MOUTHPIECE_SPECS[tier].shortName}`, 'gold');
      }
    }

    this.emitHud();
  }

  private getRobotDiffSpec(): RobotDifficultySpec {
    return ROBOT_DIFFICULTY_SPECS[this.robotDifficulty];
  }

  private isSpiderVariant(variant: RobotVariant): boolean {
    return variant === 'spider' || variant === 'spider_boss';
  }

  private isBossVariant(variant: RobotVariant): boolean {
    return variant === 'boss' || variant === 'spider_boss';
  }

  /** Healing items NEVER drop in Robot Invasion unless player HP is at or below the difficulty threshold (80 / 60 / 40). */
  private canDropHealing(): boolean {
    if (!this.hasHealthMechanic()) return false;
    if (this.gameMode === 'robot_invasion') {
      return this.playerHealth <= this.getRobotDiffSpec().healDropMaxHp;
    }
    return true;
  }

  /**
   * Enforces per-type floor item caps in Robot Invasion without changing WHERE items drop.
   * Only paper_sheet and paper_strip are unlimited on the floor.
   */
  private canSpawnFloorPickup(
    kind: PickupVisualKind | 'health_pack',
    opts?: {
      weaponLevel?: WeaponLevel;
      mouthpieceLevel?: Exclude<MouthpieceLevel, 0>;
      scissorsLevel?: Exclude<ScissorsLevel, 0>;
      ammoAmount?: number;
    },
  ): boolean {
    if (this.gameMode !== 'robot_invasion') return true;
    if (kind === 'paper_sheet' || kind === 'paper_strip') return true;

    const active = this.pickups.filter((p) => !p.collected);
    if (kind === 'mouthpiece') {
      const lvl = opts?.mouthpieceLevel ?? 1;
      const cap = lvl === 1 ? 5 : lvl === 2 ? 3 : 2;
      const count = active.filter((p) => p.kind === 'mouthpiece' && (p.mouthpieceLevel ?? 1) === lvl).length;
      return count < cap;
    }
    if (kind === 'quiver') {
      return active.filter((p) => p.kind === 'quiver').length < 3;
    }
    if (kind === 'drum') {
      return active.filter((p) => p.kind === 'drum').length < 2;
    }
    if (kind === 'belt') {
      return active.filter((p) => p.kind === 'belt').length < 2;
    }
    if (kind === 'weapon') {
      const lvl = opts?.weaponLevel ?? 2;
      const count = active.filter((p) => p.kind === 'weapon' && p.weaponLevel === lvl).length;
      return count < 3;
    }
    if (kind === 'scissors') {
      const lvl = opts?.scissorsLevel ?? 1;
      const count = active.filter((p) => p.kind === 'scissors' && (p.scissorsLevel ?? 1) === lvl).length;
      return count < 2;
    }
    if (kind === 'ammo') {
      const isCrate = (opts?.ammoAmount ?? 0) >= 10;
      const count = active.filter((p) =>
        isCrate ? p.kind === 'ammo' && (p.ammoAmount ?? 0) >= 10 : p.kind === 'ammo' && (p.ammoAmount ?? 0) < 10,
      ).length;
      return count < (isCrate ? 3 : 5);
    }
    // Bags, consumables (pobrickers, brown_capy), health packs, and boosts: max 2 each on floor
    return active.filter((p) => p.kind === kind).length < 2;
  }

  private spawnDynamicPickup(
    kind: PickupVisualKind,
    x: number,
    z: number,
    opts: {
      weaponLevel?: WeaponLevel;
      weaponLoadedDarts?: number;
      weaponAmmoHolder?: AmmoHolderKind;
      weaponHolderDarts?: number;
      weaponMouthpieceLevel?: MouthpieceLevel;
      mouthpieceLevel?: Exclude<MouthpieceLevel, 0>;
      scissorsLevel?: Exclude<ScissorsLevel, 0>;
      forcedBagLevel?: 1 | 2 | 3;
      holderDarts?: number;
      ammoAmount?: number;
      stripAmount?: number;
      sheetAmount?: number;
      popFromX?: number;
      popFromY?: number;
      popFromZ?: number;
      noAutoLootUntil?: number;
      bypassFloorCap?: boolean;
      label: string;
    },
  ): boolean {
    if (!opts.bypassFloorCap && !this.canSpawnFloorPickup(kind, opts)) {
      return false;
    }
    const activeLevel = this.getActiveWeapon().level;
    const bagNextTier = (opts.forcedBagLevel ?? Math.min(3, this.bagLevel + 1)) as 1 | 2 | 3;
    const mesh = createPickupDisplay(
      kind,
      opts.weaponLevel,
      this.weaponMats,
      activeLevel,
      opts.mouthpieceLevel,
      opts.weaponAmmoHolder ?? 'none',
      opts.weaponMouthpieceLevel ?? 0,
      opts.weaponHolderDarts,
      opts.scissorsLevel,
      bagNextTier,
    );
    const hasPop = opts.popFromX !== undefined && opts.popFromZ !== undefined;
    mesh.position.set(hasPop ? opts.popFromX! : x, 0, hasPop ? opts.popFromZ! : z);
    this.worldDynamicGroup.add(mesh);

    this.pickups.push({
      id: `dyn-${this.dynamicIdCounter++}`,
      kind,
      weaponLevel: opts.weaponLevel,
      weaponLoadedDarts: opts.weaponLoadedDarts ?? 0,
      weaponAmmoHolder: opts.weaponAmmoHolder ?? 'none',
      weaponHolderDarts: opts.weaponHolderDarts ?? 0,
      weaponMouthpieceLevel: opts.weaponMouthpieceLevel ?? 0,
      mouthpieceLevel: opts.mouthpieceLevel,
      scissorsLevel: opts.scissorsLevel,
      forcedBagLevel: opts.forcedBagLevel,
      holderDarts: opts.holderDarts,
      ammoAmount: opts.ammoAmount,
      stripAmount: opts.stripAmount,
      sheetAmount: opts.sheetAmount,
      label: opts.label,
      x,
      z,
      popFromX: opts.popFromX,
      popFromY: opts.popFromY,
      popFromZ: opts.popFromZ,
      popProgress: hasPop ? 0 : 1,
      noAutoLootUntil: opts.noAutoLootUntil,
      group: mesh,
      collected: false,
    });
    return true;
  }

  private collectFloorPaperSheet(sheet: ActivePaperSheet) {
    if (sheet.collected) return;
    const maxSheets = this.getPaperSheetsMax();
    if (this.paperSheets >= maxSheets) {
      this.showHint(
        `Limite de folhas atingido (${this.paperSheets}/${maxSheets})! Recorte no caixote ou encontre uma Bolsa.`,
        1.8,
      );
      return;
    }
    sheet.collected = true;
    sheet.mesh.visible = false;
    sheet.respawnTimer = 40; // Respawns slowly in Modo Livre so infinite crafting stays viable
    this.paperSheets += 1;
    this.sound.playPaperRustle();
    this.showToast(
      `Folha de papel coletada (${this.paperSheets}/${maxSheets})! Leve a um caixote para fazer dardos.`,
      'gold',
    );
    this.emitHud();
  }

  /**
   * 2-weapon carrying system:
   * - If Slot 2 is empty, picks up the floor weapon into Slot 2 and equips it!
   * - If both slots are full, swaps the CURRENTLY HELD weapon with the floor weapon,
   *   dropping the held weapon on the ground with its own ammo, Bocal, and Porta-Dardos/Tambor intact!
   */
  private pickupOrSwapFloorWeapon(p: ActivePickup) {
    if (!p.weaponLevel) return;

    if (this.posture === 'reloading') {
      this.posture = 'idle';
      this.reloadDartMesh.visible = false;
      this.hands.resetToRestPose();
    }

    const pickedWeapon: WeaponSlotItem = {
      id: `wpn-${this.dynamicIdCounter++}`,
      level: p.weaponLevel,
      loadedDarts: p.weaponLoadedDarts ?? 0,
      ammoHolder: p.weaponAmmoHolder ?? 'none',
      holderDarts: p.weaponHolderDarts ?? 0,
      mouthpieceLevel: p.weaponMouthpieceLevel ?? 0,
    };

    const newSpec = WEAPON_SPECS[pickedWeapon.level];

    if (this.weaponSlots[1] === null) {
      // Empty secondary slot [3] -> pick up without dropping Primary [2]!
      this.weaponSlots[1] = pickedWeapon;
      this.activeSlotIndex = 1;
      this.activeSlot = 3;
      this.doubleBarrelIndex = 0;

      p.collected = true;
      p.group.visible = false;
      if (this.multiplayerMode !== null) {
        this.mpCallbacks?.onPickupTaken(p.id);
      }

      this.rebuildEquippedWeaponMesh();
      this.sound.playPickup('weapon');
      this.showToast(
        `Equipada no Slot [3]: ${newSpec.shortName} (1: Karambit · 2/3: Zarabatanas · I: Inventário)`,
        'cyan',
      );
      this.emitHud();
      this.emitRadar();
      return;
    }

    // Both blowgun slots full -> swap currently selected blowgun slot with floor weapon!
    const droppedWeapon = this.getActiveWeapon();
    this.weaponSlots[this.activeSlotIndex] = pickedWeapon;
    this.activeSlot = this.activeSlotIndex === 0 ? 2 : 3;
    this.doubleBarrelIndex = 0;

    // Replace the floor pickup with the dropped weapon preserving its exact ammo & attachments!
    this.worldDynamicGroup.remove(p.group);
    p.weaponLevel = droppedWeapon.level;
    p.weaponLoadedDarts = droppedWeapon.loadedDarts;
    p.weaponAmmoHolder = droppedWeapon.ammoHolder;
    p.weaponHolderDarts = droppedWeapon.holderDarts;
    p.weaponMouthpieceLevel = droppedWeapon.mouthpieceLevel;
    p.label = WEAPON_SPECS[droppedWeapon.level].name;
    p.group = createPickupDisplay(
      'weapon',
      droppedWeapon.level,
      this.weaponMats,
      pickedWeapon.level,
      undefined,
      droppedWeapon.ammoHolder,
      droppedWeapon.mouthpieceLevel,
      droppedWeapon.holderDarts,
    );
    p.group.position.set(p.x, 0, p.z);
    this.worldDynamicGroup.add(p.group);

    this.rebuildEquippedWeaponMesh();
    this.sound.playPickup('weapon');
    this.showToast(
      `Trocou ${WEAPON_SPECS[droppedWeapon.level].shortName} por ${newSpec.shortName}`,
      pickedWeapon.level > droppedWeapon.level ? 'cyan' : 'default',
    );
    this.emitHud();
    this.emitRadar();
  }

  private collectNonWeaponPickup(p: ActivePickup) {
    if (p.collected || p.kind === 'weapon') return;
    const active = this.getActiveWeapon();

    if (p.kind === 'ammo') {
      const amount = p.ammoAmount ?? 3;
      const res = this.addDartsToPlayer(amount);
      if (res.added <= 0) {
        this.showHint(
          `Sem espaço para dardos (Bolsa ${this.reserveDarts}/${this.getReserveMax()})! Carregue [R] ou pegue uma Bolsa.`,
          1.8,
        );
        return;
      }
      const leftover = amount - res.added;
      if (leftover > 0) {
        p.ammoAmount = leftover;
        p.label = `DARDOS AVULSOS (+${leftover})`;
      } else {
        p.collected = true;
        p.group.visible = false;
      }
      this.sound.playPickup('dart');
      this.showToast(`+${res.added} Dardos de Papel coletados`, 'default');
    } else if (p.kind === 'quiver' || p.kind === 'drum' || p.kind === 'belt') {
      if (!WEAPON_SPECS[active.level].supportsAttachments) {
        this.showHint(
          `${WEAPON_SPECS[active.level].shortName} não suporta acessórios de munição! Troque de arma [2/3].`,
          2.0,
        );
        return;
      }
      const targetHolder: AmmoHolderKind = p.kind;
      const targetSpec = AMMO_HOLDER_SPECS[targetHolder];
      if (active.ammoHolder === targetHolder) {
        this.showHint(
          `Esta arma já tem ${targetSpec.shortName}! Troque para a outra arma [1/2] ou abra [I].`,
          2.0,
        );
        return;
      }

      const oldHolder = active.ammoHolder;
      const oldDarts = active.holderDarts;
      const incomingDarts = p.holderDarts ?? targetSpec.capacity;
      const holderRank: Record<AmmoHolderKind, number> = { none: 0, quiver: 1, drum: 2, belt: 3 };

      active.ammoHolder = targetHolder;
      active.holderDarts = Math.min(targetSpec.capacity, incomingDarts);
      if (holderRank[targetHolder] < holderRank[oldHolder]) {
        // Player explicitly downgraded holder: disable auto-upgrade on this weapon
        active.blockAutoUpgradeAmmoHolder = true;
      } else if (holderRank[targetHolder] > holderRank[oldHolder]) {
        active.blockAutoUpgradeAmmoHolder = false;
      }

      if (oldHolder !== 'none') {
        // Swap old ammo holder (and its stored darts!) back onto the floor so nothing is ever lost
        const oldSpec = AMMO_HOLDER_SPECS[oldHolder];
        this.worldDynamicGroup.remove(p.group);
        p.kind = oldHolder;
        p.holderDarts = oldDarts;
        p.label = `${oldSpec.name} (${oldDarts}/${oldSpec.capacity})`;
        p.noAutoLootUntil = this.elapsedSeconds + 3.5;
        p.group = createPickupDisplay(p.kind, undefined, this.weaponMats, active.level);
        p.group.position.set(p.x, 0, p.z);
        this.worldDynamicGroup.add(p.group);
      } else {
        p.collected = true;
        p.group.visible = false;
      }

      if (this.activeSlot !== 1) {
        this.startAttachmentAnimation(targetHolder, undefined, 0, oldHolder !== 'none');
      } else {
        this.rebuildEquippedWeaponMesh();
        this.sound.playAttachmentSnap();
      }
      this.showToast(
        `${targetSpec.name} equipado em ${WEAPON_SPECS[active.level].shortName}! (${active.holderDarts}/${targetSpec.capacity} dardos)`,
        'gold',
      );
    } else if (p.kind === 'bag') {
      const targetBagLevel = p.forcedBagLevel ?? ((this.bagLevel + 1) as BagLevel);
      if (this.bagLevel >= 3 || (p.forcedBagLevel && this.bagLevel >= p.forcedBagLevel)) {
        this.showHint(
          this.bagLevel >= 3
            ? 'Sua Bolsa já está no nível máximo (Nv.3)!'
            : `Você já possui ${BAG_SPECS[this.bagLevel].shortName} (igual ou melhor)!`,
          1.7,
        );
        return;
      }
      p.collected = true;
      p.group.visible = false;
      if (this.multiplayerMode !== null) {
        this.mpCallbacks?.onPickupTaken(p.id);
      }
      this.bagLevel = Math.min(3, Math.max(this.bagLevel + 1, targetBagLevel)) as BagLevel;

      // In Invasão Robótica: once Bag Lv.1 is picked up, remove all other Lv.1 bags from the map!
      if (this.gameMode === 'robot_invasion' && this.bagLevel >= 1) {
        for (const other of this.pickups) {
          if (!other.collected && other.kind === 'bag' && other.forcedBagLevel === 1) {
            other.collected = true;
            other.group.visible = false;
          }
        }
      }

      this.refreshBagPickupAuras();
      const bSpec = BAG_SPECS[this.bagLevel];
      this.sound.playPickup('quiver');
      this.showToast(
        `${bSpec.name}! Limites: ${bSpec.maxDarts} dardos · ${bSpec.maxSheets} folhas · ${bSpec.maxStrips} tiras`,
        'gold',
      );
    } else if (p.kind === 'scissors') {
      const nextLvl = (p.scissorsLevel ?? 1) as Exclude<ScissorsLevel, 0>;
      if (nextLvl <= this.scissorsLevel) {
        this.showHint(`Você já possui ${SCISSORS_SPECS[this.scissorsLevel].shortName} (melhor ou igual)!`, 1.7);
        return;
      }
      p.collected = true;
      p.group.visible = false;
      if (this.multiplayerMode !== null) {
        this.mpCallbacks?.onPickupTaken(p.id);
      }
      this.scissorsLevel = nextLvl;
      this.craftingRig.setScissorsLevel(nextLvl);
      const sSpec = SCISSORS_SPECS[nextLvl];
      this.sound.playPickup('quiver');
      this.showToast(`${sSpec.name} equipada! ${sSpec.description}`, 'cyan');
    } else if (p.kind === 'paper_sheet') {
      const maxSheets = this.getPaperSheetsMax();
      if (this.paperSheets >= maxSheets) {
        this.showHint(`Limite de folhas atingido (${this.paperSheets}/${maxSheets})!`, 1.7);
        return;
      }
      const amt = p.sheetAmount ?? 1;
      const added = Math.min(amt, maxSheets - this.paperSheets);
      this.paperSheets += added;
      if (added < amt) {
        p.sheetAmount = amt - added;
        p.label = `FOLHAS DE PAPEL (+${p.sheetAmount})`;
      } else {
        p.collected = true;
        p.group.visible = false;
      }
      this.sound.playPaperRustle();
      this.showToast(`+${added} Folha${added > 1 ? 's' : ''} de Papel (${this.paperSheets}/${maxSheets})`, 'gold');
    } else if (p.kind === 'paper_strip') {
      const maxStrips = this.getPaperStripsMax();
      if (this.paperStrips >= maxStrips) {
        this.showHint(`Limite de tiras atingido (${this.paperStrips}/${maxStrips})!`, 1.7);
        return;
      }
      const amt = p.stripAmount ?? 2;
      const added = Math.min(amt, maxStrips - this.paperStrips);
      this.paperStrips += added;
      if (added < amt) {
        p.stripAmount = amt - added;
        p.label = `TIRAS DE PAPEL (+${p.stripAmount})`;
      } else {
        p.collected = true;
        p.group.visible = false;
      }
      this.sound.playPaperRustle();
      this.showToast(`+${added} Tiras de Papel (${this.paperStrips}/${maxStrips})`, 'gold');
    } else if (p.kind === 'health_pack') {
      if (!this.hasHealthMechanic()) return;
      if (this.playerHealth >= this.playerMaxHealth) {
        this.showHint('Vida já está cheia (100/100)!', 1.4);
        return;
      }
      p.collected = true;
      p.group.visible = false;
      if (this.multiplayerMode !== null) {
        this.mpCallbacks?.onPickupTaken(p.id);
      }
      const before = this.playerHealth;
      this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 20);
      const healed = this.playerHealth - before;
      this.sound.playHealthHeal();
      this.showToast(`+${healed} de Vida recuperada (${this.playerHealth}/${this.playerMaxHealth})`, 'red');
    } else if (p.kind === 'brown_capy' || p.kind === 'pobrickers') {
      const maxCap = this.getConsumablesMax();
      const cur = p.kind === 'pobrickers' ? this.pobrickersCount : this.brownCapyCount;
      if (cur >= maxCap) {
        this.showHint(
          `Bolsa cheia de ${p.kind === 'pobrickers' ? 'POBRICKERS' : 'Brown Capy'} (${cur}/${maxCap})!`,
          1.8,
        );
        return;
      }
      if (p.kind === 'pobrickers') {
        this.pobrickersCount += 1;
      } else {
        this.brownCapyCount += 1;
      }
      p.collected = true;
      p.group.visible = false;
      if (this.multiplayerMode !== null) {
        this.mpCallbacks?.onPickupTaken(p.id);
      }
      this.sound.playPickup('quiver');
      this.emitHud();
    } else if (
      p.kind === 'boost_stamina' ||
      p.kind === 'boost_combat' ||
      p.kind === 'boost_craft'
    ) {
      const bKind: BoostKind =
        p.kind === 'boost_stamina' ? 'stamina' : p.kind === 'boost_combat' ? 'combat' : 'craft';
      p.collected = true;
      p.group.visible = false;
      if (this.multiplayerMode !== null) {
        this.mpCallbacks?.onPickupTaken(p.id);
      }
      this.grantBoost(bKind);
      const bSpec = BOOST_SPECS[bKind];
      const mins = Math.round(bSpec.durationSeconds / 60);
      this.sound.playPickup('quiver');
      this.showToast(`${bSpec.name} ativado (${mins} min)!`, 'cyan');
    } else if (p.kind === 'mouthpiece' && p.mouthpieceLevel) {
      if (!WEAPON_SPECS[active.level].supportsMouthpiece) {
        this.showHint(
          `${WEAPON_SPECS[active.level].shortName} não suporta bocais! Troque de arma [2/3].`,
          2.0,
        );
        return;
      }
      if (p.mouthpieceLevel === active.mouthpieceLevel) {
        this.showHint(`Esta arma já está equipada com ${MOUTHPIECE_SPECS[p.mouthpieceLevel].shortName}.`, 1.5);
        return;
      }
      const oldBocal = active.mouthpieceLevel;
      const newBocal = p.mouthpieceLevel;
      active.mouthpieceLevel = newBocal;
      if (oldBocal > newBocal) {
        // Player explicitly downgraded mouthpiece: disable auto-equip of higher mouthpieces on this weapon
        active.blockAutoUpgradeMouthpiece = true;
      } else if (newBocal > oldBocal) {
        active.blockAutoUpgradeMouthpiece = false;
      }

      if (oldBocal !== 0) {
        // Swap old Bocal back onto the ground so the player never loses attachments!
        this.worldDynamicGroup.remove(p.group);
        p.mouthpieceLevel = oldBocal;
        p.label = MOUTHPIECE_SPECS[oldBocal].name;
        p.noAutoLootUntil = this.elapsedSeconds + 3.5;
        p.group = createPickupDisplay('mouthpiece', undefined, this.weaponMats, active.level, oldBocal);
        p.group.position.set(p.x, 0, p.z);
        this.worldDynamicGroup.add(p.group);
      } else {
        p.collected = true;
        p.group.visible = false;
      }

      if (this.activeSlot !== 1) {
        this.startAttachmentAnimation('mouthpiece', newBocal, oldBocal);
      } else {
        this.rebuildEquippedWeaponMesh();
        this.sound.playMouthpieceScrew();
      }
      const spec = MOUTHPIECE_SPECS[newBocal];
      this.showToast(`${spec.shortName} equipado em ${WEAPON_SPECS[active.level].shortName}!`, 'gold');
    }

    this.emitHud();
    this.emitRadar();
  }

  private collectDroppedDart(d: CollectibleDropDart) {
    if (d.collected) return;
    if (this.getActiveTotalDartSpace() <= 0) return;
    d.collected = true;
    this.worldDynamicGroup.remove(d.mesh);
    this.addDartsToPlayer(1);
    this.sound.playPickup('dart');
    this.showToast('Dardo recuperado (+1)', 'cyan');
    this.emitHud();
  }

  // --- Per-Frame Simulation ---

  private triggerGamepadRumble(durationMs: number, weak: number, strong: number) {
    if (!this.settings.gamepadEnabled || !this.settings.gamepadVibration || !this.gamepadConnected) {
      return;
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.vibrationActuator) continue;
      pad.vibrationActuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: weak,
          strongMagnitude: strong,
        })
        .catch(() => {});
      break;
    }
  }

  private pollGamepad(dt: number) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let activePad: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) {
        activePad = p;
        break;
      }
    }

    const nowConnected = activePad !== null;
    if (nowConnected !== this.gamepadConnected) {
      this.gamepadConnected = nowConnected;
      if (nowConnected) {
        try {
          if (window.localStorage.getItem(SETTINGS_STORAGE_KEY) !== null) {
            this.settings = { ...this.settings, inputDisplayMode: 'gamepad' };
          }
        } catch {
          // ignore
        }
      } else {
        this.gpMoveX = 0;
        this.gpMoveZ = 0;
        this.gpAimHeld = false;
        this.gpSprintHeld = false;
        this.prevGamepadButtons = [];
      }
      this.emitHud();
    }

    if (!activePad || !this.settings.gamepadEnabled) {
      this.gpMoveX = 0;
      this.gpMoveZ = 0;
      this.gpAimHeld = false;
      this.gpSprintHeld = false;
      return;
    }

    const deadzone = this.settings.gamepadDeadzone;
    const shapeAxis = (raw: number): number => {
      const abs = Math.abs(raw);
      if (abs <= deadzone) return 0;
      const norm = (abs - deadzone) / (1 - deadzone);
      return Math.sign(raw) * Math.pow(norm, 1.35);
    };

    const isBtnDown = (action: GamepadAction): boolean => {
      const idx = this.settings.gamepadBindings[action];
      const b = activePad!.buttons[idx];
      return Boolean(b && (b.pressed || b.value > 0.45));
    };

    const wasBtnDown = (action: GamepadAction): boolean => {
      const idx = this.settings.gamepadBindings[action];
      return Boolean(this.prevGamepadButtons[idx]);
    };

    const justPressed = (action: GamepadAction): boolean => isBtnDown(action) && !wasBtnDown(action);
    const justReleased = (action: GamepadAction): boolean => !isBtnDown(action) && wasBtnDown(action);

    if (this.phase === 'playing') {
      // 1. Left Stick movement
      this.gpMoveX = shapeAxis(activePad.axes[0] ?? 0);
      this.gpMoveZ = -shapeAxis(activePad.axes[1] ?? 0);

      // 2. Right Stick camera look (scaled by sensitivity, Sniper zoom, and Y-invert)
      const lookX = shapeAxis(activePad.axes[2] ?? 0);
      const lookY = shapeAxis(activePad.axes[3] ?? 0);
      if (lookX !== 0 || lookY !== 0) {
        const spec = WEAPON_SPECS[this.getActiveWeapon().level];
        const zoomFactor = THREE.MathUtils.lerp(1.0, Math.sqrt(spec.aimFov / 75), this.aimProgress);
        const adsMultTarget = spec.hasScope
          ? this.settings.sniperAdsSensitivity
          : this.settings.adsSensitivity;
        const adsMult = THREE.MathUtils.lerp(1.0, adsMultTarget, this.aimProgress);
        const lookSpeed = 2.65 * this.settings.gamepadSensitivity * zoomFactor * adsMult;
        const ySign = this.settings.gamepadInvertY ? -1 : 1;
        this.playerYaw -= lookX * lookSpeed * dt;
        this.playerPitch = THREE.MathUtils.clamp(
          this.playerPitch - lookY * ySign * lookSpeed * dt,
          -Math.PI / 2.25,
          Math.PI / 2.25,
        );
      }

      // 3. Aim & Sprint hold states
      if (justPressed('aim')) {
        if (this.activeSlot === 1) {
          this.tryStartInspect();
        } else {
          if (this.posture === 'inspecting') {
            this.posture = 'idle';
            this.inspectTimer = 0;
            this.hands.resetToRestPose();
          }
          this.sound.playAimShift();
        }
      }
      this.gpAimHeld = this.activeSlot !== 1 && isBtnDown('aim');

      if (justPressed('sprint')) {
        if (this.settings.sprintMode === 'toggle') {
          this.sprintToggledOn = !this.sprintToggledOn;
        }
      }
      if (justReleased('sprint')) {
        this.blockSprintUntilRelease = false;
      }
      this.gpSprintHeld = isBtnDown('sprint');

      // 4. Trigger / Face button actions
      if (justPressed('fire')) {
        this.tryFireBlowgun();
      }
      if (justPressed('jump') && this.isGrounded && !this.isVaulting) {
        if (!this.tryStartVault()) {
          const wantSprint =
            this.settings.sprintMode === 'toggle'
              ? this.sprintToggledOn
              : this.gpSprintHeld && !this.blockSprintUntilRelease;
          this.jumpedWhileSprinting = this.isSprinting || this.isSliding || wantSprint;
          this.slideBuffered = false;
          this.airVelX = this.lastHorizVelX * 0.78;
          this.airVelZ = this.lastHorizVelZ * 0.78;
          if (this.isSliding) {
            this.isSliding = false;
            this.slideCooldown = 0.25;
          }
          this.playerVy = 8.05;
          this.isGrounded = false;
          this.sound.playJump();
          this.emitNoise(this.playerPos.x, this.playerPos.z, 7.3, 'player');
        }
      }
      if (justPressed('slide')) {
        if (!this.isGrounded) {
          if (
            this.slideCooldown <= 0 &&
            (!this.hasMovementStamina() || (!this.staminaExhausted && this.stamina >= 12))
          ) {
            this.slideBuffered = true;
          }
        } else {
          this.tryStartSlide();
        }
      }
      if (justPressed('inspect')) {
        this.tryStartInspect();
      }
      if (justPressed('interact')) {
        this.handleInteractPress();
      }
      if (justReleased('interact')) {
        this.handleInteractRelease();
      }
      if (justPressed('swapWeapon')) {
        this.cycleWeaponSlot(1);
      }
      if (justPressed('melee')) {
        this.toggleMeleeSlot();
      }
      if (justPressed('reload') && this.activeSlot !== 1) {
        if (this.posture === 'inspecting') {
          this.posture = 'idle';
          this.inspectTimer = 0;
          this.hands.resetToRestPose();
        }
        const active = this.getActiveWeapon();
        const holderCap = AMMO_HOLDER_SPECS[active.ammoHolder].capacity;
        const canRefillHolder =
          active.ammoHolder !== 'none' && active.holderDarts < holderCap && this.reserveDarts > 0;
        if (canRefillHolder) {
          this.reloadKeyDown = true;
          this.reloadKeyHoldTime = 0;
          this.reloadKeyHandled = false;
        } else {
          this.reloadKeyDown = false;
          this.reloadKeyHandled = true;
          this.tryStartReload();
        }
      }
      if (justReleased('reload')) {
        if (this.reloadKeyDown && !this.reloadKeyHandled) {
          this.tryStartReload();
        }
        if (this.posture === 'refilling_holder') {
          this.posture = 'idle';
          this.reloadDartMesh.visible = false;
          this.hands.resetToRestPose();
          this.emitHud();
        }
        this.reloadKeyDown = false;
        this.reloadKeyHoldTime = 0;
        this.reloadKeyHandled = false;
      }
      if (justPressed('inventory')) {
        this.openInventory();
      } else if (justPressed('pause')) {
        this.pauseGame();
      }
      this.gpNavDir = null;
      this.gpNavRepeatTimer = 0;
    } else {
      this.gpMoveX = 0;
      this.gpMoveZ = 0;
      this.gpAimHeld = false;
      this.gpSprintHeld = false;

      if (!this.gamepadNavSuspended) {
        const rawBtnDown = (idx: number): boolean => {
          const b = activePad!.buttons[idx];
          return Boolean(b && (b.pressed || b.value > 0.45));
        };
        const rawJustPressed = (idx: number): boolean =>
          rawBtnDown(idx) && !Boolean(this.prevGamepadButtons[idx]);

        const emitNav = (act: GamepadNavAction) => {
          if (this.gamepadNavCallback) {
            this.gamepadNavCallback(act);
          } else if (act === 'menu' || act === 'back') {
            if (this.phase === 'paused') this.resumeGame();
            else if (this.phase === 'inventory') this.closeInventory(true);
            else if (this.phase === 'crafting') this.exitCrafting(false);
          }
        };

        // 1. Directional navigation via D-Pad (12/13/14/15) or Left Stick (axes[0], axes[1])
        const lx = activePad.axes[0] ?? 0;
        const ly = activePad.axes[1] ?? 0;
        let dir: 'up' | 'down' | 'left' | 'right' | null = null;
        if (rawBtnDown(12) || ly < -0.55) dir = 'up';
        else if (rawBtnDown(13) || ly > 0.55) dir = 'down';
        else if (rawBtnDown(14) || lx < -0.55) dir = 'left';
        else if (rawBtnDown(15) || lx > 0.55) dir = 'right';

        if (dir) {
          if (dir !== this.gpNavDir) {
            this.gpNavDir = dir;
            this.gpNavRepeatTimer = 0.34;
            emitNav(dir);
          } else {
            this.gpNavRepeatTimer -= dt;
            if (this.gpNavRepeatTimer <= 0) {
              this.gpNavRepeatTimer = 0.17;
              emitNav(dir);
            }
          }
        } else {
          this.gpNavDir = null;
          this.gpNavRepeatTimer = 0;
        }

        // 2. Menu / Start button (btn 9 / pause binding), Confirm (A / Cross = btn 0), Back (B / Circle = btn 1)
        if (justPressed('pause') || rawJustPressed(9)) {
          emitNav('menu');
        } else if (rawJustPressed(0)) {
          emitNav('confirm');
        } else if (rawJustPressed(1)) {
          emitNav('back');
        } else if (this.phase === 'inventory' && justPressed('inventory')) {
          emitNav('back');
        } else if (this.phase === 'crafting' && justPressed('interact')) {
          this.exitCrafting(false);
        }
      }
    }

    // Store snapshot of all button states for next-frame edge detection
    for (let i = 0; i < activePad.buttons.length; i++) {
      const b = activePad.buttons[i];
      this.prevGamepadButtons[i] = Boolean(b && (b.pressed || b.value > 0.45));
    }
  }

  private tryStartSlide(fromAirLanding = false) {
    if (this.phase !== 'playing') return;
    if (this.isSliding || this.slideCooldown > 0) return;
    if (!this.isGrounded) return;
    if (!fromAirLanding && !this.isSprinting) return;
    if (this.hasMovementStamina() && (this.staminaExhausted || this.stamina < 12)) return;

    if (this.posture === 'inspecting') {
      this.posture = 'idle';
      this.inspectTimer = 0;
      this.hands.resetToRestPose();
    }

    // Lock slide direction from current WASD or Gamepad Left Stick movement vector (or forward facing fallback)
    let moveZ = 0;
    let moveX = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (moveX === 0 && moveZ === 0) {
      moveX = this.gpMoveX;
      moveZ = this.gpMoveZ;
    }

    const sinY = Math.sin(this.playerYaw);
    const cosY = Math.cos(this.playerYaw);
    let dirX = -sinY;
    let dirZ = -cosY;
    if (moveX !== 0 || moveZ !== 0) {
      const len = Math.hypot(moveX, moveZ);
      const nx = moveX / len;
      const nz = moveZ / len;
      dirX = -sinY * nz + cosY * nx;
      dirZ = -cosY * nz - sinY * nx;
      const dLen = Math.hypot(dirX, dirZ) || 1;
      dirX /= dLen;
      dirZ /= dLen;
    }

    this.slideDirX = dirX;
    this.slideDirZ = dirZ;
    this.isSliding = true;
    this.slideTimer = 0;
    this.slideDustTimer = 0;

    // Lighter initial slide stamina cost (-6 base; -45% with Stamina Boost) so chaining slides feels fluid!
    if (this.hasMovementStamina()) {
      const staminaCostMult = this.hasBoost('brown_capy') ? 0 : this.hasBoost('stamina') ? 0.55 : 1.0;
      this.stamina = Math.max(0, this.stamina - 6 * staminaCostMult);
      this.staminaRegenDelay = 0.42;
      if (this.stamina <= 0.1) {
        this.stamina = 0;
        this.staminaExhausted = true;
      }
    }

    this.sound.playSlide();
    this.triggerGamepadRumble(160, 0.35, 0.25);
    this.spawnSlideDust();
    this.emitHud();
  }

  private spawnSlideDust() {
    const origin = new THREE.Vector3(
      this.playerPos.x + (Math.random() - 0.5) * 0.25,
      0.1,
      this.playerPos.z + (Math.random() - 0.5) * 0.25,
    );
    const backDir = new THREE.Vector3(-this.slideDirX, 0.22, -this.slideDirZ).normalize();
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.puffSprite,
        color: 0xd6d3cb,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(origin);
      const startScale = 0.12 + Math.random() * 0.08;
      sprite.scale.setScalar(startScale);
      this.worldDynamicGroup.add(sprite);

      const vel = backDir
        .clone()
        .multiplyScalar(0.8 + Math.random() * 1.1)
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.25 + Math.random() * 0.35, (Math.random() - 0.5) * 0.5));

      this.particles.push({
        sprite,
        vel,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.18,
        startScale,
        endScale: startScale * 2.5,
        gravity: -0.15,
      });
    }
  }

  /**
   * Attempts to start a parkour vault over a low half-wall (mureta) or interior window opening
   * when the player is directly facing it at close range. Emits +2m more noise than a normal jump (9.3m vs 7.3m).
   */
  private tryStartVault(): boolean {
    if (!this.isGrounded || this.isVaulting) return false;
    if (this.gameMode === 'can_range' || this.gameMode === 'gallery_range') return false;

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const cand = findVaultCandidate(
      this.playerPos.x,
      this.playerPos.z,
      fwdX,
      fwdZ,
      this.getCurrentGrid(),
    );
    if (!cand) return false;

    this.isVaulting = true;
    this.vaultTimer = 0;
    this.vaultProgress = 0;
    this.vaultDuration = cand.kind === 'window' ? 0.46 : 0.42;
    this.vaultStartX = this.playerPos.x;
    this.vaultStartZ = this.playerPos.z;
    this.vaultStartY = this.playerY;
    this.vaultEndX = cand.endX;
    this.vaultEndZ = cand.endZ;
    this.vaultPeakY = cand.kind === 'window' ? 0.52 : 0.92;

    this.isGrounded = false;
    this.playerVy = 0;
    this.slideBuffered = false;
    if (this.isSliding) {
      this.isSliding = false;
      this.slideCooldown = 0.25;
    }
    if (this.isCrouching) {
      this.isCrouching = false;
    }
    this.sound.playJump();
    // Parkour vault sound detection reaches +2.0m further than a standard jump (7.3m + 2.0m = 9.3m)
    this.emitNoise(this.playerPos.x, this.playerPos.z, 9.3, 'player');
    return true;
  }

  private updatePlayerMovement(dt: number): number {
    if (this.slideCooldown > 0) {
      this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    }

    // Active parkour vault animation across a half-wall or window opening
    if (this.isVaulting) {
      this.vaultTimer += dt;
      const u = Math.min(1, this.vaultTimer / Math.max(0.05, this.vaultDuration));
      this.vaultProgress = u;
      const ease = u * u * (3 - 2 * u);

      this.playerPos.x = THREE.MathUtils.lerp(this.vaultStartX, this.vaultEndX, ease);
      this.playerPos.z = THREE.MathUtils.lerp(this.vaultStartZ, this.vaultEndZ, ease);
      const arc = Math.sin(u * Math.PI);
      this.playerY = THREE.MathUtils.lerp(this.vaultStartY, 0, ease) + arc * this.vaultPeakY;

      const vaultRoll = arc * 0.135; // Tilt camera slightly right as left palm plants on wall/sill
      const vaultPitchKick = -Math.sin(u * Math.PI * 2) * 0.045;
      this.camera.position.set(this.playerPos.x, this.eyeHeight + this.playerY, this.playerPos.z);
      this.camera.rotation.set(
        THREE.MathUtils.clamp(this.playerPitch + vaultPitchKick, -Math.PI / 2.25, Math.PI / 2.25),
        this.playerYaw,
        vaultRoll,
        'YXZ',
      );

      if (u >= 1) {
        this.isVaulting = false;
        this.vaultProgress = 0;
        this.playerY = 0;
        this.playerVy = 0;
        this.isGrounded = true;
        this.hands.resetToRestPose();
      }
      return 0.65;
    }

    let moveZ = 0;
    let moveX = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (moveX === 0 && moveZ === 0) {
      moveX = this.gpMoveX;
      moveZ = this.gpMoveZ;
    }

    const moving = moveX !== 0 || moveZ !== 0;
    const shiftHeld =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.gpSprintHeld;
    const aiming = this.aimProgress > 0.35;
    const useMovementStamina = this.hasMovementStamina();
    const staminaDrainMult = this.hasBoost('brown_capy') ? 0 : this.hasBoost('stamina') ? 0.55 : 1.0;
    const staminaRegenMult = this.hasBoost('brown_capy') ? 1.5 : this.hasBoost('stamina') ? 1.35 : 1.0;
    const meleeSpeedMult = this.activeSlot === 1 ? 1.14 : 1.0;
    const grid = this.getCurrentGrid();
    const climbBoxes = this.getClimbableBoxes();
    const wantSprintNow =
      this.settings.sprintMode === 'toggle'
        ? this.sprintToggledOn
        : shiftHeld && !this.blockSprintUntilRelease;

    let speedNorm = 0;
    let measuredSpeed = 0;

    if (this.isSliding) {
      this.isSprinting = false;
      this.slideTimer += dt;
      this.slideDustTimer += dt;

      // Lighter continuous stamina drain during slide (18/s base, -45% with Stamina Boost)
      if (useMovementStamina) {
        this.stamina = Math.max(0, this.stamina - 18 * staminaDrainMult * dt);
        this.staminaRegenDelay = 0.42;
      }

      const finishSlide = (hitWall: boolean, exhausted: boolean) => {
        this.isSliding = false;
        this.slideCooldown = 0.24;
        if (exhausted || hitWall || !this.settings.keepSprintAfterSlide) {
          this.sprintToggledOn = false;
          if (!this.settings.keepSprintAfterSlide && shiftHeld) {
            this.blockSprintUntilRelease = true;
          }
        } else if (moving && !aiming) {
          // Keep sprint flowing smoothly right out of the slide!
          if (this.settings.sprintMode === 'toggle') {
            this.sprintToggledOn = true;
          }
        }
      };

      if (useMovementStamina && this.stamina <= 0.1) {
        this.stamina = 0;
        this.staminaExhausted = true;
        finishSlide(false, true);
      } else if (this.slideTimer >= this.hiddenSlideTuning.slideDuration) {
        finishSlide(false, false);
      } else {
        const u = Math.min(1, this.slideTimer / this.hiddenSlideTuning.slideDuration);
        // Slightly trimmed slide reach driven by covertly persisted slide tuning values
        const slideSpeed =
          THREE.MathUtils.lerp(
            this.hiddenSlideTuning.slideStartSpeed,
            this.hiddenSlideTuning.slideEndSpeed,
            Math.pow(u, 0.84),
          ) * (this.activeSlot === 1 ? 1.08 : 1.0);

        // Subtle lateral steer allowance while sliding
        const sinY = Math.sin(this.playerYaw);
        const cosY = Math.cos(this.playerYaw);
        const steerX = moveX !== 0 ? cosY * moveX * 0.22 : 0;
        const steerZ = moveX !== 0 ? -sinY * moveX * 0.22 : 0;

        let dirX = this.slideDirX + steerX;
        let dirZ = this.slideDirZ + steerZ;
        const dLen = Math.hypot(dirX, dirZ) || 1;
        dirX /= dLen;
        dirZ /= dLen;

        const stepX = dirX * slideSpeed * dt;
        const stepZ = dirZ * slideSpeed * dt;
        const resolved = this.resolvePlayerWorldCollision(
          this.playerPos.x + stepX,
          this.playerPos.z + stepZ,
          this.playerRadius,
          this.playerY,
          grid,
          climbBoxes,
        );
        const actualMoved = Math.hypot(resolved.x - this.playerPos.x, resolved.z - this.playerPos.z);
        this.lastHorizVelX = (resolved.x - this.playerPos.x) / Math.max(0.001, dt);
        this.lastHorizVelZ = (resolved.z - this.playerPos.z) / Math.max(0.001, dt);
        this.playerPos.x = resolved.x;
        this.playerPos.z = resolved.z;

        measuredSpeed = actualMoved / Math.max(0.001, dt);
        speedNorm = slideSpeed / 5.2;

        if (this.isGrounded && this.slideDustTimer >= 0.075) {
          this.slideDustTimer = 0;
          this.spawnSlideDust();
        }

        // Stop slide early if slamming directly into a wall
        if (actualMoved < slideSpeed * dt * 0.22) {
          finishSlide(true, false);
        }
      }
    } else {
      // Sprint mode: Hold Shift OR Toggle Shift (auto-cancels when stopping movement, aiming, exhausting stamina, or hitting a wall)
      if (
        this.settings.sprintMode === 'toggle' &&
        (!moving || aiming || (useMovementStamina && (this.staminaExhausted || this.stamina <= 0)))
      ) {
        this.sprintToggledOn = false;
      }
      const wantSprint =
        this.settings.sprintMode === 'toggle'
          ? this.sprintToggledOn
          : shiftHeld && !this.blockSprintUntilRelease;
      const canSprint =
        moving && wantSprint && !aiming && (!useMovementStamina || (!this.staminaExhausted && this.stamina > 0));
      this.isSprinting = canSprint;

      const activeSpec = WEAPON_SPECS[this.getActiveWeapon().level];
      const sniperScoped =
        this.activeSlot !== 1 && activeSpec.hasScope && this.aimProgress > 0.58;
      const wantHoldBreath =
        sniperScoped && shiftHeld && !this.staminaExhausted && this.stamina > 1.5;
      this.isHoldingBreath = wantHoldBreath;

      if (this.isHoldingBreath && !this.wasHoldingBreath) {
        this.sound.playBreathHold(true);
      } else if (!this.isHoldingBreath && this.wasHoldingBreath) {
        this.sound.playBreathHold(false);
      }
      this.wasHoldingBreath = this.isHoldingBreath;

      if (this.isHoldingBreath) {
        // Holding breath on Sniper steadies scope sway at a steady stamina cost (20/s base)
        this.stamina = Math.max(0, this.stamina - 20 * staminaDrainMult * dt);
        this.staminaRegenDelay = 0.55;
        if (this.stamina <= 0.1) {
          this.stamina = 0;
          this.staminaExhausted = true;
          this.isHoldingBreath = false;
        }
      } else if (canSprint && useMovementStamina) {
        // Reduced sprint stamina drain (15/s base; -45% with Stamina Boost!)
        this.stamina = Math.max(0, this.stamina - 15 * staminaDrainMult * dt);
        this.staminaRegenDelay = 0.36;
        if (this.stamina <= 0.1) {
          this.stamina = 0;
          this.staminaExhausted = true;
          this.isSprinting = false;
          this.sprintToggledOn = false;
        }
      } else {
        if (this.staminaRegenDelay > 0) {
          this.staminaRegenDelay = Math.max(0, this.staminaRegenDelay - dt);
        } else if (this.stamina < 100) {
          // Brisk stamina recovery (26/s base; +35% faster with Stamina Boost!)
          this.stamina = Math.min(100, this.stamina + 26 * staminaRegenMult * dt);
          if (this.staminaExhausted && this.stamina >= 20) {
            this.staminaExhausted = false;
          }
        }
      }

      if (!this.isGrounded) {
        // AIRBORNE MOMENTUM: aiming mid-air NEVER brakes horizontal movement!
        // Preserves jump takeoff speed & lets the player steer smoothly while aiming or shooting mid-air.
        const currentAirSpeed = Math.hypot(this.airVelX, this.airVelZ);
        if (moving) {
          const len = Math.hypot(moveX, moveZ);
          const nx = moveX / len;
          const nz = moveZ / len;
          const sinY = Math.sin(this.playerYaw);
          const cosY = Math.cos(this.playerYaw);
          const wishDirX = -sinY * nz + cosY * nx;
          const wishDirZ = -cosY * nz - sinY * nx;

          const baseAirSpeed = (this.jumpedWhileSprinting || wantSprint ? 5.75 : 3.45) * meleeSpeedMult;
          const targetAirSpeed = Math.max(Math.min(currentAirSpeed, 6.2 * meleeSpeedMult), baseAirSpeed);
          const targetVx = wishDirX * targetAirSpeed;
          const targetVz = wishDirZ * targetAirSpeed;
          // Responsive air steering without losing momentum when ADS is active!
          this.airVelX = THREE.MathUtils.damp(this.airVelX, targetVx, 7.5, dt);
          this.airVelZ = THREE.MathUtils.damp(this.airVelZ, targetVz, 7.5, dt);
        } else {
          // Gentle natural air drag if player lets go of movement keys mid-air (never freezes dead!)
          const drag = Math.exp(-0.55 * dt);
          this.airVelX *= drag;
          this.airVelZ *= drag;
        }

        const stepX = this.airVelX * dt;
        const stepZ = this.airVelZ * dt;
        const resolved = this.resolvePlayerWorldCollision(
          this.playerPos.x + stepX,
          this.playerPos.z + stepZ,
          this.playerRadius,
          this.playerY,
          grid,
          climbBoxes,
        );
        const movedX = resolved.x - this.playerPos.x;
        const movedZ = resolved.z - this.playerPos.z;
        this.playerPos.x = resolved.x;
        this.playerPos.z = resolved.z;
        this.lastHorizVelX = movedX / Math.max(0.001, dt);
        this.lastHorizVelZ = movedZ / Math.max(0.001, dt);
        // Clamp air velocity to actual resolved movement if blocked by a tall wall
        if (Math.abs(stepX) > 0.0001 && Math.abs(movedX) < Math.abs(stepX) * 0.25) this.airVelX = 0;
        if (Math.abs(stepZ) > 0.0001 && Math.abs(movedZ) < Math.abs(stepZ) * 0.25) this.airVelZ = 0;

        measuredSpeed = Math.hypot(this.lastHorizVelX, this.lastHorizVelZ);
        speedNorm = measuredSpeed / 5.2;
      } else if (moving) {
        const len = Math.hypot(moveX, moveZ);
        moveX /= len;
        moveZ /= len;

        const crouchMult = this.isCrouching ? 0.58 : 1.0;
        const holderMoveMult =
          this.activeSlot === 1 ? 1.0 : AMMO_HOLDER_SPECS[this.getActiveWeapon().ammoHolder].moveSpeedMult;
        const walkSpeed =
          THREE.MathUtils.lerp(3.65, 2.3, this.aimProgress) * meleeSpeedMult * holderMoveMult * crouchMult;
        if (this.isSprinting && this.isCrouching) {
          this.isCrouching = false;
        }
        const currentSpeed = this.isSprinting ? 7.35 * meleeSpeedMult * holderMoveMult : walkSpeed;
        const sinY = Math.sin(this.playerYaw);
        const cosY = Math.cos(this.playerYaw);

        const dx = (-sinY * moveZ + cosY * moveX) * currentSpeed * dt;
        const dz = (-cosY * moveZ - sinY * moveX) * currentSpeed * dt;

        const resolved = this.resolvePlayerWorldCollision(
          this.playerPos.x + dx,
          this.playerPos.z + dz,
          this.playerRadius,
          this.playerY,
          grid,
          climbBoxes,
        );
        const actualMoved = Math.hypot(resolved.x - this.playerPos.x, resolved.z - this.playerPos.z);
        this.lastHorizVelX = (resolved.x - this.playerPos.x) / Math.max(0.001, dt);
        this.lastHorizVelZ = (resolved.z - this.playerPos.z) / Math.max(0.001, dt);
        this.playerPos.x = resolved.x;
        this.playerPos.z = resolved.z;
        measuredSpeed = actualMoved / Math.max(0.001, dt);

        // In Toggle Sprint mode, bumping head-on into a wall stops the auto-sprint cleanly
        if (
          this.settings.sprintMode === 'toggle' &&
          this.isSprinting &&
          actualMoved < currentSpeed * dt * 0.22
        ) {
          this.sprintToggledOn = false;
          this.isSprinting = false;
        }

        speedNorm = currentSpeed / 5.2;
        if (this.isGrounded) {
          const bobRate = this.isSprinting ? 13.4 : this.aimProgress > 0.5 ? 5.6 : 7.6;
          this.walkBobTime += dt * bobRate;

          const curSin = Math.sin(this.walkBobTime);
          if (this.lastStepSin >= 0 && curSin < 0) {
            this.sound.playFootstep();
          }
          this.lastStepSin = curSin;
        }
      } else {
        this.lastHorizVelX = 0;
        this.lastHorizVelZ = 0;
        this.walkBobTime = THREE.MathUtils.damp(
          this.walkBobTime,
          Math.round(this.walkBobTime / Math.PI) * Math.PI,
          4,
          dt,
        );
      }
    }

    this.currentSpeedMs = measuredSpeed;

    // Smooth decay of tactile Sniper pitch punch & optical kick
    this.sniperKick = THREE.MathUtils.damp(this.sniperKick, 0, 12, dt);
    this.sniperPitchRecoil = THREE.MathUtils.damp(this.sniperPitchRecoil, 0, 11, dt);

    // Smooth crouch/slide camera & visual transition (0 = standing, 1 = full slide)
    this.slideProgress = THREE.MathUtils.damp(
      this.slideProgress,
      this.isSliding ? 1 : 0,
      this.isSliding ? 14 : 10,
      dt,
    );
    const wantCrouch = this.isCrouching && !this.isSliding && this.isGrounded;
    this.crouchProgress = THREE.MathUtils.damp(this.crouchProgress, wantCrouch ? 1 : 0, 12, dt);

    // 3D Platform Support (floor = 0, wooden crafting crates, supply chests & low brick walls!)
    const supportY =
      this.gameMode === 'can_range'
        ? 0
        : getSupportGroundY(
            this.playerPos.x,
            this.playerPos.z,
            0.34,
            this.playerY,
            grid,
            climbBoxes,
          );
    if (this.isGrounded && this.playerY > supportY + 0.04) {
      // Walked or slid off an elevated crate/chest/low wall -> smoothly drop under gravity preserving momentum
      this.airVelX = this.lastHorizVelX;
      this.airVelZ = this.lastHorizVelZ;
      this.isGrounded = false;
    }

    // Jump gravity (21.5 m/s² -> snappy, controlled jump arc without overshooting!) & Option B slide buffer
    if (!this.isGrounded || this.playerY > supportY || this.playerVy !== 0) {
      this.playerVy -= 21.5 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= supportY) {
        const justLanded = !this.isGrounded;
        this.playerY = supportY;
        this.playerVy = 0;
        this.isGrounded = true;
        this.airVelX = 0;
        this.airVelZ = 0;

        if (justLanded) {
          this.sound.playFootstep();
          const buffered = this.slideBuffered;
          const hadSprintMomentum = this.jumpedWhileSprinting || wantSprintNow;
          this.slideBuffered = false;
          this.jumpedWhileSprinting = false;
          if (
            buffered &&
            hadSprintMomentum &&
            (moving || hadSprintMomentum) &&
            (!useMovementStamina || (!this.staminaExhausted && this.stamina >= 12))
          ) {
            this.tryStartSlide(true);
          }
        }
      }
    }

    const bobAmp =
      moving && this.isGrounded && !this.isSliding
        ? this.isSprinting
          ? 0.072
          : THREE.MathUtils.lerp(0.044, 0.015, this.aimProgress)
        : 0;
    const slideRumble = this.isSliding ? Math.sin(this.slideTimer * 36) * 0.008 : 0;
    const headBobY = this.isSliding ? slideRumble : Math.sin(this.walkBobTime * 2) * bobAmp;
    const slideEyeDrop = this.slideProgress * 0.76; // 1.68m -> 0.92m low slide camera!
    const crouchEyeDrop = this.crouchProgress * 0.6; // 1.68m -> 1.08m cleanly below 1.54m half-walls!
    const eyeDrop = Math.max(slideEyeDrop, crouchEyeDrop);
    const camRoll = this.slideProgress * 0.075 * (1 - this.aimProgress * 0.65);

    this.camera.position.set(
      this.playerPos.x,
      this.eyeHeight - eyeDrop + this.playerY + headBobY,
      this.playerPos.z,
    );
    this.camera.rotation.set(
      THREE.MathUtils.clamp(
        this.playerPitch + this.sniperPitchRecoil + this.sniperSwayPitch * 0.65,
        -Math.PI / 2.25,
        Math.PI / 2.25,
      ),
      this.playerYaw - this.sniperSwayYaw * 0.65,
      camRoll,
      'YXZ',
    );

    return speedNorm;
  }

  private updateWeaponStateMachine(dt: number, moveSpeedNorm: number) {
    this.swayTime += dt;
    const swapMotion = this.updateWeaponSwapMotion(dt);

    // --- SLOT [1]: CARDBOARD KARAMBIT MELEE STATE MACHINE (Faster sprint, quick slash & [J] finger-ring spin!) ---
    if (this.activeSlot === 1) {
      this.reloadDartMesh.visible = false;
      this.sniperRangeMeters = null;
      const wantKarambitReady =
        (this.rightMouseDown || this.aimToggle || this.gpAimHeld) &&
        this.posture !== 'inspecting' &&
        this.karambitSlashTimer <= 0;
      this.aimProgress = THREE.MathUtils.damp(this.aimProgress, wantKarambitReady ? 1 : 0, 12, dt);
      this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 14, dt);

      const motionFovBonus = Math.max(this.isSprinting ? 6.0 : 0, this.slideProgress * 8.5);
      const targetFov = 75 + motionFovBonus;
      if (Math.abs(this.camera.fov - targetFov) > 0.02) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
        this.camera.updateProjectionMatrix();
      }

      let px = THREE.MathUtils.lerp(0.215, 0.085, this.aimProgress);
      let py = THREE.MathUtils.lerp(-0.185, -0.145, this.aimProgress);
      let pz = THREE.MathUtils.lerp(-0.25, -0.37, this.aimProgress);
      let rx = THREE.MathUtils.lerp(-0.14, -0.26, this.aimProgress);
      let ry = THREE.MathUtils.lerp(0.22, 0.06, this.aimProgress);
      let rz = THREE.MathUtils.lerp(-0.18, -0.34, this.aimProgress);

      if (this.isVaulting) {
        const vp = Math.sin(this.vaultProgress * Math.PI);
        px += 0.08 * vp;
        py -= 0.06 * vp;
        rz -= 0.25 * vp;
        this.hands.leftHand.visible = true;
        this.hands.applyLeftHandTarget(vp, this.vaultHandPos, this.vaultHandRot, 'open_flat');
      } else if (this.hands.leftHand.visible) {
        this.hands.leftHand.visible = false;
      }

      if (this.karambitSpinPivot) {
        this.karambitSpinPivot.rotation.set(0, 0, 0);
      }

      let karambitSpinHandT = 0;

      if (this.posture === 'inspecting') {
        this.karambitDrawSpinTimer = 0;
        this.inspectTimer += dt;
        const p = Math.min(1, this.inspectTimer / Math.max(0.1, this.inspectDuration));
        const lift = p < 0.16 ? p / 0.16 : p > 0.84 ? (1 - p) / 0.16 : 1;
        const liftEase = lift * lift * (3 - 2 * lift);
        karambitSpinHandT = liftEase;

        // Bring Karambit closer & angled while extending the index finger right through the ring!
        px = THREE.MathUtils.lerp(px, 0.115, liftEase);
        py = THREE.MathUtils.lerp(py, -0.125, liftEase);
        pz = THREE.MathUtils.lerp(pz, -0.31, liftEase);
        rx = THREE.MathUtils.lerp(rx, 0.06, liftEase);
        ry = THREE.MathUtils.lerp(ry, -0.35, liftEase);
        rz = THREE.MathUtils.lerp(rz, 0.22, liftEase);

        if (this.karambitSpinPivot) {
          // 2 full crisp 360° spins around the extended index finger axis!
          const spinU = THREE.MathUtils.clamp((p - 0.1) / 0.78, 0, 1);
          const spinEase = spinU < 0.5 ? 2 * spinU * spinU : 1 - Math.pow(-2 * spinU + 2, 2) / 2;
          this.karambitSpinPivot.rotation.x = spinEase * Math.PI * 4;
        }

        if (p >= 1) {
          this.posture = 'idle';
          this.inspectTimer = 0;
          if (this.karambitSpinPivot) this.karambitSpinPivot.rotation.set(0, 0, 0);
        }
      } else if (this.karambitDrawSpinTimer > 0) {
        // Automatic 1 full 360° draw spin around the extended index finger when pulling out the Karambit!
        this.karambitDrawSpinTimer = Math.max(0, this.karambitDrawSpinTimer - dt);
        const p = 1 - this.karambitDrawSpinTimer / this.karambitDrawSpinDuration;
        const lift = p < 0.2 ? p / 0.2 : p > 0.82 ? (1 - p) / 0.18 : 1;
        const liftEase = lift * lift * (3 - 2 * lift);
        karambitSpinHandT = liftEase;

        px = THREE.MathUtils.lerp(px, 0.145, liftEase);
        py = THREE.MathUtils.lerp(py - 0.08 * (1 - p), -0.135, liftEase);
        pz = THREE.MathUtils.lerp(pz, -0.295, liftEase);
        ry = THREE.MathUtils.lerp(ry, -0.22, liftEase);
        rz = THREE.MathUtils.lerp(rz, 0.16, liftEase);

        if (this.karambitSpinPivot) {
          const spinU = THREE.MathUtils.clamp((p - 0.06) / 0.84, 0, 1);
          const spinEase = spinU < 0.5 ? 2 * spinU * spinU : 1 - Math.pow(-2 * spinU + 2, 2) / 2;
          this.karambitSpinPivot.rotation.x = spinEase * Math.PI * 2;
        }
      }

      if (this.karambitSlashTimer > 0) {
        this.karambitDrawSpinTimer = 0;
        karambitSpinHandT = 0;
        this.karambitSlashTimer = Math.max(0, this.karambitSlashTimer - dt);
        const s = 1 - this.karambitSlashTimer / 0.34;
        const arc = Math.sin(s * Math.PI);
        px -= arc * 0.24;
        py += Math.sin(s * Math.PI * 2) * 0.04;
        pz -= arc * 0.09;
        rx -= arc * 0.55;
        ry += arc * 0.85;
        rz += arc * 0.72;
      }

      if (this.slideProgress > 0.001) {
        px += 0.05 * this.slideProgress;
        py -= 0.05 * this.slideProgress;
        rz -= 0.32 * this.slideProgress;
      }

      const bobX = Math.sin(this.swayTime * 2.2) * (0.004 + moveSpeedNorm * 0.011);
      const bobY = Math.cos(this.swayTime * 4.4) * (0.003 + moveSpeedNorm * 0.009);
      this.weaponPivot.position.set(px + bobX, py + bobY + swapMotion.dropY, pz);
      this.weaponPivot.rotation.set(rx + swapMotion.tiltX, ry, rz);
      if (this.currentWeaponGroup) this.currentWeaponGroup.visible = true;
      this.hands.group.visible = true;
      if (karambitSpinHandT > 0.01) {
        this.hands.applyKarambitSpinHandPose(karambitSpinHandT);
      } else {
        this.hands.resetToRestPose();
      }
      return;
    }

    const active = this.getActiveWeapon();
    const spec = WEAPON_SPECS[active.level];
    const holderSpec = AMMO_HOLDER_SPECS[active.ammoHolder];

    // Detect Hold-R (>= 0.26s) to start refilling side Porta-Dardos (+3) or Tambor (+6) from personal bag
    if (
      this.reloadKeyDown &&
      !this.reloadKeyHandled &&
      this.posture !== 'reloading' &&
      this.posture !== 'refilling_holder'
    ) {
      this.reloadKeyHoldTime += dt;
      if (this.reloadKeyHoldTime >= 0.26) {
        this.reloadKeyHandled = true;
        this.tryStartHolderRefill();
      }
    }

    // Hold [E] on a floor weapon with attachments to strip 1 attachment (mouthpiece first, then ammo holder)
    if (this.interactHoldActive && !this.interactHoldCompleted) {
      const focused = this.findCanonicalInteractable();
      const validTarget =
        this.phase === 'playing' &&
        focused &&
        focused.type === 'pickup' &&
        focused.pickup.id === this.interactHoldPickupId &&
        this.getFloorWeaponStripCandidate(focused.pickup) !== null;

      if (!validTarget) {
        this.cancelInteractHold(true);
      } else {
        this.interactHoldTimer += dt;
        const holdThreshold = 0.22;
        const completeTime = 0.75;
        if (this.interactHoldTimer >= holdThreshold) {
          this.stripAttachmentProgress = THREE.MathUtils.clamp(
            (this.interactHoldTimer - holdThreshold) / (completeTime - holdThreshold),
            0,
            1,
          );
          if (this.interactHoldTimer >= completeTime) {
            this.interactHoldCompleted = true;
            this.stripAttachmentProgress = 0;
            this.stripAttachmentLabel = null;
            this.stripAttachmentKind = null;
            this.hands.resetToRestPose();
            this.stripOneAttachmentFromFloorWeapon(focused.pickup);
          }
        }
      }
    }

    let reloadEase = 0;
    let holderRefillEase = 0;

    if (this.posture === 'reloading') {
      this.reloadTimer += dt;
      const progress = Math.min(1, this.reloadTimer / this.reloadDuration);

      if (progress < 0.18) {
        const t = progress / 0.18;
        reloadEase = t * t * (3 - 2 * t);
      } else if (progress > 0.84) {
        const t = (1 - progress) / 0.16;
        reloadEase = t * t * (3 - 2 * t);
      } else {
        reloadEase = 1;
      }

      const innerSpan = Math.max(0.001, 0.84 - 0.16);
      const innerNorm = THREE.MathUtils.clamp((progress - 0.16) / innerSpan, 0, 1);
      const totalCycles = Math.max(1, this.reloadDartsTarget);
      const cycleFloat = innerNorm * totalCycles;
      const cycleIdx = Math.min(totalCycles - 1, Math.floor(cycleFloat));
      const cycleProg = Math.min(0.9999, cycleFloat - cycleIdx);

      // Compute the exact individual hole (X, Y) for THIS dart in sequential order!
      let barrelX = 0;
      let barrelY = 0;
      if (spec.isFiveBarrel) {
        const holeIdx = (this.reloadStartBarrelIndex + cycleIdx) % 5;
        barrelX = FIVE_BARREL_OFFSETS[holeIdx].x;
        barrelY = FIVE_BARREL_OFFSETS[holeIdx].y;
      } else if (spec.isDoubleBarrel) {
        const holeIdx = (this.reloadStartBarrelIndex + cycleIdx) % 2;
        barrelX = holeIdx === 0 ? -0.0122 : 0.0122;
        barrelY = 0;
      }

      // Play tactile insertion sound on every individual dart cycle!
      if (this.reloadSoundStep <= cycleIdx && cycleProg >= 0.6) {
        this.reloadSoundStep = cycleIdx + 1;
        this.sound.playReloadInsert();
      }

      // Commit each dart individually as it finishes sliding into its own barrel hole!
      const completedCycles = Math.min(
        totalCycles,
        Math.floor(cycleFloat + 0.08),
      );
      while (this.reloadCommittedCount < completedCycles) {
        const loadedOne = this.consumeDartsForReload(1);
        if (loadedOne > 0) {
          active.loadedDarts = Math.min(spec.capacity, active.loadedDarts + loadedOne);
          updateWeaponChamberVisuals(
            this.currentWeaponGroup,
            active.loadedDarts,
            spec.capacity,
            this.doubleBarrelIndex,
          );
        }
        this.reloadCommittedCount += 1;
        this.emitHud();
      }

      let dartVisible = false;
      let dartX = barrelX;
      let dartY = barrelY;
      let dartZ = 0.22;
      let dartRotX = 0;
      let dartRotY = 0;

      if (progress >= 0.12 && progress <= 0.86) {
        if (this.reloadSource === 'quiver') {
          // FAST pull from VERTICAL 3-dart holder on the left side (-X, z ≈ -0.235)!
          dartVisible = true;
          const sideX = spec.isDoubleBarrel ? -0.045 : -0.034;
          if (cycleProg < 0.26) {
            // Hand reaches straight to vertical quiver & pulls dart UP out of vertical PVC ring
            const t = cycleProg / 0.26;
            const ease = t * t * (3 - 2 * t);
            dartX = sideX;
            dartY = THREE.MathUtils.lerp(0.012, 0.088, ease);
            dartZ = THREE.MathUtils.lerp(-0.235, -0.19, ease);
            dartRotX = THREE.MathUtils.lerp(-Math.PI / 2, -0.45, ease);
            dartRotY = 0;
          } else if (cycleProg < 0.54) {
            // Whip dart back to rear breech aligned with this barrel hole
            const t = (cycleProg - 0.26) / 0.28;
            const ease = 1 - Math.pow(1 - t, 2);
            dartX = THREE.MathUtils.lerp(sideX, barrelX, ease);
            dartY = THREE.MathUtils.lerp(0.088, barrelY, ease);
            dartZ = THREE.MathUtils.lerp(-0.19, 0.105, ease);
            dartRotX = THREE.MathUtils.lerp(-0.45, 0, ease);
            dartRotY = THREE.MathUtils.lerp(0.28, 0, ease);
          } else {
            // Push cleanly into rear breech hole
            const t = Math.min(1, (cycleProg - 0.54) / 0.44);
            const smooth = t * t * (3 - 2 * t);
            dartX = barrelX;
            dartY = barrelY;
            dartZ = THREE.MathUtils.lerp(0.105, -0.048, smooth);
          }
          _reloadHandPos.set(dartX + 0.022, dartY - 0.012, dartZ + 0.028);
          _reloadHandRot.set(0.28 + dartRotX * 0.25, -0.46, 0.38);
        } else if (this.reloadSource === 'drum' || this.reloadSource === 'belt') {
          // FAST pull from HORIZONTAL 6-dart drum on the left side (-X, z ≈ -0.235)!
          dartVisible = true;
          const drumX = spec.isDoubleBarrel ? -0.056 : -0.044;
          if (cycleProg < 0.26) {
            // Hand reaches to drum and slides dart straight backward out of PVC chamber
            const t = cycleProg / 0.26;
            const ease = t * t * (3 - 2 * t);
            dartX = drumX;
            dartY = THREE.MathUtils.lerp(-0.008, 0.016, ease);
            dartZ = THREE.MathUtils.lerp(-0.22, -0.11, ease);
            dartRotY = 0.1;
          } else if (cycleProg < 0.54) {
            // Swing back into rear breech hole
            const t = (cycleProg - 0.26) / 0.28;
            const ease = 1 - Math.pow(1 - t, 2);
            dartX = THREE.MathUtils.lerp(drumX, barrelX, ease);
            dartY = THREE.MathUtils.lerp(0.016, barrelY, ease);
            dartZ = THREE.MathUtils.lerp(-0.11, 0.105, ease);
            dartRotY = THREE.MathUtils.lerp(0.1, 0, ease);
          } else {
            // Push cleanly into rear breech hole
            const t = Math.min(1, (cycleProg - 0.54) / 0.44);
            const smooth = t * t * (3 - 2 * t);
            dartX = barrelX;
            dartY = barrelY;
            dartZ = THREE.MathUtils.lerp(0.105, -0.048, smooth);
          }
          _reloadHandPos.set(dartX + 0.022, dartY - 0.012, dartZ + 0.03);
          _reloadHandRot.set(0.32, -0.5, 0.42);
        } else {
          // BAG reload: right hand drops DOWN off-screen to grab a dart, then rises & inserts into exact hole (barrelX, barrelY)!
          if (cycleProg < 0.28) {
            const t = cycleProg / 0.28;
            const ease = t * t * (3 - 2 * t);
            dartVisible = false;
            _reloadHandPos.set(
              THREE.MathUtils.lerp(0.02, 0.18, ease),
              THREE.MathUtils.lerp(-0.08, -0.29, ease),
              THREE.MathUtils.lerp(-0.05, 0.18, ease),
            );
            _reloadHandRot.set(0.55, -0.32, 0.55);
          } else if (cycleProg < 0.58) {
            const t = (cycleProg - 0.28) / 0.3;
            const easeOut = 1 - Math.pow(1 - t, 2);
            dartVisible = true;
            dartX = THREE.MathUtils.lerp(barrelX + 0.14, barrelX, easeOut);
            dartY = THREE.MathUtils.lerp(-0.22, barrelY, easeOut);
            dartZ = THREE.MathUtils.lerp(0.24, 0.105, easeOut);
            dartRotY = THREE.MathUtils.lerp(-0.46, 0, easeOut);
            _reloadHandPos.set(dartX + 0.022, dartY - 0.012, Math.max(0.022, dartZ + 0.032));
            _reloadHandRot.set(0.32, -0.52 + dartRotY * 0.6, 0.42);
          } else {
            const t = Math.min(1, (cycleProg - 0.58) / 0.4);
            const smooth = t * t * (3 - 2 * t);
            dartVisible = true;
            dartX = barrelX;
            dartY = barrelY;
            dartZ = THREE.MathUtils.lerp(0.105, -0.048, smooth);
            dartRotY = 0;
            _reloadHandPos.set(dartX + 0.022, dartY - 0.012, Math.max(0.022, dartZ + 0.032));
            _reloadHandRot.set(0.32, -0.52, 0.42);
          }
        }
      } else {
        _reloadHandPos.set(barrelX + 0.04, barrelY - 0.04, 0.08);
        _reloadHandRot.set(0.32, -0.45, 0.35);
      }

      this.reloadDartMesh.visible = dartVisible;
      this.reloadDartMesh.position.set(dartX, dartY, dartZ);
      this.reloadDartMesh.rotation.set(dartRotX, dartRotY, cycleProg * 0.45);
      this.hands.applyReloadPose(reloadEase, reloadEase, _reloadHandPos, _reloadHandRot);

      if (progress >= 1) {
        // Commit any final dart not yet committed during the last cycle
        const remaining = Math.max(0, this.reloadDartsTarget - this.reloadCommittedCount);
        if (remaining > 0) {
          const actuallyLoaded = this.consumeDartsForReload(remaining);
          active.loadedDarts = Math.min(spec.capacity, active.loadedDarts + actuallyLoaded);
          updateWeaponChamberVisuals(
            this.currentWeaponGroup,
            active.loadedDarts,
            spec.capacity,
            this.doubleBarrelIndex,
          );
        }
        this.reloadCommittedCount = 0;
        this.reloadDartMesh.visible = false;
        this.hands.resetToRestPose();
        const wantAim = !this.isSliding && (this.rightMouseDown || this.aimToggle);
        this.posture = wantAim ? 'aiming' : 'idle';
        this.emitHud();
      }
    } else if (this.posture === 'refilling_holder') {
      // Holding [R]: continuously load darts from personal bag one-by-one into vertical Porta-Dardos or horizontal Tambor!
      const canContinue =
        this.reloadKeyDown &&
        active.ammoHolder !== 'none' &&
        active.holderDarts < holderSpec.capacity &&
        this.reserveDarts > 0;

      if (!canContinue) {
        this.posture = 'idle';
        this.reloadDartMesh.visible = false;
        this.hands.resetToRestPose();
        this.emitHud();
      } else {
        holderRefillEase = 1;
        this.holderRefillTimer += dt;
        const t = Math.min(1, this.holderRefillTimer / Math.max(0.15, this.holderRefillDuration));

        if (!this.holderRefillSoundPlayed && t >= 0.62) {
          this.holderRefillSoundPlayed = true;
          this.sound.playReloadInsert();
        }

        const isQuiver = active.ammoHolder === 'quiver';
        const targetX = spec.isDoubleBarrel ? (isQuiver ? -0.045 : -0.056) : isQuiver ? -0.034 : -0.044;
        const targetZ = -0.235;

        let dx = targetX;
        let dy = 0;
        let dz = targetZ;
        let drx = 0;
        let dry = 0;

        if (t < 0.45) {
          // Bring dart up from personal bag below toward the left-side holder
          const lt = t / 0.45;
          const ease = 1 - Math.pow(1 - lt, 2);
          dx = THREE.MathUtils.lerp(0.12, targetX, ease);
          dy = THREE.MathUtils.lerp(-0.22, isQuiver ? 0.088 : -0.008, ease);
          dz = THREE.MathUtils.lerp(0.06, isQuiver ? targetZ : targetZ + 0.085, ease);
          drx = isQuiver ? THREE.MathUtils.lerp(0, -Math.PI / 2, ease) : 0;
          dry = THREE.MathUtils.lerp(-0.4, 0, ease);
        } else {
          // Slot dart firmly INTO the vertical PVC ring (downward) or horizontal drum chamber (forward)!
          const st = (t - 0.45) / 0.55;
          const smooth = st * st * (3 - 2 * st);
          dx = targetX;
          dy = isQuiver ? THREE.MathUtils.lerp(0.088, 0.006, smooth) : -0.008;
          dz = isQuiver ? targetZ : THREE.MathUtils.lerp(targetZ + 0.085, targetZ - 0.012, smooth);
          drx = isQuiver ? -Math.PI / 2 : 0;
        }

        this.reloadDartMesh.visible = true;
        this.reloadDartMesh.position.set(dx, dy, dz);
        this.reloadDartMesh.rotation.set(drx, dry, 0);

        _reloadHandPos.set(dx + 0.025, dy + (isQuiver ? 0.035 : -0.015), dz + (isQuiver ? 0.012 : 0.042));
        _reloadHandRot.set(0.28, -0.45, 0.36);
        this.hands.applyReloadPose(0.85, 1.0, _reloadHandPos, _reloadHandRot);

        if (t >= 1) {
          this.reserveDarts = Math.max(0, this.reserveDarts - 1);
          active.holderDarts = Math.min(holderSpec.capacity, active.holderDarts + 1);
          this.rebuildEquippedWeaponMesh();
          this.holderRefillTimer = 0;
          const holderBoostMult =
      this.hasBoost('combat') && this.hasBoost('brown_capy')
        ? 0.55
        : this.hasBoost('combat') || this.hasBoost('brown_capy')
          ? 0.7
          : 1.0;
    this.holderRefillDuration = 0.52 * holderBoostMult;
          this.holderRefillSoundPlayed = false;

          if (active.holderDarts >= holderSpec.capacity || this.reserveDarts <= 0) {
            this.posture = 'idle';
            this.reloadDartMesh.visible = false;
            this.hands.resetToRestPose();
            this.showToast(
              `${holderSpec.shortName} abastecido (${active.holderDarts}/${holderSpec.capacity})!`,
              'gold',
            );
          }
          this.emitHud();
        }
      }
    } else if (this.posture === 'attaching') {
      this.reloadDartMesh.visible = false;
      this.attachAnimTimer += dt;
      const p = Math.min(1, this.attachAnimTimer / Math.max(0.1, this.attachAnimDuration));

      if (this.attachAnimKind === 'quiver' || this.attachAnimKind === 'drum' || this.attachAnimKind === 'belt') {
        // Phase 1 (0.00..0.30): Left hand picks up the Quiver/Drum and holds it up to look at it
        // Phase 2 (0.30..0.64): Starts moving slowly toward barrel, then ACCELERATES (u^3) until snapping on!
        // Phase 3 (0.64..1.00): Snap sound + sparks + swap mesh -> brief quick-inspect tilt of the new attachment!
        const lookEndT = 0.30;
        const snapT = 0.64;

        if (p < lookEndT) {
          const u = p / lookEndT;
          const liftEase = u < 0.65 ? Math.sin((u / 0.65) * (Math.PI / 2)) : 1;
          const inspectWobble = u >= 0.55 ? Math.sin(((u - 0.55) / 0.45) * Math.PI) * 0.22 : 0;
          const lx = THREE.MathUtils.lerp(-0.28, -0.175, liftEase);
          const ly = THREE.MathUtils.lerp(-0.26, -0.045, liftEase);
          const lz = THREE.MathUtils.lerp(-0.06, -0.155, liftEase);
          if (this.attachAnimPropMesh) {
            this.attachAnimPropMesh.visible = true;
            this.attachAnimPropMesh.position.set(lx, ly, lz);
            this.attachAnimPropMesh.rotation.set(0.18, -0.45 + inspectWobble, 0.16);
          }
          _reloadHandPos.set(lx - 0.018, ly - 0.018, lz + 0.024);
          _reloadHandRot.set(0.24, 0.42, 0.62);
          this.hands.applyLeftHandTarget(Math.min(1, liftEase * 1.25), _reloadHandPos, _reloadHandRot);
        } else if (p < snapT) {
          // Slow start -> sharp acceleration (u^3) right into the barrel mount!
          const u = (p - lookEndT) / (snapT - lookEndT);
          const accel = u * u * u;
          const lx = THREE.MathUtils.lerp(-0.175, -0.052, accel);
          const ly = THREE.MathUtils.lerp(-0.045, -0.008, accel);
          const lz = THREE.MathUtils.lerp(-0.155, -0.19, accel);
          if (this.attachAnimPropMesh) {
            this.attachAnimPropMesh.visible = true;
            this.attachAnimPropMesh.position.set(lx, ly, lz);
            this.attachAnimPropMesh.rotation.set(
              THREE.MathUtils.lerp(0.18, 0, accel),
              THREE.MathUtils.lerp(-0.45, 0, accel),
              THREE.MathUtils.lerp(0.16, 0, accel),
            );
          }
          _reloadHandPos.set(lx - 0.015, ly - 0.015, lz + 0.02);
          _reloadHandRot.set(0.22, 0.35, 0.65);
          this.hands.applyLeftHandTarget(1, _reloadHandPos, _reloadHandRot);
        } else {
          if (!this.attachAnimSwapped) {
            this.attachAnimSwapped = true;
            this.attachAnimHideAmmoHolder = false;
            if (this.attachAnimPropMesh) {
              this.weaponPivot.remove(this.attachAnimPropMesh);
              this.attachAnimPropMesh = null;
            }
            this.rebuildEquippedWeaponMesh();
            this.sound.playAttachmentSnap();
            this.recoilKick = Math.min(1, this.recoilKick + 0.24);
            this.spawnAttachmentSparks(new THREE.Vector3(-0.042, 0.0, -0.19));
          }
          // Return left hand swiftly to grip while weapon performs quick inspection glance (0.64..1.00)
          const backU = Math.min(1, (p - snapT) / 0.16);
          const easeBack = 1 - backU * backU * (3 - 2 * backU);
          _reloadHandPos.set(-0.065, -0.015, -0.17);
          _reloadHandRot.set(0.18, 0.28, 0.55);
          this.hands.applyLeftHandTarget(easeBack, _reloadHandPos, _reloadHandRot);
        }
      } else if (this.attachAnimKind === 'mouthpiece') {
        // Left hand stays on the weapon in its exact current grip (leftSupportT = 0)!
        // If replacing an existing mouthpiece: Phase 0 pulls the old one off swiftly & hides it!
        // Then Right hand brings the new mouthpiece, screws it on with sound, and weapon does a quick inspect glance!
        const removeEndT = this.attachAnimHadOldMouthpiece ? 0.22 : 0;
        const approachEndT = removeEndT + 0.20;
        const screwEndT = removeEndT + 0.54;

        if (this.attachAnimHadOldMouthpiece && p < removeEndT) {
          const u = p / removeEndT;
          if (!this.attachAnimOldRemoved && u >= 0.35) {
            this.attachAnimOldRemoved = true;
            this.attachAnimHideMouthpiece = true;
            this.rebuildEquippedWeaponMesh();
            this.sound.playAimShift();
          }
          const pullU = Math.max(0, (u - 0.35) / 0.65);
          const pullEase = pullU * pullU;
          const ox = THREE.MathUtils.lerp(0.0, 0.14, pullEase);
          const oy = THREE.MathUtils.lerp(0.0, -0.16, pullEase);
          const oz = THREE.MathUtils.lerp(0.015, 0.14, pullEase);
          if (this.attachAnimOldPropMesh) {
            this.attachAnimOldPropMesh.visible = this.attachAnimOldRemoved;
            this.attachAnimOldPropMesh.position.set(ox, oy, oz);
            this.attachAnimOldPropMesh.rotation.set(0, 0, -pullEase * 1.4);
          }
          if (this.attachAnimPropMesh) this.attachAnimPropMesh.visible = false;
          _reloadHandPos.set(ox + 0.025, oy - 0.012, oz + 0.025);
          _reloadHandRot.set(0.28, -0.45, 0.35);
          this.hands.applyReloadPose(0, Math.min(1, u * 3.0), _reloadHandPos, _reloadHandRot);
        } else if (p < approachEndT) {
          if (this.attachAnimOldPropMesh) {
            this.weaponPivot.remove(this.attachAnimOldPropMesh);
            this.attachAnimOldPropMesh = null;
          }
          // Step 1: Bring mouthpiece all the way up until it TOUCHES/SEATS onto the back of the weapon
          const u = (p - removeEndT) / Math.max(0.01, approachEndT - removeEndT);
          const ease = u * u * (3 - 2 * u);
          const mx = THREE.MathUtils.lerp(0.14, 0.0, ease);
          const my = THREE.MathUtils.lerp(-0.15, 0.0, ease);
          const mz = THREE.MathUtils.lerp(0.13, 0.018, ease);
          if (this.attachAnimPropMesh) {
            this.attachAnimPropMesh.visible = true;
            this.attachAnimPropMesh.position.set(mx, my, mz);
            this.attachAnimPropMesh.rotation.set(0, 0, 0);
          }
          _reloadHandPos.set(mx + 0.025, my - 0.015, mz + 0.024);
          _reloadHandRot.set(0.28, -0.45, 0.35);
          this.hands.applyReloadPose(
            0,
            this.attachAnimHadOldMouthpiece ? 1 : ease,
            _reloadHandPos,
            _reloadHandRot,
          );
        } else if (p < screwEndT) {
          // Step 2: Now seated against the barrel -> twist/screw ("enroscar") it firmly in place!
          if (!this.attachAnimSoundPlayed) {
            this.attachAnimSoundPlayed = true;
            this.sound.playMouthpieceScrew();
          }
          const screwU = (p - approachEndT) / Math.max(0.01, screwEndT - approachEndT);
          const mz = THREE.MathUtils.lerp(0.018, 0.004, screwU);
          const twistAngle = screwU * Math.PI * 4.0;
          const handWristTwist = Math.sin(screwU * Math.PI * 4) * 0.56;
          if (this.attachAnimPropMesh) {
            this.attachAnimPropMesh.visible = true;
            this.attachAnimPropMesh.position.set(0, 0, mz);
            this.attachAnimPropMesh.rotation.set(0, 0, twistAngle);
          }
          _reloadHandPos.set(0.024, -0.012, mz + 0.024);
          _reloadHandRot.set(0.26, -0.48, 0.35 + handWristTwist);
          this.hands.applyReloadPose(0, 1, _reloadHandPos, _reloadHandRot);
        } else {
          if (!this.attachAnimSwapped) {
            this.attachAnimSwapped = true;
            this.attachAnimHideMouthpiece = false;
            if (this.attachAnimPropMesh) {
              this.weaponPivot.remove(this.attachAnimPropMesh);
              this.attachAnimPropMesh = null;
            }
            this.rebuildEquippedWeaponMesh();
            this.recoilKick = Math.min(1, this.recoilKick + 0.12);
          }
          const retU = Math.min(1, (p - screwEndT) / 0.14);
          const easeRet = 1 - retU * retU * (3 - 2 * retU);
          _reloadHandPos.set(0.024, -0.012, 0.035);
          _reloadHandRot.set(0.26, -0.48, 0.35);
          this.hands.applyReloadPose(0, easeRet, _reloadHandPos, _reloadHandRot);
        }
      }

      if (p >= 1) {
        this.clearAttachAnimation(true);
      }
    } else if (this.posture === 'quick_firing') {
      this.reloadDartMesh.visible = false;
      this.hands.resetToRestPose();
      this.quickFireTimer += dt;
      if (this.quickFireTimer < this.quickFireRaiseDuration) {
        const u = this.quickFireTimer / Math.max(0.01, this.quickFireRaiseDuration);
        const ease = u * u * (3 - 2 * u);
        this.aimProgress = ease * 0.72;
      } else {
        if (!this.quickFireFired) {
          this.quickFireFired = true;
          this.executeDartShot(true);
        }
        const downDur = Math.max(0.01, this.quickFireTotalDuration - this.quickFireRaiseDuration);
        const u = Math.min(1, (this.quickFireTimer - this.quickFireRaiseDuration) / downDur);
        const ease = 1 - u * u * (3 - 2 * u);
        this.aimProgress = ease * 0.72;
      }
      if (this.quickFireTimer >= this.quickFireTotalDuration) {
        this.posture = 'idle';
        this.quickFireTimer = 0;
        this.quickFireFired = false;
        this.aimProgress = 0;
      }
    } else if (this.posture === 'consuming') {
      this.reloadDartMesh.visible = false;
      this.aimProgress = THREE.MathUtils.damp(this.aimProgress, 0, 12, dt);
      this.consumeTimer += dt;
      const p = Math.min(1, this.consumeTimer / Math.max(0.1, this.consumeDuration));

      const isDrink = this.consumeKind === 'brown_capy';
      const raiseEnd = isDrink ? 0.2 : 0.24;
      const lowerStart = isDrink ? 0.82 : 0.78;
      let reach = 1;
      if (p < raiseEnd) {
        const u = p / raiseEnd;
        reach = u * u * (3 - 2 * u);
      } else if (p > lowerStart) {
        const u = (p - lowerStart) / (1 - lowerStart);
        reach = 1 - u * u * (3 - 2 * u);
      }

      if (this.consumePropMesh) {
        if (isDrink) {
          const drinkU =
            p > raiseEnd && p < lowerStart
              ? (p - raiseEnd) / Math.max(0.01, lowerStart - raiseEnd)
              : p >= lowerStart
                ? 1
                : 0;
          const sipRamp =
            p > raiseEnd && p < lowerStart
              ? Math.sin(Math.min(1, drinkU * 1.35) * (Math.PI / 2))
              : 0;
          const gulpBob =
            p > raiseEnd && p < lowerStart ? Math.sin(drinkU * Math.PI * 6) * 0.012 : 0;
          // Position clearly on the LEFT side of the screen (weaponPivot sits at x=+0.245, rotY=+0.28)
          const holdX = -0.44 + sipRamp * 0.09;
          const holdY = 0.035 + sipRamp * 0.055 + gulpBob;
          const holdZ = -0.22 + sipRamp * 0.045;
          const lx = THREE.MathUtils.lerp(-0.56, holdX, reach);
          const ly = THREE.MathUtils.lerp(-0.30, holdY, reach);
          const lz = THREE.MathUtils.lerp(-0.02, holdZ, reach);
          _reloadHandPos.set(lx, ly, lz);
          // Natural left-hand upright grip matching reference (forearm entering from lower-left, top rim visible)
          _reloadHandRot.set(
            0.26 + sipRamp * 0.44,
            0.38 - sipRamp * 0.12,
            -0.18 - sipRamp * 0.24,
          );
          this.hands.applyLeftHandTarget(reach, _reloadHandPos, _reloadHandRot, 'grip_can');
        } else {
          const eatU =
            p > raiseEnd && p < lowerStart
              ? (p - raiseEnd) / Math.max(0.01, lowerStart - raiseEnd)
              : 0;
          const bitePulse =
            p > raiseEnd && p < lowerStart ? Math.abs(Math.sin(eatU * Math.PI * 2)) : 0;
          const holdX = -0.43 + bitePulse * 0.085;
          const holdY = 0.03 + bitePulse * 0.055;
          const holdZ = -0.22 + bitePulse * 0.05;
          const lx = THREE.MathUtils.lerp(-0.56, holdX, reach);
          const ly = THREE.MathUtils.lerp(-0.30, holdY, reach);
          const lz = THREE.MathUtils.lerp(-0.02, holdZ, reach);
          _reloadHandPos.set(lx, ly, lz);
          _reloadHandRot.set(
            0.22 + bitePulse * 0.28,
            0.42 - bitePulse * 0.1,
            -0.14 - bitePulse * 0.18,
          );
          this.hands.applyLeftHandTarget(reach, _reloadHandPos, _reloadHandRot, 'grip_can');
        }
      }

      if (p >= 1) {
        const finishedKind = this.consumeKind;
        this.clearConsumeAnimation();
        if (finishedKind === 'brown_capy') {
          this.brownCapyCount = Math.max(0, this.brownCapyCount - 1);
          this.grantBoost('brown_capy');
        } else if (finishedKind === 'pobrickers') {
          this.pobrickersCount = Math.max(0, this.pobrickersCount - 1);
          this.grantBoost('pobrickers');
          this.sound.playHealthHeal();
        }
        this.emitHud();
      }
    } else if (this.posture === 'inspecting') {
      this.reloadDartMesh.visible = false;
      this.inspectTimer += dt;
      if (this.inspectStages.length > 0) {
        this.inspectStageTimer += dt;
        while (
          this.inspectStageIndex < this.inspectStages.length &&
          this.inspectStageTimer >= this.inspectStages[this.inspectStageIndex].duration
        ) {
          this.inspectStageTimer -= this.inspectStages[this.inspectStageIndex].duration;
          this.finishCurrentInspectStage();
          this.inspectStageIndex += 1;
        }
      }
      if (
        this.inspectTimer >= this.inspectDuration ||
        (this.inspectStages.length > 0 && this.inspectStageIndex >= this.inspectStages.length)
      ) {
        this.clearInspectAnimation(true);
      } else {
        this.hands.resetToRestPose();
      }
    } else {
      this.reloadDartMesh.visible = false;
      const slideHandBlend = this.slideProgress * Math.max(0, 1 - this.aimProgress * 1.45);
      if (slideHandBlend > 0.005) {
        // Right hand stays fixed on weapon; left hand releases weapon EXCEPT on Sniper or when aiming during slide!
        this.hands.applySlidePose(slideHandBlend, spec.hasScope);
      } else {
        this.hands.resetToRestPose();
      }
      // Allow aiming during slide (with reduced ADS speed below!)
      const wantAim = this.rightMouseDown || this.aimToggle || this.gpAimHeld;
      this.posture = wantAim ? 'aiming' : 'idle';
    }

    // Accessibility: Auto-Reload when chamber is empty and ammo is available
    if (
      this.settings.autoReload &&
      this.phase === 'playing' &&
      this.posture === 'idle' &&
      this.weaponSwapTimer <= 0 &&
      active.loadedDarts === 0 &&
      this.getActiveAvailableReloadDarts() > 0
    ) {
      this.tryStartReload();
    }

    const combatBoostAdsMult = this.hasBoost('combat') ? 1.35 : 1.0;
    // Reduced aim-down-sights speed while sliding (-55%)
    const slideAimMult = this.isSliding ? 0.45 : 1.0;
    const effectiveAimSpeed = spec.aimSpeed * holderSpec.aimSpeedMult * combatBoostAdsMult * slideAimMult;
    const targetAim = this.posture === 'aiming' ? 1 : 0;
    this.aimProgress = THREE.MathUtils.damp(this.aimProgress, targetAim, effectiveAimSpeed, dt);

    // Smooth FOV zoom transition (with dynamic sprint, slide & sniper optical kick!)
    const motionFovBonus = Math.max(this.isSprinting ? 4.5 : 0, this.slideProgress * 8.0);
    const sniperKickFov = spec.hasScope ? this.sniperKick * 3.8 : 0;
    const targetFov = THREE.MathUtils.lerp(75 + motionFovBonus, spec.aimFov + sniperKickFov, this.aimProgress);
    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 16, dt);

    const idleX = 0.245;
    const idleY = -0.225;
    const idleZ = -0.14;
    const idleRotX = -0.14;
    const idleRotY = 0.28;
    const idleRotZ = -0.14;

    // Weapon Sight ("Mira da Arma" / Iron Sights): keep rear breech safely in front of camera near-plane and angle front sight toward center
    const useIronSights = this.settings.aimStyle === 'weapon_sight' && !spec.hasScope;
    const aimX = 0.0;
    const aimY = spec.hasScope
      ? -0.068
      : useIronSights
        ? spec.isFiveBarrel
          ? -0.065
          : spec.isDoubleBarrel
            ? -0.044
            : -0.038
        : -0.056;
    const aimZ = spec.hasScope ? -0.042 : useIronSights ? -0.095 : -0.02;
    const aimRotX = useIronSights ? (spec.hasFrontSight ? 0.022 : 0.026) : 0;

    let px = THREE.MathUtils.lerp(idleX, aimX, this.aimProgress);
    let py = THREE.MathUtils.lerp(idleY, aimY, this.aimProgress);
    let pz = THREE.MathUtils.lerp(idleZ, aimZ, this.aimProgress);
    let rx = THREE.MathUtils.lerp(idleRotX, aimRotX, this.aimProgress);
    let ry = THREE.MathUtils.lerp(idleRotY, 0, this.aimProgress);
    let rz = THREE.MathUtils.lerp(idleRotZ, 0, this.aimProgress);

    if (this.slideProgress > 0.001 && reloadEase < 0.01 && holderRefillEase < 0.01) {
      const sp = this.slideProgress * (1 - this.aimProgress);
      // Pull weapon slightly back/down/right & tilt diagonally while sliding
      px += 0.068 * sp;
      py -= 0.065 * sp;
      pz += 0.048 * sp;
      rx -= 0.16 * sp;
      ry += (spec.hasScope ? 0.24 : 0.36) * sp;
      rz -= (spec.hasScope ? 0.28 : 0.44) * sp;
    }

    // Parkour vault: right hand keeps holding weapon tilted to the right while left palm ('open_flat') plants on the wall/window sill!
    if (this.isVaulting && reloadEase < 0.01 && holderRefillEase < 0.01) {
      const vp = Math.sin(this.vaultProgress * Math.PI);
      px += 0.095 * vp;
      py -= 0.072 * vp;
      pz += 0.036 * vp;
      rx -= 0.15 * vp;
      ry += 0.24 * vp;
      rz -= 0.32 * vp;
      this.hands.applyLeftHandTarget(vp, this.vaultHandPos, this.vaultHandRot, 'open_flat');
    }

    if (reloadEase > 0.001) {
      px = THREE.MathUtils.lerp(px, -0.055, reloadEase);
      py = THREE.MathUtils.lerp(py, -0.105, reloadEase);
      pz = THREE.MathUtils.lerp(pz, -0.44, reloadEase);
      rx = THREE.MathUtils.lerp(rx, 0.22, reloadEase);
      ry = THREE.MathUtils.lerp(ry, 0.68, reloadEase);
      rz = THREE.MathUtils.lerp(rz, -0.14, reloadEase);
    } else if (holderRefillEase > 0.001) {
      // Angle weapon to clearly display left-side vertical Porta-Dardos or horizontal Tambor while refilling!
      px = THREE.MathUtils.lerp(px, 0.08, holderRefillEase);
      py = THREE.MathUtils.lerp(py, -0.125, holderRefillEase);
      pz = THREE.MathUtils.lerp(pz, -0.32, holderRefillEase);
      rx = THREE.MathUtils.lerp(rx, 0.16, holderRefillEase);
      ry = THREE.MathUtils.lerp(ry, 0.62, holderRefillEase);
      rz = THREE.MathUtils.lerp(rz, -0.26, holderRefillEase);
    } else if (this.posture === 'attaching') {
      const p = Math.min(1, this.attachAnimTimer / Math.max(0.1, this.attachAnimDuration));
      const inOut = p < 0.12 ? p / 0.12 : p > 0.88 ? (1 - p) / 0.12 : 1;
      const ease = inOut * inOut * (3 - 2 * inOut);
      if (this.attachAnimKind === 'mouthpiece') {
        const inspectStart = this.attachAnimHadOldMouthpiece ? 0.76 : 0.74;
        const inspWave =
          p > inspectStart
            ? Math.sin(((p - inspectStart) / (1 - inspectStart)) * Math.PI)
            : 0;
        px = THREE.MathUtils.lerp(px, 0.03 + inspWave * 0.04, ease);
        py = THREE.MathUtils.lerp(py, -0.145 + inspWave * 0.025, ease);
        pz = THREE.MathUtils.lerp(pz, -0.34, ease);
        rx = THREE.MathUtils.lerp(rx, 0.16 + inspWave * 0.08, ease);
        ry = THREE.MathUtils.lerp(ry, 0.62 + inspWave * 0.28, ease);
        rz = THREE.MathUtils.lerp(rz, -0.16 - inspWave * 0.18, ease);
      } else {
        const inspWave = p > 0.64 ? Math.sin(((p - 0.64) / 0.36) * Math.PI) : 0;
        px = THREE.MathUtils.lerp(px, 0.11 - inspWave * 0.035, ease);
        py = THREE.MathUtils.lerp(py, -0.155 + inspWave * 0.03, ease);
        pz = THREE.MathUtils.lerp(pz, -0.28 + inspWave * 0.03, ease);
        rx = THREE.MathUtils.lerp(rx, 0.12 + inspWave * 0.1, ease);
        ry = THREE.MathUtils.lerp(ry, 0.52 + inspWave * 0.38, ease);
        rz = THREE.MathUtils.lerp(rz, -0.22 - inspWave * 0.24, ease);
      }
    } else if (this.posture === 'consuming') {
      const p = Math.min(1, this.consumeTimer / Math.max(0.1, this.consumeDuration));
      const inOut = p < 0.16 ? p / 0.16 : p > 0.84 ? (1 - p) / 0.16 : 1;
      const ease = inOut * inOut * (3 - 2 * inOut);
      // Shift weapon slightly right & down so the left-hand consumable has clean visual separation
      px = THREE.MathUtils.lerp(px, 0.29, ease);
      py = THREE.MathUtils.lerp(py, -0.265, ease);
      pz = THREE.MathUtils.lerp(pz, -0.15, ease);
      rx = THREE.MathUtils.lerp(rx, -0.16, ease);
      ry = THREE.MathUtils.lerp(ry, 0.18, ease);
      rz = THREE.MathUtils.lerp(rz, -0.22, ease);
    } else if (this.posture === 'inspecting') {
      if (this.inspectStages.length === 0) {
        // Sem acessórios: mantém exatamente a animação de inspeção original
        const p = Math.min(1, this.inspectTimer / Math.max(0.1, this.inspectDuration));
        const inOut = p < 0.14 ? p / 0.14 : p > 0.86 ? (1 - p) / 0.14 : 1;
        const ease = inOut * inOut * (3 - 2 * inOut);

        if (active.level <= 2) {
          // Basic PVC blowgun (Lv.1-2): brief casual tilt & look over the pipe
          px = THREE.MathUtils.lerp(px, 0.08, ease);
          py = THREE.MathUtils.lerp(py, -0.155, ease);
          pz = THREE.MathUtils.lerp(pz, -0.22, ease);
          rx = THREE.MathUtils.lerp(rx, 0.14, ease);
          ry = THREE.MathUtils.lerp(ry, 0.72 + Math.sin(p * Math.PI) * 0.18, ease);
          rz = THREE.MathUtils.lerp(rz, -0.26, ease);
        } else if (active.level <= 5 || active.level === 7) {
          // Advanced, Double-Barrel & 5-Barrel Cluster (Lv.3-5, Lv.7): inspect BOTH left & right sides
          const sideWave = Math.sin(p * Math.PI * 2);
          px = THREE.MathUtils.lerp(px, 0.04 + sideWave * 0.055, ease);
          py = THREE.MathUtils.lerp(py, -0.14, ease);
          pz = THREE.MathUtils.lerp(pz, -0.26, ease);
          rx = THREE.MathUtils.lerp(rx, 0.12 + Math.abs(sideWave) * 0.08, ease);
          ry = THREE.MathUtils.lerp(ry, 0.25 + sideWave * 0.78, ease);
          rz = THREE.MathUtils.lerp(rz, -sideWave * 0.34, ease);
        } else {
          // Sniper (Lv.6 — 70cm + Scope): slow appreciative pan across the ENTIRE length on one side!
          const panU = THREE.MathUtils.clamp((p - 0.14) / 0.72, 0, 1);
          const panSmooth = panU * panU * (3 - 2 * panU);
          px = THREE.MathUtils.lerp(px, THREE.MathUtils.lerp(-0.14, 0.34, panSmooth), ease);
          py = THREE.MathUtils.lerp(py, -0.145, ease);
          pz = THREE.MathUtils.lerp(pz, -0.32, ease);
          rx = THREE.MathUtils.lerp(rx, 0.08, ease);
          ry = THREE.MathUtils.lerp(ry, 1.18, ease);
          rz = THREE.MathUtils.lerp(rz, -0.12, ease);
        }
      } else {
        // Inspeção com acessórios: breve olhada na arma -> tambor/porta-dardos (mão esq + holo esq) -> bocal (mão dir + holo dir)
        const stage = this.inspectStages[Math.min(this.inspectStageIndex, this.inspectStages.length - 1)];
        const st = Math.max(0, this.inspectStageTimer);
        const overallIn = Math.min(1, this.inspectTimer / 0.22);
        const overallOut = Math.min(1, Math.max(0, this.inspectDuration - this.inspectTimer) / 0.24);
        const overallRaw = Math.min(overallIn, overallOut);
        const overallEase = overallRaw * overallRaw * (3 - 2 * overallRaw);

        if (stage.kind === 'weapon') {
          if (this.inspectHoloGroup) this.inspectHoloGroup.visible = false;
          const u = Math.min(1, st / Math.max(0.1, stage.duration));
          if (active.level === 6) {
            const panSmooth = u * u * (3 - 2 * u);
            px = THREE.MathUtils.lerp(px, THREE.MathUtils.lerp(-0.08, 0.22, panSmooth), overallEase);
            py = THREE.MathUtils.lerp(py, -0.145, overallEase);
            pz = THREE.MathUtils.lerp(pz, -0.30, overallEase);
            rx = THREE.MathUtils.lerp(rx, 0.09, overallEase);
            ry = THREE.MathUtils.lerp(ry, 0.96, overallEase);
            rz = THREE.MathUtils.lerp(rz, -0.14, overallEase);
          } else {
            const glance = Math.sin(u * Math.PI);
            px = THREE.MathUtils.lerp(px, 0.06 + glance * 0.03, overallEase);
            py = THREE.MathUtils.lerp(py, -0.145, overallEase);
            pz = THREE.MathUtils.lerp(pz, -0.24, overallEase);
            rx = THREE.MathUtils.lerp(rx, 0.14 + glance * 0.05, overallEase);
            ry = THREE.MathUtils.lerp(ry, 0.56 + glance * 0.24, overallEase);
            rz = THREE.MathUtils.lerp(rz, -0.22 - glance * 0.06, overallEase);
          }
        } else if (stage.kind === 'holder') {
          // Desloca a arma suavemente para a direita para dar destaque à mão esquerda + holograma esquerdo
          const stageIn = Math.min(1, st / 0.22);
          const stageInEase = stageIn * stageIn * (3 - 2 * stageIn);
          const poseBlend = overallEase * (0.45 + 0.55 * stageInEase);
          px = THREE.MathUtils.lerp(px, 0.135, poseBlend);
          py = THREE.MathUtils.lerp(py, -0.175, poseBlend);
          pz = THREE.MathUtils.lerp(pz, -0.26, poseBlend);
          rx = THREE.MathUtils.lerp(rx, 0.10, poseBlend);
          ry = THREE.MathUtils.lerp(ry, 0.44, poseBlend);
          rz = THREE.MathUtils.lerp(rz, -0.18, poseBlend);

          const isBelt = active.ammoHolder === 'belt';
          const detachEnd = 0.35;
          const inspectEnd = detachEnd + 2.3; // 2,3 segundos exatos inspecionando o tambor/porta-dardos/cinturão
          const mountX = spec.isDoubleBarrel ? -0.058 : -0.048;
          const mountY = isBelt ? -0.006 : -0.008;
          const mountZ = isBelt ? -0.235 : -0.19;
          const holdX = isBelt ? -0.175 : -0.185;
          const holdY = isBelt ? 0.038 : -0.02;
          const holdZ = isBelt ? -0.2 : -0.175;

          const animateInspectBeltLinks = (wavePhase: number, ampZ: number, ampX: number, dragZ: number) => {
            const links = this.inspectPropMesh?.userData?.beltLinks as THREE.Group[] | undefined;
            if (!links || links.length === 0) return;
            for (let i = 0; i < links.length; i++) {
              const link = links[i];
              const baseZ = (link.userData.baseRotZ as number) ?? 0;
              const lag = i * 0.42;
              const depth = 0.28 + (i / links.length) * 0.92;
              link.rotation.z = baseZ + Math.sin(wavePhase - lag) * ampZ * depth + dragZ * depth;
              link.rotation.x = Math.cos(wavePhase * 0.85 - lag) * ampX * depth;
            }
          };

          if (st < detachEnd) {
            const u = st / detachEnd;
            if (!this.inspectStageDetached && u >= 0.34) {
              this.inspectStageDetached = true;
              this.inspectHideAmmoHolder = true;
              this.rebuildEquippedWeaponMesh();
              this.sound.playAimShift();
              const prop = isBelt
                ? createBeltHolderMesh(this.weaponMats, active.holderDarts, true)
                : active.ammoHolder === 'drum'
                  ? createDrumHolderMesh(this.weaponMats, active.holderDarts)
                  : createQuiverMesh(this.weaponMats, active.holderDarts);
              prop.scale.setScalar(isBelt ? 1.08 : 1.22);
              prop.traverse((o) => {
                if (o instanceof THREE.Mesh) o.castShadow = false;
              });
              this.inspectPropMesh = prop;
              this.weaponPivot.add(prop);
            }
            const pullU = THREE.MathUtils.clamp((u - 0.34) / 0.66, 0, 1);
            const pullEase = pullU * pullU * (3 - 2 * pullU);
            const lx = THREE.MathUtils.lerp(mountX, holdX, pullEase);
            const ly = THREE.MathUtils.lerp(mountY, holdY, pullEase);
            const lz = THREE.MathUtils.lerp(mountZ, holdZ, pullEase);
            if (this.inspectPropMesh) {
              this.inspectPropMesh.visible = true;
              this.inspectPropMesh.position.set(lx, ly, lz);
              if (isBelt) {
                this.inspectPropMesh.rotation.set(0.12 * pullEase, -0.42 * pullEase, 0.08 * pullEase);
                // Trailing inertia as the belt is pulled off the barrel
                const pullVel = Math.sin(pullU * Math.PI);
                animateInspectBeltLinks(pullU * Math.PI * 1.4, 0.035, 0.02, pullVel * 0.14);
              } else {
                this.inspectPropMesh.rotation.set(0.18 * pullEase, -0.35 * pullEase, 0.14 * pullEase);
              }
            }
            const reach = Math.min(1, u / 0.34);
            _reloadHandPos.set(lx - 0.018, ly - (isBelt ? 0.008 : 0.02), lz + 0.024);
            _reloadHandRot.set(0.24, 0.42, 0.62);
            this.hands.applyLeftHandTarget(reach, _reloadHandPos, _reloadHandRot);
            if (this.inspectHoloGroup) this.inspectHoloGroup.visible = false;
          } else if (st < inspectEnd) {
            const u = (st - detachEnd) / 2.3;
            if (isBelt) {
              // Balança o cinturão suavemente de um lado para o outro com onda articulada nos elos
              const env = Math.sin(u * Math.PI);
              const shakePhase = u * Math.PI * 4.0;
              const shake = Math.sin(shakePhase) * env;
              const bob = Math.sin(u * Math.PI * 4.0) * 0.006 * env;
              const lx = holdX + shake * 0.018;
              const ly = holdY + bob;
              const lz = holdZ + Math.sin(u * Math.PI) * 0.012;
              if (this.inspectPropMesh) {
                this.inspectPropMesh.visible = true;
                this.inspectPropMesh.position.set(lx, ly, lz);
                this.inspectPropMesh.rotation.set(
                  0.12 + Math.sin(u * Math.PI) * 0.08,
                  -0.42 + shake * 0.28,
                  0.08 + shake * 0.24,
                );
                animateInspectBeltLinks(shakePhase, 0.15 * env + 0.02, 0.06 * env + 0.01, -shake * 0.08);
              }
              _reloadHandPos.set(lx - 0.018, ly - 0.008, lz + 0.024);
              _reloadHandRot.set(
                0.24 + Math.sin(u * Math.PI) * 0.05,
                0.42 + shake * 0.18,
                0.62 + shake * 0.22,
              );
              this.hands.applyLeftHandTarget(1, _reloadHandPos, _reloadHandRot);
            } else {
              // Gira lentamente para um lado e para o outro durante 2,3 segundos
              const turn = Math.sin(u * Math.PI * 2);
              const bob = Math.sin(u * Math.PI * 2) * 0.005;
              const lx = holdX;
              const ly = holdY + bob;
              const lz = holdZ;
              if (this.inspectPropMesh) {
                this.inspectPropMesh.visible = true;
                this.inspectPropMesh.position.set(lx, ly, lz);
                this.inspectPropMesh.rotation.set(
                  0.18 + Math.sin(u * Math.PI) * 0.12,
                  -0.35 + turn * 0.72,
                  0.14 + turn * 0.14,
                );
              }
              _reloadHandPos.set(lx - 0.018, ly - 0.02, lz + 0.024);
              _reloadHandRot.set(
                0.24 + Math.sin(u * Math.PI) * 0.06,
                0.42 + turn * 0.24,
                0.62 + turn * 0.16,
              );
              this.hands.applyLeftHandTarget(1, _reloadHandPos, _reloadHandRot);
            }

            const holoFadeIn = Math.min(1, (st - detachEnd) / 0.22);
            const holoFadeOut = Math.min(1, (inspectEnd - st) / 0.22);
            const holoAlpha = Math.min(holoFadeIn, holoFadeOut);
            this.updateInspectHologram('left', active.ammoHolder, 0, holoAlpha);
          } else {
            if (this.inspectHoloGroup) this.inspectHoloGroup.visible = false;
            const u = Math.min(1, (st - inspectEnd) / Math.max(0.05, stage.duration - inspectEnd));
            if (u < 0.62) {
              const retU = u / 0.62;
              const accel = retU * retU * (3 - 2 * retU);
              const lx = THREE.MathUtils.lerp(holdX, mountX, accel);
              const ly = THREE.MathUtils.lerp(holdY, mountY, accel);
              const lz = THREE.MathUtils.lerp(holdZ, mountZ, accel);
              if (this.inspectPropMesh) {
                this.inspectPropMesh.visible = true;
                this.inspectPropMesh.position.set(lx, ly, lz);
                if (isBelt) {
                  this.inspectPropMesh.rotation.set(
                    THREE.MathUtils.lerp(0.12, 0, accel),
                    THREE.MathUtils.lerp(-0.42, 0, accel),
                    THREE.MathUtils.lerp(0.08, 0, accel),
                  );
                  const retVel = Math.sin(retU * Math.PI);
                  animateInspectBeltLinks(retU * Math.PI * 1.2, 0.03 * (1 - accel), 0.015 * (1 - accel), -retVel * 0.12);
                } else {
                  this.inspectPropMesh.rotation.set(
                    THREE.MathUtils.lerp(0.18, 0, accel),
                    THREE.MathUtils.lerp(-0.35, 0, accel),
                    THREE.MathUtils.lerp(0.14, 0, accel),
                  );
                }
              }
              _reloadHandPos.set(lx - 0.016, ly - (isBelt ? 0.008 : 0.018), lz + 0.022);
              _reloadHandRot.set(0.22, 0.36, 0.62);
              this.hands.applyLeftHandTarget(1, _reloadHandPos, _reloadHandRot);
            } else {
              if (!this.inspectStageReattached) {
                this.inspectStageReattached = true;
                if (this.inspectPropMesh) {
                  this.weaponPivot.remove(this.inspectPropMesh);
                  this.inspectPropMesh = null;
                }
                this.inspectHideAmmoHolder = false;
                this.rebuildEquippedWeaponMesh();
                this.sound.playAttachmentSnap();
                this.recoilKick = Math.min(1, this.recoilKick + 0.14);
              }
              const backU = (u - 0.62) / 0.38;
              const easeBack = 1 - backU * backU * (3 - 2 * backU);
              _reloadHandPos.set(mountX - 0.016, mountY - (isBelt ? 0.008 : 0.015), mountZ + 0.02);
              _reloadHandRot.set(0.18, 0.28, 0.55);
              this.hands.applyLeftHandTarget(easeBack, _reloadHandPos, _reloadHandRot);
            }
          }
        } else if (stage.kind === 'mouthpiece') {
          // Desloca a arma suavemente para a esquerda para dar destaque à mão direita + holograma direito
          const stageIn = Math.min(1, st / 0.22);
          const stageInEase = stageIn * stageIn * (3 - 2 * stageIn);
          const poseBlend = overallEase * (0.45 + 0.55 * stageInEase);
          px = THREE.MathUtils.lerp(px, -0.025, poseBlend);
          py = THREE.MathUtils.lerp(py, -0.155, poseBlend);
          pz = THREE.MathUtils.lerp(pz, -0.32, poseBlend);
          rx = THREE.MathUtils.lerp(rx, 0.14, poseBlend);
          ry = THREE.MathUtils.lerp(ry, 0.56, poseBlend);
          rz = THREE.MathUtils.lerp(rz, -0.16, poseBlend);

          const unscrewEnd = 0.46;
          const inspectEnd = unscrewEnd + 2.3; // 2,3 segundos exatos inspecionando o bocal
          const seatX = 0.0;
          const seatY = 0.0;
          const seatZ = 0.018;
          const holdX = 0.155;
          const holdY = -0.015;
          const holdZ = -0.055;

          if (st < unscrewEnd) {
            const u = st / unscrewEnd;
            if (!this.inspectStageSoundPlayed && u >= 0.18) {
              this.inspectStageSoundPlayed = true;
              this.sound.playMouthpieceScrew();
            }
            if (!this.inspectStageDetached && u >= 0.54) {
              this.inspectStageDetached = true;
              this.inspectHideMouthpiece = true;
              this.rebuildEquippedWeaponMesh();
              const prop = createMouthpieceMesh(
                active.mouthpieceLevel === 0 ? 1 : active.mouthpieceLevel,
                spec.isDoubleBarrel,
                this.weaponMats,
              );
              prop.scale.setScalar(1.18);
              prop.traverse((o) => {
                if (o instanceof THREE.Mesh) o.castShadow = false;
              });
              this.inspectPropMesh = prop;
              this.weaponPivot.add(prop);
            }

            if (u < 0.54) {
              const twistU = THREE.MathUtils.clamp((u - 0.14) / 0.4, 0, 1);
              const reach = Math.min(1, u / 0.18);
              const twistRoll = Math.sin(twistU * Math.PI * 3) * 0.28;
              _reloadHandPos.set(seatX + 0.025, seatY - 0.014, seatZ + 0.024 + twistU * 0.012);
              _reloadHandRot.set(0.28, -0.45, 0.35 + twistRoll);
              this.hands.applyReloadPose(0, reach, _reloadHandPos, _reloadHandRot);
            } else {
              const pullU = (u - 0.54) / 0.46;
              const pullEase = pullU * pullU * (3 - 2 * pullU);
              const mx = THREE.MathUtils.lerp(seatX, holdX, pullEase);
              const my = THREE.MathUtils.lerp(seatY, holdY, pullEase);
              const mz = THREE.MathUtils.lerp(seatZ + 0.015, holdZ, pullEase);
              if (this.inspectPropMesh) {
                this.inspectPropMesh.visible = true;
                this.inspectPropMesh.position.set(mx, my, mz);
                this.inspectPropMesh.rotation.set(0.22 * pullEase, 0.45 * pullEase, -0.12 * pullEase);
              }
              _reloadHandPos.set(mx + 0.022, my - 0.016, mz + 0.024);
              _reloadHandRot.set(0.26, -0.45, 0.34);
              this.hands.applyReloadPose(0, 1, _reloadHandPos, _reloadHandRot);
            }
            if (this.inspectHoloGroup) this.inspectHoloGroup.visible = false;
          } else if (st < inspectEnd) {
            const u = (st - unscrewEnd) / 2.3;
            // Gira lentamente para um lado e para o outro durante 2,3 segundos
            const turn = Math.sin(u * Math.PI * 2);
            const bob = Math.sin(u * Math.PI * 2) * 0.005;
            const mx = holdX;
            const my = holdY + bob;
            const mz = holdZ;
            if (this.inspectPropMesh) {
              this.inspectPropMesh.visible = true;
              this.inspectPropMesh.position.set(mx, my, mz);
              this.inspectPropMesh.rotation.set(
                0.22 + Math.sin(u * Math.PI) * 0.12,
                0.45 + turn * 0.72,
                -0.12 - turn * 0.16,
              );
            }
            _reloadHandPos.set(mx + 0.022, my - 0.016, mz + 0.024);
            _reloadHandRot.set(
              0.26 + Math.sin(u * Math.PI) * 0.06,
              -0.45 + turn * 0.24,
              0.34 - turn * 0.16,
            );
            this.hands.applyReloadPose(0, 1, _reloadHandPos, _reloadHandRot);

            const holoFadeIn = Math.min(1, (st - unscrewEnd) / 0.22);
            const holoFadeOut = Math.min(1, (inspectEnd - st) / 0.22);
            const holoAlpha = Math.min(holoFadeIn, holoFadeOut);
            this.updateInspectHologram('right', 'none', active.mouthpieceLevel, holoAlpha);
          } else {
            if (this.inspectHoloGroup) this.inspectHoloGroup.visible = false;
            const u = Math.min(1, (st - inspectEnd) / Math.max(0.05, stage.duration - inspectEnd));
            if (u < 0.38) {
              const appU = u / 0.38;
              const ease = appU * appU * (3 - 2 * appU);
              const mx = THREE.MathUtils.lerp(holdX, seatX, ease);
              const my = THREE.MathUtils.lerp(holdY, seatY, ease);
              const mz = THREE.MathUtils.lerp(holdZ, seatZ + 0.012, ease);
              if (this.inspectPropMesh) {
                this.inspectPropMesh.visible = true;
                this.inspectPropMesh.position.set(mx, my, mz);
                this.inspectPropMesh.rotation.set(
                  THREE.MathUtils.lerp(0.22, 0, ease),
                  THREE.MathUtils.lerp(0.45, 0, ease),
                  THREE.MathUtils.lerp(-0.12, 0, ease),
                );
              }
              _reloadHandPos.set(mx + 0.024, my - 0.015, mz + 0.024);
              _reloadHandRot.set(0.28, -0.45, 0.35);
              this.hands.applyReloadPose(0, 1, _reloadHandPos, _reloadHandRot);
            } else if (u < 0.78) {
              if (this.inspectStageSoundPlayed) {
                this.inspectStageSoundPlayed = false;
                this.sound.playMouthpieceScrew();
              }
              const screwU = (u - 0.38) / 0.4;
              const mz = THREE.MathUtils.lerp(seatZ + 0.012, seatZ - 0.002, screwU);
              if (this.inspectPropMesh) {
                this.inspectPropMesh.visible = true;
                this.inspectPropMesh.position.set(seatX, seatY, mz);
                this.inspectPropMesh.rotation.set(0, 0, screwU * Math.PI * 2.2);
              }
              const twistRoll = Math.sin(screwU * Math.PI * 3) * 0.28;
              _reloadHandPos.set(seatX + 0.025, seatY - 0.014, mz + 0.024);
              _reloadHandRot.set(0.28, -0.45, 0.35 + twistRoll);
              this.hands.applyReloadPose(0, 1, _reloadHandPos, _reloadHandRot);
            } else {
              if (!this.inspectStageReattached) {
                this.inspectStageReattached = true;
                if (this.inspectPropMesh) {
                  this.weaponPivot.remove(this.inspectPropMesh);
                  this.inspectPropMesh = null;
                }
                this.inspectHideMouthpiece = false;
                this.rebuildEquippedWeaponMesh();
                this.recoilKick = Math.min(1, this.recoilKick + 0.1);
              }
              const retU = (u - 0.78) / 0.22;
              const easeRet = 1 - retU * retU * (3 - 2 * retU);
              _reloadHandPos.set(0.024, -0.012, 0.035);
              _reloadHandRot.set(0.26, -0.48, 0.35);
              this.hands.applyReloadPose(0, easeRet, _reloadHandPos, _reloadHandRot);
            }
          }
        }
      }
    }

    if (this.posture !== 'attaching' && (this.attachAnimPropMesh || this.attachAnimOldPropMesh)) {
      this.clearAttachAnimation(true);
    }

    if (
      this.posture !== 'inspecting' &&
      (this.inspectPropMesh ||
        this.inspectHideAmmoHolder ||
        this.inspectHideMouthpiece ||
        (this.inspectHoloGroup && this.inspectHoloGroup.visible))
    ) {
      this.clearInspectAnimation(true);
    }

    // First-person left-hand reach animation while holding [E] to strip an attachment from a floor weapon
    if (this.stripAttachmentProgress > 0 && this.posture === 'idle') {
      const sp = this.stripAttachmentProgress;
      const reachIn = Math.min(1, sp / 0.25);
      const reachEase = reachIn * reachIn * (3 - 2 * reachIn);
      // Shift weapon slightly right & down to clear the left-hand reach
      px += 0.065 * reachEase;
      py -= 0.03 * reachEase;
      ry += 0.14 * reachEase;
      rz -= 0.1 * reachEase;

      const twist =
        this.stripAttachmentKind === 'mouthpiece'
          ? Math.sin(sp * Math.PI * 5.0) * 0.26
          : Math.sin(sp * Math.PI * 2.5) * 0.12;
      const pullBack = sp > 0.72 ? ((sp - 0.72) / 0.28) * 0.07 : 0;
      _reloadHandPos.set(-0.14, -0.175 + pullBack * 0.45, -0.34 + pullBack);
      _reloadHandRot.set(0.58 - pullBack * 1.4, 0.28, 0.35 + twist);
      this.hands.applyLeftHandTarget(reachEase, _reloadHandPos, _reloadHandRot);
    }

    if (this.currentWeaponGroup) {
      const hideForScope =
        spec.hasScope &&
        this.aimProgress > 0.78 &&
        this.posture !== 'reloading' &&
        this.posture !== 'refilling_holder' &&
        this.posture !== 'quick_firing' &&
        this.posture !== 'consuming';
      this.currentWeaponGroup.visible = !hideForScope;
      this.hands.group.visible = !hideForScope;
    }

    // Live Sniper Rangefinder (throttled ~15Hz) + Smooth 60 FPS Breathing Scope Sway
    if (spec.hasScope && this.aimProgress > 0.58) {
      this.sniperRangeThrottle -= dt;
      if (this.sniperRangeThrottle <= 0) {
        this.sniperRangeThrottle = 0.066;
        this.sniperRangeMeters = this.computeSniperRangeMeters();
      }
      this.sniperSwayPhase += dt * (this.isHoldingBreath ? 0.55 : 1.0);
      const moveFactor = 1 + moveSpeedNorm * 0.65;
      const breathMult = this.isHoldingBreath ? 0.12 : 1.0;
      const targetYaw =
        (Math.sin(this.sniperSwayPhase * 1.35) * 0.0095 +
          Math.sin(this.sniperSwayPhase * 2.45) * 0.0032) *
        moveFactor *
        breathMult;
      const targetPitch =
        (Math.cos(this.sniperSwayPhase * 1.95) * 0.0085 +
          Math.sin(this.sniperSwayPhase * 0.85) * 0.003) *
        moveFactor *
        breathMult;
      this.sniperSwayYaw = THREE.MathUtils.damp(this.sniperSwayYaw, targetYaw, 8, dt);
      this.sniperSwayPitch = THREE.MathUtils.damp(this.sniperSwayPitch, targetPitch, 8, dt);
      this.sniperSwayPxX = this.sniperSwayYaw * 1850;
      this.sniperSwayPxY = -this.sniperSwayPitch * 1850;
    } else {
      this.sniperRangeMeters = null;
      this.sniperRangeThrottle = 0;
      this.sniperSwayYaw = THREE.MathUtils.damp(this.sniperSwayYaw, 0, 12, dt);
      this.sniperSwayPitch = THREE.MathUtils.damp(this.sniperSwayPitch, 0, 12, dt);
      this.sniperSwayPxX = 0;
      this.sniperSwayPxY = 0;
    }

    if (this.sniperScopeFrameCallback) {
      const opacity =
        this.phase === 'playing' && spec.hasScope
          ? Math.min(1, Math.max(0, (this.aimProgress - 0.62) / 0.26))
          : 0;
      this.sniperScopeFrameCallback({
        opacity,
        swayX: this.sniperSwayPxX,
        swayY: this.sniperSwayPxY,
        kick: this.sniperKick,
      });
    }

    const swayMult = (1 + moveSpeedNorm * spec.moveSwayMultiplier) * (useIronSights ? 0.55 : 1.0);
    const swayX = Math.sin(this.swayTime * 1.85) * spec.swayAmount * swayMult;
    const swayY = Math.cos(this.swayTime * 2.4) * spec.swayAmount * 0.8 * swayMult;

    const kickZ = this.recoilKick * 0.042;
    const kickY = this.recoilKick * 0.015;
    const kickRotX = this.recoilKick * 0.095;

    this.weaponPivot.position.set(px + swayX, py + swayY + kickY + swapMotion.dropY, pz + kickZ);
    this.weaponPivot.rotation.set(rx + kickRotX + swapMotion.tiltX, ry + swayX * 0.6, rz);

    // Subtle articulated chain sway for the flexible 10-dart Cinturão de Balas (+10)
    const beltLinks = this.currentWeaponGroup?.userData?.beltLinks as THREE.Group[] | undefined;
    if (beltLinks && beltLinks.length > 0) {
      let yawDelta = this.playerYaw - this.prevBeltYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      this.prevBeltYaw = this.playerYaw;

      const moveEnergy = Math.min(1, moveSpeedNorm);
      this.beltSwayPhase += dt * (2.6 + moveEnergy * 6.2);
      const targetTilt = THREE.MathUtils.clamp(-yawDelta * 2.4, -0.16, 0.16);
      this.beltSwayTilt = THREE.MathUtils.damp(this.beltSwayTilt, targetTilt, 8.5, dt);

      const amp = 0.012 + moveEnergy * 0.042;
      for (let i = 0; i < beltLinks.length; i++) {
        const link = beltLinks[i];
        const baseZ = (link.userData.baseRotZ as number) ?? 0;
        const lag = i * 0.36;
        const depthFactor = 0.35 + (i / beltLinks.length) * 0.85;
        link.rotation.z =
          baseZ +
          Math.sin(this.beltSwayPhase - lag) * amp * depthFactor +
          this.beltSwayTilt * depthFactor * 0.45;
        link.rotation.x = Math.cos(this.beltSwayPhase * 0.85 - lag) * amp * 0.55 * depthFactor;
      }
    }
  }

  /** Fast analytical rangefinder along camera forward ray for the Sniper optical scope */
  private computeSniperRangeMeters(): number | null {
    this.camera.getWorldDirection(_forward);
    const ox = this.camera.position.x;
    const oy = this.camera.position.y;
    const oz = this.camera.position.z;
    const dx = _forward.x;
    const dy = _forward.y;
    const dz = _forward.z;

    let bestDist = this.gameMode === 'can_range' ? 180 : 95;
    let found = false;

    // 0. Check distance to standing tin cans (Modo Latas)
    for (const c of this.canTargets) {
      if (c.state !== 'standing' && c.state !== 'falling_upright') continue;
      const vx = c.x - ox;
      const vy = c.y + c.height * 0.5 - oy;
      const vz = c.z - oz;
      const proj = vx * dx + vy * dy + vz * dz;
      if (proj <= 0.5 || proj >= bestDist) continue;
      const perpSq = vx * vx + vy * vy + vz * vz - proj * proj;
      const hitRad = Math.max(c.radius, c.height * 0.55) + 0.14;
      if (perpSq <= hitRad * hitRad) {
        bestDist = proj;
        found = true;
      }
    }

    // 1. Check distance to alive targets
    for (const t of this.targets) {
      if (t.state !== 'alive') continue;
      const vx = t.group.position.x - ox;
      const vy = t.group.position.y - oy;
      const vz = t.group.position.z - oz;
      const proj = vx * dx + vy * dy + vz * dz;
      if (proj <= 0.5 || proj >= bestDist) continue;
      const perpSq = vx * vx + vy * vy + vz * vz - proj * proj;
      if (perpSq <= (t.radius + 0.12) * (t.radius + 0.12)) {
        bestDist = proj;
        found = true;
      }
    }

    // 2. Check distance to alive balloons
    for (const b of this.balloons) {
      if (b.state !== 'alive') continue;
      const vx = b.group.position.x - ox;
      const vy = b.group.position.y - oy;
      const vz = b.group.position.z - oz;
      const proj = vx * dx + vy * dy + vz * dz;
      if (proj <= 0.5 || proj >= bestDist) continue;
      const perpSq = vx * vx + vy * vy + vz * vz - proj * proj;
      if (perpSq <= (b.radius + 0.12) * (b.radius + 0.12)) {
        bestDist = proj;
        found = true;
      }
    }

    // 2b. Check distance to alive flying drones
    for (const d of this.drones) {
      if (d.state !== 'alive') continue;
      const vx = d.group.position.x - ox;
      const vy = d.group.position.y - oy;
      const vz = d.group.position.z - oz;
      const proj = vx * dx + vy * dy + vz * dz;
      if (proj <= 0.5 || proj >= bestDist) continue;
      const perpSq = vx * vx + vy * vy + vz * vz - proj * proj;
      if (perpSq <= (d.radius + 0.14) * (d.radius + 0.14)) {
        bestDist = proj;
        found = true;
      }
    }

    // 3. March against walls/floor up to bestDist
    const grid = this.getCurrentGrid();
    const isCanRange = this.gameMode === 'can_range';
    for (let d = 1.0; d < bestDist; d += 0.45) {
      const px = ox + dx * d;
      const py = oy + dy * d;
      const pz = oz + dz * d;
      if (
        py <= 0.05 ||
        (isCanRange ? isPointInsideCanRangeSolid(px, py, pz) : isPointInsideWall(px, py, pz, grid))
      ) {
        return d;
      }
    }

    return found ? bestDist : null;
  }

  private updateTargets(dt: number, elapsed: number) {
    const dartDropChance = this.gameMode === 'time_attack' ? 0.30 : 0.25;

    for (const t of this.targets) {
      if (t.state === 'destroyed') {
        // In Modo Livre, destroyed targets respawn in a DIFFERENT size tier once the player moves away!
        if (this.gameMode === 'free_play') {
          if (t.respawnTimer > 0) {
            t.respawnTimer -= dt;
          } else {
            const distToPlayer = Math.hypot(this.playerPos.x - t.baseX, this.playerPos.z - t.baseZ);
            if (distToPlayer > 11.0) {
              t.stuckDarts.forEach((sd) => t.group.remove(sd));
              t.stuckDarts = [];
              const otherSizes = (['large', 'medium', 'small'] as TargetSize[]).filter(
                (s) => s !== t.sizeTier,
              );
              const nextSize = otherSizes[Math.floor(Math.random() * otherSizes.length)];
              const nextScale = TARGET_SIZE_SPECS[nextSize].radiusScale;
              t.sizeTier = nextSize;
              t.radius = t.baseRadius * nextScale;
              t.state = 'alive';
              t.group.visible = true;
              t.group.scale.setScalar(nextScale);
              t.discMat.emissiveIntensity = 0;
              t.group.position.set(t.baseX, t.baseY, t.baseZ);
              if (t.wallMount) t.group.rotation.y = t.fixedYaw;
            }
          }
        }
        continue;
      }

      if (t.state === 'alive') {
        if (t.wallMount) {
          t.group.position.set(t.baseX, t.baseY, t.baseZ);
          t.group.rotation.y = t.fixedYaw;
        } else {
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
        }
      } else if (t.state === 'hit_spin') {
        t.hitTimer += dt;
        if (!t.wallMount) {
          t.group.rotation.y += t.spinSpeed * dt;
        }
        const flash = Math.max(0, 1 - t.hitTimer * 3.0);
        t.discMat.emissive.setHex(0xffe082);
        t.discMat.emissiveIntensity = flash * 1.4;
        const sizeScale = TARGET_SIZE_SPECS[t.sizeTier].radiusScale;
        const shrink = t.hitTimer > 0.24 ? Math.max(0.01, 1 - (t.hitTimer - 0.24) / 0.14) : 1;
        t.group.scale.setScalar(shrink * sizeScale);

        if (t.hitTimer >= 0.38) {
          t.state = 'destroyed';
          t.group.visible = false;
          t.respawnTimer = TARGET_RESPAWN_SECONDS;
          this.targetsDestroyedCount += 1;
          this.spawnImpactBurst(t.group.position, true);

          if (Math.random() < dartDropChance) {
            this.spawnTargetDartDrop(t.group.position.x, t.group.position.y, t.group.position.z);
          }

          // 12% chance for normal targets to drop a glowing 3D Boost canister on the floor!
          if (Math.random() < 0.12) {
            const dropPos = resolveMazeCollision(
              t.group.position.x,
              t.group.position.z,
              0.42,
              this.getCurrentGrid(),
            );
            this.spawnBoostPickup(dropPos.x, dropPos.z, t.group.position.x, t.group.position.z);
          }

          if (this.gameMode === 'time_attack') {
            this.checkVictoryCondition();
          }
          this.emitHud();
          this.emitRadar();
        }
      }
    }
  }

  private updateBalloons(dt: number, elapsed: number) {
    if (
      this.gameMode !== 'free_play' &&
      this.gameMode !== 'robot_invasion' &&
      !this.supportsVantBalloon()
    ) {
      return;
    }
    if (this.supportsVantBalloon()) {
      this.ensureVantBalloon();
    }
    if (this.vantRevealTimer > 0) {
      this.vantRevealTimer = Math.max(0, this.vantRevealTimer - dt);
    }
    const grid = this.getCurrentGrid();

    for (const b of this.balloons) {
      if (b.isVant && !this.supportsVantBalloon()) {
        b.state = 'popped';
        b.group.visible = false;
        continue;
      }
      if (b.state === 'popped') {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          // Pick a random open patrol spot away from the player
          const candidates = BALLOON_ROAM_CELLS.map((c) => cellToWorld(c.col, c.row)).filter(
            (w) => Math.hypot(w.x - this.playerPos.x, w.z - this.playerPos.z) > 10,
          );
          const pick =
            candidates[Math.floor(Math.random() * candidates.length)] ??
            cellToWorld(BALLOON_ROAM_CELLS[0].col, BALLOON_ROAM_CELLS[0].row);
          const next =
            BALLOON_ROAM_CELLS[Math.floor(Math.random() * BALLOON_ROAM_CELLS.length)];
          const dest = cellToWorld(next.col, next.row);

          b.x = pick.x;
          b.z = pick.z;
          b.targetX = dest.x;
          b.targetZ = dest.z;
          b.state = 'alive';
          b.group.visible = true;
          b.group.position.set(b.x, b.baseY, b.z);
        }
        continue;
      }

      // Glide playfully toward current waypoint while steering smoothly around tall walls
      const dx = b.targetX - b.x;
      const dz = b.targetZ - b.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.85) {
        const nextCell =
          BALLOON_ROAM_CELLS[Math.floor(Math.random() * BALLOON_ROAM_CELLS.length)];
        const dest = cellToWorld(nextCell.col, nextCell.row);
        b.targetX = dest.x;
        b.targetZ = dest.z;
      } else {
        const stepX = (dx / dist) * b.speed * dt;
        const stepZ = (dz / dist) * b.speed * dt;
        const resolved = resolveMazeCollision(b.x + stepX, b.z + stepZ, 0.72, grid);
        const stuck = Math.hypot(resolved.x - b.x, resolved.z - b.z) < b.speed * dt * 0.25;
        b.x = resolved.x;
        b.z = resolved.z;
        if (stuck) {
          const nextCell =
            BALLOON_ROAM_CELLS[Math.floor(Math.random() * BALLOON_ROAM_CELLS.length)];
          const dest = cellToWorld(nextCell.col, nextCell.row);
          b.targetX = dest.x;
          b.targetZ = dest.z;
        }
      }

      const bob = Math.sin(elapsed * (b.isVant ? 3.6 : 2.4) + b.phaseOffset) * (b.isVant ? 0.28 : 0.22);
      b.y = b.baseY + bob;
      b.group.position.set(b.x, b.y, b.z);

      // Face playfully toward the player with gentle goofy sway (VANT wobbles extra crazy!)
      const toPlayerYaw = Math.atan2(this.camera.position.x - b.x, this.camera.position.z - b.z);
      b.group.rotation.y =
        toPlayerYaw + Math.sin(elapsed * (b.isVant ? 3.2 : 1.7) + b.phaseOffset) * (b.isVant ? 0.38 : 0.25);
      b.group.rotation.z =
        Math.sin(elapsed * (b.isVant ? 4.4 : 2.1) + b.phaseOffset) * (b.isVant ? 0.16 : 0.08);
    }
  }

  /**
   * 4-directional BFS along non-full-wall cells (`grid[r][c] !== 1`, allowing open lanes & flight over low half-walls)
   * with collinear waypoint simplification so drones cruise smoothly through corridors and NEVER fly through brick walls.
   */
  private computeDroneWaypoints(
    startX: number,
    startZ: number,
    destCol: number,
    destRow: number,
    grid: number[][],
  ): { x: number; z: number }[] {
    const rows = grid.length;
    const cols = grid[0].length;
    let sc = Math.max(0, Math.min(cols - 1, Math.floor(startX / CELL_SIZE)));
    let sr = Math.max(0, Math.min(rows - 1, Math.floor(startZ / CELL_SIZE)));

    // If somehow currently inside a wall cell, snap start to nearest clear neighbor
    if (grid[sr][sc] === 1) {
      let bestDist = Infinity;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (grid[r][c] !== 1) {
            const d2 = (r - sr) * (r - sr) + (c - sc) * (c - sc);
            if (d2 < bestDist) {
              bestDist = d2;
              sr = r;
              sc = c;
            }
          }
        }
      }
    }

    const dc = Math.max(0, Math.min(cols - 1, destCol));
    const dr = Math.max(0, Math.min(rows - 1, destRow));
    if ((sc === dc && sr === dr) || grid[dr][dc] === 1) {
      return [];
    }

    const total = rows * cols;
    const visited = new Uint8Array(total);
    const parent = new Int16Array(total).fill(-1);
    const queue = new Int16Array(total);
    let head = 0;
    let tail = 0;

    const startIdx = sr * cols + sc;
    const goalIdx = dr * cols + dc;
    visited[startIdx] = 1;
    queue[tail++] = startIdx;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    let found = false;
    while (head < tail) {
      const curr = queue[head++];
      if (curr === goalIdx) {
        found = true;
        break;
      }
      const cr = Math.floor(curr / cols);
      const cc = curr % cols;
      for (let i = 0; i < 4; i++) {
        const nr = cr + dirs[i][0];
        const nc = cc + dirs[i][1];
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (grid[nr][nc] === 1) continue; // Full-height brick wall blocks drones
        const nIdx = nr * cols + nc;
        if (visited[nIdx]) continue;
        visited[nIdx] = 1;
        parent[nIdx] = curr;
        queue[tail++] = nIdx;
      }
    }

    if (!found) return [];

    // Reconstruct cell path from start -> goal
    const cells: { col: number; row: number }[] = [];
    let cur = goalIdx;
    while (cur !== -1) {
      cells.push({ col: cur % cols, row: Math.floor(cur / cols) });
      cur = parent[cur];
    }
    cells.reverse();

    // Remove intermediate collinear points so the drone flies straight down corridors and turns cleanly at corners
    const simplified: { col: number; row: number }[] = [];
    for (let i = 1; i < cells.length; i++) {
      const prev = cells[i - 1];
      const curr = cells[i];
      const next = cells[i + 1];
      if (next && curr.col - prev.col === next.col - curr.col && curr.row - prev.row === next.row - curr.row) {
        continue;
      }
      simplified.push(curr);
    }

    return simplified.map((c) => cellToWorld(c.col, c.row));
  }

  /** Push-out collision check ONLY against full-height brick walls (`grid[r][c] === 1`) so drones never clip corners. */
  private resolveDroneWallCollision(
    x: number,
    z: number,
    radius: number,
    grid: number[][],
  ): { x: number; z: number; collided: boolean } {
    const rows = grid.length;
    const cols = grid[0].length;
    let nx = x;
    let nz = z;
    let collided = false;

    const minC = Math.max(0, Math.floor((nx - radius) / CELL_SIZE) - 1);
    const maxC = Math.min(cols - 1, Math.floor((nx + radius) / CELL_SIZE) + 1);
    const minR = Math.max(0, Math.floor((nz - radius) / CELL_SIZE) - 1);
    const maxR = Math.min(rows - 1, Math.floor((nz + radius) / CELL_SIZE) + 1);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (grid[r][c] !== 1) continue;
        const boxMinX = c * CELL_SIZE;
        const boxMaxX = (c + 1) * CELL_SIZE;
        const boxMinZ = r * CELL_SIZE;
        const boxMaxZ = (r + 1) * CELL_SIZE;

        const closestX = Math.max(boxMinX, Math.min(nx, boxMaxX));
        const closestZ = Math.max(boxMinZ, Math.min(nz, boxMaxZ));
        const dx = nx - closestX;
        const dz = nz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          collided = true;
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            nx += (dx / dist) * push;
            nz += (dz / dist) * push;
          } else {
            nx += radius;
          }
        }
      }
    }
    return { x: nx, z: nz, collided };
  }

  private pickNextDronePath(d: FlyingDrone, grid: number[][]) {
    const validCells = DRONE_PATROL_CELLS.filter((c) => grid[c.row]?.[c.col] !== 1);
    const pool = validCells.length > 0 ? validCells : DRONE_PATROL_CELLS;
    const farCells = pool.filter((c) => {
      const w = cellToWorld(c.col, c.row);
      return Math.hypot(w.x - d.x, w.z - d.z) > 6;
    });
    const destCell =
      farCells.length > 0
        ? farCells[Math.floor(Math.random() * farCells.length)]
        : pool[Math.floor(Math.random() * pool.length)];

    const wps = this.computeDroneWaypoints(d.x, d.z, destCell.col, destCell.row, grid);
    const first = wps.shift();
    if (first) {
      d.targetX = first.x;
      d.targetZ = first.z;
      d.waypoints = wps;
    } else {
      const fallback = cellToWorld(destCell.col, destCell.row);
      d.targetX = fallback.x;
      d.targetZ = fallback.z;
      d.waypoints = [];
    }
  }

  private updateDrones(dt: number, elapsed: number) {
    const grid = this.getCurrentGrid();
    for (const d of this.drones) {
      if (d.state === 'destroyed') {
        d.respawnTimer -= dt;
        if (d.respawnTimer <= 0) {
          const validCells = DRONE_PATROL_CELLS.filter((c) => grid[c.row]?.[c.col] !== 1);
          const pool = validCells.length > 0 ? validCells : DRONE_PATROL_CELLS;
          const candidates = pool
            .map((c) => cellToWorld(c.col, c.row))
            .filter((w) => Math.hypot(w.x - this.playerPos.x, w.z - this.playerPos.z) > 12);
          const pick =
            candidates[Math.floor(Math.random() * candidates.length)] ??
            cellToWorld(pool[0].col, pool[0].row);

          d.x = pick.x;
          d.z = pick.z;
          d.y = d.baseY;
          d.waypoints = [];
          this.pickNextDronePath(d, grid);
          d.state = 'alive';
          d.group.visible = true;
          d.group.position.set(d.x, d.y, d.z);
        }
        continue;
      }

      const dx = d.targetX - d.x;
      const dz = d.targetZ - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.75) {
        const nextWp = d.waypoints.shift();
        if (nextWp) {
          d.targetX = nextWp.x;
          d.targetZ = nextWp.z;
        } else {
          this.pickNextDronePath(d, grid);
        }
      } else {
        const vx = (dx / dist) * d.speed;
        const vz = (dz / dist) * d.speed;
        const resolved = this.resolveDroneWallCollision(
          d.x + vx * dt,
          d.z + vz * dt,
          d.radius + 0.16,
          grid,
        );
        d.x = resolved.x;
        d.z = resolved.z;

        // If somehow blocked by a corner, immediately replan a clean corridor route
        if (resolved.collided && dist > 1.2) {
          this.pickNextDronePath(d, grid);
        }

        const targetYaw = Math.atan2(vx, vz);
        let deltaYaw = targetYaw - d.group.rotation.y;
        while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
        while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
        d.group.rotation.y += deltaYaw * Math.min(1, dt * 6.5);
        // Authentic quadcopter forward pitch tilt while cruising
        d.group.rotation.x = 0.16;
        d.group.rotation.z = Math.sin(elapsed * 2.4 + d.phaseOffset) * 0.08;
      }

      d.y = d.baseY + Math.sin(elapsed * 1.9 + d.phaseOffset) * 0.26;
      d.group.position.set(d.x, d.y, d.z);

      // Spin all 4 twin-blade quadcopter rotors rapidly!
      for (let r = 0; r < d.rotors.length; r++) {
        d.rotors[r].rotation.y += (r % 2 === 0 ? 1 : -1) * dt * 34;
      }
    }
  }

  private handleDroneHit(drone: FlyingDrone, dart: FlyingDart) {
    this.shotsHit += 1;
    this.targetsDestroyedCount += 1;
    const shotDist = dart.originPos.distanceTo(drone.group.position);
    const distMult =
      shotDist < 8 ? Math.max(0.7, shotDist / 8) : Math.min(3.0, 1.0 + (shotDist - 8) * 0.08);
    const points = Math.max(50, Math.round(140 * distMult));
    this.score += points;
    if (this.multiplayerMode === 'coop') {
      this.mpCallbacks?.onCoopEntityHit('drone', drone.id, points);
    }
    this.hitMarker = 'bullseye';
    this.hitMarkerTimer = 0.32;
    this.sound.playDroneDestroy();
    this.triggerGamepadRumble(160, 0.55, 0.5);
    this.spawnImpactBurst(drone.group.position, true, 0x38bdf8);

    this.worldDynamicGroup.remove(dart.mesh);
    drone.state = 'destroyed';
    drone.group.visible = false;
    drone.respawnTimer = DRONE_RESPAWN_SECONDS;

    // Drop recovered dart + 1 bonus supply/boost below the downed drone!
    const safeDrop = resolveMazeCollision(drone.x, drone.z, 0.4, this.getCurrentGrid());
    this.spawnTargetDartDrop(safeDrop.x, Math.min(2.6, drone.y), safeDrop.z);

    const sideAng = Math.random() * Math.PI * 2;
    const bonusSpot = resolveMazeCollision(
      safeDrop.x + Math.cos(sideAng) * 0.95,
      safeDrop.z + Math.sin(sideAng) * 0.95,
      0.38,
      this.getCurrentGrid(),
    );
    // 100% GUARANTEED Buff drop from every downed drone (excludes Craft boost when crafting is disabled!)
    const bKind = this.spawnBoostPickup(
      bonusSpot.x,
      bonusSpot.z,
      safeDrop.x,
      safeDrop.z,
    );
    let dropLabel = `Dardo + Boost ${BOOST_SPECS[bKind].shortName}`;

    // Drones also have a high chance (55%) to drop a Lv.2 or Lv.3 Scissors in crafting modes!
    if (this.isCraftingEnabled() && Math.random() < 0.55) {
      const sAng = sideAng + Math.PI * 0.75;
      const sSpot = resolveMazeCollision(
        safeDrop.x + Math.cos(sAng) * 0.95,
        safeDrop.z + Math.sin(sAng) * 0.95,
        0.38,
        this.getCurrentGrid(),
      );
      const sLvl: Exclude<ScissorsLevel, 0> = Math.random() < 0.45 ? 3 : 2;
      this.spawnDynamicPickup('scissors', sSpot.x, sSpot.z, {
        scissorsLevel: sLvl,
        label: SCISSORS_SPECS[sLvl].name,
        popFromX: safeDrop.x,
        popFromZ: safeDrop.z,
      });
      dropLabel += ` + ${SCISSORS_SPECS[sLvl].shortName}`;
    }

    this.showToast(
      `DRONE ABATIDO! +${points} pts (${shotDist.toFixed(1)}m) · ${dropLabel}! (Respawn ${DRONE_RESPAWN_SECONDS}s)`,
      'cyan',
    );
    this.recordDartHit(dart, 'Drone', points);
    this.emitHud();
    this.emitRadar();
  }

  private updateChests(dt: number, elapsed: number) {
    for (const ch of this.chests) {
      const targetAngle = ch.opened ? -Math.PI * 0.62 : 0;
      ch.lidAngle = THREE.MathUtils.damp(ch.lidAngle, targetAngle, 9, dt);
      ch.lidPivot.rotation.x = ch.lidAngle;

      // Animate auto-collected chest loot: float for 0.5s, then fly smoothly into the player
      if (ch.revealMesh) {
        ch.revealTimer += dt;
        const floatDuration = 0.5;
        const totalDuration = Math.max(floatDuration + 0.1, ch.revealDuration);
        if (ch.revealTimer >= totalDuration) {
          this.worldDynamicGroup.remove(ch.revealMesh);
          ch.revealMesh = null;
        } else if (ch.revealTimer <= floatDuration) {
          const riseT = Math.min(1, ch.revealTimer / 0.3);
          const riseEase = 1 - Math.pow(1 - riseT, 3);
          const bob = Math.sin(elapsed * 4.5 + ch.x) * 0.045;
          ch.revealMesh.position.set(
            ch.x,
            THREE.MathUtils.lerp(ch.y + 0.28, ch.y + 0.96, riseEase) + bob * riseEase,
            ch.z,
          );
          ch.revealMesh.rotation.y = elapsed * 2.6;
          ch.revealMesh.scale.setScalar(THREE.MathUtils.lerp(0.35, 1.0, riseEase));
        } else {
          const flyT = (ch.revealTimer - floatDuration) / (totalDuration - floatDuration);
          const flyEase = flyT * flyT;
          const targetY = Math.max(0.65, this.eyeHeight - 0.32);
          ch.revealMesh.position.set(
            THREE.MathUtils.lerp(ch.x, this.playerPos.x, flyEase),
            THREE.MathUtils.lerp(0.96, targetY, flyEase) + Math.sin(flyT * Math.PI) * 0.14,
            THREE.MathUtils.lerp(ch.z, this.playerPos.z, flyEase),
          );
          ch.revealMesh.rotation.y = elapsed * 3.6;
          ch.revealMesh.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.12, flyEase));
        }
      }

      if (!ch.opened) {
        const mat = ch.glowRing.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.45 + Math.sin(elapsed * 3.2 + ch.x) * 0.2;
      } else if (this.gameMode === 'free_play' && ch.respawnTimer >= 0) {
        if (ch.respawnTimer > 0) {
          ch.respawnTimer -= dt;
        } else {
          const dist = Math.hypot(this.playerPos.x - ch.x, this.playerPos.z - ch.z);
          if (dist > 10.0) {
            if (ch.revealMesh) {
              this.worldDynamicGroup.remove(ch.revealMesh);
              ch.revealMesh = null;
            }
            ch.opened = false;
            ch.glowRing.visible = true;
          }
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
    const grid = this.getCurrentGrid();

    for (let i = this.flyingDarts.length - 1; i >= 0; i--) {
      const dart = this.flyingDarts[i];
      dart.life += dt;
      dart.trailTimer += dt;

      const prevPos = _v1.copy(dart.pos);
      if (!dart.bounced && dart.drag > 0) {
        const dragFactor = Math.max(0.4, 1 - dart.drag * dt);
        dart.vel.x *= dragFactor;
        dart.vel.z *= dragFactor;
      }
      // Sniper darts have a smooth natural drop (~0.03m @ 10m, ~0.09m @ 20m, ~0.22m @ 30m, ~0.43m @ 40m)
      let effectiveGravity = dart.gravity;
      if (dart.isSniper && !dart.bounced) {
        const distFromOrigin = dart.pos.distanceTo(dart.originPos);
        const ramp =
          distFromOrigin <= 20
            ? 1.0
            : 1.0 + Math.min(2.5, Math.pow((distFromOrigin - 20) / 10, 1.35) * 1.2);
        effectiveGravity = dart.gravity * ramp;
      }
      dart.vel.y -= effectiveGravity * dt;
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

      // 1. Pre-compute continuous swept wall hit fraction (0..1) so ultra-fast Sniper darts (108-149 m/s)
      //    NEVER tunnel through thin corners or falsely miss distant targets!
      let wallHitT = 1.01;
      const segVec = _v2.subVectors(dart.pos, prevPos);
      const segLen = segVec.length();
      const isCanRange = this.gameMode === 'can_range';
      const isGalleryRange = this.gameMode === 'gallery_range';
      if (segLen > 1e-4) {
        const steps = Math.max(1, Math.ceil(segLen / 0.22));
        for (let s = 1; s <= steps; s++) {
          const frac = s / steps;
          const sx = prevPos.x + segVec.x * frac;
          const sy = prevPos.y + segVec.y * frac;
          const sz = prevPos.z + segVec.z * frac;
          if (
            isCanRange
              ? isPointInsideCanRangeSolid(sx, sy, sz)
              : isGalleryRange
                ? isPointInsideGalleryRangeSolid(sx, sy, sz)
                : isPointInsideWall(sx, sy, sz, grid)
          ) {
            wallHitT = frac;
            break;
          }
        }
      }

      // 1a-1d. Resolve earliest solid hit along the swept segment [0, wallHitT], then pierce balloons
      //        in front of it (sorted by distance along the dart path) before applying the solid impact!
      if (!dart.bounced && segLen > 1e-4) {
        const segLenSq = segLen * segLen;
        let bestSolidT = wallHitT;
        let solidHit:
          | { kind: 'gallery'; target: GalleryRailTarget; point: THREE.Vector3 }
          | { kind: 'can'; can: GameEngine['canTargets'][number]; point: THREE.Vector3 }
          | { kind: 'target'; target: FloatingTarget; point: THREE.Vector3; radialDist: number }
          | { kind: 'drone'; drone: FlyingDrone }
          | { kind: 'peer'; peerId: string; headshot: boolean; point: THREE.Vector3 }
          | { kind: 'robot'; robot: ActiveRobot; headTarget: boolean; point: THREE.Vector3 }
          | null = null;

        // 1-gallery. Standing 3D hinged rail targets (GALERIA DE TIRO)
        if (this.galleryRailTargets.length > 0) {
          for (const gt of this.galleryRailTargets) {
            if (gt.state !== 'standing') continue;
            const boardMinY = gt.hingeY + gt.stemHeight - 0.04;
            const boardMaxY = gt.hingeY + gt.stemHeight + gt.boardHeight + 0.05;
            const centerY = (boardMinY + boardMaxY) * 0.5;
            _v3.set(gt.x - prevPos.x, centerY - prevPos.y, gt.z - prevPos.z);
            const proj = THREE.MathUtils.clamp(_v3.dot(segVec) / segLenSq, 0, 1);
            if (proj > bestSolidT + 0.04) continue;
            const closest = prevPos.clone().addScaledVector(segVec, proj);
            if (
              Math.abs(closest.z - gt.z) <= 0.16 &&
              Math.abs(closest.x - gt.x) <= gt.halfW + 0.06 &&
              closest.y >= boardMinY &&
              closest.y <= boardMaxY
            ) {
              bestSolidT = proj;
              solidHit = { kind: 'gallery', target: gt, point: closest };
            }
          }
        }

        // 1-can. Standing 3D tin cans (Modo Latas)
        if (this.canTargets.length > 0) {
          for (const c of this.canTargets) {
            if (c.state !== 'standing' && c.state !== 'falling_upright') continue;
            const centerY = c.y + c.height * 0.5;
            _v3.set(c.x - prevPos.x, centerY - prevPos.y, c.z - prevPos.z);
            const proj = THREE.MathUtils.clamp(_v3.dot(segVec) / segLenSq, 0, 1);
            if (proj > bestSolidT + 0.04) continue;
            const closest = prevPos.clone().addScaledVector(segVec, proj);
            const horizDist = Math.hypot(closest.x - c.x, closest.z - c.z);
            const withinY = closest.y >= c.y - 0.06 && closest.y <= c.y + c.height + 0.08;
            if (withinY && horizDist <= c.radius + 0.09) {
              bestSolidT = proj;
              solidHit = { kind: 'can', can: c, point: closest };
            }
          }
        }

        // 1a. Alive targets (floating & wall-mounted)
        for (const t of this.targets) {
          if (t.state !== 'alive') continue;
          const toCenter = _v3.subVectors(t.group.position, prevPos);
          const proj = THREE.MathUtils.clamp(toCenter.dot(segVec) / segLenSq, 0, 1);
          if (proj > bestSolidT + 0.04) continue;
          const closest = prevPos.clone().addScaledVector(segVec, proj);
          const distToCenter = closest.distanceTo(t.group.position);
          if (distToCenter <= t.radius + 0.095) {
            bestSolidT = proj;
            solidHit = { kind: 'target', target: t, point: closest, radialDist: distToCenter };
          }
        }

        // 1c. Patrolling flying drones
        if (this.drones.length > 0) {
          for (const d of this.drones) {
            if (d.state !== 'alive') continue;
            const toCenter = _v3.subVectors(d.group.position, prevPos);
            const proj = THREE.MathUtils.clamp(toCenter.dot(segVec) / segLenSq, 0, 1);
            if (proj > bestSolidT + 0.04) continue;
            const closest = prevPos.clone().addScaledVector(segVec, proj);
            if (closest.distanceTo(d.group.position) <= d.radius + 0.1) {
              bestSolidT = proj;
              solidHit = { kind: 'drone', drone: d };
            }
          }
        }

        // 1-pvp. Multiplayer ARENA: Remote Players
        if (this.multiplayerMode === 'arena' && this.remoteAvatars.size > 0) {
          for (const [peerId, av] of this.remoteAvatars.entries()) {
            const ax = av.root.position.x;
            const ay = av.root.position.y;
            const az = av.root.position.z;
            const hScale = av.root.scale.y || 1;
            const centerY = ay + 0.9 * hScale;
            _v3.set(ax - prevPos.x, centerY - prevPos.y, az - prevPos.z);
            const proj = THREE.MathUtils.clamp(_v3.dot(segVec) / segLenSq, 0, 1);
            if (proj > bestSolidT + 0.04) continue;
            const closest = prevPos.clone().addScaledVector(segVec, proj);
            const horizD = Math.hypot(closest.x - ax, closest.z - az);
            if (horizD <= 0.48 && closest.y >= ay && closest.y <= ay + 1.85 * hScale) {
              bestSolidT = proj;
              solidHit = {
                kind: 'peer',
                peerId,
                headshot: closest.y >= ay + 1.38 * hScale,
                point: closest,
              };
            }
          }
        }

        // 1d. Cardboard Robots (Invasão Robótica)
        if (this.robots.length > 0) {
          let hitRobot = false;
          for (const r of this.robots) {
            // 1) Check head-top bullseye target world center
            const targetWorldPos = r.model.targetLocalCenter.clone();
            r.model.headPivot.localToWorld(targetWorldPos);
            _v3.subVectors(targetWorldPos, prevPos);
            const projT = THREE.MathUtils.clamp(_v3.dot(segVec) / segLenSq, 0, 1);
            if (projT <= bestSolidT + 0.04) {
              const closestT = prevPos.clone().addScaledVector(segVec, projT);
              if (closestT.distanceTo(targetWorldPos) <= r.model.targetRadius + 0.095) {
                bestSolidT = projT;
                solidHit = { kind: 'robot', robot: r, headTarget: true, point: closestT };
                hitRobot = true;
                continue;
              }
            }

            // 2) Check armored cardboard body cylinder (non-target -> crumple & drop!)
            const bodyCenterY = r.y + r.model.bodyHeight * 0.5;
            _v3.set(r.x - prevPos.x, bodyCenterY - prevPos.y, r.z - prevPos.z);
            const projB = THREE.MathUtils.clamp(_v3.dot(segVec) / segLenSq, 0, 1);
            if (projB <= bestSolidT + 0.04) {
              const closestB = prevPos.clone().addScaledVector(segVec, projB);
              const horizD = Math.hypot(closestB.x - r.x, closestB.z - r.z);
              if (
                closestB.y >= r.y + 0.04 &&
                closestB.y <= r.y + r.model.bodyHeight + 0.02 &&
                horizD <= r.model.bodyRadius
              ) {
                bestSolidT = projB;
                solidHit = { kind: 'robot', robot: r, headTarget: false, point: closestB };
                hitRobot = true;
              }
            }
          }

          // Near-miss shot detection: if a dart zips within 2.2m of a robot without hitting it, robot investigates origin!
          if (!hitRobot) {
            for (const r of this.robots) {
              const centerY = r.y + r.model.bodyHeight * 0.6;
              _v3.set(r.x - prevPos.x, centerY - prevPos.y, r.z - prevPos.z);
              const proj = THREE.MathUtils.clamp(_v3.dot(segVec) / segLenSq, 0, 1);
              if (proj > bestSolidT) continue;
              const closest = prevPos.clone().addScaledVector(segVec, proj);
              if (Math.hypot(closest.x - r.x, closest.z - r.z) <= 2.2 && Math.abs(closest.y - centerY) <= 1.8) {
                this.alertRobotToNoise(r, dart.originPos.x, dart.originPos.z, 'near_miss');
              }
            }
          }
        }

        // 1b. Piercing balloons BEFORE the earliest solid hit (sorted nearest-first along the dart trajectory!)
        //     Darts PIERCE through balloons (up to 2 balloons, or 1 balloon + 1 solid target/drone/robot!)
        if (this.balloons.length > 0) {
          const balloonHits: Array<{ balloon: RoamingBalloon; proj: number }> = [];
          for (const b of this.balloons) {
            if (b.state !== 'alive' || dart.hitBalloonIds.has(b.id)) continue;
            const toCenter = _v3.subVectors(b.group.position, prevPos);
            const proj = THREE.MathUtils.clamp(toCenter.dot(segVec) / segLenSq, 0, 1);
            if (proj > bestSolidT + 0.04) continue;
            const closest = prevPos.clone().addScaledVector(segVec, proj);
            if (closest.distanceTo(b.group.position) <= b.radius + 0.095) {
              balloonHits.push({ balloon: b, proj });
            }
          }

          if (balloonHits.length > 0) {
            balloonHits.sort((a, b) => a.proj - b.proj);
            let dartExhausted = false;
            for (const bh of balloonHits) {
              if (bh.balloon.state !== 'alive' || dart.hitBalloonIds.has(bh.balloon.id)) continue;
              dart.hitBalloonIds.add(bh.balloon.id);
              dart.pierceRemaining -= 1;
              const keepFlying = dart.pierceRemaining > 0;
              this.handleBalloonPop(bh.balloon, dart, keepFlying);
              if (keepFlying) {
                dart.vel.multiplyScalar(0.9);
              } else {
                this.flyingDarts.splice(i, 1);
                dartExhausted = true;
                break;
              }
            }
            if (dartExhausted) continue;
          }
        }

        // Apply the earliest solid hit if the dart still has pierce/flight remaining
        if (solidHit) {
          if (solidHit.kind === 'gallery') {
            this.handleGalleryTargetHit(solidHit.target, dart, solidHit.point);
          } else if (solidHit.kind === 'can') {
            this.handleCanHit(solidHit.can, dart, solidHit.point);
          } else if (solidHit.kind === 'target') {
            this.handleTargetHit(solidHit.target, dart, solidHit.point, solidHit.radialDist);
          } else if (solidHit.kind === 'drone') {
            this.handleDroneHit(solidHit.drone, dart);
          } else if (solidHit.kind === 'peer') {
            this.worldDynamicGroup.remove(dart.mesh);
            const dmg = solidHit.headshot ? 40 : 20;
            this.shotsHit += 1;
            this.hitMarker = solidHit.headshot ? 'bullseye' : 'hit';
            this.hitMarkerTimer = 0.22;
            this.sound.playTargetHit(solidHit.headshot);
            this.spawnImpactBurst(solidHit.point, solidHit.headshot, solidHit.headshot ? 0xfbbf24 : 0xef4444);
            this.mpCallbacks?.onPlayerHit(solidHit.peerId, dmg, solidHit.headshot);
          } else if (solidHit.kind === 'robot') {
            if (solidHit.headTarget) {
              this.handleRobotTargetHit(solidHit.robot, dart, solidHit.point);
            } else {
              this.handleRobotBodyDeflect(dart, solidHit.point);
            }
          }
          this.flyingDarts.splice(i, 1);
          continue;
        }
      }

      // 2. Continuous swept wall collision (tall & half-height walls) -> crisp impact puff + paper cone crumples!
      if (wallHitT <= 1.0) {
        const hitFrac = Math.max(0, wallHitT - 0.04);
        dart.pos.set(
          prevPos.x + segVec.x * hitFrac,
          prevPos.y + segVec.y * hitFrac,
          prevPos.z + segVec.z * hitFrac,
        );
        if (!dart.bounced) {
          this.sound.playWallThud();
          // Visible impact dust puff so even 50m Sniper wall impacts are unmistakably readable through the scope!
          this.spawnBlowParticles(
            dart.pos,
            dart.vel.clone().normalize().multiplyScalar(-0.45),
            dart.isSniper ? 8 : 4,
            dart.isSniper ? 1.85 : 0.9,
          );
          dart.bounced = true;
          dart.vel.x *= -0.14;
          dart.vel.z *= -0.14;
          dart.vel.y = Math.min(dart.vel.y * 0.15, 0.4);
          dart.gravity = 12.5;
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

      // 3. Floor landing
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

  private handleBalloonPop(balloon: RoamingBalloon, dart: FlyingDart, keepDartFlying = false) {
    this.shotsHit += 1;
    this.targetsDestroyedCount += 1;
    const shotDist = dart.originPos.distanceTo(balloon.group.position);
    const distMult =
      shotDist < 8 ? Math.max(0.6, shotDist / 8) : Math.min(2.6, 1.0 + (shotDist - 8) * 0.07);
    const points = Math.max(25, Math.round(75 * distMult));
    this.score += points;
    if (this.multiplayerMode === 'coop') {
      this.mpCallbacks?.onCoopEntityHit('balloon', balloon.id, points);
    }
    this.hitMarker = 'bullseye';
    this.hitMarkerTimer = 0.28;
    this.sound.playBalloonPop();
    this.triggerGamepadRumble(120, 0.4, 0.35);
    this.spawnImpactBurst(balloon.group.position, true, balloon.colorHex);

    if (!keepDartFlying) {
      this.worldDynamicGroup.remove(dart.mesh);
    }
    balloon.state = 'popped';
    balloon.group.visible = false;
    balloon.respawnTimer = balloon.isVant ? this.getNextVantSpawnDelay() : BALLOON_RESPAWN_SECONDS;

    // Notify robots within 15m of the balloon pop (+4s speed boost & investigation unless player was spotted closer!)
    this.emitNoise(balloon.x, balloon.z, 18.0, 'balloon');

    // 100% guaranteed dart recovery right where the balloon popped!
    this.spawnTargetDartDrop(balloon.x, balloon.y, balloon.z);

    // Special VANT green crazy-face balloon: activates 10-second live enemy radar + guaranteed 2 darts + 10% heal + tiered mouthpieces!
    if (balloon.isVant) {
      this.vantRevealTimer = this.vantRevealDuration;
      this.sound.playVantRadarPulse();

      const grid = this.getCurrentGrid();
      const vantDiffSpec = this.getRobotDiffSpec();
      const vantDrops: string[] = [];
      if (this.gameMode !== 'robot_invasion' || vantDiffSpec.allowLooseAmmoDrops) {
        const dartSpot = resolveMazeCollision(balloon.x + 0.65, balloon.z, 0.36, grid, 0);
        if (
          this.spawnDynamicPickup('ammo', dartSpot.x, dartSpot.z, {
            ammoAmount: 2,
            label: 'DARDOS VANT (+2)',
            popFromX: balloon.x,
            popFromZ: balloon.z,
          })
        ) {
          vantDrops.push('+2 Dardos');
        }
      }

      if (this.canDropHealing() && Math.random() < 0.10) {
        const healSpot = resolveMazeCollision(balloon.x - 0.65, balloon.z + 0.35, 0.36, grid, 0);
        if (this.spawnHealthPackPickup(healSpot.x, healSpot.z, balloon.x, balloon.z)) {
          vantDrops.push('Buff Cura');
        }
      }

      if (this.gameMode === 'robot_invasion') {
        const mpSpot = resolveMazeCollision(balloon.x, balloon.z - 0.72, 0.36, grid, 0);
        if (this.robotsDefeated < 4) {
          // Before 4th tank robot: 50% chance for Bocal Nv.1
          if (Math.random() < 0.50) {
            this.spawnDynamicPickup('mouthpiece', mpSpot.x, mpSpot.z, {
              mouthpieceLevel: 1,
              label: MOUTHPIECE_SPECS[1].name,
              popFromX: balloon.x,
              popFromZ: balloon.z,
            });
            vantDrops.push(MOUTHPIECE_SPECS[1].shortName);
          }
        } else {
          // After 4th tank robot: 50% Bocal Nv.2, 35% Bocal Nv.3 (no more Nv.1!)
          const vRoll = Math.random();
          if (vRoll < 0.50) {
            this.spawnDynamicPickup('mouthpiece', mpSpot.x, mpSpot.z, {
              mouthpieceLevel: 2,
              label: MOUTHPIECE_SPECS[2].name,
              popFromX: balloon.x,
              popFromZ: balloon.z,
            });
            this.balloonsWithoutMouthpiece2 = 0;
            vantDrops.push(MOUTHPIECE_SPECS[2].shortName);
          } else if (vRoll < 0.85) {
            this.spawnDynamicPickup('mouthpiece', mpSpot.x, mpSpot.z, {
              mouthpieceLevel: 3,
              label: MOUTHPIECE_SPECS[3].name,
              popFromX: balloon.x,
              popFromZ: balloon.z,
            });
            this.hasDroppedMouthpiece3FromBalloon = true;
            this.balloonsWithoutMouthpiece3 = 0;
            vantDrops.push(MOUTHPIECE_SPECS[3].shortName);
          }
        }
      }

      this.showToast(`BALÃO VANT! Radar 10s · ${vantDrops.join(' · ')}!`, 'cyan');
      this.recordDartHit(dart, 'Balão VANT', points);
      this.emitRadar();
      this.emitHud();
      return;
    }

    // 0.4% base (+50% in Easy) chance on common balloons to drop POBRICKERS or Brown Capy!
    const balloonConsChance =
      this.gameMode === 'robot_invasion' ? 0.004 * this.getRobotDiffSpec().consumableChanceMult : 0.004;
    if (Math.random() < balloonConsChance) {
      const cKind: 'pobrickers' | 'brown_capy' =
        this.hasHealthMechanic() && Math.random() < 0.5 ? 'pobrickers' : 'brown_capy';
      const cAngle = Math.random() * Math.PI * 2;
      const cSpot = resolveMazeCollision(
        balloon.x + Math.cos(cAngle) * 0.78,
        balloon.z + Math.sin(cAngle) * 0.78,
        0.38,
        this.getCurrentGrid(),
      );
      this.spawnConsumablePickup(cKind, cSpot.x, cSpot.z, balloon.x, balloon.z);
    }

    // Independent chance for popped balloons to drop Red Health Pack (10% in Invasão Robótica, ONLY if HP <= threshold) or regular Boost (28%)
    let boostDropName: string | null = null;
    if (this.canDropHealing() && Math.random() < 0.10) {
      const bAngle = Math.random() * Math.PI * 2;
      const bSpot = resolveMazeCollision(
        balloon.x + Math.cos(bAngle) * 0.72,
        balloon.z + Math.sin(bAngle) * 0.72,
        0.38,
        this.getCurrentGrid(),
      );
      if (this.spawnHealthPackPickup(bSpot.x, bSpot.z, balloon.x, balloon.z)) {
        boostDropName = 'VIDA +20';
      }
    } else if (Math.random() < 0.28) {
      const bAngle = Math.random() * Math.PI * 2;
      const bSpot = resolveMazeCollision(
        balloon.x + Math.cos(bAngle) * 0.72,
        balloon.z + Math.sin(bAngle) * 0.72,
        0.38,
        this.getCurrentGrid(),
      );
      const bKind = this.spawnBoostPickup(bSpot.x, bSpot.z, balloon.x, balloon.z);
      boostDropName = BOOST_SPECS[bKind].shortName;
    }

    // 100% GUARANTEED extra item arcing cleanly out to the side (0.95..1.25m) IN ADDITION to the player's dart!
    const bonusRoll = Math.random();
    const toPlayerX = this.playerPos.x - balloon.x;
    const toPlayerZ = this.playerPos.z - balloon.z;
    const perpBase = Math.atan2(toPlayerZ, toPlayerX) + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
    const sideAngle = perpBase + (Math.random() - 0.5) * 0.55;
    const sideDist = 0.95 + Math.random() * 0.3;
    const bonusSpot = resolveMazeCollision(
      balloon.x + Math.cos(sideAngle) * sideDist,
      balloon.z + Math.sin(sideAngle) * sideDist,
      0.34,
      this.getCurrentGrid(),
    );

    let bonusLabel = '';
    const isRobotMode = this.gameMode === 'robot_invasion';

    // Invasão Robótica tiered mouthpiece progression with 6-balloon pity!
    let robotMouthpieceDropped = false;
    if (isRobotMode) {
      const mpSpot = resolveMazeCollision(
        balloon.x + Math.cos(sideAngle + 0.8) * 0.85,
        balloon.z + Math.sin(sideAngle + 0.8) * 0.85,
        0.36,
        this.getCurrentGrid(),
        0,
      );
      if (this.robotsDefeated >= 4) {
        const mp3Chance = this.hasDroppedMouthpiece3FromBalloon ? 0.20 : 0.25;
        if (this.balloonsWithoutMouthpiece3 >= 5 || Math.random() < mp3Chance) {
          this.balloonsWithoutMouthpiece3 = 0;
          this.hasDroppedMouthpiece3FromBalloon = true;
          this.spawnDynamicPickup('mouthpiece', mpSpot.x, mpSpot.z, {
            mouthpieceLevel: 3,
            label: MOUTHPIECE_SPECS[3].name,
            popFromX: balloon.x,
            popFromZ: balloon.z,
          });
          bonusLabel = MOUTHPIECE_SPECS[3].shortName;
          robotMouthpieceDropped = true;
        } else {
          this.balloonsWithoutMouthpiece3 += 1;
        }
      }
      if (!robotMouthpieceDropped && this.robotsDefeated >= 2) {
        if (this.balloonsWithoutMouthpiece2 >= 5 || Math.random() < 0.30) {
          this.balloonsWithoutMouthpiece2 = 0;
          this.spawnDynamicPickup('mouthpiece', mpSpot.x, mpSpot.z, {
            mouthpieceLevel: 2,
            label: MOUTHPIECE_SPECS[2].name,
            popFromX: balloon.x,
            popFromZ: balloon.z,
          });
          bonusLabel = MOUTHPIECE_SPECS[2].shortName;
          robotMouthpieceDropped = true;
        } else {
          this.balloonsWithoutMouthpiece2 += 1;
        }
      }
    }

    // Invasão Robótica: 30% Strips (+2), 20% Page (+1), Extra Dart (0% in Advanced/Hard, 2% Normal, 20% Easy), rest Accessories
    const bDiffSpec = this.getRobotDiffSpec();
    const stripCutoff = isRobotMode ? 0.30 : 0.28;
    const sheetCutoff = isRobotMode ? 0.50 : 0.52;
    const balloonAmmoCutoff = isRobotMode
      ? bDiffSpec.allowLooseAmmoDrops
        ? bDiffSpec.extraEasyAmmo
          ? 0.70
          : 0.52
        : 0.50
      : 0.72;
    if (!robotMouthpieceDropped && bonusRoll < stripCutoff) {
      this.spawnDynamicPickup('paper_strip', bonusSpot.x, bonusSpot.z, {
        stripAmount: 2,
        label: 'TIRAS DE PAPEL (+2)',
        popFromX: balloon.x,
        popFromZ: balloon.z,
      });
      bonusLabel = '+2 Tiras';
    } else if (!robotMouthpieceDropped && bonusRoll < sheetCutoff) {
      this.spawnDynamicPickup('paper_sheet', bonusSpot.x, bonusSpot.z, {
        label: 'FOLHA DE PAPEL (+1)',
        popFromX: balloon.x,
        popFromZ: balloon.z,
      });
      bonusLabel = '+1 Folha';
    } else if (!robotMouthpieceDropped && bonusRoll < balloonAmmoCutoff) {
      const extraDarts = isRobotMode ? 1 : 2;
      this.spawnDynamicPickup('ammo', bonusSpot.x, bonusSpot.z, {
        ammoAmount: extraDarts,
        label: extraDarts === 1 ? 'DARDO EXTRA (+1)' : `DARDOS EXTRAS (+${extraDarts})`,
        popFromX: balloon.x,
        popFromZ: balloon.z,
      });
      bonusLabel = extraDarts === 1 ? '+1 Dardo' : `+${extraDarts} Dardos`;
    } else if (!robotMouthpieceDropped) {
      const accRoll = Math.random();
      if (this.isCraftingEnabled() && !isRobotMode && accRoll < 0.18) {
        const sLvl: Exclude<ScissorsLevel, 0> = Math.random() < 0.35 ? 2 : 1;
        this.spawnDynamicPickup('scissors', bonusSpot.x, bonusSpot.z, {
          scissorsLevel: sLvl,
          label: SCISSORS_SPECS[sLvl].name,
          popFromX: balloon.x,
          popFromZ: balloon.z,
        });
        bonusLabel = SCISSORS_SPECS[sLvl].shortName;
      } else if (this.bagLevel < 3 && !isRobotMode && accRoll < 0.36) {
        this.spawnDynamicPickup('bag', bonusSpot.x, bonusSpot.z, {
          label: 'BOLSA DE SUPRIMENTOS (MELHORIA)',
          popFromX: balloon.x,
          popFromZ: balloon.z,
        });
        bonusLabel = 'Bolsa';
      } else if (accRoll < 0.55) {
        this.spawnDynamicPickup('quiver', bonusSpot.x, bonusSpot.z, {
          label: 'PORTA-DARDOS (+3 · RECARGA RÁPIDA)',
          popFromX: balloon.x,
          popFromZ: balloon.z,
        });
        bonusLabel = 'Porta-Dardos (+3)';
      } else if (accRoll < 0.80) {
        this.spawnDynamicPickup('drum', bonusSpot.x, bonusSpot.z, {
          label: 'TAMBOR IMPROVISADO (+6 · MIRA PESADA)',
          popFromX: balloon.x,
          popFromZ: balloon.z,
        });
        bonusLabel = 'Tambor (+6)';
      } else {
        const tiers: Exclude<MouthpieceLevel, 0>[] = isRobotMode ? [1] : [1, 2, 3];
        const tier = tiers[Math.floor(Math.random() * tiers.length)];
        this.spawnDynamicPickup('mouthpiece', bonusSpot.x, bonusSpot.z, {
          mouthpieceLevel: tier,
          label: MOUTHPIECE_SPECS[tier].name,
          popFromX: balloon.x,
          popFromZ: balloon.z,
        });
        bonusLabel = MOUTHPIECE_SPECS[tier].shortName;
      }
    }

    const extras = [boostDropName ? `Boost ${boostDropName}` : null, bonusLabel].filter(Boolean);
    this.showToast(
      extras.length > 0
        ? `BALÃO! +${points} pts (${shotDist.toFixed(1)}m) · Dardo + ${extras.join(' + ')}!`
        : `BALÃO ESTOURADO! +${points} pts (${shotDist.toFixed(1)}m) · Dardo caiu!`,
      'gold',
    );
    this.recordDartHit(dart, 'Balão', points);
    this.emitHud();
  }

  private handleTargetHit(
    target: FloatingTarget,
    dart: FlyingDart,
    worldHitPoint: THREE.Vector3,
    radialDist: number,
  ) {
    this.shotsHit += 1;
    const normR = radialDist / Math.max(0.05, target.radius);
    const isBullseye = normR <= 0.32;
    const basePoints = isBullseye ? 100 : normR <= 0.65 ? 60 : 30;

    // Dynamic Distance × Target Size scoring system!
    const shotDist = dart.originPos.distanceTo(worldHitPoint);
    const distMult =
      shotDist < 8 ? Math.max(0.5, shotDist / 8) : Math.min(3.0, 1.0 + (shotDist - 8) * 0.08);
    const sizeSpec = TARGET_SIZE_SPECS[target.sizeTier];
    const points = Math.max(10, Math.round(basePoints * distMult * sizeSpec.scoreMult));

    this.score += points;
    if (isBullseye) this.bullseyes += 1;

    this.hitMarker = isBullseye ? 'bullseye' : 'hit';
    this.hitMarkerTimer = 0.28;
    this.sound.playTargetHit(isBullseye);
    this.triggerGamepadRumble(isBullseye ? 130 : 80, isBullseye ? 0.45 : 0.25, isBullseye ? 0.5 : 0.2);
    this.spawnImpactBurst(worldHitPoint, isBullseye);

    this.worldDynamicGroup.remove(dart.mesh);
    const localPos = target.group.worldToLocal(worldHitPoint.clone());
    localPos.z = Math.sign(localPos.z || 1) * 0.055;
    dart.mesh.position.copy(localPos);
    dart.mesh.rotation.set(0, localPos.z > 0 ? 0 : Math.PI, 0);
    target.group.add(dart.mesh);
    target.stuckDarts.push(dart.mesh);

    target.state = 'hit_spin';
    target.hitTimer = 0;
    target.spinSpeed = isBullseye ? 18 : 13;
    if (this.multiplayerMode === 'coop') {
      this.mpCallbacks?.onCoopEntityHit('target', target.id, points);
    }

    this.showToast(
      `${isBullseye ? 'NO CENTRO!' : 'ALVO ATINGIDO!'} +${points} pts · ${sizeSpec.label} (${sizeSpec.scoreMult}x) · ${shotDist.toFixed(1)}m`,
      isBullseye ? 'gold' : 'default',
    );
    this.recordDartHit(dart, isBullseye ? 'Alvo no Centro' : 'Alvo', points);
    this.emitHud();
  }

  private settleCrumpledDartOnFloor(dart: FlyingDart) {
    this.worldDynamicGroup.remove(dart.mesh);
    const crumpled = createCrumpledDartMesh(this.weaponMats, 1.38);
    crumpled.position.set(dart.pos.x, 0.018, dart.pos.z);
    crumpled.rotation.set(0, Math.random() * Math.PI * 2, 0);
    this.worldDynamicGroup.add(crumpled);
    this.crumpledDarts.push(crumpled);

    if (this.crumpledDarts.length > 50) {
      const oldest = this.crumpledDarts.shift();
      if (oldest) this.worldDynamicGroup.remove(oldest);
    }
  }

  private updatePickupsAndProximity(dt: number, elapsed: number) {
    let prompt: string | null = null;
    let promptTone: 'default' | 'better' | 'worse' | 'item' | 'crate' = 'default';
    const active = this.getActiveWeapon();
    const keyLbl =
      this.settings.inputDisplayMode === 'gamepad'
        ? formatGamepadButtonLabel(
            this.settings.gamepadBindings.interact,
            this.settings.gamepadIconStyle,
          )
        : formatKeyCodeLabel(this.settings.interactKey);

    // 1. Supply chests (prompts are resolved canonically by crosshair aim at the end of this method!)
    for (const ch of this.chests) {
      if (ch.opened) continue;
      const dist = Math.hypot(this.playerPos.x - ch.x, this.playerPos.z - ch.z);
      if (dist <= 3.0) {
        prompt = `[${keyLbl}] Abrir Baú de Suprimentos`;
        promptTone = 'crate';
        break;
      }
    }

    // 2. Floor weapons, attachments, bags, paper drops & loose darts
    for (const p of this.pickups) {
      if (p.collected) continue;

      // Smooth parabolic pop-out arc when emerging from an opened hollow chest or popped balloon
      let popArcY = 0;
      if (
        p.popProgress !== undefined &&
        p.popProgress < 1 &&
        p.popFromX !== undefined &&
        p.popFromZ !== undefined
      ) {
        p.popProgress = Math.min(1, p.popProgress + dt / 0.58);
        const ease = 1 - Math.pow(1 - p.popProgress, 3);
        const curX = THREE.MathUtils.lerp(p.popFromX, p.x, ease);
        const curZ = THREE.MathUtils.lerp(p.popFromZ, p.z, ease);
        const startY = p.popFromY ?? 0;
        const baseY = THREE.MathUtils.lerp(startY, 0, ease);
        popArcY = baseY + Math.sin(p.popProgress * Math.PI) * (startY > 0.2 ? 0.52 : 0.62);
        p.group.position.set(curX, 0, curZ);
      }

      const floatChild = p.group.getObjectByName('pickupFloat');
      if (floatChild) {
        floatChild.rotation.y = elapsed * 1.25;
        floatChild.position.y = 0.58 + popArcY + Math.sin(elapsed * 2.4 + p.x) * 0.09;
      }

      if (p.kind === 'weapon') {
        const arrow = p.group.getObjectByName('comparisonArrow');
        if (arrow) {
          arrow.position.y = 1.26 + popArcY + Math.sin(elapsed * 3.8 + p.z) * 0.08;
          arrow.rotation.y = elapsed * 2.2;
        }
      }

      const dist = Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z);
      const popSettled = p.popProgress === undefined || p.popProgress >= 0.85;

      if (p.kind === 'weapon' && p.weaponLevel) {
        if (dist <= 3.2 && !prompt) {
          const isBetter = p.weaponLevel > active.level;
          const isSame = p.weaponLevel === active.level;
          const actionLabel =
            this.weaponSlots[1] === null
              ? `[${keyLbl}] Pegar no Slot 2: ${p.label}`
              : `[${keyLbl}] Trocar ${WEAPON_SPECS[active.level].shortName} por ${p.label}`;
          const stripCand = this.getFloorWeaponStripCandidate(p);
          const basePrompt = isSame ? actionLabel : `${actionLabel} — ${isBetter ? '▲ MELHOR' : '▼ PIOR'}`;
          prompt = stripCand
            ? `${basePrompt} · [Segurar ${keyLbl}] Coletar ${stripCand.shortLabel}`
            : basePrompt;
          promptTone = isSame ? 'item' : isBetter ? 'better' : 'worse';
        }
      } else if (p.kind === 'mouthpiece' && p.mouthpieceLevel) {
        const supports = WEAPON_SPECS[active.level].supportsMouthpiece;
        const isUpgrade = p.mouthpieceLevel > active.mouthpieceLevel;
        const canAutoLoot = !p.noAutoLootUntil || this.elapsedSeconds >= p.noAutoLootUntil;
        if (
          supports &&
          this.settings.autoLootAttachments &&
          !active.blockAutoUpgradeMouthpiece &&
          canAutoLoot &&
          popSettled &&
          dist <= 1.25 &&
          isUpgrade
        ) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt = !supports
            ? `${WEAPON_SPECS[active.level].shortName} não suporta bocal (troque de arma [2/3])`
            : active.mouthpieceLevel === 0
              ? `[${keyLbl}] Equipar na arma atual: ${p.label}`
              : `[${keyLbl}] Trocar bocal da arma atual por ${p.label}`;
          promptTone = !supports ? 'worse' : isUpgrade ? 'better' : 'item';
        }
      } else if (p.kind === 'quiver' || p.kind === 'drum' || p.kind === 'belt') {
        const supports = WEAPON_SPECS[active.level].supportsAttachments;
        const targetHolder: AmmoHolderKind = p.kind;
        const alreadySame = active.ammoHolder === targetHolder;
        const holderRank: Record<AmmoHolderKind, number> = { none: 0, quiver: 1, drum: 2, belt: 3 };
        const isHolderUpgrade = holderRank[targetHolder] > holderRank[active.ammoHolder];
        const canAutoLoot = !p.noAutoLootUntil || this.elapsedSeconds >= p.noAutoLootUntil;
        if (
          supports &&
          this.settings.autoLootAttachments &&
          !active.blockAutoUpgradeAmmoHolder &&
          canAutoLoot &&
          popSettled &&
          dist <= 1.25 &&
          isHolderUpgrade
        ) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt = !supports
            ? `${WEAPON_SPECS[active.level].shortName} não suporta suporte de munição (troque de arma [2/3])`
            : alreadySame
              ? `Arma atual já possui ${AMMO_HOLDER_SPECS[targetHolder].shortName} (troque de arma [2/3])`
              : active.ammoHolder === 'none'
                ? `[${keyLbl}] Equipar na arma atual: ${p.label}`
                : `[${keyLbl}] Trocar acessório da arma atual por ${p.label}`;
          promptTone = !supports || alreadySame ? 'worse' : 'item';
        }
      } else if (p.kind === 'bag') {
        if (
          this.settings.autoLootAttachments &&
          popSettled &&
          dist <= 1.25 &&
          this.bagLevel < 3
        ) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt =
            this.bagLevel < 3
              ? `[${keyLbl}] Pegar ${BAG_SPECS[(this.bagLevel + 1) as BagLevel].name}`
              : 'Bolsa já está no nível máximo (Nv.3)';
          promptTone = this.bagLevel < 3 ? 'better' : 'worse';
        }
      } else if (p.kind === 'scissors') {
        const nextLvl = (p.scissorsLevel ?? 1) as Exclude<ScissorsLevel, 0>;
        const isUpgrade = nextLvl > this.scissorsLevel;
        if (
          this.settings.autoLootAttachments &&
          popSettled &&
          dist <= 1.25 &&
          isUpgrade
        ) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt = isUpgrade
            ? `[${keyLbl}] Pegar ${SCISSORS_SPECS[nextLvl].name}`
            : `Já possui ${SCISSORS_SPECS[this.scissorsLevel].shortName} (igual ou melhor)`;
          promptTone = isUpgrade ? 'better' : 'worse';
        }
      } else if (p.kind === 'paper_sheet') {
        if (
          this.settings.autoLootPaper &&
          popSettled &&
          dist <= 1.25 &&
          this.paperSheets < this.getPaperSheetsMax()
        ) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt =
            this.paperSheets < this.getPaperSheetsMax()
              ? `[${keyLbl}]${this.settings.autoLootPaper ? ' ou passe por cima' : ''}: ${p.label}`
              : `Limite de folhas atingido (${this.paperSheets}/${this.getPaperSheetsMax()})`;
          promptTone = this.paperSheets < this.getPaperSheetsMax() ? 'item' : 'worse';
        }
      } else if (p.kind === 'paper_strip') {
        if (
          this.settings.autoLootPaper &&
          popSettled &&
          dist <= 1.25 &&
          this.paperStrips < this.getPaperStripsMax()
        ) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt =
            this.paperStrips < this.getPaperStripsMax()
              ? `[${keyLbl}]${this.settings.autoLootPaper ? ' ou passe por cima' : ''}: ${p.label}`
              : `Limite de tiras atingido (${this.paperStrips}/${this.getPaperStripsMax()})`;
          promptTone = this.paperStrips < this.getPaperStripsMax() ? 'item' : 'worse';
        }
      } else if (p.kind === 'health_pack') {
        if (popSettled && dist <= 1.25 && this.playerHealth < this.playerMaxHealth) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt =
            this.playerHealth < this.playerMaxHealth
              ? `[${keyLbl}] ou passe por cima: ${p.label}`
              : 'Vida já está cheia (100/100)';
          promptTone = this.playerHealth < this.playerMaxHealth ? 'better' : 'default';
        }
      } else if (p.kind === 'brown_capy' || p.kind === 'pobrickers') {
        const maxCap = this.getConsumablesMax();
        const cur = p.kind === 'pobrickers' ? this.pobrickersCount : this.brownCapyCount;
        if (popSettled && dist <= 1.32 && cur < maxCap) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt =
            cur < maxCap
              ? `[${keyLbl}] ou passe por cima: ${p.label} (${cur}/${maxCap})`
              : `Bolsa cheia de ${p.kind === 'pobrickers' ? 'POBRICKERS' : 'Brown Capy'} (${cur}/${maxCap})`;
          promptTone = cur < maxCap ? 'better' : 'worse';
        }
      } else if (
        p.kind === 'boost_stamina' ||
        p.kind === 'boost_combat' ||
        p.kind === 'boost_craft'
      ) {
        if (popSettled && dist <= 1.32) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt = `[${keyLbl}] ou passe por cima: ${p.label}`;
          promptTone = 'better';
        }
      } else {
        if (
          this.settings.autoLootDarts &&
          popSettled &&
          dist <= 1.25 &&
          this.getActiveTotalDartSpace() > 0
        ) {
          this.collectNonWeaponPickup(p);
        } else if (dist <= 2.9 && !prompt) {
          prompt =
            this.getActiveTotalDartSpace() > 0
              ? `[${keyLbl}]${this.settings.autoLootDarts ? ' ou passe por cima' : ''}: ${p.label}`
              : 'Bolsa cheia — segure [R] para abastecer o suporte lateral';
          promptTone = this.getActiveTotalDartSpace() > 0 ? 'item' : 'worse';
        }
      }
    }

    // 3. Floor paper sheets & wooden crafting crates (Modo Livre only!)
    if (this.isCraftingEnabled()) {
      for (const s of this.paperSheetsOnFloor) {
        if (s.collected) {
          if (s.respawnTimer > 0) {
            s.respawnTimer -= dt;
          } else {
            const distAway = Math.hypot(this.playerPos.x - s.x, this.playerPos.z - s.z);
            if (distAway > 12) {
              s.collected = false;
              s.mesh.visible = true;
            }
          }
          continue;
        }
        const dist = Math.hypot(this.playerPos.x - s.x, this.playerPos.z - s.z);
        if (
          this.settings.autoLootPaper &&
          dist <= 1.25 &&
          this.paperSheets < this.getPaperSheetsMax()
        ) {
          this.collectFloorPaperSheet(s);
        } else if (dist <= 2.6 && !prompt) {
          prompt =
            this.paperSheets < this.getPaperSheetsMax()
              ? `[${keyLbl}]${this.settings.autoLootPaper ? ' ou passe por cima' : ''}: Coletar Folha de Papel`
              : `Limite de folhas atingido (${this.paperSheets}/${this.getPaperSheetsMax()})`;
          promptTone = this.paperSheets < this.getPaperSheetsMax() ? 'item' : 'worse';
        }
      }

      if (!prompt) {
        for (const c of CRATE_WORKBENCHES) {
          const dist = Math.hypot(this.playerPos.x - c.x, this.playerPos.z - c.z);
          if (dist <= 2.45) {
            if (this.paperSheets > 0 || this.paperStrips > 0) {
              prompt = `[${keyLbl}] Usar Mesa de Bar — Bancada de Dardos (${this.paperSheets} folha${this.paperSheets === 1 ? '' : 's'}, ${this.paperStrips} tira${this.paperStrips === 1 ? '' : 's'})`;
            } else {
              prompt = `[${keyLbl}] Usar Mesa de Bar — Bancada de Dardos`;
            }
            promptTone = 'crate';
            break;
          }
        }
      }
    }

    // 4. Dropped target/balloon darts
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
      if (this.settings.autoLootDarts && dist <= 1.38 && this.getActiveTotalDartSpace() > 0) {
        this.collectDroppedDart(d);
      } else if (dist <= 2.8 && !prompt) {
        prompt =
          this.getActiveTotalDartSpace() > 0
            ? `[${keyLbl}]${this.settings.autoLootDarts ? ' ou passe por cima' : ''}: Recuperar Dardo (+1)`
            : 'Bolsa cheia — segure [R] para abastecer o suporte lateral';
        promptTone = this.getActiveTotalDartSpace() > 0 ? 'item' : 'worse';
      }
    }

    // Canonical crosshair-guided interaction prompt (exact match with tryManualCollectOrSwap!)
    prompt = null;
    promptTone = 'default';
    const focused = this.findCanonicalInteractable();
    if (focused) {
      if (focused.type === 'gallery_item') {
        const w = focused.item;
        if (w.kind === 'ammo_station') {
          prompt = `[${keyLbl}] Reabastecer Munição`;
          promptTone = 'crate';
        } else if (w.kind === 'notebook') {
          if (this.isGalleryNotebookLocked()) {
            prompt = 'Aguarde os alvos se reerguerem...';
            promptTone = 'worse';
          } else {
            prompt = this.galleryInfiniteMode
              ? `[${keyLbl}] Caderno: Mudar para MODO PADRÃO (alvos ficam caídos)`
              : `[${keyLbl}] Caderno: Mudar para MODO INFINITO (reerguem em 10s)`;
            promptTone = 'crate';
          }
        } else if (w.kind === 'weapon') {
          prompt = `[${keyLbl}] Trocar para ${w.label}`;
          promptTone = 'better';
        } else if (w.kind === 'quiver' || w.kind === 'drum' || w.kind === 'belt' || w.kind === 'mouthpiece') {
          prompt = `[${keyLbl}] Anexar ${w.label}`;
          promptTone = 'item';
        } else if (w.kind === 'boost') {
          prompt = `[${keyLbl}] Ativar ${w.label}`;
          promptTone = 'better';
        } else if (w.kind === 'consumable') {
          const cur = w.consumableKind === 'brown_capy' ? this.brownCapyCount : this.pobrickersCount;
          const maxCap = this.getConsumablesMax();
          prompt =
            cur >= maxCap
              ? `Bolsa cheia de ${w.label} (${cur}/${maxCap})`
              : `[${keyLbl}] Coletar ${w.label} (${cur}/${maxCap})`;
          promptTone = cur >= maxCap ? 'worse' : 'item';
        }
      } else if (focused.type === 'can_ammo') {
        prompt = `[${keyLbl}] Recarregar Munição Completa (∞ Ilimitada)`;
        promptTone = 'crate';
      } else if (focused.type === 'chest') {
        prompt = `[${keyLbl}] Abrir Baú de Suprimentos`;
        promptTone = 'crate';
      } else if (focused.type === 'paper_sheet') {
        prompt =
          this.paperSheets < this.getPaperSheetsMax()
            ? `[${keyLbl}] Coletar Folha de Papel`
            : `Limite de folhas atingido (${this.paperSheets}/${this.getPaperSheetsMax()})`;
        promptTone = this.paperSheets < this.getPaperSheetsMax() ? 'item' : 'worse';
      } else if (focused.type === 'workbench') {
        prompt =
          this.paperSheets > 0 || this.paperStrips > 0
            ? `[${keyLbl}] Usar Mesa de Bar — Bancada de Dardos (${this.paperSheets} folha${this.paperSheets === 1 ? '' : 's'}, ${this.paperStrips} tira${this.paperStrips === 1 ? '' : 's'})`
            : `[${keyLbl}] Usar Mesa de Bar — Bancada de Dardos`;
        promptTone = 'crate';
      } else if (focused.type === 'dropped_dart') {
        prompt =
          this.getActiveTotalDartSpace() > 0
            ? `[${keyLbl}] Recuperar Dardo (+1)`
            : 'Bolsa cheia — segure [R] para abastecer o suporte lateral';
        promptTone = this.getActiveTotalDartSpace() > 0 ? 'item' : 'worse';
      } else if (focused.type === 'pickup') {
        const p = focused.pickup;
        if (p.kind === 'weapon' && p.weaponLevel) {
          const isBetter = p.weaponLevel > active.level;
          const isSame = p.weaponLevel === active.level;
          const actionLabel =
            this.weaponSlots[1] === null
              ? `[${keyLbl}] Pegar no Slot 2: ${p.label}`
              : `[${keyLbl}] Trocar ${WEAPON_SPECS[active.level].shortName} por ${p.label}`;
          const stripCand = this.getFloorWeaponStripCandidate(p);
          const basePrompt = isSame ? actionLabel : `${actionLabel} — ${isBetter ? '▲ MELHOR' : '▼ PIOR'}`;
          prompt = stripCand
            ? `${basePrompt} · [Segurar ${keyLbl}] Coletar ${stripCand.shortLabel}`
            : basePrompt;
          promptTone = isSame ? 'item' : isBetter ? 'better' : 'worse';
        } else if (p.kind === 'mouthpiece' && p.mouthpieceLevel) {
          const supports = WEAPON_SPECS[active.level].supportsMouthpiece;
          const isUpgrade = p.mouthpieceLevel > active.mouthpieceLevel;
          prompt = !supports
            ? `${WEAPON_SPECS[active.level].shortName} não suporta bocal (troque de arma [2/3])`
            : active.mouthpieceLevel === 0
              ? `[${keyLbl}] Equipar na arma atual: ${p.label}`
              : `[${keyLbl}] Trocar bocal da arma atual por ${p.label}`;
          promptTone = !supports ? 'worse' : isUpgrade ? 'better' : 'item';
        } else if (p.kind === 'quiver' || p.kind === 'drum' || p.kind === 'belt') {
          const supports = WEAPON_SPECS[active.level].supportsAttachments;
          prompt = !supports
            ? `${WEAPON_SPECS[active.level].shortName} não aceita suporte lateral`
            : `[${keyLbl}] Equipar ${p.label}`;
          promptTone = !supports ? 'worse' : 'item';
        } else {
          prompt = `[${keyLbl}] Coletar ${p.label}`;
          promptTone = 'item';
        }
      }
    }

    // Update interactive 3D blue holograms (Notebook selector in Galeria de Tiro & Craft table indicator!)
    if (this.galleryNotebookHoloGroup) {
      const showNotebookHolo =
        this.gameMode === 'gallery_range' &&
        !this.isGalleryNotebookLocked() &&
        focused?.type === 'gallery_item' &&
        focused.item.kind === 'notebook';
      this.galleryNotebookHoloGroup.visible = showNotebookHolo;
      if (showNotebookHolo) {
        if (this.lastNotebookHoloKey !== keyLbl) {
          this.lastNotebookHoloKey = keyLbl;
          this.gallerySetNotebookMode?.(this.galleryInfiniteMode, keyLbl);
        }
        const bob = Math.sin(elapsed * 2.8) * 0.014;
        this.galleryNotebookHoloGroup.position.y = focused.item.y + 0.30 + bob;
        this.galleryNotebookHoloGroup.lookAt(
          this.camera.position.x,
          this.galleryNotebookHoloGroup.position.y,
          this.camera.position.z,
        );
      }
    }

    if (focused?.type === 'workbench' && this.phase === 'playing') {
      this.updateCraftTableHologram(focused.crate, keyLbl, elapsed);
    } else if (this.craftHoloGroup) {
      this.craftHoloGroup.visible = false;
    }

    this.nearbyPrompt = prompt;
    this.nearbyPromptTone = promptTone;
  }

  /** Lazily creates and updates a clean floating button prompt above a targeted crafting workbench */
  private updateCraftTableHologram(crate: CrateWorkbenchDef, keyLbl: string, elapsed: number) {
    if (!this.craftHoloGroup) {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 160;
      this.craftHoloCanvas = canvas;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.craftHoloTex = tex;

      const grp = new THREE.Group();
      const panelGeo = new THREE.PlaneGeometry(0.19, 0.19);
      const panelMat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 1.0,
        alphaTest: 0.02,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const panel = new THREE.Mesh(panelGeo, panelMat);
      grp.add(panel);

      grp.visible = false;
      this.scene.add(grp);
      this.craftHoloGroup = grp;
    }

    const useGamepad = this.settings.inputDisplayMode === 'gamepad';
    const gpBtn = this.settings.gamepadBindings.interact;
    const gpStyle = this.settings.gamepadIconStyle;
    const holoCacheKey = useGamepad ? `gp:${gpStyle}:${gpBtn}` : `kb:${keyLbl}`;

    if (this.lastCraftHoloKey !== holoCacheKey && this.craftHoloCanvas && this.craftHoloTex) {
      this.lastCraftHoloKey = holoCacheKey;
      const ctx = this.craftHoloCanvas.getContext('2d')!;
      const w = 160;
      const h = 160;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;

      if (useGamepad) {
        // Exact same controller button icons used in the Settings menu (GamepadIcons.tsx)
        if (gpBtn >= 0 && gpBtn <= 3) {
          const rOuter = 44;
          const rInner = 37;
          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 5;
          if (gpStyle === 'ps') {
            const colors = ['#60a5fa', '#f87171', '#f472b6', '#4ade80']; // Cross, Circle, Square, Triangle
            const c = colors[gpBtn];
            ctx.beginPath();
            ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
            ctx.fillStyle = '#181715';
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.lineWidth = 7;
            ctx.strokeStyle = '#090807';
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
            ctx.fillStyle = '#232220';
            ctx.fill();
            ctx.lineWidth = 4;
            ctx.strokeStyle = c;
            ctx.globalAlpha = 0.6;
            ctx.stroke();
            ctx.globalAlpha = 1;

            ctx.strokeStyle = c;
            ctx.lineWidth = 8.5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            if (gpBtn === 0) {
              ctx.beginPath();
              ctx.moveTo(cx - 16, cy - 16);
              ctx.lineTo(cx + 16, cy + 16);
              ctx.moveTo(cx + 16, cy - 16);
              ctx.lineTo(cx - 16, cy + 16);
              ctx.stroke();
            } else if (gpBtn === 1) {
              ctx.beginPath();
              ctx.arc(cx, cy, 18.5, 0, Math.PI * 2);
              ctx.stroke();
            } else if (gpBtn === 2) {
              ctx.beginPath();
              ctx.roundRect(cx - 17, cy - 17, 34, 34, 4);
              ctx.stroke();
            } else {
              ctx.beginPath();
              ctx.moveTo(cx, cy - 19);
              ctx.lineTo(cx + 19.5, cy + 15.5);
              ctx.lineTo(cx - 19.5, cy + 15.5);
              ctx.closePath();
              ctx.stroke();
            }
          } else {
            // Modelo X (A, B, X, Y)
            const xMeta: Record<number, { letter: string; color: string; bg: string }> = {
              0: { letter: 'A', color: '#86efac', bg: '#166534' },
              1: { letter: 'B', color: '#fca5a5', bg: '#991b1b' },
              2: { letter: 'X', color: '#93c5fd', bg: '#1e40af' },
              3: { letter: 'Y', color: '#fde047', bg: '#854d0e' },
            };
            const m = xMeta[gpBtn];
            ctx.beginPath();
            ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
            ctx.fillStyle = '#141312';
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.lineWidth = 7;
            ctx.strokeStyle = '#090807';
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
            ctx.fillStyle = m.bg;
            ctx.fill();
            ctx.lineWidth = 4.5;
            ctx.strokeStyle = m.color;
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.font = '900 46px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(m.letter, cx, cy + 2);
          }
          ctx.restore();
        } else {
          // Bumpers / triggers / stick clicks matching GamepadIcons.tsx
          const btnLabel = formatGamepadButtonLabel(gpBtn, gpStyle);
          const isStick = gpBtn === 10 || gpBtn === 11;
          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 5;
          if (isStick) {
            ctx.beginPath();
            ctx.arc(cx, cy, 42, 0, Math.PI * 2);
            ctx.fillStyle = '#181715';
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.lineWidth = 6;
            ctx.strokeStyle = '#d6b47c';
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx, cy, 29, 0, Math.PI * 2);
            ctx.fillStyle = '#2c2925';
            ctx.fill();
            ctx.fillStyle = '#fef3c7';
            ctx.font = '900 32px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(btnLabel, cx, cy + 2);
          } else {
            const pillW = Math.min(138, Math.max(96, btnLabel.length * 26 + 38));
            const pillH = 66;
            ctx.fillStyle = '#262421';
            ctx.strokeStyle = gpBtn === 6 || gpBtn === 7 ? '#fbbf24' : '#d6b47c';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.roundRect(cx - pillW / 2, cy - pillH / 2, pillW, pillH, 18);
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.stroke();
            ctx.fillStyle = '#fef3c7';
            ctx.font = '900 34px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(btnLabel, cx, cy + 2);
          }
          ctx.restore();
        }
      } else {
        // PC Keyboard: black square keycap with subtle 3D depth + crisp white letter
        const keyW = Math.min(132, Math.max(82, keyLbl.length * 26 + 38));
        const keyH = 82;
        const depth = 7;
        const x0 = cx - keyW / 2;
        const y0 = cy - keyH / 2 - depth * 0.4;

        // Soft drop shadow + subtle 3D keycap base (low depth)
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.roundRect(x0, y0 + depth, keyW, keyH, 14);
        ctx.fill();
        ctx.restore();

        // Top keycap face
        const topGrad = ctx.createLinearGradient(0, y0, 0, y0 + keyH);
        topGrad.addColorStop(0, '#222226');
        topGrad.addColorStop(1, '#121215');
        ctx.fillStyle = topGrad;
        ctx.beginPath();
        ctx.roundRect(x0, y0, keyW, keyH, 14);
        ctx.fill();

        // Crisp dark key rim + subtle top specular edge
        ctx.strokeStyle = '#3f3f46';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x0 + 1.5, y0 + 1.5, keyW - 3, keyH - 3, 12.5);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x0 + 14, y0 + 4);
        ctx.lineTo(x0 + keyW - 14, y0 + 4);
        ctx.stroke();

        // Normal clean white letter
        const fontSize = keyLbl.length > 2 ? 32 : 44;
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(keyLbl, cx, y0 + keyH / 2 + 1);
      }

      this.craftHoloTex.needsUpdate = true;
    }

    const bob = Math.sin(elapsed * 2.6) * 0.015;
    this.craftHoloGroup.visible = true;
    this.craftHoloGroup.position.set(crate.x, crate.size + 0.30 + bob, crate.z);
    this.craftHoloGroup.lookAt(
      this.camera.position.x,
      this.craftHoloGroup.position.y,
      this.camera.position.z,
    );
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

    const craftBoost = this.hasBoost('craft');
    this.craftingRig.update(
      dt,
      this.craftingStage,
      progress,
      this.paperStrips,
      {
        onPlayCutSound: () => this.sound.playPaperCut(),
        onPlayPaperRustle: () => this.sound.playPaperRustle(),
        onPlayPaperFold: () => this.sound.playPaperFold(),
        onPlayDartLick: () => this.sound.playDartLickSeal(craftBoost),
      },
      craftBoost,
    );

    if (this.craftingStage === 'slicing' && progress >= 1) {
      this.paperStrips = Math.min(this.getPaperStripsMax(), this.paperStrips + 4);
      this.craftingStage = 'idle';
      this.craftingTimer = 0;
      this.craftingRig.syncStackVisibility(this.paperStrips);
      this.sound.playPaperRustle();
      this.showToast(
        `Folha recortada em 4 tiras (${this.paperStrips}/${this.getPaperStripsMax()})! Clique nas tiras para criar dardos.`,
        'gold',
      );
      this.emitHud();
    } else if (this.craftingStage === 'folding' && progress >= 1) {
      this.craftingStage = 'flying_to_hud';
      this.craftingTimer = 0;
      this.craftingDuration = craftBoost ? 0.36 : 0.56;
      this.sound.playCraftComplete();
      this.emitHud();
    } else if (this.craftingStage === 'flying_to_hud' && progress >= 1) {
      this.addDartsToPlayer(1);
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

  /** MODO LATAS: Refills 100% of carry capacity (reserve bag + weapon holder + chamber) from the unlimited ammo station */
  private refillAllCanRangeAmmo() {
    const active = this.getActiveWeapon();
    const spec = WEAPON_SPECS[active.level];
    const holderCap =
      active.ammoHolder !== 'none' ? AMMO_HOLDER_SPECS[active.ammoHolder].capacity : 0;
    const maxReserve = this.getReserveMax();

    const alreadyFull =
      this.reserveDarts >= maxReserve &&
      active.holderDarts >= holderCap &&
      active.loadedDarts >= spec.capacity;

    this.reserveDarts = maxReserve;
    if (holderCap > 0) {
      active.holderDarts = holderCap;
    }
    if (active.loadedDarts < spec.capacity) {
      active.loadedDarts = spec.capacity;
    }

    if (this.activeSlot !== 1) {
      this.rebuildEquippedWeaponMesh();
    }

    this.sound.playPickup('dart');
    this.ammoPulseId += 1;
    this.showToast(
      alreadyFull
        ? `Munição já está cheia! (${this.reserveDarts}/${maxReserve} na bolsa)`
        : `Munição 100% recarregada! (${this.reserveDarts} bolsa + ${active.holderDarts} suporte)`,
      'cyan',
    );
    this.emitHud();
  }

  /** MODO LATAS: Handles a dart striking a standing 3D Conservas tin can */
  private handleCanHit(
    can: (typeof this.canTargets)[number],
    dart: FlyingDart,
    hitPoint: THREE.Vector3,
  ) {
    this.worldDynamicGroup.remove(dart.mesh);

    const distMeters = dart.originPos.distanceTo(hitPoint);
    const isLongShot = distMeters >= 55;

    can.state = 'knocked';
    const dir = dart.vel.clone().normalize();
    const knockSpeed = 8.0 + Math.random() * 3.2;
    can.vel.set(
      dir.x * knockSpeed + (Math.random() - 0.5) * 2.4,
      3.6 + Math.random() * 1.8,
      dir.z * knockSpeed + (Math.random() - 0.5) * 1.4,
    );
    can.angVel.set(
      (Math.random() - 0.5) * 16,
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 16,
    );

    // Check if any upper can was stacked on top of this can -> let it drop upright onto the surface below!
    for (const other of this.canTargets) {
      if (other.id === can.id || other.state !== 'standing') continue;
      const horizDist = Math.hypot(other.x - can.x, other.z - can.z);
      if (other.y >= can.y + can.height * 0.7 && horizDist <= (can.radius + other.radius) * 1.35) {
        other.state = 'falling_upright';
        other.vel.set(0, 0, 0);
      }
    }

    // Metallic puff/spark particles at impact point
    for (let k = 0; k < 6; k++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.puffSprite,
        color: k < 2 ? 0xfde68a : 0xe2e8f0,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(hitPoint);
      sprite.scale.setScalar(0.11);
      this.worldDynamicGroup.add(sprite);
      this.particles.push({
        sprite,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.6,
          1.2 + Math.random() * 2.2,
          (Math.random() - 0.5) * 3.6,
        ),
        life: 0,
        maxLife: 0.36,
        startScale: 0.1,
        endScale: 0.28,
        gravity: 6.5,
      });
    }

    this.shotsHit += 1;
    this.targetsDestroyedCount += 1;
    const distMult = THREE.MathUtils.clamp(distMeters / 30, 0.8, 3.8);
    const pts = Math.round(100 * distMult);
    this.score += pts;
    if (isLongShot) {
      this.bullseyes += 1;
    }

    this.hitMarker = isLongShot ? 'bullseye' : 'hit';
    this.hitMarkerTimer = 0.22;
    this.sound.playCanHit(distMeters);
    this.showToast(
      `Lata derrubada! (${distMeters.toFixed(0)}m · +${pts} pts)`,
      isLongShot ? 'gold' : 'default',
    );

    this.checkVictoryCondition();
    this.emitHud();
    this.emitRadar();
  }

  private isGalleryNotebookLocked(): boolean {
    return (
      this.gameMode === 'gallery_range' &&
      !this.galleryInfiniteMode &&
      (this.galleryAutoResetTimer > 0 || this.galleryAwaitingRiseLock)
    );
  }

  private syncGalleryScoreboard() {
    this.galleryUpdateScoreboard?.({
      lastSeconds: this.galleryLastRunSeconds,
      bestSeconds: this.galleryBestRunSeconds,
      history: this.galleryRunHistory,
    });
  }

  private formatGalleryRunSeconds(totalSeconds: number): string {
    const clamped = Math.max(0, totalSeconds);
    const mins = Math.floor(clamped / 60);
    const secs = Math.floor(clamped % 60);
    const tenths = Math.floor((clamped * 10) % 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  }

  /** GALERIA DE TIRO: Handles a dart hit on a motorized rail target */
  private handleGalleryTargetHit(
    target: GalleryRailTarget,
    dart: FlyingDart,
    hitPos: THREE.Vector3,
  ) {
    this.shotsHit += 1;
    this.targetsDestroyedCount += 1;
    const pts = Math.round(50 + target.rangeMeters * 6);
    this.score += pts;
    this.hitMarker = 'bullseye';
    this.hitMarkerTimer = 0.28;
    this.sound.playGalleryTargetKnockdown(target.rangeMeters);
    this.triggerGamepadRumble(110, 0.35, 0.3);
    this.spawnImpactBurst(hitPos, true, target.variant === 'circle' ? 0xfacc15 : 0xd97706);
    this.worldDynamicGroup.remove(dart.mesh);

    // Knock the hinged stem backward (+X rotation tilts top toward +Z away from player)
    target.state = 'falling';
    target.fallVel = 9.2;
    target.downTimer = 10.0; // Re-erects after 10s when in Infinite Mode!

    if (!this.galleryInfiniteMode) {
      if (this.galleryRunState === 'idle') {
        this.galleryRunState = 'running';
        this.galleryRunElapsed = 0;
        this.galleryRunTargetsHit = 0;
      }
      if (this.galleryRunState === 'running') {
        this.galleryRunTargetsHit = Math.min(
          this.galleryRailTargets.length,
          this.galleryRunTargetsHit + 1,
        );
      }
    }

    const remainingStanding = this.galleryRailTargets.filter((rt) => rt.state === 'standing').length;
    if (!this.galleryInfiniteMode && remainingStanding === 0 && this.galleryRunState === 'running') {
      this.galleryRunState = 'finished';
      const finalSec = this.galleryRunElapsed;
      this.galleryLastRunSeconds = finalSec;
      if (this.galleryBestRunSeconds === null || finalSec < this.galleryBestRunSeconds) {
        this.galleryBestRunSeconds = finalSec;
      }
      this.galleryRunHistory.push(finalSec);
      this.syncGalleryScoreboard();
      this.sound.playGalleryRunComplete();
      this.galleryAutoResetTimer = 5.0;
      this.galleryAwaitingRiseLock = true;
      this.showToast(
        `TODOS OS 15 ALVOS ELIMINADOS EM ${this.formatGalleryRunSeconds(finalSec)}!`,
        'cyan',
      );
    } else {
      this.showToast(`${target.label} (${target.rangeMeters}m) · +${pts} pts!`, 'gold');
    }
    this.emitHud();
  }

  private updateGalleryRailTargets(dt: number) {
    if (this.galleryRailTargets.length === 0) return;

    if (!this.galleryInfiniteMode) {
      if (this.galleryRunState === 'running') {
        this.galleryRunElapsed += dt;
      }
      if (this.galleryAutoResetTimer > 0) {
        this.galleryAutoResetTimer = Math.max(0, this.galleryAutoResetTimer - dt);
        if (this.galleryAutoResetTimer <= 0) {
          this.galleryAutoResetTimer = 0;
          this.galleryRunState = 'idle';
          this.galleryRunElapsed = 0;
          this.galleryRunTargetsHit = 0;
          this.resetAllGalleryTargetsUpright();
        }
      }
    }

    for (const t of this.galleryRailTargets) {
      // Continuous side-to-side motorized rail slide
      t.x += t.dir * t.speed * dt;
      if (t.x >= t.maxX) {
        t.x = t.maxX;
        t.dir = -1;
      } else if (t.x <= t.minX) {
        t.x = t.minX;
        t.dir = 1;
      }
      t.carriageGroup.position.x = t.x;

      if (t.state === 'falling') {
        t.fallVel += 22 * dt;
        t.fallAngle += t.fallVel * dt;
        if (t.fallAngle >= 1.52) {
          t.fallAngle = 1.52;
          t.fallVel = 0;
          t.state = 'down';
        }
        t.hingePivot.rotation.x = t.fallAngle;
      } else if (t.state === 'down') {
        // In Standard Mode targets stay down; in Infinite Mode they pop back up after 10s!
        if (this.galleryInfiniteMode) {
          t.downTimer -= dt;
          if (t.downTimer <= 0) {
            t.state = 'rising';
            this.sound.playGalleryTargetReset(t.rangeMeters);
          }
        }
      } else if (t.state === 'rising') {
        t.fallAngle = Math.max(0, t.fallAngle - 5.2 * dt);
        t.hingePivot.rotation.x = t.fallAngle;
        if (t.fallAngle <= 0.001) {
          t.fallAngle = 0;
          t.hingePivot.rotation.x = 0;
          t.state = 'standing';
        }
      }
    }

    if (
      this.galleryAwaitingRiseLock &&
      this.galleryAutoResetTimer <= 0 &&
      this.galleryRailTargets.every((rt) => rt.state === 'standing')
    ) {
      this.galleryAwaitingRiseLock = false;
    }
  }

  private updateCanTargets(dt: number) {
    if (this.canTargets.length === 0) return;

    for (const c of this.canTargets) {
      if (c.state === 'falling_upright') {
        c.vel.y -= 18.0 * dt;
        c.y += c.vel.y * dt;
        // Find highest support below this can (either its supportSurfaceY or another standing can underneath)
        let floorY = c.supportSurfaceY;
        for (const other of this.canTargets) {
          if (other.id === c.id || other.state !== 'standing') continue;
          const hd = Math.hypot(other.x - c.x, other.z - c.z);
          if (hd <= (c.radius + other.radius) * 1.15 && other.y + other.height <= c.y + 0.12) {
            floorY = Math.max(floorY, other.y + other.height);
          }
        }
        if (c.y <= floorY) {
          c.y = floorY;
          c.vel.set(0, 0, 0);
          c.state = 'standing';
          this.sound.playCanClatter(0.45);
        }
        c.group.position.set(c.x, c.y, c.z);
      } else if (c.state === 'knocked') {
        const prevY = c.y;
        c.vel.y -= 18.5 * dt;
        c.x += c.vel.x * dt;
        c.y += c.vel.y * dt;
        c.z += c.vel.z * dt;

        // Keep knocked cans inside the concrete perimeter walls
        if (c.x < 0.7) {
          c.x = 0.7;
          c.vel.x = Math.abs(c.vel.x) * 0.5;
        } else if (c.x > 53.3) {
          c.x = 53.3;
          c.vel.x = -Math.abs(c.vel.x) * 0.5;
        }
        if (c.z < 1.0) {
          c.z = 1.0;
          c.vel.z = Math.abs(c.vel.z) * 0.5;
        } else if (c.z > 135.0) {
          c.z = 135.0;
          c.vel.z = -Math.abs(c.vel.z) * 0.5;
        }

        c.group.rotation.x += c.angVel.x * dt;
        c.group.rotation.y += c.angVel.y * dt;
        c.group.rotation.z += c.angVel.z * dt;

        // Determine highest supporting surface directly underneath the can (only if coming from above!)
        let surfaceY = 0;
        for (const p of CAN_RANGE_PROPS) {
          if (
            c.x >= p.minX &&
            c.x <= p.maxX &&
            c.z >= p.minZ &&
            c.z <= p.maxZ &&
            prevY >= p.maxY - 0.05
          ) {
            surfaceY = Math.max(surfaceY, p.maxY);
          }
        }

        const restY = surfaceY + c.radius * 0.5;
        // ONLY collide/bounce when moving DOWNWARD (never interrupt the initial upward launch!)
        if (c.vel.y <= 0 && c.y <= restY) {
          c.y = restY;
          if (Math.abs(c.vel.y) > 1.6 && c.bounces < 4) {
            c.vel.y = Math.abs(c.vel.y) * 0.34;
            c.vel.x *= 0.65;
            c.vel.z *= 0.65;
            c.angVel.multiplyScalar(0.6);
            c.bounces += 1;
            this.sound.playCanClatter(Math.min(0.85, Math.abs(c.vel.y) / 5));
          } else {
            // Slide with ground friction until horizontal momentum dies out (allows rolling off crate edges!)
            c.vel.y = 0;
            const drag = Math.max(0, 1 - 6.0 * dt);
            c.vel.x *= drag;
            c.vel.z *= drag;
            c.angVel.multiplyScalar(drag);

            const horizSpeed = Math.hypot(c.vel.x, c.vel.z);
            if (horizSpeed < 0.25) {
              c.vel.set(0, 0, 0);
              c.angVel.set(0, 0, 0);
              // Rest naturally lying on its side flush on the surface
              c.group.rotation.x = Math.PI / 2;
              c.group.rotation.z = 0;
              c.y = surfaceY + c.radius;
              c.state = 'settled';
            }
          }
        }

        c.group.position.set(c.x, c.y, c.z);
      }
    }
  }

  /** Exclusive Red Health Boost (+20 HP) pickup — ONLY spawns in modes with Health mechanic & below difficulty HP threshold! */
  private spawnHealthPackPickup(x: number, z: number, popFromX?: number, popFromZ?: number): boolean {
    if (!this.canDropHealing()) return false;
    if (!this.canSpawnFloorPickup('health_pack')) return false;
    const mesh = createHealthBoostPickupMesh();
    const hasPop = popFromX !== undefined && popFromZ !== undefined;
    mesh.position.set(hasPop ? popFromX : x, 0, hasPop ? popFromZ : z);
    this.worldDynamicGroup.add(mesh);
    this.pickups.push({
      id: `hp-${this.dynamicIdCounter++}`,
      kind: 'health_pack',
      label: 'BUFF DE VIDA (+20 HP)',
      x,
      z,
      popFromX,
      popFromZ,
      popProgress: hasPop ? 0 : 1,
      group: mesh,
      collected: false,
    });
    return true;
  }

  /** 10-Dart Open Cardboard Ammo Crate dropped by defeated robots or late-game chests */
  private spawnRobotAmmoBox15(
    x: number,
    z: number,
    popFromX?: number,
    popFromZ?: number,
    popFromY?: number,
  ): boolean {
    if (!this.canSpawnFloorPickup('ammo', { ammoAmount: 10 })) return false;
    const mesh = createRobotAmmoCrateMesh(this.textures);
    const hasPop = popFromX !== undefined && popFromZ !== undefined;
    mesh.position.set(hasPop ? popFromX : x, 0, hasPop ? popFromZ : z);
    this.worldDynamicGroup.add(mesh);
    this.pickups.push({
      id: `ammo10-${this.dynamicIdCounter++}`,
      kind: 'ammo',
      ammoAmount: 10,
      label: 'CAIXA DE BALAS (+10 DARDOS)',
      x,
      z,
      popFromX,
      popFromY,
      popFromZ,
      popProgress: hasPop ? 0 : 1,
      group: mesh,
      collected: false,
    });
    return true;
  }

  /**
   * True 3D Line-of-Sight ray-march between two points against the current maze grid (tall & half-walls).
   * If the player is crouched (eye ~1.08m) behind a half-wall (1.54m), LOS is cleanly blocked!
   */
  private hasClearLineOfSight(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
  ): boolean {
    const grid = this.getCurrentGrid();
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.25) return true;
    const steps = Math.max(2, Math.ceil(dist / 0.35));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const px = ax + dx * t;
      const py = ay + dy * t;
      const pz = az + dz * t;
      if (isPointInsideWall(px, py, pz, grid)) {
        return false;
      }
    }
    return true;
  }

  /** Dynamic spawn interval: 0 robots -> 60s, 1 robot -> 30s, 2 robots -> 60s */
  private getDynamicRobotSpawnDelay(activeCount: number): number {
    if (activeCount === 1) return 30;
    return 60;
  }

  /** Picks a walkable corridor cell FAR from the player and from other robots (so Spiders spawn apart from Tank Robots!) */
  private pickFarRobotSpawn(minDistFromOtherRobots = 6.0): { x: number; z: number } {
    const grid = this.getCurrentGrid();
    const candidates: Array<{ x: number; z: number; score: number }> = [];
    const playerEyeY = this.camera.position.y || this.eyeHeight;

    for (const cell of BALLOON_ROAM_CELLS) {
      if (grid[cell.row]?.[cell.col] !== 0) continue;
      const pos = cellToWorld(cell.col, cell.row);
      const distPlayer = Math.hypot(pos.x - this.playerPos.x, pos.z - this.playerPos.z);
      const tooCloseToRobot = this.robots.some(
        (r) => Math.hypot(r.x - pos.x, r.z - pos.z) < minDistFromOtherRobots,
      );
      if (tooCloseToRobot) continue;

      const visible = this.hasClearLineOfSight(
        pos.x,
        1.58,
        pos.z,
        this.playerPos.x,
        playerEyeY,
        this.playerPos.z,
      );
      // Strongly prefer spots > 22m away and hidden behind walls
      const score = distPlayer + (visible ? -18 : 16) + Math.random() * 4;
      candidates.push({ x: pos.x, z: pos.z, score });
    }

    candidates.sort((a, b) => b.score - a.score);
    if (candidates.length > 0) {
      const topPool = candidates.slice(0, Math.min(4, candidates.length));
      const pick = topPool[Math.floor(Math.random() * topPool.length)];
      return { x: pick.x, z: pick.z };
    }
    return cellToWorld(15, 15);
  }

  private pickRandomRobotPatrolTarget(fromX: number, fromZ: number): { x: number; z: number } {
    const grid = this.getCurrentGrid();
    const valid = BALLOON_ROAM_CELLS.filter((c) => grid[c.row]?.[c.col] === 0);
    for (let tries = 0; tries < 8; tries++) {
      const c = valid[Math.floor(Math.random() * valid.length)];
      if (!c) break;
      const p = cellToWorld(c.col, c.row);
      if (Math.hypot(p.x - fromX, p.z - fromZ) > 7) return p;
    }
    return cellToWorld(8, 7);
  }

  /** BFS shortest-path solver on walkable cells (and half-walls cell === 2 when allowHalfWalls is true for Spiders!) */
  private computeRobotWaypoints(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    grid: number[][],
    allowHalfWalls = false,
  ): Array<{ x: number; z: number }> {
    const rows = grid.length;
    const cols = grid[0].length;
    const isWalkable = (c: number, r: number) => {
      const cellVal = grid[r][c];
      if (cellVal === 0) return true;
      if (!allowHalfWalls) return false;
      if (cellVal === 2) return true;
      // Spiders can also climb straight through interior window openings (cell === 3) to reach the other side faster!
      return cellVal === 3 && r > 0 && r < rows - 1 && c > 0 && c < cols - 1;
    };
    const clampCell = (wx: number, wz: number) => {
      let c = THREE.MathUtils.clamp(Math.floor(wx / CELL_SIZE), 1, cols - 2);
      let r = THREE.MathUtils.clamp(Math.floor(wz / CELL_SIZE), 1, rows - 2);
      if (!isWalkable(c, r)) {
        let bestDist = Infinity;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && isWalkable(nc, nr)) {
              const p = cellToWorld(nc, nr);
              const d = Math.hypot(p.x - wx, p.z - wz);
              if (d < bestDist) {
                bestDist = d;
                r = nr;
                c = nc;
              }
            }
          }
        }
      }
      return { c, r };
    };

    const start = clampCell(fromX, fromZ);
    const goal = clampCell(toX, toZ);
    if (start.c === goal.c && start.r === goal.r) {
      return [cellToWorld(goal.c, goal.r)];
    }

    const key = (c: number, r: number) => r * cols + c;
    const totalCells = rows * cols;
    const distArr = new Float32Array(totalCells).fill(Infinity);
    const parent = new Int32Array(totalCells).fill(-1);
    const closed = new Uint8Array(totalCells);

    const startK = key(start.c, start.r);
    const goalK = key(goal.c, goal.r);
    distArr[startK] = 0;
    const open: number[] = [startK];

    // Weighted Dijkstra on 17x17 grid: open floor (0) costs 1.0, half-wall (2) costs 2.2, window (3) costs 2.8.
    // Spiders will ALWAYS prefer walking around a short open corner, and only climb a half-wall/window when truly shorter!
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    let found = false;
    while (open.length > 0) {
      let bestIdx = 0;
      let bestD = distArr[open[0]];
      for (let i = 1; i < open.length; i++) {
        const d = distArr[open[i]];
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      }
      const cur = open[bestIdx];
      open[bestIdx] = open[open.length - 1];
      open.pop();

      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === goalK) {
        found = true;
        break;
      }

      const cc = cur % cols;
      const cr = (cur - cc) / cols;
      for (const [dc, dr] of dirs) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (!isWalkable(nc, nr)) continue;
        const nk = key(nc, nr);
        if (closed[nk]) continue;
        const cellVal = grid[nr][nc];
        const stepCost = cellVal === 0 ? 1.0 : cellVal === 2 ? 2.2 : 2.8;
        const nd = bestD + stepCost;
        if (nd < distArr[nk]) {
          distArr[nk] = nd;
          parent[nk] = cur;
          open.push(nk);
        }
      }
    }

    if (!found) {
      return [cellToWorld(start.c, start.r)];
    }

    const rev: Array<{ x: number; z: number }> = [];
    let cur = goalK;
    while (cur !== -1 && cur !== startK) {
      const cc = cur % cols;
      const cr = (cur - cc) / cols;
      rev.push(cellToWorld(cc, cr));
      cur = parent[cur];
    }
    rev.reverse();
    return rev.length > 0 ? rev : [cellToWorld(goal.c, goal.r)];
  }

  private spawnCardboardRobot(
    variant: RobotVariant,
    spiderOrder?: number,
    overridePos?: { x: number; z: number },
  ) {
    const diffSpec = this.getRobotDiffSpec();
    const isSpider = this.isSpiderVariant(variant);
    const isBoss = this.isBossVariant(variant);
    let spawn: { x: number; z: number };
    if (overridePos) {
      spawn = overridePos;
    } else if (isBoss) {
      // Bosses always spawn in the open center courtyard (col 8, row 8) so they never get stuck in rooms!
      const center = cellToWorld(8, 8);
      const offsetAngle = Math.atan2(center.z - this.playerPos.z, center.x - this.playerPos.x);
      spawn = resolveMazeCollision(
        center.x + Math.cos(offsetAngle) * 1.45,
        center.z + Math.sin(offsetAngle) * 1.45,
        0.72,
        this.getCurrentGrid(),
        0,
        isSpider,
      );
    } else {
      spawn = this.pickFarRobotSpawn(isSpider ? 10.5 : 6.0);
    }
    const model = createCardboardRobotModel(variant, this.textures);
    const patrol = this.pickRandomRobotPatrolTarget(spawn.x, spawn.z);
    const waypoints = this.computeRobotWaypoints(
      spawn.x,
      spawn.z,
      patrol.x,
      patrol.z,
      this.getCurrentGrid(),
      isSpider,
    );
    const firstWp = waypoints[0] ?? patrol;
    const initYaw = Math.atan2(firstWp.x - spawn.x, firstWp.z - spawn.z);

    model.group.position.set(spawn.x, 0, spawn.z);
    model.group.rotation.y = initYaw;
    this.worldDynamicGroup.add(model.group);

    const isFive = variant === 'five' || variant === 'boss';
    const hitsMax = isBoss
      ? diffSpec.bossHp
      : (isFive ? 3 : 2) + diffSpec.robotHpBonus;
    const clipMax = variant === 'boss' ? 5 : variant === 'spider_boss' ? 3 : isFive ? 5 : isSpider ? 2 : 1;

    this.robots.push({
      id: this.dynamicIdCounter++,
      variant,
      model,
      x: spawn.x,
      y: 0,
      z: spawn.z,
      bodyYaw: initYaw,
      headYaw: 0,
      legPhase: Math.random() * Math.PI * 2,
      spiderOrder,
      hitsRemaining: hitsMax,
      hitsMax,
      moveSpeed: isBoss ? 2.55 : isSpider ? 2.35 : isFive ? 1.8 : 2.0,
      visionRange: isBoss ? 18.0 : 15.0,
      proximityRange: 5.0,
      state: overridePos ? 'chase' : 'patrol',
      awareness: overridePos ? 1.0 : 0,
      investigateX: overridePos ? this.playerPos.x : spawn.x,
      investigateZ: overridePos ? this.playerPos.z : spawn.z,
      investigateTimer: overridePos ? 8.0 : 0,
      speedBoostTimer: overridePos ? 3.0 : 0,
      recentPlayerTimer: overridePos ? 8.0 : 0,
      spottedReactionTimer: isBoss ? 0.4 : isSpider ? 0.6 : 0.8,
      hadVisualLastFrame: false,
      waypoints,
      repathTimer: overridePos ? 0 : 0.6,
      stuckTimer: 0,
      patrolTargetX: patrol.x,
      patrolTargetZ: patrol.z,
      lastSeenX: overridePos ? this.playerPos.x : spawn.x,
      lastSeenZ: overridePos ? this.playerPos.z : spawn.z,
      lostSightTimer: 0,
      scanPhase: Math.random() * Math.PI * 2,
      shotsInClip: clipMax,
      clipMax,
      shotCooldown: 0.6,
      reloadTimer: 0,
      reloadDuration: isBoss ? 2.4 : isFive ? 3.2 : 2.2,
      hitFlashTimer: 0,
      stepSoundTimer: 0.12 + Math.random() * 0.15,
    });

    if (isBoss) {
      this.bossPhase = 'active';
      this.sound.playBossAlert();
      this.showToast(
        variant === 'spider_boss'
          ? 'ALERTA! ARANHA CHEFE DE PAPELÃO ESCURO ENTROU NA ARENA!'
          : 'ALERTA! ROBÔ CHEFE DE PAPELÃO ENTROU NA ARENA!',
        'red',
      );
    } else if (overridePos && isSpider) {
      this.showToast('EMBOSCADA! Uma Aranha Robótica saiu de dentro do tanque destruído!', 'red');
    } else if (isSpider) {
      this.showToast(`Aranha Robótica entrou na arena! (${this.robots.length} ativos)`, 'red');
    } else {
      const label = variant === 'five' ? 'Robô 5 Canos' : 'Robô 1 Cano';
      this.showToast(`${label} entrou na arena! (${this.robots.length} ativos)`, 'gold');
    }
    this.emitHud();
  }

  /** Emits an acoustic event to all active robots within `radius` meters */
  /** Computes spatial distance (m) and stereo pan (-0.88..+0.88) from a world point to the player */
  private getSpatialAudioParams(x: number, z: number): { dist: number; pan: number } {
    const dx = x - this.playerPos.x;
    const dz = z - this.playerPos.z;
    const dist = Math.hypot(dx, dz);
    // Player camera right vector in XZ plane: yaw=0 faces -Z, so +X is right -> (cos(yaw), -sin(yaw))
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);
    const pan = THREE.MathUtils.clamp((dx * rightX + dz * rightZ) / Math.max(2.5, dist), -0.88, 0.88);
    return { dist, pan };
  }

  /** Picks a walkable flanking waypoint on a side/opposite corridor around the player relative to the spotting robot */
  private pickFlankTargetAroundPlayer(
    ally: ActiveRobot,
    spotter: ActiveRobot,
    grid: number[][],
  ): { x: number; z: number } {
    const rows = grid.length;
    const cols = grid[0].length;
    const isSpider = this.isSpiderVariant(ally.variant);
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    const pCol = THREE.MathUtils.clamp(Math.floor(px / CELL_SIZE), 1, cols - 2);
    const pRow = THREE.MathUtils.clamp(Math.floor(pz / CELL_SIZE), 1, rows - 2);

    // Direction from spotter -> player; flankers prefer cells perpendicular or behind the player!
    const spDx = px - spotter.x;
    const spDz = pz - spotter.z;
    const spLen = Math.max(0.001, Math.hypot(spDx, spDz));
    const fwdX = spDx / spLen;
    const fwdZ = spDz / spLen;
    // Pick left or right flank side based on ally's current side relative to spotter->player line
    const cross = (ally.x - spotter.x) * fwdZ - (ally.z - spotter.z) * fwdX;
    const sideSign = cross >= 0 ? 1 : -1;
    const perpX = -fwdZ * sideSign;
    const perpZ = fwdX * sideSign;

    let bestScore = -Infinity;
    let bestPt = { x: px, z: pz };
    for (let dr = -3; dr <= 3; dr++) {
      for (let dc = -3; dc <= 3; dc++) {
        const cc = pCol + dc;
        const rr = pRow + dr;
        if (rr <= 0 || rr >= rows - 1 || cc <= 0 || cc >= cols - 1) continue;
        const cell = grid[rr][cc];
        if (cell === 1 || cell === 4 || ((cell === 2 || cell === 3) && !isSpider)) continue;
        const distCells = Math.hypot(dc, dr);
        if (distCells < 1.5 || distCells > 3.5) continue;

        const wpt = cellToWorld(cc, rr);
        const vx = wpt.x - px;
        const vz = wpt.z - pz;
        const vLen = Math.max(0.001, Math.hypot(vx, vz));
        // Favor perpendicular flank & slight rear wrap-around, and reasonably close to ally
        const sideAlign = (vx * perpX + vz * perpZ) / vLen;
        const rearAlign = (vx * fwdX + vz * fwdZ) / vLen;
        const allyDist = Math.hypot(wpt.x - ally.x, wpt.z - ally.z);
        const score = sideAlign * 2.2 + rearAlign * 1.1 - allyDist * 0.08;
        if (score > bestScore) {
          bestScore = score;
          bestPt = wpt;
        }
      }
    }
    return bestPt;
  }

  private emitNoise(x: number, z: number, radius: number, kind: 'player' | 'balloon' | 'near_miss') {
    const effectiveRadius =
      this.gameMode === 'robot_invasion' ? radius * this.getRobotDiffSpec().soundDetectMult : radius;
    // Visual acoustic wave ripple on radar minimap (always shown for player & balloon noises!)
    if (kind === 'player' || kind === 'balloon') {
      const duration = kind === 'balloon' ? 0.95 : Math.min(0.85, 0.42 + effectiveRadius * 0.038);
      this.soundRipples.push({ x, z, maxRadius: effectiveRadius, age: 0, duration, kind });
      if (this.soundRipples.length > 14) {
        this.soundRipples.shift();
      }
    }
    if (this.robots.length === 0) return;
    for (const r of this.robots) {
      const dist = Math.hypot(x - r.x, z - r.z);
      if (dist <= effectiveRadius) {
        this.alertRobotToNoise(r, x, z, kind);
      }
    }
  }

  /** Evaluates how an individual robot reacts to a sound event (with balloon-vs-nearby-player priority!) */
  private alertRobotToNoise(
    r: ActiveRobot,
    srcX: number,
    srcZ: number,
    kind: 'player' | 'balloon' | 'near_miss',
  ) {
    const distToNoise = Math.hypot(srcX - r.x, srcZ - r.z);
    if (kind === 'balloon') {
      // Momentary 4-second speed boost when hearing a balloon pop within 15m!
      r.speedBoostTimer = Math.max(r.speedBoostTimer, 4.0);
      // Priority check: if robot recently spotted/bumped the player closer than the distant balloon, ignore the balloon and patrol near the player!
      const distToLastPlayer = Math.hypot(r.lastSeenX - r.x, r.lastSeenZ - r.z);
      if (r.recentPlayerTimer > 0 && distToLastPlayer + 2.0 < distToNoise) {
        if (r.state === 'patrol') {
          r.state = 'investigate';
          r.investigateX = r.lastSeenX;
          r.investigateZ = r.lastSeenZ;
          r.investigateTimer = 5.5;
          r.repathTimer = 0;
        }
        return;
      }
    }

    if (r.state === 'chase') {
      // Already actively engaging the player; near-miss/player noise refreshes last known position & forces fresh path around cover
      if (kind !== 'balloon') {
        r.lastSeenX = srcX;
        r.lastSeenZ = srcZ;
        r.investigateX = srcX;
        r.investigateZ = srcZ;
        r.lostSightTimer = 0;
        r.repathTimer = 0;
        r.waypoints = [];
      }
      return;
    }

    r.state = 'investigate';
    r.investigateX = srcX;
    r.investigateZ = srcZ;
    r.investigateTimer = kind === 'near_miss' ? 9.5 : kind === 'balloon' ? 6.5 : 8.0;
    r.repathTimer = 0;
    r.waypoints = [];
    // Raise yellow perception bar proportionally to closeness of the sound
    const noiseAwareness = kind === 'near_miss' ? 0.65 : kind === 'balloon' ? 0.45 : Math.max(0.32, 0.72 - distToNoise * 0.05);
    r.awareness = Math.min(0.95, Math.max(r.awareness, noiseAwareness));
  }

  /** Updates dynamic wave/boss spawn timers & AI movement, vision, stealth perception, ±45° head aim, and firing for all robots */
  private updateRobots(dt: number) {
    if (this.gameMode !== 'robot_invasion') return;

    // Emit periodic player movement / crafting acoustic ripples (crouch 1.5m, craft 4.2m, walk 6.5m, slide 9m, sprint 10m)
    this.stealthNoiseThrottle -= dt;
    if (this.stealthNoiseThrottle <= 0) {
      this.stealthNoiseThrottle = 0.25;
      if (this.phase === 'crafting' && this.craftingStage !== 'idle') {
        this.emitNoise(this.playerPos.x, this.playerPos.z, 4.2, 'player');
      } else if (this.phase === 'playing') {
        const horizSpeed = Math.hypot(this.lastHorizVelX, this.lastHorizVelZ);
        if (horizSpeed > 0.45 && this.isGrounded) {
          const radius = this.isSliding
            ? 9.0
            : this.isSprinting
              ? 10.0
              : this.isCrouching
                ? 1.5
                : 6.5;
          this.emitNoise(this.playerPos.x, this.playerPos.z, radius, 'player');
        }
      }
    }

    // 0. Animate defeated robots tipping cleanly onto their side (no crushing) before vanishing
    for (let i = this.dyingRobots.length - 1; i >= 0; i--) {
      const dr = this.dyingRobots[i];
      dr.age += dt;
      if (dr.age >= dr.duration) {
        this.worldDynamicGroup.remove(dr.group);
        dr.dispose();
        this.dyingRobots.splice(i, 1);
        continue;
      }
      const tipDuration = 0.48;
      const t = Math.min(1, dr.age / tipDuration);
      const ease = t * t;
      dr.group.rotation.set(0, dr.bodyYaw, dr.fallDir * (Math.PI * 0.48) * ease);
      dr.group.position.y = Math.max(0.08, dr.baseY * (1 - ease));
    }

    // 1. Dynamic Spawn & Boss Countdown Logic (unified across Easy / Normal / Advanced / Hard)
    const diffSpec = this.getRobotDiffSpec();
    const commonRemainingToSpawn = Math.max(0, diffSpec.enemiesBeforeBoss - this.robotsSpawnedCommon);
    if (this.bossPhase === 'none') {
      if (commonRemainingToSpawn > 0 && this.robots.length < diffSpec.maxActiveRobots) {
        this.robotSpawnTimer -= dt;
        if (this.robotSpawnTimer <= 0) {
          this.robotsSpawnedCommon += 1;
          const waveNum = this.robotsSpawnedCommon;
          // Mix Tank Robots and Spider Robots smoothly (every 3rd wave enemy starting at #2 is a Spider!)
          const spawnSpider = waveNum % 3 === 2;
          if (spawnSpider) {
            this.spidersSpawned += 1;
            this.spawnCardboardRobot('spider', this.spidersSpawned);
          } else {
            const variant: RobotVariant =
              waveNum === 1 ? 'single' : Math.random() < 0.5 ? 'single' : 'five';
            this.spawnCardboardRobot(variant);
          }

          if (this.robotsSpawnedCommon < diffSpec.enemiesBeforeBoss && this.robots.length < diffSpec.maxActiveRobots) {
            const nextDelay =
              diffSpec.fixedRespawnSeconds ??
              Math.max(5, Math.round(this.getDynamicRobotSpawnDelay(this.robots.length) * diffSpec.spawnDelayMult));
            this.robotSpawnDuration = nextDelay;
            this.robotSpawnTimer = nextDelay;
          } else {
            this.robotSpawnTimer = 0;
          }
        }
      } else if (this.robotsSpawnedCommon >= diffSpec.enemiesBeforeBoss && this.robots.length === 0) {
        // ALL wave enemies (including any ambush spiders) defeated -> start Boss countdown!
        this.bossPhase = 'countdown';
        this.robotSpawnDuration = diffSpec.bossCountdownSeconds;
        this.robotSpawnTimer = diffSpec.bossCountdownSeconds;
        this.sound.playBossAlert();
        this.showToast(
          `Todos os inimigos derrotados! O CHEFE surgirá em ${diffSpec.bossCountdownSeconds}s — prepare-se!`,
          'red',
        );
        this.emitHud();
      }
    } else if (this.bossPhase === 'countdown') {
      this.robotSpawnTimer -= dt;
      if (this.robotSpawnTimer <= 0) {
        this.robotSpawnTimer = 0;
        this.spawnCardboardRobot(diffSpec.bossIsSpider ? 'spider_boss' : 'boss');
      }
    }

    // 2. Per-Robot AI, Vision, Movement, Head Tracking (±45°) & Shooting
    const grid = this.getCurrentGrid();
    const playerEyeY = this.camera.position.y || this.eyeHeight;

    for (const r of this.robots) {
      // Decay red hit flash on head bullseye target
      if (r.hitFlashTimer > 0) {
        r.hitFlashTimer = Math.max(0, r.hitFlashTimer - dt);
        r.model.targetMat.emissive.setHex(0xef4444);
        r.model.targetMat.emissiveIntensity = (r.hitFlashTimer / 0.22) * 0.9;
      } else {
        r.model.targetMat.emissiveIntensity = 0;
      }

      const dxP = this.playerPos.x - r.x;
      const dzP = this.playerPos.z - r.z;
      const distToPlayer = Math.hypot(dxP, dzP);
      const angleToPlayer = Math.atan2(dxP, dzP);

      // Compute angle diff relative to head's world facing direction
      const headWorldYaw = r.bodyYaw + r.headYaw;
      let diffFromHead = angleToPlayer - headWorldYaw;
      while (diffFromHead > Math.PI) diffFromHead -= Math.PI * 2;
      while (diffFromHead < -Math.PI) diffFromHead += Math.PI * 2;

      // Vision rules:
      // - Must ALWAYS have unobstructed 3D Line of Sight (crouching behind a half-wall blocks vision even at <=5m!)
      // - Front FOV cone (±52°) up to visionRange (10m normal, 15m boss)
      // - OR 360° proximity detection within 5m (with clear LOS)
      let canSeePlayer = false;
      if (distToPlayer <= r.visionRange) {
        const inFrontCone = Math.abs(diffFromHead) <= 0.92; // ~52° half-angle
        const inCloseProximity = distToPlayer <= r.proximityRange;
        if (inFrontCone || inCloseProximity) {
          canSeePlayer = this.hasClearLineOfSight(
            r.x,
            r.y + r.model.eyeHeight,
            r.z,
            this.playerPos.x,
            playerEyeY,
            this.playerPos.z,
          );
        }
      }

      if (r.speedBoostTimer > 0) r.speedBoostTimer = Math.max(0, r.speedBoostTimer - dt);
      if (r.recentPlayerTimer > 0) r.recentPlayerTimer = Math.max(0, r.recentPlayerTimer - dt);

      const reactionBase = this.isBossVariant(r.variant)
        ? 0.4
        : this.isSpiderVariant(r.variant)
          ? 0.6
          : 0.8;

      if (canSeePlayer) {
        r.lastSeenX = this.playerPos.x;
        r.lastSeenZ = this.playerPos.z;
        r.lostSightTimer = 0;
        r.recentPlayerTimer = 8.0;

        if (!r.hadVisualLastFrame && r.state !== 'chase') {
          r.spottedReactionTimer = reactionBase;
        }
        r.hadVisualLastFrame = true;

        // Fill stealth detection progress based on distance (faster up close, smooth ramp at mid/far range)
        const fillRate = distToPlayer <= 5.5 ? 2.4 : distToPlayer <= 9.5 ? 1.35 : 0.95;
        r.awareness = Math.min(1, r.awareness + fillRate * dt);
        if (r.awareness >= 1) {
          if (r.state !== 'chase') {
            r.state = 'chase';
            r.spottedReactionTimer = reactionBase;
            // 10m chain alert to nearby allies when locating the player -> allies attempt to FLANK around side corridors!
            for (const ally of this.robots) {
              if (ally.id === r.id || ally.state === 'chase') continue;
              if (Math.hypot(ally.x - r.x, ally.z - r.z) <= 10.0) {
                const flankPt = this.pickFlankTargetAroundPlayer(ally, r, grid);
                this.alertRobotToNoise(ally, flankPt.x, flankPt.z, 'near_miss');
                ally.investigateTimer = 7.5;
                ally.lastSeenX = this.playerPos.x;
                ally.lastSeenZ = this.playerPos.z;
                ally.recentPlayerTimer = 8.0;
              }
            }
          }
        } else if (r.state === 'patrol') {
          r.state = 'investigate';
          r.investigateX = this.playerPos.x;
          r.investigateZ = this.playerPos.z;
          r.investigateTimer = 5.0;
        }
      } else {
        r.hadVisualLastFrame = false;
        if (r.state === 'chase') {
          r.lostSightTimer += dt;
          // Keep pursuing last known / attack position actively; after 4.0s out of sight switch to thorough investigation around that spot
          if (r.lostSightTimer > 4.0) {
            r.state = 'investigate';
            r.investigateX = r.lastSeenX;
            r.investigateZ = r.lastSeenZ;
            r.investigateTimer = 9.5;
            r.awareness = 0.78;
            r.repathTimer = 0;
            r.waypoints = [];
          }
        } else if (r.state === 'investigate') {
          r.investigateTimer -= dt;
          r.awareness = Math.max(0.25, r.awareness - 0.1 * dt);
          if (r.investigateTimer <= 0) {
            r.state = 'patrol';
            const nextP = this.pickRandomRobotPatrolTarget(r.x, r.z);
            r.patrolTargetX = nextP.x;
            r.patrolTargetZ = nextP.z;
            r.repathTimer = 0;
          }
        } else {
          r.awareness = Math.max(0, r.awareness - 0.35 * dt);
        }
      }

      // Update subtle head status LED (red = detected/chase, yellow = investigating/perceiving, off = patrol)
      if (r.model.alertLedMat) {
        if (r.state === 'chase') {
          r.model.alertLedMat.color.setHex(0xef4444);
          r.model.alertLedMat.emissive.setHex(0xdc2626);
          r.model.alertLedMat.emissiveIntensity = 1.1;
        } else if (r.state === 'investigate' || r.awareness > 0.08) {
          r.model.alertLedMat.color.setHex(0xfacc15);
          r.model.alertLedMat.emissive.setHex(0xeab308);
          r.model.alertLedMat.emissiveIntensity = 0.85;
        } else {
          r.model.alertLedMat.color.setHex(0x38bdf8);
          r.model.alertLedMat.emissive.setHex(0x000000);
          r.model.alertLedMat.emissiveIntensity = 0;
        }
      }

      // Determine movement target via BFS waypoints (Spiders & Spider Boss can climb over half-walls & interior windows!)
      const isSpider = this.isSpiderVariant(r.variant);
      r.repathTimer = Math.max(0, r.repathTimer - dt);
      let shouldDrive = true;

      if (r.state === 'chase') {
        if (canSeePlayer && distToPlayer < (isSpider ? 3.8 : 4.6)) {
          shouldDrive = false;
        } else if (r.repathTimer <= 0 || r.waypoints.length === 0) {
          r.waypoints = this.computeRobotWaypoints(r.x, r.z, r.lastSeenX, r.lastSeenZ, grid, isSpider);
          r.repathTimer = 0.55;
        }
      } else if (r.state === 'investigate') {
        const distToInv = Math.hypot(r.investigateX - r.x, r.investigateZ - r.z);
        // Only consider "arrived" if close AND not separated by a wall/half-wall!
        const clearToInv =
          distToInv < 1.15 &&
          this.hasClearLineOfSight(r.x, 1.0, r.z, r.investigateX, 1.0, r.investigateZ);
        if (clearToInv) {
          // Arrived on the actual side of the attack/noise spot: scan nearby before resuming normal patrol
          shouldDrive = false;
        } else if (r.repathTimer <= 0 || r.waypoints.length === 0) {
          r.waypoints = this.computeRobotWaypoints(r.x, r.z, r.investigateX, r.investigateZ, grid, isSpider);
          r.repathTimer = 0.65;
        }
      } else {
        if (r.waypoints.length === 0) {
          const nextP = this.pickRandomRobotPatrolTarget(r.x, r.z);
          r.patrolTargetX = nextP.x;
          r.patrolTargetZ = nextP.z;
          r.waypoints = this.computeRobotWaypoints(r.x, r.z, nextP.x, nextP.z, grid, isSpider);
        }
      }

      // Advance along BFS corridor waypoint chain
      while (r.waypoints.length > 0) {
        const wp = r.waypoints[0];
        if (Math.hypot(wp.x - r.x, wp.z - r.z) < 0.72) {
          r.waypoints.shift();
        } else {
          break;
        }
      }
      const activeWp =
        r.waypoints[0] ??
        (r.state === 'chase'
          ? { x: r.lastSeenX, z: r.lastSeenZ }
          : r.state === 'investigate'
            ? { x: r.investigateX, z: r.investigateZ }
            : { x: r.patrolTargetX, z: r.patrolTargetZ });

      const desiredBodyYaw = Math.atan2(activeWp.x - r.x, activeWp.z - r.z);
      let bodyDiff = desiredBodyYaw - r.bodyYaw;
      while (bodyDiff > Math.PI) bodyDiff -= Math.PI * 2;
      while (bodyDiff < -Math.PI) bodyDiff += Math.PI * 2;
      const maxTurn = (r.state === 'chase' ? 2.8 : r.state === 'investigate' ? 2.4 : 2.1) * dt;
      r.bodyYaw += THREE.MathUtils.clamp(bodyDiff, -maxTurn, maxTurn);

      // Drive smoothly along corridor (+35% temporary speed boost for 4s when hearing a balloon pop!)
      let actualMoved = 0;
      if (shouldDrive) {
        const turnSlowdown = Math.max(0.2, 1 - Math.abs(bodyDiff) / (Math.PI * 0.75));
        const speedMult = r.speedBoostTimer > 0 ? 1.35 : 1.0;
        const step = r.moveSpeed * speedMult * turnSlowdown * dt;
        const nx = r.x + Math.sin(r.bodyYaw) * step;
        const nz = r.z + Math.cos(r.bodyYaw) * step;
        const colRad = isSpider ? 0.52 : 0.62;
        const mRes = resolveMazeCollision(nx, nz, colRad, grid, isSpider ? HALF_WALL_TOP : 0, isSpider);
        const resolved = resolvePlatformBoxesCollision(mRes.x, mRes.z, colRad, r.y, CRATE_ONLY_BOXES);
        actualMoved = Math.hypot(resolved.x - r.x, resolved.z - r.z);
        r.x = resolved.x;
        r.z = resolved.z;

        let pushedByOther = false;
        for (const other of this.robots) {
          if (other.id === r.id) continue;
          const odx = r.x - other.x;
          const odz = r.z - other.z;
          const od = Math.hypot(odx, odz);
          if (od > 0.001 && od < 1.45) {
            const push = (1.45 - od) * 0.5;
            r.x += (odx / od) * push;
            r.z += (odz / od) * push;
            pushedByOther = true;
          }
        }
        // Re-clamp against maze walls & crates after separation push so tanks never clip into thin walls!
        if (pushedByOther) {
          const reMaze = resolveMazeCollision(r.x, r.z, colRad, grid, isSpider ? HALF_WALL_TOP : 0, isSpider);
          const reBox = resolvePlatformBoxesCollision(reMaze.x, reMaze.z, colRad, r.y, CRATE_ONLY_BOXES);
          r.x = reBox.x;
          r.z = reBox.z;
        }

        if (actualMoved < step * 0.25) {
          r.stuckTimer += dt;
          if (r.stuckTimer > 0.55) {
            r.stuckTimer = 0;
            const curCol = THREE.MathUtils.clamp(Math.floor(r.x / CELL_SIZE), 1, grid[0].length - 2);
            const curRow = THREE.MathUtils.clamp(Math.floor(r.z / CELL_SIZE), 1, grid.length - 2);
            const centerWp = cellToWorld(curCol, curRow);
            if (r.state === 'chase' || r.state === 'investigate') {
              // Never abandon an active chase/investigation when bumping a wall — re-route cleanly around the wall to the attack origin!
              const goalX = r.state === 'chase' ? r.lastSeenX : r.investigateX;
              const goalZ = r.state === 'chase' ? r.lastSeenZ : r.investigateZ;
              const fresh = this.computeRobotWaypoints(centerWp.x, centerWp.z, goalX, goalZ, grid, isSpider);
              r.waypoints = [centerWp, ...fresh];
            } else {
              const nextP = this.pickRandomRobotPatrolTarget(r.x, r.z);
              r.patrolTargetX = nextP.x;
              r.patrolTargetZ = nextP.z;
              const fresh = this.computeRobotWaypoints(centerWp.x, centerWp.z, nextP.x, nextP.z, grid, isSpider);
              r.waypoints = [centerWp, ...fresh];
            }
          }
        } else {
          r.stuckTimer = 0;
        }

        // Spatial proximity movement audio: cardboard tank treads vs spider leg footsteps + mechanical clicks
        if (actualMoved > 0.002) {
          r.stepSoundTimer -= dt;
          if (r.stepSoundTimer <= 0) {
            const { dist: aDist, pan: aPan } = this.getSpatialAudioParams(r.x, r.z);
            if (isSpider) {
              this.sound.playRobotSpiderStep(aDist, aPan);
              r.stepSoundTimer = r.speedBoostTimer > 0 ? 0.14 : 0.19;
            } else {
              this.sound.playRobotTankTread(aDist, aPan, r.variant === 'boss');
              r.stepSoundTimer = r.speedBoostTimer > 0 ? 0.19 : 0.26;
            }
          }
        }
      }

      // Spider half-wall climbing elevation + 6-leg alternating tripod gait animation!
      let climbPitch = 0;
      if (isSpider) {
        const curCol = THREE.MathUtils.clamp(Math.floor(r.x / CELL_SIZE), 0, grid[0].length - 1);
        const curRow = THREE.MathUtils.clamp(Math.floor(r.z / CELL_SIZE), 0, grid.length - 1);
        const targetY = getSpiderClimbSurfaceY(r.x, r.z, grid, 0.28);
        const prevY = r.y;
        r.y = THREE.MathUtils.damp(r.y, targetY, 8.5, dt);
        climbPitch = THREE.MathUtils.clamp((prevY - targetY) * 0.25, -0.35, 0.35);

        if (r.model.legPivots && actualMoved > 0.0005) {
          r.legPhase += actualMoved * 7.5;
          r.model.legPivots.forEach((leg, idx) => {
            const side = idx < 3 ? -1 : 1;
            const localIdx = idx % 3;
            const phase = r.legPhase + (localIdx % 2 === 0 ? 0 : Math.PI) + (side > 0 ? Math.PI * 0.5 : 0);
            leg.rotation.z = Math.sin(phase) * 0.24;
            leg.rotation.x = Math.cos(phase) * 0.14;
          });
        }
      } else if (actualMoved > 0.0005) {
        const wheelSpin = actualMoved / 0.19;
        for (const w of r.model.wheelMeshes) {
          w.rotation.x += wheelSpin;
        }
      }

      if (!isSpider) {
        let targetHeadRelYaw = 0;
        if (r.state === 'chase') {
          let rel = angleToPlayer - r.bodyYaw;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          targetHeadRelYaw = THREE.MathUtils.clamp(rel, -Math.PI / 4, Math.PI / 4);
        } else {
          r.scanPhase += dt * 1.1;
          targetHeadRelYaw = Math.sin(r.scanPhase) * (Math.PI / 4) * 0.85;
        }
        r.headYaw = THREE.MathUtils.damp(r.headYaw, targetHeadRelYaw, 6.5, dt);
      } else {
        r.headYaw = 0;
      }

      r.model.group.position.set(r.x, r.y, r.z);
      r.model.group.rotation.set(climbPitch, r.bodyYaw, 0);
      r.model.headPivot.rotation.y = r.headYaw;

      // Weapon reload & firing (Weapon Lv.2 + Mouthpiece Lv.3 ballistics; variable organic shot cadence 0.45s..0.75s!)
      if (r.reloadTimer > 0) {
        r.reloadTimer = Math.max(0, r.reloadTimer - dt);
        if (r.reloadTimer <= 0) {
          r.shotsInClip = r.clipMax;
          // Variable pre-shot rhythm: shorter for 5-barrel (0.45..0.58s), slightly longer for 1-barrel (0.58..0.75s)
          r.shotCooldown =
            r.clipMax > 1 ? 0.45 + Math.random() * 0.13 : 0.58 + Math.random() * 0.17;
        }
      } else {
        if (r.shotCooldown > 0) {
          r.shotCooldown = Math.max(0, r.shotCooldown - dt);
        }
        if (canSeePlayer && r.state === 'chase') {
          if (r.spottedReactionTimer > 0) {
            r.spottedReactionTimer = Math.max(0, r.spottedReactionTimer - dt);
          } else if (r.shotCooldown <= 0 && r.shotsInClip > 0 && Math.abs(diffFromHead) < 0.36) {
            this.fireRobotDart(r, playerEyeY);
            r.shotsInClip -= 1;
            if (r.shotsInClip <= 0) {
              r.reloadTimer = r.reloadDuration;
            } else {
              // 5-barrel & Boss fluctuate smoothly in the shorter part of the 0.45s..0.75s window!
              r.shotCooldown = 0.45 + Math.random() * 0.14;
            }
          }
        }
      }
    }
  }

  /** Fires an enemy paper dart with Weapon Lv.2 + Mouthpiece Lv.3 ballistics */
  private fireRobotDart(r: ActiveRobot, targetY: number) {
    r.model.group.updateMatrixWorld(true);
    const muzzleWorld = r.model.muzzleLocalPos.clone();
    r.model.headPivot.localToWorld(muzzleWorld);

    // Weapon Lv.2 (dartSpeed 29, gravityScale 1.05, airDrag 0.32) * Mouthpiece Lv.3 (1.38 / 0.44 / 0.56)
    const speed = WEAPON_SPECS[2].dartSpeed * MOUTHPIECE_SPECS[3].speedMult; // ~40.02 m/s
    const gravity = 9.81 * WEAPON_SPECS[2].gravityScale * MOUTHPIECE_SPECS[3].gravityMult; // ~4.53 m/s²
    const drag = WEAPON_SPECS[2].airDrag * MOUTHPIECE_SPECS[3].dragMult; // ~0.179

    const aimTarget = new THREE.Vector3(
      this.playerPos.x + (Math.random() - 0.5) * 0.28,
      targetY - 0.14 + (Math.random() - 0.5) * 0.2,
      this.playerPos.z + (Math.random() - 0.5) * 0.28,
    );
    const dist = muzzleWorld.distanceTo(aimTarget);
    const flightT = dist / speed;
    // Slight ballistic elevation compensation
    aimTarget.y += 0.5 * gravity * flightT * flightT * 0.85;

    const dir = aimTarget.sub(muzzleWorld).normalize();
    const dartMesh = createPaperDartMesh(this.weaponMats, 1.3);
    dartMesh.position.copy(muzzleWorld);
    dartMesh.lookAt(muzzleWorld.clone().add(dir));
    this.worldDynamicGroup.add(dartMesh);

    this.enemyDarts.push({
      mesh: dartMesh,
      pos: muzzleWorld,
      vel: dir.multiplyScalar(speed),
      gravity,
      drag,
      life: 0,
    });

    this.sound.playRobotFire(dist);
  }

  private updateEnemyDarts(dt: number) {
    if (this.enemyDarts.length === 0) return;
    const grid = this.getCurrentGrid();
    const playerEyeY = this.camera.position.y || this.eyeHeight;

    for (let i = this.enemyDarts.length - 1; i >= 0; i--) {
      const d = this.enemyDarts[i];
      d.life += dt;
      const prev = _v1.copy(d.pos);
      const dragFactor = Math.max(0.4, 1 - d.drag * dt);
      d.vel.x *= dragFactor;
      d.vel.z *= dragFactor;
      d.vel.y -= d.gravity * dt;
      d.pos.addScaledVector(d.vel, dt);

      // Swept check against walls & player hitbox
      const seg = _v2.subVectors(d.pos, prev);
      const segLen = seg.length();
      let hitWall = false;
      let hitPlayer = false;
      const steps = Math.max(1, Math.ceil(segLen / 0.22));
      for (let s = 1; s <= steps; s++) {
        const frac = s / steps;
        const sx = prev.x + seg.x * frac;
        const sy = prev.y + seg.y * frac;
        const sz = prev.z + seg.z * frac;
        if (sy <= 0.04 || isPointInsideWall(sx, sy, sz, grid)) {
          hitWall = true;
          break;
        }
        const horizToPlayer = Math.hypot(sx - this.playerPos.x, sz - this.playerPos.z);
        if (horizToPlayer <= this.playerRadius + 0.08 && sy >= this.playerY && sy <= playerEyeY + 0.18) {
          hitPlayer = true;
          break;
        }
      }

      if (hitPlayer) {
        this.worldDynamicGroup.remove(d.mesh);
        this.enemyDarts.splice(i, 1);
        this.applyPlayerDamage(10);
        continue;
      }

      if (hitWall || d.life > 3.5) {
        this.worldDynamicGroup.remove(d.mesh);
        this.enemyDarts.splice(i, 1);
        continue;
      }

      d.mesh.position.copy(d.pos);
      d.mesh.lookAt(d.pos.x + d.vel.x, d.pos.y + d.vel.y, d.pos.z + d.vel.z);
    }
  }

  private applyPlayerDamage(amount: number) {
    if (!this.hasHealthMechanic() || (this.phase !== 'playing' && this.phase !== 'crafting')) return;
    this.playerHealth = Math.max(0, this.playerHealth - amount);
    this.damageFlash = 1.0;
    this.recoilKick = Math.min(1, this.recoilKick + 0.35);
    this.sound.playPlayerDamage();
    this.triggerGamepadRumble(160, 0.6, 0.5);

    if (this.playerHealth <= 0) {
      this.phase = 'defeated';
      this.craftingRig.group.visible = false;
      this.activeCrate = null;
      this.wasPointerLocked = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.emitHud();
      return;
    }
    this.emitHud();
  }

  /** Player dart hit the bullseye target on TOP of a robot's head! */
  private handleRobotTargetHit(r: ActiveRobot, dart: FlyingDart, hitPoint: THREE.Vector3) {
    this.worldDynamicGroup.remove(dart.mesh);
    this.shotsHit += 1;
    r.hitsRemaining -= 1;
    r.hitFlashTimer = 0.22;

    // Robot knows exact origin of incoming attack: locks onto that region and immediately routes around cover even if player crouches!
    r.state = 'chase';
    r.awareness = 1.0;
    r.lastSeenX = dart.originPos.x;
    r.lastSeenZ = dart.originPos.z;
    r.investigateX = dart.originPos.x;
    r.investigateZ = dart.originPos.z;
    r.investigateTimer = 10.5;
    r.lostSightTimer = 0;
    r.recentPlayerTimer = 12.0;
    r.repathTimer = 0;
    r.waypoints = [];
    r.bodyYaw = Math.atan2(dart.originPos.x - r.x, dart.originPos.z - r.z);

    // Alert nearby allies (<= 12m) to investigate the attack origin as well
    for (const ally of this.robots) {
      if (ally.id === r.id) continue;
      if (Math.hypot(ally.x - r.x, ally.z - r.z) <= 12.0) {
        this.alertRobotToNoise(ally, dart.originPos.x, dart.originPos.z, 'near_miss');
      }
    }

    const isBoss = this.isBossVariant(r.variant);
    const isSpider = this.isSpiderVariant(r.variant);
    this.hitMarker = 'bullseye';
    this.hitMarkerTimer = 0.22;
    this.bullseyes += 1;
    this.spawnImpactBurst(hitPoint, true, isBoss ? 0xdc2626 : 0xf59e0b);

    if (r.hitsRemaining > 0) {
      this.sound.playTargetHit(true);
      // High-pitched angry robotic screech: normal robots on every lost life; Boss at half HP!
      const { dist: screechDist, pan: screechPan } = this.getSpatialAudioParams(r.x, r.z);
      if (isBoss) {
        if (r.hitsRemaining === Math.ceil(r.hitsMax / 2)) {
          this.sound.playRobotAngryScreech(screechDist, screechPan, true);
        }
      } else {
        this.sound.playRobotAngryScreech(screechDist, screechPan, false);
      }
      this.score += 120;
      const name =
        r.variant === 'spider_boss'
          ? 'ARANHA CHEFE'
          : r.variant === 'boss'
            ? 'CHEFE'
            : r.variant === 'spider'
              ? 'Aranha Robótica'
              : r.variant === 'five'
                ? 'Robô 5 Canos'
                : 'Robô 1 Cano';
      this.showToast(`Alvo acertado em ${name}! (${r.hitsRemaining}/${r.hitsMax} restantes)`, 'gold');
      this.recordDartHit(dart, name, 120);
      this.emitHud();
      return;
    }

    // Robot / Spider / Boss defeated -> hand off mesh to tumble & cardboard-crush death animation!
    const diffSpec = this.getRobotDiffSpec();
    this.sound.playRobotDestroy(isBoss);
    this.spawnImpactBurst(new THREE.Vector3(r.x, r.y + 0.9, r.z), true, isBoss ? 0x7f1d1d : 0xcfa574);
    this.dyingRobots.push({
      group: r.model.group,
      dispose: r.model.dispose,
      age: 0,
      duration: 0.88,
      fallDir: Math.random() < 0.5 ? 1 : -1,
      baseY: r.y,
      bodyYaw: r.bodyYaw,
    });
    const idx = this.robots.indexOf(r);
    if (idx !== -1) this.robots.splice(idx, 1);

    this.targetsDestroyedCount += 1;
    this.robotsDefeated += 1;

    if (isBoss) {
      this.bossDefeated = true;
      this.score += 1500;
      this.showToast(
        r.variant === 'spider_boss'
          ? 'ARANHA CHEFE DERROTADA! VITÓRIA!'
          : 'ROBÔ CHEFE DERROTADO! VITÓRIA!',
        'gold',
      );
      this.recordDartHit(dart, r.variant === 'spider_boss' ? 'Aranha Chefe' : 'Robô Chefe', 1500);
      this.checkVictoryCondition();
      this.emitHud();
      return;
    }

    // Easy mode bonus: every defeated enemy drops 1–2 extra loose darts!
    if (diffSpec.extraEasyAmmo) {
      const easyDarts = 1 + Math.floor(Math.random() * 2);
      const eSpot = resolveMazeCollision(r.x - 0.65, r.z + 0.55, 0.35, this.getCurrentGrid(), 0);
      this.spawnDynamicPickup('ammo', eSpot.x, eSpot.z, {
        ammoAmount: easyDarts,
        label: `DARDOS (+${easyDarts})`,
        popFromX: r.x,
        popFromZ: r.z,
      });
    }

    if (isSpider) {
      this.spidersDefeated += 1;
      this.score += 350;
      const dropOrder = ((this.spidersDefeated - 1) % 5) + 1;
      const dropSummary = this.spawnFixedSpiderDrops(dropOrder, r.x, r.z);
      // 0.5% base (+50% in Easy) bonus chance on spiders to drop POBRICKERS or Brown Capy!
      if (Math.random() < 0.005 * diffSpec.consumableChanceMult) {
        const cKind: 'pobrickers' | 'brown_capy' = Math.random() < 0.5 ? 'pobrickers' : 'brown_capy';
        const cSpot = resolveMazeCollision(r.x + 0.7, r.z + 0.7, 0.35, this.getCurrentGrid(), 0);
        this.spawnConsumablePickup(cKind, cSpot.x, cSpot.z, r.x, r.z);
      }
      this.showToast(
        `Aranha derrotada (${this.robotsDefeated}/${this.robotsTotalGoal})!${dropSummary ? ` Drops: ${dropSummary}` : ''}`,
        'gold',
      );
      this.recordDartHit(dart, 'Aranha Robótica', 350);
    } else {
      const robotPts = r.variant === 'five' ? 450 : 300;
      this.tanksDefeated += 1;
      this.score += robotPts;

      // Curated drop table per defeated tank robot (cycles 1..9 cleanly)
      const dropOrder = ((this.tanksDefeated - 1) % 9) + 1;
      let dropSummary = this.spawnFixedRobotDrops(dropOrder, r.x, r.z);

      // 10th tank robot defeated in Advanced & Hard: 50% chance to drop Cinturão de Balas (+10)!
      if (
        (this.robotDifficulty === 'advanced' || this.robotDifficulty === 'hard') &&
        this.tanksDefeated === 10 &&
        Math.random() < 0.5
      ) {
        const bSpot = resolveMazeCollision(r.x - 0.85, r.z + 0.65, 0.35, this.getCurrentGrid());
        if (
          this.spawnDynamicPickup('belt', bSpot.x, bSpot.z, {
            label: AMMO_HOLDER_SPECS.belt.name,
            popFromX: r.x,
            popFromZ: r.z,
          })
        ) {
          dropSummary = dropSummary ? `${dropSummary} · Cinturão +10` : 'Cinturão +10';
        }
      }

      // 1% base (+50% in Easy) bonus chance on any defeated tank robot to drop POBRICKERS or Brown Capy!
      if (Math.random() < 0.01 * diffSpec.consumableChanceMult) {
        const cKind: 'pobrickers' | 'brown_capy' = Math.random() < 0.5 ? 'pobrickers' : 'brown_capy';
        const cSpot = resolveMazeCollision(r.x + 0.85, r.z - 0.65, 0.35, this.getCurrentGrid());
        this.spawnConsumablePickup(cKind, cSpot.x, cSpot.z, r.x, r.z);
      }

      // Special Advanced & Hard rule: defeating 2 Tank Robots within 20s spawns an ambush Spider from inside the 2nd tank!
      if (diffSpec.doubleTankSpiderRule) {
        const nowSec = this.elapsedSeconds;
        this.recentTankKillTimes = this.recentTankKillTimes.filter((t) => nowSec - t <= 20.0);
        this.recentTankKillTimes.push(nowSec);
        if (this.recentTankKillTimes.length >= 2) {
          this.recentTankKillTimes = [];
          this.spidersSpawned += 1;
          this.robotsTotalGoal += 1;
          const ambushPos = resolveMazeCollision(r.x, r.z, 0.52, this.getCurrentGrid(), 0, true);
          this.spawnCardboardRobot('spider', this.spidersSpawned, ambushPos);
        }
      }

      this.showToast(
        `Robô derrotado (${this.robotsDefeated}/${this.robotsTotalGoal})!${dropSummary ? ` Drops: ${dropSummary}` : ''}`,
        'gold',
      );
      this.recordDartHit(dart, 'Robô', robotPts);
    }

    // Recompute respawn timer when below max active enemies (Hard always triggers 5s respawn!)
    if (this.robotsSpawnedCommon < diffSpec.enemiesBeforeBoss && this.robots.length < diffSpec.maxActiveRobots) {
      if (diffSpec.fixedRespawnSeconds !== null) {
        this.robotSpawnDuration = diffSpec.fixedRespawnSeconds;
        this.robotSpawnTimer = Math.min(
          this.robotSpawnTimer > 0 ? this.robotSpawnTimer : diffSpec.fixedRespawnSeconds,
          diffSpec.fixedRespawnSeconds,
        );
      } else if (this.robotSpawnTimer <= 0) {
        const nextDelay = Math.max(
          5,
          Math.round(this.getDynamicRobotSpawnDelay(this.robots.length) * diffSpec.spawnDelayMult),
        );
        this.robotSpawnDuration = nextDelay;
        this.robotSpawnTimer = nextDelay;
      }
    }

    this.checkVictoryCondition();
    this.emitHud();
  }

  /** Spawns the exact curated drop bundle for the 1st through 9th defeated cardboard robots */
  private spawnFixedRobotDrops(defeatOrder: number, rx: number, rz: number): string {
    const grid = this.getCurrentGrid();
    const spotAt = (slotIdx: number) => {
      const ang = (slotIdx / 3) * Math.PI * 2 + 0.35;
      const dist = slotIdx === 0 ? 0.15 : 0.95;
      return resolveMazeCollision(rx + Math.cos(ang) * dist, rz + Math.sin(ang) * dist, 0.35, grid);
    };

    const dropAmmoBox = (slot: number) => {
      const s = spotAt(slot);
      this.spawnRobotAmmoBox15(s.x, s.z, rx, rz);
    };
    const dropNormalAmmo = (slot: number, amount = 4) => {
      if (!this.getRobotDiffSpec().allowLooseAmmoDrops) return;
      const s = spotAt(slot);
      this.spawnDynamicPickup('ammo', s.x, s.z, {
        ammoAmount: amount,
        label: `DARDOS (+${amount})`,
        popFromX: rx,
        popFromZ: rz,
      });
    };
    const dropHealth = (slot: number) => {
      const s = spotAt(slot);
      this.spawnHealthPackPickup(s.x, s.z, rx, rz);
    };
    const dropStrips = (slot: number, amount: number) => {
      const s = spotAt(slot);
      this.spawnDynamicPickup('paper_strip', s.x, s.z, {
        stripAmount: amount,
        label: `TIRAS DE PAPEL (+${amount})`,
        popFromX: rx,
        popFromZ: rz,
      });
    };
    const dropSheets = (slot: number, amount: number) => {
      const s = spotAt(slot);
      this.spawnDynamicPickup('paper_sheet', s.x, s.z, {
        sheetAmount: amount,
        label: `FOLHAS DE PAPEL (+${amount})`,
        popFromX: rx,
        popFromZ: rz,
      });
    };
    const dropScissors = (slot: number, lvl: Exclude<ScissorsLevel, 0>) => {
      const s = spotAt(slot);
      this.spawnDynamicPickup('scissors', s.x, s.z, {
        scissorsLevel: lvl,
        label: SCISSORS_SPECS[lvl].name,
        popFromX: rx,
        popFromZ: rz,
      });
    };
    const dropMouthpiece3 = (slot: number) => {
      const s = spotAt(slot);
      this.spawnDynamicPickup('mouthpiece', s.x, s.z, {
        mouthpieceLevel: 3,
        label: MOUTHPIECE_SPECS[3].name,
        popFromX: rx,
        popFromZ: rz,
      });
    };
    const dropDrum = (slot: number) => {
      const s = spotAt(slot);
      this.spawnDynamicPickup('drum', s.x, s.z, {
        label: 'TAMBOR IMPROVISADO (+6 · MIRA PESADA)',
        popFromX: rx,
        popFromZ: rz,
      });
    };
    const dropBelt = (slot: number) => {
      const s = spotAt(slot);
      this.spawnDynamicPickup('belt', s.x, s.z, {
        label: AMMO_HOLDER_SPECS.belt.name,
        popFromX: rx,
        popFromZ: rz,
      });
    };
    const dropWeapon = (slot: number, lvl: WeaponLevel) => {
      const s = spotAt(slot);
      this.spawnDynamicPickup('weapon', s.x, s.z, {
        weaponLevel: lvl,
        label: WEAPON_SPECS[lvl].name,
        popFromX: rx,
        popFromZ: rz,
      });
    };

    switch (defeatOrder) {
      case 1:
        dropAmmoBox(0);
        dropStrips(1, 6);
        dropSheets(2, 4);
        return 'Caixa +10 Balas · 6 Tiras · 4 Folhas';
      case 2:
        dropNormalAmmo(0, 2);
        dropHealth(1);
        dropStrips(2, 6);
        return '+2 Balas · Buff Vida · 6 Tiras';
      case 3:
        dropScissors(0, 2);
        dropNormalAmmo(1, 2);
        dropStrips(2, 6);
        return 'Tesoura Nv.2 · +2 Balas · 6 Tiras';
      case 4: {
        dropNormalAmmo(0, 2);
        dropHealth(1);
        dropDrum(2);
        const chocSpot = resolveMazeCollision(rx - 0.9, rz, 0.35, grid);
        this.spawnConsumablePickup('pobrickers', chocSpot.x, chocSpot.z, rx, rz);
        return '+2 Balas · Buff Vida · Tambor +6 · POBRICKERS';
      }
      case 5: {
        dropHealth(0);
        dropStrips(1, 10);
        dropWeapon(2, 7);
        const bagSpot = resolveMazeCollision(rx, rz + 0.95, 0.35, grid);
        this.spawnDynamicPickup('bag', bagSpot.x, bagSpot.z, {
          forcedBagLevel: 2,
          label: BAG_SPECS[2].name,
          popFromX: rx,
          popFromZ: rz,
        });
        return 'Buff Vida · 10 Tiras · Arma 5 Tiros · Bolsa Nv.2';
      }
      case 6: {
        dropScissors(0, 3);
        dropAmmoBox(1);
        dropMouthpiece3(2);
        const capySpot = resolveMazeCollision(rx - 0.9, rz, 0.35, grid);
        this.spawnConsumablePickup('brown_capy', capySpot.x, capySpot.z, rx, rz);
        return 'Tesoura Nv.3 · Caixa +10 Balas · Bocal Nv.3 · Brown Capy';
      }
      case 7:
        dropNormalAmmo(0, 2);
        dropHealth(1);
        dropBelt(2);
        return '+2 Balas · Buff Vida · Cinturão +10';
      case 8:
        dropHealth(0);
        dropSheets(1, 5);
        dropStrips(2, 10);
        return 'Buff Vida · 5 Folhas · 10 Tiras';
      case 9:
      default:
        dropWeapon(0, 7);
        dropWeapon(1, 5);
        dropNormalAmmo(2, 2);
        return 'Arma 5 Tiros · Arma 2 Tiros · +2 Balas';
    }
  }

  /** Spawns the exact curated drop bundle for the 1st through 5th defeated Cardboard Spider Robots */
  private spawnFixedSpiderDrops(spiderOrder: number, sx: number, sz: number): string {
    const grid = this.getCurrentGrid();
    const baseSpot = resolveMazeCollision(sx, sz, 0.45, grid, 0);
    const spotAt = (slotIdx: number) => {
      const ang = (slotIdx / 3) * Math.PI * 2 + 0.5;
      const dist = slotIdx === 0 ? 0.18 : 0.9;
      return resolveMazeCollision(
        baseSpot.x + Math.cos(ang) * dist,
        baseSpot.z + Math.sin(ang) * dist,
        0.35,
        grid,
        0,
      );
    };

    const dropDarts = (slot: number, amount: number) => {
      if (!this.getRobotDiffSpec().allowLooseAmmoDrops) return;
      const s = spotAt(slot);
      this.spawnDynamicPickup('ammo', s.x, s.z, {
        ammoAmount: amount,
        label: `DARDOS (+${amount})`,
        popFromX: baseSpot.x,
        popFromZ: baseSpot.z,
      });
    };
    const dropStrips = (slot: number, amount: number) => {
      const s = spotAt(slot);
      this.spawnDynamicPickup('paper_strip', s.x, s.z, {
        stripAmount: amount,
        label: `TIRAS DE PAPEL (+${amount})`,
        popFromX: baseSpot.x,
        popFromZ: baseSpot.z,
      });
    };
    const dropSheets = (slot: number, amount: number) => {
      const s = spotAt(slot);
      this.spawnDynamicPickup('paper_sheet', s.x, s.z, {
        sheetAmount: amount,
        label: `FOLHAS DE PAPEL (+${amount})`,
        popFromX: baseSpot.x,
        popFromZ: baseSpot.z,
      });
    };
    const dropHealth = (slot: number) => {
      const s = spotAt(slot);
      this.spawnHealthPackPickup(s.x, s.z, baseSpot.x, baseSpot.z);
    };
    const dropWeapon = (slot: number, lvl: WeaponLevel) => {
      const s = spotAt(slot);
      this.spawnDynamicPickup('weapon', s.x, s.z, {
        weaponLevel: lvl,
        label: WEAPON_SPECS[lvl].name,
        popFromX: baseSpot.x,
        popFromZ: baseSpot.z,
      });
    };
    const dropBag3 = (slot: number) => {
      const s = spotAt(slot);
      this.spawnDynamicPickup('bag', s.x, s.z, {
        forcedBagLevel: 3,
        label: BAG_SPECS[3].name,
        popFromX: baseSpot.x,
        popFromZ: baseSpot.z,
      });
    };

    switch (spiderOrder) {
      case 1:
        dropStrips(0, 4);
        return '4 Tiras';
      case 2:
        dropHealth(0);
        dropStrips(1, 10);
        return 'Buff Vida · 10 Tiras';
      case 3:
        dropWeapon(0, 5);
        return 'Arma 2 Tiros';
      case 4:
        dropBag3(0);
        dropStrips(1, 10);
        return 'Bolsa Nv.3 · 10 Tiras';
      case 5:
      default:
        dropHealth(0);
        dropSheets(1, 5);
        dropWeapon(2, 5);
        return 'Buff Vida · 5 Folhas · Arma 2 Tiros';
    }
  }

  /** Starts an expressive, lightweight first-person equip animation without blocking player movement! */
  private startAttachmentAnimation(
    kind: 'quiver' | 'drum' | 'belt' | 'mouthpiece',
    mouthpieceLevel?: Exclude<MouthpieceLevel, 0>,
    oldMouthpieceLevel: MouthpieceLevel = 0,
    hadOldAmmoHolder = false,
  ) {
    this.clearAttachAnimation(false);
    this.posture = 'attaching';
    this.attachAnimKind = kind;
    this.attachAnimTimer = 0;
    this.attachAnimHadOldMouthpiece = kind === 'mouthpiece' && oldMouthpieceLevel > 0;
    this.attachAnimOldRemoved = false;
    this.attachAnimHideMouthpiece = false;
    this.attachAnimHideAmmoHolder = kind !== 'mouthpiece' && hadOldAmmoHolder;
    this.attachAnimDuration =
      kind === 'mouthpiece' ? (this.attachAnimHadOldMouthpiece ? 1.58 : 1.32) : 1.28;
    this.attachAnimSwapped = false;
    this.attachAnimSoundPlayed = false;

    if (this.attachAnimHideAmmoHolder) {
      this.rebuildEquippedWeaponMesh();
    }

    if (this.attachAnimHadOldMouthpiece && oldMouthpieceLevel !== 0) {
      const oldProp = createMouthpieceMesh(oldMouthpieceLevel, false, this.weaponMats);
      oldProp.visible = false;
      oldProp.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = false;
      });
      this.attachAnimOldPropMesh = oldProp;
      this.weaponPivot.add(oldProp);
    }

    const prop =
      kind === 'mouthpiece'
        ? createMouthpieceMesh(mouthpieceLevel ?? 1, false, this.weaponMats)
        : createItemShowcaseMesh(kind, this.weaponMats);
    if (kind !== 'mouthpiece') {
      prop.scale.setScalar(0.5);
    }
    prop.visible = !this.attachAnimHadOldMouthpiece;
    prop.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
    this.attachAnimPropMesh = prop;
    this.weaponPivot.add(prop);
  }

  private clearAttachAnimation(ensureWeaponRebuilt: boolean) {
    if (this.attachAnimPropMesh) {
      this.weaponPivot.remove(this.attachAnimPropMesh);
      this.attachAnimPropMesh = null;
    }
    if (this.attachAnimOldPropMesh) {
      this.weaponPivot.remove(this.attachAnimOldPropMesh);
      this.attachAnimOldPropMesh = null;
    }
    const hadHiddenBocal = this.attachAnimHideMouthpiece;
    const hadHiddenHolder = this.attachAnimHideAmmoHolder;
    this.attachAnimHideMouthpiece = false;
    this.attachAnimHideAmmoHolder = false;
    if (
      ensureWeaponRebuilt &&
      ((!this.attachAnimSwapped && this.attachAnimKind !== 'none') || hadHiddenBocal || hadHiddenHolder)
    ) {
      this.rebuildEquippedWeaponMesh();
    }
    if (this.posture === 'attaching') {
      this.posture = 'idle';
      this.hands.resetToRestPose();
    }
    this.attachAnimKind = 'none';
    this.attachAnimTimer = 0;
    this.attachAnimSwapped = false;
    this.attachAnimSoundPlayed = false;
    this.attachAnimHadOldMouthpiece = false;
    this.attachAnimOldRemoved = false;
  }

  private finishCurrentInspectStage() {
    if (this.inspectPropMesh) {
      this.weaponPivot.remove(this.inspectPropMesh);
      this.inspectPropMesh = null;
    }
    const needRebuild = this.inspectHideAmmoHolder || this.inspectHideMouthpiece;
    this.inspectHideAmmoHolder = false;
    this.inspectHideMouthpiece = false;
    if (needRebuild) {
      this.rebuildEquippedWeaponMesh();
    }
    if (this.inspectHoloGroup) {
      this.inspectHoloGroup.visible = false;
    }
    this.inspectStageDetached = false;
    this.inspectStageReattached = false;
    this.inspectStageSoundPlayed = false;
  }

  private clearInspectAnimation(ensureWeaponRebuilt: boolean) {
    if (this.inspectPropMesh) {
      this.weaponPivot.remove(this.inspectPropMesh);
      this.inspectPropMesh = null;
    }
    const hadHidden = this.inspectHideAmmoHolder || this.inspectHideMouthpiece;
    this.inspectHideAmmoHolder = false;
    this.inspectHideMouthpiece = false;
    if (ensureWeaponRebuilt && hadHidden) {
      this.rebuildEquippedWeaponMesh();
    }
    if (this.inspectHoloGroup) {
      this.inspectHoloGroup.visible = false;
    }
    if (this.posture === 'inspecting') {
      this.posture = 'idle';
      this.hands.resetToRestPose();
    }
    this.inspectTimer = 0;
    this.inspectTapSoundPlayed = false;
    this.inspectStages = [];
    this.inspectStageIndex = 0;
    this.inspectStageTimer = 0;
    this.inspectStageDetached = false;
    this.inspectStageReattached = false;
    this.inspectStageSoundPlayed = false;
  }

  /** Renders & positions the diegetic 3D attachment hologram on the left (holder) or right (mouthpiece) during inspect */
  private updateInspectHologram(
    side: 'left' | 'right',
    holderKind: AmmoHolderKind,
    mouthpieceLevel: MouthpieceLevel,
    alpha: number,
  ) {
    if (!this.inspectHoloGroup) {
      const canvas = document.createElement('canvas');
      canvas.width = 420;
      canvas.height = 260;
      this.inspectHoloCanvas = canvas;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.inspectHoloTex = tex;

      const grp = new THREE.Group();
      const geo = new THREE.PlaneGeometry(0.24, 0.148);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
      });
      this.inspectHoloMat = mat;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 25;
      grp.add(mesh);
      grp.visible = false;
      this.camera.add(grp);
      this.inspectHoloGroup = grp;
    }

    const cacheKey = side === 'left' ? `holder:${holderKind}` : `mouthpiece:${mouthpieceLevel}`;
    if (this.lastInspectHoloKey !== cacheKey && this.inspectHoloCanvas && this.inspectHoloTex) {
      this.lastInspectHoloKey = cacheKey;
      const ctx = this.inspectHoloCanvas.getContext('2d')!;
      const w = 420;
      const h = 260;
      ctx.clearRect(0, 0, w, h);

      let accentHex = '#38bdf8';
      let title = '';
      let badge = '';
      let stat1 = '';
      let stat2 = '';

      if (side === 'left') {
        const hSpec = AMMO_HOLDER_SPECS[holderKind];
        accentHex = holderKind === 'belt' ? '#c084fc' : holderKind === 'drum' ? '#f59e0b' : '#10b981';
        title = hSpec.shortName;
        badge = holderKind === 'belt' ? 'CINTURÃO +10' : holderKind === 'drum' ? 'TAMBOR +6' : 'SUPORTE +3';
        stat1 = `+${hSpec.capacity} DARDOS NA ARMA`;
        stat2 =
          holderKind === 'belt'
            ? 'RECARGA +3% · MIRA -30% · MOV -8%'
            : holderKind === 'drum'
              ? 'RECARGA +5%  ·  MIRA -25%'
              : 'RECARGA +20%  ·  MIRA 100%';
      } else {
        const lvl = (mouthpieceLevel === 0 ? 1 : mouthpieceLevel) as 1 | 2 | 3;
        const mSpec = MOUTHPIECE_SPECS[lvl];
        accentHex = `#${TIER_AURA_SPECS[lvl].hex.toString(16).padStart(6, '0')}`;
        title = mSpec.shortName;
        badge = `NÍVEL ${lvl}`;
        const spdPct = Math.round((mSpec.speedMult - 1) * 100);
        const gravPct = Math.round((1 - mSpec.gravityMult) * 100);
        stat1 = `+${spdPct}% FORÇA DE SOPRO`;
        stat2 = `-${gravPct}% QUEDA DO DARDO`;
      }

      // Parse RGB for alpha fills
      const r = parseInt(accentHex.slice(1, 3), 16);
      const g = parseInt(accentHex.slice(3, 5), 16);
      const b = parseInt(accentHex.slice(5, 7), 16);

      // Dark translucent holographic panel with radial glow
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 18, w * 0.5, h * 0.5, w * 0.62);
      bgGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.24)`);
      bgGrad.addColorStop(1, 'rgba(6, 12, 20, 0.80)');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.roundRect(10, 10, w - 20, h - 20, 16);
      ctx.fill();

      // Subtle holographic scanlines
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.06)`;
      for (let y = 18; y < h - 18; y += 6) {
        ctx.fillRect(14, y, w - 28, 2);
      }

      // Outer border
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.78)`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(10, 10, w - 20, h - 20, 16);
      ctx.stroke();

      // Glowing corner brackets
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 4;
      const br = 22;
      const corners: Array<[number, number, number, number]> = [
        [16, 16, 1, 1],
        [w - 16, 16, -1, 1],
        [16, h - 16, 1, -1],
        [w - 16, h - 16, -1, -1],
      ];
      for (const [cx, cy, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + dy * br);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx * br, cy);
        ctx.stroke();
      }

      // Schematic vector icon in upper-center
      ctx.save();
      ctx.strokeStyle = accentHex;
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.18)`;
      ctx.lineWidth = 3;
      const icx = w * 0.5;
      const icy = 94;
      if (side === 'left') {
        if (holderKind === 'drum') {
          // 6-tube revolver drum schematic
          ctx.beginPath();
          ctx.arc(icx, icy, 34, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
            ctx.beginPath();
            ctx.arc(icx + Math.cos(ang) * 19, icy + Math.sin(ang) * 19, 7.5, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(icx, icy, 6, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // 3-tube side quiver schematic
          for (let i = -1; i <= 1; i++) {
            const bx = icx + i * 24;
            ctx.beginPath();
            ctx.roundRect(bx - 8, icy - 28, 16, 56, 5);
            ctx.fill();
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(icx - 36, icy - 8);
          ctx.lineTo(icx + 36, icy - 8);
          ctx.moveTo(icx - 36, icy + 8);
          ctx.lineTo(icx + 36, icy + 8);
          ctx.stroke();
        }
      } else {
        // Tapered ergonomic mouthpiece schematic
        ctx.beginPath();
        ctx.moveTo(icx - 34, icy - 26);
        ctx.lineTo(icx + 34, icy - 18);
        ctx.lineTo(icx + 34, icy + 18);
        ctx.lineTo(icx - 34, icy + 26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Inner pressure rings
        ctx.beginPath();
        ctx.moveTo(icx - 10, icy - 22);
        ctx.lineTo(icx - 10, icy + 22);
        ctx.moveTo(icx + 12, icy - 19);
        ctx.lineTo(icx + 12, icy + 19);
        ctx.stroke();
      }
      ctx.restore();

      // Top badge
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.26)`;
      ctx.beginPath();
      ctx.roundRect(w * 0.5 - 66, 22, 132, 24, 6);
      ctx.fill();
      ctx.fillStyle = accentHex;
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, w * 0.5, 34);

      // Title
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(title, w * 0.5, 162);

      // Divider line
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.45)`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(56, 182);
      ctx.lineTo(w - 56, 182);
      ctx.stroke();

      // Stats
      ctx.fillStyle = accentHex;
      ctx.font = 'bold 16px monospace';
      ctx.fillText(stat1, w * 0.5, 206);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(stat2, w * 0.5, 230);

      this.inspectHoloTex.needsUpdate = true;
    }

    const clampedAlpha = THREE.MathUtils.clamp(alpha, 0, 1);
    const smoothAlpha = clampedAlpha * clampedAlpha * (3 - 2 * clampedAlpha);
    const bob = Math.sin(this.elapsedSeconds * 3.0) * 0.004;
    const isLeft = side === 'left';

    this.inspectHoloGroup.visible = smoothAlpha > 0.01;
    this.inspectHoloGroup.position.set(isLeft ? -0.265 : 0.265, 0.035 + bob, -0.52);
    // Perspectiva horizontal voltada suavemente para o centro da visão + leve inclinação lateral
    this.inspectHoloGroup.rotation.set(0.02, isLeft ? 0.34 : -0.34, isLeft ? 0.05 : -0.05);
    const scaleAnim = 0.88 + smoothAlpha * 0.12;
    this.inspectHoloGroup.scale.setScalar(scaleAnim);
    if (this.inspectHoloMat) {
      this.inspectHoloMat.opacity = smoothAlpha * 0.94;
    }
  }

  /** Lightweight 7-spark burst right along the barrel/attachment seam in weaponPivot local space */
  private spawnAttachmentSparks(origin: THREE.Vector3) {
    const colors = [0xfffbeb, 0xfde047, 0xf59e0b, 0x38bdf8];
    for (let i = 0; i < 7; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.puffSprite,
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(origin);
      sprite.scale.setScalar(0.022);
      this.weaponPivot.add(sprite);
      const ang = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
      this.attachAnimSparks.push({
        sprite,
        vel: new THREE.Vector3(
          Math.cos(ang) * (0.28 + Math.random() * 0.25) - 0.08,
          Math.sin(ang) * (0.28 + Math.random() * 0.25) + 0.08,
          (Math.random() - 0.5) * 0.24,
        ),
        life: 0,
        maxLife: 0.22 + Math.random() * 0.08,
      });
    }
  }

  private updateAttachSparks(dt: number) {
    if (this.attachAnimSparks.length === 0) return;
    for (let i = this.attachAnimSparks.length - 1; i >= 0; i--) {
      const s = this.attachAnimSparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.weaponPivot.remove(s.sprite);
        (s.sprite.material as THREE.SpriteMaterial).dispose();
        this.attachAnimSparks.splice(i, 1);
        continue;
      }
      s.vel.y -= 1.4 * dt;
      s.sprite.position.addScaledVector(s.vel, dt);
      const u = s.life / s.maxLife;
      (s.sprite.material as THREE.SpriteMaterial).opacity = 1 - u;
      s.sprite.scale.setScalar(0.024 * (1 - u * 0.7));
    }
  }

  /** Player dart hit a robot's armored cardboard body (non-target) -> dart crumples and drops! */
  private handleRobotBodyDeflect(dart: FlyingDart, hitPoint: THREE.Vector3) {
    this.worldDynamicGroup.remove(dart.mesh);
    this.sound.playCardboardThud();
    this.spawnImpactBurst(hitPoint, false, 0xb58c5e);

    // Spawn crumpled paper cone on the floor right below the impact!
    const crumpled = createPaperDartMesh(this.weaponMats, 0.95);
    crumpled.scale.set(1.25, 0.45, 0.55);
    crumpled.position.set(hitPoint.x, 0.04, hitPoint.z);
    crumpled.rotation.set(Math.random() * 0.6, Math.random() * Math.PI * 2, Math.random() * 0.6);
    this.worldDynamicGroup.add(crumpled);
    this.crumpledDarts.push(crumpled);
    if (this.crumpledDarts.length > 40) {
      const old = this.crumpledDarts.shift();
      if (old) this.worldDynamicGroup.remove(old);
    }
  }

  private checkVictoryCondition() {
    if (this.gameMode === 'robot_invasion') {
      if ((this.bossDefeated || this.robotsDefeated >= this.robotsTotalGoal) && this.phase === 'playing') {
        this.phase = 'victory';
        this.wasPointerLocked = false;
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
        this.sound.playPickup('weapon');
        this.emitHud();
      }
      return;
    }
    if (this.gameMode === 'can_range') {
      const remaining = this.canTargets.filter(
        (c) => c.state === 'standing' || c.state === 'falling_upright',
      ).length;
      if (this.canTargets.length > 0 && remaining === 0 && this.phase === 'playing') {
        this.phase = 'victory';
        this.wasPointerLocked = false;
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
        this.sound.playPickup('weapon');
        this.emitHud();
      }
      return;
    }
    if (this.gameMode !== 'time_attack') return;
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
    if (
      this.phase !== 'playing' ||
      this.gameMode === 'free_play' ||
      this.gameMode === 'can_range' ||
      this.gameMode === 'gallery_range' ||
      this.gameMode === 'robot_invasion'
    ) {
      return;
    }
    const targetsLeft = this.targets.filter((t) => t.state !== 'destroyed').length;
    if (targetsLeft === 0) return;

    const loadedTotal =
      this.weaponSlots[0].loadedDarts +
      this.weaponSlots[0].holderDarts +
      (this.weaponSlots[1]?.loadedDarts ?? 0) +
      (this.weaponSlots[1]?.holderDarts ?? 0);
    const dropsAvailable = this.collectibleDrops.filter((d) => !d.collected).length;
    const ammoPacksAvailable = this.pickups.filter(
      (p) => !p.collected && (p.kind === 'ammo' || p.kind === 'quiver' || p.kind === 'drum' || p.kind === 'belt'),
    ).length;
    const unopenedChests = this.chests.filter((c) => !c.opened).length;

    if (
      loadedTotal === 0 &&
      this.reserveDarts === 0 &&
      this.flyingDarts.length === 0 &&
      dropsAvailable === 0 &&
      ammoPacksAvailable === 0 &&
      unopenedChests === 0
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

  private tickBoostTimers(dt: number) {
    (['stamina', 'combat', 'craft', 'brown_capy', 'pobrickers'] as BoostKind[]).forEach((k) => {
      if (this.boostTimers[k] > 0) {
        this.boostTimers[k] = Math.max(0, this.boostTimers[k] - dt);
        if (this.boostTimers[k] <= 0) {
          this.boostOrder = this.boostOrder.filter((x) => x !== k);
        }
      }
    });
    if (this.boostTimers.pobrickers > 0 && this.hasHealthMechanic()) {
      this.pobrickersRegenAccum += dt;
      while (this.pobrickersRegenAccum >= 1.0) {
        this.pobrickersRegenAccum -= 1.0;
        if (this.playerHealth > 0 && this.playerHealth < this.playerMaxHealth) {
          this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 2);
        }
      }
    } else {
      this.pobrickersRegenAccum = 0;
    }
  }

  private emitHud() {
    const active = this.getActiveWeapon();
    const spec = WEAPON_SPECS[active.level];
    const holderSpec = AMMO_HOLDER_SPECS[active.ammoHolder];
    const targetsRemaining =
      this.gameMode === 'can_range'
        ? this.canTargets.filter((c) => c.state === 'standing' || c.state === 'falling_upright').length
        : this.targets.filter((t) => t.state !== 'destroyed').length;
    const recoverableDartsCount = this.collectibleDrops.filter((d) => !d.collected).length;

    const slotsCopy: [WeaponSlotItem, WeaponSlotItem | null] = [
      { ...this.weaponSlots[0] },
      this.weaponSlots[1] ? { ...this.weaponSlots[1] } : null,
    ];

    const activeBoosts: ActiveBoostHud[] = this.boostOrder
      .filter((k) => this.boostTimers[k] > 0)
      .map((k) => ({
        kind: k,
        remainingSeconds: this.boostTimers[k],
        totalSeconds: BOOST_SPECS[k].durationSeconds,
      }));

    this.onHudChange({
      phase: this.phase,
      gameMode: this.gameMode,
      craftingEnabled: this.isCraftingEnabled(),
      weaponSlots: slotsCopy,
      activeSlotIndex: this.activeSlotIndex,
      activeSlot: this.activeSlot,
      isMeleeActive: this.activeSlot === 1,
      weaponLevel: active.level,
      ammoHolder: active.ammoHolder,
      holderDarts: active.holderDarts,
      holderCapacity: holderSpec.capacity,
      mouthpieceLevel: active.mouthpieceLevel,
      loadedDarts: active.loadedDarts,
      chamberCapacity: spec.capacity,
      reserveDarts: this.reserveDarts,
      reserveMax: this.getReserveMax(),
      bagLevel: this.bagLevel,
      scissorsLevel: this.scissorsLevel,
      stamina: this.stamina,
      staminaExhausted: this.staminaExhausted,
      isSprinting: this.isSprinting,
      isSliding: this.isSliding,
      slideProgress: this.slideProgress,
      isCrouching: this.isCrouching,
      crouchProgress: this.crouchProgress,
      hasHealthMechanic: this.hasHealthMechanic(),
      playerHealth: this.playerHealth,
      playerMaxHealth: this.playerMaxHealth,
      damageFlash: this.damageFlash,
      robotsActive: this.robots.length,
      robotsDefeated: this.robotsDefeated,
      robotsTotal: this.robotsTotalGoal,
      nextRobotSpawnProgress:
        this.bossPhase === 'none' && this.robots.length >= this.getRobotDiffSpec().maxActiveRobots
          ? 1
          : this.robotSpawnDuration > 0
            ? THREE.MathUtils.clamp(1 - this.robotSpawnTimer / this.robotSpawnDuration, 0, 1)
            : 0,
      nextRobotSpawnSeconds: Math.max(0, this.robotSpawnTimer),
      bossPhase: this.bossPhase,
      bossHitsRemaining: this.robots.find((r) => this.isBossVariant(r.variant))?.hitsRemaining ?? 0,
      bossHitsMax: this.getRobotDiffSpec().bossHp,
      paperSheets: this.paperSheets,
      paperSheetsMax: this.getPaperSheetsMax(),
      paperStrips: this.paperStrips,
      paperStripsMax: this.getPaperStripsMax(),
      pobrickersCount: this.pobrickersCount,
      brownCapyCount: this.brownCapyCount,
      consumablesMax: this.getConsumablesMax(),
      consumingKind: this.consumeKind,
      consumingProgress:
        this.posture === 'consuming'
          ? Math.min(1, this.consumeTimer / Math.max(0.01, this.consumeDuration))
          : 0,
      craftingStage: this.craftingStage,
      craftingProgress:
        this.craftingStage === 'idle'
          ? 0
          : Math.min(1, this.craftingTimer / Math.max(0.01, this.craftingDuration)),
      ammoPulseId: this.ammoPulseId,
      posture: this.posture,
      reloadSource: this.reloadSource,
      aimProgress: this.aimProgress,
      reloadProgress:
        this.posture === 'reloading' ? Math.min(1, this.reloadTimer / this.reloadDuration) : 0,
      holderRefillProgress:
        this.posture === 'refilling_holder'
          ? Math.min(1, this.holderRefillTimer / Math.max(0.15, this.holderRefillDuration))
          : 0,
      stripAttachmentProgress: this.stripAttachmentProgress,
      stripAttachmentLabel: this.stripAttachmentLabel,
      stripAttachmentColor: this.stripAttachmentColor,
      countdownSeconds: this.phase === 'countdown' ? Math.max(0, this.countdownTimer) : 0,
      sniperRangeMeters: this.sniperRangeMeters,
      sniperKick: this.sniperKick,
      isHoldingBreath: this.isHoldingBreath,
      sniperSwayX: this.sniperSwayPxX,
      sniperSwayY: this.sniperSwayPxY,
      mapOpen: this.mapOpen,
      telemetry: {
        fps: Math.round(this.smoothedFps),
        frameMs: Number(this.smoothedFrameMs.toFixed(1)),
        speedMs: Number(this.currentSpeedMs.toFixed(1)),
        posX: Number(this.playerPos.x.toFixed(1)),
        posZ: Number(this.playerPos.z.toFixed(1)),
        activeDarts: this.flyingDarts.length,
        activeParticles: this.particles.length,
        isSoftwareGl: this.isSoftwareGl,
      },
      activeBoosts,
      settings: { ...this.settings },
      score: this.score,
      targetsRemaining,
      targetsTotal:
        this.gameMode === 'can_range'
          ? this.canTargets.length
          : this.gameMode === 'gallery_range'
            ? this.galleryRailTargets.length
            : this.targets.length,
      targetsDestroyedCount: this.targetsDestroyedCount,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      bullseyes: this.bullseyes,
      elapsedSeconds: this.elapsedSeconds,
      galleryTimerVisible:
        this.gameMode === 'gallery_range' &&
        !this.galleryInfiniteMode &&
        this.galleryRunState !== 'idle',
      galleryElapsedSeconds: this.galleryRunElapsed,
      galleryTargetsHit: this.galleryRunTargetsHit,
      galleryAutoResetSeconds: this.galleryAutoResetTimer,
      recoverableDartsCount,
      nearbyPrompt: this.nearbyPrompt,
      nearbyPromptTone: this.nearbyPromptTone,
      hintText: this.hintText,
      hitMarker: this.hitMarker,
      toast: this.toast,
      doubleHitBanner: this.doubleHitBanner,
      muted: this.sound.isMuted(),
      pointerLocked: this.pointerLocked,
      gamepadConnected: this.gamepadConnected,
      menuShowcaseWeapon: this.menuShowcaseWeapon,
      mouseSensitivity: this.mouseSensitivity,
      multiplayerMode: this.multiplayerMode,
      multiplayerRoomCode: this.multiplayerRoomCode,
      multiplayerPlayerCount: this.multiplayerPlayerCount,
      mpKillFeed: this.mpKillFeed,
      mpScoreboard: this.mpScoreboard,
      mpTeamScore: this.mpTeamScore,
      mpRespawnSeconds: this.mpRespawnTimer,
      mpEliminatedBy: this.mpEliminatedBy,
      mpMatchWinner: this.mpMatchWinner,
    });
  }

  private emitRadar() {
    const blips: RadarBlip[] = [];

    if (this.gameMode === 'can_range') {
      for (const c of this.canTargets) {
        if (c.state === 'standing' || c.state === 'falling_upright') {
          blips.push({ x: c.x, z: c.z, type: 'target' });
        }
      }
      blips.push({ x: CAN_RANGE_AMMO_STATION.x, z: CAN_RANGE_AMMO_STATION.z, type: 'ammo' });
    } else if (this.gameMode === 'gallery_range') {
      for (const gt of this.galleryRailTargets) {
        if (gt.state === 'standing') {
          blips.push({ x: gt.x, z: gt.z, type: 'target' });
        }
      }
      blips.push({ x: GALLERY_RANGE_AMMO_STATION.x, z: GALLERY_RANGE_AMMO_STATION.z, type: 'ammo' });
    } else if (this.gameMode === 'free_play' || this.gameMode === 'robot_invasion') {
      // Modo Livre & Invasão Robótica: targets/robots are HIDDEN from minimap! Only crafting crates are marked!
      for (const c of CRATE_WORKBENCHES) {
        blips.push({ x: c.x, z: c.z, type: 'crate' });
      }
    } else {
      // Modo Tempo: active targets are shown on minimap (crafting is disabled)
      for (const t of this.targets) {
        if (t.state === 'alive') {
          blips.push({ x: t.group.position.x, z: t.group.position.z, type: 'target' });
        }
      }
    }

    // Show active patrolling flying drones on radar & full tactical map!
    for (const d of this.drones) {
      if (d.state === 'alive') {
        blips.push({ x: d.x, z: d.z, type: 'drone' });
      }
    }

    // VANT active (10s): reveal live enemy positions (robots in Invasão Robótica & opponents in Arena!)
    if (this.vantRevealTimer > 0) {
      for (const r of this.robots) {
        blips.push({ x: r.x, z: r.z, type: this.isBossVariant(r.variant) ? 'boss' : 'enemy' });
      }
      if (this.multiplayerMode === 'arena') {
        for (const av of this.remoteAvatars.values()) {
          blips.push({ x: av.targetPos.x, z: av.targetPos.z, type: 'enemy' });
        }
      }
    }

    let maxAwareness = 0;
    let anyDetected = false;
    for (const r of this.robots) {
      if (r.awareness > maxAwareness) maxAwareness = r.awareness;
      if (r.state === 'chase') anyDetected = true;
    }
    const stealthState: 'hidden' | 'suspicious' | 'detected' = anyDetected
      ? 'detected'
      : maxAwareness > 0.05
        ? 'suspicious'
        : 'hidden';

    const snapshot: RadarSnapshot = {
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      cellSize: CELL_SIZE,
      grid: this.getCurrentGrid(),
      blips,
      soundRipples:
        this.soundRipples.length > 0
          ? this.soundRipples.map((sr) => ({
              x: sr.x,
              z: sr.z,
              maxRadius: sr.maxRadius,
              progress: Math.min(1, sr.age / sr.duration),
              kind: sr.kind,
            }))
          : undefined,
      areaLabel:
        this.gameMode === 'robot_invasion'
          ? 'PÁTIO DE TIJOLOS · INVASÃO ROBÓTICA'
          : this.gameMode === 'can_range'
            ? 'ESTANDE DE TIRO · SNIPER'
            : this.gameMode === 'gallery_range'
              ? 'ESTANDE DE TIRO · GALERIA DE TIRO'
              : this.gameMode === 'free_play'
                ? 'PÁTIO DE TIJOLOS · LIVRE'
                : 'LABIRINTO · MODO TEMPO',
      stealthState,
      stealthLevel: anyDetected ? 1 : maxAwareness,
      vantRemainingSeconds: this.vantRevealTimer > 0 ? Math.ceil(this.vantRevealTimer) : 0,
    };
    if (this.radarDrawCallback) {
      this.radarDrawCallback(snapshot);
    } else {
      this.onRadarChange(snapshot);
    }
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

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.0005, (now - this.lastFrameTime) / 1000);
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.lastFrameTime = now;

    // Smooth real-time telemetry (FPS & frame time in ms)
    const instFps = Math.min(240, 1 / rawDt);
    this.smoothedFps = this.smoothedFps * 0.9 + instFps * 0.1;
    this.smoothedFrameMs = this.smoothedFrameMs * 0.9 + rawDt * 1000 * 0.1;
    this.updateDynamicResolution(rawDt);

    this.pollGamepad(dt);

    if (this.phase === 'menu') {
      this.menuOrbitTime += dt * 0.45;
      const spawn = cellToWorld(PLAYER_SPAWN.col, PLAYER_SPAWN.row);
      const target1 = cellToWorld(TARGET_SPAWNS[0].col, TARGET_SPAWNS[0].row);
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
    } else if (this.phase === 'countdown') {
      this.menuDioramaGroup.visible = false;
      this.weaponPivot.visible = true;
      this.craftingRig.group.visible = false;
      this.countdownTimer -= dt;
      const secLeft = Math.ceil(this.countdownTimer);
      if (secLeft > 0 && secLeft < this.lastCountdownBeep) {
        this.lastCountdownBeep = secLeft;
        this.sound.playCountdownTick(false);
      }

      this.updateWeaponStateMachine(dt, 0);
      this.updateTargets(dt, now / 1000);
      this.updateBalloons(dt, now / 1000);
      this.updateDrones(dt, now / 1000);
      this.updateChests(dt, now / 1000);
      this.emitRadar();

      if (this.countdownTimer <= 0) {
        this.countdownTimer = 0;
        this.phase = 'playing';
        this.sound.playCountdownTick(true);
        this.showToast(
          this.gameMode === 'free_play'
            ? 'VAI! Explore o pátio, estoure balões e crie dardos.'
            : 'VAI! Destrua os 15 alvos — mais longe e menor = mais pontos!',
          'cyan',
        );
        this.emitHud();
      } else {
        this.hudThrottle += dt;
        if (this.hudThrottle >= 0.05) {
          this.hudThrottle = 0;
          this.emitHud();
        }
      }
    } else if (this.phase === 'crafting') {
      this.menuDioramaGroup.visible = false;
      this.weaponPivot.visible = false;
      this.craftingRig.group.visible = true;
      this.elapsedSeconds += dt;
      this.tickBoostTimers(dt);
      this.updateCraftingState(dt);
      this.updateTargets(dt, this.elapsedSeconds);
      this.updateCanTargets(dt);
      this.updateGalleryRailTargets(dt);
      this.updateBalloons(dt, this.elapsedSeconds);
      this.updateRobots(dt);
      this.updateEnemyDarts(dt);
      this.updateDrones(dt, this.elapsedSeconds);
      this.updateChests(dt, this.elapsedSeconds);
      this.updateParticles(dt);

      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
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
    } else if (this.phase === 'playing') {
      this.menuDioramaGroup.visible = false;
      this.weaponPivot.visible = true;
      this.craftingRig.group.visible = false;
      this.elapsedSeconds += dt;
      this.tickBoostTimers(dt);

      const moveSpeedNorm = this.mpRespawnTimer > 0 ? 0 : this.updatePlayerMovement(dt);
      this.updateWeaponStateMachine(dt, moveSpeedNorm);
      this.updateAttachSparks(dt);
      this.updateTargets(dt, this.elapsedSeconds);
      this.updateCanTargets(dt);
      this.updateGalleryRailTargets(dt);
      this.updateBalloons(dt, this.elapsedSeconds);
      this.updateRobots(dt);
      this.updateEnemyDarts(dt);
      this.updateMpVisualDartsAndRespawn(dt);
      this.updateDrones(dt, this.elapsedSeconds);
      this.updateChests(dt, this.elapsedSeconds);
      this.updateFlyingDarts(dt);
      this.updatePickupsAndProximity(dt, this.elapsedSeconds);
      this.updateParticles(dt);
      this.checkOutOfAmmo(dt);

      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
      }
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
      if (this.doubleHitBannerTimer > 0) {
        this.doubleHitBannerTimer -= dt;
        if (this.doubleHitBannerTimer <= 0) this.doubleHitBanner = null;
      }

      this.hudThrottle += dt;
      if (this.hudThrottle >= 0.1) {
        this.hudThrottle = 0;
        this.emitHud();
      }
      // Smooth 30Hz imperative canvas minimap draw (zero React re-renders!)
      this.radarThrottle += dt;
      if (this.radarThrottle >= 0.033) {
        this.radarThrottle = 0;
        this.emitRadar();
      }
    } else if (this.phase === 'inventory') {
      this.menuDioramaGroup.visible = false;
      this.weaponPivot.visible = true;
      this.craftingRig.group.visible = false;
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) {
          this.toast = null;
          this.emitHud();
        }
      }
      if (this.settings.showTelemetry) {
        this.hudThrottle += dt;
        if (this.hudThrottle >= 0.25) {
          this.hudThrottle = 0;
          this.emitHud();
        }
      }
    } else {
      this.menuDioramaGroup.visible = false;
      if (this.settings.showTelemetry) {
        this.hudThrottle += dt;
        if (this.hudThrottle >= 0.25) {
          this.hudThrottle = 0;
          this.emitHud();
        }
      }
    }

    // Advance visual acoustic ripples on minimap
    if (this.soundRipples.length > 0) {
      for (let i = this.soundRipples.length - 1; i >= 0; i--) {
        this.soundRipples[i].age += dt;
        if (this.soundRipples[i].age >= this.soundRipples[i].duration) {
          this.soundRipples.splice(i, 1);
        }
      }
    }

    this.atmosphere.update(dt, this.phase === 'playing');
    this.updateRemotePlayers(dt);

    const showLocalRig =
      this.phase === 'playing' || this.phase === 'paused' || this.phase === 'countdown';
    const hasGlbBody = Boolean(this.localBodyRig.glbBones);
    // Use character.glb's own continuous arms & hands when loaded (zero wrist seam!)
    this.hands.group.visible = !hasGlbBody;

    this.localBodyRig.root.visible = showLocalRig;
    if (showLocalRig) {
      let rightTarget: THREE.Vector3 | null = null;
      let leftTarget: THREE.Vector3 | null = null;
      if (hasGlbBody && this.weaponPivot.visible) {
        this.camera.updateMatrixWorld(true);
        if (this.hands.rightHand.visible) {
          this.hands.rightHand.getWorldPosition(_v1);
          rightTarget = _v1;
        }
        if (this.hands.leftHand.visible) {
          this.hands.leftHand.getWorldPosition(_v2);
          leftTarget = _v2;
        }
      }
      updateLocalPlayerBodyRig(
        this.localBodyRig,
        {
          x: this.playerPos.x,
          y: this.playerY,
          z: this.playerPos.z,
          yaw: this.playerYaw,
          horizSpeed: Math.hypot(this.lastHorizVelX, this.lastHorizVelZ),
          isSprinting: this.isSprinting,
          isCrouching: this.isCrouching,
          isSliding: this.isSliding,
          slideProgress: this.slideProgress,
          rightHandTarget: rightTarget,
          leftHandTarget: leftTarget,
        },
        dt,
      );
    }

    if (this.arsenalActive && this.phase === 'menu') {
      this.updateAndRenderArsenal(dt, now);
    } else if (!this.backgroundRenderPaused) {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
    }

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
    window.removeEventListener('gamepadconnected', this.onGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnected);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);

    this.arsenalWeapons.forEach((g) => disposeObject3D(g, this.weaponMats.sharedSet));
    this.arsenalWeapons.clear();
    if (this.arsenalPedestal) {
      disposeObject3D(this.arsenalPedestal);
      this.arsenalPedestal = null;
    }
    this.arsenalGlowRingMat = null;
    this.arsenalScene = null;
    this.arsenalCamera = null;

    this.clearDynamicWorld();
    this.craftingRig.dispose();
    this.atmosphere.dispose();
    this.mazeDispose();
    this.weaponMats.dispose();
    this.textures.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
