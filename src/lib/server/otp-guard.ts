import { FieldValue, Timestamp } from "firebase-admin/firestore";

import { adminDb } from "@/lib/server/firebase-admin";

/**
 * Simple abuse limits for OTP, stored in Firestore `otpGuards/{phone}` (closed
 * to clients by the rules' default deny):
 *   - at most MAX_SENDS OTP texts per WINDOW
 *   - after MAX_FAILS wrong codes, the number is locked until the window ends
 */
const WINDOW_MS = 30 * 60 * 1000;
const MAX_SENDS = 5;
const MAX_FAILS = 5;

type Guard = { windowStart: Timestamp; sends: number; fails: number };

const ref = (phone10: string) => adminDb().collection("otpGuards").doc(phone10);

/** Returns null if allowed, or the number of minutes to wait. */
export async function takeSend(phone10: string): Promise<number | null> {
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref(phone10));
    const now = Date.now();
    const g = snap.data() as Guard | undefined;
    if (!g || now - g.windowStart.toMillis() > WINDOW_MS) {
      tx.set(ref(phone10), { windowStart: Timestamp.fromMillis(now), sends: 1, fails: 0 });
      return null;
    }
    if (g.sends >= MAX_SENDS || g.fails >= MAX_FAILS) {
      return Math.ceil((g.windowStart.toMillis() + WINDOW_MS - now) / 60000);
    }
    tx.update(ref(phone10), { sends: FieldValue.increment(1) });
    return null;
  });
}

/** True if the number is locked after too many wrong codes. */
export async function isLocked(phone10: string) {
  const g = (await ref(phone10).get()).data() as Guard | undefined;
  return Boolean(g?.windowStart && Date.now() - g.windowStart.toMillis() <= WINDOW_MS && g.fails >= MAX_FAILS);
}

/** Counts a wrong code. Starts a new window if there is none (test logins never call takeSend). */
export async function recordFail(phone10: string) {
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref(phone10));
    const g = snap.data() as Guard | undefined;
    const now = Date.now();
    if (!g?.windowStart || now - g.windowStart.toMillis() > WINDOW_MS) {
      tx.set(ref(phone10), { windowStart: Timestamp.fromMillis(now), sends: 0, fails: 1 });
    } else {
      tx.update(ref(phone10), { fails: FieldValue.increment(1) });
    }
  });
}

export async function clearGuard(phone10: string) {
  await ref(phone10).delete();
}
