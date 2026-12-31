/** The Time Debt: borrow up to two extra moves, repay each with a skipped turn. */
import { colorName, inCheck } from '../../engine/chessEngine';
import type { GameState, ModeRules } from '../../engine/gameTypes';

export const MAX_LOAN = 2;

/** Why the side to move may not borrow, or null if it may. */
export function borrowBlocker(state: GameState): string | null {
  if (state.mode !== 'timeDebt' || !state.debt) return 'Borrowing belongs to The Time Debt.';
  if (state.result) return 'The game is over.';
  if (state.debt.debt[state.pos.turn] > 0) return 'You are still in debt.';
  if (state.turn.borrowed >= MAX_LOAN) return 'Two moves is the most you may borrow.';
  if (inCheck(state.pos, state.pos.turn)) return 'You may not borrow while in check.';
  return null;
}

export const timeDebtRules: ModeRules = {
  id: 'timeDebt',
  setup(state) {
    state.debt = { debt: { w: 0, b: 0 }, timeline: [] };
  },
  endTurn(state, mover) {
    // Debt is charged for borrowed moves actually played. A check that cuts a turn short costs nothing extra.
    const played = Math.max(0, state.turn.movesMade - 1);
    const owed = Math.min(played, state.turn.borrowed);
    state.debt!.debt[mover] += owed;
    state.debt!.timeline.push({ color: mover, kind: owed === 2 ? 'triple' : owed === 1 ? 'double' : 'move' });
    if (owed) state.events.push(`${colorName(mover)} now owes ${owed} turn${owed > 1 ? 's' : ''}.`);
  },
  startTurn(state) {
    const d = state.debt!;
    // Skip indebted players. A player in check must take the turn, and the debt waits.
    for (;;) {
      const side = state.pos.turn;
      if (!d.debt[side]) return;
      if (inCheck(state.pos, side)) {
        state.events.push(`${colorName(side)} is in check and must play. The debt is not reduced.`);
        return;
      }
      d.debt[side]--;
      d.timeline.push({ color: side, kind: 'skip' });
      state.events.push(`${colorName(side)} skips a turn to repay debt (${d.debt[side]} still owed).`);
      state.history.push({ color: side, text: 'turn skipped', turnNumber: state.turnNumber, notes: [] });
      if (side === 'b') state.turnNumber++;
      state.pos = { ...state.pos, turn: side === 'w' ? 'b' : 'w', epSquare: null };
    }
  },
};
