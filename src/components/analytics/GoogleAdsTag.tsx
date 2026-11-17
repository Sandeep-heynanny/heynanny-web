import Script from "next/script";

import { GOOGLE_ADS_ID } from "@/config/site";

/**
 * Google Ads tag (gtag.js), as given by Google Ads → "Install manually".
 * Rendered once in the root layout so it is on every page. Firebase Analytics
 * shares the same `dataLayer`/`gtag`, so GA keeps working alongside it.
 */
export function GoogleAdsTag() {
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`} strategy="afterInteractive" />
      <Script id="google-ads-tag" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GOOGLE_ADS_ID}');`}
      </Script>
    </>
  );
}
