import { InfoPageView, infoMetadata } from "@/components/info/InfoPageView";

export const metadata = infoMetadata("about");

export default function Page() {
  return <InfoPageView slug="about" />;
}
