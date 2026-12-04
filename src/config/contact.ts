/** HeyNanny WhatsApp enquiries number (country code + number, digits only). */
export const WHATSAPP_NUMBER = "917204951999";

export function whatsappUrl(text: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

/** Caregiver hiring line (call + WhatsApp), shown on Become a Caregiver. */
export const CAREGIVER_NUMBER = "917795259003";

export function caregiverWhatsappUrl(text: string) {
  return `https://wa.me/${CAREGIVER_NUMBER}?text=${encodeURIComponent(text)}`;
}
