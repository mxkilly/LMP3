import type { Metadata } from "next";
import LegalPolicyPage from "@/components/legal/LegalPolicyPage";
import { getLegalPolicyPageData } from "@/lib/legalPolicies.server";

const title = "Privacy Policy";
const description = "How LAMPSI collects, uses, shares and protects customer and website information.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/privacy-policy" },
  openGraph: { title, description, url: "/privacy-policy", type: "website" },
};
export const dynamic = "force-dynamic";

export default async function PrivacyPolicyPage() {
  return <LegalPolicyPage policy={await getLegalPolicyPageData("privacy")} />;
}
