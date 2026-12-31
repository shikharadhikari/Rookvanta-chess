import { MODES } from '../games/catalog';
import { GameCard } from '../components/GameCard/GameCard';

export function GameSelection() {
  return (
    <>
      <h1 className="page-title">Game Modes</h1>
      <p className="subtitle">Choose a table. All five are for two players, on one device or online.</p>
      <div className="grid">
        {MODES.map((m) => (
          <GameCard key={m.id} mode={m} />
        ))}
      </div>
    </>
  );
}
