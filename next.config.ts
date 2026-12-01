import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The agreement template is read from disk by the app's agreement routes.
  outputFileTracingIncludes: {
    "/api/app/agreement/**": ["./private/agreement/**"],
  },
  async redirects() {
    return [
      // Terms, privacy, refund, safety, about and caregiver info are web pages now (src/content/pages);
      // the old PDF links forward to them.
      { source: "/legal/HeyNanny-Terms-and-Conditions.pdf", destination: "/terms", permanent: true },
      { source: "/legal/HeyNanny-Privacy-Policy.pdf", destination: "/privacy-policy", permanent: true },
      { source: "/legal/HeyNanny-Refund-and-Cancellation-Policy.pdf", destination: "/refund-policy", permanent: true },
      { source: "/caregivers/HeyNanny-Become-a-Caregiver.pdf", destination: "/become-a-caregiver", permanent: true },
      // The separate service and area landing pages were merged into one page (Oct 2026).
      { source: "/japa-nanny-bangalore", destination: "/nanny-services-bangalore", permanent: true },
      { source: "/live-in-nanny-bangalore", destination: "/nanny-services-bangalore", permanent: true },
      { source: "/day-nanny-bangalore", destination: "/nanny-services-bangalore", permanent: true },
      { source: "/nanny-in-hsr-layout", destination: "/nanny-services-bangalore", permanent: true },
      { source: "/nanny-in-koramangala", destination: "/nanny-services-bangalore", permanent: true },
      { source: "/nanny-in-bellandur", destination: "/nanny-services-bangalore", permanent: true },
      { source: "/nanny-in-btm-layout", destination: "/nanny-services-bangalore", permanent: true },
      { source: "/nanny-in-electronic-city", destination: "/nanny-services-bangalore", permanent: true },
      { source: "/nanny-in-sarjapur-road", destination: "/nanny-services-bangalore", permanent: true },
      { source: "/nanny-in-whitefield", destination: "/nanny-services-bangalore", permanent: true },
      { source: "/nanny-in-marathahalli", destination: "/nanny-services-bangalore", permanent: true },
    ];
  },
};

export default nextConfig;
