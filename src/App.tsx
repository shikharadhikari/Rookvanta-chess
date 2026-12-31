import { useEffect, useState } from 'react';
import { GameHeader } from './components/GameHeader/GameHeader';
import { MODES } from './games/catalog';
import type { ModeId } from './engine/gameTypes';
import { Home } from './pages/Home';
import { GameSelection } from './pages/GameSelection';
import { GamePage } from './pages/GamePage';
import { Rules } from './pages/Rules';
import { About } from './pages/About';
import { Online } from './pages/Online';
import { OnlineRoom } from './pages/OnlineRoom';
import { cleanCode } from './online/protocol';

/** Plain #name routes, so the site works from any host or a local file. */
const read = () => window.location.hash.slice(1) || 'home';

export default function App() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const change = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);

  const [page, arg] = route.split('-');
  const mode = MODES.find((m) => m.id === arg)?.id as ModeId | undefined;
  let content = <Home />;
  if (page === 'online') content = <Online key={mode} preset={mode} />;
  if (page === 'room' && arg) content = <OnlineRoom key={cleanCode(arg)} code={cleanCode(arg)} />;
  if (page === 'modes') content = <GameSelection />;
  if (page === 'play') content = mode ? <GamePage key={mode} mode={mode} /> : <GameSelection />;
  if (page === 'rules') content = <Rules focus={mode} />;
  if (page === 'about') content = <About />;
  if (page === 'credits') content = <About credits />;

  return (
    <div className="site">
      <GameHeader page={page === 'play' ? 'modes' : page === 'room' ? 'online' : page} />
      <main>{content}</main>
      <footer>
        <div className="ornament" aria-hidden="true">❖</div>
        <nav aria-label="Footer">
          <a href="#about">About</a> | <a href="#rules">Rules</a> | <a href="#credits">Credits</a>
        </nav>
        <p>Rookvanta, the Unorthodox Chess Club.</p>
      </footer>
    </div>
  );
}
