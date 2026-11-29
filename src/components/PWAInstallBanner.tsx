import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share2,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';
import { isEmbeddedIframe } from '../lib/firebase.ts';

interface PWAInstallButtonProps {
  appKind: 'main' | 'partner' | 'admin';
  label?: string;
  compact?: boolean;
}

const APP_META = {
  main: {
    title: 'Smart Solar Solution',
    path: '/',
    icon: '/pwa-192x192.png',
    subtitle: 'Customer booking & tracking app',
  },
  partner: {
    title: 'Smart Solar Partner',
    path: '/partner',
    icon: '/partner-192x192.png',
    subtitle: 'Technician field jobs, GPS & visit proof app',
  },
  admin: {
    title: 'Smart Solar Admin',
    path: '/admin',
    icon: '/admin-192x192.png',
    subtitle: 'UTR verification & partner dispatch app',
  },
};

function matchesCurrentRoute(appKind: 'main' | 'partner' | 'admin'): boolean {
  if (typeof window === 'undefined') return true;
  const pathname = window.location.pathname;
  if (appKind === 'partner') return pathname.startsWith('/partner');
  if (appKind === 'admin') return pathname.startsWith('/admin');
  return !pathname.startsWith('/partner') && !pathname.startsWith('/admin');
}

export function PWAInstallButton({
  appKind,
  label,
  compact = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const meta = APP_META[appKind];
  const inIframe = isEmbeddedIframe();
  const onMatchingRoute = matchesCurrentRoute(appKind);

  // If this specific app route is already running as an installed standalone PWA, hide its install button.
  if (isInstalled && onMatchingRoute) {
    return null;
  }

  const buttonText = label || `Install ${meta.title.replace('Smart ', '')}`;
  const fullShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${meta.path}`
      : meta.path;
  const browserLaunchUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${meta.path}?install=1`
      : `${meta.path}?install=1`;

  const handleInstallClick = async () => {
    // Only invoke the native browser install prompt when on the exact app's route and outside an iframe,
    // so Chrome binds the Home Screen icon to the dedicated Partner or Admin manifest.
    if (onMatchingRoute && !inIframe && isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(fullShareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className={
          compact
            ? 'min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors'
            : 'min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors'
        }
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        <span>{buttonText}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Install ${meta.title}`}
        >
          <div className="bg-white w-full sm:max-w-md sm:rounded-2xl rounded-t-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={meta.icon}
                  alt={meta.title}
                  className="w-12 h-12 rounded-xl border border-slate-200 shrink-0"
                />
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Download {meta.title}
                  </h3>
                  <p className="text-xs text-slate-600">{meta.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {(inIframe || !onMatchingRoute) && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2.5">
                <p className="text-xs sm:text-sm font-semibold text-amber-950">
                  {inIframe
                    ? 'Open in Chrome / Safari to install on your phone:'
                    : `Open the dedicated ${meta.title} route to install its separate Home Screen icon:`}
                </p>
                <a
                  href={browserLaunchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Smartphone className="w-4 h-4" aria-hidden="true" />
                  <span>Open {meta.title} in Browser Tab</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            )}

            {onMatchingRoute && !inIframe && isInstallable && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await install();
                  if (ok) setShowGuide(false);
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Tap to Install {meta.title} Now</span>
              </button>
            )}

            {isIOS ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-700 space-y-2">
                <p className="font-semibold text-slate-900">
                  On iPhone / iPad (Safari):
                </p>
                <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm">
                  <li>
                    Open{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {meta.path}
                    </span>{' '}
                    in Safari (not preview frame).
                  </li>
                  <li>
                    Tap the <strong>Share</strong> icon in Safari&apos;s bottom bar.
                  </li>
                  <li>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-700 space-y-2">
                <p className="font-semibold text-slate-900">
                  On Android Phone (Chrome):
                </p>
                <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm">
                  <li>
                    Open{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {meta.path}
                    </span>{' '}
                    directly in Chrome using the button above.
                  </li>
                  <li>
                    Tap <strong>Install app</strong> when prompted, or open{' '}
                    <strong>⋮ Menu → Install app / Add to Home screen</strong>.
                  </li>
                </ol>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600">
                Direct App Link (share with team / open on phone):
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={fullShareUrl}
                  aria-label="Direct install link"
                  className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs text-slate-800"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Download ${meta.title} on your phone: ${browserLaunchUrl}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Send Download Link via WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function RouteInstallStrip({
  appKind,
}: {
  appKind: 'partner' | 'admin';
}) {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showFallbackGuide, setShowFallbackGuide] = useState(false);

  const meta = APP_META[appKind];
  const inIframe = isEmbeddedIframe();

  const wantsInstallFromUrl =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('install') === '1';

  useEffect(() => {
    setDismissed(false);
    setShowFallbackGuide(false);
  }, [appKind]);

  if (isInstalled || dismissed) {
    return null;
  }

  // Show strip automatically when opened with ?install=1 or when native prompt is ready on this standalone route
  if (!wantsInstallFromUrl && !isInstallable) {
    return null;
  }

  return (
    <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
      <div className="flex items-center gap-3 min-w-0">
        <img
          src={meta.icon}
          alt={meta.title}
          className="w-11 h-11 rounded-xl border border-slate-700 shrink-0"
        />
        <div className="min-w-0">
          <p className="text-sm font-bold text-white">
            Install {meta.title} on Home Screen
          </p>
          <p className="text-xs text-slate-300">
            {inIframe
              ? 'Open this tab directly in Chrome or Safari to download onto your phone.'
              : isInstallable
                ? 'Ready to install with dedicated phone icon & offline access.'
                : 'Tap Chrome ⋮ Menu → Install app, or Safari Share → Add to Home Screen.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {inIframe ? (
          <a
            href={`${meta.path}?install=1`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Browser Tab</span>
          </a>
        ) : isInstallable ? (
          <button
            type="button"
            onClick={async () => {
              const ok = await install();
              if (!ok) setShowFallbackGuide(true);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Install Now</span>
          </button>
        ) : (
          <PWAInstallButton appKind={appKind} label="How to Install" compact />
        )}

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss install banner"
          className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-slate-800 text-slate-400 flex items-center justify-center"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {showFallbackGuide && (
        <p className="text-xs text-amber-300 sm:hidden">
          Use Chrome ⋮ Menu → Install app if the browser prompt was dismissed.
        </p>
      )}
    </div>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2 text-xs font-semibold text-white"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
      <span>Offline Mode — Cached app views available</span>
    </div>
  );
}
