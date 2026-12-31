/**
 * The shared board. It only draws what it is told and reports clicks;
 * no rules live here.
 */
import { colorName, fileOf, name, PIECE_NAMES, rankOf, sq } from '../../engine/chessEngine';
import type { Move, Position, Square } from '../../engine/gameTypes';
import { edgeName, edgeSquares } from '../../games/architect/rules';
import { AbilityBadge, ChessPiece } from '../ChessPiece/ChessPiece';

export interface EdgeTarget { edge: string; label: string }

interface Props {
  pos: Position;
  flipped: boolean;
  selected: Square | null;
  moves: Move[];
  lastMove: { from: Square; to: Square } | null;
  checkSquare: Square | null;
  buildSquares: Square[];
  edgeTargets: EdgeTarget[];
  onSquare: (s: Square) => void;
  onEdge: (edge: string) => void;
  onHover: (s: Square | null) => void;
  /** Inspect a wall or bridge. */
  onWall: (edge: string) => void;
}

export function ChessBoard(p: Props) {
  const { pos, flipped } = p;
  const column = (s: Square) => (flipped ? 7 - fileOf(s) : fileOf(s));
  const row = (s: Square) => (flipped ? rankOf(s) : 7 - rankOf(s));
  const squares = Array.from({ length: 64 }, (_, i) => {
    const f = i % 8;
    const r = Math.floor(i / 8);
    return flipped ? sq(7 - f, r) : sq(f, 7 - r);
  });

  const edgeStyle = (edge: string) => {
    const [a, b] = edgeSquares(edge);
    const vertical = rankOf(a) === rankOf(b); // the line between two files
    const x = (Math.max(column(a), column(b)) * 100) / 8;
    const y = (Math.max(row(a), row(b)) * 100) / 8;
    return vertical ? { left: `${x}%`, top: `${(row(a) * 100) / 8}%` } : { left: `${(column(a) * 100) / 8}%`, top: `${y}%` };
  };
  const orientation = (edge: string) => {
    const [a, b] = edgeSquares(edge);
    return rankOf(a) === rankOf(b) ? 'vertical' : 'horizontal';
  };

  return (
    <div className="board-frame">
      <div className="board" role="grid" aria-label="Chessboard">
        {squares.map((s) => {
          const piece = pos.board[s];
          const tower = pos.structures.towers.find((t) => t.square === s);
          const target = p.moves.find((m) => m.to === s);
          const classes = ['square', (fileOf(s) + rankOf(s)) % 2 ? 'light' : 'dark'];
          if (p.selected === s) classes.push('selected');
          if (p.lastMove && (p.lastMove.from === s || p.lastMove.to === s)) classes.push('last');
          if (p.checkSquare === s) classes.push('check');
          if (target) classes.push(target.capture !== undefined ? 'capture' : 'target');
          if (target?.boosted) classes.push('special');
          if (p.buildSquares.includes(s)) classes.push('buildable');
          let label = name(s);
          if (piece) label += `, ${colorName(piece.color)} ${PIECE_NAMES[piece.type]}`;
          if (piece?.abilities.length) label += ` with ${piece.abilities.map((a) => PIECE_NAMES[a]).join(' and ')} movement`;
          if (tower) label += `, ${colorName(tower.owner)} tower`;
          if (target) label += target.capture !== undefined ? ', capture' : ', move here';
          return (
            <button
              key={s}
              type="button"
              className={classes.join(' ')}
              data-square={name(s)}
              aria-label={label}
              title={label}
              onClick={() => p.onSquare(s)}
              onMouseEnter={() => p.onHover(s)}
              onMouseLeave={() => p.onHover(null)}
              onFocus={() => p.onHover(s)}
            >
              {column(s) === 0 && <span className="coord rank">{rankOf(s) + 1}</span>}
              {row(s) === 7 && <span className="coord file">{'abcdefgh'[fileOf(s)]}</span>}
              {tower && <TowerIcon owner={tower.owner} />}
              {piece && <ChessPiece type={piece.type} color={piece.color} />}
              {piece && piece.abilities.length > 0 && (
                <span className="badges">
                  {piece.abilities.map((a) => (
                    <AbilityBadge key={a} ability={a} />
                  ))}
                </span>
              )}
            </button>
          );
        })}
        {pos.structures.walls.map((edge) => {
          const label = `${pos.structures.bridges.includes(edge) ? 'Bridge' : 'Wall'} ${edgeName(edge)}`;
          return (
            <button
              key={edge}
              type="button"
              className={`wall ${orientation(edge)}`}
              style={edgeStyle(edge)}
              aria-label={`Inspect ${label}`}
              title={label}
              onClick={() => p.onWall(edge)}
            >
              {pos.structures.bridges.includes(edge) && <span className="bridge" />}
            </button>
          );
        })}
        {p.edgeTargets.map((t) => (
          <button
            key={t.edge}
            type="button"
            className={`edge-target ${orientation(t.edge)}`}
            style={edgeStyle(t.edge)}
            data-edge={edgeName(t.edge)}
            aria-label={t.label}
            title={t.label}
            onClick={() => p.onEdge(t.edge)}
          />
        ))}
      </div>
    </div>
  );
}

function TowerIcon({ owner }: { owner: 'w' | 'b' }) {
  return (
    <svg viewBox="0 0 45 45" className={`tower tower-${owner}`} aria-hidden="true">
      <path className="stone" d="M9 43V18H6V7h7v4h6V7h7v4h6V7h7v11h-3v25z" />
      <path className="mortar" d="M9 26h27M9 34h27M18 18v8M28 26v8M16 34v9" />
      <path className="flag" d="M22.500 9V0l12 3.500-12 3.500" />
    </svg>
  );
}
