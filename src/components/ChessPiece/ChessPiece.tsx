/** Original chess pieces drawn on a 45×45 grid. */
import type { Ability, Color, PieceType } from '../../engine/gameTypes';

const SHAPES: Record<PieceType, JSX.Element> = {
  p: (
    <>
      <path d="M15 36q0-10 5-15h5q5 5 5 15z" />
      <circle cx="22.5" cy="15" r="7" />
    </>
  ),
  r: <path d="M11 9h6v4h3V9h5v4h3V9h6v10l-4 3 1 14H14l1-14-4-3z" />,
  n: (
    <>
      <path d="M13 36q0-9 8-15l-8 4-5-4 9-10 3-6 4 4q13 3 12 27z" />
      <circle className="detail" cx="19" cy="14" r="1.6" />
    </>
  ),
  b: (
    <>
      <path d="M16 36l3-8q-7-6-2-13l5.500-7 5.500 7q5 7-2 13l3 8z" />
      <circle cx="22.500" cy="6.500" r="3" />
      <path className="line" d="M25.500 14l-6 9" />
    </>
  ),
  q: (
    <>
      <path d="M13 36l-5-22 8 9 2-14 4.500 13L27 9l2 14 8-9-5 22z" />
      <circle cx="8" cy="12" r="2.500" />
      <circle cx="18" cy="8" r="2.500" />
      <circle cx="27" cy="8" r="2.500" />
      <circle cx="37" cy="12" r="2.500" />
    </>
  ),
  k: (
    <>
      <path d="M20 3h5v4h4v5h-4v5h-5v-5h-4V7h4z" />
      <path d="M14 36q-10-12-3-17 6-4 11.500 3 5.500-7 11.500-3 7 5-3 17z" />
    </>
  ),
};

export function PieceShape({ type, color }: { type: PieceType; color: Color }) {
  return (
    <g className={`piece piece-${color}`}>
      {SHAPES[type]}
      <path d="M10 36h25v6H10z" />
    </g>
  );
}

export function ChessPiece({ type, color }: { type: PieceType; color: Color }) {
  return (
    <svg viewBox="0 0 45 45" className="piece-svg" aria-hidden="true">
      <PieceShape type={type} color={color} />
    </svg>
  );
}

/** Small badge showing an inherited ability. */
export function AbilityBadge({ ability }: { ability: Ability }) {
  return (
    <svg viewBox="0 0 45 45" className="badge" aria-hidden="true">
      <PieceShape type={ability} color="w" />
    </svg>
  );
}
