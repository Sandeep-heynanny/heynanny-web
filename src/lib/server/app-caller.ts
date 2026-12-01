import { adminAuth } from "@/lib/server/firebase-admin";

/** The signed-in app customer's phone (+91…) from `Authorization: Bearer <ID token>`, or null. */
export async function appPhone(request: Request): Promise<string | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  try {
    const d = await adminAuth().verifyIdToken(token);
    const phone = typeof d.phone === "string" ? d.phone : (d.phone_number ?? "");
    return /^\+91[6-9]\d{9}$/.test(phone) ? phone : null;
  } catch {
    return null;
  }
}

export const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
