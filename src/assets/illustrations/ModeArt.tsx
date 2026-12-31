/** Original line art, one scene per mode. */
import type { ModeId } from '../../engine/gameTypes';
import { PieceShape } from '../../components/ChessPiece/ChessPiece';

const INK = '#2b1a10';
const RED = '#7a1f2b';
const GREEN = '#2f4a2f';
const GOLD = '#b8892f';

const Checker = () => (
  <g>
    <rect width="200" height="120" fill="#e3cfa4" />
    {Array.from({ length: 40 }, (_, i) =>
      ((i % 8) + Math.floor(i / 8)) % 2 ? (
        <rect key={i} x={(i % 8) * 25} y={Math.floor(i / 8) * 25 - 2} width="25" height="25" fill="#c9a675" />
      ) : null,
    )}
  </g>
);

const P = ({ type, color, x, y, s = 1 }: { type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'; color: 'w' | 'b'; x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <PieceShape type={type} color={color} />
  </g>
);

const SCENES: Record<ModeId, JSX.Element> = {
  mutation: (
    <g>
      <P type="n" color="b" x={14} y={34} s={1.2} />
      <path d="M70 62h38" stroke={RED} strokeWidth="4" strokeDasharray="7 4" fill="none" />
      <path d="M104 52l16 10-16 10z" fill={RED} />
      <P type="r" color="w" x={120} y={22} s={1.55} />
      <circle cx="177" cy="30" r="15" fill="#f4ead2" stroke={RED} strokeWidth="2" />
      <P type="n" color="b" x={165} y={17} s={0.55} />
    </g>
  ),
  contract: (
    <g>
      <g transform="rotate(-10 66 60)">
        <rect x="38" y="16" width="56" height="86" fill={RED} stroke={INK} strokeWidth="2" />
        <rect x="44" y="22" width="44" height="74" fill="none" stroke={GOLD} strokeWidth="1.5" />
        <path d="M66 42l14 17-14 17-14-17z" fill={GOLD} />
      </g>
      <g transform="rotate(8 128 60)">
        <rect x="100" y="14" width="62" height="92" fill="#f4ead2" stroke={INK} strokeWidth="2" />
        <path d="M110 28h42M110 37h42M110 46h30" stroke={INK} strokeWidth="2" />
        <P type="q" color="b" x={116} y={46} s={0.66} />
        <circle cx="146" cy="90" r="10" fill={RED} stroke={INK} />
        <path d="M110 92q8-9 12 0t14-3" fill="none" stroke={INK} strokeWidth="1.5" />
      </g>
    </g>
  ),
  architect: (
    <g>
      <P type="b" color="w" x={6} y={52} s={1.2} />
      <path d="M72 6v108" stroke={INK} strokeWidth="11" />
      <path d="M72 6v108" stroke="#8d8578" strokeWidth="7" strokeDasharray="14 2" />
      <rect x="55" y="47" width="34" height="17" fill="#8a5a2b" stroke={INK} strokeWidth="2" />
      <path d="M62 47v17M72 47v17M82 47v17" stroke={INK} />
      <g transform="translate(122 14)">
        <path d="M6 96V34H0V12h10v9h9v-9h16v9h9v-9h10v22h-6v62z" fill="#9b9385" stroke={INK} strokeWidth="2.5" />
        <path d="M21 96V76q6-12 12 0v20z" fill={INK} />
        <path d="M27 12V-6l22 6-22 6" fill={GREEN} stroke={INK} />
      </g>
    </g>
  ),
  timeDebt: (
    <g>
      <circle cx="62" cy="60" r="46" fill="#f4ead2" stroke={INK} strokeWidth="5" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M62 19v7" stroke={INK} strokeWidth="2.5" transform={`rotate(${i * 30} 62 60)`} />
      ))}
      <path d="M62 60V28M62 60l24 14" stroke={RED} strokeWidth="5" strokeLinecap="round" />
      <g stroke={INK} strokeWidth="2.5">
        <path d="M130 18h48M130 102h48" strokeWidth="6" />
        <path d="M136 20q0 24 18 40-18 16-18 40h36q0-24-18-40 18-16 18-40z" fill="#f4ead2" />
        <path d="M142 98q4-18 12-22 8 4 12 22zM147 42h14l-7 10z" fill={GOLD} stroke="none" />
      </g>
    </g>
  ),
  prophecy: (
    <g>
      <rect width="200" height="120" fill="#2b2233" />
      {[[20, 20], [44, 50], [170, 18], [182, 66], [30, 90], [150, 40]].map(([x, y]) => (
        <path key={`${x}-${y}`} d={`M${x} ${y - 6}l2 4 4 2-4 2-2 4-2-4-4-2 4-2z`} fill="#e8d59a" />
      ))}
      <circle cx="100" cy="54" r="40" fill="#cdd9d2" stroke={GOLD} strokeWidth="3" />
      <P type="k" color="b" x={76} y={25} s={1.05} />
      <path d="M76 26q8-10 20-10" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M68 90h64l10 20H58z" fill={RED} stroke={GOLD} strokeWidth="2" />
    </g>
  ),
};

export function ModeArt({ mode }: { mode: ModeId }) {
  return (
    <svg viewBox="0 0 200 120" className="mode-art" aria-hidden="true">
      <Checker />
      {SCENES[mode]}
    </svg>
  );
}
