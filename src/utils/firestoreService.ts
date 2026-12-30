import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AllowedParticipant,
  BlockedScanRecord,
  MealType,
  StaffSettings,
  StudentToken,
} from '../types';
import {
  DEFAULT_STAFF_PIN,
  DEFAULT_SUCCESS_MESSAGE,
  generateShortId,
} from './storage';

const TOKENS_COL = 'tokens';
const PARTICIPANTS_COL = 'participants';
const BLOCKED_COL = 'blockedScans';
const SETTINGS_COL = 'settings';
const EVENT_SETTINGS_ID = 'event';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function mapDocToToken(data: Record<string, unknown>, id: string): StudentToken {
  return {
    id: typeof data.id === 'string' ? data.id : id,
    name: typeof data.name === 'string' ? data.name : '',
    phone: typeof data.phone === 'string' ? data.phone : id,
    meal: data.meal === 'non-veg' ? 'non-veg' : 'veg',
    status: data.status === 'expired' ? 'expired' : 'active',
    createdAt: toIsoString(data.createdAt),
    scannedAt: data.scannedAt ? toIsoString(data.scannedAt) : undefined,
    scannedMessage:
      typeof data.scannedMessage === 'string' ? data.scannedMessage : undefined,
    scannedMethod:
      data.scannedMethod === 'camera' ||
      data.scannedMethod === 'photo' ||
      data.scannedMethod === 'manual'
        ? data.scannedMethod
        : undefined,
  };
}

/**
 * Strictly enforces ONE token per 10-digit phone number.
 * If a token already exists (active OR expired), returns it without creating a duplicate.
 */
export async function getOrCreateStudentToken(
  name: string,
  phone: string,
  meal: MealType
): Promise<{ token: StudentToken; alreadyExisted: boolean }> {
  const cleanName = name.trim().slice(0, 80);
  const path = `${TOKENS_COL}/${phone}`;
  const tokenRef = doc(db, TOKENS_COL, phone);

  try {
    const existingSnap = await getDoc(tokenRef);
    if (existingSnap.exists()) {
      return {
        token: mapDocToToken(
          existingSnap.data() as Record<string, unknown>,
          existingSnap.id
        ),
        alreadyExisted: true,
      };
    }

    const shortId = generateShortId();
    await setDoc(tokenRef, {
      id: shortId,
      name: cleanName,
      phone,
      meal,
      status: 'active',
      createdAt: serverTimestamp(),
    });

    const createdSnap = await getDoc(tokenRef);
    if (createdSnap.exists()) {
      return {
        token: mapDocToToken(
          createdSnap.data() as Record<string, unknown>,
          createdSnap.id
        ),
        alreadyExisted: false,
      };
    }

    return {
      token: {
        id: shortId,
        name: cleanName,
        phone,
        meal,
        status: 'active',
        createdAt: new Date().toISOString(),
      },
      alreadyExisted: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Real-time listener for a single student's QR ticket page.
 * Pushes instant expiration + staff message the moment their token is scanned.
 */
export function subscribeToStudentToken(
  phone: string,
  onData: (token: StudentToken | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `${TOKENS_COL}/${phone}`;
  const tokenRef = doc(db, TOKENS_COL, phone);
  return onSnapshot(
    tokenRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(mapDocToToken(snapshot.data() as Record<string, unknown>, snapshot.id));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

/**
 * Staff scanner live subscription to all tokens (bounded for quota safety).
 */
export function subscribeToAllTokens(
  onData: (tokens: StudentToken[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, TOKENS_COL), limit(500));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        mapDocToToken(d.data() as Record<string, unknown>, d.id)
      );
      list.sort((a, b) => {
        const tA = new Date(a.scannedAt || a.createdAt).getTime();
        const tB = new Date(b.scannedAt || b.createdAt).getTime();
        return tB - tA;
      });
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, TOKENS_COL);
      }
    }
  );
}

/**
 * Marks a token as expired and sends the staff greeting message live to the student's QR page.
 * If the student has not yet created a token (e.g. manual counter check-in), creates it as active
 * then immediately expires it so they cannot later claim a second meal.
 */
export async function redeemAndExpireToken(params: {
  phone: string;
  name: string;
  meal: MealType;
  tokenId?: string;
  method: 'camera' | 'photo' | 'manual';
  message: string;
}): Promise<
  | { status: 'approved'; token: StudentToken }
  | { status: 'repeat'; token: StudentToken }
> {
  const { phone, name, meal, tokenId, method, message } = params;
  const cleanMessage = (message.trim() || DEFAULT_SUCCESS_MESSAGE).slice(0, 200);
  const tokenRef = doc(db, TOKENS_COL, phone);
  const path = `${TOKENS_COL}/${phone}`;

  try {
    const snap = await getDoc(tokenRef);

    if (snap.exists()) {
      const existing = mapDocToToken(snap.data() as Record<string, unknown>, snap.id);
      if (existing.status === 'expired') {
        return { status: 'repeat', token: existing };
      }

      await updateDoc(tokenRef, {
        status: 'expired',
        scannedAt: serverTimestamp(),
        scannedMessage: cleanMessage,
        scannedMethod: method,
      });

      const updated = await getDoc(tokenRef);
      return {
        status: 'approved',
        token: updated.exists()
          ? mapDocToToken(updated.data() as Record<string, unknown>, updated.id)
          : {
              ...existing,
              status: 'expired',
              scannedAt: new Date().toISOString(),
              scannedMessage: cleanMessage,
              scannedMethod: method,
            },
      };
    }

    // Manual check-in for a registered student who didn't generate a QR beforehand:
    // create as active first, then immediately expire (matches security rule invariant).
    const generatedId =
      tokenId && /^[a-zA-Z0-9_-]{4,32}$/.test(tokenId)
        ? tokenId
        : generateShortId();

    await setDoc(tokenRef, {
      id: generatedId,
      name: name.trim().slice(0, 80),
      phone,
      meal,
      status: 'active',
      createdAt: serverTimestamp(),
    });

    await updateDoc(tokenRef, {
      status: 'expired',
      scannedAt: serverTimestamp(),
      scannedMessage: cleanMessage,
      scannedMethod: method,
    });

    const updated = await getDoc(tokenRef);
    return {
      status: 'approved',
      token: updated.exists()
        ? mapDocToToken(updated.data() as Record<string, unknown>, updated.id)
        : {
            id: generatedId,
            name: name.trim().slice(0, 80),
            phone,
            meal,
            status: 'expired',
            createdAt: new Date().toISOString(),
            scannedAt: new Date().toISOString(),
            scannedMessage: cleanMessage,
            scannedMethod: method,
          },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* ==================== PARTICIPANTS ==================== */

export function subscribeToParticipants(
  onData: (list: AllowedParticipant[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, PARTICIPANTS_COL), limit(500));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AllowedParticipant[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: typeof data.id === 'string' ? data.id : d.id,
          name: typeof data.name === 'string' ? data.name : '',
          phone: typeof data.phone === 'string' ? data.phone : d.id,
          addedAt: toIsoString(data.addedAt),
        };
      });
      list.sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime());
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, PARTICIPANTS_COL);
      }
    }
  );
}

export async function addParticipantToCloud(
  name: string,
  phone: string
): Promise<void> {
  const path = `${PARTICIPANTS_COL}/${phone}`;
  try {
    await setDoc(doc(db, PARTICIPANTS_COL, phone), {
      id: phone,
      name: name.trim().slice(0, 80),
      phone,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function bulkAddParticipantsToCloud(
  entries: Array<{ name: string; phone: string }>
): Promise<void> {
  try {
    // Batch in chunks of 400 (Firestore max 500 per batch)
    for (let i = 0; i < entries.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = entries.slice(i, i + 400);
      for (const entry of chunk) {
        batch.set(doc(db, PARTICIPANTS_COL, entry.phone), {
          id: entry.phone,
          name: entry.name.trim().slice(0, 80),
          phone: entry.phone,
          addedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PARTICIPANTS_COL);
  }
}

export async function removeParticipantFromCloud(phone: string): Promise<void> {
  const path = `${PARTICIPANTS_COL}/${phone}`;
  try {
    await deleteDoc(doc(db, PARTICIPANTS_COL, phone));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ==================== BLOCKED SCANS ==================== */

export function subscribeToBlockedScans(
  onData: (list: BlockedScanRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, BLOCKED_COL), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: BlockedScanRecord[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: typeof data.id === 'string' ? data.id : d.id,
          name: typeof data.name === 'string' ? data.name : 'Unknown',
          phone: typeof data.phone === 'string' ? data.phone : '—',
          meal:
            data.meal === 'veg' || data.meal === 'non-veg' ? data.meal : undefined,
          reason:
            data.reason === 'repeat' ||
            data.reason === 'unlisted' ||
            data.reason === 'invalid'
              ? data.reason
              : 'invalid',
          attemptedAt: toIsoString(data.attemptedAt),
          originalServedAt:
            typeof data.originalServedAt === 'string'
              ? data.originalServedAt
              : undefined,
        };
      });
      list.sort(
        (a, b) =>
          new Date(b.attemptedAt).getTime() - new Date(a.attemptedAt).getTime()
      );
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, BLOCKED_COL);
      }
    }
  );
}

export async function logBlockedScanToCloud(entry: {
  name: string;
  phone: string;
  reason: 'repeat' | 'unlisted' | 'invalid';
  meal?: MealType;
  originalServedAt?: string;
}): Promise<void> {
  const id = `BLK-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `${BLOCKED_COL}/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      name: (entry.name.trim() || 'Unknown').slice(0, 80),
      phone: (entry.phone || '—').slice(0, 20),
      reason: entry.reason,
      attemptedAt: serverTimestamp(),
    };
    if (entry.meal === 'veg' || entry.meal === 'non-veg') {
      payload.meal = entry.meal;
    }
    if (entry.originalServedAt) {
      payload.originalServedAt = entry.originalServedAt.slice(0, 64);
    }
    await setDoc(doc(db, BLOCKED_COL, id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearBlockedScansInCloud(): Promise<void> {
  try {
    const q = query(collection(db, BLOCKED_COL), limit(300));
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, BLOCKED_COL);
  }
}

/* ==================== EVENT SETTINGS ==================== */

export function subscribeToEventSettings(
  onData: (settings: StaffSettings) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `${SETTINGS_COL}/${EVENT_SETTINGS_ID}`;
  return onSnapshot(
    doc(db, SETTINGS_COL, EVENT_SETTINGS_ID),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData({
          pin: DEFAULT_STAFF_PIN,
          successMessage: DEFAULT_SUCCESS_MESSAGE,
        });
        return;
      }
      const data = snapshot.data() as Record<string, unknown>;
      onData({
        pin:
          typeof data.pin === 'string' && /^[0-9]{4,6}$/.test(data.pin)
            ? data.pin
            : DEFAULT_STAFF_PIN,
        successMessage:
          typeof data.successMessage === 'string' &&
          data.successMessage.trim().length > 0
            ? data.successMessage
            : DEFAULT_SUCCESS_MESSAGE,
      });
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export async function saveEventSettingsToCloud(
  settings: StaffSettings
): Promise<void> {
  const path = `${SETTINGS_COL}/${EVENT_SETTINGS_ID}`;
  try {
    await setDoc(doc(db, SETTINGS_COL, EVENT_SETTINGS_ID), {
      successMessage: (settings.successMessage.trim() || DEFAULT_SUCCESS_MESSAGE).slice(
        0,
        200
      ),
      pin: /^[0-9]{4,6}$/.test(settings.pin) ? settings.pin : DEFAULT_STAFF_PIN,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
