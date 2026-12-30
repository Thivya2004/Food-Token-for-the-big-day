import {
  Ban,
  CheckCircle2,
  Flame,
  Leaf,
  QrCode,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';
import { ScanOutcome } from '../types';
import { formatPhone, formatTime } from '../utils/storage';

interface ScanResultModalProps {
  outcome: ScanOutcome;
  onClose: () => void;
  onAddAndAllow?: (name: string, phone: string) => void;
}

export function ScanResultModal({
  outcome,
  onClose,
  onAddAndAllow,
}: ScanResultModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-result-title"
      onClick={onClose}
    >
      <div
        className="mb-pop-in relative w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden border border-stone-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/15 hover:bg-black/25 text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X size={18} />
        </button>

        {outcome.status === 'approved' && (
          <>
            <div className="bg-green-700 text-white px-6 pt-7 pb-6 text-center">
              <div className="w-16 h-16 mx-auto rounded-full bg-white/15 flex items-center justify-center mb-3">
                <CheckCircle2 size={40} strokeWidth={2.2} />
              </div>
              <h3 id="scan-result-title" className="text-2xl font-extrabold tracking-tight">
                Serve Meal
              </h3>
              <p className="mt-1.5 text-sm text-green-50 font-medium leading-snug">
                {outcome.greeting}
              </p>
            </div>

            <div className="p-6 text-center">
              <p className="text-xs font-medium text-stone-500">Student</p>
              <p className="mt-0.5 text-xl font-extrabold text-stone-900">
                {outcome.name}
              </p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-stone-600 tabular-nums">
                {formatPhone(outcome.phone)}
              </p>

              <div
                className={`mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl border-2 text-lg font-extrabold ${
                  outcome.meal === 'veg'
                    ? 'bg-green-50 border-green-700 text-green-900'
                    : 'bg-red-50 border-red-700 text-red-900'
                }`}
              >
                {outcome.meal === 'veg' ? <Leaf size={22} /> : <Flame size={22} />}
                <span>{outcome.meal === 'veg' ? 'VEG' : 'NON-VEG'}</span>
              </div>

              <p className="mt-3 text-xs text-stone-600 leading-snug">
                Token is now <strong>expired</strong> and message sent to student&apos;s QR page.
              </p>
              <p className="mt-1 text-xs text-stone-500 font-mono tabular-nums">
                Served at {formatTime(outcome.servedAt)}
              </p>

              <button
                type="button"
                onClick={onClose}
                className="mt-5 w-full h-12 rounded-xl bg-green-700 hover:bg-green-800 text-white font-bold text-base transition-colors cursor-pointer"
              >
                Scan next
              </button>
            </div>
          </>
        )}

        {outcome.status === 'repeat' && (
          <>
            <div className="bg-amber-600 text-white px-6 pt-7 pb-6 text-center">
              <div className="w-16 h-16 mx-auto rounded-full bg-white/15 flex items-center justify-center mb-3">
                <Ban size={40} strokeWidth={2.2} />
              </div>
              <h3 id="scan-result-title" className="text-2xl font-extrabold tracking-tight">
                Token Expired
              </h3>
              <p className="mt-1.5 text-sm text-amber-50 font-medium">
                Already served. Do not serve again.
              </p>
            </div>

            <div className="p-6 text-center">
              <p className="text-xl font-extrabold text-stone-900">
                {outcome.name}
              </p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-stone-600 tabular-nums">
                {formatPhone(outcome.phone)}
              </p>

              <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-sm">
                <p className="font-semibold">
                  Meal served: {outcome.meal === 'veg' ? 'Veg' : 'Non-Veg'}
                </p>
                <p className="mt-0.5 font-mono text-xs text-amber-800 tabular-nums">
                  First scanned at {formatTime(outcome.originalServedAt)}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="mt-5 w-full h-12 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-base transition-colors cursor-pointer"
              >
                Close &amp; scan next
              </button>
            </div>
          </>
        )}

        {outcome.status === 'unlisted' && (
          <>
            <div className="bg-red-700 text-white px-6 pt-7 pb-6 text-center">
              <div className="w-16 h-16 mx-auto rounded-full bg-white/15 flex items-center justify-center mb-3">
                <ShieldAlert size={40} strokeWidth={2.2} />
              </div>
              <h3 id="scan-result-title" className="text-2xl font-extrabold tracking-tight">
                Not Listed
              </h3>
              <p className="mt-1.5 text-sm text-red-50 font-medium">
                Do not serve. Phone number is not on the allowed participants list.
              </p>
            </div>

            <div className="p-6 text-center">
              <p className="text-xl font-extrabold text-stone-900">
                {outcome.name}
              </p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-stone-600 tabular-nums">
                {formatPhone(outcome.phone)}
              </p>
              <p className="mt-2 text-xs text-stone-500">
                Meal requested: {outcome.meal === 'veg' ? 'Veg' : 'Non-Veg'}
              </p>

              <div className="mt-5 space-y-2.5">
                {onAddAndAllow && (
                  <button
                    type="button"
                    onClick={() => onAddAndAllow(outcome.name, outcome.phone)}
                    className="w-full h-11 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <UserPlus size={16} />
                    <span>Add to allowed list</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full h-12 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-base transition-colors cursor-pointer"
                >
                  Close &amp; scan next
                </button>
              </div>
            </div>
          </>
        )}

        {outcome.status === 'invalid' && (
          <>
            <div className="bg-stone-800 text-white px-6 pt-7 pb-6 text-center">
              <div className="w-16 h-16 mx-auto rounded-full bg-white/15 flex items-center justify-center mb-3">
                <QrCode size={36} />
              </div>
              <h3 id="scan-result-title" className="text-2xl font-extrabold tracking-tight">
                Invalid QR Code
              </h3>
              <p className="mt-1.5 text-sm text-stone-200 font-medium">
                This code is not a Magic Bus Graduation Day food token.
              </p>
            </div>

            <div className="p-6 text-center">
              <p className="text-sm text-stone-600">
                Ask the student to open their food token generated on this website and try again.
              </p>

              <button
                type="button"
                onClick={onClose}
                className="mt-5 w-full h-12 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-base transition-colors cursor-pointer"
              >
                Close &amp; scan next
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
