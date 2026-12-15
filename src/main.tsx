import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/noto-sans-devanagari/400.css';
import '@fontsource/noto-sans-devanagari/700.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/tiro-devanagari-marathi/400.css';
import './index.css';
import { AppProvider } from './contexts/AppContext';
import AppRoutes from './routes';
import { Toaster } from './components/ui';
import { registerSW } from 'virtual:pwa-register';
import { makeSeed } from './services/demo/seed';

registerSW({ immediate: true });

/** Local preview only (npm run dev:real): load the private student data into the browser store. Removed from production builds. */
async function seedLocalPreview() {
  if (!(import.meta.env.DEV && import.meta.env.VITE_LOCAL_PREVIEW === '1')) return;
  try {
    const r = await fetch('/__local/real-db.json'); if (!r.ok) return;
    const stamp = r.headers.get('X-Stamp') ?? '';
    if (localStorage.getItem('na-local-preview-stamp') !== stamp) {
      const d = await r.json(); const base = makeSeed();
      localStorage.setItem('na-demo-db-v1', JSON.stringify({ ...base, desks: base.desks.map(x => ({ ...x, maintenance: false })), students: d.students, enrollments: d.enrollments, payments: [], reservations: [], expenses: [], logs: d.logs }));
      localStorage.setItem('na-local-preview-stamp', stamp);
    }
    if (!localStorage.getItem('na-demo-staff')) localStorage.setItem('na-demo-staff', 'st1');
  } catch { /* the preview data is optional */ }
}

void seedLocalPreview().then(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster />
      </BrowserRouter>
    </AppProvider>
  </StrictMode>,
));
