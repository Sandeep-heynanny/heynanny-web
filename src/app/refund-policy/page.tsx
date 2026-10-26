import { InfoPageView, infoMetadata } from "@/components/info/InfoPageView";

export const metadata = infoMetadata("refund-policy");

export default function Page() {
  return <InfoPageView slug="refund-policy" />;
}
