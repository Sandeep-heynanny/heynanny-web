import { InfoPageView, infoMetadata } from "@/components/info/InfoPageView";

export const metadata = infoMetadata("terms");

export default function Page() {
  return <InfoPageView slug="terms" />;
}
