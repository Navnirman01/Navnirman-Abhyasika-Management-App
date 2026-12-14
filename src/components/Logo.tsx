import { LOGO } from '../utils/logoPaths';

/** Emblem: an open book with a rising sun of knowledge inside a gold-ringed navy roundel. */
export function Logo({ size = 40, disc = '#203C68' }: { size?: number; disc?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Navnirman Abhyasika logo" className="shrink-0">
      <circle cx="50" cy="50" r="48" fill={disc} />
      <circle cx="50" cy="50" r="45" fill="none" stroke={LOGO.ring} strokeWidth="3" />
      <path d={LOGO.rays} stroke={LOGO.gold} strokeWidth="3.4" strokeLinecap="round" fill="none" />
      <circle cx={LOGO.sun.cx} cy={LOGO.sun.cy} r={LOGO.sun.r} fill={LOGO.gold} />
      <path d={LOGO.bookLeft} fill="#fff" /><path d={LOGO.bookRight} fill="#fff" />
      <path d={LOGO.spine} stroke={LOGO.navy} strokeWidth="1.8" fill="none" />
      <path d={LOGO.base} stroke={LOGO.ring} strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

