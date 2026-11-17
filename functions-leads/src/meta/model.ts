/**
 * Turns a Meta lead (Graph API) into a `leads/{id}` document in the same shape
 * the website writes, so the ops dashboard shows it alongside website enquiries.
 * Pure functions only, so they can be unit-tested directly.
 */

export const LEADS_COLLECTION = "leads";
export const META_CHANNEL = "meta_lead_ad";

/** A lead as returned by GET /{lead-id} or /{form-id}/leads. */
export type GraphLead = {
  id: string;
  created_time?: string;
  field_data?: { name: string; values?: string[] }[];
  form_id?: string;
  ad_id?: string;
  ad_name?: string;
  adset_id?: string;
  adset_name?: string;
  campaign_id?: string;
  campaign_name?: string;
  /** "fb", "ig", "msg", "wa"… */
  platform?: string;
  is_organic?: boolean;
};

export type MetaAnswer = { question: string; answer: string };

export type MetaInfo = {
  leadId: string;
  pageId: string | null;
  formId: string | null;
  formName: string | null;
  adId: string | null;
  adName: string | null;
  adsetId: string | null;
  adsetName: string | null;
  campaignId: string | null;
  campaignName: string | null;
  platform: string | null;
  isOrganic: boolean;
  /** Every question and answer on the form, as Meta sent them. */
  answers: MetaAnswer[];
  /** The phone exactly as entered, when it isn't a 10-digit Indian mobile. */
  rawPhone: string | null;
  receivedAt: Date;
};

export type MetaLeadDoc = {
  userId: "meta";
  channel: typeof META_CHANNEL;
  status: "new";
  name: string | null;
  careType: string;
  when: string;
  area: string;
  phone: string;
  email: string | null;
  leadSource: string;
  page: null;
  createdAt: Date;
  meta: MetaInfo;
};

/** Firestore document ID. Prefixed so it can never clash with website enquiry IDs. */
export const metaLeadDocId = (leadId: string) => `meta_${leadId}`;

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** "live-in_nanny" → "Live-in nanny"; leaves normal text alone. */
export function prettify(value: string): string {
  const s = value.trim();
  if (!/_/.test(s) || /\s/.test(s)) return s;
  const spaced = s.replace(/_+/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** "+91 98765-43210" / "098765 43210" → "9876543210". Null if it isn't an Indian mobile. */
export function normalizeIndianMobile(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

function answersOf(lead: GraphLead): MetaAnswer[] {
  return (lead.field_data ?? [])
    .filter((f) => f && typeof f.name === "string")
    .map((f) => ({
      question: clip(f.name, 200),
      answer: clip((f.values ?? []).filter((v) => typeof v === "string" && v.trim()).map(prettify).join(", "), 500),
    }))
    .slice(0, 40);
}

/** First answer whose question key matches, in priority order. */
function pick(answers: MetaAnswer[], ...patterns: RegExp[]): MetaAnswer | undefined {
  for (const p of patterns) {
    const hit = answers.find((a) => a.answer && p.test(a.question));
    if (hit) return hit;
  }
  return undefined;
}

const PLATFORM_SOURCE: Record<string, string> = { fb: "meta_facebook", ig: "meta_instagram", msg: "meta_messenger", wa: "meta_whatsapp" };

export function mapMetaLead(lead: GraphLead, ctx: { pageId: string | null; formName: string | null; now: Date }): MetaLeadDoc {
  const answers = answersOf(lead);
  const used = new Set<MetaAnswer>();
  const take = (...p: RegExp[]) => {
    const a = pick(answers.filter((x) => !used.has(x)), ...p);
    if (a) used.add(a);
    return a?.answer;
  };

  const fullName = take(/^full_?name$/i, /^name$/i);
  const first = fullName ? undefined : take(/^first_?name$/i);
  const last = fullName ? undefined : take(/^last_?name$/i);
  const name = fullName ?? ([first, last].filter(Boolean).join(" ") || null);

  const rawPhone = take(/^phone_?number$/i, /phone|mobile|whatsapp|contact_?number/i) ?? "";
  const phone = normalizeIndianMobile(rawPhone);

  const email = take(/^email$/i, /e-?mail/i)?.toLowerCase() ?? null;

  const when = take(/when|how_?soon|start|timeline|joining|by_?when/i);
  const careType = take(/care|service|nanny|looking_?for|requirement|which|type/i);

  const areaParts = [
    take(/area|locality|location|neighbou?rhood|apartment|society/i),
    take(/street_?address|address/i),
    take(/post_?code|zip|pin_?code/i),
    take(/^city$/i, /city/i),
  ].filter((s): s is string => !!s);
  const area = [...new Set(areaParts)].join(", ");

  const created = lead.created_time ? new Date(lead.created_time) : null;
  const platform = lead.platform?.toLowerCase() ?? null;

  return {
    userId: "meta",
    channel: META_CHANNEL,
    status: "new",
    name: name ? clip(name, 80) : null,
    careType: clip(careType || "Not specified", 60),
    when: clip(when || "Not specified", 60),
    area: clip(area || "Not specified", 120),
    phone: phone ?? clip(rawPhone.replace(/[^\d+]/g, ""), 20),
    email: email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? clip(email, 120) : null,
    leadSource: lead.is_organic ? "meta_organic" : (platform && PLATFORM_SOURCE[platform]) || "meta_ads",
    page: null,
    createdAt: created && !Number.isNaN(created.getTime()) ? created : ctx.now,
    meta: {
      leadId: lead.id,
      pageId: ctx.pageId,
      formId: lead.form_id ?? null,
      formName: ctx.formName,
      adId: lead.ad_id ?? null,
      adName: lead.ad_name ?? null,
      adsetId: lead.adset_id ?? null,
      adsetName: lead.adset_name ?? null,
      campaignId: lead.campaign_id ?? null,
      campaignName: lead.campaign_name ?? null,
      platform,
      isOrganic: lead.is_organic === true,
      answers,
      rawPhone: phone ? null : rawPhone || null,
      receivedAt: ctx.now,
    },
  };
}
