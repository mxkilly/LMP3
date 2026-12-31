import Link from "next/link";

const edits = [
  { number: "01", label: "New arrivals", description: "Fresh to the shop", href: "/shop?isNew=true" },
  { number: "02", label: "Trending now", description: "The current favourites", href: "/shop?isTrending=true" },
  { number: "03", label: "The sale edit", description: "Styles with a reduced price", href: "/shop?sale=true" },
  { number: "04", label: "Shop everything", description: "Find your next look", href: "/shop" },
] as const;

export default function ShopShortcuts() {
  return (
    <nav className="border-b border-gray-200 bg-white" aria-label="Explore the shop">
      <div className="container-store grid grid-cols-2 lg:grid-cols-4">
        {edits.map((edit) => (
          <Link
            key={edit.number}
            href={edit.href}
            className="group relative flex min-h-16 flex-col justify-center border-b border-gray-200 px-3 py-3 transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-pink even:border-l lg:min-h-24 lg:border-b-0 lg:border-l lg:px-7 lg:first:border-l-0"
          >
            <span className="text-xs font-black uppercase leading-tight tracking-tight text-brand-black sm:text-base">{edit.label} <span aria-hidden="true" className="text-brand-pink">↗</span></span>
            <span className="mt-1 hidden text-xs text-gray-600 sm:block">{edit.description}</span>
            <span className="absolute bottom-0 left-0 h-0.5 w-0 bg-brand-pink transition-[width] duration-200 group-hover:w-full group-focus-visible:w-full" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </nav>
  );
}
