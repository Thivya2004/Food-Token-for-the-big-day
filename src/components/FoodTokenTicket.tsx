import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  Info,
  Leaf,
  Sun,
} from 'lucide-react';
import { StudentToken } from '../types';
import {
  DEFAULT_SUCCESS_MESSAGE,
  formatDateTime,
  formatPhone,
  formatTime,
  playFeedbackTone,
} from '../utils/storage';
import { buildQrString, downloadTokenTicketImage } from '../utils/qr';
import { subscribeToStudentToken } from '../utils/firestoreService';

interface FoodTokenTicketProps {
  token: StudentToken;
  alreadyExistedNotice?: boolean;
  onTokenUpdate: (updated: StudentToken) => void;
  onSwitchPhone: () => void;
  onHome: () => void;
}

export function FoodTokenTicket({
  token: initialToken,
  alreadyExistedNotice = false,
  onTokenUpdate,
  onSwitchPhone,
  onHome,
}: FoodTokenTicketProps) {
  const [liveToken, setLiveToken] = useState<StudentToken>(initialToken);
  const [justScanned, setJustScanned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const prevStatusRef = useRef(initialToken.status);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Sync if parent passes a different token
  useEffect(() => {
    setLiveToken(initialToken);
    prevStatusRef.current = initialToken.status;
  }, [initialToken.phone, initialToken.id]);

  // Real-time listener: instant message & expiry when staff scans this token
  useEffect(() => {
    const unsubscribe = subscribeToStudentToken(
      initialToken.phone,
      (updated) => {
        if (!updated) return;
        const transitionedToExpired =
          prevStatusRef.current === 'active' && updated.status === 'expired';
        prevStatusRef.current = updated.status;
        setLiveToken(updated);
        onTokenUpdate(updated);

        if (transitionedToExpired) {
          setJustScanned(true);
          playFeedbackTone('success');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      },
      () => {
        // Keep current token visible if network drops momentarily
      }
    );
    return unsubscribe;
  }, [initialToken.phone, onTokenUpdate]);

  const isVeg = liveToken.meal === 'veg';
  const isExpired = liveToken.status === 'expired';
  const staffMessage = liveToken.scannedMessage || DEFAULT_SUCCESS_MESSAGE;

  useEffect(() => {
    if (!canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, buildQrString(liveToken), {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: isExpired ? '#A8A29E' : '#18181B',
        light: '#FFFFFF',
      },
    }).catch(() => {});
  }, [liveToken, isExpired]);

  const handleDownload = async () => {
    if (isExpired) return;
    setSaving(true);
    try {
      await downloadTokenTicketImage(liveToken);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-10">
      <div className="flex items-center justify-between mb-5">
        <button
          type="button"
          onClick={onHome}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-2 -ml-2 rounded-lg text-sm font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={onSwitchPhone}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-sm font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 transition-colors cursor-pointer"
        >
          <span>Check another phone</span>
        </button>
      </div>

      {/* Already-existed notice when student re-entered an existing phone number */}
      {alreadyExistedNotice && !justScanned && (
        <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-sm">
          <Info size={18} className="shrink-0 mt-0.5 text-amber-700" />
          <p>
            {isExpired
              ? 'One token per person: this phone number already used its food token and it is now expired.'
              : 'One token per person: showing the existing QR food token already created for this phone number.'}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
        {/* LEFT COLUMN (Desktop) / TOP (Mobile): Live Message & Actions */}
        <section className="lg:col-span-6 space-y-5 order-1">
          {isExpired ? (
            /* CELEBRATORY LIVE MESSAGE FROM STAFF WHEN SCANNED */
            <div
              role="status"
              aria-live="polite"
              className={`rounded-3xl bg-green-700 text-white p-6 sm:p-8 shadow-lg ${
                justScanned ? 'mb-pop-in' : ''
              }`}
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={28} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-green-100">
                    Token scanned &amp; expired
                  </p>
                  <h2 className="text-2xl font-extrabold tracking-tight leading-tight">
                    Message from Magic Bus Staff
                  </h2>
                </div>
              </div>

              <div className="rounded-2xl bg-white text-stone-900 p-5 shadow-xs">
                <p className="text-lg sm:text-xl font-bold leading-snug">
                  “{staffMessage}”
                </p>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-white/10 p-3">
                  <p className="text-xs text-green-100">Meal served</p>
                  <p className="mt-0.5 font-extrabold text-white">
                    {isVeg ? 'Veg' : 'Non-Veg'}
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <p className="text-xs text-green-100">Scanned at</p>
                  <p className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                    {liveToken.scannedAt
                      ? formatTime(liveToken.scannedAt)
                      : 'Just now'}
                  </p>
                </div>
              </div>

              <p className="mt-4 text-xs text-green-100/90 leading-relaxed">
                This food token has been redeemed and is now permanently expired. It cannot be scanned again.
                {liveToken.scannedAt
                  ? ` (${formatDateTime(liveToken.scannedAt)})`
                  : ''}
              </p>
            </div>
          ) : (
            /* ACTIVE STATE INSTRUCTIONS & LIVE LISTENER NOTICE */
            <div className="rounded-3xl bg-white border border-stone-200 p-6 sm:p-8 shadow-xs space-y-4">
              <div className="flex items-center gap-2.5 text-amber-800 text-sm font-semibold">
                <Clock size={18} className="text-amber-600 shrink-0" />
                <span>Waiting for counter scan</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight text-balance">
                Your token is ready to scan
              </h2>

              <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
                Show your QR code at the food counter. Keep this page open — as soon as staff scans it, a confirmation message will appear right here and this token will expire automatically.
              </p>

              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={saving}
                  className="w-full h-13 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-stone-950 font-extrabold text-base shadow-sm flex items-center justify-center gap-2 transition-all disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-200 cursor-pointer"
                >
                  {savedNotice ? <Check size={20} /> : <Download size={20} />}
                  <span>
                    {savedNotice
                      ? 'QR ticket saved!'
                      : saving
                      ? 'Preparing image…'
                      : 'Save QR image'}
                  </span>
                </button>

                <p className="inline-flex items-center gap-1.5 text-xs text-stone-500">
                  <Sun size={14} className="text-amber-500 shrink-0" />
                  <span>Turn up screen brightness for faster scanning. One token per person.</span>
                </p>
              </div>
            </div>
          )}

          {/* Secondary button when expired */}
          {isExpired && (
            <button
              type="button"
              onClick={onHome}
              className="w-full h-12 px-5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              Return to home page
            </button>
          )}
        </section>

        {/* RIGHT COLUMN (Desktop) / BOTTOM (Mobile): Perforated Meal Ticket */}
        <div className="lg:col-span-6 flex justify-center order-2">
          <article className="relative w-full max-w-sm bg-white rounded-3xl border border-stone-200 shadow-lg overflow-visible">
            {/* Top band */}
            <div className="rounded-t-3xl overflow-hidden">
              <div
                className={`px-6 py-4 text-white flex items-center justify-between ${
                  isExpired
                    ? 'bg-stone-700'
                    : 'bg-gradient-to-r from-red-700 via-red-600 to-amber-600'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-white/85">
                    Magic Bus Graduation Day
                  </p>
                  <h3 className="text-lg font-extrabold tracking-tight">
                    {isExpired ? 'Expired Token' : 'Food Token'}
                  </h3>
                </div>
                <span className="font-mono text-xs font-semibold text-white/95 bg-black/20 px-2.5 py-1 rounded-md">
                  {liveToken.id}
                </span>
              </div>
              <div className={`h-1.5 ${isExpired ? 'bg-stone-400' : 'bg-amber-400'}`} />
            </div>

            {/* Student details */}
            <div className="px-6 pt-6 pb-5 text-center">
              <p className="text-xs font-medium text-stone-500">Student</p>
              <h4 className="mt-0.5 text-2xl font-extrabold text-stone-900 break-words">
                {liveToken.name}
              </h4>
              <p className="mt-1 font-mono text-base font-semibold text-stone-700 tabular-nums">
                {formatPhone(liveToken.phone)}
              </p>

              <div className="mt-4 flex justify-center">
                <div
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 font-extrabold text-sm ${
                    isExpired
                      ? 'bg-stone-100 border-stone-300 text-stone-600'
                      : isVeg
                      ? 'bg-green-50 border-green-700 text-green-900'
                      : 'bg-red-50 border-red-700 text-red-900'
                  }`}
                >
                  {isVeg ? <Leaf size={17} /> : <Flame size={17} />}
                  <span>
                    {isVeg ? 'VEG MEAL' : 'NON-VEG MEAL'}
                    {isExpired ? ' · USED' : ''}
                  </span>
                </div>
              </div>
            </div>

            {/* Perforated tear divider */}
            <div className="relative flex items-center px-6 py-1">
              <span className="ticket-notch-left" aria-hidden="true" />
              <div className="w-full border-t-2 border-dashed border-stone-200" />
              <span className="ticket-notch-right" aria-hidden="true" />
            </div>

            {/* QR Code section with Expired overlay stamp */}
            <div className="px-6 pt-5 pb-6 flex flex-col items-center text-center">
              <div className="relative p-3 bg-white rounded-2xl border border-stone-200 shadow-xs">
                <canvas
                  ref={canvasRef}
                  aria-label={`QR code food token for ${liveToken.name}${
                    isExpired ? ' (expired)' : ''
                  }`}
                  className={`block w-[220px] h-[220px] sm:w-[236px] sm:h-[236px] transition-opacity ${
                    isExpired ? 'opacity-25' : 'opacity-100'
                  }`}
                />
                {isExpired && (
                  <div className="absolute inset-0 flex items-center justify-center p-3">
                    <div className="rotate-[-12deg] px-5 py-2 rounded-xl border-4 border-red-700 bg-white/95 text-red-700 shadow-md flex items-center gap-2">
                      <Ban size={22} strokeWidth={2.5} />
                      <span className="text-xl font-black tracking-wider">
                        EXPIRED
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <p className="mt-3 text-sm font-medium text-stone-600">
                {isExpired
                  ? 'Already scanned · Single use only'
                  : 'Single-use ticket · Valid for one meal'}
              </p>
            </div>
          </article>
        </div>
      </div>
    </main>
  );
}
