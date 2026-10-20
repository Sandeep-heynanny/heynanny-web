import type { User } from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, updateDoc, type Timestamp } from "firebase/firestore";

import { firestore } from "@/lib/firebase/client";

/** Firestore `users/{uid}` document. `role` is set once and can't be changed by clients (see firestore.rules). */
export type UserProfile = {
  uid: string;
  name: string;
  email: string;
  phone: string;
  role: "customer" | "admin";
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

/** Create the profile on first sign-in; afterwards only refresh name/email. */
export async function ensureUserProfile(user: User, extra?: { name?: string; phone?: string }) {
  const ref = doc(firestore(), "users", user.uid);
  const snap = await getDoc(ref);
  const name = extra?.name || user.displayName || "";
  if (!snap.exists()) {
    await setDoc(ref, {
      uid: user.uid,
      name,
      email: user.email ?? "",
      phone: extra?.phone ?? user.phoneNumber ?? "",
      role: "customer",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return;
  }
  const data = snap.data() as Partial<UserProfile>;
  if ((name && data.name !== name) || data.email !== (user.email ?? "")) {
    await updateDoc(ref, { name: name || data.name || "", email: user.email ?? "", updatedAt: serverTimestamp() });
  }
}

/** Save the phone number captured in the booking form to the profile. */
export async function updateProfileContact(uid: string, contact: { name?: string; phone?: string }) {
  const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (contact.name) patch.name = contact.name;
  if (contact.phone) patch.phone = contact.phone;
  await updateDoc(doc(firestore(), "users", uid), patch);
}
