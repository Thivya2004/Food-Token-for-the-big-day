import { ArrowRight, GraduationCap, ShieldCheck, Ticket } from 'lucide-react';
import { StudentToken } from '../types';

interface RoleSelectorProps {
  onSelectStudent: () => void;
  onSelectStaff: () => void;
  existingToken: StudentToken | null;
  onViewExistingToken: () => void;
}

export function RoleSelector({
  onSelectStudent,
  onSelectStaff,
  existingToken,
  onViewExistingToken,
}: RoleSelectorProps) {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-stone-900 text-balance">
          Who am I?
        </h2>
        <p className="mt-2.5 text-stone-600 text-base sm:text-lg">
          Works on both mobile phones and desktop computers. Choose your role to continue.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-7 items-stretch">
        {/* Student Option */}
        <button
          type="button"
          onClick={onSelectStudent}
          className="group relative flex flex-col justify-between text-left p-7 sm:p-9 rounded-2xl bg-white border border-stone-200 shadow-sm hover:shadow-md hover:border-amber-400 transition-all duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 cursor-pointer"
        >
          <div>
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-5 group-hover:bg-amber-400 group-hover:text-stone-900 transition-colors">
              <GraduationCap size={28} strokeWidth={2} />
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-stone-900">
              I am a student
            </h3>
            <p className="mt-2 text-sm sm:text-base text-stone-600 leading-relaxed">
              Enter your name, 10-digit phone number, and meal choice to get your single-use QR food token. One token per person; expires once scanned.
            </p>
          </div>
          <div className="mt-7 pt-4 border-t border-stone-100 flex items-center justify-between text-sm font-bold text-amber-700 group-hover:text-stone-900">
            <span>Get my food token</span>
            <ArrowRight
              size={18}
              className="transition-transform group-hover:translate-x-1"
            />
          </div>
        </button>

        {/* Staff Option */}
        <button
          type="button"
          onClick={onSelectStaff}
          className="group relative flex flex-col justify-between text-left p-7 sm:p-9 rounded-2xl bg-white border border-stone-200 shadow-sm hover:shadow-md hover:border-red-400 transition-all duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200 cursor-pointer"
        >
          <div>
            <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mb-5 group-hover:bg-red-600 group-hover:text-white transition-colors">
              <ShieldCheck size={28} strokeWidth={2} />
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-stone-900">
              I am staff
            </h3>
            <p className="mt-2 text-sm sm:text-base text-stone-600 leading-relaxed">
              Sign in with the staff PIN to scan QR tokens, expire used tickets, send live messages to students, and export reports.
            </p>
          </div>
          <div className="mt-7 pt-4 border-t border-stone-100 flex items-center justify-between text-sm font-bold text-red-700 group-hover:text-red-800">
            <span>Open staff login</span>
            <ArrowRight
              size={18}
              className="transition-transform group-hover:translate-x-1"
            />
          </div>
        </button>
      </div>

      {/* Saved student token shortcut if already created on this device */}
      {existingToken && (
        <div className="mt-7 flex justify-center">
          <button
            type="button"
            onClick={onViewExistingToken}
            className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
              existingToken.status === 'expired'
                ? 'bg-stone-100 border-stone-300 text-stone-700 hover:bg-stone-200'
                : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
            }`}
          >
            <Ticket size={16} />
            <span>
              View token for <strong>{existingToken.name}</strong>
              {existingToken.status === 'expired' ? ' (Used / Expired)' : ''}
            </span>
          </button>
        </div>
      )}

      {/* Quiet 3-step guide */}
      <div className="mt-12 pt-8 border-t border-stone-200/80 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center sm:text-left">
        <div>
          <p className="font-mono text-xs font-semibold text-stone-500">01</p>
          <p className="mt-1 font-semibold text-stone-900">One token per person</p>
          <p className="mt-0.5 text-sm text-stone-600">
            Each 10-digit phone number can generate strictly one QR food token.
          </p>
        </div>
        <div>
          <p className="font-mono text-xs font-semibold text-stone-500">02</p>
          <p className="mt-1 font-semibold text-stone-900">Scan &amp; expire</p>
          <p className="mt-0.5 text-sm text-stone-600">
            Show your ticket at the counter. Once scanned by staff, it expires permanently.
          </p>
        </div>
        <div>
          <p className="font-mono text-xs font-semibold text-stone-500">03</p>
          <p className="mt-1 font-semibold text-stone-900">Instant message</p>
          <p className="mt-0.5 text-sm text-stone-600">
            Your QR page immediately updates with a confirmation greeting from staff.
          </p>
        </div>
      </div>
    </main>
  );
}
