import { useEffect, useState } from 'react';

type DeferredInstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

export function InstallPrompt() {
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) {
      setInstalled(true);
      return;
    }
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setDismissed(sessionStorage.getItem('visara-install-dismissed') === '1');

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as DeferredInstallPrompt);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed || dismissed) return null;

  const install = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstalled(true);
    setInstallPrompt(null);
  };

  return (
    <aside className="sticky top-0 z-[100] w-full border-b border-blue-300/20 bg-[#071936] px-3 py-3 text-white shadow-xl">
      <div className="mx-auto flex max-w-5xl items-center gap-3">
        <img src="/visara-logo.png" alt="VISARA" className="h-12 w-12 shrink-0 rounded-xl border border-white/15 object-cover" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Install VISARA on your phone</p>
          <p className="text-xs leading-5 text-blue-100/80">
            {installPrompt
              ? 'Add VISARA to your home screen for a full-screen app experience.'
              : ios
                ? 'Tap Share, then “Add to Home Screen”.'
                : 'Open your browser menu and choose “Install app” or “Add to Home screen”.'}
          </p>
        </div>
        {installPrompt ? (
          <button onClick={install} className="shrink-0 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold shadow-lg">
            Install
          </button>
        ) : (
          <span className="shrink-0 rounded-xl border border-blue-300/40 px-3 py-2 text-xs font-semibold">
            {ios ? 'Share → Add' : 'Menu → Install'}
          </span>
        )}
        <button
          onClick={() => {
            sessionStorage.setItem('visara-install-dismissed', '1');
            setDismissed(true);
          }}
          aria-label="Dismiss install banner"
          className="ml-1 self-start px-1 text-xl leading-5 text-blue-100/70"
        >
          ×
        </button>
      </div>
    </aside>
  );
}
