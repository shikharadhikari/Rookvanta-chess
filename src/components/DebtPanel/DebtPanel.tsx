import { colorName } from '../../engine/chessEngine';
import type { Color, GameState } from '../../engine/gameTypes';
import { borrowBlocker, MAX_LOAN } from '../../games/timeDebt/rules';

function Dial({ owed, color }: { owed: number; color: Color }) {
  return (
    <figure className="dial">
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r="26" className="face" />
        {owed > 0 && <path d="M30 30V6a24 24 0 0 1 20.8 12z" className="slice" />}
        {owed > 1 && <path d="M30 30l20.8-12a24 24 0 0 1 0 24z" className="slice" />}
        <path d="M30 30V10M30 30l12 6" className="hands" />
      </svg>
      <figcaption>
        {colorName(color)}: {owed ? `skips next ${owed === 1 ? 'turn' : `${owed} turns`}` : 'no debt'}
      </figcaption>
    </figure>
  );
}

export function DebtPanel({ state, onBorrow, interactive }: { state: GameState; onBorrow: () => void; interactive: boolean }) {
  const { debt, timeline } = state.debt!;
  const blocker = borrowBlocker(state);
  const side = state.pos.turn;
  const left = state.turn.extras.length + 1;
  return (
    <section className="window">
      <h2 className="titlebar">The debt ledger</h2>
      <div className="body">
        <div className="dials">
          <Dial color="w" owed={debt.w} />
          <Dial color="b" owed={debt.b} />
        </div>
        <button type="button" className="btn primary" disabled={!interactive || !!blocker} onClick={onBorrow}>
          Borrow a move ({state.turn.borrowed}/{MAX_LOAN})
        </button>
        <p className="muted" aria-live="polite">
          {state.result
            ? 'The books are closed.'
            : state.turn.borrowed
              ? `${colorName(side)} has ${left} move${left > 1 ? 's' : ''} left this turn and will owe ${state.turn.borrowed}.`
              : (blocker ?? `Each borrowed move costs ${colorName(side)} one future turn.`)}
        </p>
        <ol className="timeline" aria-label="Turn timeline">
          {timeline.slice(-16).map((t, i) => (
            <li key={timeline.length - i} className={`${t.color} ${t.kind}`} title={`${colorName(t.color)}: ${t.kind}`}>
              {t.kind === 'skip' ? '✕' : t.kind === 'triple' ? '×3' : t.kind === 'double' ? '×2' : '1'}
            </li>
          ))}
          <li className={`${side} now`} title={`${colorName(side)} is playing`}>?</li>
          {debt[side === 'w' ? 'b' : 'w'] > 0 && <li className="coming" title="Next: a skipped turn">✕</li>}
        </ol>
      </div>
    </section>
  );
}
