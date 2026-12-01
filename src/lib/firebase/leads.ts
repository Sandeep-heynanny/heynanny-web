import { signInAnonymously } from "firebase/auth";

import { getLeadSource } from "@/lib/analytics";
import { firebaseAuth } from "@/lib/firebase/client";

export type EnquiryInput = { name: string; careType: string; when: string; area: string; phone: string; email: string };
export type EnquiryChannel = "whatsapp_form" | "contact_form";

export type EnquiryDevice = "mobile" | "tablet" | "desktop";

/** Which kind of device the visitor is on, from the browser's own signals. */
function detectDevice(): EnquiryDevice | null {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent;
  // iPadOS Safari reports itself as a Mac; a touch screen gives it away.
  const iPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (iPad || /Tablet|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  const hint = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile;
  if (hint === true || /Mobi|iPhone|iPod|Android/i.test(ua)) return "mobile";
  return "desktop";
}

let tokenPromise: Promise<string> | null = null;

/**
 * Sign the visitor in anonymously and get their ID token ahead of time (call
 * when they start filling a form). Submitting then needs only one request,
 * which matters because WhatsApp opens at the same moment.
 */
export function prepareEnquiry(): Promise<string> {
  tokenPromise ??= (async () => {
    const auth = firebaseAuth();
    const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
    return user.getIdToken();
  })().catch((err) => {
    tokenPromise = null; // try again next time
    throw err;
  });
  return tokenPromise;
}

/**
 * Send an enquiry to /api/leads, which saves it to Firestore `leads` and
 * creates it in Kylas CRM. Resolves once it's saved; throws a message that
 * can be shown to the visitor if it wasn't.
 */
export async function submitEnquiry(input: EnquiryInput, channel: EnquiryChannel): Promise<void> {
  let token: string;
  try {
    token = await prepareEnquiry();
  } catch (err) {
    console.error("[HeyNanny] enquiry sign-in failed:", (err as { code?: string }).code ?? err);
    throw new Error("Couldn't connect. Please check your internet and try again.");
  }

  let res: Response;
  try {
    res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        ...input,
        channel,
        leadSource: getLeadSource(),
        page: typeof window !== "undefined" ? window.location.pathname : null,
        device: detectDevice(),
      }),
      // Keep the request going if the page is hidden or the phone switches to WhatsApp.
      keepalive: true,
    });
  } catch {
    throw new Error("Couldn't connect. Please check your internet and try again.");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "We couldn't save your details. Please try again.");
  }
}

/** Longest we keep the customer waiting before opening WhatsApp anyway. */
const SAVE_WAIT_MS = 10_000;

/**
 * Save the enquiry first, then open WhatsApp.
 *
 * WhatsApp always opens: we wait for Firebase to confirm the save (trying a
 * second time if the first attempt fails), but if it still fails or takes
 * longer than SAVE_WAIT_MS the customer goes to WhatsApp anyway, so they are
 * never stuck on our page. Their WhatsApp message still reaches the team.
 *
 * Browsers only allow new tabs during the click itself, so a placeholder tab is
 * opened straight away and pointed at WhatsApp afterwards. If the browser
 * blocked the placeholder, the page itself goes to WhatsApp.
 */
export async function submitEnquiryThenOpenWhatsApp(input: EnquiryInput, channel: EnquiryChannel, whatsappHref: string): Promise<void> {
  const tab = window.open("", "_blank");
  if (tab) {
    tab.opener = null;
    tab.document.title = "Opening WhatsApp…";
    tab.document.body.style.cssText = "font-family:system-ui,sans-serif;display:grid;place-items:center;height:100vh;margin:0;color:#212842";
    tab.document.body.textContent = "Opening WhatsApp…";
  }

  const save = (async () => {
    try {
      await submitEnquiry(input, channel);
    } catch (first) {
      console.warn("[HeyNanny] enquiry save failed, retrying:", (first as Error).message);
      await submitEnquiry(input, channel);
    }
  })();
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timed out")), SAVE_WAIT_MS));
  try {
    await Promise.race([save, timeout]);
  } catch (err) {
    // Still open WhatsApp. A slow save may yet finish in the background (keepalive).
    console.error("[HeyNanny] enquiry not confirmed, opening WhatsApp anyway:", (err as Error).message);
  }

  if (tab && !tab.closed) tab.location.href = whatsappHref;
  else window.location.href = whatsappHref;
}
