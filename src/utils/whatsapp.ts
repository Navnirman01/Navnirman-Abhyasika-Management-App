/** WhatsApp helpers. A link can only pre-fill a message — the user still presses Send in WhatsApp. */
export const waNumber = (mobile: string): string => '91' + mobile.replace(/\D/g, '').slice(-10);

export function openWhatsApp(mobile: string, text: string): void {
  const phone = waNumber(mobile); const q = encodeURIComponent(text);
  const handheld = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (handheld) { window.open(`https://wa.me/${phone}?text=${q}`, '_blank', 'noopener'); return; }
  // Desktop: try the WhatsApp Desktop app first (opens the chat directly); fall back to WhatsApp Web chat directly (no wa.me landing page).
  let left = false; const onBlur = () => { left = true; };
  window.addEventListener('blur', onBlur, { once: true });
  const a = document.createElement('a'); a.href = `whatsapp://send?phone=${phone}&text=${q}`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => {
    window.removeEventListener('blur', onBlur);
    if (!left && document.visibilityState === 'visible') window.open(`https://web.whatsapp.com/send?phone=${phone}&text=${q}`, 'na_whatsapp');
  }, 1400);
}
