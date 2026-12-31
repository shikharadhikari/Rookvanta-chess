/** The Contract: two secret cards per player, each of which fires once. */
import { colorName, inCheck, other } from '../../engine/chessEngine';
import { legalMoves } from '../../engine/moveValidation';
import type { Color, ContractId, GameState, ModeRules } from '../../engine/gameTypes';

export const CONTRACTS: Record<ContractId, { title: string; condition: string; effect: string }> = {
  knight: {
    title: "Knight's Sacrifice",
    condition: 'Your opponent captures one of your knights.',
    effect: 'On the turn that follows at once, make two moves. The bonus move may not capture.',
  },
  queen: {
    title: "Queen's Gambit",
    condition: 'Your queen captures an enemy piece.',
    effect: 'A shield turns away the next capture against you. It cannot stop a capture that escapes check.',
  },
  pawn: {
    title: "Pawn's Revenge",
    condition: 'One of your pawns is captured.',
    effect: 'Your next pawn move may advance two squares from any rank, if both squares are empty.',
  },
  rook: {
    title: "Rook's Ambush",
    condition: 'Your rook captures an enemy piece.',
    effect: 'Your next rook move may slide, turn a corner and go one square further. The path must be clear.',
  },
  stand: {
    title: 'Last Stand',
    condition: 'Your king is placed in check.',
    effect: 'After escaping, make one defensive move. It may not capture or give check.',
  },
};

export const CONTRACT_IDS = Object.keys(CONTRACTS) as ContractId[];

/** Marks a held, unused contract as used and announces it. */
function activate(state: GameState, color: Color, id: ContractId): boolean {
  const card = state.contract!.hands[color].find((c) => c.id === id && !c.used);
  if (!card) return false;
  card.used = true;
  state.events.push(`Contract revealed: ${colorName(color)}'s ${CONTRACTS[id].title}!`);
  return true;
}

export const contractRules: ModeRules = {
  id: 'contract',
  setup(state, setup) {
    const picks = setup.contracts ?? { w: ['knight', 'stand'], b: ['knight', 'stand'] };
    for (const color of ['w', 'b'] as const) {
      if (picks[color].length !== 2 || picks[color][0] === picks[color][1])
        throw new Error('Each player must choose two different contracts.');
    }
    state.contract = {
      hands: { w: picks.w.map((id) => ({ id, used: false })), b: picks.b.map((id) => ({ id, used: false })) },
      shield: { w: false, b: false },
      owed: { w: false, b: false },
    };
  },
  afterMove(state, { color, piece, victim, move }) {
    const enemy = other(color);
    // Temporary movement rights are used up by the next move of that piece type.
    if (piece.type === 'p') state.pos.pawnDouble[color] = false;
    if (piece.type === 'r') state.pos.rookTurn[color] = false;
    if (!victim) return;
    if (piece.type === 'q' && activate(state, color, 'queen')) state.contract!.shield[color] = true;
    // A promoting move is a pawn move, so only real rooks count.
    if (piece.type === 'r' && move.capture !== undefined && activate(state, color, 'rook')) state.pos.rookTurn[color] = true;
    if (victim.type === 'n' && activate(state, enemy, 'knight')) state.contract!.owed[enemy] = true;
    if (victim.type === 'p' && activate(state, enemy, 'pawn')) state.pos.pawnDouble[enemy] = true;
  },
  startTurn(state) {
    const side = state.pos.turn;
    if (state.contract!.owed[side]) {
      state.contract!.owed[side] = false;
      state.turn.extras.push({ source: 'sacrifice', noCapture: true });
    }
    if (inCheck(state.pos, side) && legalMoves(state.pos).length && activate(state, side, 'stand'))
      state.turn.extras.push({ source: 'laststand', noCapture: true, noCheck: true });
  },
};
