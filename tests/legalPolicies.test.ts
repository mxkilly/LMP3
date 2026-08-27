import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  LEGAL_MINIMUM_RETURN_DAYS,
  LEGAL_POLICY_DEFINITIONS,
  legalReturnWindow,
  mapLegalPolicyRows,
  prepareLegalContactWrite,
  prepareLegalPolicyWrite,
  resolveLegalPolicyTokens,
  validateLegalPolicyContent,
} from "../src/lib/legalPolicies.ts";
import { mergePublicSettings } from "../src/lib/publicSettings.ts";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

const canonicalPaths = [
  "/terms",
  "/delivery-policy",
  "/refund-cancellation-policy",
  "/privacy-policy",
];

test("four complete ready-to-publish legal defaults use canonical public routes", () => {
  assert.equal(LEGAL_POLICY_DEFINITIONS.length, 4);
  assert.deepEqual(LEGAL_POLICY_DEFINITIONS.map((policy) => policy.canonicalPath), canonicalPaths);
  for (const policy of LEGAL_POLICY_DEFINITIONS) {
    assert.equal(validateLegalPolicyContent(policy.defaultContent), null, `${policy.title} default must pass validation`);
    assert.ok(policy.defaultContent.length > 2_000, `${policy.title} must be substantive`);
    assert.doesNotMatch(policy.defaultContent, /operational template|qualified adviser|legal advice/i);
  }
  const refund = LEGAL_POLICY_DEFINITIONS.find((policy) => policy.id === "refundCancellation");
  assert.match(refund?.defaultContent ?? "", /14 days after receiving the goods/i);
  assert.match(refund?.defaultContent ?? "", /direct cost of returning the goods/i);
  assert.doesNotMatch(refund?.defaultContent ?? "", /final sale may|tags and packaging required|hygiene seal/i);
  const privacy = LEGAL_POLICY_DEFINITIONS.find((policy) => policy.id === "privacy");
  assert.match(privacy?.defaultContent ?? "", /coarse country and city information/i);
  assert.equal(LEGAL_MINIMUM_RETURN_DAYS, 14);
  assert.equal(legalReturnWindow("7"), 14);
  assert.equal(legalReturnWindow("30"), 30);
});

test("contact and identity tokens resolve without exposing placeholders", () => {
  const settings = mergePublicSettings({
    site_name: "LAMPSI",
    legal_business_name: "Verified LAMPSI Business",
    contact_email: "support@example.com",
    privacy_contact_email: "privacy@example.com",
    contact_phone: "+233 24 000 0000",
    contact_whatsapp: "233240000000",
    contact_address: "Accra, Ghana",
    returns_address: "Returns Desk, Accra",
  });
  const resolved = resolveLegalPolicyTokens(
    "{{LEGAL_BUSINESS_NAME}} | {{BUSINESS_IDENTITY}} | {{SUPPORT_EMAIL}} | {{SUPPORT_PHONE}} | {{BUSINESS_ADDRESS}} | {{PRIVACY_EMAIL_OR_SUPPORT_EMAIL}} | {{SITE_URL}}",
    settings,
    "https://www.lampsigh.com"
  );
  assert.match(resolved, /Verified LAMPSI Business/);
  assert.match(resolved, /Verified LAMPSI Business, trading as LAMPSI/);
  assert.match(resolved, /support@example\.com/);
  assert.match(resolved, /privacy@example\.com/);
  assert.match(resolved, /https:\/\/www\.lampsigh\.com/);
  assert.doesNotMatch(resolved, /\{\{[^}]+\}\}/);
});

test("policy write validation rejects empty, short, raw-HTML and disclaimer content", () => {
  assert.ok(validateLegalPolicyContent("")?.includes("at least"));
  assert.ok(validateLegalPolicyContent("## Short\n\nNot enough")?.includes("at least"));

  const valid = LEGAL_POLICY_DEFINITIONS[0].defaultContent;
  assert.equal(prepareLegalPolicyWrite({ policyId: "terms", content: valid }).ok, true);

  const html = `${valid}\n\n<script>alert('xss')</script>`;
  const htmlResult = prepareLegalPolicyWrite({ policyId: "terms", content: html });
  assert.equal(htmlResult.ok, false);
  if (!htmlResult.ok) assert.match(htmlResult.fieldErrors.content, /Raw HTML/);

  const disclaimer = `${valid}\n\nThis policy is an operational template that must be checked by a qualified adviser against actual business practices.`;
  const disclaimerResult = prepareLegalPolicyWrite({ policyId: "terms", content: disclaimer });
  assert.equal(disclaimerResult.ok, false);
  if (!disclaimerResult.ok) assert.match(disclaimerResult.fieldErrors.content, /template disclaimer/);
});

test("legal contact validation normalizes WhatsApp and rejects unsafe or invalid fields", () => {
  const valid = prepareLegalContactWrite({
    contact_email: "support@example.com",
    privacy_contact_email: "privacy@example.com",
    contact_phone: "+233 24 000 0000",
    contact_whatsapp: "+233 24 000 0000",
    contact_address: "Accra, Ghana",
    returns_address: "Returns Desk, Accra",
    legal_business_name: "LAMPSI Retail",
    legal_registration_details: "",
  });
  assert.equal(valid.ok, true);
  if (valid.ok) assert.equal(valid.contacts.contact_whatsapp, "233240000000");

  const invalid = prepareLegalContactWrite({
    contact_email: "not-an-email",
    privacy_contact_email: "",
    contact_phone: "<img src=x>",
    contact_whatsapp: "123",
    contact_address: "Accra",
    returns_address: "Accra",
    legal_business_name: "LAMPSI",
    legal_registration_details: "",
  });
  assert.equal(invalid.ok, false);
  if (!invalid.ok) {
    assert.ok(invalid.fieldErrors.contact_email);
    assert.ok(invalid.fieldErrors.contact_phone);
    assert.ok(invalid.fieldErrors.contact_whatsapp);
  }
});

test("stored policies map back to the editor and absent rows retain complete defaults", () => {
  const savedContent = LEGAL_POLICY_DEFINITIONS[0].defaultContent.replace("## 1. About LAMPSI", "## 1. About Our Store");
  const updatedAt = new Date("2026-08-25T12:00:00.000Z");
  const mapped = mapLegalPolicyRows([{ key: "legal_policy_terms", value: savedContent, updatedAt }]);
  const terms = mapped.find((policy) => policy.id === "terms");
  const delivery = mapped.find((policy) => policy.id === "delivery");
  assert.equal(terms?.content, savedContent);
  assert.equal(terms?.updatedAt, updatedAt.toISOString());
  assert.equal(terms?.usingDefault, false);
  assert.equal(delivery?.content, LEGAL_POLICY_DEFINITIONS.find((policy) => policy.id === "delivery")?.defaultContent);
  assert.equal(delivery?.usingDefault, true);
});

test("canonical legal pages are auth-free dynamic server pages with full metadata", async () => {
  const routes = [
    ["src/app/(store)/terms/page.tsx", "/terms"],
    ["src/app/(store)/delivery-policy/page.tsx", "/delivery-policy"],
    ["src/app/(store)/refund-cancellation-policy/page.tsx", "/refund-cancellation-policy"],
    ["src/app/(store)/privacy-policy/page.tsx", "/privacy-policy"],
  ] as const;
  for (const [path, canonical] of routes) {
    const page = await source(path);
    assert.doesNotMatch(page, /["']use client["']/);
    assert.doesNotMatch(page, /requireAdmin|getSession|redirect\(["']\/auth/);
    assert.match(page, /dynamic = "force-dynamic"/);
    assert.match(page, /getLegalPolicyPageData/);
    assert.match(page, new RegExp(`canonical: "${canonical.replace(/[/-]/g, "\\$&")}"`));
    assert.match(page, /openGraph:[\s\S]*url:/);
    assert.match(page, /description/);
  }

  const [server, layout, proxy] = await Promise.all([
    source("src/lib/legalPolicies.server.ts"),
    source("src/app/(store)/layout.tsx"),
    source("src/proxy.ts"),
  ]);
  assert.match(server, /prisma\.siteSetting\.findMany/);
  assert.match(server, /definition\.defaultContent/);
  assert.match(server, /resolveLegalPolicyTokens/);
  assert.match(server, /LEGAL_CONTACT_UPDATED_SETTING_KEY/);
  for (const path of [...canonicalPaths, "/shipping", "/returns", "/privacy"]) {
    assert.match(layout, new RegExp(path.replace(/[/-]/g, "\\$&")), `${path} must remain public during maintenance`);
  }
  assert.match(layout, /maintenanceMode && !MAINTENANCE_PUBLIC_PATHS\.has\(requestPath\)/);
  assert.match(proxy, /requestHeaders\.set\("x-lampsi-pathname", request\.nextUrl\.pathname\)/);
});

test("legacy policy routes permanently redirect to canonical policy URLs", async () => {
  const legacy = [
    ["src/app/(store)/shipping/page.tsx", "/delivery-policy"],
    ["src/app/(store)/returns/page.tsx", "/refund-cancellation-policy"],
    ["src/app/(store)/privacy/page.tsx", "/privacy-policy"],
  ] as const;
  for (const [path, destination] of legacy) {
    const page = await source(path);
    assert.match(page, /permanentRedirect/);
    assert.match(page, new RegExp(destination.replace(/[/-]/g, "\\$&")));
  }
});

test("Admin legal API requires an Admin and persists policy/contact SiteSettings", async () => {
  const [route, editor, contactEditor] = await Promise.all([
    source("src/app/api/admin/legal-policies/route.ts"),
    source("src/app/admin/settings/legal/page.tsx"),
    source("src/components/admin/LegalContactForm.tsx"),
  ]);
  assert.equal((route.match(/requireAdmin\(req\)/g) ?? []).length, 2);
  assert.match(route, /status: 401/);
  assert.match(route, /prisma\.siteSetting\.upsert/);
  assert.match(route, /prisma\.\$transaction/);
  assert.match(route, /LEGAL_CONTACT_UPDATED_SETTING_KEY/);
  for (const path of [...canonicalPaths, "/shipping", "/returns", "/privacy"]) assert.match(route, new RegExp(path.replace(/[/-]/g, "\\$&")));
  assert.match(editor, /saved successfully/);
  assert.match(editor, /View public page|LegalPolicyEditor/);
  assert.match(contactEditor, /Privacy Contact Email/);
  assert.match(contactEditor, /Registration \/ Legal Status/);
});

test("footer, checkout and sitemap expose all canonical policy links", async () => {
  const [footer, checkout, sitemap, settingsPage, settingsLogic] = await Promise.all([
    source("src/components/layout/Footer.tsx"),
    source("src/app/(store)/checkout/page.tsx"),
    source("src/app/sitemap.ts"),
    source("src/app/admin/settings/page.tsx"),
    source("src/lib/adminSettings.ts"),
  ]);
  for (const path of canonicalPaths) {
    assert.match(footer, new RegExp(path.replace(/[/-]/g, "\\$&")));
    assert.match(checkout, new RegExp(path.replace(/[/-]/g, "\\$&")));
    assert.match(sitemap, new RegExp(path.replace(/[/-]/g, "\\$&")));
  }
  assert.ok(footer.indexOf("LEGAL_LINKS.map") < footer.indexOf("aria-hidden={!showLinks}"), "guaranteed legal links must render outside the collapsible Site Links region");
  assert.match(checkout, /By placing your order, you agree to the/);
  assert.match(checkout, /Delivery and returns are subject to our/);
  assert.match(checkout, /online change-of-mind cancellation window/);
  assert.doesNotMatch(sitemap, /"\/shipping"|"\/returns"|"\/privacy"/);
  assert.match(settingsPage, /!LEGAL_CONTACT_SETTING_KEYS\.has\(key\)/, "general Settings saves must not overwrite the dedicated legal contact editor");
  assert.match(settingsLogic, /PUBLIC_SETTING_KEYS\.filter\(\(key\) => !LEGAL_CONTACT_SETTING_KEYS\.has\(key\)\)/, "the general Settings API must reject legal contact ownership even from stale clients");
});

test("the forbidden customer-facing disclaimer is absent from legal sources", async () => {
  const files = await Promise.all([
    source("src/lib/legalPolicies.ts"),
    source("src/components/legal/LegalPolicyPage.tsx"),
    source("src/app/(store)/terms/page.tsx"),
    source("src/app/(store)/delivery-policy/page.tsx"),
    source("src/app/(store)/refund-cancellation-policy/page.tsx"),
    source("src/app/(store)/privacy-policy/page.tsx"),
  ]);
  assert.doesNotMatch(files.join("\n"), /These terms are an operational template and should be reviewed by a qualified adviser for the store(?:'|&apos;)s actual business practices and jurisdiction\./i);
  assert.doesNotMatch(files.join("\n"), /store operator should review|before relying on it as legal advice/i);
});
