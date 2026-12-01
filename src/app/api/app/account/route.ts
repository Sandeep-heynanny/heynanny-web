import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { adminAuth, adminDb } from "@/lib/server/firebase-admin";
import { notifySafely, notifyStaff, staffWithRoles } from "@/lib/server/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * DELETE /api/app/account   Authorization: Bearer <Firebase ID token from the app>
 *
 * "Delete account" in the customer app (App Store rule 5.1.1(v), 2026-12-01):
 * - deletes the app sign-in (the Firebase Auth user) and every push token for
 *   this phone, so the app can't sign in or notify this account any more;
 * - logs it in `accountDeletions/{uid}` (phone, when) and tells managers and
 *   admins, so the team stops contacting the customer through the app.
 * Enquiries, servicing cases, bookings and payments are business and tax
 * records and are kept (the privacy policy should say so). Signing in again
 * with the same number creates a new, empty app account.
 */
export async function DELETE(request: Request) {
  const idToken = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!idToken) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  let uid: string;
  let phone: string;
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    uid = decoded.uid;
    phone = typeof decoded.phone === "string" ? decoded.phone : (decoded.phone_number ?? "");
  } catch {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  if (!/^\+91[6-9]\d{9}$/.test(phone)) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  try {
    const db = adminDb();
    const tokens = await db.collection("pushTokens").where("phone", "==", phone).get();
    const batch = db.batch();
    tokens.docs.forEach((d) => batch.delete(d.ref));
    batch.set(db.collection("accountDeletions").doc(uid), {
      uid,
      phone,
      pushTokens: tokens.size,
      deletedAt: FieldValue.serverTimestamp(),
    });
    await batch.commit();
    await adminAuth()
      .deleteUser(uid)
      .catch((err: { code?: string }) => {
        if (err.code !== "auth/user-not-found") throw err;
      });

    await notifySafely("accountDeleted", async () =>
      notifyStaff(db, await staffWithRoles(db, ["manager", "admin"]), {
        kind: "accountDeleted",
        title: "Customer deleted their app account",
        body: `${phone.replace(/^\+91/, "+91 ")} · enquiries and cases are kept`,
        link: "/",
        eventKey: `accountDeleted:${uid}`,
      }),
    );
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[account] delete failed", (err as Error).message);
    return NextResponse.json({ error: "Couldn't delete your account. Please try again." }, { status: 500 });
  }
}
