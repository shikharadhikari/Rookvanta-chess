/** One online match. The server holds the truth; this page only shows it and asks. */
import { useEffect, useRef, useState } from 'react';
import { colorName, other } from '../engine/chessEngine';
import type { ContractId, GameState } from '../engine/gameTypes';
import { modeInfo } from '../games/catalog';
import { playSound, setSoundEnabled, soundEnabled } from '../audio/sounds';
import { ContractSetup } from '../components/ContractCards/ContractCards';
import type { OfferKind, RoomView } from '../online/protocol';
import { useRoom } from '../online/useRoom';
import { Match } from './GamePage';

/** Plays the sound for whatever just arrived from the server. */
function useArrivalSound(state: GameState | null | undefined) {
  const previous = useRef<GameState | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = state ?? null;
    if (!before || !state || state.history.length <= before.history.length || !state.lastMove) return;
    const taken =
      state.captured.w.length + state.captured.b.length > before.captured.w.length + before.captured.b.length ||
      state.history[state.history.length - 1].text.includes('shielded');
    playSound(taken ? 'capture' : 'move');
  }, [state]);
}

export function OnlineRoom({ code }: { code: string }) {
  const { view, connected, notice, fatal, send } = useRoom(code);
  useArrivalSound(view?.state);

  if (fatal)
    return (
      <section className="window veil">
        <h2 className="titlebar">Table closed</h2>
        <div className="body centre">
          <p>{fatal}</p>
          <a className="btn primary" href="#online">Back to online play</a>
        </div>
      </section>
    );
  if (!view) return <p className="status" role="status">Connecting to room {code}…</p>;

  const info = modeInfo(view.mode);
  return (
    <>
      <h1 className="page-title">{info.name}</h1>
      <p className="subtitle">Online. Party code <strong className="party-code">{code}</strong>. You are {colorName(view.you)}.</p>
      {!connected && <p className="status alarm" role="status">Connection lost. Reconnecting…</p>}
      {notice && <p className="status alarm" role="alert">{notice}</p>}
      {view.state && view.opponent === 'offline' && !view.state.result && (
        <p className="status" role="status">Your opponent has disconnected. They can return with the same code.</p>
      )}
      {view.state ? (
        <Match
          key={view.you}
          mode={view.mode}
          state={view.state}
          seq={view.seq}
          viewer={view.you}
          interactive={connected && view.state.pos.turn === view.you}
          act={(action) => send({ t: 'act', action, seq: view.seq })}
          controls={(flip) => (
            <OnlineControls view={view} flip={flip} resign={() => send({ t: 'act', action: { kind: 'resign', color: view.you }, seq: view.seq })} send={send} />
          )}
          gameOverActions={(review) => (
            <>
              {view.offer?.kind === 'rematch' && view.offer.from !== view.you ? (
                <button type="button" className="btn primary" onClick={() => send({ t: 'answer', accept: true })}>Accept rematch</button>
              ) : (
                <button type="button" className="btn primary" disabled={!!view.offer} onClick={() => send({ t: 'offer', kind: 'rematch' })}>
                  {view.offer ? 'Rematch offered' : 'Offer rematch'}
                </button>
              )}
              <button type="button" className="btn" onClick={review}>Review board</button>
              <a className="btn" href="#online">Leave</a>
            </>
          )}
        />
      ) : (
        <Lobby view={view} onPick={(cards) => send({ t: 'pick', cards })} />
      )}
    </>
  );
}

function Lobby({ view, onPick }: { view: RoomView; onPick: (cards: ContractId[]) => void }) {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${location.pathname}#room-${view.code}`;
  const copy = () => {
    navigator.clipboard?.writeText(link).then(() => setCopied(true), () => setCopied(false));
  };
  return (
    <>
      {view.opponent === 'absent' && (
        <section className="window veil">
          <h2 className="titlebar">Waiting for your opponent</h2>
          <div className="body centre">
            <p>Send your friend this party code:</p>
            <p className="party-code big-code" data-testid="code">{view.code}</p>
            <p>or this link:</p>
            <p className="invite">{link}</p>
            <button type="button" className="btn" onClick={copy}>{copied ? 'Link copied' : 'Copy invite link'}</button>
          </div>
        </section>
      )}
      {view.mode === 'contract' && !view.picked.you && <ContractSetup color={view.you} onPick={onPick} />}
      {view.mode === 'contract' && view.picked.you && view.opponent !== 'absent' && (
        <p className="status" role="status">Your contracts are sealed. Waiting for your opponent to sign.</p>
      )}
    </>
  );
}

const OFFER_TEXT: Record<OfferKind, string> = {
  undo: 'asks to take back a move',
  draw: 'offers a draw',
  rematch: 'offers a rematch with colours swapped',
};

function OnlineControls({ view, flip, resign, send }: {
  view: RoomView;
  flip: () => void;
  resign: () => void;
  send: ReturnType<typeof useRoom>['send'];
}) {
  const [confirming, setConfirming] = useState(false);
  const [sound, setSound] = useState(soundEnabled);
  const over = !!view.state?.result;
  const { offer } = view;
  const incoming = offer && offer.from !== view.you;
  return (
    <div className="controls">
      {offer && (
        <div className="confirm" role="alert">
          {incoming ? (
            <>
              <span>{colorName(other(view.you))} {OFFER_TEXT[offer.kind]}.</span>
              <button type="button" className="btn primary" onClick={() => send({ t: 'answer', accept: true })}>Accept</button>
              <button type="button" className="btn" onClick={() => send({ t: 'answer', accept: false })}>Decline</button>
            </>
          ) : (
            <>
              <span>Offer sent. Waiting for your opponent.</span>
              <button type="button" className="btn" onClick={() => send({ t: 'answer', accept: false })}>Withdraw</button>
            </>
          )}
        </div>
      )}
      {confirming ? (
        <div className="confirm" role="alertdialog" aria-label="Resign this game?">
          <span>Resign this game?</span>
          <button type="button" className="btn primary" onClick={() => { setConfirming(false); resign(); }}>Yes</button>
          <button type="button" className="btn" onClick={() => setConfirming(false)}>No</button>
        </div>
      ) : (
        <div className="row">
          <button type="button" className="btn" disabled={!view.canUndo || !!offer} onClick={() => send({ t: 'offer', kind: 'undo' })}>Ask to undo</button>
          <button type="button" className="btn" disabled={over || !!offer} onClick={() => send({ t: 'offer', kind: 'draw' })}>Offer draw</button>
          {over && (
            <button type="button" className="btn" disabled={!!offer} onClick={() => send({ t: 'offer', kind: 'rematch' })}>Offer rematch</button>
          )}
          <button type="button" className="btn" onClick={flip}>Flip board</button>
          <button type="button" className="btn" aria-pressed={sound} onClick={() => { setSoundEnabled(!sound); setSound(!sound); }}>
            Sound: {sound ? 'on' : 'off'}
          </button>
          <button type="button" className="btn danger" disabled={over} onClick={() => setConfirming(true)}>Resign</button>
          <a className="btn" href="#online">Leave</a>
        </div>
      )}
    </div>
  );
}
