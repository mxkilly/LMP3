import type { Metadata } from "next";
import LegalPolicyPage from "@/components/legal/LegalPolicyPage";
import { getLegalPolicyPageData } from "@/lib/legalPolicies.server";

const title = "Terms of Service";
const description = "The terms governing use of the LAMPSI store, orders, payments, delivery and customer accounts.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/terms" },
  openGraph: { title, description, url: "/terms", type: "website" },
};
export const dynamic = "force-dynamic";

export default async function TermsPage() {
  return <LegalPolicyPage policy={await getLegalPolicyPageData("terms")} />;
}
