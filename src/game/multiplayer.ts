import {
  MultiplayerConnectionStatus,
  MultiplayerMode,
  MultiplayerRoomState,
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
  isAiming: boolean;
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

  constructor(opts: {
    onSnapshotChange: (snap: MultiplayerSnapshot) => void;
    onMatchStarted: (mode: MultiplayerMode, seed: number, room: MultiplayerRoomState) => void;
    onRemotePlayersChange: (players: RemotePlayerState[]) => void;
  }) {
    this.onSnapshotChange = opts.onSnapshotChange;
    this.onMatchStarted = opts.onMatchStarted;
    this.onRemotePlayersChange = opts.onRemotePlayersChange;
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
