import { InfoPageView, infoMetadata } from "@/components/info/InfoPageView";

export const metadata = infoMetadata("safety");

export default function Page() {
  return <InfoPageView slug="safety" />;
}
