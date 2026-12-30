export type MealType = 'veg' | 'non-veg';

export type TokenStatus = 'active' | 'expired';

export type AppView =
  | 'home'
  | 'student'
  | 'token'
  | 'staff-login'
  | 'staff-dashboard';

export type DashboardTab =
  | 'scanner'
  | 'participants'
  | 'served'
  | 'report'
  | 'settings';

export interface StudentToken {
  id: string;
  name: string;
  phone: string; // 10-digit normalized
  meal: MealType;
  status: TokenStatus;
  createdAt: string; // ISO string
  scannedAt?: string; // ISO string when expired/served
  scannedMessage?: string; // Greeting message pushed by staff
  scannedMethod?: 'camera' | 'photo' | 'manual';
}

export interface AllowedParticipant {
  id: string;
  name: string;
  phone: string; // 10-digit normalized
  addedAt: string;
}

export interface ServedRecord {
  id: string;
  tokenId: string;
  name: string;
  phone: string;
  meal: MealType;
  servedAt: string; // ISO string
  method: 'camera' | 'photo' | 'manual';
}

export interface BlockedScanRecord {
  id: string;
  name: string;
  phone: string;
  meal?: MealType;
  reason: 'repeat' | 'unlisted' | 'invalid';
  attemptedAt: string; // ISO string
  originalServedAt?: string;
}

export interface StaffSettings {
  pin: string;
  successMessage: string;
}

export interface QrTokenPayload {
  app: 'MAGIC_BUS_GRAD';
  v: 1;
  id: string;
  name: string;
  phone: string;
  meal: MealType;
  ts: string;
}

export type ScanOutcome =
  | {
      status: 'approved';
      name: string;
      phone: string;
      meal: MealType;
      greeting: string;
      servedAt: string;
      recordId: string;
    }
  | {
      status: 'repeat';
      name: string;
      phone: string;
      meal: MealType;
      originalServedAt: string;
    }
  | {
      status: 'unlisted';
      name: string;
      phone: string;
      meal: MealType;
    }
  | {
      status: 'invalid';
      rawText: string;
    };
