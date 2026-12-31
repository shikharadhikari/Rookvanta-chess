/** The Mutation: capturing pieces inherit the victim's way of moving. */
import { PIECE_NAMES, colorName, name } from '../../engine/chessEngine';
import type { Ability, ModeRules, Piece } from '../../engine/gameTypes';

export const MAX_ABILITIES = 2;

/** Would gaining `ability` give this piece any movement it does not already have? */
export function isNewAbility(piece: Piece, ability: Ability): boolean {
  const has = [piece.type, ...piece.abilities];
  if (has.includes(ability)) return false;
  return !(has.includes('q') && (ability === 'r' || ability === 'b' || ability === 'p'));
}

export const mutationRules: ModeRules = {
  id: 'mutation',
  setup() {},
  afterMove(state, { victim, move, color }) {
    if (!victim || victim.type === 'k') return;
    const piece = state.pos.board[move.to]!;
    const ability = victim.type;
    if (piece.type === 'k' || piece.abilities.length >= MAX_ABILITIES || !isNewAbility(piece, ability)) return;
    state.pos.board[move.to] = { ...piece, abilities: [...piece.abilities, ability] };
    state.events.push(
      `Mutation: ${colorName(color)}'s ${PIECE_NAMES[piece.type]} on ${name(move.to)} now moves like a ${PIECE_NAMES[ability]} too.`,
    );
  },
};
