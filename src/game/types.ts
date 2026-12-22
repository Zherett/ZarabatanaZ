export type WeaponLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type ArsenalWeaponId = WeaponLevel | 'karambit';

export type WorkshopCategory = 'weapons' | 'enemies' | 'targets' | 'items';

export type WorkshopItemId =
  | ArsenalWeaponId
  | 'enemy_single'
  | 'enemy_spider'
  | 'enemy_five'
  | 'enemy_boss'
  | 'enemy_spider_boss'
  | 'target_standard'
  | 'target_standard_medium'
  | 'target_standard_small'
  | 'target_balloon'
  | 'target_balloon_1'
  | 'target_balloon_2'
  | 'target_balloon_3'
  | 'target_balloon_vant'
  | 'target_can'
  | 'target_bottle'
  | 'target_drone'
  | 'item_bag_1'
  | 'item_bag_2'
  | 'item_bag_3'
  | 'item_dart'
  | 'item_ammo_crate'
  | 'item_quiver'
  | 'item_drum'
  | 'item_belt'
  | 'item_bocal_1'
  | 'item_bocal_2'
  | 'item_bocal_3'
  | 'item_sheet'
  | 'item_strips'
  | 'item_scissors_1'
  | 'item_scissors_2'
  | 'item_scissors_3'
  | 'item_boost_stamina'
  | 'item_boost_combat'
  | 'item_boost_craft'
  | 'item_health_pack'
  | 'item_brown_capy'
  | 'item_pobrickers';

export type GameMode =
  | 'time_attack'
  | 'free_play'
  | 'can_range'
  | 'gallery_range'
  | 'robot_invasion';

export type RobotDifficulty = 'easy' | 'normal' | 'advanced' | 'hard';

export interface RobotDifficultySpec {
  id: RobotDifficulty;
  name: string;
  badge: string;
  enemiesBeforeBoss: number;
  maxActiveRobots: number;
  spawnDelayMult: number;
  fixedRespawnSeconds: number | null;
  bossCountdownSeconds: number;
  robotHpBonus: number;
  bossIsSpider: boolean;
  bossHp: number;
  soundDetectMult: number;
  startConsumables: number;
  healDropMaxHp: number;
  consumableChanceMult: number;
  allowLooseAmmoDrops: boolean;
  extraEasyAmmo: boolean;
  doubleTankSpiderRule: boolean;
  startWeaponLevel: WeaponLevel;
  startMouthpieceLevel: MouthpieceLevel;
  startReserveDarts: number;
  startStrips: number;
  startSheets: number;
  startScissorsLevel: ScissorsLevel;
  chestBeltChance: number;
}

export const ROBOT_DIFFICULTY_SPECS: Record<RobotDifficulty, RobotDifficultySpec> = {
  easy: {
    id: 'easy',
    name: 'FÁCIL',
    badge: '+BALAS · +50% CHOC/CAPY',
    enemiesBeforeBoss: 10,
    maxActiveRobots: 3,
    spawnDelayMult: 1.0,
    fixedRespawnSeconds: null,
    bossCountdownSeconds: 60,
    robotHpBonus: 0,
    bossIsSpider: false,
    bossHp: 10,
    soundDetectMult: 1.0,
    startConsumables: 1,
    healDropMaxHp: 80,
    consumableChanceMult: 1.5,
    allowLooseAmmoDrops: true,
    extraEasyAmmo: true,
    doubleTankSpiderRule: false,
    startWeaponLevel: 1,
    startMouthpieceLevel: 0,
    startReserveDarts: 0,
    startStrips: 0,
    startSheets: 0,
    startScissorsLevel: 0,
    chestBeltChance: 0.05,
  },
  normal: {
    id: 'normal',
    name: 'NORMAL',
    badge: 'PADRÃO',
    enemiesBeforeBoss: 10,
    maxActiveRobots: 3,
    spawnDelayMult: 1.0,
    fixedRespawnSeconds: null,
    bossCountdownSeconds: 60,
    robotHpBonus: 0,
    bossIsSpider: false,
    bossHp: 10,
    soundDetectMult: 1.0,
    startConsumables: 1,
    healDropMaxHp: 80,
    consumableChanceMult: 1.0,
    allowLooseAmmoDrops: true,
    extraEasyAmmo: false,
    doubleTankSpiderRule: false,
    startWeaponLevel: 1,
    startMouthpieceLevel: 0,
    startReserveDarts: 0,
    startStrips: 0,
    startSheets: 0,
    startScissorsLevel: 0,
    chestBeltChance: 0.05,
  },
  advanced: {
    id: 'advanced',
    name: 'AVANÇADO',
    badge: '15+CHEFE · ARANHA CHEFE · SOM 1.5×',
    enemiesBeforeBoss: 15,
    maxActiveRobots: 4,
    spawnDelayMult: 0.5,
    fixedRespawnSeconds: null,
    bossCountdownSeconds: 20,
    robotHpBonus: 1,
    bossIsSpider: true,
    bossHp: 15,
    soundDetectMult: 1.5,
    startConsumables: 0,
    healDropMaxHp: 60,
    consumableChanceMult: 1.0,
    allowLooseAmmoDrops: false,
    extraEasyAmmo: false,
    doubleTankSpiderRule: true,
    startWeaponLevel: 1,
    startMouthpieceLevel: 1,
    startReserveDarts: 4, // 1 no cano + 4 reserva = 5 balas
    startStrips: 4,
    startSheets: 1,
    startScissorsLevel: 1,
    chestBeltChance: 0.01,
  },
  hard: {
    id: 'hard',
    name: 'DIFÍCIL',
    badge: '20+CHEFE · 5s RESPAWN · 20 HP CHEFE',
    enemiesBeforeBoss: 20,
    maxActiveRobots: 5,
    spawnDelayMult: 0.5,
    fixedRespawnSeconds: 5,
    bossCountdownSeconds: 10,
    robotHpBonus: 2,
    bossIsSpider: true,
    bossHp: 20,
    soundDetectMult: 1.5,
    startConsumables: 0,
    healDropMaxHp: 40,
    consumableChanceMult: 1.0,
    allowLooseAmmoDrops: false,
    extraEasyAmmo: false,
    doubleTankSpiderRule: true,
    startWeaponLevel: 2,
    startMouthpieceLevel: 1,
    startReserveDarts: 5, // 1 no cano + 5 reserva = 6 balas
    startStrips: 4,
    startSheets: 1,
    startScissorsLevel: 1,
    chestBeltChance: 0.01,
  },
};

export type MultiplayerMode = 'coop' | 'arena';

/** Feature gate for Multiplayer (Co-op & Arena) */
export const MULTIPLAYER_ENABLED = false;

export type MultiplayerConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface MultiplayerPlayerInfo {
  id: string;
  nickname: string;
  color: string;
  isHost: boolean;
}

export interface MultiplayerRoomState {
  code: string;
  mode: MultiplayerMode;
  status: 'lobby' | 'playing';
  seed: number;
  hostId: string;
  players: MultiplayerPlayerInfo[];
}

export interface RemotePlayerState {
  id: string;
  nickname: string;
  color: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  weaponLevel: WeaponLevel;
  isMelee: boolean;
  isSprinting: boolean;
  isSliding: boolean;
  isCrouching?: boolean;
  isAiming: boolean;
  health?: number;
  updatedAt: number;
}

export interface MultiplayerScoreEntry {
  id: string;
  nickname: string;
  color: string;
  kills: number;
  deaths: number;
  score: number;
}

export interface KillFeedItem {
  id: number;
  text: string;
  accent: 'red' | 'gold' | 'cyan';
}

export interface MultiplayerModeSpec {
  id: MultiplayerMode;
  name: string;
  badge: string;
  shortSummary: string;
  description: string;
  craftingEnabled: boolean;
  pvpEnabled: boolean;
  chestRespawnSeconds: number;
}

export const MULTIPLAYER_MODE_SPECS: Record<MultiplayerMode, MultiplayerModeSpec> = {
  coop: {
    id: 'coop',
    name: 'CO-OP',
    badge: 'HOST + AMIGOS',
    shortSummary: 'Host cria a sala • coletam recursos e pontuam juntos',
    description:
      'Um jogador cria o host, os amigos entram na sala e todos coletam recursos, fabricam dardos e pontuam juntos em equipe.',
    craftingEnabled: true,
    pvpEnabled: false,
    chestRespawnSeconds: 36,
  },
  arena: {
    id: 'arena',
    name: 'ARENA',
    badge: 'TODOS CONTRA TODOS',
    shortSummary: 'Sem craft • balas em baús rápidos, chão e balões',
    description:
      'Todos contra todos! Sem craft — todas as balas vêm de baús com respawn mais rápido, chão, balões e drones.',
    craftingEnabled: false,
    pvpEnabled: true,
    chestRespawnSeconds: 16,
  },
};

export interface WeaponSpec {
  level: WeaponLevel;
  name: string;
  shortName: string;
  lengthCm: number;
  lengthMeters: number;
  capacity: number; // 1 for standard, 2 for double barrel, 5 for five-barrel cluster
  aimFov: number;
  swayAmount: number;
  moveSwayMultiplier: number;
  aimSpeed: number; // damping lambda (higher = faster ADS)
  reloadTime: number; // base seconds to load 1 dart (lower = faster reload)
  dartSpeed: number; // m/s (higher = stronger & longer range)
  gravityScale: number; // multiplier on 9.81 (higher = stronger bullet drop)
  airDrag: number; // aerodynamic slowdown factor
  crosshairSpread: number; // px radius
  hasFrontSight: boolean;
  hasScope: boolean;
  isDoubleBarrel: boolean;
  isFiveBarrel: boolean;
  supportsAttachments: boolean;
  supportsMouthpiece: boolean;
  description: string;
}

export const WEAPON_SPECS: Record<WeaponLevel, WeaponSpec> = {
  1: {
    level: 1,
    name: 'CANO BÁSICO (50 CM)',
    shortName: 'CANO BÁSICO',
    lengthCm: 50,
    lengthMeters: 0.50,
    capacity: 1,
    aimFov: 69,
    swayAmount: 0.010,
    moveSwayMultiplier: 1.35,
    aimSpeed: 11.5,
    reloadTime: 0.85,
    dartSpeed: 31,
    gravityScale: 0.96,
    airDrag: 0.24,
    crosshairSpread: 18,
    hasFrontSight: false,
    hasScope: false,
    isDoubleBarrel: false,
    isFiveBarrel: false,
    supportsAttachments: true,
    supportsMouthpiece: true,
    description: 'Tubo marrom cru de PVC 20mm. Leve e rápido de recarregar, com queda moderada em média distância.',
  },
  2: {
    level: 2,
    name: 'CANO COM UM CABO',
    shortName: 'UM CABO',
    lengthCm: 50,
    lengthMeters: 0.50,
    capacity: 1,
    aimFov: 65,
    swayAmount: 0.0075,
    moveSwayMultiplier: 1.15,
    aimSpeed: 13.5,
    reloadTime: 0.92,
    dartSpeed: 34,
    gravityScale: 0.84,
    airDrag: 0.20,
    crosshairSpread: 15,
    hasFrontSight: false,
    hasScope: false,
    isDoubleBarrel: false,
    isFiveBarrel: false,
    supportsAttachments: true,
    supportsMouthpiece: true,
    description: 'Cabo traseiro curvo. Mira mais firme e menor decaimento do dardo.',
  },
  3: {
    level: 3,
    name: 'CANO COM DOIS CABOS',
    shortName: 'DOIS CABOS',
    lengthCm: 50,
    lengthMeters: 0.50,
    capacity: 1,
    aimFov: 61,
    swayAmount: 0.006,
    moveSwayMultiplier: 0.85,
    aimSpeed: 15.5,
    reloadTime: 1.00,
    dartSpeed: 37,
    gravityScale: 0.72,
    airDrag: 0.17,
    crosshairSpread: 13,
    hasFrontSight: false,
    hasScope: false,
    isDoubleBarrel: false,
    isFiveBarrel: false,
    supportsAttachments: true,
    supportsMouthpiece: true,
    description: 'Cabos traseiro e dianteiro. Puxa a mira bem rápido e dispara mais firme.',
  },
  4: {
    level: 4,
    name: 'CANO COM CABO E MIRA',
    shortName: 'CABO E MIRA',
    lengthCm: 50,
    lengthMeters: 0.50,
    capacity: 1,
    aimFov: 54,
    swayAmount: 0.004,
    moveSwayMultiplier: 0.72,
    aimSpeed: 17.5,
    reloadTime: 1.08,
    dartSpeed: 41,
    gravityScale: 0.60,
    airDrag: 0.14,
    crosshairSpread: 9,
    hasFrontSight: true,
    hasScope: false,
    isDoubleBarrel: false,
    isFiveBarrel: false,
    supportsAttachments: true,
    supportsMouthpiece: true,
    description: 'Alça de mira improvisada. Puxada ágil, alta precisão e queda reduzida.',
  },
  5: {
    level: 5,
    name: 'CANO DUPLO LADO A LADO',
    shortName: 'CANO DUPLO',
    lengthCm: 50,
    lengthMeters: 0.50,
    capacity: 2,
    aimFov: 58,
    swayAmount: 0.0048,
    moveSwayMultiplier: 0.82,
    aimSpeed: 16.0,
    reloadTime: 1.05,
    dartSpeed: 38,
    gravityScale: 0.52,
    airDrag: 0.14,
    crosshairSpread: 13,
    hasFrontSight: true,
    hasScope: false,
    isDoubleBarrel: true,
    isFiveBarrel: false,
    supportsAttachments: true,
    supportsMouthpiece: false,
    description: 'Dois canos paralelos com vedação integrada (desempenho de Bocal Nv.1). Não aceita bocal.',
  },
  6: {
    level: 6,
    name: 'CANO SNIPER (70 CM)',
    shortName: 'CANO SNIPER',
    lengthCm: 70,
    lengthMeters: 0.70,
    capacity: 1,
    aimFov: 28,
    swayAmount: 0.0085,
    moveSwayMultiplier: 0.78,
    aimSpeed: 8.0,
    reloadTime: 1.45,
    dartSpeed: 72,
    gravityScale: 0.22,
    airDrag: 0.03,
    crosshairSpread: 5,
    hasFrontSight: false,
    hasScope: true,
    isDoubleBarrel: false,
    isFiveBarrel: false,
    supportsAttachments: true,
    supportsMouthpiece: true,
    description: 'Longo alcance com luneta, apoio frontal e queda leve progressiva. Segure [SHIFT] para prender a respiração.',
  },
  7: {
    level: 7,
    name: 'CANO QUÍNTUPLO (5 CANOS)',
    shortName: '5 CANOS',
    lengthCm: 50,
    lengthMeters: 0.50,
    capacity: 5,
    aimFov: 60,
    swayAmount: 0.009,
    moveSwayMultiplier: 1.15,
    aimSpeed: 11.5,
    reloadTime: 1.12,
    dartSpeed: 35,
    gravityScale: 0.68,
    airDrag: 0.18,
    crosshairSpread: 18,
    hasFrontSight: true,
    hasScope: false,
    isDoubleBarrel: false,
    isFiveBarrel: true,
    supportsAttachments: false,
    supportsMouthpiece: false,
    description: 'Feixe artesanal de 5 canos de PVC (5 tiros). Alcance médio — não aceita bocal nem porta-dardos.',
  },
};

export type MouthpieceLevel = 0 | 1 | 2 | 3;

export interface MouthpieceSpec {
  level: MouthpieceLevel;
  name: string;
  shortName: string;
  speedMult: number; // Extra blow pressure velocity multiplier
  gravityMult: number; // Reduces bullet drop (< 1 = less drop)
  dragMult: number; // Reduces aerodynamic deceleration
  description: string;
}

export const MOUTHPIECE_SPECS: Record<MouthpieceLevel, MouthpieceSpec> = {
  0: {
    level: 0,
    name: 'SEM BOCAL',
    shortName: 'SEM BOCAL',
    speedMult: 1.0,
    gravityMult: 1.0,
    dragMult: 1.0,
    description: 'Sopro direto no cano de PVC.',
  },
  1: {
    level: 1,
    name: 'BOCAL SIMPLES (NV.1)',
    shortName: 'BOCAL NV.1',
    speedMult: 1.10,
    gravityMult: 0.83,
    dragMult: 0.88,
    description: 'Bocal largo para vedação de boca. +10% força de sopro e -17% queda do dardo.',
  },
  2: {
    level: 2,
    name: 'BOCAL REFORÇADO (NV.2)',
    shortName: 'BOCAL NV.2',
    speedMult: 1.20,
    gravityMult: 0.68,
    dragMult: 0.77,
    description: 'Câmara ergonômica selada com fita. +20% força de sopro e -32% queda do dardo.',
  },
  3: {
    level: 3,
    name: 'BOCAL ALTA PRESSÃO (NV.3)',
    shortName: 'BOCAL NV.3',
    speedMult: 1.30,
    gravityMult: 0.56,
    dragMult: 0.65,
    description: 'Vedação máxima de pressão de sopro. +30% força e -44% queda em longas distâncias.',
  },
};

export type AmmoHolderKind = 'none' | 'quiver' | 'drum' | 'belt';

export interface AmmoHolderSpec {
  kind: AmmoHolderKind;
  name: string;
  shortName: string;
  capacity: number; // Individual extra darts held on THIS weapon (0, 3, 6, or 10)
  reloadTimeMult: number; // < 1 = faster reload
  aimSpeedMult: number; // < 1 = slower ADS
  moveSpeedMult: number; // < 1 = slower movement speed while holding this weapon
  description: string;
}

export const AMMO_HOLDER_SPECS: Record<AmmoHolderKind, AmmoHolderSpec> = {
  none: {
    kind: 'none',
    name: 'SEM ACESSÓRIO',
    shortName: 'SEM PORTA',
    capacity: 0,
    reloadTimeMult: 1.0,
    aimSpeedMult: 1.0,
    moveSpeedMult: 1.0,
    description: 'Sem suporte lateral de dardos na arma.',
  },
  quiver: {
    kind: 'quiver',
    name: 'PORTA-DARDOS (+3)',
    shortName: 'PORTA-DARDOS +3',
    capacity: 3,
    reloadTimeMult: 0.8,
    aimSpeedMult: 1.0,
    moveSpeedMult: 1.0,
    description: 'Suporte lateral p/ 3 dardos. +20% velocidade de recarga sem afetar a mira.',
  },
  drum: {
    kind: 'drum',
    name: 'TAMBOR IMPROVISADO (+6)',
    shortName: 'TAMBOR +6',
    capacity: 6,
    reloadTimeMult: 0.95,
    aimSpeedMult: 0.75,
    moveSpeedMult: 1.0,
    description: 'Tambor de 6 canos de PVC com fita. +6 dardos na arma, +5% recarga e -25% velocidade de mira.',
  },
  belt: {
    kind: 'belt',
    name: 'CINTURÃO DE BALAS (+10)',
    shortName: 'CINTURÃO +10',
    capacity: 10,
    reloadTimeMult: 0.97,
    aimSpeedMult: 0.70,
    moveSpeedMult: 0.92,
    description:
      'Cinturão articulado de 10 canos com tiras elásticas. +10 dardos extras, +3% recarga, -30% mira e -8% movimento.',
  },
};

export type BagLevel = 0 | 1 | 2 | 3;

export interface BagSpec {
  level: BagLevel;
  name: string;
  shortName: string;
  maxDarts: number;
  maxSheets: number;
  maxStrips: number;
  maxConsumables: number; // Max POBRICKERS and max Brown Capy (each)
  description: string;
}

export const BAG_SPECS: Record<BagLevel, BagSpec> = {
  0: {
    level: 0,
    name: 'SEM BOLSA',
    shortName: 'SEM BOLSA',
    maxDarts: 5,
    maxSheets: 5,
    maxStrips: 12,
    maxConsumables: 1,
    description: 'Bolsos comuns: até 5 dardos, 5 folhas, 12 tiras e 1 de cada consumível.',
  },
  1: {
    level: 1,
    name: 'BOLSA TÁTICA (NV.1)',
    shortName: 'BOLSA NV.1',
    maxDarts: 15,
    maxSheets: 10,
    maxStrips: 20,
    maxConsumables: 2,
    description: 'Expande o limite para 15 dardos, 10 folhas, 20 tiras e 2 de cada consumível.',
  },
  2: {
    level: 2,
    name: 'BOLSA REFORÇADA (NV.2)',
    shortName: 'BOLSA NV.2',
    maxDarts: 18,
    maxSheets: 12,
    maxStrips: 24,
    maxConsumables: 3,
    description: 'Expande o limite para 18 dardos, 12 folhas, 24 tiras e 3 de cada consumível.',
  },
  3: {
    level: 3,
    name: 'BOLSA EXPEDICIONÁRIA (NV.3)',
    shortName: 'BOLSA NV.3',
    maxDarts: 21,
    maxSheets: 14,
    maxStrips: 28,
    maxConsumables: 3,
    description: 'Capacidade máxima: 21 dardos, 14 folhas, 28 tiras e 3 de cada consumível.',
  },
};

export type ScissorsLevel = 0 | 1 | 2 | 3;

export interface ScissorsSpec {
  level: ScissorsLevel;
  name: string;
  shortName: string;
  cutDurationNormal: number;
  cutDurationBoost: number;
  description: string;
}

export const SCISSORS_SPECS: Record<ScissorsLevel, ScissorsSpec> = {
  0: {
    level: 0,
    name: 'SEM TESOURA',
    shortName: 'SEM TESOURA',
    cutDurationNormal: 0,
    cutDurationBoost: 0,
    description: 'Encontre uma tesoura (Nv. 1–3) no mapa para cortar folhas.',
  },
  1: {
    level: 1,
    name: 'TESOURA BÁSICA (NV.1)',
    shortName: 'TESOURA NV.1',
    cutDurationNormal: 3.4,
    cutDurationBoost: 1.15,
    description: 'Tesoura escolar padrão. Velocidade normal de corte.',
  },
  2: {
    level: 2,
    name: 'TESOURA PRETA (NV.2)',
    shortName: 'TESOURA NV.2',
    cutDurationNormal: 2.75,
    cutDurationBoost: 0.95,
    description: 'Lâminas pretas mais afiadas. Corta ~20% mais rápido.',
  },
  3: {
    level: 3,
    name: 'TESOURA DE COSTURA (NV.3)',
    shortName: 'TESOURA NV.3',
    cutDurationNormal: 2.2,
    cutDurationBoost: 0.78,
    description: 'Tesoura vermelha de precisão. Velocidade máxima de corte.',
  },
};

export const TIER_AURA_SPECS: Record<
  1 | 2 | 3,
  {
    hex: number;
    opacity: number;
    glowScale: number;
    borderClass: string;
    textClass: string;
    bgClass: string;
    badgeLabel: string;
  }
> = {
  1: {
    hex: 0x60a5fa,
    opacity: 0.55,
    glowScale: 1.0,
    borderClass: 'border-sky-400/55',
    textClass: 'text-sky-300',
    bgClass: 'bg-sky-500/12',
    badgeLabel: 'NV.1',
  },
  2: {
    hex: 0xfacc15,
    opacity: 0.78,
    glowScale: 1.15,
    borderClass: 'border-yellow-400/75',
    textClass: 'text-yellow-300',
    bgClass: 'bg-yellow-500/15',
    badgeLabel: 'NV.2',
  },
  3: {
    hex: 0xc084fc,
    opacity: 0.92,
    glowScale: 1.32,
    borderClass: 'border-purple-400/85',
    textClass: 'text-purple-300',
    bgClass: 'bg-purple-500/18',
    badgeLabel: 'NV.3',
  },
};

export type AttachmentKind = 'mouthpiece' | 'ammoHolder';

/** Individual weapon instance carried in one of the player's 2 weapon slots (or dropped on the ground) */
export interface WeaponSlotItem {
  id: string;
  level: WeaponLevel;
  loadedDarts: number; // Independent ammo chambered inside THIS weapon
  ammoHolder: AmmoHolderKind; // Independent Porta-Dardos (+3) or Tambor (+6) mounted on THIS weapon
  holderDarts: number; // Independent darts tucked inside THIS weapon's ammo holder (0..3 or 0..6)
  mouthpieceLevel: MouthpieceLevel; // Independent Bocal mounted on THIS weapon
  /** Set when player manually downgrades ammoHolder (e.g. drum -> quiver) so higher holders won't auto-equip */
  blockAutoUpgradeAmmoHolder?: boolean;
  /** Set when player manually downgrades mouthpiece (e.g. Lv.3 -> Lv.1) so higher mouthpieces won't auto-equip */
  blockAutoUpgradeMouthpiece?: boolean;
}

export type GamePhase =
  | 'menu'
  | 'countdown'
  | 'playing'
  | 'crafting'
  | 'inventory'
  | 'paused'
  | 'victory'
  | 'defeated'
  | 'out_of_ammo';

export type TargetSize = 'large' | 'medium' | 'small';

export interface TargetSizeSpec {
  size: TargetSize;
  label: string;
  radiusScale: number;
  scoreMult: number;
}

export const TARGET_SIZE_SPECS: Record<TargetSize, TargetSizeSpec> = {
  large: { size: 'large', label: 'Grande', radiusScale: 1.0, scoreMult: 1.0 },
  medium: { size: 'medium', label: 'Médio', radiusScale: 0.72, scoreMult: 1.45 },
  small: { size: 'small', label: 'Pequeno', radiusScale: 0.48, scoreMult: 2.0 },
};

export type AimStyle = 'crosshair' | 'weapon_sight';

export interface TelemetrySnapshot {
  fps: number;
  frameMs: number;
  speedMs: number;
  posX: number;
  posZ: number;
  activeDarts: number;
  activeParticles: number;
  isSoftwareGl: boolean;
}

export type WeaponPosture =
  | 'idle'
  | 'aiming'
  | 'reloading'
  | 'refilling_holder'
  | 'inspecting'
  | 'attaching'
  | 'quick_firing'
  | 'consuming';

export type ActiveSlotNumber = 1 | 2 | 3; // 1 = Karambit Melee, 2 = Primary Blowgun (slot 0), 3 = Secondary Blowgun (slot 1)

export type GamepadNavAction = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back' | 'menu';

export type ReloadSource = 'bag' | 'quiver' | 'drum' | 'belt';

export type SprintMode = 'hold' | 'toggle';
export type CrouchMode = 'toggle' | 'hold';
export type InputDisplayMode = 'keyboard' | 'gamepad';
export type GamepadIconStyle = 'ps' | 'xbox';

export type SoundProfile = 'real' | 'digital';

export type StealthState = 'hidden' | 'suspicious' | 'detected';

export type GamepadAction =
  | 'fire'
  | 'aim'
  | 'jump'
  | 'slide'
  | 'sprint'
  | 'interact'
  | 'reload'
  | 'inspect'
  | 'swapWeapon'
  | 'melee'
  | 'inventory'
  | 'pause';

export type GamepadBindings = Record<GamepadAction, number>;

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  fire: 7, // RT / R2
  aim: 6, // LT / L2
  jump: 0, // A / Cross
  slide: 1, // B / Circle
  interact: 2, // X / Square
  reload: 3, // Y / Triangle
  inspect: 4, // LB / L1
  swapWeapon: 5, // RB / R1
  melee: 11, // R3 (Right Stick Click)
  sprint: 10, // L3 (Left Stick Click)
  inventory: 12, // D-Pad Up
  pause: 9, // Start / Options
};

export function formatGamepadButtonLabel(
  btnIndex: number,
  style?: GamepadIconStyle,
): string {
  if (style === 'ps') {
    const psLabels: Record<number, string> = {
      0: '✕',
      1: '◯',
      2: '▢',
      3: '△',
      4: 'L1',
      5: 'R1',
      6: 'L2',
      7: 'R2',
      8: 'SHARE',
      9: 'OPTIONS',
      10: 'L3',
      11: 'R3',
      12: 'D-Pad ↑',
      13: 'D-Pad ↓',
      14: 'D-Pad ←',
      15: 'D-Pad →',
      16: 'PS',
    };
    return psLabels[btnIndex] ?? `BTN ${btnIndex}`;
  }
  if (style === 'xbox') {
    const xboxLabels: Record<number, string> = {
      0: 'A',
      1: 'B',
      2: 'X',
      3: 'Y',
      4: 'LB',
      5: 'RB',
      6: 'LT',
      7: 'RT',
      8: 'VIEW',
      9: 'MENU',
      10: 'LS',
      11: 'RS',
      12: 'D-Pad ↑',
      13: 'D-Pad ↓',
      14: 'D-Pad ←',
      15: 'D-Pad →',
      16: 'XBOX',
    };
    return xboxLabels[btnIndex] ?? `BTN ${btnIndex}`;
  }
  const labels: Record<number, string> = {
    0: 'A / ✕',
    1: 'B / ◯',
    2: 'X / ▢',
    3: 'Y / △',
    4: 'LB / L1',
    5: 'RB / R1',
    6: 'LT / L2',
    7: 'RT / R2',
    8: 'Select / Share',
    9: 'Start / Options',
    10: 'L3',
    11: 'R3',
    12: 'D-Pad ↑',
    13: 'D-Pad ↓',
    14: 'D-Pad ←',
    15: 'D-Pad →',
    16: 'Home',
  };
  return labels[btnIndex] ?? `BTN ${btnIndex}`;
}

export interface GameSettings {
  inputDisplayMode: InputDisplayMode;
  gamepadIconStyle: GamepadIconStyle;
  sprintMode: SprintMode;
  crouchMode: CrouchMode;
  keepSprintAfterSlide: boolean;
  aimStyle: AimStyle;
  adsSensitivity: number; // Multiplier when aiming normal weapons (0.2..1.5)
  sniperAdsSensitivity: number; // Multiplier when aiming Sniper scope (0.15..1.5)
  soundProfile: SoundProfile; // 'real' (default recorded samples) | 'digital' (pleasant synthesized sounds)
  autoReload: boolean; // Accessibility: auto-reload empty chamber when ammo available (off by default)
  centerDot: boolean; // Accessibility: permanent center white dot to prevent motion sickness (off by default)
  leftHandedMode: boolean; // Accessibility: mirror hands, weapon viewmodel, animations & crafting rig (off by default)
  showTelemetry: boolean;
  autoLootPaper: boolean;
  autoLootAttachments: boolean;
  autoLootDarts: boolean;
  interactKey: string; // KeyboardEvent.code (e.g. 'KeyE')
  inventoryKey: string; // KeyboardEvent.code (e.g. 'KeyI')
  inspectKey: string; // KeyboardEvent.code (e.g. 'KeyJ')
  meleeKey: string; // KeyboardEvent.code (e.g. 'KeyV')
  chocolateKey: string; // KeyboardEvent.code (default 'Digit4')
  energyKey: string; // KeyboardEvent.code (default 'Digit5')
  nextWeaponBind: string; // 'WheelUp' | 'WheelDown' | 'Mouse1'..'Mouse4' | KeyboardEvent.code
  prevWeaponBind: string; // 'WheelUp' | 'WheelDown' | 'Mouse1'..'Mouse4' | KeyboardEvent.code
  gamepadEnabled: boolean;
  gamepadSensitivity: number;
  gamepadDeadzone: number;
  gamepadInvertY: boolean;
  gamepadVibration: boolean;
  gamepadBindings: GamepadBindings;
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  inputDisplayMode: 'keyboard',
  gamepadIconStyle: 'ps',
  sprintMode: 'hold',
  crouchMode: 'toggle',
  keepSprintAfterSlide: true,
  aimStyle: 'crosshair',
  adsSensitivity: 1.0,
  sniperAdsSensitivity: 0.85,
  soundProfile: 'real',
  autoReload: false,
  centerDot: false,
  leftHandedMode: false,
  showTelemetry: false,
  autoLootPaper: true,
  autoLootAttachments: true,
  autoLootDarts: true,
  interactKey: 'KeyE',
  inventoryKey: 'KeyI',
  inspectKey: 'KeyJ',
  meleeKey: 'KeyV',
  chocolateKey: 'Digit4',
  energyKey: 'Digit5',
  nextWeaponBind: 'WheelUp',
  prevWeaponBind: 'WheelDown',
  gamepadEnabled: true,
  gamepadSensitivity: 1.0,
  gamepadDeadzone: 0.15,
  gamepadInvertY: false,
  gamepadVibration: true,
  gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS },
};

export function formatKeyCodeLabel(code: string): string {
  if (code === 'WheelUp') return 'SCROLL ↑';
  if (code === 'WheelDown') return 'SCROLL ↓';
  if (code === 'Mouse0') return 'MOUSE ESQ';
  if (code === 'Mouse1') return 'MOUSE MEIO';
  if (code === 'Mouse2') return 'MOUSE DIR';
  if (code === 'Mouse3') return 'MOUSE 4';
  if (code === 'Mouse4') return 'MOUSE 5';
  if (code.startsWith('Mouse')) return `MOUSE ${Number(code.slice(5)) + 1}`;
  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  if (code === 'Tab') return 'TAB';
  if (code === 'CapsLock') return 'CAPS';
  if (code === 'Backquote') return '`';
  return code.replace(/^(Key|Digit|Arrow)/, '').toUpperCase();
}

export type BoostKind = 'stamina' | 'combat' | 'craft' | 'brown_capy' | 'pobrickers';

export interface BoostSpec {
  kind: BoostKind;
  name: string;
  shortName: string;
  durationSeconds: number;
  colorHex: number;
  description: string;
}

export const BOOST_SPECS: Record<BoostKind, BoostSpec> = {
  stamina: {
    kind: 'stamina',
    name: 'BOOST DE ESTAMINA',
    shortName: 'ESTAMINA',
    durationSeconds: 120, // 2 min
    colorHex: 0x22c55e,
    description: '-45% gasto de estamina na corrida e no slide, e +35% velocidade de recuperação.',
  },
  combat: {
    kind: 'combat',
    name: 'BOOST DE MIRA & RECARGA',
    shortName: 'AGILIDADE',
    durationSeconds: 120, // 2 min
    colorHex: 0x38bdf8,
    description: '+35% velocidade de puxar a mira e -30% tempo de recarga da arma e suportes.',
  },
  craft: {
    kind: 'craft',
    name: 'BOOST DE CRAFT ÁGIL',
    shortName: 'CRAFT ÁGIL',
    durationSeconds: 120, // 2 min
    colorHex: 0xfbbf24,
    description: 'Acelera o recorte de papel em tiras e a produção de dardos na bancada de craft.',
  },
  brown_capy: {
    kind: 'brown_capy',
    name: 'BROWN CAPY · ENERGÉTICO',
    shortName: 'BROWN CAPY',
    durationSeconds: 120, // 2 min
    colorHex: 0x16a34a,
    description:
      'Congela o gasto de estamina, aumenta a força e distância do tiro (+25%) e acelera a recarga (-30%) por 2 minutos.',
  },
  pobrickers: {
    kind: 'pobrickers',
    name: 'POBRICKERS · CHOCOLATE',
    shortName: 'POBRICKERS',
    durationSeconds: 120, // 2 min
    colorHex: 0xb45309,
    description:
      'Recupera instantaneamente +25 de vida e regenera progressivamente +2 de vida a cada 1 segundo durante 2 minutos.',
  },
};

export interface ActiveBoostHud {
  kind: BoostKind;
  remainingSeconds: number;
  totalSeconds: number;
}

export type CraftingStage = 'idle' | 'slicing' | 'folding' | 'flying_to_hud';

export interface HudToast {
  id: number;
  text: string;
  accent?: 'default' | 'gold' | 'cyan' | 'red';
}

export interface DoubleHitBanner {
  id: number;
  detail: string;
  totalPoints: number;
}

export interface RadarBlip {
  x: number;
  z: number;
  type: 'target' | 'crate' | 'weapon' | 'quiver' | 'ammo' | 'drone' | 'enemy' | 'boss';
}

export interface RadarSoundRipple {
  x: number;
  z: number;
  maxRadius: number;
  /** 0..1 expansion progress */
  progress: number;
  kind: 'player' | 'balloon';
}

export interface RadarSnapshot {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cellSize: number;
  grid: number[][]; // 0 = floor, 1 = tall wall, 2 = half-height wall
  blips: RadarBlip[];
  soundRipples?: RadarSoundRipple[];
  areaLabel: string;
  stealthState?: StealthState;
  stealthLevel?: number; // 0..1 circular yellow fill progress
  vantRemainingSeconds?: number; // > 0 while VANT enemy-reveal radar is active
}

export interface GameHudState {
  phase: GamePhase;
  gameMode: GameMode;
  craftingEnabled: boolean;
  weaponSlots: [WeaponSlotItem, WeaponSlotItem | null];
  activeSlotIndex: 0 | 1; // Currently selected blowgun slot (0 = Primary [2], 1 = Secondary [3])
  activeSlot: ActiveSlotNumber; // 1 = Melee Karambit, 2 = Primary Blowgun, 3 = Secondary Blowgun
  isMeleeActive: boolean;
  weaponLevel: WeaponLevel;
  ammoHolder: AmmoHolderKind;
  holderDarts: number;
  holderCapacity: number;
  mouthpieceLevel: MouthpieceLevel;
  loadedDarts: number;
  chamberCapacity: number;
  reserveDarts: number; // Personal bag loose darts (EXCLUDING chambered & weapon-holder darts)
  reserveMax: number; // Personal bag dart limit (5 / 15 / 18 / 21)
  bagLevel: BagLevel;
  scissorsLevel: ScissorsLevel;
  stamina: number; // 0..100
  staminaExhausted: boolean;
  isSprinting: boolean;
  isSliding: boolean;
  slideProgress: number; // 0..1 smooth crouch/slide blend for HUD & test leg sprite
  isCrouching: boolean;
  crouchProgress: number; // 0..1 smooth camera crouch blend
  hasHealthMechanic: boolean;
  playerHealth: number;
  playerMaxHealth: number;
  damageFlash: number; // 0..1 red vignette impulse on hit
  robotsActive: number;
  robotsDefeated: number;
  robotsTotal: number;
  nextRobotSpawnProgress: number; // 0..1 circular ring fill for next robot spawn
  nextRobotSpawnSeconds: number; // seconds remaining until next robot/boss spawns
  bossPhase: 'none' | 'countdown' | 'active';
  bossHitsRemaining: number;
  bossHitsMax: number;
  paperSheets: number;
  paperSheetsMax: number;
  paperStrips: number;
  paperStripsMax: number;
  pobrickersCount: number;
  brownCapyCount: number;
  consumablesMax: number;
  consumingKind: 'pobrickers' | 'brown_capy' | null;
  consumingProgress: number; // 0..1
  craftingStage: CraftingStage;
  craftingProgress: number; // 0..1
  ammoPulseId: number;
  posture: WeaponPosture;
  reloadSource: ReloadSource;
  aimProgress: number; // 0..1
  reloadProgress: number; // 0..1
  holderRefillProgress: number; // 0..1 when holding R to refill quiver/drum
  stripAttachmentProgress: number; // 0..1 when holding E to strip an attachment from a floor weapon
  stripAttachmentLabel: string | null;
  stripAttachmentColor: string;
  countdownSeconds: number; // > 0 during 'countdown' phase (5s Time Attack, 3s Free Play)
  sniperRangeMeters: number | null;
  sniperKick: number; // 0..1 optical scope kick impulse
  isHoldingBreath: boolean;
  sniperSwayX: number; // px offset for live scope reticle breathing sway
  sniperSwayY: number;
  mapOpen: boolean;
  telemetry: TelemetrySnapshot;
  activeBoosts: ActiveBoostHud[];
  settings: GameSettings;
  score: number;
  targetsRemaining: number;
  targetsTotal: number;
  targetsDestroyedCount: number;
  shotsFired: number;
  shotsHit: number;
  bullseyes: number;
  elapsedSeconds: number;
  galleryTimerVisible: boolean;
  galleryElapsedSeconds: number;
  galleryTargetsHit: number;
  galleryAutoResetSeconds: number;
  recoverableDartsCount: number;
  nearbyPrompt: string | null;
  nearbyPromptTone: 'default' | 'better' | 'worse' | 'item' | 'crate';
  hintText: string | null;
  hitMarker: 'none' | 'hit' | 'bullseye';
  toast: HudToast | null;
  doubleHitBanner: DoubleHitBanner | null;
  muted: boolean;
  pointerLocked: boolean;
  gamepadConnected: boolean;
  menuShowcaseWeapon: WeaponLevel;
  mouseSensitivity: number;
  multiplayerMode: MultiplayerMode | null;
  multiplayerRoomCode: string | null;
  multiplayerPlayerCount: number;
  mpKillFeed: KillFeedItem[];
  mpScoreboard: MultiplayerScoreEntry[];
  mpTeamScore: number;
  mpRespawnSeconds: number;
  mpEliminatedBy: string | null;
  mpMatchWinner: string | null;
}
