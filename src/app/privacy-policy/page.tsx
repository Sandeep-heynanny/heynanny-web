import { InfoPageView, infoMetadata } from "@/components/info/InfoPageView";

export const metadata = infoMetadata("privacy-policy");

export default function Page() {
  return <InfoPageView slug="privacy-policy" />;
}
