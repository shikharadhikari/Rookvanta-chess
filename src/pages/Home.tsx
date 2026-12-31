import { MODES } from '../games/catalog';
import { GameCard } from '../components/GameCard/GameCard';
import { ModeArt } from '../assets/illustrations/ModeArt';

export const Rule = () => <div className="ornament" aria-hidden="true">❖</div>;

export function Home() {
  const featured = MODES[0];
  return (
    <>
      <section className="hero">
        <h1>THE GAME HAS CHANGED.</h1>
        <p>Five experimental interpretations of chess. Familiar pieces, unfamiliar rules. Choose your game and challenge your opponent.</p>
        <a className="btn primary big" href="#modes">EXPLORE GAME MODES</a>
        <p className="aside">Chess was never meant to stay the same. Explore unusual rules, strange mechanics, and experimental ways to play.</p>
      </section>
      <Rule />
      <h2 className="section-title">The five games</h2>
      <div className="grid">
        {MODES.map((m) => (
          <GameCard key={m.id} mode={m} />
        ))}
      </div>
      <Rule />
      <section className="window featured">
        <h2 className="titlebar">Featured game: {featured.name}</h2>
        <div className="body split">
          <ModeArt mode={featured.id} />
          <div>
            <p>The best place to begin. You already know every move in it, until the first capture. A rook that takes a knight is suddenly both, and the whole middlegame must be reconsidered.</p>
            <p><i>{featured.tips}</i></p>
            <a className="btn primary" href={`#play-${featured.id}`}>Play {featured.name}</a>
          </div>
        </div>
      </section>
      <div className="two">
        <section className="window">
          <h2 className="titlebar">How Rookvanta works</h2>
          <div className="body">
            <ol>
              <li>Pick one of the five games.</li>
              <li>Share one screen, or open a table online and send your friend the party code.</li>
              <li>The board shows every legal move and referees the unusual rules for you.</li>
              <li>No account is needed. Online tables stay open for a day; same-device matches end if you reload.</li>
            </ol>
          </div>
        </section>
        <section className="window">
          <h2 className="titlebar">On experimental chess</h2>
          <div className="body">
            <p>Players have been bending the rules of chess for as long as there have been rules. Variants change one idea and see what survives: how a piece moves, what a turn is, what winning means.</p>
            <p>Each game here keeps the familiar pieces and the safety of the king, then disturbs one habit you rely on.</p>
          </div>
        </section>
      </div>
      <a className="dev-credit" href="https://shikharadhikari.com.np" target="_blank" rel="noopener noreferrer">More games at shikharadhikari.com.np</a>
    </>
  );
}
