/**
 * Meta Page webhooks, `leadgen` field:
 * { object: "page", entry: [{ id, time, changes: [{ field: "leadgen", value: { leadgen_id, page_id, form_id, ad_id, adgroup_id, created_time } }] }] }
 * The webhook only carries IDs; the answers are fetched from the Graph API.
 */
export type LeadgenEvent = {
  leadgenId: string;
  pageId: string | null;
  formId: string | null;
  adId: string | null;
  /** Unix seconds. */
  createdTime: number | null;
};

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : typeof v === "number" ? String(v) : null);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Returns the lead events in the payload, or null if it isn't a Page webhook at all. */
export function parseLeadgenEvents(body: unknown): LeadgenEvent[] | null {
  if (!isRecord(body) || body.object !== "page" || !Array.isArray(body.entry)) return null;
  const events: LeadgenEvent[] = [];
  const seen = new Set<string>();
  for (const entry of body.entry) {
    if (!isRecord(entry) || !Array.isArray(entry.changes)) continue;
    for (const change of entry.changes) {
      if (!isRecord(change) || change.field !== "leadgen" || !isRecord(change.value)) continue;
      const v = change.value;
      const leadgenId = str(v.leadgen_id);
      if (!leadgenId || !/^\d{1,30}$/.test(leadgenId) || seen.has(leadgenId)) continue;
      seen.add(leadgenId);
      const created = typeof v.created_time === "number" ? v.created_time : Number(v.created_time);
      events.push({
        leadgenId,
        pageId: str(v.page_id) ?? str(entry.id),
        formId: str(v.form_id),
        adId: str(v.ad_id),
        createdTime: Number.isFinite(created) && created > 0 ? created : null,
      });
    }
  }
  return events;
}
