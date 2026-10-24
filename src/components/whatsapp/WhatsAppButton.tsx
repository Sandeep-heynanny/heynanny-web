"use client";

import { openWhatsAppLead, WhatsAppIcon, type WhatsAppCareType } from "@/components/whatsapp/WhatsAppLead";

/** "Chat on WhatsApp" button that opens the WhatsApp enquiry panel. */
export function WhatsAppButton({
  label = "Chat on WhatsApp",
  careType,
  from,
  tone = "outline",
  size = "md",
  className = "",
}: {
  label?: string;
  careType?: WhatsAppCareType;
  /** Where the button is, for analytics. */
  from: string;
  tone?: "outline" | "solid" | "milk";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const tones = {
    outline: "border-2 border-[#25D366] bg-white text-[#128C4B] hover:bg-[#25D366]/10",
    solid: "bg-[#25D366] text-white hover:bg-[#1fb957]",
    milk: "border-2 border-milk/70 bg-transparent text-milk hover:bg-milk/10",
  } as const;
  const sizes = { sm: "h-9 px-4 text-sm", md: "h-11 px-5 text-sm", lg: "h-12 px-6 text-base" } as const;
  return (
    <button
      type="button"
      onClick={() => openWhatsAppLead({ careType, from })}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${tones[tone]} ${sizes[size]} ${className}`}
    >
      <WhatsAppIcon className={size === "sm" ? "size-4" : "size-5"} />
      {label}
    </button>
  );
}
