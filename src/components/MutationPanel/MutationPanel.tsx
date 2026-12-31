import { colorName, name, PIECE_NAMES } from '../../engine/chessEngine';
import type { GameState, Square } from '../../engine/gameTypes';
import { MAX_ABILITIES } from '../../games/mutation/rules';
import { AbilityBadge } from '../ChessPiece/ChessPiece';

export function MutationPanel({ state, inspect }: { state: GameState; inspect: Square | null }) {
  const piece = inspect !== null ? state.pos.board[inspect] : null;
  const mutants = state.pos.board.map((p, s) => ({ p, s })).filter(({ p }) => p && p.abilities.length);
  return (
    <section className="window">
      <h2 className="titlebar">Specimen log</h2>
      <div className="body">
        <div className="inspector" aria-live="polite">
          {piece ? (
            <p>
              <strong>{colorName(piece.color)} {PIECE_NAMES[piece.type]} on {name(inspect!)}.</strong>{' '}
              {piece.type === 'k'
                ? 'Kings never mutate.'
                : piece.abilities.length
                  ? `Also moves like a ${piece.abilities.map((a) => PIECE_NAMES[a]).join(' and a ')}. ${MAX_ABILITIES - piece.abilities.length} slot(s) left.`
                  : `No inherited abilities. ${MAX_ABILITIES} slots free.`}
            </p>
          ) : (
            <p className="muted">Point at or select a piece to inspect it.</p>
          )}
        </div>
        {mutants.length > 0 && (
          <ul className="plain">
            {mutants.map(({ p, s }) => (
              <li key={p!.id}>
                {colorName(p!.color)} {PIECE_NAMES[p!.type]} {name(s)}:{' '}
                {p!.abilities.map((a) => (
                  <span key={a} className="chip"><AbilityBadge ability={a} /> {PIECE_NAMES[a]}</span>
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
