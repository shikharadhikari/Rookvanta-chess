import { useEffect, useRef } from 'react';
import type { HistoryEntry } from '../../engine/gameTypes';

export function MoveHistory({ history }: { history: HistoryEntry[] }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [history.length]);
  const rows: { n: number; w: HistoryEntry[]; b: HistoryEntry[] }[] = [];
  for (const h of history) {
    let row = rows[rows.length - 1];
    if (!row || row.n !== h.turnNumber) rows.push((row = { n: h.turnNumber, w: [], b: [] }));
    row[h.color].push(h);
  }
  const cell = (list: HistoryEntry[]) =>
    list.map((h, i) => (
      <span key={i} className={h.notes.length ? 'noted' : ''} title={h.notes.join(' ') || undefined}>
        {h.text}{' '}
      </span>
    ));
  return (
    <section className="window">
      <h2 className="titlebar">Move history</h2>
      <div className="history" ref={box}>
        {rows.length === 0 ? (
          <p className="muted">No moves yet. White begins.</p>
        ) : (
          <table>
            <thead>
              <tr><th>#</th><th>White</th><th>Black</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.n}><td>{r.n}.</td><td>{cell(r.w)}</td><td>{cell(r.b)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
