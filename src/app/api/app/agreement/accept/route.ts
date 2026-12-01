import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { agreementTerms, renderAgreementPdf } from "@/lib/server/agreement";
import { appPhone, ID_RE } from "@/lib/server/app-caller";
import { adminBucket, adminDb } from "@/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/app/agreement/accept   Authorization: Bearer <ID token>
 * Body: { caseId, name, email, address }
 * The customer accepts their agreement in the app (ticked "I've read and accept"
 * and typed their full name). We make the signed PDF (details filled, company
 * signature dated, "Electronic acceptance" page), keep it in Storage under
 * agreements/<caseId>/, and set agreement.status = "accepted" for servicing to approve.
 */
export async function POST(request: Request) {
  try {
    const phone = await appPhone(request);
    if (!phone) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const caseId = typeof body?.caseId === "string" && ID_RE.test(body.caseId) ? body.caseId : null;
    const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
    const name = clean(body?.name, 80);
    const email = clean(body?.email, 120).toLowerCase();
    const address = clean(body?.address, 300);
    if (!caseId) return NextResponse.json({ error: "Something's missing. Try again." }, { status: 400 });
    if (name.length < 3) return NextResponse.json({ error: "Type your full name to sign." }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
    if (address.length < 10) return NextResponse.json({ error: "Enter your full service address." }, { status: 400 });

    const ref = adminDb().collection("servicing").doc(caseId);
    const snap = await ref.get();
    if (!snap.exists || snap.get("customer.phone") !== phone)
      return NextResponse.json({ error: "We couldn't find your agreement." }, { status: 404 });
    const status = snap.get("agreement.status");
    if (status === "accepted" || status === "approved") return NextResponse.json({ ok: true, already: true });
    if (status !== "sent" && status !== "question")
      return NextResponse.json({ error: "Your agreement isn't ready yet." }, { status: 409 });

    const at = new Date();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    const caseRef = `SRV-${caseId.slice(0, 6).toUpperCase()}`;
    const pdf = await renderAgreementPdf(agreementTerms(snap.data() ?? {}), { name, email, address, phone, at, ip, caseRef });
    const pdfPath = `agreements/${caseId}/accepted-${at.getTime()}.pdf`;
    await adminBucket().file(pdfPath).save(Buffer.from(pdf), { contentType: "application/pdf", resumable: false });

    await ref.update({
      "agreement.status": "accepted",
      "agreement.email": email,
      "agreement.accepted": { name, email, address, phone, ip, at, pdfPath },
      lastCustomerActionAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[app/agreement/accept]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't save it. Try again." }, { status: 500 });
  }
}
