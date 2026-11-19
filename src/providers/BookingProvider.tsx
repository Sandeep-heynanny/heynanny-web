"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { BookingDrawer } from "@/components/booking/BookingDrawer";
import { getBookableService } from "@/config/services";
import type { BookingSource } from "@/lib/analytics";
import type { BookableServiceId } from "@/types/service";

export type OpenOptions = { serviceId?: BookableServiceId; planId?: string; nannyId?: string; source?: BookingSource };
export type OpenRequest = OpenOptions & { nonce: number };

type BookingContextValue = {
  isOpen: boolean;
  openBooking: (options?: OpenOptions) => void;
  closeBooking: () => void;
};

const BookingContext = createContext<BookingContextValue | null>(null);

export function BookingProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [request, setRequest] = useState<OpenRequest>({ nonce: 0 });

  const openBooking = useCallback((options?: OpenOptions) => {
    setRequest((prev) => ({ ...options, nonce: prev.nonce + 1 }));
    setIsOpen(true);
  }, []);

  const closeBooking = useCallback(() => setIsOpen(false), []);

  // Link from the customer app's "Pay & start matching": /?book=<serviceId>&plan=<planId>
  // opens the booking drawer on that plan. The params are removed so a refresh doesn't reopen it.
  useEffect(() => {
    const url = new URL(window.location.href);
    const book = url.searchParams.get("book");
    if (!book) return;
    const service = getBookableService(book);
    const plan = service?.plans.find((p) => p.id === url.searchParams.get("plan"));
    url.searchParams.delete("book");
    url.searchParams.delete("plan");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    if (service) openBooking({ serviceId: service.id, planId: plan?.id, source: "app" });
  }, [openBooking]);

  const value = useMemo(() => ({ isOpen, openBooking, closeBooking }), [isOpen, openBooking, closeBooking]);

  return (
    <BookingContext.Provider value={value}>
      {children}
      <BookingDrawer open={isOpen} onClose={closeBooking} request={request} />
    </BookingContext.Provider>
  );
}

export function useBooking() {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error("useBooking must be used inside <BookingProvider>");
  return ctx;
}
