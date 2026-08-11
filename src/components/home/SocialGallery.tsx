import Image from "next/image";
import { ExternalLink, Instagram } from "lucide-react";
import { getSocialGallery } from "@/lib/socialGallery.server";

export default async function SocialGallery() {
  const { items, status, profileUrl, accountLabel } = await getSocialGallery();
  if (!status.ready || items.length === 0) return null;

  return (
    <section className="border-t border-gray-100 py-12" aria-labelledby="social-gallery-title">
      <div className="container-store">
        <div className="mb-6 text-center">
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.3em] text-gray-500">Follow Us</p>
          <h2 id="social-gallery-title" className="text-2xl font-black">
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 underline-offset-4 transition-colors duration-150 hover:text-brand-pink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2"
            >
              {status.source === "instagram" && <Instagram size={20} aria-hidden="true" />}
              {accountLabel}
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {status.source === "pinterest" ? "Save your favourite LAMPSI looks" : "Tag us to be featured"}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
          {items.map((item) => (
            <a
              key={item.id}
              href={item.permalink}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative block aspect-square min-w-0 overflow-hidden bg-gray-100 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2"
              aria-label={`Open ${item.alt} on ${status.source === "pinterest" ? "Pinterest" : "Instagram"}`}
            >
              <Image
                src={item.imageUrl}
                alt={item.alt}
                fill
                loading="lazy"
                className="object-cover transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none"
                sizes="(max-width: 639px) 33vw, 16vw"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white transition-colors duration-150 group-hover:bg-black/25 motion-reduce:transition-none" aria-hidden="true">
                <ExternalLink className="opacity-0 transition-opacity duration-150 group-hover:opacity-100 motion-reduce:transition-none" size={24} />
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
