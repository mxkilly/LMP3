"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Eye, EyeOff, ImageIcon, Megaphone, Plus, Trash2 } from "lucide-react";
import AdminNav from "@/components/admin/AdminNav";
import { Skeleton } from "@/components/ui/Skeleton";

interface Banner {
  id: string; title: string; subtitle: string | null; imageUrl: string; link: string | null; ctaText: string;
  secondaryLink: string | null; secondaryCtaText: string | null; sortOrder: number; isActive: boolean;
}
interface Announcement { id: string; message: string; link: string; sortOrder: number; isActive: boolean; }

const EMPTY_BANNER = { title: "", subtitle: "", imageUrl: "", link: "/shop", ctaText: "Shop Now", secondaryLink: "", secondaryCtaText: "", sortOrder: "0" };
const EMPTY_ANNOUNCEMENT = { message: "", link: "/shop", sortOrder: "0" };

function seconds(value: number) {
  return String(Math.round(value / 1000));
}

export default function AdminBannersPage() {
  const router = useRouter();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [banner, setBanner] = useState(EMPTY_BANNER);
  const [announcement, setAnnouncement] = useState(EMPTY_ANNOUNCEMENT);
  const [heroSeconds, setHeroSeconds] = useState("6");
  const [announcementSeconds, setAnnouncementSeconds] = useState("5");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<"banner" | "announcement" | "timing" | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bannerResponse, announcementResponse] = await Promise.all([
        fetch("/api/admin/banners", { cache: "no-store" }),
        fetch("/api/admin/announcements", { cache: "no-store" }),
      ]);
      if (bannerResponse.status === 401 || announcementResponse.status === 401) {
        router.push("/admin/login");
        return;
      }
      const [bannerData, announcementData] = await Promise.all([bannerResponse.json(), announcementResponse.json()]);
      setBanners(bannerData.banners ?? []);
      setAnnouncements(announcementData.announcements ?? []);
      setHeroSeconds(seconds(bannerData.autoplayMs ?? 5_500));
      setAnnouncementSeconds(seconds(announcementData.autoplayMs ?? 5_000));
    } catch {
      setError("Unable to load storefront content.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  async function addBanner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving("banner"); setError("");
    try {
      const response = await fetch("/api/admin/banners", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...banner, sortOrder: Number(banner.sortOrder) || 0, isActive: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to add slide.");
      setBanner(EMPTY_BANNER);
      await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to add slide."); }
    finally { setSaving(null); }
  }

  async function addAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving("announcement"); setError("");
    try {
      const response = await fetch("/api/admin/announcements", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...announcement, sortOrder: Number(announcement.sortOrder) || 0, isActive: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to add announcement.");
      setAnnouncement(EMPTY_ANNOUNCEMENT);
      await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to add announcement."); }
    finally { setSaving(null); }
  }

  async function saveTiming() {
    if (saving) return;
    const hero = Math.max(2.5, Math.min(30, Number(heroSeconds) || 6));
    const strip = Math.max(2.5, Math.min(30, Number(announcementSeconds) || 5));
    setSaving("timing"); setError("");
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hero_autoplay_ms: Math.round(hero * 1000), announcement_autoplay_ms: Math.round(strip * 1000) }),
      });
      if (!response.ok) throw new Error("Unable to save slideshow timing.");
      setHeroSeconds(String(hero)); setAnnouncementSeconds(String(strip));
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to save slideshow timing."); }
    finally { setSaving(null); }
  }

  async function setBannerStatus(item: Banner) {
    await fetch("/api/admin/banners", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id, isActive: !item.isActive }) });
    await load();
  }
  async function setAnnouncementStatus(item: Announcement) {
    await fetch("/api/admin/announcements", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id, isActive: !item.isActive }) });
    await load();
  }
  async function remove(path: string, id: string) {
    if (!window.confirm("Remove this item? This cannot be undone.")) return;
    await fetch(`${path}?id=${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="min-w-0 flex-1 p-5 sm:p-8">
        <div className="max-w-6xl">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-pink">Storefront content</p>
          <h1 className="mt-1 text-3xl font-black">Banners & announcements</h1>
          <p className="mt-2 max-w-2xl text-sm text-gray-500">Add as many hero slides and top-strip messages as you need. Active items rotate in their sort order.</p>

          {error && <p role="alert" className="mt-4 border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

          <section className="mt-8 border border-gray-200 bg-white p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div><h2 className="font-bold">Rotation timing</h2><p className="mt-1 text-xs text-gray-500">Use 2.5–30 seconds. Motion respects visitors’ reduced-motion preference.</p></div>
              <button type="button" className="btn-primary px-4 py-2 text-xs" onClick={saveTiming} disabled={saving === "timing"}>{saving === "timing" ? "Saving…" : "Save timing"}</button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-bold uppercase tracking-wider" htmlFor="hero-seconds">Hero slide duration (seconds)<input id="hero-seconds" min="2.5" max="30" step="0.5" type="number" value={heroSeconds} onChange={(event) => setHeroSeconds(event.target.value)} className="input-field mt-1" /></label>
              <label className="text-xs font-bold uppercase tracking-wider" htmlFor="announcement-seconds">Top announcement duration (seconds)<input id="announcement-seconds" min="2.5" max="30" step="0.5" type="number" value={announcementSeconds} onChange={(event) => setAnnouncementSeconds(event.target.value)} className="input-field mt-1" /></label>
            </div>
          </section>

          <div className="mt-8 grid gap-8 xl:grid-cols-[1.05fr_0.95fr]">
            <section className="space-y-4">
              <div><h2 className="text-xl font-black">Hero slideshow</h2><p className="text-sm text-gray-500">Each slide needs a public image URL. Uploads from product management use Vercel Blob automatically.</p></div>
              <form className="space-y-3 border border-gray-200 bg-white p-5" onSubmit={addBanner}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-bold uppercase tracking-wider" htmlFor="banner-title">Headline<input id="banner-title" required value={banner.title} onChange={(event) => setBanner((value) => ({ ...value, title: event.target.value }))} className="input-field mt-1" placeholder="New season dropping now" /></label>
                  <label className="text-xs font-bold uppercase tracking-wider" htmlFor="banner-order">Sort order<input id="banner-order" type="number" min="0" value={banner.sortOrder} onChange={(event) => setBanner((value) => ({ ...value, sortOrder: event.target.value }))} className="input-field mt-1" /></label>
                </div>
                <label className="block text-xs font-bold uppercase tracking-wider" htmlFor="banner-image">Image URL<input id="banner-image" required type="url" value={banner.imageUrl} onChange={(event) => setBanner((value) => ({ ...value, imageUrl: event.target.value }))} className="input-field mt-1" placeholder="https://…" /></label>
                <label className="block text-xs font-bold uppercase tracking-wider" htmlFor="banner-subtitle">Supporting text<input id="banner-subtitle" value={banner.subtitle} onChange={(event) => setBanner((value) => ({ ...value, subtitle: event.target.value }))} className="input-field mt-1" /></label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-bold uppercase tracking-wider" htmlFor="banner-cta">Button label<input id="banner-cta" required value={banner.ctaText} onChange={(event) => setBanner((value) => ({ ...value, ctaText: event.target.value }))} className="input-field mt-1" /></label>
                  <label className="text-xs font-bold uppercase tracking-wider" htmlFor="banner-link">Button link<input id="banner-link" required value={banner.link} onChange={(event) => setBanner((value) => ({ ...value, link: event.target.value }))} className="input-field mt-1" placeholder="/shop" /></label>
                </div>
                <button type="submit" className="btn-primary w-full" disabled={saving === "banner"}>{saving === "banner" ? "Adding…" : <><Plus size={15} /> Add hero slide</>}</button>
              </form>
              {loading ? <div className="space-y-3">{[1, 2].map((item) => <Skeleton key={item} className="h-28 w-full" />)}</div> : banners.length === 0 ? <Empty icon={ImageIcon} text="No admin-managed hero slides yet. The storefront is showing its curated fallback." /> : banners.map((item) => <ContentRow key={item.id} title={item.title} detail={`Order ${item.sortOrder} · ${item.ctaText}`} active={item.isActive} imageUrl={item.imageUrl} onToggle={() => void setBannerStatus(item)} onRemove={() => void remove("/api/admin/banners", item.id)} />)}
            </section>

            <section className="space-y-4">
              <div><h2 className="text-xl font-black">Top announcement bar</h2><p className="text-sm text-gray-500">These are the rotating messages in the pink strip above every store page.</p></div>
              <form className="space-y-3 border border-gray-200 bg-white p-5" onSubmit={addAnnouncement}>
                <label className="block text-xs font-bold uppercase tracking-wider" htmlFor="announcement-message">Message<input id="announcement-message" required value={announcement.message} onChange={(event) => setAnnouncement((value) => ({ ...value, message: event.target.value }))} className="input-field mt-1" placeholder="Free delivery on orders over GH₵300" /></label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-bold uppercase tracking-wider" htmlFor="announcement-link">Link<input id="announcement-link" required value={announcement.link} onChange={(event) => setAnnouncement((value) => ({ ...value, link: event.target.value }))} className="input-field mt-1" /></label>
                  <label className="text-xs font-bold uppercase tracking-wider" htmlFor="announcement-order">Sort order<input id="announcement-order" type="number" min="0" value={announcement.sortOrder} onChange={(event) => setAnnouncement((value) => ({ ...value, sortOrder: event.target.value }))} className="input-field mt-1" /></label>
                </div>
                <button type="submit" className="btn-primary w-full" disabled={saving === "announcement"}>{saving === "announcement" ? "Adding…" : <><Megaphone size={15} /> Add announcement</>}</button>
              </form>
              {loading ? <div className="space-y-3">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-20 w-full" />)}</div> : announcements.length === 0 ? <Empty icon={Megaphone} text="No custom announcements yet. The default delivery messages remain visible." /> : announcements.map((item) => <ContentRow key={item.id} title={item.message} detail={`Order ${item.sortOrder} · ${item.link}`} active={item.isActive} onToggle={() => void setAnnouncementStatus(item)} onRemove={() => void remove("/api/admin/announcements", item.id)} />)}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

function Empty({ icon: Icon, text }: { icon: typeof ImageIcon; text: string }) {
  return <div className="border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500"><Icon className="mx-auto mb-2 text-gray-300" size={28} />{text}</div>;
}

function ContentRow({ title, detail, active, imageUrl, onToggle, onRemove }: { title: string; detail: string; active: boolean; imageUrl?: string; onToggle: () => void; onRemove: () => void }) {
  return <article className="flex gap-3 border border-gray-200 bg-white p-3">
    {imageUrl && <div className="relative h-16 w-16 shrink-0 bg-gray-100"><Image src={imageUrl} alt="" fill sizes="64px" className="object-cover" /></div>}
    <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-bold">{title}</h3><p className="mt-1 truncate text-xs text-gray-500">{detail}</p><p className={`mt-2 text-[10px] font-bold uppercase tracking-wider ${active ? "text-green-600" : "text-gray-400"}`}>{active ? "Live" : "Hidden"}</p></div>
    <div className="flex items-start gap-1"><button type="button" onClick={onToggle} className="p-2 text-gray-500 hover:bg-gray-100" aria-label={active ? `Hide ${title}` : `Show ${title}`}>{active ? <EyeOff size={16} /> : <Eye size={16} />}</button><button type="button" onClick={onRemove} className="p-2 text-red-500 hover:bg-red-50" aria-label={`Delete ${title}`}><Trash2 size={16} /></button></div>
  </article>;
}
