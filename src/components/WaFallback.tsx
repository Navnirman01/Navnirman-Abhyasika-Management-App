import { useEffect, useRef } from 'react';
import { Copy, ExternalLink } from 'lucide-react';
import { waNumber } from '../utils/whatsapp';

/** Shown after the WhatsApp button is pressed. If the chat did not open by itself, these buttons always work (they are real clicks). */
export function WaFallback({ mobile, text, onCopied }: { mobile: string; text: string; onCopied: () => void }) {
  const box = useRef<HTMLDivElement>(null); useEffect(() => { box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [text]);
  const q = encodeURIComponent(text); const phone = waNumber(mobile);
  const copy = async () => { try { await navigator.clipboard.writeText(text); onCopied(); } catch { window.prompt('Copy this message:', text); } };
  return (
    <div ref={box} className="mt-4 mx-auto max-w-lg rounded-xl border border-line bg-tint p-3 text-center text-xs text-mute no-print">
      <div className="mb-2">WhatsApp चॅट उघडला नाही का? / Chat did not open? (Desktop app / Web / Copy)</div>
      <div className="flex flex-wrap justify-center gap-2">
        <a className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-line bg-card text-ink font-semibold" href={`whatsapp://send?phone=${phone}&text=${q}`}><ExternalLink size={14} /> WhatsApp Desktop</a>
        <a className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-line bg-card text-ink font-semibold" href={`https://web.whatsapp.com/send?phone=${phone}&text=${q}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> WhatsApp Web</a>
        <a className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-line bg-card text-ink font-semibold" href={`https://wa.me/${phone}?text=${q}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> wa.me</a>
        <button className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-line bg-card text-ink font-semibold" onClick={copy}><Copy size={14} /> Copy message</button>
      </div>
      <div className="mt-2">Message copy करून WhatsApp मध्ये paste करूनही पाठवता येतो.</div>
    </div>);
}
