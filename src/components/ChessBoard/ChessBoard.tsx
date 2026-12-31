/**
 * The shared board. It only draws what it is told and reports clicks;
 * no rules live here.
 */
import { colorName, fileOf, name, PIECE_NAMES, rankOf, sq } from '../../engine/chessEngine';
import type { Move, Position, Square } from '../../engine/gameTypes';
import { edgeName, edgeSquares } from '../../games/architect/rules';
import { AbilityBadge, ChessPiece } from '../ChessPiece/ChessPiece';
import { useBoardInput, type Arrow } from './useBoardInput';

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
  /** Which pieces may be picked up right now. */
  canDrag: (s: Square) => boolean;
  onSelect: (s: Square | null) => void;
  onDrop: (from: Square, to: Square) => void;
  onEdge: (edge: string) => void;
  onHover: (s: Square | null) => void;
  /** Inspect a wall or bridge. */
  onWall: (edge: string) => void;
}

export function ChessBoard(p: Props) {
  const { pos, flipped } = p;
  const input = useBoardInput({
    pos, flipped, selected: p.selected, canDrag: p.canDrag, onSelect: p.onSelect, onDrop: p.onDrop, onClick: p.onSquare,
  });
  const held = input.drag ? pos.board[input.drag.from] : null;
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
      <div
        className={`board ${input.drag ? 'dragging' : ''}`}
        role="grid"
        aria-label="Chessboard"
        ref={input.board}
        {...input.boardEvents}
      >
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
          if (p.canDrag(s)) classes.push('draggable');
          if (input.drag?.from === s) classes.push('lifted');
          if (input.drag && input.drag.over === s) classes.push('over');
          const mark = input.marks.find((m) => m.square === s);
          if (mark) classes.push(`marked mark-${mark.color}`);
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
              onClick={(e) => input.onSquareClick(s, e)}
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
        <Arrows arrows={input.arrows} column={column} row={row} />
        {input.drag && held && (
          <span
            className="held"
            style={{ left: input.drag.x, top: input.drag.y, width: input.drag.size, height: input.drag.size }}
          >
            <ChessPiece type={held.type} color={held.color} />
          </span>
        )}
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

/** Drawn in board units: one square is 1×1. Knight-shaped arrows bend like the move. */
function Arrows({ arrows, column, row }: { arrows: Arrow[]; column: (s: Square) => number; row: (s: Square) => number }) {
  return (
    <svg className="arrows" viewBox="0 0 8 8" aria-hidden="true">
      {arrows.map((a) => {
        const start = { x: column(a.from) + 0.5, y: row(a.from) + 0.5 };
        const end = { x: column(a.to) + 0.5, y: row(a.to) + 0.5 };
        const dx = Math.abs(end.x - start.x);
        const dy = Math.abs(end.y - start.y);
        const bend = dx && dy && dx + dy === 3 ? (dx === 2 ? { x: end.x, y: start.y } : { x: start.x, y: end.y }) : null;
        const prior = bend ?? start;
        const length = Math.hypot(end.x - prior.x, end.y - prior.y);
        const ux = (end.x - prior.x) / length;
        const uy = (end.y - prior.y) / length;
        const neck = { x: end.x - ux * 0.42, y: end.y - uy * 0.42 };
        const first = bend ?? neck;
        const lead = Math.hypot(first.x - start.x, first.y - start.y);
        const tail = { x: start.x + ((first.x - start.x) / lead) * 0.3, y: start.y + ((first.y - start.y) / lead) * 0.3 };
        const head = `${end.x},${end.y} ${neck.x - uy * 0.28},${neck.y + ux * 0.28} ${neck.x + uy * 0.28},${neck.y - ux * 0.28}`;
        return (
          <g key={`${a.from}-${a.to}`} className={`arrow arrow-${a.color}`} data-arrow={`${name(a.from)}-${name(a.to)}`}>
            <polyline points={[tail, ...(bend ? [bend] : []), neck].map((p) => `${p.x},${p.y}`).join(' ')} />
            <polygon points={head} />
          </g>
        );
      })}
    </svg>
  );
}
