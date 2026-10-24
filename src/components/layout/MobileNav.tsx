"use client";

import { ArrowUpRight } from "lucide-react";

import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { CloseButton, Drawer } from "@/components/ui/Drawer";
import { FootstepTrail } from "@/components/ui/Footprints";
import { NAV_LINKS } from "@/config/content";
import { openWhatsAppLead, WhatsAppIcon } from "@/components/whatsapp/WhatsAppLead";
import { useBooking } from "@/providers/BookingProvider";

export function MobileNav({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { openBooking } = useBooking();

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Menu"
      side="left"
      header={
        <div className="flex items-center justify-between px-5 pt-4">
          <Logo className="h-12 w-auto" />
          <CloseButton onClick={onClose} label="Close menu" />
        </div>
      }
      footer={
        <Button
          arrow
          size="lg"
          className="w-full"
          onClick={() => {
            onClose();
            window.setTimeout(() => openBooking({ source: "mobile_menu" }), 240);
          }}
        >
          Book a Nanny
        </Button>
      }
    >
      <nav aria-label="Mobile" className="px-3 py-6">
        <ul className="space-y-1">
          {NAV_LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                onClick={onClose}
                className="flex items-center justify-between rounded-2xl px-4 py-3.5 font-display text-xl text-plum transition hover:bg-blush/50"
              >
                {l.label}
                <ArrowUpRight className="size-5 text-rose" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => {
            onClose();
            window.setTimeout(() => openWhatsAppLead({ from: "mobile_menu" }), 240);
          }}
          className="mx-4 mt-6 flex h-12 w-[calc(100%-2rem)] items-center justify-center gap-2 rounded-full border-2 border-[#25D366] bg-white font-bold text-[#128C4B]"
        >
          <WhatsAppIcon className="size-5" />
          Chat on WhatsApp
        </button>
        <FootstepTrail size="md" className="ml-4 mt-8 opacity-80" />
      </nav>
    </Drawer>
  );
}
