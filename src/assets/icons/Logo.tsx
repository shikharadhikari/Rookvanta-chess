/** A rook on a shield with one crooked merlon. */
export function Logo({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 40 44" aria-hidden="true">
      <path d="M2 2h36v22q-2 13-18 18Q4 37 2 24z" fill="#7a1f2b" stroke="#d8b45a" strokeWidth="2" />
      <path d="M10 11h5v4h3v-4h5v4h3l2-7 5 1.5-2 10-4 2v9l3 2v3H10v-3l3-2v-9l-3-2.5z" fill="#f4ead2" />
      <path d="M18 31v-5q2-4 4 0v5z" fill="#2b1a10" />
    </svg>
  );
}
