"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { BookingDrawer } from "@/components/booking/BookingDrawer";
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
