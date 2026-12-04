import { errorMessage, type Logger } from "../logger.js";
import type { MetaGraphClient } from "./graph.js";
import { mapMetaLead, metaLeadDocId, type GraphLead } from "./model.js";
import type { CreateOutcome, MetaLeadStore } from "./store.js";

export type IngestDeps = {
  graph: MetaGraphClient;
  store: MetaLeadStore;
  now: () => Date;
  logger: Logger;
  /** Form ID → name, shared across calls in one instance. */
  formNames?: Map<string, string | null>;
  /**
   * Called once for each lead this code created (not for duplicates), with
   * its doc id and when the person filled the form. Used for round-robin
   * assignment. Its failure is logged, never thrown: the lead is already saved.
   */
  onCreated?: (docId: string, createdAt: Date) => Promise<void>;
};

async function formName(formId: string | undefined, deps: IngestDeps): Promise<string | null> {
  if (!formId) return null;
  const cache = (deps.formNames ??= new Map());
  if (cache.has(formId)) return cache.get(formId) ?? null;
  try {
    const name = await deps.graph.getFormName(formId);
    cache.set(formId, name);
    return name;
  } catch (err) {
    deps.logger.warn("meta: couldn't read form name", { formId, error: errorMessage(err) });
    return null;
  }
}

/** Save a lead we already have from the Graph API. Safe to call any number of times. */
export async function saveGraphLead(lead: GraphLead, pageId: string | null, deps: IngestDeps): Promise<CreateOutcome> {
  const docId = metaLeadDocId(lead.id);
  if (await deps.store.exists(docId)) return "duplicate";
  const doc = mapMetaLead(lead, { pageId, formName: await formName(lead.form_id, deps), now: deps.now() });
  const outcome = await deps.store.create(docId, doc);
  if (outcome === "created") {
    deps.logger.info("meta: lead saved", { docId, formId: doc.meta.formId, source: doc.leadSource });
    if (deps.onCreated)
      await deps.onCreated(docId, doc.createdAt).catch((err) =>
        deps.logger.error("meta: after-save step failed", { docId, error: errorMessage(err) }),
      );
  }
  return outcome;
}

/** Fetch a lead by ID (from a webhook) and save it. Throws if Meta or Firestore fails, so the webhook is retried. */
export async function ingestLeadById(leadId: string, pageId: string | null, deps: IngestDeps): Promise<CreateOutcome> {
  if (await deps.store.exists(metaLeadDocId(leadId))) return "duplicate";
  const lead = await deps.graph.getLead(leadId);
  return saveGraphLead(lead, pageId, deps);
}

export type SweepCounts = { forms: number; seen: number; created: number; failed: number };

/**
 * Safety net for missed webhooks: list the Page's lead forms and save any lead
 * from the last `lookbackHours` that isn't in Firestore yet.
 */
export async function sweepRecentLeads(pageId: string, lookbackHours: number, deps: IngestDeps): Promise<SweepCounts> {
  const counts: SweepCounts = { forms: 0, seen: 0, created: 0, failed: 0 };
  const since = Math.floor(deps.now().getTime() / 1000) - lookbackHours * 3600;
  const forms = (await deps.graph.listForms(pageId)).filter((f) => f.status !== "DELETED");
  const cache = (deps.formNames ??= new Map());
  for (const form of forms) {
    counts.forms++;
    if (form.name) cache.set(form.id, form.name);
    let leads: GraphLead[];
    try {
      leads = await deps.graph.listFormLeads(form.id, since);
    } catch (err) {
      counts.failed++;
      deps.logger.warn("meta: couldn't list form leads", { formId: form.id, error: errorMessage(err) });
      continue;
    }
    for (const lead of leads) {
      counts.seen++;
      try {
        if ((await saveGraphLead({ ...lead, form_id: lead.form_id ?? form.id }, pageId, deps)) === "created") counts.created++;
      } catch (err) {
        counts.failed++;
        deps.logger.error("meta: sweep couldn't save lead", { leadId: lead.id, error: errorMessage(err) });
      }
    }
  }
  return counts;
}
