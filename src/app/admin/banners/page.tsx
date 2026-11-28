"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ImageIcon, Megaphone, Plus, Trash2 } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import HeroSlideEditor, {
  type HeroBannerDraft,
  type HeroBannerRecord,
} from "@/components/admin/HeroSlideEditor";
import { useAdminNotifications } from "@/components/admin/AdminNotifications";
import { Skeleton } from "@/components/ui/Skeleton";
import { replaceHeroBannerById } from "@/lib/heroBanners";

interface Announcement {
  id: string;
  message: string;
  link: string;
  sortOrder: number;
  isActive: boolean;
}

const EMPTY_ANNOUNCEMENT = { message: "", link: "/shop", sortOrder: "0" };

function seconds(value: number) {
  return String(Math.round(value / 1000));
}

function bannerPayload(draft: HeroBannerDraft) {
  return {
    ...draft,
    title: draft.title.trim(),
    imageUrl: draft.imageUrl.trim(),
    sortOrder: Number(draft.sortOrder) || 0,
  };
}

function orderedBanners(banners: HeroBannerRecord[]) {
  return [...banners].sort((left, right) => left.sortOrder - right.sortOrder);
}

export default function AdminBannersPage() {
  const router = useRouter();
  const notifications = useAdminNotifications();
  const [banners, setBanners] = useState<HeroBannerRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [announcement, setAnnouncement] = useState(EMPTY_ANNOUNCEMENT);
  const [createKey, setCreateKey] = useState(0);
  const [heroSeconds, setHeroSeconds] = useState("6");
  const [heroEnabled, setHeroEnabled] = useState(true);
  const [announcementSeconds, setAnnouncementSeconds] = useState("5");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<"announcement" | "timing" | "hero-display" | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async (showSkeleton = true) => {
    if (showSkeleton) setLoading(true);
    try {
      const [bannerResponse, announcementResponse] = await Promise.all([
        fetch("/api/admin/banners", { cache: "no-store" }),
        fetch("/api/admin/announcements", { cache: "no-store" }),
      ]);
      if (bannerResponse.status === 401 || announcementResponse.status === 401) {
        router.push("/admin/login");
        return;
      }
      if (!bannerResponse.ok || !announcementResponse.ok) throw new Error("Unable to load storefront content.");
      const [bannerData, announcementData] = await Promise.all([bannerResponse.json(), announcementResponse.json()]);
      setBanners(bannerData.banners ?? []);
      setAnnouncements(announcementData.announcements ?? []);
      setHeroSeconds(seconds(bannerData.autoplayMs ?? 5_500));
      setHeroEnabled(bannerData.heroEnabled !== false);
      setAnnouncementSeconds(seconds(announcementData.autoplayMs ?? 5_000));
      setError("");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Unable to load storefront content.";
      setError(message);
      notifications.error(message);
    } finally {
      if (showSkeleton) setLoading(false);
    }
  }, [notifications, router]);

  useEffect(() => { void load(); }, [load]);

  async function createBanner(draft: HeroBannerDraft) {
    const response = await fetch("/api/admin/banners", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...bannerPayload(draft), isActive: true }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) router.push("/admin/login");
      throw new Error(data.error || "Unable to add Hero slide.");
    }
    const data = await response.json();
    setBanners((current) => orderedBanners([...current, data.banner]));
    setCreateKey((current) => current + 1);
  }

  async function updateBanner(id: string, draft: HeroBannerDraft) {
    const response = await fetch("/api/admin/banners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...bannerPayload(draft) }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) router.push("/admin/login");
      throw new Error(data.error || "Unable to save Hero slide.");
    }
    const data = await response.json();
    setBanners((current) => orderedBanners(replaceHeroBannerById(current, id, data.banner)));
  }

  async function setBannerStatus(item: HeroBannerRecord) {
    const response = await fetch("/api/admin/banners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) router.push("/admin/login");
      throw new Error(data.error || "Unable to update Hero slide visibility.");
    }
    const data = await response.json();
    setBanners((current) => replaceHeroBannerById(current, item.id, data.banner));
    notifications.success(`${item.title} is now ${item.isActive ? "hidden" : "live"}.`);
  }

  async function removeBanner(item: HeroBannerRecord) {
    if (!window.confirm(`Delete “${item.title}”? This cannot be undone.`)) return;
    const response = await fetch(`/api/admin/banners?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) router.push("/admin/login");
      throw new Error(data.error || "Unable to delete Hero slide.");
    }
    setBanners((current) => current.filter((banner) => banner.id !== item.id));
    notifications.success(`${item.title} was deleted.`);
  }

  async function addAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving("announcement");
    setError("");
    try {
      const response = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...announcement, sortOrder: Number(announcement.sortOrder) || 0, isActive: true }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Unable to add announcement.");
      }
      setAnnouncement(EMPTY_ANNOUNCEMENT);
      notifications.success("Announcement added successfully.");
      await load(false);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Unable to add announcement.";
      setError(message);
      notifications.error(message);
    } finally {
      setSaving(null);
    }
  }

  async function saveTiming() {
    if (saving) return;
    const hero = Math.max(2.5, Math.min(30, Number(heroSeconds) || 6));
    const strip = Math.max(2.5, Math.min(30, Number(announcementSeconds) || 5));
    setSaving("timing");
    setError("");
    try {
      const response = await fetch("/api/admin/banners", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hero_autoplay_ms: Math.round(hero * 1000),
          announcement_autoplay_ms: Math.round(strip * 1000),
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Unable to save slideshow timing.");
      }
      setHeroSeconds(String(hero));
      setAnnouncementSeconds(String(strip));
      notifications.success("Slideshow timing saved successfully.");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Unable to save slideshow timing.";
      setError(message);
      notifications.error(message);
    } finally {
      setSaving(null);
    }
  }

  async function saveHeroVisibility(next: boolean) {
    if (saving) return;
    setSaving("hero-display");
    setError("");
    try {
      const response = await fetch("/api/admin/banners", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroEnabled: next }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Unable to update Hero visibility.");
      }
      setHeroEnabled(next);
      notifications.success(next ? "Storefront Hero banners are visible." : "Storefront Hero banners are hidden. Saved slides were not changed.");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Unable to update Hero visibility.";
      setError(message);
      notifications.error(message);
    } finally {
      setSaving(null);
    }
  }

  async function setAnnouncementStatus(item: Announcement) {
    const response = await fetch("/api/admin/announcements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
    });
    if (!response.ok) throw new Error("Unable to update announcement visibility.");
    await load(false);
  }

  async function removeAnnouncement(id: string) {
    if (!window.confirm("Remove this announcement? This cannot be undone.")) return;
    const response = await fetch(`/api/admin/announcements?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!response.ok) throw new Error("Unable to delete announcement.");
    await load(false);
  }

  return (
    <AdminShell>
      <div className="max-w-6xl">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-pink">Storefront content</p>
        <h1 className="mt-1 text-3xl font-black">Banners & announcements</h1>
        <p className="mt-2 max-w-2xl text-sm text-gray-500">Add as many Hero slides and top-strip messages as you need. Active items rotate in their sort order.</p>

        {error && <p role="alert" className="mt-4 border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <section className="mt-8 border border-gray-200 bg-white p-5">
          <div className="flex flex-col gap-4 border-b border-gray-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold">Show storefront hero banners</h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-gray-500">Hide or restore the entire Hero without changing any saved slide, image, link, or active status.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={heroEnabled}
              onClick={() => void saveHeroVisibility(!heroEnabled)}
              disabled={loading || saving !== null}
              className={`flex min-h-11 min-w-28 shrink-0 items-center justify-center rounded-full px-5 text-xs font-black uppercase tracking-wider text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${heroEnabled ? "bg-emerald-600 hover:bg-emerald-700" : "bg-gray-500 hover:bg-gray-600"}`}
            >
              {saving === "hero-display" ? "Saving…" : heroEnabled ? "On" : "Off"}
            </button>
          </div>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="pt-5"><h2 className="font-bold">Rotation timing</h2><p className="mt-1 text-xs text-gray-500">Use 2.5–30 seconds. Motion respects visitors’ reduced-motion preference.</p></div>
            <button type="button" className="btn-primary px-4 py-2 text-xs" onClick={() => void saveTiming()} disabled={saving === "timing"}>{saving === "timing" ? "Saving…" : "Save timing"}</button>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-bold uppercase tracking-wider" htmlFor="hero-seconds">Hero slide duration (seconds)<input id="hero-seconds" min="2.5" max="30" step="0.5" type="number" value={heroSeconds} onChange={(event) => setHeroSeconds(event.target.value)} className="input-field mt-1" /></label>
            <label className="text-xs font-bold uppercase tracking-wider" htmlFor="announcement-seconds">Top announcement duration (seconds)<input id="announcement-seconds" min="2.5" max="30" step="0.5" type="number" value={announcementSeconds} onChange={(event) => setAnnouncementSeconds(event.target.value)} className="input-field mt-1" /></label>
          </div>
        </section>

        <div className="mt-8 grid gap-8 xl:grid-cols-[1.15fr_0.85fr]">
          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-black">Hero slideshow</h2>
              <p className="text-sm text-gray-500">Upload directly to managed image storage or continue using a public HTTPS image URL. Each slide saves independently.</p>
            </div>
            <HeroSlideEditor key={`new-${createKey}`} onSave={createBanner} />
            {loading ? (
              <div className="space-y-3" aria-busy="true" aria-label="Loading Hero slides">{[1, 2].map((item) => <Skeleton key={item} className="h-72 w-full" />)}</div>
            ) : banners.length === 0 ? (
              <Empty icon={ImageIcon} text="No admin-managed Hero slides yet. The storefront is showing its curated fallback." />
            ) : (
              <div className="space-y-4" aria-label="Existing Hero slides">
                {banners.map((item) => (
                  <HeroSlideEditor
                    key={`${item.id}-${item.imageUrl}`}
                    slide={item}
                    onSave={(draft) => updateBanner(item.id, draft)}
                    onToggle={() => setBannerStatus(item)}
                    onDelete={() => removeBanner(item)}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div><h2 className="text-xl font-black">Top announcement bar</h2><p className="text-sm text-gray-500">These are the rotating messages in the pink strip above every store page.</p></div>
            <form className="space-y-3 border border-gray-200 bg-white p-5" onSubmit={addAnnouncement}>
              <label className="block text-xs font-bold uppercase tracking-wider" htmlFor="announcement-message">Message<input id="announcement-message" required value={announcement.message} onChange={(event) => setAnnouncement((value) => ({ ...value, message: event.target.value }))} className="input-field mt-1" placeholder="Free delivery on orders over GH₵300" /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-bold uppercase tracking-wider" htmlFor="announcement-link">Link<input id="announcement-link" required value={announcement.link} onChange={(event) => setAnnouncement((value) => ({ ...value, link: event.target.value }))} className="input-field mt-1" /></label>
                <label className="text-xs font-bold uppercase tracking-wider" htmlFor="announcement-order">Sort order<input id="announcement-order" type="number" min="0" value={announcement.sortOrder} onChange={(event) => setAnnouncement((value) => ({ ...value, sortOrder: event.target.value }))} className="input-field mt-1" /></label>
              </div>
              <button type="submit" className="btn-primary w-full" disabled={saving === "announcement"}>{saving === "announcement" ? "Adding…" : <><Plus size={15} aria-hidden="true" /> Add announcement</>}</button>
            </form>
            {loading ? (
              <div className="space-y-3">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-20 w-full" />)}</div>
            ) : announcements.length === 0 ? (
              <Empty icon={Megaphone} text="No custom announcements yet. The default delivery messages remain visible." />
            ) : announcements.map((item) => (
              <AnnouncementRow
                key={item.id}
                item={item}
                onToggle={() => void setAnnouncementStatus(item).catch((caught) => notifications.error(caught instanceof Error ? caught.message : "Unable to update announcement."))}
                onRemove={() => void removeAnnouncement(item.id).catch((caught) => notifications.error(caught instanceof Error ? caught.message : "Unable to delete announcement."))}
              />
            ))}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}

function Empty({ icon: Icon, text }: { icon: typeof ImageIcon; text: string }) {
  return <div className="border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500"><Icon className="mx-auto mb-2 text-gray-300" size={28} aria-hidden="true" />{text}</div>;
}

function AnnouncementRow({ item, onToggle, onRemove }: { item: Announcement; onToggle: () => void; onRemove: () => void }) {
  return (
    <article className="flex gap-3 border border-gray-200 bg-white p-3">
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-sm font-bold">{item.message}</h3>
        <p className="mt-1 truncate text-xs text-gray-500">Order {item.sortOrder} · {item.link}</p>
        <p className={`mt-2 text-[10px] font-bold uppercase tracking-wider ${item.isActive ? "text-green-600" : "text-gray-400"}`}>{item.isActive ? "Live" : "Hidden"}</p>
      </div>
      <div className="flex items-start gap-1">
        <button type="button" onClick={onToggle} className="p-2 text-gray-500 hover:bg-gray-100" aria-label={item.isActive ? `Hide ${item.message}` : `Show ${item.message}`}>{item.isActive ? "Hide" : "Show"}</button>
        <button type="button" onClick={onRemove} className="p-2 text-red-500 hover:bg-red-50" aria-label={`Delete ${item.message}`}><Trash2 size={16} aria-hidden="true" /></button>
      </div>
    </article>
  );
}
