"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { CurrentLocation } from "@/components/hero/CurrentLocation";
import { Logo } from "@/components/layout/Logo";
import { MobileNav } from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/Button";
import { NAV_LINKS } from "@/config/content";
import { useActiveSection } from "@/hooks/useActiveSection";
import { openWhatsAppLead, WhatsAppIcon } from "@/components/whatsapp/WhatsAppLead";
import { useBooking } from "@/providers/BookingProvider";

export function Header() {
  const { openBooking } = useBooking();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const active = useActiveSection(NAV_LINKS.map((l) => l.href.replace("/#", "")));

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-[background-color,box-shadow,border-color] duration-300 ${
        scrolled
          ? "border-b border-line/80 bg-milk/90 shadow-[0_6px_24px_-18px_rgb(33_40_66/0.35)] backdrop-blur-md"
          : "border-b border-transparent bg-milk/60 backdrop-blur-sm"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="HeyNanny home" className="shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-plum">
          <Logo priority className="h-11 w-auto lg:h-12" />
        </Link>

        <nav aria-label="Main" className="ml-4 hidden flex-1 xl:ml-10 lg:block">
          <ul className="flex items-center gap-6 text-sm font-medium xl:gap-8">
            {NAV_LINKS.map((l) => {
              const isActive = active === l.href.replace("/#", "");
              return (
                <li key={l.href}>
                  <a
                    href={l.href}
                    aria-current={isActive ? "location" : undefined}
                    className={`relative py-2 transition-colors hover:text-plum ${isActive ? "text-plum" : "text-muted"}`}
                  >
                    {l.label}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-plum transition-transform duration-200 ${
                        isActive ? "scale-x-100" : "scale-x-0"
                      }`}
                    />
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:block">
            <CurrentLocation />
          </div>
          <div className="sm:hidden">
            <CurrentLocation compact />
          </div>
          <button
            type="button"
            onClick={() => openWhatsAppLead({ from: "header" })}
            aria-label="Chat with us on WhatsApp"
            title="Chat on WhatsApp"
            className="hidden size-10 place-items-center rounded-full border-2 border-[#25D366] bg-white text-[#25D366] transition hover:bg-[#25D366]/10 focus-visible:outline-2 focus-visible:outline-plum md:grid"
          >
            <WhatsAppIcon className="size-5" />
          </button>
          <div className="hidden md:block">
            <Button arrow onClick={() => openBooking({ source: "header" })} size="md">
              Book a Nanny
            </Button>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-haspopup="dialog"
            className="grid size-10 place-items-center rounded-full border border-line bg-paper/90 text-plum transition hover:border-rose/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum lg:hidden"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <MobileNav open={menuOpen} onClose={() => setMenuOpen(false)} />
    </header>
  );
}
