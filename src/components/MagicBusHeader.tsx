import { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  ChefHat,
  Coffee,
  Copy,
  GraduationCap,
  ScrollText,
  Soup,
  Utensils,
  X,
} from 'lucide-react';
import { copyTextToClipboard, detectInAppBrowser } from '../utils/storage';

interface MagicBusHeaderProps {
  onLogoClick: () => void;
  compact?: boolean;
}

const FLOATING_ICONS = [
  { Icon: GraduationCap, left: '6%', size: 28, duration: '11s', delay: '0s' },
  { Icon: Utensils, left: '16%', size: 22, duration: '13s', delay: '2.2s' },
  { Icon: Award, left: '28%', size: 24, duration: '10s', delay: '4.5s' },
  { Icon: Soup, left: '41%', size: 26, duration: '12.5s', delay: '1.1s' },
  { Icon: ChefHat, left: '56%', size: 24, duration: '11.5s', delay: '3.6s' },
  { Icon: ScrollText, left: '69%', size: 22, duration: '14s', delay: '0.8s' },
  { Icon: Coffee, left: '81%', size: 24, duration: '10.5s', delay: '5.2s' },
  { Icon: GraduationCap, left: '91%', size: 26, duration: '12s', delay: '2.9s' },
  { Icon: Utensils, left: '34%', size: 20, duration: '13.5s', delay: '6.8s' },
  { Icon: Award, left: '74%', size: 22, duration: '11s', delay: '7.4s' },
];

export function MagicBusHeader({ onLogoClick, compact = false }: MagicBusHeaderProps) {
  const [logoError, setLogoError] = useState(false);
  const [warningDismissed, setWarningDismissed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const inAppBrowserName = useMemo(() => detectInAppBrowser(), []);

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(window.location.href);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  return (
    <div className="w-full">
      <header
        className={`relative w-full overflow-hidden mb-hero-gradient text-white shadow-md ${
          compact ? 'pt-5 pb-11' : 'pt-8 pb-14 sm:pt-10 sm:pb-16'
        }`}
      >
        {/* Subtle scrim so white text stays high-contrast across all gradient shifts */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/10 to-black/30 pointer-events-none"
        />

        {/* Floating graduation & food icons rising upwards */}
        <div
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden pointer-events-none"
        >
          {FLOATING_ICONS.map(({ Icon, left, size, duration, delay }, idx) => (
            <div
              key={idx}
              className="mb-float-icon absolute bottom-4 text-amber-100"
              style={
                {
                  left,
                  '--float-duration': duration,
                  '--float-delay': delay,
                } as React.CSSProperties
              }
            >
              <Icon size={size} strokeWidth={1.75} />
            </div>
          ))}
        </div>

        {/* Center Logo + Title + Subtitle */}
        <div className="relative z-10 max-w-4xl mx-auto px-4 flex flex-col items-center text-center">
          <button
            type="button"
            onClick={onLogoClick}
            title="Go to home page"
            className={`group rounded-full bg-white shadow-lg ring-4 ring-amber-300/80 transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white cursor-pointer flex items-center justify-center overflow-hidden ${
              compact ? 'w-20 h-20 mb-2.5 p-1' : 'w-28 h-28 sm:w-32 sm:h-32 mb-4 p-1.5'
            }`}
          >
            {!logoError ? (
              <img
                src="/assets/aistudio/Screenshot_2026-12-30_122605_d12274e8.png"
                alt="Magic Bus — Childhood to Livelihood"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-full h-full object-contain rounded-full"
              />
            ) : (
              <div className="w-full h-full rounded-full bg-amber-400 flex flex-col items-center justify-center text-stone-900">
                <svg viewBox="0 0 80 44" className="w-14 h-8" aria-hidden="true">
                  <rect x="6" y="6" width="60" height="26" rx="4" fill="#D9231A" />
                  <rect x="11" y="10" width="10" height="10" rx="1.5" fill="#FFFFFF" />
                  <rect x="24" y="10" width="10" height="10" rx="1.5" fill="#FFFFFF" />
                  <rect x="37" y="10" width="10" height="10" rx="1.5" fill="#FFFFFF" />
                  <rect x="50" y="10" width="11" height="10" rx="1.5" fill="#FFFFFF" />
                  <rect x="62" y="15" width="12" height="17" rx="3" fill="#D9231A" />
                  <circle cx="22" cy="34" r="6" fill="#18181B" />
                  <circle cx="22" cy="34" r="2.5" fill="#FDCB10" />
                  <circle cx="56" cy="34" r="6" fill="#18181B" />
                  <circle cx="56" cy="34" r="2.5" fill="#FDCB10" />
                </svg>
                <span className="text-[10px] font-extrabold leading-none tracking-tight">
                  Magic Bus
                </span>
              </div>
            )}
          </button>

          <h1
            className={`font-extrabold tracking-tight text-white drop-shadow-sm text-balance leading-tight ${
              compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl md:text-5xl'
            }`}
          >
            Magic Bus Graduation Day
          </h1>
          <p
            className={`mt-1.5 font-medium text-amber-100 drop-shadow-xs ${
              compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
            }`}
          >
            Your food token for the big day
          </p>
        </div>

        {/* Road & Driving Magic Bus at the bottom edge */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-8 pointer-events-none"
        >
          {/* Subtle road base */}
          <div className="absolute bottom-0 left-0 right-0 h-2.5 bg-stone-900/45 border-t border-amber-300/40" />
          <div
            className="absolute bottom-1 left-0 right-0 h-[2px] opacity-60"
            style={{
              backgroundImage:
                'repeating-linear-gradient(90deg, #FDCB10 0px, #FDCB10 18px, transparent 18px, transparent 36px)',
            }}
          />

          {/* Driving SVG Bus */}
          <div className="mb-bus-track absolute bottom-[6px] left-0">
            <svg
              viewBox="0 0 112 52"
              className="mb-bus-body w-[86px] h-[40px] sm:w-[98px] sm:h-[46px] drop-shadow-md"
              fill="none"
            >
              {/* Soft shadow under bus */}
              <ellipse cx="56" cy="48" rx="46" ry="3.2" fill="rgba(0,0,0,0.28)" />
              {/* Main red body */}
              <rect
                x="6"
                y="9"
                width="82"
                height="30"
                rx="5"
                fill="#E2231A"
                stroke="#7F1D1D"
                strokeWidth="1.5"
              />
              {/* Hood / Front nose */}
              <path
                d="M84 18 H98 C102 18 104 21 104 25 V39 H84 V18 Z"
                fill="#E2231A"
                stroke="#7F1D1D"
                strokeWidth="1.5"
              />
              {/* Bumper */}
              <rect x="98" y="34" width="8" height="4.5" rx="2" fill="#18181B" />
              <rect x="4" y="35" width="7" height="3.5" rx="1.5" fill="#18181B" />
              {/* Headlight */}
              <circle cx="102" cy="28" r="2.6" fill="#FDCB10" />
              {/* Yellow roof trim stripe */}
              <rect x="8" y="11" width="78" height="2.8" rx="1.4" fill="#FDCB10" />
              {/* Windows */}
              <rect x="12" y="16" width="12" height="11" rx="2" fill="#FEF9C3" />
              <rect x="28" y="16" width="12" height="11" rx="2" fill="#FEF9C3" />
              <rect x="44" y="16" width="12" height="11" rx="2" fill="#FEF9C3" />
              <rect x="60" y="16" width="12" height="11" rx="2" fill="#FEF9C3" />
              {/* Door */}
              <rect
                x="76"
                y="16"
                width="9"
                height="22"
                rx="1.5"
                fill="#B91C1C"
                stroke="#7F1D1D"
                strokeWidth="1"
              />
              <rect x="78" y="18" width="5" height="10" rx="1" fill="#FEF9C3" />
              {/* Graduation stripe text line */}
              <rect x="12" y="30.5" width="60" height="2.5" rx="1.2" fill="#FDCB10" />
              {/* Front windshield */}
              <path
                d="M87 19 H95 C97 19 99 21 99 24 V26 H87 V19 Z"
                fill="#E0F2FE"
              />
              {/* Back wheel */}
              <g className="mb-wheel">
                <circle cx="28" cy="40" r="8" fill="#18181B" />
                <circle cx="28" cy="40" r="4" fill="#FDCB10" />
                <line x1="28" y1="36" x2="28" y2="44" stroke="#18181B" strokeWidth="1.2" />
              </g>
              {/* Front wheel */}
              <g className="mb-wheel">
                <circle cx="84" cy="40" r="8" fill="#18181B" />
                <circle cx="84" cy="40" r="4" fill="#FDCB10" />
                <line x1="84" y1="36" x2="84" y2="44" stroke="#18181B" strokeWidth="1.2" />
              </g>
            </svg>
          </div>
        </div>
      </header>

      {/* In-app browser warning banner */}
      {inAppBrowserName && !warningDismissed && (
        <div
          role="alert"
          className="bg-amber-50 border-b border-amber-200 text-amber-950"
        >
          <div className="max-w-5xl mx-auto px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm">
              <AlertTriangle
                size={18}
                className="text-amber-600 shrink-0 mt-0.5"
              />
              <p className="leading-snug">
                <strong className="font-semibold">
                  Opened in {inAppBrowserName}.
                </strong>{' '}
                Camera scanning and saving QR images work best in Chrome or
                Safari. Tap the menu and choose <em>Open in Browser</em>, or
                copy this link.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                {copiedLink ? 'Link copied' : 'Copy link'}
              </button>
              <button
                type="button"
                onClick={() => setWarningDismissed(true)}
                aria-label="Dismiss warning"
                className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-amber-800 hover:bg-amber-200/60 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
