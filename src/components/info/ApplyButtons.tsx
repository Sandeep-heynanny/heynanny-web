import { Phone } from "lucide-react";

import { WhatsAppIcon } from "@/components/whatsapp/WhatsAppLead";
import { CAREGIVER_PHONE } from "@/config/info-pages";
import { caregiverWhatsappUrl } from "@/config/contact";

const display = `+91 ${CAREGIVER_PHONE.slice(2, 7)} ${CAREGIVER_PHONE.slice(7)}`;

/** "Call to apply" + WhatsApp, used on the Become a Caregiver page. */
export function ApplyButtons() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <a
        href={`tel:+${CAREGIVER_PHONE}`}
        className="inline-flex h-12 items-center gap-2 rounded-full bg-plum px-6 font-semibold text-milk shadow-[0_8px_20px_-10px_rgb(33_40_66/0.6)] transition hover:bg-plum-soft"
      >
        <Phone className="size-4" aria-hidden="true" />
        Call to apply: {display}
      </a>
      <a
        href={caregiverWhatsappUrl("Hi HeyNanny, I would like to apply as a caregiver.")}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-[#25D366] bg-white px-5 font-bold text-[#128C4B] transition hover:bg-[#25D366]/10"
      >
        <WhatsAppIcon className="size-5" />
        WhatsApp us
      </a>
    </div>
  );
}
