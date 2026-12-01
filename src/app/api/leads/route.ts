import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";

import { adminAuth, adminDb } from "@/lib/server/firebase-admin";
import { createKylasLead, KylasDuplicateError } from "@/lib/server/kylas";
import { assignLead } from "@/lib/server/round-robin";

export const runtime = "nodejs";

const enquirySchema = z.object({
  channel: z.enum(["whatsapp_form", "contact_form"]),
  name: z.string().trim().min(1).max(80),
  careType: z.string().trim().min(1).max(60),
  when: z.string().trim().max(60).default("Not specified"),
  area: z.string().trim().min(1).max(120),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(120)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/)
    .nullable()
    .or(z.literal("").transform(() => null)),
  leadSource: z.string().regex(/^[a-z0-9_-]{1,40}$/).nullable().optional(),
  page: z.string().max(200).nullable().optional(),
  device: z.enum(["mobile", "tablet", "desktop"]).nullable().optional(),
});

/**
 * POST /api/leads   Header: Authorization: Bearer <Firebase ID token> (the site's anonymous sign-in)
 *
 * Saves a website enquiry to Firestore `leads`, then creates it in Kylas CRM.
 * Success means the enquiry is saved; `crm` says whether Kylas accepted it.
 * A Kylas failure is stored on the lead (`kylas.error`) for the ops team.
 */
/** Device type from the request headers, used if the browser didn't send one. */
function deviceFromHeaders(request: Request): "mobile" | "tablet" | "desktop" | null {
  const ua = request.headers.get("user-agent") ?? "";
  if (!ua) return null;
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  if (request.headers.get("sec-ch-ua-mobile") === "?1" || /Mobi|iPhone|iPod|Android/i.test(ua)) return "mobile";
  return "desktop";
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  let uid: string;
  try {
    ({ uid } = await adminAuth().verifyIdToken(token));
  } catch {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const parsed = enquirySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check your details and try again." }, { status: 400 });
  const e = parsed.data;

  // 1. Save to Firebase.
  let ref: FirebaseFirestore.DocumentReference;
  try {
    ref = await adminDb()
      .collection("leads")
      .add({
        userId: uid,
        channel: e.channel,
        status: "new",
        name: e.name,
        careType: e.careType,
        when: e.when,
        area: e.area,
        phone: e.phone,
        email: e.email,
        leadSource: e.leadSource ?? null,
        page: e.page ?? null,
        device: e.device ?? deviceFromHeaders(request),
        userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
        createdAt: FieldValue.serverTimestamp(),
      });
  } catch (err) {
    console.error("[leads] Firestore save failed", (err as Error).message);
    return NextResponse.json({ error: "We couldn't save your details. Please try again." }, { status: 500 });
  }

  // 2. Give it to the next Available salesperson (round robin), alongside Kylas.
  //    If this fails the enquiry is still saved; the team assigns it by hand.
  const assigning = assignLead(adminDb(), ref.id).catch((err) => {
    console.error(`[leads] auto-assign failed for lead ${ref.id}:`, (err as Error).message);
  });

  // 3. Send to Kylas.
  try {
    const kylasLeadId = await createKylasLead({ ...e, leadSource: e.leadSource ?? null });
    await ref.update({ kylas: { status: "SYNCED", leadId: kylasLeadId, syncedAt: FieldValue.serverTimestamp() } });
    await assigning;
    return NextResponse.json({ ok: true, crm: true });
  } catch (err) {
    if (err instanceof KylasDuplicateError) {
      // Returning customer: Kylas already has them, which is fine.
      await ref.update({ kylas: { status: "DUPLICATE", error: err.message } }).catch(() => undefined);
      await assigning;
      return NextResponse.json({ ok: true, crm: true });
    }
    const message = (err as Error).message.slice(0, 500);
    console.error(`[leads] Kylas failed for lead ${ref.id}:`, message);
    await ref.update({ kylas: { status: "FAILED", error: message } }).catch(() => undefined);
    // The enquiry is safely saved, so the customer still sees success.
    await assigning;
    return NextResponse.json({ ok: true, crm: false });
  }
}
