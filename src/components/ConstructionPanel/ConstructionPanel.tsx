import { colorName, name, towerAt } from '../../engine/chessEngine';
import type { GameState, Square } from '../../engine/gameTypes';
import { COSTS, edgeName } from '../../games/architect/rules';

export type Tool = 'move' | 'wall' | 'tower' | 'bridge' | 'demolish';

const TOOLS: { id: Tool; label: string; help: string }[] = [
  { id: 'move', label: 'Move', help: 'Select a piece and move it.' },
  { id: 'wall', label: `Wall (${COSTS.wall})`, help: 'Click a marked line between two empty squares.' },
  { id: 'tower', label: `Tower (${COSTS.tower})`, help: 'Click a marked empty square.' },
  { id: 'bridge', label: `Bridge (${COSTS.bridge})`, help: 'Click a marked wall to bridge it.' },
  { id: 'demolish', label: `Demolish (${COSTS.demolish})`, help: 'Click a marked wall, bridge or tower beside your pieces.' },
];

interface Props {
  state: GameState;
  tool: Tool;
  setTool: (t: Tool) => void;
  inspect: Square | null;
  wall: string | null;
  available: Record<Tool, number>;
}

export function ConstructionPanel({ state, tool, setTool, inspect, wall, available }: Props) {
  const { walls, bridges, towers } = state.pos.structures;
  const tower = inspect !== null ? towerAt(state.pos, inspect) : undefined;
  return (
    <section className="window">
      <h2 className="titlebar">Works office</h2>
      <div className="body">
        <p>
          Points: <strong>White {state.architect!.points.w}</strong>, <strong>Black {state.architect!.points.b}</strong>
        </p>
        <div className="row" role="group" aria-label="Choose an action">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`btn ${tool === t.id ? 'pressed' : ''}`}
              aria-pressed={tool === t.id}
              disabled={t.id !== 'move' && (!!state.result || available[t.id] === 0)}
              onClick={() => setTool(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="muted">{TOOLS.find((t) => t.id === tool)!.help} Building takes your whole turn.</p>
        <div className="legend">
          <span><i className="swatch wall-swatch" /> Wall</span>
          <span><i className="swatch bridge-swatch" /> Bridge</span>
          <span><i className="swatch tower-swatch" /> Tower</span>
        </div>
        {tower && (
          <p className="inspector">
            <strong>{colorName(tower.owner)} tower on {name(tower.square)}.</strong> {colorName(tower.owner)} pieces on the surrounding squares may go one square further.
          </p>
        )}
        {wall && walls.includes(wall) && (
          <p className="inspector" role="status">
            <strong>{bridges.includes(wall) ? 'Bridge' : 'Wall'} between {edgeName(wall).replace('|', ' and ')}.</strong>{' '}
            {bridges.includes(wall) ? 'Pieces of either side may cross here.' : 'Only a knight can jump it. A bridge would open it to both sides.'}
          </p>
        )}
        {walls.length + towers.length === 0 ? (
          <p className="muted">Nothing has been built yet.</p>
        ) : (
          <ul className="plain">
            {towers.map((t) => (
              <li key={t.square}>{colorName(t.owner)} tower, {name(t.square)}</li>
            ))}
            {walls.map((e) => (
              <li key={e}>{bridges.includes(e) ? 'Bridged wall (open to all)' : 'Wall'} between {edgeName(e).replace('|', ' and ')}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
