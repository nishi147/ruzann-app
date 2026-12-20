import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

export const PWAInstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  const install = async () => {
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 z-40 max-w-xs rounded-2xl bg-slate-900 dark:bg-indigo-950 text-white p-4 shadow-2xl border border-slate-800 flex items-center gap-3">
      <div className="flex-1">
        <p className="text-xs font-bold">Install RUZANN App</p>
        <p className="text-[11px] text-slate-300 mt-0.5">Add to your home screen for a native app experience.</p>
      </div>
      <button
        onClick={install}
        className="px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
      >
        <Download className="w-3.5 h-3.5" /> Install
      </button>
      <button onClick={() => setDismissed(true)} className="text-slate-400 hover:text-white">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
