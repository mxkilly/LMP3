import type { Metadata } from "next";
import LegalPolicyPage from "@/components/legal/LegalPolicyPage";
import { getLegalPolicyPageData } from "@/lib/legalPolicies.server";

const title = "Refund & Cancellation Policy";
const description = "Cancellation, return, exchange and refund rights for purchases from LAMPSI.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/refund-cancellation-policy" },
  openGraph: { title, description, url: "/refund-cancellation-policy", type: "website" },
};
export const dynamic = "force-dynamic";

export default async function RefundCancellationPolicyPage() {
  return <LegalPolicyPage policy={await getLegalPolicyPageData("refundCancellation")} />;
}
