import { prisma } from "@/lib/prisma";
import {
  mergePublicSettings,
  PUBLIC_SETTING_KEYS,
  type PublicSettings,
} from "@/lib/publicSettings";

export async function getPublicSettings(): Promise<PublicSettings> {
  try {
    const rows = await prisma.siteSetting.findMany({
      where: { key: { in: PUBLIC_SETTING_KEYS } },
    });
    return mergePublicSettings(
      Object.fromEntries(rows.map((row) => [row.key, row.value]))
    );
  } catch {
    return mergePublicSettings();
  }
}

export async function getSettingMap(keys: string[]): Promise<Record<string, string>> {
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: keys } } });
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}
