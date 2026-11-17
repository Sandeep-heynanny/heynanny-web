import { errorMessage, type Logger } from "../logger.js";
import type { LinkOutcome, ServicingStore } from "./store.js";

export type LinkDeps = { store: ServicingStore; since: Date; now: () => Date; logger: Logger };

/** Sweep: give every new successful payment a servicing case. Safe to run repeatedly. */
export async function linkNewPayments(deps: LinkDeps, limit = 200): Promise<Record<LinkOutcome | "failed", number>> {
  const counts: Record<LinkOutcome | "failed", number> = { created: 0, attached: 0, already_linked: 0, no_phone: 0, not_eligible: 0, failed: 0 };
  const ids = await deps.store.listUnlinked(deps.since, limit);
  for (const id of ids) {
    try {
      const { outcome, caseId } = await deps.store.link(id, deps.now());
      counts[outcome]++;
      if (outcome === "created" || outcome === "attached") deps.logger.info("servicing: payment linked", { paymentId: id, caseId, outcome });
      if (outcome === "no_phone") deps.logger.warn("servicing: payment has no usable phone, add the case by hand", { paymentId: id });
    } catch (err) {
      counts.failed++;
      deps.logger.error("servicing: couldn't link payment", { paymentId: id, error: errorMessage(err) });
    }
  }
  return counts;
}
