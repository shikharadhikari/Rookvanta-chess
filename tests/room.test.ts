import { describe, expect, it } from 'vitest';
import { parseSquare as s } from '../src/engine/chessEngine';
import type { Color, ModeId } from '../src/engine/gameTypes';
import { act, answer, createRoom, join, offer, pickContracts, redact, viewFor, type Room } from '../src/online/room';

let n = 0;
const token = () => `t${++n}`;
function seated(mode: ModeId) {
  const room = createRoom('ABC234', mode, 'w');
  const a = join(room, null, null, new Set(), token);
  const b = join(room, null, null, new Set<Color>(['w']), token);
  return { room, a, b };
}
const move = (room: Room, color: Color, m: string) => act(room, color, { kind: 'move', from: s(m.slice(0, 2)), to: s(m.slice(2, 4)) });
const state = (room: Room) => room.states[room.states.length - 1];

describe('seats', () => {
  it('seats two, refuses a third, and lets a player return', () => {
    const { room, a, b } = seated('mutation');
    expect([a.color, b.color]).toEqual(['w', 'b']);
    expect(room.states).toHaveLength(1);
    expect(() => join(room, null, null, new Set(), token)).toThrow(/two players/);
    expect(join(room, a.token, null, new Set(), token).color).toBe('w');
    expect(join(room, null, b.token, new Set(), token).color).toBe('b');
    expect(() => join(room, null, b.token, new Set<Color>(['b']), token)).toThrow();
  });
});

describe('referee', () => {
  it('enforces turns and legality, whatever the browser claims', () => {
    const { room } = seated('mutation');
    expect(() => move(room, 'b', 'e7e5')).toThrow(/not your turn/);
    expect(() => move(room, 'w', 'e2e5')).toThrow(/Illegal/);
    expect(() => act(room, 'w', { kind: 'structure', action: { kind: 'tower', square: 20 } })).toThrow();
    expect(() => act(room, 'w', { kind: 'borrow' })).toThrow();
    move(room, 'w', 'e2e4');
    act(room, 'w', { kind: 'resign', color: 'b' });
    expect(state(room).result?.winner).toBe('b');
  });
  it('accepts only real constructions', () => {
    const { room } = seated('architect');
    const forged = { kind: 'demolish', target: 'nothing', edge: '1-2' } as never;
    expect(() => act(room, 'w', { kind: 'structure', action: forged })).toThrow(/not allowed/);
    act(room, 'w', { kind: 'structure', action: { kind: 'tower', square: s('e4') } });
    expect(state(room).architect!.points.w).toBe(3);
  });
});

describe('secrets', () => {
  it('never sends the other prophecy or the seed', () => {
    const { room } = seated('prophecy');
    const view = viewFor(room, 'w', new Set()).state!;
    expect(view.prophecy!.secret.w).toEqual(state(room).prophecy!.secret.w);
    expect(view.prophecy!.secret.b).toBeNull();
    expect(view.prophecy!.seed).toBe(0);
    expect(view.repetition).toEqual([]);
  });
  it('waits for both signatures and masks sealed cards until the end', () => {
    const { room } = seated('contract');
    pickContracts(room, 'w', ['queen', 'pawn']);
    expect(room.states).toHaveLength(0);
    expect(JSON.stringify(viewFor(room, 'b', new Set()))).not.toContain('queen');
    pickContracts(room, 'b', ['rook', 'knight']);
    const seenByWhite = viewFor(room, 'w', new Set());
    expect(seenByWhite.state!.contract!.hands.b.map((c) => c.id)).toEqual(['stand', 'stand']);
    const over = structuredClone(state(room));
    over.result = { winner: null, reason: 'x' };
    expect(redact(over, 'w').contract!.hands.b.map((c) => c.id)).toEqual(['rook', 'knight']);
  });
});

describe('offers', () => {
  it('take-back needs consent and returns to the asker', () => {
    const { room } = seated('mutation');
    expect(() => offer(room, 'w', 'undo')).toThrow(/nothing/);
    move(room, 'w', 'e2e4');
    move(room, 'b', 'e7e5');
    offer(room, 'w', 'undo');
    expect(() => answer(room, 'w', true)).toThrow();
    answer(room, 'b', true);
    expect(state(room).history).toHaveLength(0);
    expect(state(room).pos.turn).toBe('w');
  });
  it('draw, then rematch with colours swapped', () => {
    const { room, a } = seated('timeDebt');
    offer(room, 'w', 'draw');
    answer(room, 'b', true);
    expect(state(room).result?.reason).toBe('Draw agreed.');
    offer(room, 'b', 'rematch');
    answer(room, 'w', true);
    expect(state(room).result).toBeNull();
    expect(room.tokens.b).toBe(a.token);
  });
  it('a move cancels a pending offer', () => {
    const { room } = seated('mutation');
    offer(room, 'b', 'draw');
    move(room, 'w', 'e2e4');
    expect(room.offer).toBeNull();
  });
});
