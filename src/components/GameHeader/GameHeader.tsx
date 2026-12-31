import { Logo } from '../../assets/icons/Logo';

const LINKS = [
  ['home', 'Home'],
  ['modes', 'Game Modes'],
  ['online', 'Play Online'],
  ['about', 'About'],
  ['rules', 'Rules'],
] as const;

export function GameHeader({ page }: { page: string }) {
  return (
    <header className="masthead">
      <a className="brand" href="#home">
        <Logo />
        <span>
          <strong>ROOKVANTA</strong>
          <em>The Unorthodox Chess Club.</em>
        </span>
      </a>
      <nav aria-label="Main">
        {LINKS.map(([hash, label]) => (
          <a key={hash} href={`#${hash}`} aria-current={page === hash ? 'page' : undefined}>
            {label}
          </a>
        ))}
      </nav>
    </header>
  );
}
