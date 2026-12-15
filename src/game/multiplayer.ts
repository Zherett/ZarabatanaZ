import {
  MultiplayerConnectionStatus,
  MultiplayerMode,
  MultiplayerRoomState,
  MultiplayerScoreEntry,
  RemotePlayerState,
  WeaponLevel,
} from './types';

export interface LocalNetworkPlayerPayload {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  weaponLevel: WeaponLevel;
  isMelee: boolean;
  isSprinting: boolean;
  isSliding: boolean;
  isCrouching: boolean;
  isAiming: boolean;
  health: number;
}

export interface RemoteDartPayload {
  shooterId: string;
  ox: number;
  oy: number;
  oz: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  drag: number;
  isSniper: boolean;
  isDouble: boolean;
}

export interface PlayerDamagedPayload {
  attackerId: string;
  attackerName: string;
  damage: number;
  newHealth: number;
  isHeadshot: boolean;
  killed: boolean;
}

export interface CoopEntityHitPayload {
  byId: string;
  byName: string;
  entityKind: 'target' | 'balloon' | 'drone';
  entityId: number;
  points: number;
}

export interface MultiplayerSnapshot {
  status: MultiplayerConnectionStatus;
  error: string | null;
  playerId: string | null;
  room: MultiplayerRoomState | null;
  serverUrl: string;
}

export function getDefaultWsUrl(): string {
  if (typeof window === 'undefined') return 'ws://localhost:3000/ws';
  try {
    const params = new URLSearchParams(window.location.search);
    const paramServer = params.get('server');
    if (paramServer && paramServer.trim().length > 0) {
      return normalizeWsUrl(paramServer);
    }
  } catch {
    // ignore URL parse errors
  }
  const envUrl = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_MP_WS_URL;
  if (envUrl && envUrl.trim().length > 0) {
    return normalizeWsUrl(envUrl);
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function normalizeWsUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return getDefaultWsUrl();
  if (trimmed.startsWith('https://')) {
    return 'wss://' + trimmed.slice('https://'.length).replace(/\/+$/, '') + '/ws';
  }
  if (trimmed.startsWith('http://')) {
    return 'ws://' + trimmed.slice('http://'.length).replace(/\/+$/, '') + '/ws';
  }
  if (!trimmed.startsWith('ws://') && !trimmed.startsWith('wss://')) {
    const proto = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
    return proto + trimmed.replace(/\/+$/, '') + (trimmed.includes('/ws') ? '' : '/ws');
  }
  return trimmed;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: MultiplayerConnectionStatus = 'disconnected';
  private error: string | null = null;
  private playerId: string | null = null;
  private room: MultiplayerRoomState | null = null;
  private serverUrl: string = getDefaultWsUrl();
  private remotePlayers = new Map<string, RemotePlayerState>();
  private pingInterval: number | null = null;

  private onSnapshotChange: (snap: MultiplayerSnapshot) => void;
  private onMatchStarted: (mode: MultiplayerMode, seed: number, room: MultiplayerRoomState) => void;
  private onRemotePlayersChange: (players: RemotePlayerState[]) => void;
  private onDartFired?: (dart: RemoteDartPayload) => void;
  private onChestOpened?: (chestId: string) => void;
  private onPickupTaken?: (pickupId: string) => void;
  private onPlayerDamaged?: (payload: PlayerDamagedPayload) => void;
  private onKillFeed?: (text: string, accent: 'red' | 'gold' | 'cyan') => void;
  private onScoreboardUpdate?: (scoreboard: MultiplayerScoreEntry[], teamScore: number) => void;
  private onCoopEntityHit?: (payload: CoopEntityHitPayload) => void;
  private onMatchWinner?: (winnerName: string, kills: number) => void;

  constructor(opts: {
    onSnapshotChange: (snap: MultiplayerSnapshot) => void;
    onMatchStarted: (mode: MultiplayerMode, seed: number, room: MultiplayerRoomState) => void;
    onRemotePlayersChange: (players: RemotePlayerState[]) => void;
    onDartFired?: (dart: RemoteDartPayload) => void;
    onChestOpened?: (chestId: string) => void;
    onPickupTaken?: (pickupId: string) => void;
    onPlayerDamaged?: (payload: PlayerDamagedPayload) => void;
    onKillFeed?: (text: string, accent: 'red' | 'gold' | 'cyan') => void;
    onScoreboardUpdate?: (scoreboard: MultiplayerScoreEntry[], teamScore: number) => void;
    onCoopEntityHit?: (payload: CoopEntityHitPayload) => void;
    onMatchWinner?: (winnerName: string, kills: number) => void;
  }) {
    this.onSnapshotChange = opts.onSnapshotChange;
    this.onMatchStarted = opts.onMatchStarted;
    this.onRemotePlayersChange = opts.onRemotePlayersChange;
    this.onDartFired = opts.onDartFired;
    this.onChestOpened = opts.onChestOpened;
    this.onPickupTaken = opts.onPickupTaken;
    this.onPlayerDamaged = opts.onPlayerDamaged;
    this.onKillFeed = opts.onKillFeed;
    this.onScoreboardUpdate = opts.onScoreboardUpdate;
    this.onCoopEntityHit = opts.onCoopEntityHit;
    this.onMatchWinner = opts.onMatchWinner;
  }

  public getSnapshot(): MultiplayerSnapshot {
    return {
      status: this.status,
      error: this.error,
      playerId: this.playerId,
      room: this.room,
      serverUrl: this.serverUrl,
    };
  }

  private emitSnapshot() {
    this.onSnapshotChange(this.getSnapshot());
  }

  private emitRemotePlayers() {
    this.onRemotePlayersChange(Array.from(this.remotePlayers.values()));
  }

  private ensureConnected(customServerUrl?: string): Promise<WebSocket> {
    const nextUrl = customServerUrl ? normalizeWsUrl(customServerUrl) : this.serverUrl;
    if (this.ws && this.ws.readyState === WebSocket.OPEN && nextUrl === this.serverUrl) {
      return Promise.resolve(this.ws);
    }

    this.disconnect(true);
    this.serverUrl = nextUrl;
    this.status = 'connecting';
    this.error = null;
    this.emitSnapshot();

    return new Promise<WebSocket>((resolve, reject) => {
      let settled = false;
      let socket: WebSocket;
      try {
        socket = new WebSocket(this.serverUrl);
      } catch {
        this.status = 'error';
        this.error = 'Endereço WebSocket inválido.';
        this.emitSnapshot();
        reject(new Error(this.error));
        return;
      }

      this.ws = socket;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.status = 'error';
          this.error =
            'Não foi possível conectar ao servidor multiplayer. Verifique se "npm run dev:mp" (ou o Codespace) está rodando.';
          try {
            socket.close();
          } catch {
            // ignore
          }
          this.emitSnapshot();
          reject(new Error(this.error));
        }
      }, 5000);

      socket.addEventListener('open', () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        this.status = 'connected';
        this.error = null;
        this.startPing();
        this.emitSnapshot();
        resolve(socket);
      });

      socket.addEventListener('message', (ev) => {
        this.handleMessage(ev.data);
      });

      socket.addEventListener('error', () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          this.status = 'error';
          this.error =
            'Falha na conexão WebSocket. Inicie o servidor com "npm run dev:mp" ou confira a URL do servidor.';
          this.emitSnapshot();
          reject(new Error(this.error));
        }
      });

      socket.addEventListener('close', () => {
        this.stopPing();
        if (this.ws === socket) {
          this.ws = null;
          if (this.status !== 'error') {
            this.status = 'disconnected';
          }
          this.room = null;
          this.remotePlayers.clear();
          this.emitRemotePlayers();
          this.emitSnapshot();
        }
      });
    });
  }

  private startPing() {
    this.stopPing();
    this.pingInterval = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping', t: Date.now() }));
      }
    }, 15000);
  }

  private stopPing() {
    if (this.pingInterval !== null) {
      window.clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  private handleMessage(raw: unknown) {
    if (typeof raw !== 'string') return;
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }

    const type = msg.type;
    if (type === 'welcome') {
      this.playerId = typeof msg.playerId === 'string' ? msg.playerId : null;
      this.emitSnapshot();
      return;
    }

    if (type === 'error') {
      this.error = typeof msg.message === 'string' ? msg.message : 'Erro no servidor multiplayer.';
      this.emitSnapshot();
      return;
    }

    if (type === 'room_joined') {
      this.playerId = typeof msg.playerId === 'string' ? msg.playerId : this.playerId;
      this.room = (msg.room as MultiplayerRoomState) ?? null;
      this.error = null;
      this.remotePlayers.clear();
      this.emitRemotePlayers();
      this.emitSnapshot();
      return;
    }

    if (type === 'room_state') {
      this.room = (msg.room as MultiplayerRoomState) ?? null;
      if (this.room) {
        const validIds = new Set(this.room.players.map((p) => p.id));
        for (const id of Array.from(this.remotePlayers.keys())) {
          if (!validIds.has(id)) {
            this.remotePlayers.delete(id);
          }
        }
        this.emitRemotePlayers();
      }
      this.emitSnapshot();
      return;
    }

    if (type === 'room_left') {
      this.room = null;
      this.remotePlayers.clear();
      this.emitRemotePlayers();
      this.emitSnapshot();
      return;
    }

    if (type === 'player_left') {
      const id = typeof msg.id === 'string' ? msg.id : '';
      if (id && this.remotePlayers.delete(id)) {
        this.emitRemotePlayers();
      }
      return;
    }

    if (type === 'match_started') {
      const mode = (msg.mode === 'arena' ? 'arena' : 'coop') as MultiplayerMode;
      const seed = Number(msg.seed) || 1;
      const room = (msg.room as MultiplayerRoomState) ?? this.room;
      if (room) {
        this.room = room;
        this.emitSnapshot();
        this.onMatchStarted(mode, seed, room);
      }
      return;
    }

    if (type === 'player_state') {
      const player = msg.player as RemotePlayerState | undefined;
      if (!player || !player.id || player.id === this.playerId) return;
      this.remotePlayers.set(player.id, player);
      this.emitRemotePlayers();
      return;
    }

    if (type === 'dart_fired') {
      this.onDartFired?.({
        shooterId: String(msg.shooterId ?? ''),
        ox: Number(msg.ox) || 0,
        oy: Number(msg.oy) || 1.6,
        oz: Number(msg.oz) || 0,
        vx: Number(msg.vx) || 0,
        vy: Number(msg.vy) || 0,
        vz: Number(msg.vz) || 0,
        gravity: Number(msg.gravity) || 9.81,
        drag: Number(msg.drag) || 0.2,
        isSniper: Boolean(msg.isSniper),
        isDouble: Boolean(msg.isDouble),
      });
      return;
    }

    if (type === 'chest_opened') {
      const chestId = typeof msg.chestId === 'string' ? msg.chestId : '';
      if (chestId) this.onChestOpened?.(chestId);
      return;
    }

    if (type === 'pickup_taken') {
      const pickupId = typeof msg.pickupId === 'string' ? msg.pickupId : '';
      if (pickupId) this.onPickupTaken?.(pickupId);
      return;
    }

    if (type === 'player_damaged') {
      this.onPlayerDamaged?.({
        attackerId: String(msg.attackerId ?? ''),
        attackerName: String(msg.attackerName ?? 'Jogador'),
        damage: Number(msg.damage) || 20,
        newHealth: Number(msg.newHealth) || 0,
        isHeadshot: Boolean(msg.isHeadshot),
        killed: Boolean(msg.killed),
      });
      return;
    }

    if (type === 'kill_feed') {
      const text = typeof msg.text === 'string' ? msg.text : '';
      const accent = msg.accent === 'gold' || msg.accent === 'cyan' ? msg.accent : 'red';
      if (text) this.onKillFeed?.(text, accent);
      return;
    }

    if (type === 'scoreboard_update') {
      const scoreboard = Array.isArray(msg.scoreboard)
        ? (msg.scoreboard as MultiplayerScoreEntry[])
        : [];
      const teamScore = Number(msg.teamScore) || 0;
      this.onScoreboardUpdate?.(scoreboard, teamScore);
      return;
    }

    if (type === 'coop_entity_hit') {
      this.onCoopEntityHit?.({
        byId: String(msg.byId ?? ''),
        byName: String(msg.byName ?? 'Aliado'),
        entityKind:
          msg.entityKind === 'balloon' || msg.entityKind === 'drone' ? msg.entityKind : 'target',
        entityId: Number(msg.entityId) || 0,
        points: Number(msg.points) || 0,
      });
      return;
    }

    if (type === 'match_winner') {
      this.onMatchWinner?.(String(msg.winnerName ?? 'Jogador'), Number(msg.kills) || 15);
    }
  }

  public async createRoom(mode: MultiplayerMode, nickname: string, serverUrl?: string) {
    try {
      const ws = await this.ensureConnected(serverUrl);
      this.error = null;
      ws.send(JSON.stringify({ type: 'create_room', mode, nickname }));
    } catch {
      // error already emitted in snapshot
    }
  }

  public async joinRoom(code: string, nickname: string, serverUrl?: string) {
    try {
      const ws = await this.ensureConnected(serverUrl);
      this.error = null;
      ws.send(JSON.stringify({ type: 'join_room', code: code.trim().toUpperCase(), nickname }));
    } catch {
      // error already emitted in snapshot
    }
  }

  public leaveRoom() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'leave_room' }));
    }
    this.room = null;
    this.remotePlayers.clear();
    this.emitRemotePlayers();
    this.emitSnapshot();
  }

  public startMatch() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'start_match' }));
    }
  }

  public sendLocalPlayerState(payload: LocalNetworkPlayerPayload) {
    if (!this.room || this.room.status !== 'playing') return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'player_state', ...payload }));
  }

  public sendDartFired(payload: Omit<RemoteDartPayload, 'shooterId'>) {
    if (!this.room || this.room.status !== 'playing') return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'dart_fired', ...payload }));
  }

  public sendChestOpened(chestId: string) {
    if (!this.room || this.room.status !== 'playing') return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'chest_opened', chestId }));
  }

  public sendPickupTaken(pickupId: string) {
    if (!this.room || this.room.status !== 'playing') return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'pickup_taken', pickupId }));
  }

  public sendPlayerHit(targetId: string, damage: number, isHeadshot: boolean) {
    if (!this.room || this.room.status !== 'playing' || this.room.mode !== 'arena') return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'player_hit', targetId, damage, isHeadshot }));
  }

  public sendPlayerRespawn() {
    if (!this.room || this.room.status !== 'playing') return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'player_respawn' }));
  }

  public sendCoopEntityHit(entityKind: 'target' | 'balloon' | 'drone', entityId: number, points: number) {
    if (!this.room || this.room.status !== 'playing' || this.room.mode !== 'coop') return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'coop_entity_hit', entityKind, entityId, points }));
  }

  public disconnect(silent = false) {
    this.stopPing();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.room = null;
    this.remotePlayers.clear();
    if (!silent) {
      this.status = 'disconnected';
      this.error = null;
      this.emitRemotePlayers();
      this.emitSnapshot();
    }
  }
}
