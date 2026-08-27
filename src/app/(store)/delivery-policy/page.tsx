import type { Metadata } from "next";
import LegalPolicyPage from "@/components/legal/LegalPolicyPage";
import { getLegalPolicyPageData } from "@/lib/legalPolicies.server";

const title = "Delivery Policy";
const description = "How LAMPSI delivery, pickup, charges, timing, tracking and failed delivery are handled.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/delivery-policy" },
  openGraph: { title, description, url: "/delivery-policy", type: "website" },
};
export const dynamic = "force-dynamic";

export default async function DeliveryPolicyPage() {
  return <LegalPolicyPage policy={await getLegalPolicyPageData("delivery")} />;
}
