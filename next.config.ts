import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Legal documents are the signed PDFs in public/legal/, served as-is.
  async redirects() {
    return [
      { source: "/terms", destination: "/legal/HeyNanny-Terms-and-Conditions.pdf", permanent: false },
      { source: "/privacy-policy", destination: "/legal/HeyNanny-Privacy-Policy.pdf", permanent: false },
      { source: "/refund-policy", destination: "/legal/HeyNanny-Refund-and-Cancellation-Policy.pdf", permanent: false },
    ];
  },
};

export default nextConfig;
