import { randomBytes } from "node:crypto";

import { NextResponse } from "next/server";

import { appPhone, ID_RE } from "@/lib/server/app-caller";
import { siteOrigin } from "@/lib/server/cashfree";
import { adminDb } from "@/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/app/agreement/link   Authorization: Bearer <ID token>   Body: { caseId }
 * A 10-minute link to the customer's agreement PDF, for the app to open in the
 * browser (it can't send the sign-in token there). The key is single-purpose and
 * stored in `agreementLinks/{key}` = { caseId, phone, exp }.
 */
export async function POST(request: Request) {
  const phone = await appPhone(request);
  if (!phone) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { caseId?: unknown } | null;
  const caseId = typeof body?.caseId === "string" && ID_RE.test(body.caseId) ? body.caseId : null;
  if (!caseId) return NextResponse.json({ error: "Something's missing. Try again." }, { status: 400 });
  const snap = await adminDb().collection("servicing").doc(caseId).get();
  if (!snap.exists || snap.get("customer.phone") !== phone || !snap.get("agreement.status"))
    return NextResponse.json({ error: "We couldn't find your agreement." }, { status: 404 });
  const key = randomBytes(24).toString("hex");
  await adminDb().collection("agreementLinks").doc(key).set({ caseId, phone, exp: Date.now() + 10 * 60_000 });
  // Not request.url: behind App Hosting that is the internal 0.0.0.0:8080 address.
  const origin = siteOrigin(request);
  return NextResponse.json({ url: `${origin}/api/app/agreement/pdf?k=${key}` }, { headers: { "Cache-Control": "no-store" } });
}
