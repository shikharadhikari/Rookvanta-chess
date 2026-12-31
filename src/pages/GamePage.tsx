/** One gameplay screen for every mode. Rules are reached only through applyAction. */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { colorName, inCheck, kingSquare, name, PIECE_NAMES } from '../engine/chessEngine';
import { applyAction, movesFor, newGame } from '../engine/gameState';
import type { Color, GameAction, GameState, ModeId, Move, PromotionType, Square } from '../engine/gameTypes';
import { modeInfo } from '../games/catalog';
import { allStructureActions, canBuild, edgeName } from '../games/architect/rules';
import { playSound } from '../audio/sounds';
import { ChessBoard, type EdgeTarget } from '../components/ChessBoard/ChessBoard';
import { ChessPiece } from '../components/ChessPiece/ChessPiece';
import { PlayerPanel } from '../components/PlayerPanel/PlayerPanel';
import { MoveHistory } from '../components/MoveHistory/MoveHistory';
import { GameControls } from '../components/GameControls/GameControls';
import { MutationPanel } from '../components/MutationPanel/MutationPanel';
import { ContractPanel, HotseatContracts } from '../components/ContractCards/ContractCards';
import { ConstructionPanel, type Tool } from '../components/ConstructionPanel/ConstructionPanel';
import { DebtPanel } from '../components/DebtPanel/DebtPanel';
import { ProphecyPanel } from '../components/ProphecyPanel/ProphecyPanel';

/** Matches survive a visit to another page; the last entry is the current state. */
const matches: Partial<Record<ModeId, GameState[]>> = {};

export function GamePage({ mode }: { mode: ModeId }) {
  const [states, setStates] = useState<GameState[] | null>(
    () => matches[mode] ?? (mode === 'contract' ? null : [newGame(mode)]),
  );
  useEffect(() => {
    if (states) matches[mode] = states;
    else delete matches[mode];
  }, [states, mode]);

  const info = modeInfo(mode);
  const onNew = () => setStates(mode === 'contract' ? null : [newGame(mode)]);
  const heading = (
    <>
      <h1 className="page-title">{info.name}</h1>
      <p className="subtitle">
        {info.category}. Two players, one device. <a href={`#online-${mode}`}>Play a friend online instead.</a>
      </p>
    </>
  );
  if (!states)
    return (
      <>
        {heading}
        <HotseatContracts onDone={(contracts) => setStates([newGame(mode, { contracts })])} />
      </>
    );

  const state = states[states.length - 1];
  const act = (action: GameAction) => {
    const next = applyAction(state, action);
    if (action.kind === 'move') {
      // A capture turned away by a shield still sounds like a strike.
      const taken = movesFor(state).some((m) => m.from === action.from && m.to === action.to && m.capture !== undefined);
      playSound(taken ? 'capture' : 'move');
    }
    setStates([...states, next]);
  };
  return (
    <>
      {heading}
      <Match
        mode={mode}
        state={state}
        seq={states.length}
        interactive
        act={act}
        controls={(flip) => (
          <GameControls
            turn={state.pos.turn}
            over={!!state.result}
            canUndo={states.length > 1}
            dirty={states.length > 1}
            onUndo={() => setStates(states.slice(0, -1))}
            onRestart={() => setStates(states.slice(0, 1))}
            onNew={onNew}
            onFlip={flip}
            onResign={() => act({ kind: 'resign', color: state.pos.turn })}
          />
        )}
        gameOverActions={(review) => (
          <>
            <button type="button" className="btn primary" onClick={onNew}>New game</button>
            <button type="button" className="btn" onClick={review}>Review board</button>
            <a className="btn" href="#modes">Choose another mode</a>
          </>
        )}
      />
    </>
  );
}

interface MatchProps {
  mode: ModeId;
  state: GameState;
  /** Changes whenever the match does; clears selections and dialogs. */
  seq: number;
  /** Set online: the colour this screen belongs to. */
  viewer?: Color;
  /** Whether the person at this screen may act now. */
  interactive: boolean;
  act: (action: GameAction) => void;
  controls: (flip: () => void) => ReactNode;
  gameOverActions: (review: () => void) => ReactNode;
}

/** The board and panels, for both local and online play. */
export function Match({ mode, state, seq, viewer, interactive, act, controls, gameOverActions }: MatchProps) {
  const [selected, setSelected] = useState<Square | null>(null);
  const [hover, setHover] = useState<Square | null>(null);
  const [tool, setTool] = useState<Tool>('move');
  const [flipped, setFlipped] = useState(viewer === 'b');
  const [promotion, setPromotion] = useState<Move | null>(null);
  const [wall, setWall] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const info = modeInfo(mode);
  const { pos } = state;

  useEffect(() => {
    setSelected(null);
    setTool('move');
    setPromotion(null);
    setWall(null);
    setDismissed(false);
  }, [seq]);

  const legal = useMemo(() => (interactive ? movesFor(state) : []), [state, interactive]);
  const builds = useMemo(
    () => (interactive && mode === 'architect' && !state.result ? allStructureActions(state).filter((a) => canBuild(state, a)) : []),
    [state, mode, interactive],
  );
  const available: Record<Tool, number> = { move: legal.length, wall: 0, tower: 0, bridge: 0, demolish: 0 };
  for (const b of builds) available[b.kind]++;

  const moves = tool === 'move' && selected !== null ? legal.filter((m) => m.from === selected) : [];
  const buildSquares: Square[] = builds.flatMap((b) =>
    b.kind === tool && 'square' in b ? [b.square] : [],
  );
  const edgeTargets: EdgeTarget[] = builds.flatMap((b) =>
    b.kind === tool && 'edge' in b
      ? [{ edge: b.edge, label: `${tool === 'demolish' ? 'Demolish' : 'Build ' + tool} ${edgeName(b.edge)}` }]
      : [],
  );

  const onSquare = (s: Square) => {
    if (state.result) return setSelected(s);
    if (tool !== 'move') {
      const build = builds.find((b) => b.kind === tool && 'square' in b && b.square === s);
      if (build) act({ kind: 'structure', action: build });
      return;
    }
    const move = moves.find((m) => m.to === s);
    if (move) {
      if (move.promotion) setPromotion(move);
      else act({ kind: 'move', from: move.from, to: move.to });
      return;
    }
    // Any square may be selected for inspection; only your own pieces show moves.
    setSelected(selected === s ? null : s);
  };
  const canDrag = (s: Square) =>
    interactive && !state.result && !promotion && tool === 'move' && pos.board[s]?.color === pos.turn;
  const onDrop = (from: Square, to: Square) => {
    const move = legal.find((m) => m.from === from && m.to === to);
    if (!move) return;
    if (move.promotion) setPromotion(move);
    else act({ kind: 'move', from, to });
  };
  const onEdge = (edge: string) => {
    const build = builds.find((b) => b.kind === tool && 'edge' in b && b.edge === edge);
    if (build) act({ kind: 'structure', action: build });
  };

  const checked = inCheck(pos, pos.turn);
  const extra = state.turn.movesMade > 0 ? state.turn.extras[0] : undefined;
  let status = `${colorName(pos.turn)} to move.`;
  if (state.result) status = state.result.reason;
  else {
    if (extra?.source === 'sacrifice') status = `${colorName(pos.turn)}: bonus move. No captures.`;
    if (extra?.source === 'laststand') status = `${colorName(pos.turn)}: defensive move. No captures or checks.`;
    if (extra?.source === 'loan') status = `${colorName(pos.turn)}: borrowed move.`;
    if (!extra && state.turn.extras.length) status = `${colorName(pos.turn)} to move, with ${state.turn.extras.length} more to follow.`;
    if (viewer && !extra) status = pos.turn === viewer ? 'Your move.' : `Waiting for ${colorName(pos.turn)}.`;
    if (checked) status = `Check! ${status}`;
    if (checked && !legal.length && builds.length) status += ' No move escapes: build something in the way.';
    if (interactive && selected !== null && pos.board[selected]?.color === pos.turn && !moves.length && tool === 'move')
      status += ` The ${PIECE_NAMES[pos.board[selected]!.type]} on ${name(selected)} has no legal move.`;
  }

  const inspect = hover ?? selected;

  return (
    <div className="table">
      <div className="board-column">
        <PlayerPanel state={state} color={flipped ? 'w' : 'b'} viewer={viewer} />
        <p className={`status ${checked && !state.result ? 'alarm' : ''}`} role="status">{status}</p>
        <ChessBoard
          pos={pos}
          flipped={flipped}
          selected={selected}
          moves={moves}
          lastMove={state.lastMove}
          checkSquare={checked ? kingSquare(pos, pos.turn) : null}
          buildSquares={buildSquares}
          edgeTargets={edgeTargets}
          onSquare={onSquare}
          canDrag={canDrag}
          onSelect={setSelected}
          onDrop={onDrop}
          onEdge={onEdge}
          onHover={setHover}
          onWall={setWall}
        />
        <PlayerPanel state={state} color={flipped ? 'b' : 'w'} viewer={viewer} />
        <div className="events" aria-live="assertive">
          {state.events.map((e, i) => (
            <p key={`${seq}-${i}`}>{e}</p>
          ))}
        </div>
        {controls(() => setFlipped(!flipped))}
      </div>

      <aside className="side-column">
        {mode === 'mutation' && <MutationPanel state={state} inspect={inspect} />}
        {mode === 'contract' && <ContractPanel state={state} viewer={viewer} />}
        {mode === 'architect' && (
          <ConstructionPanel
            state={state}
            tool={tool}
            setTool={(t) => {
              setTool(t);
              setSelected(null);
            }}
            inspect={inspect}
            wall={wall}
            available={available}
          />
        )}
        {mode === 'timeDebt' && <DebtPanel state={state} interactive={interactive} onBorrow={() => act({ kind: 'borrow' })} />}
        {mode === 'prophecy' && <ProphecyPanel state={state} viewer={viewer} />}
        <MoveHistory history={state.history} />
        <section className="window">
          <h2 className="titlebar">How to play</h2>
          <div className="body">
            <p><b>Goal:</b> {info.goal}</p>
            <p>Drag a piece, or click it and then a marked square. Dots are moves, rings are captures, gold marks a special move.</p>
            <p>Right-drag to draw an arrow and right-click to mark a square (Shift, Ctrl or Alt change the colour). A left click clears them.</p>
            <details>
              <summary>Rules of {info.name}</summary>
              <ol>
                {info.rules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ol>
            </details>
          </div>
        </section>
      </aside>

      {promotion && interactive && (
        <div className="overlay">
          <div className="window dialog" role="dialog" aria-label="Choose a promotion">
            <h2 className="titlebar">Promote your pawn</h2>
            <div className="body row centre">
              {(['q', 'r', 'b', 'n'] as PromotionType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  className="btn promo"
                  aria-label={`Promote to ${PIECE_NAMES[t]}`}
                  onClick={() => act({ kind: 'move', from: promotion.from, to: promotion.to, promotion: t })}
                >
                  <ChessPiece type={t} color={pos.turn} />
                  {PIECE_NAMES[t]}
                </button>
              ))}
              <button type="button" className="btn" onClick={() => setPromotion(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {state.result && !dismissed && (
        <div className="overlay">
          <div className="window dialog" role="dialog" aria-label="Game over">
            <h2 className="titlebar">Game over</h2>
            <div className="body centre">
              <p className="verdict">{state.result.winner ? `${colorName(state.result.winner)} wins` : 'Drawn game'}</p>
              <p>{state.result.reason}</p>
              <div className="row centre">
                {gameOverActions(() => setDismissed(true))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
