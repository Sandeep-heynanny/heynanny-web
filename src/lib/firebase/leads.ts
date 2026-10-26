import { addDoc, collection, serverTimestamp } from "firebase/firestore";

import { getLeadSource } from "@/lib/analytics";
import { firestore } from "@/lib/firebase/client";

export type WhatsappLeadInput = { careType: string; when: string; area: string; phone: string; email: string };

/**
 * Save a WhatsApp enquiry as a `leads` document so ops can follow up even if
 * the visitor never presses send in WhatsApp. Rules allow create only.
 */
export async function saveWhatsappLead(input: WhatsappLeadInput, userId: string) {
  await addDoc(collection(firestore(), "leads"), {
    userId,
    channel: "whatsapp_form",
    status: "new",
    careType: input.careType,
    when: input.when,
    area: input.area,
    phone: input.phone,
    email: input.email || null,
    leadSource: getLeadSource(),
    page: typeof window !== "undefined" ? window.location.pathname : null,
    createdAt: serverTimestamp(),
  });
}
