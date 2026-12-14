import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  MultiplayerMode,
  MultiplayerPlayerInfo,
  MultiplayerRoomState,
  WeaponLevel,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const BASE_PATH = '/ZarabatanaZ';
const MAX_PLAYERS_PER_ROOM = 8;
const ARENA_WIN_KILLS = 15;

const PLAYER_COLORS = [
  '#fbbf24', // amber
  '#38bdf8', // sky
  '#34d399', // emerald
  '#fb7185', // rose
  '#a78bfa', // violet
  '#fb923c', // orange
  '#2dd4bf', // teal
  '#f472b6', // pink
];

interface ClientSession {
  id: string;
  ws: WebSocket;
  nickname: string;
  roomCode: string | null;
}

interface RoomPlayerEntry {
  id: string;
  nickname: string;
  color: string;
  kills: number;
  deaths: number;
  score: number;
  health: number;
}

interface ServerRoom {
  code: string;
  mode: MultiplayerMode;
  status: 'lobby' | 'playing';
  seed: number;
  hostId: string;
  teamScore: number;
  players: Map<string, RoomPlayerEntry>;
}

const sessions = new Map<string, ClientSession>();
const rooms = new Map<string, ServerRoom>();

let nextClientSeq = 1;

function generateClientId(): string {
  return `p${nextClientSeq++}-${Math.random().toString(36).slice(2, 6)}`;
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 24; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `Z${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return 'Jogador';
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 16);
  return cleaned.length > 0 ? cleaned : 'Jogador';
}

function buildRoomState(room: ServerRoom): MultiplayerRoomState {
  const players: MultiplayerPlayerInfo[] = Array.from(room.players.values()).map((p) => ({
    id: p.id,
    nickname: p.nickname,
    color: p.color,
    isHost: p.id === room.hostId,
  }));
  return {
    code: room.code,
    mode: room.mode,
    status: room.status,
    seed: room.seed,
    hostId: room.hostId,
    players,
  };
}

function buildScoreboardPayload(room: ServerRoom) {
  const scoreboard = Array.from(room.players.values())
    .map((p) => ({
      id: p.id,
      nickname: p.nickname,
      color: p.color,
      kills: p.kills,
      deaths: p.deaths,
      score: p.score,
    }))
    .sort((a, b) => (room.mode === 'arena' ? b.kills - a.kills || b.score - a.score : b.score - a.score));
  return {
    type: 'scoreboard_update',
    scoreboard,
    teamScore: room.teamScore,
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastToRoom(room: ServerRoom, payload: unknown, excludeId?: string) {
  const encoded = JSON.stringify(payload);
  for (const playerId of room.players.keys()) {
    if (excludeId && playerId === excludeId) continue;
    const target = sessions.get(playerId);
    if (target && target.ws.readyState === WebSocket.OPEN) {
      target.ws.send(encoded);
    }
  }
}

function removeClientFromRoom(session: ClientSession) {
  if (!session.roomCode) return;
  const room = rooms.get(session.roomCode);
  session.roomCode = null;
  if (!room) return;

  room.players.delete(session.id);

  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === session.id) {
    const nextHost = room.players.keys().next().value;
    if (nextHost) {
      room.hostId = nextHost;
    }
  }

  broadcastToRoom(room, { type: 'player_left', id: session.id });
  broadcastToRoom(room, { type: 'room_state', room: buildRoomState(room) });
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, players: sessions.size });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    if (!fs.existsSync(distDir)) {
      console.error('[ZarabatanaZ] Pasta dist/ não encontrada. Rode "npm run build" antes de "--prod".');
      process.exit(1);
    }
    app.use(BASE_PATH, express.static(distDir));
    app.get('/', (_req, res) => res.redirect(BASE_PATH + '/'));
    app.get(`${BASE_PATH}/*`, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server },
      },
      appType: 'spa',
    });
    app.get('/', (_req, res) => res.redirect(BASE_PATH + '/'));
    app.use(vite.middlewares);
  }

  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath === '/ws' || urlPath === `${BASE_PATH}/ws`) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  wss.on('connection', (ws) => {
    const id = generateClientId();
    const session: ClientSession = {
      id,
      ws,
      nickname: 'Jogador',
      roomCode: null,
    };
    sessions.set(id, session);
    sendJson(ws, { type: 'welcome', playerId: id });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'ping') {
        sendJson(ws, { type: 'pong', t: msg.t ?? Date.now() });
        return;
      }

      if (type === 'create_room') {
        removeClientFromRoom(session);
        const mode: MultiplayerMode = msg.mode === 'arena' ? 'arena' : 'coop';
        const nickname = sanitizeNickname(msg.nickname);
        session.nickname = nickname;

        const code = generateRoomCode();
        const room: ServerRoom = {
          code,
          mode,
          status: 'lobby',
          seed: Math.floor(Math.random() * 1_000_000_000),
          hostId: session.id,
          teamScore: 0,
          players: new Map(),
        };
        room.players.set(session.id, {
          id: session.id,
          nickname,
          color: PLAYER_COLORS[0],
          kills: 0,
          deaths: 0,
          score: 0,
          health: 100,
        });
        rooms.set(code, room);
        session.roomCode = code;

        const roomState = buildRoomState(room);
        sendJson(ws, { type: 'room_joined', playerId: session.id, room: roomState });
        return;
      }

      if (type === 'join_room') {
        const rawCode = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        const room = rooms.get(rawCode);
        if (!room) {
          sendJson(ws, { type: 'error', message: `Sala "${rawCode || '?'}" não encontrada.` });
          return;
        }
        if (room.players.size >= MAX_PLAYERS_PER_ROOM && !room.players.has(session.id)) {
          sendJson(ws, { type: 'error', message: 'Esta sala já está cheia (máx. 8 jogadores).' });
          return;
        }

        removeClientFromRoom(session);
        const nickname = sanitizeNickname(msg.nickname);
        session.nickname = nickname;
        const color = PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];

        room.players.set(session.id, {
          id: session.id,
          nickname,
          color,
          kills: 0,
          deaths: 0,
          score: 0,
          health: 100,
        });
        session.roomCode = room.code;

        const roomState = buildRoomState(room);
        sendJson(ws, { type: 'room_joined', playerId: session.id, room: roomState });
        broadcastToRoom(room, { type: 'room_state', room: roomState }, session.id);

        // Allow late joiners to drop right into an active match
        if (room.status === 'playing') {
          sendJson(ws, {
            type: 'match_started',
            mode: room.mode,
            seed: room.seed,
            room: roomState,
          });
          sendJson(ws, buildScoreboardPayload(room));
        }
        return;
      }

      if (type === 'leave_room') {
        removeClientFromRoom(session);
        sendJson(ws, { type: 'room_left' });
        return;
      }

      if (type === 'start_match') {
        if (!session.roomCode) return;
        const room = rooms.get(session.roomCode);
        if (!room) return;
        if (room.hostId !== session.id) {
          sendJson(ws, { type: 'error', message: 'Apenas o Host pode iniciar a partida.' });
          return;
        }
        room.status = 'playing';
        room.teamScore = 0;
        for (const p of room.players.values()) {
          p.kills = 0;
          p.deaths = 0;
          p.score = 0;
          p.health = 100;
        }
        const roomState = buildRoomState(room);
        broadcastToRoom(room, {
          type: 'match_started',
          mode: room.mode,
          seed: room.seed,
          room: roomState,
        });
        broadcastToRoom(room, buildScoreboardPayload(room));
        return;
      }

      if (type === 'player_state') {
        if (!session.roomCode) return;
        const room = rooms.get(session.roomCode);
        if (!room) return;
        const entry = room.players.get(session.id);
        if (!entry) return;

        const weaponLevelRaw = Number(msg.weaponLevel);
        const weaponLevel: WeaponLevel =
          weaponLevelRaw >= 1 && weaponLevelRaw <= 7 ? (weaponLevelRaw as WeaponLevel) : 1;

        broadcastToRoom(
          room,
          {
            type: 'player_state',
            player: {
              id: session.id,
              nickname: entry.nickname,
              color: entry.color,
              x: Number(msg.x) || 0,
              y: Number(msg.y) || 1.68,
              z: Number(msg.z) || 0,
              yaw: Number(msg.yaw) || 0,
              pitch: Number(msg.pitch) || 0,
              weaponLevel,
              isMelee: Boolean(msg.isMelee),
              isSprinting: Boolean(msg.isSprinting),
              isSliding: Boolean(msg.isSliding),
              isCrouching: Boolean(msg.isCrouching),
              isAiming: Boolean(msg.isAiming),
              health: Number.isFinite(Number(msg.health)) ? Number(msg.health) : entry.health,
              updatedAt: Date.now(),
            },
          },
          session.id
        );
        return;
      }

      if (type === 'dart_fired') {
        if (!session.roomCode) return;
        const room = rooms.get(session.roomCode);
        if (!room || room.status !== 'playing') return;
        broadcastToRoom(
          room,
          {
            type: 'dart_fired',
            shooterId: session.id,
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
          },
          session.id
        );
        return;
      }

      if (type === 'chest_opened') {
        if (!session.roomCode) return;
        const room = rooms.get(session.roomCode);
        if (!room || room.status !== 'playing') return;
        const chestId = typeof msg.chestId === 'string' ? msg.chestId : '';
        if (!chestId) return;
        broadcastToRoom(room, { type: 'chest_opened', chestId, byId: session.id }, session.id);
        return;
      }

      if (type === 'pickup_taken') {
        if (!session.roomCode) return;
        const room = rooms.get(session.roomCode);
        if (!room || room.status !== 'playing') return;
        const pickupId = typeof msg.pickupId === 'string' ? msg.pickupId : '';
        if (!pickupId) return;
        broadcastToRoom(room, { type: 'pickup_taken', pickupId, byId: session.id }, session.id);
        return;
      }

      if (type === 'player_respawn') {
        if (!session.roomCode) return;
        const room = rooms.get(session.roomCode);
        if (!room) return;
        const entry = room.players.get(session.id);
        if (entry) entry.health = 100;
        return;
      }

      if (type === 'player_hit') {
        if (!session.roomCode) return;
        const room = rooms.get(session.roomCode);
        if (!room || room.status !== 'playing' || room.mode !== 'arena') return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        if (!targetId || targetId === session.id) return;
        const attacker = room.players.get(session.id);
        const victim = room.players.get(targetId);
        const victimSession = sessions.get(targetId);
        if (!attacker || !victim || !victimSession || victim.health <= 0) return;

        const isHeadshot = Boolean(msg.isHeadshot);
        const dmg = Math.max(5, Math.min(60, Math.round(Number(msg.damage) || (isHeadshot ? 40 : 20))));
        victim.health = Math.max(0, victim.health - dmg);
        const killed = victim.health <= 0;

        sendJson(victimSession.ws, {
          type: 'player_damaged',
          attackerId: attacker.id,
          attackerName: attacker.nickname,
          damage: dmg,
          newHealth: victim.health,
          isHeadshot,
          killed,
        });

        if (killed) {
          attacker.kills += 1;
          attacker.score += isHeadshot ? 150 : 100;
          victim.deaths += 1;
          broadcastToRoom(room, {
            type: 'kill_feed',
            text: isHeadshot
              ? `${attacker.nickname} eliminou ${victim.nickname} (HEADSHOT!)`
              : `${attacker.nickname} eliminou ${victim.nickname}`,
            accent: isHeadshot ? 'gold' : 'red',
          });
          broadcastToRoom(room, buildScoreboardPayload(room));

          if (attacker.kills >= ARENA_WIN_KILLS) {
            broadcastToRoom(room, {
              type: 'match_winner',
              winnerId: attacker.id,
              winnerName: attacker.nickname,
              kills: attacker.kills,
            });
          }
        }
        return;
      }

      if (type === 'coop_entity_hit') {
        if (!session.roomCode) return;
        const room = rooms.get(session.roomCode);
        if (!room || room.status !== 'playing' || room.mode !== 'coop') return;
        const attacker = room.players.get(session.id);
        if (!attacker) return;

        const entityKind =
          msg.entityKind === 'balloon' || msg.entityKind === 'drone' ? msg.entityKind : 'target';
        const entityId = Number(msg.entityId);
        const points = Math.max(0, Math.min(2000, Math.round(Number(msg.points) || 100)));
        if (!Number.isFinite(entityId)) return;

        attacker.score += points;
        room.teamScore += points;
        broadcastToRoom(
          room,
          {
            type: 'coop_entity_hit',
            byId: attacker.id,
            byName: attacker.nickname,
            entityKind,
            entityId,
            points,
          },
          session.id
        );
        broadcastToRoom(room, buildScoreboardPayload(room));
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(session);
      sessions.delete(session.id);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[ZarabatanaZ] Servidor Multiplayer (${IS_PROD ? 'PROD' : 'DEV'}) ativo em http://localhost:${PORT}${BASE_PATH}/`
    );
    console.log(`[ZarabatanaZ] WebSocket endpoint em ws://localhost:${PORT}/ws`);
  });
}

startServer().catch((err) => {
  console.error('[ZarabatanaZ] Erro ao iniciar servidor:', err);
  process.exit(1);
});
