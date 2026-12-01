import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { adminAuth, adminDb } from "@/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST   /api/app/push-token  { token, platform }   save this phone's Expo push token
 * DELETE /api/app/push-token  { token }             forget it (sign-out)
 * Authorization: Bearer <Firebase ID token from the app> (with the `phone` claim).
 *
 * Tokens live in Firestore `pushTokens/{sha256(token)}` = { token, phone, uid,
 * platform, updatedAt }, closed to every client by the rules' default deny. The
 * ops dashboard's server (/api/servicing/notify) reads them to send interview
 * updates. One device = one token; signing in with another number moves it.
 */

const EXPO_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,}\]$/;
const docId = (token: string) => createHash("sha256").update(token).digest("hex");

async function caller(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    const phone = typeof decoded.phone === "string" ? decoded.phone : (decoded.phone_number ?? "");
    return /^\+91[6-9]\d{9}$/.test(phone) ? { uid: decoded.uid, phone } : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const who = await caller(request);
  if (!who) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { token?: unknown; platform?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!EXPO_TOKEN.test(token)) return NextResponse.json({ error: "Invalid push token" }, { status: 400 });
  const platform = body?.platform === "ios" || body?.platform === "android" ? body.platform : "unknown";
  try {
    await adminDb()
      .collection("pushTokens")
      .doc(docId(token))
      .set({ token, phone: who.phone, uid: who.uid, platform, updatedAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[push-token] save failed", (err as Error).message);
    return NextResponse.json({ error: "Couldn't save" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const who = await caller(request);
  if (!who) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!EXPO_TOKEN.test(token)) return NextResponse.json({ ok: true });
  try {
    const ref = adminDb().collection("pushTokens").doc(docId(token));
    const snap = await ref.get();
    // Only the number the token is saved for can remove it.
    if (snap.exists && snap.get("phone") === who.phone) await ref.delete();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[push-token] delete failed", (err as Error).message);
    return NextResponse.json({ error: "Couldn't remove" }, { status: 500 });
  }
}
