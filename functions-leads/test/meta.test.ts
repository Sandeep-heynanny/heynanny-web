import { describe, expect, it } from "vitest";

import { silentLogger } from "../src/logger.js";
import type { MetaGraphClient } from "../src/meta/graph.js";
import { ingestLeadById, sweepRecentLeads, type IngestDeps } from "../src/meta/ingest.js";
import { mapMetaLead, metaLeadDocId, normalizeIndianMobile, prettify, type GraphLead, type MetaLeadDoc } from "../src/meta/model.js";
import { computeMetaSignature, verifyMetaSignature } from "../src/meta/signature.js";
import type { CreateOutcome, MetaLeadStore } from "../src/meta/store.js";
import { handleMetaWebhook, type MetaWebhookDeps } from "../src/meta/webhook-handler.js";
import { parseLeadgenEvents } from "../src/meta/webhook-payload.js";

const SECRET = "meta_app_secret_test";
const PAGE = "111222333";
const NOW = new Date("2026-11-16T09:00:00Z");

const lead = (id: string, extra: Partial<GraphLead> = {}): GraphLead => ({
  id,
  created_time: "2026-11-16T08:30:00+0000",
  form_id: "form1",
  ad_id: "ad1",
  ad_name: "Live-in nanny – HSR",
  campaign_name: "Bengaluru leads",
  platform: "ig",
  is_organic: false,
  field_data: [
    { name: "full_name", values: ["Ananya Rao"] },
    { name: "phone_number", values: ["+919845012345"] },
    { name: "email", values: ["Ananya@Example.com"] },
    { name: "what_type_of_care_do_you_need?", values: ["live-in_nanny"] },
    { name: "when_do_you_need_a_nanny?", values: ["Immediately"] },
    { name: "your_area_/_locality", values: ["HSR Layout"] },
    { name: "city", values: ["Bengaluru"] },
  ],
  ...extra,
});

class MemoryStore implements MetaLeadStore {
  docs = new Map<string, MetaLeadDoc>();
  async exists(id: string) {
    return this.docs.has(id);
  }
  async create(id: string, doc: MetaLeadDoc): Promise<CreateOutcome> {
    if (this.docs.has(id)) return "duplicate";
    this.docs.set(id, doc);
    return "created";
  }
}

function fakeGraph(leads: GraphLead[], opts: { failGet?: boolean } = {}) {
  const calls = { getLead: 0 };
  const graph: MetaGraphClient = {
    async getLead(id) {
      calls.getLead++;
      if (opts.failGet) throw new Error("graph down");
      const l = leads.find((x) => x.id === id);
      if (!l) throw new Error("not found");
      return l;
    },
    async getFormName() {
      return "Nanny enquiry – Nov";
    },
    async listForms() {
      return [{ id: "form1", name: "Nanny enquiry – Nov", status: "ACTIVE" }];
    },
    async listFormLeads() {
      return leads;
    },
  };
  return { graph, calls };
}

const deps = (graph: MetaGraphClient, store = new MemoryStore()): IngestDeps & { store: MemoryStore } => ({
  graph,
  store,
  now: () => NOW,
  logger: silentLogger,
});

describe("signature", () => {
  it("accepts Meta's signature and rejects tampering", () => {
    const body = Buffer.from('{"object":"page"}');
    const sig = computeMetaSignature(body, SECRET);
    expect(sig).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(verifyMetaSignature(body, sig, SECRET)).toBe(true);
    expect(verifyMetaSignature(Buffer.from('{"object":"user"}'), sig, SECRET)).toBe(false);
    expect(verifyMetaSignature(body, undefined, SECRET)).toBe(false);
    expect(verifyMetaSignature(body, sig, "other")).toBe(false);
  });
});

describe("payload", () => {
  it("extracts leadgen events and ignores other fields and duplicates", () => {
    const events = parseLeadgenEvents({
      object: "page",
      entry: [
        {
          id: PAGE,
          changes: [
            { field: "leadgen", value: { leadgen_id: "900", page_id: PAGE, form_id: "form1", created_time: 1795000000 } },
            { field: "leadgen", value: { leadgen_id: "900" } },
            { field: "feed", value: { leadgen_id: "901" } },
            { field: "leadgen", value: { leadgen_id: "../etc" } },
          ],
        },
      ],
    });
    expect(events).toEqual([{ leadgenId: "900", pageId: PAGE, formId: "form1", adId: null, createdTime: 1795000000 }]);
    expect(parseLeadgenEvents({ object: "user", entry: [] })).toBeNull();
  });
});

describe("mapping", () => {
  it("maps standard and custom questions into the website's lead shape", () => {
    const doc = mapMetaLead(lead("900"), { pageId: PAGE, formName: "Nanny enquiry", now: NOW });
    expect(doc).toMatchObject({
      userId: "meta",
      channel: "meta_lead_ad",
      status: "new",
      name: "Ananya Rao",
      phone: "9845012345",
      email: "ananya@example.com",
      careType: "Live-in nanny",
      when: "Immediately",
      area: "HSR Layout, Bengaluru",
      leadSource: "meta_instagram",
      page: null,
    });
    expect(doc.createdAt.toISOString()).toBe("2026-11-16T08:30:00.000Z");
    expect(doc.meta).toMatchObject({ leadId: "900", formName: "Nanny enquiry", campaignName: "Bengaluru leads", platform: "ig", rawPhone: null });
    expect(doc.meta.answers).toHaveLength(7);
  });

  it("falls back sensibly for sparse forms and odd phones", () => {
    const doc = mapMetaLead(
      { id: "901", field_data: [{ name: "first_name", values: ["Rahul"] }, { name: "last_name", values: ["M"] }, { name: "phone_number", values: ["+44 7700 900123"] }], is_organic: true },
      { pageId: PAGE, formName: null, now: NOW },
    );
    expect(doc).toMatchObject({ name: "Rahul M", careType: "Not specified", when: "Not specified", area: "Not specified", leadSource: "meta_organic", email: null });
    expect(doc.phone).toBe("+447700900123");
    expect(doc.meta.rawPhone).toBe("+44 7700 900123");
    expect(doc.createdAt).toBe(NOW);
  });

  it("normalises Indian mobiles", () => {
    expect(normalizeIndianMobile("+91 98450-12345")).toBe("9845012345");
    expect(normalizeIndianMobile("09845012345")).toBe("9845012345");
    expect(normalizeIndianMobile("12345")).toBeNull();
    expect(prettify("day_nanny")).toBe("Day nanny");
    expect(prettify("Within 2 weeks")).toBe("Within 2 weeks");
  });
});

describe("webhook", () => {
  const body = (ids: string[]) =>
    Buffer.from(JSON.stringify({ object: "page", entry: [{ id: PAGE, changes: ids.map((id) => ({ field: "leadgen", value: { leadgen_id: id, page_id: PAGE } })) }] }));

  const webhookDeps = (d: IngestDeps): MetaWebhookDeps => ({
    appSecret: SECRET,
    verifyToken: "verify-me",
    pageId: PAGE,
    ingest: (id, pageId) => ingestLeadById(id, pageId, d),
    logger: silentLogger,
  });

  it("answers Meta's subscription check only with the right token", async () => {
    const d = webhookDeps(deps(fakeGraph([]).graph));
    const ok = await handleMetaWebhook({ method: "GET", query: { "hub.mode": "subscribe", "hub.verify_token": "verify-me", "hub.challenge": "1158201444" }, rawBody: undefined, signature: undefined }, d);
    expect(ok).toEqual({ status: 200, body: "1158201444" });
    const bad = await handleMetaWebhook({ method: "GET", query: { "hub.mode": "subscribe", "hub.verify_token": "nope", "hub.challenge": "1" }, rawBody: undefined, signature: undefined }, d);
    expect(bad.status).toBe(403);
  });

  it("rejects unsigned posts", async () => {
    const d = deps(fakeGraph([lead("900")]).graph);
    const res = await handleMetaWebhook({ method: "POST", query: {}, rawBody: body(["900"]), signature: "sha256=00" }, webhookDeps(d));
    expect(res.status).toBe(401);
    expect(d.store.docs.size).toBe(0);
  });

  it("saves each lead once, even when Meta redelivers", async () => {
    const { graph, calls } = fakeGraph([lead("900")]);
    const d = deps(graph);
    const raw = body(["900"]);
    const req = { method: "POST", query: {}, rawBody: raw, signature: computeMetaSignature(raw, SECRET) };
    expect(await handleMetaWebhook(req, webhookDeps(d))).toEqual({ status: 200, body: { ok: true, created: 1, duplicate: 0 } });
    expect(await handleMetaWebhook(req, webhookDeps(d))).toEqual({ status: 200, body: { ok: true, created: 0, duplicate: 1 } });
    expect(calls.getLead).toBe(1);
    expect(d.store.docs.get(metaLeadDocId("900"))?.name).toBe("Ananya Rao");
    expect(d.store.docs.get(metaLeadDocId("900"))?.meta.formName).toBe("Nanny enquiry – Nov");
  });

  it("returns 500 when the Graph API fails so Meta retries", async () => {
    const d = deps(fakeGraph([lead("900")], { failGet: true }).graph);
    const raw = body(["900"]);
    const res = await handleMetaWebhook({ method: "POST", query: {}, rawBody: raw, signature: computeMetaSignature(raw, SECRET) }, webhookDeps(d));
    expect(res.status).toBe(500);
  });
});

describe("sweep", () => {
  it("adds leads the webhook missed and skips ones already saved", async () => {
    const d = deps(fakeGraph([lead("900"), lead("901")]).graph);
    await ingestLeadById("900", PAGE, d);
    const counts = await sweepRecentLeads(PAGE, 48, d);
    expect(counts).toEqual({ forms: 1, seen: 2, created: 1, failed: 0 });
    expect([...d.store.docs.keys()].sort()).toEqual(["meta_900", "meta_901"]);
  });
});

describe("after save (round-robin hook)", () => {
  it("runs once per new lead, never for duplicates, and a failure doesn't lose the lead", async () => {
    const seen: string[] = [];
    const d = { ...deps(fakeGraph([lead("900"), lead("901")]).graph), onCreated: async (id: string) => void seen.push(id) };
    await ingestLeadById("900", PAGE, d);
    await ingestLeadById("900", PAGE, d);
    await sweepRecentLeads(PAGE, 48, d);
    expect(seen).toEqual(["meta_900", "meta_901"]);

    const failing = { ...deps(fakeGraph([lead("902")]).graph), onCreated: async () => Promise.reject(new Error("assign down")) };
    expect(await ingestLeadById("902", PAGE, failing)).toBe("created");
    expect(failing.store.docs.has("meta_902")).toBe(true);
  });
});
