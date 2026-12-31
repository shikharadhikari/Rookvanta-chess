/** Open a room or join one with a party code. */
import { useEffect, useState, type FormEvent } from 'react';
import type { ModeId } from '../engine/gameTypes';
import { MODES } from '../games/catalog';
import { cleanCode, CODE_LENGTH } from '../online/protocol';
import { findRoom, openRoom, serverAvailable } from '../online/useRoom';

export function Online({ preset }: { preset?: ModeId }) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [mode, setMode] = useState<ModeId>(preset ?? 'mutation');
  const [color, setColor] = useState<'w' | 'b' | 'random'>('random');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void serverAvailable().then(setAvailable);
  }, []);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    }
    setBusy(false);
  };
  const create = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      window.location.hash = `room-${await openRoom(mode, color)}`;
    });
  };
  const joinRoom = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (!(await findRoom(code))) throw new Error('No room has that code. Check it with your friend.');
      window.location.hash = `room-${code}`;
    });
  };

  return (
    <>
      <h1 className="page-title">Play online</h1>
      <p className="subtitle">No account. Share a party code with a friend.</p>
      {available === false && (
        <section className="window">
          <h2 className="titlebar">Online play is not available here</h2>
          <div className="body">
            <p>This copy of Rookvanta has no game server. Online play works on the hosted website. You can still <a href="#modes">play on one device</a>.</p>
          </div>
        </section>
      )}
      {error && <p className="status alarm" role="alert">{error}</p>}
      <div className="two">
        <section className="window">
          <h2 className="titlebar">Open a new table</h2>
          <form className="body" onSubmit={create}>
            <label htmlFor="mode">Game</label>
            <select id="mode" value={mode} onChange={(e) => setMode(e.target.value as ModeId)}>
              {MODES.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <label htmlFor="color">You play</label>
            <select id="color" value={color} onChange={(e) => setColor(e.target.value as 'w' | 'b' | 'random')}>
              <option value="random">Either colour, by lot</option>
              <option value="w">White</option>
              <option value="b">Black</option>
            </select>
            <button type="submit" className="btn primary" disabled={busy || !available}>Create party code</button>
          </form>
        </section>
        <section className="window">
          <h2 className="titlebar">Join a friend</h2>
          <form className="body" onSubmit={joinRoom}>
            <label htmlFor="code">Party code</label>
            <input
              id="code"
              className="code-input"
              value={code}
              onChange={(e) => setCode(cleanCode(e.target.value))}
              placeholder="ABC234"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
            <button type="submit" className="btn primary" disabled={busy || !available || code.length !== CODE_LENGTH}>Join game</button>
          </form>
        </section>
      </div>
    </>
  );
}
