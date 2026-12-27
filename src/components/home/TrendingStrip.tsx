import Link from "next/link";

/**
 * Horizontal destination strip.
 *
 * Sits between the hero and the category grid so the first scroll after the
 * hero immediately offers routes into the catalog, rather than dropping the
 * shopper straight into a wall of category tiles. Every href is a route the
 * storefront already resolves, so nothing here can dead-end.
 */
const DESTINATIONS: { label: string; href: string }[] = [
  { label: "New In", href: "/shop?sort=newest" },
  { label: "Trending", href: "/shop?sort=trending" },
  { label: "On Sale", href: "/shop?sale=true" },
  { label: "Under GH₵100", href: "/shop?maxPrice=100" },
  { label: "Women", href: "/category/women" },
  { label: "Men", href: "/category/men" },
  { label: "Featured", href: "/shop?featured=true" },
];

export default function TrendingStrip() {
  return (
    <section className="border-y border-black/5 bg-white/60">
      <div className="container-store flex items-center gap-4 py-3">
        <p className="hidden shrink-0 text-[11px] font-bold uppercase tracking-[0.18em] text-gray-500 sm:block">
          Explore
        </p>
        <nav
          aria-label="Popular destinations"
          className="lampsi-scroll-x -mx-1 flex flex-1 items-center gap-2 overflow-x-auto px-1 py-0.5"
        >
          {DESTINATIONS.map((destination) => (
            <Link
              key={destination.href}
              href={destination.href}
              className="shrink-0 whitespace-nowrap rounded-full border border-black/10 bg-white px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-gray-700 transition-colors duration-150 hover:border-brand-black hover:bg-brand-black hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2"
            >
              {destination.label}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}