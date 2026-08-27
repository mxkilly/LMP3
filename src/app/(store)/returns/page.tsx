import { permanentRedirect } from "next/navigation";

export default function LegacyReturnsPage() {
  permanentRedirect("/refund-cancellation-policy");
}
