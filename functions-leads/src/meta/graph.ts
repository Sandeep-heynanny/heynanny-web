import { appSecretProof } from "./signature.js";
import type { GraphLead } from "./model.js";

/** What the ingest code needs from the Graph API (an interface so tests can fake it). */
export type MetaGraphClient = {
  getLead(leadId: string): Promise<GraphLead>;
  getFormName(formId: string): Promise<string | null>;
  listForms(pageId: string): Promise<{ id: string; name: string | null; status: string | null }[]>;
  listFormLeads(formId: string, sinceUnix: number): Promise<GraphLead[]>;
};

export class GraphError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: number | null,
  ) {
    super(message);
    this.name = "GraphError";
  }
}

const BASIC_FIELDS = "id,created_time,field_data,form_id,ad_id,adset_id,campaign_id,platform,is_organic";
/** Ad/campaign names need the ads_read permission; without it we fall back to BASIC_FIELDS. */
const FULL_FIELDS = `${BASIC_FIELDS},ad_name,adset_name,campaign_name`;

type Fetch = typeof fetch;

/** Minimal Graph API client. The token goes in the Authorization header, never in URLs or logs. */
export class MetaGraph implements MetaGraphClient {
  private readonly base: string;
  private readonly proof: string;
  private fullFields = true;

  constructor(
    private readonly accessToken: string,
    appSecret: string,
    version: string,
    private readonly fetchImpl: Fetch = fetch,
  ) {
    this.base = `https://graph.facebook.com/${version}`;
    this.proof = appSecretProof(accessToken, appSecret);
  }

  private async get<T>(pathOrUrl: string, params: Record<string, string> = {}): Promise<T> {
    const url = new URL(pathOrUrl.startsWith("https://") ? pathOrUrl : `${this.base}/${pathOrUrl}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    url.searchParams.set("appsecret_proof", this.proof);
    url.searchParams.delete("access_token");
    const res = await this.fetchImpl(url, {
      headers: { Authorization: `Bearer ${this.accessToken}` },
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => null)) as { error?: { message?: string; code?: number } } | null;
    if (!res.ok || !body || body.error) {
      const e = body?.error;
      throw new GraphError(`Graph API ${res.status}: ${e?.message ?? "no response body"}`.slice(0, 300), res.status, e?.code ?? null);
    }
    return body as T;
  }

  /** Permission errors (#200, #10, #100 on a field) mean we can't read ad names; retry once without them. */
  private async withFieldFallback<T>(fn: (fields: string) => Promise<T>): Promise<T> {
    if (!this.fullFields) return fn(BASIC_FIELDS);
    try {
      return await fn(FULL_FIELDS);
    } catch (err) {
      if (err instanceof GraphError && (err.code === 200 || err.code === 10 || err.code === 100)) {
        this.fullFields = false;
        return fn(BASIC_FIELDS);
      }
      throw err;
    }
  }

  getLead(leadId: string): Promise<GraphLead> {
    return this.withFieldFallback((fields) => this.get<GraphLead>(leadId, { fields }));
  }

  async getFormName(formId: string): Promise<string | null> {
    const form = await this.get<{ name?: string }>(formId, { fields: "name" });
    return form.name ?? null;
  }

  async listForms(pageId: string) {
    const out: { id: string; name: string | null; status: string | null }[] = [];
    let next: string | null = `${pageId}/leadgen_forms`;
    let params: Record<string, string> = { fields: "id,name,status", limit: "100" };
    for (let page = 0; next && page < 20; page++) {
      const res: { data?: { id: string; name?: string; status?: string }[]; paging?: { next?: string } } = await this.get(next, params);
      for (const f of res.data ?? []) out.push({ id: f.id, name: f.name ?? null, status: f.status ?? null });
      next = res.paging?.next ?? null;
      params = {};
    }
    return out;
  }

  listFormLeads(formId: string, sinceUnix: number): Promise<GraphLead[]> {
    return this.withFieldFallback(async (fields) => {
      const out: GraphLead[] = [];
      let next: string | null = `${formId}/leads`;
      let params: Record<string, string> = {
        fields,
        limit: "100",
        filtering: JSON.stringify([{ field: "time_created", operator: "GREATER_THAN", value: sinceUnix }]),
      };
      for (let page = 0; next && page < 50; page++) {
        const res: { data?: GraphLead[]; paging?: { next?: string } } = await this.get(next, params);
        out.push(...(res.data ?? []));
        next = res.paging?.next ?? null;
        params = {};
      }
      return out;
    });
  }
}
