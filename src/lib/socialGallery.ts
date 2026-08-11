import { settingBoolean, type PublicSettings } from "@/lib/publicSettings";

export type SocialGallerySource = "instagram" | "pinterest";

export interface SocialGalleryItem {
  id: string;
  imageUrl: string;
  permalink: string;
  alt: string;
}

export interface SocialGalleryStatus {
  enabled: boolean;
  source: SocialGallerySource;
  tokenConfigured: boolean;
  configurationComplete: boolean;
  ready: boolean;
  message: string;
}

export function getSocialGallerySource(value: string | undefined): SocialGallerySource {
  return value === "pinterest" ? "pinterest" : "instagram";
}

export function getSocialGalleryProfileUrl(settings: PublicSettings): string {
  return getSocialGallerySource(settings.social_gallery_source) === "pinterest"
    ? settings.social_pinterest_url.trim()
    : settings.social_instagram_url.trim();
}

function isHttpsUrlForHost(value: string, hosts: string[]): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && hosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

export function isAllowedGalleryImageUrl(source: SocialGallerySource, value: string): boolean {
  return source === "pinterest"
    ? isHttpsUrlForHost(value, ["pinimg.com"])
    : isHttpsUrlForHost(value, ["cdninstagram.com"]);
}

export function isAllowedGalleryPermalink(source: SocialGallerySource, value: string): boolean {
  return source === "pinterest"
    ? isHttpsUrlForHost(value, ["pinterest.com", "pinterest.co.uk"])
    : isHttpsUrlForHost(value, ["instagram.com"]);
}

export function getSocialGalleryStatus(
  settings: PublicSettings,
  tokenConfigured: boolean
): SocialGalleryStatus {
  const source = getSocialGallerySource(settings.social_gallery_source);
  const enabled = settingBoolean(settings.social_gallery_enabled);
  const profileUrl = getSocialGalleryProfileUrl(settings);
  const profileIsValid = isAllowedGalleryPermalink(source, profileUrl);
  const hasInstagramUserId = source !== "instagram" || /^\d+$/.test(settings.social_gallery_instagram_user_id.trim());
  const hasBoard = source !== "pinterest" || /^\d+$/.test(settings.social_gallery_pinterest_board_id.trim());
  const configurationComplete = profileIsValid && hasInstagramUserId && hasBoard;
  const ready = enabled && configurationComplete && tokenConfigured;

  let message = "Social gallery is disabled.";
  if (enabled && !profileIsValid) message = `Add a valid ${source === "pinterest" ? "Pinterest" : "Instagram"} profile URL.`;
  else if (enabled && !hasInstagramUserId) message = "Add the numeric Instagram professional account ID.";
  else if (enabled && !hasBoard) message = "Add the numeric Pinterest board ID.";
  else if (enabled && !tokenConfigured) message = "The provider access token is not configured on the server.";
  else if (ready) message = `Ready to show real ${source === "pinterest" ? "Pinterest pins" : "Instagram media"}.`;

  return { enabled, source, tokenConfigured, configurationComplete, ready, message };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export function parseInstagramGalleryItems(payload: unknown): SocialGalleryItem[] {
  const root = asRecord(payload);
  const rows = Array.isArray(root?.data) ? root.data : [];
  const items: SocialGalleryItem[] = [];
  for (const row of rows) {
    const item = asRecord(row);
    if (!item || typeof item.id !== "string" || typeof item.permalink !== "string") continue;
    const candidate = item.media_type === "VIDEO" ? item.thumbnail_url : item.media_url;
    if (typeof candidate !== "string") continue;
    if (!isAllowedGalleryImageUrl("instagram", candidate) || !isAllowedGalleryPermalink("instagram", item.permalink)) continue;
    items.push({
      id: item.id,
      imageUrl: candidate,
      permalink: item.permalink,
      alt: typeof item.caption === "string" && item.caption.trim()
        ? item.caption.trim().slice(0, 180)
        : "Instagram post",
    });
  }
  return items.slice(0, 6);
}

export function parsePinterestGalleryItems(payload: unknown): SocialGalleryItem[] {
  const root = asRecord(payload);
  const rows = Array.isArray(root?.items) ? root.items : [];
  const items: SocialGalleryItem[] = [];
  for (const row of rows) {
    const item = asRecord(row);
    const media = asRecord(item?.media);
    const images = asRecord(media?.images);
    const image = asRecord(images?.["600x"]) ?? asRecord(images?.["1200x"]);
    if (!item || typeof item.id !== "string" || typeof image?.url !== "string") continue;
    const permalink = `https://www.pinterest.com/pin/${item.id}/`;
    if (!isAllowedGalleryImageUrl("pinterest", image.url)) continue;
    items.push({
      id: item.id,
      imageUrl: image.url,
      permalink,
      alt: typeof item.alt_text === "string" && item.alt_text.trim()
        ? item.alt_text.trim().slice(0, 180)
        : typeof item.title === "string" && item.title.trim()
          ? item.title.trim().slice(0, 180)
          : "Pinterest pin",
    });
  }
  return items.slice(0, 6);
}
