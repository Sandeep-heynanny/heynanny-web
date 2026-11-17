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

export class FirestoreMetaLeadStore implements MetaLeadStore {
  constructor(private readonly db: Firestore) {}

  async exists(docId: string) {
    return (await this.db.collection(LEADS_COLLECTION).doc(docId).get()).exists;
  }

  async create(docId: string, doc: MetaLeadDoc): Promise<CreateOutcome> {
    try {
      // Dates are stored as Firestore Timestamps by the Admin SDK.
      await this.db.collection(LEADS_COLLECTION).doc(docId).create(doc);
      return "created";
    } catch (err) {
      if ((err as { code?: number }).code === ALREADY_EXISTS) return "duplicate";
      throw err;
    }
  }
}
