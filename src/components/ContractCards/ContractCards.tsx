import { useState } from 'react';
import { colorName } from '../../engine/chessEngine';
import type { Color, ContractId, GameState } from '../../engine/gameTypes';
import { CONTRACTS, CONTRACT_IDS } from '../../games/contract/rules';
import { ChessPiece } from '../ChessPiece/ChessPiece';

const EMBLEM = { knight: 'n', queen: 'q', pawn: 'p', rook: 'r', stand: 'k' } as const;

function Card({ id, chosen, used, onClick }: { id: ContractId; chosen?: boolean; used?: boolean; onClick?: () => void }) {
  const c = CONTRACTS[id];
  const content = (
    <>
      <span className="contract-title">{c.title}</span>
      <ChessPiece type={EMBLEM[id]} color="b" />
      <span><b>Condition:</b> {c.condition}</span>
      <span><b>Effect:</b> {c.effect}</span>
      {used && <span className="stamp">Used</span>}
      {chosen && <span className="stamp signed">Signed</span>}
    </>
  );
  return onClick ? (
    <button type="button" className={`contract ${chosen ? 'chosen' : ''}`} aria-pressed={chosen} onClick={onClick} data-contract={id}>
      {content}
    </button>
  ) : (
    <div className={`contract ${used ? 'used' : ''}`}>{content}</div>
  );
}

/** One player's choice of two cards. */
export function ContractSetup({ color, onPick }: { color: Color; onPick: (cards: ContractId[]) => void }) {
  const [picked, setPicked] = useState<ContractId[]>([]);
  const toggle = (id: ContractId) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 2 ? [...p, id] : p));
  return (
    <section className="window">
      <h2 className="titlebar">{colorName(color)}, sign two contracts</h2>
      <div className="body">
        <p>Both players choose from the same five. Your choice stays hidden until a contract activates.</p>
        <div className="contracts">
          {CONTRACT_IDS.map((id) => (
            <Card key={id} id={id} chosen={picked.includes(id)} onClick={() => toggle(id)} />
          ))}
        </div>
        <p className="centre">
          <button type="button" className="btn primary" disabled={picked.length !== 2} onClick={() => onPick(picked)}>
            Seal {picked.length} of 2 contracts
          </button>
        </p>
      </div>
    </section>
  );
}

/** On one device, both players sign in turn with a screen between them. */
export function HotseatContracts({ onDone }: { onDone: (picks: Record<Color, ContractId[]>) => void }) {
  const [white, setWhite] = useState<ContractId[] | null>(null);
  const [veiled, setVeiled] = useState(true);
  const color: Color = white ? 'b' : 'w';
  if (veiled)
    return (
      <section className="window veil">
        <h2 className="titlebar">Private business</h2>
        <div className="body centre">
          <p>Pass the device to <strong>{colorName(color)}</strong>. The other player should look away.</p>
          <button type="button" className="btn primary" onClick={() => setVeiled(false)}>
            I am {colorName(color)}. Show the contracts
          </button>
        </div>
      </section>
    );
  return (
    <ContractSetup
      key={color}
      color={color}
      onPick={(cards) => {
        if (white) onDone({ w: white, b: cards });
        else {
          setWhite(cards);
          setVeiled(true);
        }
      }}
    />
  );
}

export function ContractPanel({ state, viewer }: { state: GameState; viewer?: Color }) {
  // Peeking is tied to the current position, so it closes as soon as anything happens.
  const key = `${state.history.length}-${state.pos.turn}`;
  const [peek, setPeek] = useState('');
  const open = peek === key && !state.result;
  const side = viewer ?? state.pos.turn;
  return (
    <section className="window">
      <h2 className="titlebar">Contracts</h2>
      <div className="body">
        {(['w', 'b'] as const).map((c) => (
          <div key={c} className="hand">
            <strong>{colorName(c)}</strong>
            {state.contract!.hands[c].map((card, i) =>
              card.used || state.result ? (
                <span key={card.id} className={`chip ${card.used ? 'used' : ''}`} title={CONTRACTS[card.id].effect}>
                  {CONTRACTS[card.id].title} {card.used ? '(used)' : '(never used)'}
                </span>
              ) : (
                <span key={i} className="chip sealed">Sealed contract</span>
              ),
            )}
          </div>
        ))}
        {!state.result && (
          <button type="button" className="btn" onClick={() => setPeek(open ? '' : key)}>
            {open ? 'Hide my contracts' : viewer ? 'Peek at my contracts' : `${colorName(side)}: peek at my contracts`}
          </button>
        )}
        {open && (
          <div className="contracts small">
            {state.contract!.hands[side].map((c) => (
              <Card key={c.id} id={c.id} used={c.used} />
            ))}
          </div>
        )}
        <details>
          <summary>The full contract pool</summary>
          <ul>
            {CONTRACT_IDS.map((id) => (
              <li key={id}><b>{CONTRACTS[id].title}.</b> {CONTRACTS[id].condition} {CONTRACTS[id].effect}</li>
            ))}
          </ul>
        </details>
      </div>
    </section>
  );
}
