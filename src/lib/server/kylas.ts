/**
 * Kylas CRM (server only: the API key must never reach the browser).
 * Env (apphosting.yaml): KYLAS_API_KEY (secret), KYLAS_OWNER_ID, KYLAS_SOURCE_ID,
 * KYLAS_GOOGLE_SOURCE_ID (Source used for ?lead=google_ads visitors).
 * API: POST https://api.kylas.io/v1/leads/
 */

export type Enquiry = {
  name: string;
  careType: string;
  when: string;
  area: string;
  phone: string; // 10 digits
  email: string | null;
  leadSource: string | null; // ?lead= tag, e.g. "google_ads", "qr_sobha_daffodil"
};

const KYLAS_LEADS_URL = "https://api.kylas.io/v1/leads/";

/** "google_ads" -> "google ads"; no tag -> "website". */
function subSource(tag: string | null) {
  return tag ? tag.replace(/[_-]+/g, " ") : "website";
}

export function toKylasLead(e: Enquiry, ownerId: number, sourceId: number, googleSourceId?: number) {
  return {
    ownerId,
    lastName: e.name,
    // Google Ads visitors get Kylas Source "Google"; everyone else "Website".
    source: e.leadSource === "google_ads" && googleSourceId ? googleSourceId : sourceId,
    subSource: subSource(e.leadSource),
    ...(e.leadSource
      ? {
          utmSource: e.leadSource,
          utmMedium: e.leadSource.startsWith("qr_") ? "qr" : e.leadSource === "google_ads" ? "cpc" : "referral",
        }
      : {}),
    ...(e.email ? { emails: [{ type: "OFFICE", value: e.email, primary: true }] } : {}),
    phoneNumbers: [{ type: "MOBILE", code: "IN", primary: true, value: e.phone }],
    address: e.area,
    // Kylas has one free-text requirement field: care type plus when it's needed.
    requirementName: e.when && e.when !== "Not specified" ? `${e.careType} (${e.when})` : e.careType,
  };
}

/** Kylas refused the lead because one with the same phone or email already exists (code 002020). */
export class KylasDuplicateError extends Error {}

/** Creates the lead in Kylas and returns its ID. Throws with Kylas's reason on failure. */
export async function createKylasLead(e: Enquiry): Promise<string> {
  const apiKey = process.env.KYLAS_API_KEY;
  const ownerId = Number(process.env.KYLAS_OWNER_ID);
  const sourceId = Number(process.env.KYLAS_SOURCE_ID);
  const googleSourceId = Number(process.env.KYLAS_GOOGLE_SOURCE_ID) || undefined;
  if (!apiKey || !ownerId || !sourceId) throw new Error("Kylas is not configured (KYLAS_API_KEY, KYLAS_OWNER_ID, KYLAS_SOURCE_ID)");

  const res = await fetch(KYLAS_LEADS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", "api-key": apiKey },
    body: JSON.stringify(toKylasLead(e, ownerId, sourceId, googleSourceId)),
    signal: AbortSignal.timeout(10_000),
  });
  const text = await res.text().catch(() => "");
  if (!res.ok) {
    if (text.includes('"002020"')) throw new KylasDuplicateError("A lead with this phone or email already exists in Kylas");
    throw new Error(`Kylas ${res.status}: ${text.slice(0, 300)}`);
  }
  const id = (JSON.parse(text || "{}") as { id?: unknown }).id;
  if (id === undefined || id === null) throw new Error("Kylas response had no lead id");
  return String(id);
}
