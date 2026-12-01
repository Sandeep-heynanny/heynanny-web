import { NextResponse } from "next/server";

import { agreementTerms, renderAgreementPdf } from "@/lib/server/agreement";
import { adminBucket, adminDb } from "@/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/app/agreement/pdf?k=<key from /api/app/agreement/link>
 * The customer's agreement: the signed copy once accepted, otherwise the
 * agreement filled with their details (not yet dated or signed).
 */
export async function GET(request: Request) {
  const k = new URL(request.url).searchParams.get("k") ?? "";
  if (!/^[a-f0-9]{48}$/.test(k)) return new NextResponse("This link has expired. Open it again from the app.", { status: 404 });
  const link = await adminDb().collection("agreementLinks").doc(k).get();
  if (!link.exists || (link.get("exp") ?? 0) < Date.now())
    return new NextResponse("This link has expired. Open it again from the app.", { status: 404 });
  const snap = await adminDb().collection("servicing").doc(String(link.get("caseId"))).get();
  if (!snap.exists || snap.get("customer.phone") !== link.get("phone")) return new NextResponse("Not found", { status: 404 });

  let pdf: Uint8Array;
  const stored = snap.get("agreement.accepted.pdfPath");
  if (typeof stored === "string" && stored) {
    const [buf] = await adminBucket().file(stored).download();
    pdf = new Uint8Array(buf);
  } else {
    pdf = await renderAgreementPdf(agreementTerms(snap.data() ?? {}));
  }
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="HeyNanny-Agreement.pdf"',
      "Cache-Control": "no-store",
    },
  });
}
