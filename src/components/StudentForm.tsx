import { useState, FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Flame,
  Leaf,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { MealType, StudentToken } from '../types';
import { getOrCreateStudentToken } from '../utils/firestoreService';

interface StudentFormProps {
  initialToken: StudentToken | null;
  onTokenReady: (token: StudentToken, alreadyExisted: boolean) => void;
  onBack: () => void;
}

export function StudentForm({
  initialToken,
  onTokenReady,
  onBack,
}: StudentFormProps) {
  const [name, setName] = useState(initialToken?.name ?? '');
  const [phone, setPhone] = useState(initialToken?.phone ?? '');
  const [meal, setMeal] = useState<MealType>(initialToken?.meal ?? 'veg');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePhoneChange = (value: string) => {
    const digitsOnly = value.replace(/\D/g, '').slice(0, 10);
    setPhone(digitsOnly);
    if (error) setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim();
    if (cleanedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const { token, alreadyExisted } = await getOrCreateStudentToken(
        cleanedName,
        phone,
        meal
      );
      onTokenReady(token, alreadyExisted);
    } catch {
      setError(
        'Could not connect right now. Please check your internet connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 min-h-[40px] px-2 -ml-2 rounded-lg text-sm font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 transition-colors cursor-pointer mb-5"
      >
        <ArrowLeft size={16} />
        <span>Back to Who am I</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
        {/* Desktop Helpful Overview Column */}
        <section className="lg:col-span-5 lg:pt-3 space-y-5 order-2 lg:order-1">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight text-balance">
              One token for one student
            </h2>
            <p className="mt-2 text-sm sm:text-base text-stone-600 leading-relaxed">
              Enter your registered name and 10-digit phone number. If you already created a token with that number, we will open your existing ticket instead of creating a duplicate.
            </p>
          </div>

          <div className="space-y-4 pt-2 border-t border-stone-200/80">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck size={18} />
              </div>
              <div>
                <p className="font-semibold text-sm text-stone-900">
                  Single-use QR code
                </p>
                <p className="text-xs sm:text-sm text-stone-600">
                  Works once at the food counter. Cannot be shared or reused.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-stone-200 text-stone-800 flex items-center justify-center shrink-0 mt-0.5">
                <Lock size={18} />
              </div>
              <div>
                <p className="font-semibold text-sm text-stone-900">
                  Expires immediately on scan
                </p>
                <p className="text-xs sm:text-sm text-stone-600">
                  As soon as staff scans your QR code, it turns expired automatically.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-green-100 text-green-800 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 size={18} />
              </div>
              <div>
                <p className="font-semibold text-sm text-stone-900">
                  Live confirmation on your QR page
                </p>
                <p className="text-xs sm:text-sm text-stone-600">
                  Keep your ticket page open — you&apos;ll see a live greeting message the moment staff scans your token.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Form Card */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 shadow-sm p-6 sm:p-8 order-1 lg:order-2">
          <div className="mb-6">
            <h3 className="text-2xl font-extrabold text-stone-900 tracking-tight">
              Generate my food token
            </h3>
            <p className="mt-1 text-sm text-stone-600">
              Use the same name and phone number listed with Magic Bus.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Full Name */}
            <div>
              <label
                htmlFor="student-name"
                className="block text-sm font-semibold text-stone-800 mb-1.5"
              >
                Full name
              </label>
              <input
                id="student-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. Priya Sharma"
                maxLength={80}
                className="w-full h-12 px-4 rounded-xl bg-stone-50 border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-amber-500 focus:ring-3 focus:ring-amber-200 transition-all text-base"
              />
            </div>

            {/* 10-digit Phone Number */}
            <div>
              <label
                htmlFor="student-phone"
                className="block text-sm font-semibold text-stone-800 mb-1.5"
              >
                10-digit phone number
              </label>
              <input
                id="student-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="e.g. 9876543210"
                maxLength={10}
                className="w-full h-12 px-4 rounded-xl bg-stone-50 border border-stone-300 font-mono text-stone-900 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-amber-500 focus:ring-3 focus:ring-amber-200 transition-all text-base tracking-wide"
              />
              <p className="mt-1.5 text-xs text-stone-500 font-mono tabular-nums">
                {phone.length}/10 digits entered · 1 token per phone number
              </p>
            </div>

            {/* Veg / Non-Veg Choice */}
            <div>
              <span className="block text-sm font-semibold text-stone-800 mb-2">
                Meal choice
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMeal('veg')}
                  aria-pressed={meal === 'veg'}
                  className={`flex flex-col items-center justify-center gap-2 p-4 min-h-[96px] rounded-xl border-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-green-200 ${
                    meal === 'veg'
                      ? 'border-green-700 bg-green-50 text-green-900 shadow-xs'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      meal === 'veg'
                        ? 'bg-green-700 text-white'
                        : 'bg-green-50 text-green-700'
                    }`}
                  >
                    <Leaf size={20} />
                  </div>
                  <span className="font-bold text-sm">Veg</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMeal('non-veg')}
                  aria-pressed={meal === 'non-veg'}
                  className={`flex flex-col items-center justify-center gap-2 p-4 min-h-[96px] rounded-xl border-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-red-200 ${
                    meal === 'non-veg'
                      ? 'border-red-700 bg-red-50 text-red-900 shadow-xs'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      meal === 'non-veg'
                        ? 'bg-red-700 text-white'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    <Flame size={20} />
                  </div>
                  <span className="font-bold text-sm">Non-Veg</span>
                </button>
              </div>
            </div>

            {/* Inline Error */}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
              >
                <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-13 px-5 rounded-xl bg-red-600 hover:bg-red-700 active:scale-[0.99] disabled:opacity-70 text-white font-bold text-base shadow-sm flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  <span>Checking &amp; generating token…</span>
                </>
              ) : (
                <>
                  <QrCode size={20} />
                  <span>Generate my QR token</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
