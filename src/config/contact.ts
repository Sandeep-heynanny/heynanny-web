/** HeyNanny WhatsApp enquiries number (country code + number, digits only). */
export const WHATSAPP_NUMBER = "917204951999";

export function whatsappUrl(text: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}
