/** WhatsApp helpers. A link can only pre-fill a message — the user still presses Send in WhatsApp. */
export const waNumber = (mobile: string): string => '91' + mobile.replace(/\D/g, '').slice(-10);

export function openWhatsApp(mobile: string, text: string): void {
  const phone = waNumber(mobile); const q = encodeURIComponent(text);
  const handheld = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (handheld) { window.open(`https://wa.me/${phone}?text=${q}`, '_blank', 'noopener'); return; }
  // Desktop: open the WhatsApp Desktop app directly (chat with the message filled in). We never fall back to the
  // browser by ourselves: the browser/PWA shows an "Open WhatsApp?" prompt that looks like the window lost focus,
  // so a timer-based fallback wrongly opened WhatsApp Web. The WaFallback buttons below the button cover that case.
  const a = document.createElement('a'); a.href = `whatsapp://send?phone=${phone}&text=${q}`; document.body.appendChild(a); a.click(); a.remove();
}
