/** The official Navnirman Abhyasika logo (public/logo.png, transparent background). `size` is the height in px. On dark backgrounds use `onDark` — the logo is placed on a white badge so the dark-blue lettering stays readable. */
export function Logo({ size = 40, onDark = false }: { size?: number; onDark?: boolean }) {
  const img = <img src="/logo.png" alt="Navnirman Abhyasika logo" height={size} style={{ height: size, width: 'auto', aspectRatio: '1098 / 995' }} className="shrink-0 select-none" draggable={false} />;
  if (!onDark) return img;
  const pad = Math.max(3, Math.round(size * 0.1));
  return <span className="inline-flex shrink-0 items-center justify-center bg-white rounded-xl shadow-sm" style={{ padding: pad }}>{img}</span>;
}
