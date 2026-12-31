import { useState } from 'react';
import { colorName } from '../../engine/chessEngine';
import type { Color } from '../../engine/gameTypes';
import { playSound, setSoundEnabled, soundEnabled } from '../../audio/sounds';

interface Props {
  turn: Color;
  over: boolean;
  canUndo: boolean;
  dirty: boolean;
  onUndo: () => void;
  onRestart: () => void;
  onNew: () => void;
  onFlip: () => void;
  onResign: () => void;
}

type Pending = 'restart' | 'new' | 'resign' | null;

export function GameControls(p: Props) {
  const [pending, setPending] = useState<Pending>(null);
  const [sound, setSound] = useState(soundEnabled);
  const toggleSound = () => {
    setSoundEnabled(!sound);
    setSound(!sound);
    if (!sound) playSound('move');
  };
  const run = (kind: Exclude<Pending, null>) => {
    setPending(null);
    ({ restart: p.onRestart, new: p.onNew, resign: p.onResign })[kind]();
  };
  const ask = (kind: Exclude<Pending, null>) => (p.dirty && !p.over ? setPending(kind) : run(kind));
  const question = {
    restart: 'Restart this match from the first move?',
    new: 'Abandon this match and set up a new one?',
    resign: `Does ${colorName(p.turn)} resign?`,
  };
  return (
    <div className="controls">
      {pending ? (
        <div className="confirm" role="alertdialog" aria-label={question[pending]}>
          <span>{question[pending]}</span>
          <button type="button" className="btn primary" onClick={() => run(pending)}>Yes</button>
          <button type="button" className="btn" onClick={() => setPending(null)}>No</button>
        </div>
      ) : (
        <div className="row">
          <button type="button" className="btn" disabled={!p.canUndo} onClick={p.onUndo}>Undo</button>
          <button type="button" className="btn" onClick={() => ask('restart')}>Restart</button>
          <button type="button" className="btn" onClick={() => ask('new')}>New game</button>
          <button type="button" className="btn" onClick={p.onFlip}>Flip board</button>
          <button type="button" className="btn" aria-pressed={sound} onClick={toggleSound}>Sound: {sound ? 'on' : 'off'}</button>
          <button type="button" className="btn danger" disabled={p.over} onClick={() => setPending('resign')}>Resign</button>
          <a className="btn" href="#modes">Change mode</a>
        </div>
      )}
    </div>
  );
}
