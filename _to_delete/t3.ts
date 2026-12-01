import { writeFileSync } from "node:fs";
import { agreementTerms, renderAgreementPdf } from "./src/lib/server/agreement";
const d = {
  customer: { name: "Ananya Rao", phone: "+919900011223" },
  intake: { customerName: "Ananya Rao", careType: "Day Nanny", location: "Flat 402, Sona Vistaas Apartment, 14th Cross, HSR Layout Sector 4, Bengaluru, Karnataka 560102", workingHours: "9 Hrs", startTime: "09:00", plan: { label: "Together", detail: "3 months" } },
  placement: { startDate: "2026-12-01", nanny: { name: "Sunita K.", phone: "+919845012345" } },
  travel: { reachedSiteAt: new Date("2026-12-01T03:25:00Z") },
  agreement: { salary: 16000, weeklyOff: "4 per month", email: "ananya@example.com" },
};
const t = agreementTerms(d);
console.log(t);
renderAgreementPdf(t, { name: "Ananya Rao", email: "ananya@example.com", address: t.address, phone: t.customerPhone, at: new Date(), ip: null, caseRef: "SRV-40QQXI", via: "whatsapp", note: "Replied I accept on WhatsApp", recordedBy: "vishwas@heynanny.in" }).then((b) => { writeFileSync("agreement-sample-tmp.pdf", b); console.log("ok", b.length); });
