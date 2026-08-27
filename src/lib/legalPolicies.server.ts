import { prisma } from "@/lib/prisma";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { getSiteUrl } from "@/lib/siteUrl";
import {
  getLegalPolicyDefinition,
  LEGAL_CONTACT_UPDATED_SETTING_KEY,
  LEGAL_DEFAULT_EFFECTIVE_DATE,
  legalContactsFromSettings,
  resolveLegalPolicyTokens,
  type LegalContactSettings,
  type LegalPolicyId,
} from "@/lib/legalPolicies";

export interface LegalPolicyPageData {
  id: LegalPolicyId;
  title: string;
  description: string;
  canonicalPath: string;
  content: string;
  effectiveDate: Date;
  lastUpdated: Date;
  contacts: LegalContactSettings;
  siteName: string;
}

export async function getLegalPolicyPageData(id: LegalPolicyId): Promise<LegalPolicyPageData> {
  const definition = getLegalPolicyDefinition(id);
  const [settings, rows] = await Promise.all([
    getPublicSettings(),
    prisma.siteSetting.findMany({
      where: { key: { in: [definition.settingKey, LEGAL_CONTACT_UPDATED_SETTING_KEY] } },
    }).catch(() => []),
  ]);
  const stored = rows.find((row) => row.key === definition.settingKey);
  const contactUpdated = rows.find((row) => row.key === LEGAL_CONTACT_UPDATED_SETTING_KEY)?.updatedAt;
  const rawContent = stored?.value.trim() || definition.defaultContent;
  const effectiveDate = new Date(`${LEGAL_DEFAULT_EFFECTIVE_DATE}T00:00:00Z`);

  return {
    id,
    title: definition.title,
    description: definition.description,
    canonicalPath: definition.canonicalPath,
    content: resolveLegalPolicyTokens(rawContent, settings, getSiteUrl()),
    effectiveDate,
    lastUpdated: new Date(Math.max((stored?.updatedAt ?? effectiveDate).getTime(), contactUpdated?.getTime() ?? 0)),
    contacts: legalContactsFromSettings(settings),
    siteName: settings.site_name,
  };
}
