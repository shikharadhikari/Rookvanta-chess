import { useState } from 'react';
import { colorName } from '../../engine/chessEngine';
import type { Color, GameState, Prophecy } from '../../engine/gameTypes';
import { PROPHECIES, ROUND_MOVES, TARGET } from '../../games/prophecy/rules';

function Scroll({ title, card }: { title: string; card: Prophecy | null }) {
  return (
    <div className={`scroll ${card?.done ? 'done' : ''}`}>
      <b>{title}</b>
      {card ? (
        <>
          <span>{PROPHECIES[card.kind].text}</span>
          <span className="reward">{card.points} point{card.points > 1 ? 's' : ''}{card.done ? ', fulfilled' : ''}</span>
        </>
      ) : (
        <span>The stars are silent this round.</span>
      )}
    </div>
  );
}

export function ProphecyPanel({ state, viewer }: { state: GameState; viewer?: Color }) {
  const p = state.prophecy!;
  const side = viewer ?? state.pos.turn;
  const key = viewer ? `round-${state.prophecy!.round}` : `${state.history.length}-${side}`;
  const [peek, setPeek] = useState('');
  const open = peek === key && !state.result;
  return (
    <section className="window">
      <h2 className="titlebar">The oracle · round {p.round}</h2>
      <div className="body">
        {(['w', 'b'] as const).map((c) => (
          <div key={c} className="score">
            <span>{colorName(c)}</span>
            <progress max={TARGET} value={Math.min(p.score[c], TARGET)} />
            <strong>{p.score[c]}/{TARGET}</strong>
            <span className="muted">{ROUND_MOVES - p.moves[c]} moves left</span>
          </div>
        ))}
        <Scroll title="Public prophecy (either player)" card={p.shared} />
        {!state.result && (
          <button type="button" className="btn" onClick={() => setPeek(open ? '' : key)}>
            {open ? 'Hide my prophecy' : viewer ? 'Reveal my secret prophecy' : `${colorName(side)}: reveal my secret prophecy`}
          </button>
        )}
        {open && <Scroll title={`${colorName(side)}'s secret prophecy`} card={p.secret[side]} />}
        <h4>Completed prophecies</h4>
        {p.completed.length === 0 ? (
          <p className="muted">None yet.</p>
        ) : (
          <ul className="plain">
            {p.completed.map((c, i) => (
              <li key={i}>
                Round {c.round}: {colorName(c.color)} +{c.points}, {PROPHECIES[c.kind].text} {c.shared ? '(public)' : '(secret)'}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
