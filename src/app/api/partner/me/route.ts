import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { adminDb } from "@/lib/server/firebase-admin";
import { APP_LANGUAGES, currentDay, dayOut, jobFor, languageFor, markSeen, PartnerError, requireNanny } from "@/lib/server/partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/**
 * GET /api/partner/me   (Partner app)
 * → { nanny: { id, name, photoUrl, languages, language, status },
 *     job: null | { caseId, customerName, customerPhone, careType, startDate,
 *                   address, area, geo, workingHours, startTime, babyAge, twins, mode },
 *     today: null | { date, status, startedAt, checkedInAt, checkedOutAt, inFence, distanceM, minutesWorked } }
 * Her own profile (no documents, notes or block details) and the family she's
 * placed with, if any.
 */
export async function GET(request: Request) {
  try {
    const { nannyId } = await requireNanny(request);
    const db = adminDb();
    const n = await db.collection("nannies").doc(nannyId).get();
    if (!n.exists || n.get("block")) return NextResponse.json({ error: "Your profile isn't active. Call HeyNanny.", code: "inactive" }, { status: 403 });

    await markSeen(n);
    const job = await jobFor(n);
    const today = job ? dayOut(await currentDay(job.caseId)) : null;
    return NextResponse.json(
      {
        nanny: {
          id: n.id,
          name: str(n.get("name")) ?? "",
          photoUrl: str(n.get("photoUrl")),
          languages: ((n.get("languages") ?? []) as unknown[]).filter((l): l is string => typeof l === "string"),
          language: languageFor(n),
          status: str(n.get("status")),
        },
        job: job ? { ...job, assignedTo: undefined } : null,
        today,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof PartnerError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[partner/me]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't load your details. Try again." }, { status: 500 });
  }
}

/** PATCH /api/partner/me  { language: "hi" }  Her app language (kept on her profile). */
export async function PATCH(request: Request) {
  try {
    const { nannyId } = await requireNanny(request);
    const body = (await request.json().catch(() => null)) as { language?: unknown } | null;
    const language = typeof body?.language === "string" ? body.language : "";
    if (!Object.values(APP_LANGUAGES).includes(language)) return NextResponse.json({ error: "Unknown language" }, { status: 400 });
    await adminDb().collection("nannies").doc(nannyId).update({ appLanguage: language, appLanguageAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof PartnerError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[partner/me] patch", (err as Error).message);
    return NextResponse.json({ error: "Couldn't save. Try again." }, { status: 500 });
  }
}
