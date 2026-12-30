import { useState, FormEvent } from 'react';
import { ArrowLeft, Delete, Lock, AlertCircle } from 'lucide-react';
import { DEFAULT_STAFF_PIN } from '../utils/storage';

interface StaffLoginProps {
  correctPin: string;
  onSuccess: () => void;
  onBack: () => void;
}

export function StaffLogin({ correctPin, onSuccess, onBack }: StaffLoginProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const verifyPin = (candidate: string) => {
    if (candidate === correctPin) {
      setError(null);
      onSuccess();
    } else {
      setError('Incorrect PIN. Please try again.');
      setShakeKey((k) => k + 1);
      setPin('');
    }
  };

  const handleDigit = (digit: string) => {
    if (pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    if (error) setError(null);
    if (next.length === correctPin.length) {
      setTimeout(() => verifyPin(next), 120);
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    if (error) setError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pin) {
      setError('Enter the staff PIN.');
      return;
    }
    verifyPin(pin);
  };

  return (
    <main className="max-w-sm mx-auto px-4 py-8 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 min-h-[40px] px-2 -ml-2 rounded-lg text-sm font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 transition-colors cursor-pointer mb-4"
      >
        <ArrowLeft size={16} />
        <span>Back to Who am I</span>
      </button>

      <div
        key={shakeKey}
        className={`bg-white rounded-2xl border border-stone-200 shadow-sm p-6 sm:p-7 ${
          error ? 'mb-shake' : ''
        }`}
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mb-3">
            <Lock size={22} />
          </div>
          <h2 className="text-2xl font-extrabold text-stone-900 tracking-tight">
            Staff login
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Enter the staff PIN to open the dashboard.
          </p>
          {correctPin === DEFAULT_STAFF_PIN && (
            <p className="mt-1.5 text-xs text-stone-500">
              Default PIN: <span className="font-mono font-semibold text-stone-700">{DEFAULT_STAFF_PIN}</span>
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* PIN dots + hidden-friendly input */}
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center justify-center gap-3 py-1" aria-hidden="true">
              {Array.from({ length: Math.max(4, correctPin.length) }).map((_, i) => (
                <span
                  key={i}
                  className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${
                    i < pin.length
                      ? 'bg-red-600 border-red-600 scale-110'
                      : 'bg-stone-100 border-stone-300'
                  }`}
                />
              ))}
            </div>

            <input
              type="password"
              inputMode="numeric"
              aria-label="Staff PIN"
              value={pin}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                setPin(val);
                if (error) setError(null);
              }}
              placeholder="Enter PIN"
              className="w-full h-11 px-4 text-center font-mono text-lg tracking-[0.35em] rounded-xl bg-stone-50 border border-stone-200 text-stone-900 placeholder:tracking-normal placeholder:text-sm focus:outline-none focus:bg-white focus:border-red-500 focus:ring-3 focus:ring-red-100"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium"
            >
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Numeric Keypad for quick mobile entry */}
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="h-13 rounded-xl bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-900 font-mono text-xl font-semibold transition-colors cursor-pointer"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPin('');
                setError(null);
              }}
              className="h-13 rounded-xl bg-stone-50 hover:bg-stone-200 text-stone-600 text-xs font-semibold transition-colors cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-13 rounded-xl bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-900 font-mono text-xl font-semibold transition-colors cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Backspace"
              className="h-13 rounded-xl bg-stone-50 hover:bg-stone-200 text-stone-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Delete size={20} />
            </button>
          </div>

          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white font-bold text-base shadow-sm transition-all cursor-pointer mt-2"
          >
            Open dashboard
          </button>
        </form>
      </div>
    </main>
  );
}
