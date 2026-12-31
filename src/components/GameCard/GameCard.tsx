import { useState } from 'react';
import type { ModeInfo } from '../../games/catalog';
import { ModeArt } from '../../assets/illustrations/ModeArt';

export function Difficulty({ level }: { level: number }) {
  return (
    <span className="difficulty" aria-label={`Difficulty ${level} of 5`}>
      Difficulty{' '}
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= level ? 'pip on' : 'pip'} />
      ))}
    </span>
  );
}

export function GameCard({ mode }: { mode: ModeInfo }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="window card">
      <h3 className="titlebar">{mode.name}</h3>
      <ModeArt mode={mode.id} />
      <div className="body">
        <p className="category">{mode.category}</p>
        <p>{mode.blurb}</p>
        <Difficulty level={mode.difficulty} />
        <div className="row">
          <a className="btn primary" href={`#play-${mode.id}`}>Play now</a>
          <a className="btn" href={`#online-${mode.id}`}>Play online</a>
          <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Hide rules' : 'Rules'}
          </button>
        </div>
        {open && (
          <div className="card-rules">
            <ol>
              {mode.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>
            <a href={`#rules-${mode.id}`}>Full rule sheet</a>
          </div>
        )}
      </div>
    </article>
  );
}
