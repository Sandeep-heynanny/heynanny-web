"use client";

import { useEffect } from "react";

import { captureLeadSource, track } from "@/lib/analytics";
import { initAnalytics } from "@/lib/firebase/client";

/**
 * Starts Firebase Analytics in the browser once (no-op where unsupported) and
 * records the ?lead= source of this visit, if the link had one.
 */
export function FirebaseAnalytics() {
  useEffect(() => {
    const lead = captureLeadSource();
    initAnalytics().catch(() => undefined);
    if (lead) track("lead_landing", { lead_source: lead, landing_path: window.location.pathname });
  }, []);
  return null;
}
