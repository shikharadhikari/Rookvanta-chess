import { useEffect } from 'react';
import { MODES } from '../games/catalog';
import { Difficulty } from '../components/GameCard/GameCard';

export function Rules({ focus }: { focus?: string }) {
  useEffect(() => {
    if (focus) document.getElementById(`sheet-${focus}`)?.scrollIntoView();
  }, [focus]);
  return (
    <>
      <h1 className="page-title">Rules</h1>
      <p className="subtitle">The house rules of the club.</p>
      <nav className="toc" aria-label="Rule sheets">
        {MODES.map((m) => (
          <a key={m.id} href={`#rules-${m.id}`}>{m.name}</a>
        ))}
      </nav>
      <section className="window">
        <h2 className="titlebar">Common to all games</h2>
        <div className="body">
          <ul>
            <li>Ordinary chess movement applies unless a game says otherwise, including castling, en passant and promotion.</li>
            <li>You may never leave your own king in check, and kings are never captured.</li>
            <li>No legal move while in check is checkmate. No legal move otherwise is stalemate, a draw.</li>
            <li>Threefold repetition, fifty moves a side without capture or pawn move, and bare kings (or king and lone minor piece) are drawn automatically.</li>
            <li>Undo is by agreement. On one device it takes back one action; online, your opponent must accept your request.</li>
            <li>Online, either player may resign or offer a draw, and a rematch swaps colours.</li>
          </ul>
        </div>
      </section>
      {MODES.map((m) => (
        <section key={m.id} id={`sheet-${m.id}`} className="window">
          <h2 className="titlebar">{m.name}</h2>
          <div className="body">
            <p className="category">{m.category}</p>
            <Difficulty level={m.difficulty} />
            <p><b>Victory:</b> {m.goal}</p>
            <ol>
              {m.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>
            <p><i>Club advice: {m.tips}</i></p>
            <a className="btn primary" href={`#play-${m.id}`}>Play {m.name}</a>
          </div>
        </section>
      ))}
    </>
  );
}
