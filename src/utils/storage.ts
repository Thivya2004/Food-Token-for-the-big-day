import {
  AllowedParticipant,
  BlockedScanRecord,
  ServedRecord,
  StaffSettings,
  StudentToken,
} from '../types';

const KEYS = {
  STUDENT_TOKEN: 'mb_grad_student_token_v1',
  PARTICIPANTS: 'mb_grad_participants_v1',
  SERVED: 'mb_grad_served_v1',
  BLOCKED: 'mb_grad_blocked_v1',
  SETTINGS: 'mb_grad_settings_v1',
  STAFF_SESSION: 'mb_grad_staff_logged_in_v1',
} as const;

export const DEFAULT_STAFF_PIN = '1234';
export const DEFAULT_SUCCESS_MESSAGE =
  'Congratulations on graduating! Enjoy your meal.';

export const DEFAULT_SETTINGS: StaffSettings = {
  pin: DEFAULT_STAFF_PIN,
  successMessage: DEFAULT_SUCCESS_MESSAGE,
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function loadStudentToken(): StudentToken | null {
  return safeRead<StudentToken | null>(KEYS.STUDENT_TOKEN, null);
}

export function saveStudentToken(token: StudentToken): void {
  safeWrite(KEYS.STUDENT_TOKEN, token);
}

export function loadParticipants(): AllowedParticipant[] {
  return safeRead<AllowedParticipant[]>(KEYS.PARTICIPANTS, []);
}

export function saveParticipants(list: AllowedParticipant[]): void {
  safeWrite(KEYS.PARTICIPANTS, list);
}

export function loadServedRecords(): ServedRecord[] {
  return safeRead<ServedRecord[]>(KEYS.SERVED, []);
}

export function saveServedRecords(list: ServedRecord[]): void {
  safeWrite(KEYS.SERVED, list);
}

export function loadBlockedRecords(): BlockedScanRecord[] {
  return safeRead<BlockedScanRecord[]>(KEYS.BLOCKED, []);
}

export function saveBlockedRecords(list: BlockedScanRecord[]): void {
  safeWrite(KEYS.BLOCKED, list);
}

export function loadSettings(): StaffSettings {
  const saved = safeRead<Partial<StaffSettings>>(KEYS.SETTINGS, {});
  return {
    pin: typeof saved.pin === 'string' && saved.pin.length >= 4 ? saved.pin : DEFAULT_STAFF_PIN,
    successMessage:
      typeof saved.successMessage === 'string' && saved.successMessage.trim().length > 0
        ? saved.successMessage
        : DEFAULT_SUCCESS_MESSAGE,
  };
}

export function saveSettings(settings: StaffSettings): void {
  safeWrite(KEYS.SETTINGS, settings);
}

export function loadStaffLoggedIn(): boolean {
  try {
    return window.sessionStorage.getItem(KEYS.STAFF_SESSION) === 'true';
  } catch {
    return false;
  }
}

export function saveStaffLoggedIn(loggedIn: boolean): void {
  try {
    if (loggedIn) {
      window.sessionStorage.setItem(KEYS.STAFF_SESSION, 'true');
    } else {
      window.sessionStorage.removeItem(KEYS.STAFF_SESSION);
    }
  } catch {
    // ignore
  }
}

export function normalizePhone(input: string): string {
  return input.replace(/\D/g, '').slice(-10);
}

export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return phone;
}

export function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString([], {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function generateShortId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = 'MB-';
  for (let i = 0; i < 6; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function detectInAppBrowser(): string | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';

  const detectors: Array<{ label: string; pattern: RegExp }> = [
    { label: 'WhatsApp', pattern: /WhatsApp/i },
    { label: 'Instagram', pattern: /Instagram/i },
    { label: 'Facebook', pattern: /FBAN|FBAV|FB_IAB|FBIOS/i },
    { label: 'Messenger', pattern: /Messenger/i },
    { label: 'Snapchat', pattern: /Snapchat/i },
    { label: 'TikTok', pattern: /BytedanceWebview|TikTok|musical_ly/i },
    { label: 'LinkedIn', pattern: /LinkedInApp/i },
    { label: 'LINE', pattern: /\bLine\//i },
    { label: 'WeChat', pattern: /MicroMessenger/i },
    { label: 'Twitter / X', pattern: /Twitter/i },
    { label: 'an in-app browser', pattern: /;\s*wv\)|WebView/i },
  ];

  for (const d of detectors) {
    if (d.pattern.test(ua)) return d.label;
  }
  return null;
}

export function playFeedbackTone(kind: 'success' | 'warning' | 'error'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (kind === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.1);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.34);
    } else if (kind === 'warning') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.setValueAtTime(240, now + 0.14);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.start(now);
      osc.stop(now + 0.4);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.34);
    }

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Ignore audio errors on devices that block AudioContext
  }
}
