import "server-only";

import { getPublicSettings } from "@/lib/siteSettings.server";
import {
  getSocialGalleryProfileUrl,
  getSocialGallerySource,
  getSocialGalleryStatus,
  parseInstagramGalleryItems,
  parsePinterestGalleryItems,
  type SocialGalleryItem,
  type SocialGalleryStatus,
} from "@/lib/socialGallery";
import type { PublicSettings } from "@/lib/publicSettings";

const GALLERY_REVALIDATE_SECONDS = 900;

function tokenForSettings(settings: PublicSettings): string {
  return getSocialGallerySource(settings.social_gallery_source) === "pinterest"
    ? process.env.PINTEREST_GALLERY_ACCESS_TOKEN?.trim() ?? ""
    : process.env.INSTAGRAM_GALLERY_ACCESS_TOKEN?.trim() ?? "";
}

export function getSocialGalleryAdminStatus(settings: PublicSettings): SocialGalleryStatus {
  return getSocialGalleryStatus(settings, Boolean(tokenForSettings(settings)));
}

async function fetchInstagramItems(token: string, userId: string): Promise<SocialGalleryItem[]> {
  const configuredVersion = process.env.INSTAGRAM_GALLERY_API_VERSION?.trim();
  const apiVersion = configuredVersion && /^v\d+\.\d+$/.test(configuredVersion) ? configuredVersion : "v24.0";
  const endpoint = new URL(`https://graph.instagram.com/${apiVersion}/${encodeURIComponent(userId)}/media`);
  endpoint.searchParams.set("fields", "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp");
  endpoint.searchParams.set("limit", "6");
  const response = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${token}` },
    next: { revalidate: GALLERY_REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) return [];
  return parseInstagramGalleryItems(await response.json());
}

async function fetchPinterestItems(token: string, boardId: string): Promise<SocialGalleryItem[]> {
  const endpoint = new URL(`https://api.pinterest.com/v5/boards/${encodeURIComponent(boardId)}/pins`);
  endpoint.searchParams.set("page_size", "6");
  const response = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${token}` },
    next: { revalidate: GALLERY_REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) return [];
  return parsePinterestGalleryItems(await response.json());
}

export async function getSocialGallery(): Promise<{
  items: SocialGalleryItem[];
  status: SocialGalleryStatus;
  profileUrl: string;
  accountLabel: string;
}> {
  const settings = await getPublicSettings();
  const token = tokenForSettings(settings);
  const status = getSocialGalleryStatus(settings, Boolean(token));
  const profileUrl = getSocialGalleryProfileUrl(settings);
  const accountLabel = settings.social_gallery_account_label.trim() || (status.source === "pinterest" ? "Pinterest" : "Instagram");

  if (!status.ready) return { items: [], status, profileUrl, accountLabel };

  try {
    const items = status.source === "pinterest"
      ? await fetchPinterestItems(token, settings.social_gallery_pinterest_board_id.trim())
      : await fetchInstagramItems(token, settings.social_gallery_instagram_user_id.trim());
    return { items, status, profileUrl, accountLabel };
  } catch {
    return { items: [], status, profileUrl, accountLabel };
  }
}
