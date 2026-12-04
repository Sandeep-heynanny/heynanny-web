import type { Firestore } from "firebase-admin/firestore";

import { LEADS_COLLECTION, type MetaLeadDoc } from "./model.js";

export type CreateOutcome = "created" | "duplicate";

/** Where Meta leads are saved (an interface so tests can use memory). */
export type MetaLeadStore = {
  exists(docId: string): Promise<boolean>;
  /** Creates the document only if it doesn't exist yet; never overwrites ops edits. */
  create(docId: string, doc: MetaLeadDoc): Promise<CreateOutcome>;
};

const ALREADY_EXISTS = 6;

/**
 * `metaLeadsSeen/{docId}` remembers every Meta lead ever saved (2026-12-01), so a
 * lead an admin deleted from the dashboard is not brought back by the sweep.
 */
const SEEN_COLLECTION = "metaLeadsSeen";

export class FirestoreMetaLeadStore implements MetaLeadStore {
  constructor(private readonly db: Firestore) {}

  async exists(docId: string) {
    const [seen, lead] = await Promise.all([
      this.db.collection(SEEN_COLLECTION).doc(docId).get(),
      this.db.collection(LEADS_COLLECTION).doc(docId).get(),
    ]);
    if (lead.exists && !seen.exists) {
      // Saved before the marker existed: remember it now.
      await this.db.collection(SEEN_COLLECTION).doc(docId).set({ at: new Date() }).catch(() => undefined);
    }
    return seen.exists || lead.exists;
  }

  async create(docId: string, doc: MetaLeadDoc): Promise<CreateOutcome> {
    try {
      // Dates are stored as Firestore Timestamps by the Admin SDK.
      const batch = this.db.batch();
      batch.create(this.db.collection(LEADS_COLLECTION).doc(docId), doc);
      batch.create(this.db.collection(SEEN_COLLECTION).doc(docId), { at: new Date() });
      await batch.commit();
      return "created";
    } catch (err) {
      if ((err as { code?: number }).code === ALREADY_EXISTS) return "duplicate";
      throw err;
    }
  }
}
