"use client";

import { Button } from "@/components/ui/Button";
import { useBooking } from "@/providers/BookingProvider";
import type { BookableServiceId } from "@/types/service";

export function LandingBookButton({
  serviceId,
  planId,
  children = "Book a Nanny",
  size = "lg",
  variant,
}: {
  serviceId?: BookableServiceId;
  planId?: string;
  children?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary" | "ghost" | "milk";
}) {
  const { openBooking } = useBooking();
  return (
    <Button arrow size={size} variant={variant} onClick={() => openBooking({ serviceId, planId, source: "landing_page" })}>
      {children}
    </Button>
  );
}
