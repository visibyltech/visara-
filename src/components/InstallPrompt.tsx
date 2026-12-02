import { useEffect, useState } from 'react';

type DeferredInstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

const DISMISSED_KEY = 'visara-install-prompt-dismissed';

export function InstallPrompt() {
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPrompt | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone || localStorage.getItem(DISMISSED_KEY) === '1') return;

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as DeferredInstallPrompt);
      setVisible(true);
    };
    const onInstalled = () => {
      setVisible(false);
      setInstallPrompt(null);
      localStorage.setItem(DISMISSED_KEY, '1');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!visible || !installPrompt) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, '1');
    setVisible(false);
    setInstallPrompt(null);
  };

  const install = async () => {
    const prompt = installPrompt;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') {
      localStorage.setItem(DISMISSED_KEY, '1');
    }
    setVisible(false);
    setInstallPrompt(null);
  };

  return (
    <div role="dialog" aria-label="Install VISARA" className="fixed top-3 left-3 right-3 z-[100] mx-auto max-w-xl rounded-2xl border border-blue-300/30 bg-[#071936] p-3 text-white shadow-2xl">
      <div className="flex items-center gap-3">
        <img src="/visara-logo.png" alt="VISARA" className="h-12 w-12 shrink-0 rounded-xl border border-white/15 object-cover" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Install VISARA</p>
          <p className="text-xs leading-5 text-blue-100/80">Add your personal AI assistant to your phone.</p>
        </div>
        <button onClick={install} className="shrink-0 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold">Install</button>
        <button onClick={dismiss} aria-label="Dismiss install prompt" className="px-2 text-xl text-blue-100/80">×</button>
      </div>
    </div>
  );
}
