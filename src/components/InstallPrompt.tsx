import { useState } from 'react';
import { Download, MonitorSmartphone, X } from 'lucide-react';
import { useInstall } from '../contexts/AppContext';
import { Button } from './ui';
import { InstallModal } from '../layouts/AppLayout';

/** "Install as an app" card. Shows only when the browser can install (or on iOS Safari), and never once installed. */
export default function InstallPrompt({ dismissible = false, className = '' }: { dismissible?: boolean; className?: string }) {
  const inst = useInstall();
  const [help, setHelp] = useState(false);
  const [hidden, setHidden] = useState(() => { try { return dismissible && localStorage.getItem('na-install-dismissed') === '1'; } catch { return false; } });
  if (inst.installed || hidden || (!inst.canInstall && !inst.isIOS)) return null;
  const dismiss = () => { setHidden(true); try { localStorage.setItem('na-install-dismissed', '1'); } catch { /* ignore */ } };
  return (
    <>
      <div className={`relative flex items-center gap-3 rounded-xl border border-line bg-card p-3 pr-4 shadow-card ${className}`}>
        <span className="w-10 h-10 rounded-lg bg-tint text-brand inline-flex items-center justify-center shrink-0"><MonitorSmartphone size={20} /></span>
        <div className="flex-1 min-w-0"><div className="text-sm font-semibold">Install as an app</div><div className="text-xs text-mute">Opens in its own window with an icon on your desktop / home screen, and works offline.</div></div>
        <Button size="sm" icon={<Download size={14} />} onClick={() => (inst.canInstall ? inst.install() : setHelp(true))}>Install</Button>
        {dismissible && <button onClick={dismiss} aria-label="Dismiss" className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-card border border-line text-mute inline-flex items-center justify-center"><X size={12} /></button>}
      </div>
      {help && <InstallModal onClose={() => setHelp(false)} />}
    </>
  );
}
