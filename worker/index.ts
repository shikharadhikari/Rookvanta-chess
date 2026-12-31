/**
 * Cloudflare Worker. Serves the built site and gives every party code its own
 * Durable Object, which holds the match and referees it over WebSockets.
 */
import { DurableObject } from 'cloudflare:workers';
import type { Color, ModeId } from '../src/engine/gameTypes';
import { MODE_RULES } from '../src/games';
import { CODE_ALPHABET, CODE_LENGTH, type ClientMessage, type ServerMessage } from '../src/online/protocol';
import { act, answer, createRoom, join, offer, pickContracts, RuleError, viewFor, type Room as Match, type RoomMeta } from '../src/online/room';

export interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  ASSETS: Fetcher;
}

/** Rooms are deleted after this long without a move. */
const LIFETIME = 24 * 60 * 60 * 1000;
const MAX_MESSAGE = 2000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

const stateKey = (i: number) => `s:${String(i).padStart(8, '0')}`;

export class Room extends DurableObject<Env> {
  private match: Match | null = null;
  /** Storage keys of the saved positions, oldest first. */
  private keys: string[] = [];

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Heartbeats are answered without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(() => this.load());
  }

  private async load() {
    const meta = await this.ctx.storage.get<RoomMeta>('meta');
    if (!meta) return;
    const saved = await this.ctx.storage.list<Match['states'][number]>({ prefix: 's:' });
    this.keys = [...saved.keys()];
    this.match = { ...meta, states: [...saved.values()] };
  }

  /** Writes the room, touching only the positions that changed. */
  private async save(before: Match['states']) {
    const { states, ...meta } = this.match!;
    const keys: string[] = [];
    let last = this.keys.length ? Number(this.keys[this.keys.length - 1].slice(2)) : 0;
    for (const state of states) {
      const old = before.indexOf(state);
      if (old >= 0) keys.push(this.keys[old]);
      else {
        const key = stateKey(++last);
        keys.push(key);
        await this.ctx.storage.put(key, state);
      }
    }
    const dropped = this.keys.filter((k) => !keys.includes(k));
    if (dropped.length) await this.ctx.storage.delete(dropped);
    this.keys = keys;
    await this.ctx.storage.put('meta', meta);
    await this.ctx.storage.setAlarm(Date.now() + LIFETIME);
  }

  async create(code: string, mode: ModeId, hostColor: Color): Promise<boolean> {
    if (this.match) return false;
    this.match = createRoom(code, mode, hostColor);
    await this.save([]);
    return true;
  }

  async info(): Promise<{ mode: ModeId; full: boolean } | null> {
    if (!this.match) return null;
    return { mode: this.match.mode, full: !!this.match.tokens.w && !!this.match.tokens.b };
  }

  async fetch(): Promise<Response> {
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  private seatOf(ws: WebSocket): Color | null {
    return (ws.deserializeAttachment() as { color: Color } | null)?.color ?? null;
  }

  private online(leaving?: WebSocket): Set<Color> {
    const set = new Set<Color>();
    for (const ws of this.ctx.getWebSockets()) {
      const color = this.seatOf(ws);
      if (color && ws !== leaving && ws.readyState === WebSocket.OPEN) set.add(color);
    }
    return set;
  }

  private send(ws: WebSocket, message: ServerMessage) {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // The socket closed under us; its close event will follow.
    }
  }

  private broadcast(leaving?: WebSocket) {
    if (!this.match) return;
    const online = this.online(leaving);
    for (const ws of this.ctx.getWebSockets()) {
      const color = this.seatOf(ws);
      if (color && ws !== leaving) this.send(ws, { t: 'view', view: viewFor(this.match, color, online) });
    }
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return ws.close(1009, 'Message too large');
    if (!this.match) {
      this.send(ws, { t: 'error', message: 'This room no longer exists.', fatal: true });
      return;
    }
    const before = [...this.match.states];
    const seq = this.match.seq;
    let color = this.seatOf(ws);
    try {
      const message = JSON.parse(raw) as ClientMessage;
      if (message.t === 'hello') {
        const seat = join(this.match, message.token, message.spare, this.online(ws), () => crypto.randomUUID());
        // One live connection per seat: the newest wins.
        for (const old of this.ctx.getWebSockets()) {
          if (old !== ws && this.seatOf(old) === seat.color) {
            old.serializeAttachment(null);
            this.send(old, { t: 'error', message: 'This game was opened in another tab.', fatal: true });
            old.close(4001, 'Replaced');
          }
        }
        ws.serializeAttachment({ color: seat.color });
        color = seat.color;
        this.send(ws, { t: 'welcome', token: seat.token });
      } else {
        if (!color) throw new RuleError('Join the room first.');
        if (message.t === 'pick') pickContracts(this.match, color, message.cards);
        else if (message.t === 'act') {
          if (message.seq !== this.match.seq) throw new RuleError('The board had changed. Try again.');
          act(this.match, color, message.action);
        } else if (message.t === 'offer') offer(this.match, color, message.kind);
        else if (message.t === 'answer') {
          const rematch = message.accept && this.match.offer?.kind === 'rematch';
          answer(this.match, color, message.accept);
          // Colours swapped: move each connection to its new seat.
          if (rematch) {
            for (const socket of this.ctx.getWebSockets()) {
              const seat = this.seatOf(socket);
              if (seat) socket.serializeAttachment({ color: seat === 'w' ? 'b' : 'w' });
            }
          }
        }
      }
    } catch (e) {
      const known = e instanceof RuleError;
      if (!known) console.error(e);
      const full = known && e.message === 'This room already has two players.';
      this.send(ws, { t: 'error', message: known ? e.message : 'Something went wrong.', fatal: full });
      if (color) this.send(ws, { t: 'view', view: viewFor(this.match, color, this.online()) });
      return;
    }
    if (this.match.seq !== seq) await this.save(before);
    this.broadcast();
  }

  async webSocketClose(ws: WebSocket) {
    this.broadcast(ws);
  }

  async webSocketError(ws: WebSocket) {
    this.broadcast(ws);
  }

  async alarm() {
    for (const ws of this.ctx.getWebSockets()) {
      this.send(ws, { t: 'error', message: 'This room expired after a day without a move.', fatal: true });
      ws.close(1000, 'Expired');
    }
    await this.ctx.storage.deleteAll();
    this.match = null;
    this.keys = [];
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    // Browsers name the calling site; refuse other websites.
    const origin = request.headers.get('origin');
    if (origin && new URL(origin).host !== url.host) return json({ error: 'Forbidden' }, 403);

    if (url.pathname === '/api/health') return json({ ok: true });

    const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(code));

    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      const body = (await request.json().catch(() => null)) as { mode?: string; color?: string } | null;
      if (!body?.mode || !Object.hasOwn(MODE_RULES, body.mode)) return json({ error: 'Unknown game mode.' }, 400);
      const color: Color =
        body.color === 'w' || body.color === 'b' ? body.color : crypto.getRandomValues(new Uint8Array(1))[0] % 2 ? 'w' : 'b';
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = newCode();
        if (await stub(code).create(code, body.mode as ModeId, color)) return json({ code });
      }
      return json({ error: 'Could not open a room. Try again.' }, 503);
    }

    const found = url.pathname.match(new RegExp(`^/api/rooms/([${CODE_ALPHABET}]{${CODE_LENGTH}})(/ws)?$`));
    if (!found) return json({ error: 'Not found' }, 404);
    const room = stub(found[1]);
    if (found[2]) {
      if (request.headers.get('upgrade') !== 'websocket') return json({ error: 'Expected a WebSocket.' }, 426);
      return room.fetch(request);
    }
    const info = await room.info();
    return info ? json(info) : json({ error: 'No room has that code.' }, 404);
  },
} satisfies ExportedHandler<Env>;
