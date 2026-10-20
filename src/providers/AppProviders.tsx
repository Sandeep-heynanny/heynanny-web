"use client";

import { MotionConfig } from "framer-motion";

import { FirebaseAnalytics } from "@/components/analytics/FirebaseAnalytics";
import type { ReactNode } from "react";

import { AuthProvider } from "@/providers/AuthProvider";
import { BookingProvider } from "@/providers/BookingProvider";
import { DiscoveryProvider } from "@/providers/DiscoveryProvider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <FirebaseAnalytics />
      <AuthProvider>
        <DiscoveryProvider>
          <BookingProvider>{children}</BookingProvider>
        </DiscoveryProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
