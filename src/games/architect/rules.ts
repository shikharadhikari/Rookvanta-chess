/** The Architect: spend points on walls, towers and bridges instead of moving. */
import { colorName, edgeKey, fileOf, inCheck, name, onBoard, other, rankOf, sq, towerAt } from '../../engine/chessEngine';
import { legalMoves } from '../../engine/moveValidation';
import type { GameState, ModeRules, Position, Square, StructureAction } from '../../engine/gameTypes';

export const START_POINTS = 5;
export const COSTS = { wall: 1, tower: 2, bridge: 2, demolish: 1 } as const;

export const ALL_EDGES: string[] = [];
for (let s = 0; s < 64; s++) {
  if (fileOf(s) < 7) ALL_EDGES.push(edgeKey(s, s + 1));
  if (rankOf(s) < 7) ALL_EDGES.push(edgeKey(s, s + 8));
}

export const edgeSquares = (edge: string) => edge.split('-').map(Number) as [Square, Square];
export const edgeName = (edge: string) => edgeSquares(edge).map(name).join('|');

/** Every square without a tower must stay reachable from every other: nothing may be sealed off. */
function boardConnected(pos: Position): boolean {
  const open = (s: number) => !towerAt(pos, s);
  const total = 64 - pos.structures.towers.length;
  const start = [...Array(64).keys()].find(open)!;
  const seen = new Set([start]);
  const queue = [start];
  const blocked = (a: number, b: number) => {
    const k = edgeKey(a, b);
    return pos.structures.walls.includes(k) && !pos.structures.bridges.includes(k);
  };
  while (queue.length) {
    const s = queue.pop()!;
    for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const f = fileOf(s) + df;
      const r = rankOf(s) + dr;
      if (!onBoard(f, r)) continue;
      const t = sq(f, r);
      if (!seen.has(t) && open(t) && !blocked(s, t)) {
        seen.add(t);
        queue.push(t);
      }
    }
  }
  return seen.size === total;
}

function withStructure(pos: Position, a: StructureAction): Position {
  const s = pos.structures;
  const next = { walls: [...s.walls], bridges: [...s.bridges], towers: [...s.towers] };
  if (a.kind === 'wall') next.walls.push(a.edge);
  if (a.kind === 'bridge') next.bridges.push(a.edge);
  if (a.kind === 'tower') next.towers.push({ square: a.square, owner: pos.turn });
  if (a.kind === 'demolish') {
    if (a.target === 'tower') next.towers = next.towers.filter((t) => t.square !== a.square);
    if (a.target === 'wall') next.walls = next.walls.filter((e) => e !== a.edge);
    if (a.target === 'bridge') next.bridges = next.bridges.filter((e) => e !== a.edge);
  }
  return { ...pos, structures: next, epSquare: null };
}

/** Does the structure exist where it must, and is the player allowed to afford and reach it? */
function placementOk(state: GameState, a: StructureAction): boolean {
  const pos = state.pos;
  const { walls, bridges, towers } = pos.structures;
  if (state.architect!.points[pos.turn] < COSTS[a.kind]) return false;
  const empty = (s: Square) => !pos.board[s] && !towerAt(pos, s);
  switch (a.kind) {
    case 'wall':
      return ALL_EDGES.includes(a.edge) && !walls.includes(a.edge) && edgeSquares(a.edge).every(empty);
    case 'bridge':
      return walls.includes(a.edge) && !bridges.includes(a.edge);
    case 'tower':
      return a.square >= 0 && a.square < 64 && empty(a.square);
    case 'demolish': {
      const own = (s: Square) => pos.board[s]?.color === pos.turn;
      if (a.target === 'tower') {
        return (
          towers.some((t) => t.square === a.square) &&
          pos.board.some(
            (p, s) => p?.color === pos.turn && Math.max(Math.abs(fileOf(s) - fileOf(a.square)), Math.abs(rankOf(s) - rankOf(a.square))) === 1,
          )
        );
      }
      // Walls and bridges: one of your pieces must stand against them.
      const exists = a.target === 'wall' ? walls.includes(a.edge) && !bridges.includes(a.edge) : bridges.includes(a.edge);
      return exists && edgeSquares(a.edge).some(own);
    }
  }
}

/** Placement rules plus: your king stays safe and the board stays connected. */
function safeToBuild(state: GameState, a: StructureAction): boolean {
  if (!placementOk(state, a)) return false;
  const next = withStructure(state.pos, a);
  return !inCheck(next, state.pos.turn) && boardConnected(next);
}

/** Full check, including that the opponent keeps some legal reply. */
export function canBuild(state: GameState, a: StructureAction): boolean {
  if (state.mode !== 'architect' || state.turn.movesMade > 0 || !safeToBuild(state, a)) return false;
  const next = withStructure(state.pos, a);
  const enemy = other(state.pos.turn);
  return legalMoves(next, enemy).length > 0;
}

export function allStructureActions(state: GameState): StructureAction[] {
  const { walls, bridges, towers } = state.pos.structures;
  return [
    ...walls.map((edge): StructureAction => ({ kind: 'demolish', target: bridges.includes(edge) ? 'bridge' : 'wall', edge })),
    ...towers.map((t): StructureAction => ({ kind: 'demolish', target: 'tower', square: t.square })),
    ...ALL_EDGES.map((edge): StructureAction => ({ kind: 'wall', edge })),
    ...walls.map((edge): StructureAction => ({ kind: 'bridge', edge })),
    ...Array.from({ length: 64 }, (_, square): StructureAction => ({ kind: 'tower', square })),
  ];
}

export const hasBuildOption = (state: GameState) => allStructureActions(state).some((a) => canBuild(state, a));

/** Applies an already validated action and returns its move-list text. */
export function performStructure(state: GameState, a: StructureAction): string {
  const side = state.pos.turn;
  state.architect!.points[side] -= COSTS[a.kind];
  state.pos = { ...withStructure(state.pos, a), halfmove: 0 };
  const where = 'square' in a ? name(a.square) : edgeName(a.edge);
  const what = a.kind === 'demolish' ? a.target : a.kind;
  state.events.push(`${colorName(side)} ${a.kind === 'demolish' ? 'destroys' : 'builds'} a ${what} at ${where}.`);
  return a.kind === 'demolish' ? `Raze ${what} ${where}` : `Build ${what} ${where}`;
}

export const architectRules: ModeRules = {
  id: 'architect',
  setup(state) {
    state.architect = { points: { w: START_POINTS, b: START_POINTS } };
  },
};
