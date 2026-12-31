import { colorName, PIECE_NAMES } from '../../engine/chessEngine';
import type { Color, GameState } from '../../engine/gameTypes';
import { ChessPiece } from '../ChessPiece/ChessPiece';

export function PlayerPanel({ state, color, viewer }: { state: GameState; color: Color; viewer?: Color }) {
  const active = !state.result && state.pos.turn === color;
  const taken = state.captured[color];
  const debt = state.debt?.debt[color];
  return (
    <div className={`player ${active ? 'active' : ''}`} data-player={color}>
      <span className={`dot dot-${color}`} />
      <strong>{colorName(color)}{viewer === color ? ' (you)' : ''}</strong>
      {active && <span className="tag">to move</span>}
      {debt !== undefined && <span className={`tag ${debt ? 'owes' : 'clear'}`}>Debt: {debt}</span>}
      {state.architect && <span className="tag">Points: {state.architect.points[color]}</span>}
      {state.prophecy && <span className="tag">Score: {state.prophecy.score[color]}</span>}
      {state.contract?.shield[color] && <span className="tag shield">Shield up</span>}
      <span className="taken" aria-label={`Captured by ${colorName(color)}: ${taken.map((t) => PIECE_NAMES[t]).join(', ') || 'nothing'}`}>
        {taken.length ? (
          taken.map((t, i) => <ChessPiece key={i} type={t} color={color === 'w' ? 'b' : 'w'} />)
        ) : (
          <em>no captures</em>
        )}
      </span>
    </div>
  );
}
