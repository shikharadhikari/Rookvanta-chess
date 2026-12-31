/**
 * Mouse and touch handling for the board, in the style of popular chess sites:
 * press a piece to lift it, drag and release to move; right-drag to draw an
 * arrow; right-click to mark a square. It decides nothing about legality.
 */
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { sq } from '../../engine/chessEngine';
import type { Position, Square } from '../../engine/gameTypes';

export type MarkColor = 'orange' | 'green' | 'red' | 'blue';
export interface Arrow { from: Square; to: Square; color: MarkColor }
export interface Mark { square: Square; color: MarkColor }
export interface Drag { from: Square; x: number; y: number; size: number; over: Square | null }

interface Options {
  pos: Position;
  flipped: boolean;
  selected: Square | null;
  canDrag: (s: Square) => boolean;
  /** A piece was lifted (select it), or put back down to deselect it. */
  onSelect: (s: Square | null) => void;
  onDrop: (from: Square, to: Square) => void;
  onClick: (s: Square) => void;
}

const colorFor = (e: { shiftKey: boolean; ctrlKey: boolean; altKey: boolean }): MarkColor =>
  e.shiftKey ? 'green' : e.ctrlKey ? 'red' : e.altKey ? 'blue' : 'orange';

export function useBoardInput(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  const board = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [marks, setMarks] = useState<Mark[]>([]);
  /** Ends whatever gesture is in progress without acting on it. */
  const cancel = useRef<() => void>(() => {});
  /** The square whose next click was already dealt with by the press. */
  const handled = useRef<Square | null>(null);

  // A new position makes old drawings and a half-made drag meaningless.
  useEffect(() => {
    cancel.current();
    setArrows([]);
    setMarks([]);
  }, [options.pos.board, options.pos.structures]);
  useEffect(() => () => cancel.current(), []);

  const squareAt = (x: number, y: number): Square | null => {
    const box = board.current!.getBoundingClientRect();
    const column = Math.floor(((x - box.left) / box.width) * 8);
    const row = Math.floor(((y - box.top) / box.height) * 8);
    if (column < 0 || column > 7 || row < 0 || row > 7) return null;
    return latest.current.flipped ? sq(7 - column, row) : sq(column, 7 - row);
  };

  /** Follows one pointer until it is released, cancelled or Escape is pressed. */
  const track = (
    id: number,
    handlers: { move?: (e: globalThis.PointerEvent) => void; up: (e: globalThis.PointerEvent) => void; end?: () => void },
  ) => {
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', abort);
      window.removeEventListener('keydown', key);
      cancel.current = () => {};
      handlers.end?.();
    };
    const move = (e: globalThis.PointerEvent) => e.pointerId === id && handlers.move?.(e);
    const up = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== id) return;
      stop();
      handlers.up(e);
    };
    const abort = (e: globalThis.PointerEvent) => e.pointerId === id && stop();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && stop();
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', abort);
    window.addEventListener('keydown', key);
    cancel.current = stop;
  };

  const onPointerDown = (e: PointerEvent) => {
    const from = squareAt(e.clientX, e.clientY);
    if (from === null) return;

    if (e.button === 2) {
      // A right press while holding a piece puts it back, as on chess sites.
      if (drag) return cancel.current();
      e.preventDefault();
      track(e.pointerId, {
        up: (end) => {
          const to = squareAt(end.clientX, end.clientY);
          if (to === null) return;
          const color = colorFor(end);
          if (to === from) {
            setMarks((list) => {
              const rest = list.filter((m) => m.square !== to);
              return list.some((m) => m.square === to && m.color === color) ? rest : [...rest, { square: to, color }];
            });
          } else {
            setArrows((list) => {
              const rest = list.filter((a) => a.from !== from || a.to !== to);
              return list.some((a) => a.from === from && a.to === to && a.color === color) ? rest : [...rest, { from, to, color }];
            });
          }
        },
      });
      return;
    }

    if (e.button !== 0) return;
    // Any left press wipes the drawings.
    setArrows([]);
    setMarks([]);
    handled.current = null;
    // Walls and build markers sit above the squares and keep their own clicks.
    if (!(e.target as Element).closest('.square') || !latest.current.canDrag(from)) return;

    e.preventDefault();
    cancel.current();
    handled.current = from;
    const wasSelected = latest.current.selected === from;
    const size = board.current!.getBoundingClientRect().width / 8;
    const at = (x: number, y: number): Drag => ({ from, x, y, size, over: squareAt(x, y) });
    latest.current.onSelect(from);
    setDrag(at(e.clientX, e.clientY));
    track(e.pointerId, {
      move: (m) => setDrag(at(m.clientX, m.clientY)),
      up: (end) => {
        const to = squareAt(end.clientX, end.clientY);
        if (to === from) {
          // A plain click on an already selected piece puts it down.
          if (wasSelected) latest.current.onSelect(null);
        } else if (to !== null) latest.current.onDrop(from, to);
      },
      end: () => setDrag(null),
    });
  };

  const onSquareClick = (s: Square, e: MouseEvent) => {
    // Keyboard activation has no press before it (detail 0) and always counts.
    const done = e.detail !== 0 && handled.current === s;
    handled.current = null;
    if (!done) latest.current.onClick(s);
  };

  return {
    board,
    drag,
    arrows,
    marks,
    onSquareClick,
    boardEvents: { onPointerDown, onContextMenu: (e: MouseEvent) => e.preventDefault() },
  };
}
