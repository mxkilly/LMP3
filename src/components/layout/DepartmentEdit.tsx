import { MenuLink as Link } from "./DepartmentContext";
import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { COLOUR_SWATCHES, EDIT_TITLES } from "@/lib/styleEdits";
import type { StorefrontNavigationItem as Department } from "@/lib/storefrontNavigation";

export const editTitle = "mb-3 text-[11px] font-extrabold uppercase tracking-[.16em] text-[#831744]";
export const editLink = "flex min-h-11 items-center text-sm font-medium text-neutral-800 hover:text-[#a11054] hover:underline underline-offset-4 lg:min-h-9";

export function DepartmentFilters({ category }: { category: Department }) {
  const { colours = [], occasions = [] } = category.edit ?? {};
  const swatches = colours.filter(name => Object.hasOwn(COLOUR_SWATCHES, name)).slice(0, 6);
  const base = category.href + (category.href.includes("?") ? "&" : "?");
  return (
    <div className="min-w-0">
      {occasions.length > 0 && <>
        <p className={editTitle}>By occasion</p>
        {occasions.map(key => <Link key={key} href={`${base}occasion=${key}`} className={editLink}>{EDIT_TITLES[key]}</Link>)}
      </>}
      {swatches.length > 0 && (
        <div className={occasions.length ? "mt-5" : ""}>
          <p className={editTitle}>Browse colours</p>
          <div className="-ml-1.5 flex flex-wrap">
            {swatches.map(name => (
              <Link key={name} href={`${base}color=${encodeURIComponent(name)}`} title={name} aria-label={`Browse ${name}`}
                className="group grid size-11 place-items-center lg:size-8">
                <span className="size-6 rounded-full border border-black/15 group-hover:ring-1 group-hover:ring-black group-hover:ring-offset-2 lg:size-5"
                  style={{ background: COLOUR_SWATCHES[name] }} />
              </Link>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-neutral-600">Includes photo colours</p>
        </div>
      )}
    </div>
  );
}

export function EditPhotos({ departments }: { departments: Department[] }) {
  const photos = departments.flatMap(category => {
    const cover = category.image || category.children.find(c => c.image)?.image;
    const picks = category.edit?.picks.map(p => ({ ...p, href: `/product/${p.slug}` })) ?? [];
    return cover ? [{ href: category.href, name: category.name, image: cover }, ...picks] : picks;
  });
  const cards = photos.filter((p, i) => photos.findIndex(other => other.image === p.image) === i).slice(0, 2);
  if (!cards.length) return null;
  return (
    <div className="flex min-w-0 gap-3 lg:h-full lg:gap-4">
      {cards.map(card => (
        <Link key={card.href} href={card.href} className="group flex min-w-0 flex-1 flex-col">
          <div className="relative h-40 overflow-hidden bg-stone-100 sm:h-52 lg:h-auto lg:flex-1">
            <Image src={card.image} alt="" fill sizes="(min-width:1024px) 22vw, 160px"
              className="object-cover object-top transition-transform duration-300 motion-safe:group-hover:scale-[1.035]" />
          </div>
          <span className="flex items-center justify-between gap-2 pt-2 text-xs font-bold group-hover:text-[#a11054] lg:pt-3 lg:text-sm">
            <span className="truncate">{card.name}</span><ArrowUpRight size={16} className="shrink-0" aria-hidden />
          </span>
        </Link>
      ))}
    </div>
  );
}

export default function DepartmentEdit({ category, overflow }: { category: Department | null; overflow: Department[] }) {
  const base = category?.href ?? "/shop";
  const links = category ? [...category.children, ...(category.edit?.styles ?? [])] : overflow;
  const hasFilters = category && (category.edit?.occasions.length || category.edit?.colours.length);
  return (
    <div className="grid h-full grid-cols-[21%_minmax(0,1fr)_39%] grid-rows-1 gap-7 xl:gap-10">
      <div className="flex min-w-0 flex-col overflow-y-auto bg-[#431127] px-6 py-8 text-white xl:px-8">
        <span className="mb-4 h-px w-9 shrink-0 bg-brand-gold" />
        <h2 className="mb-6 text-xl font-extrabold uppercase leading-tight tracking-tight xl:text-2xl">{category?.name ?? "Explore"}</h2>
        <Link className="flex min-h-10 items-center text-sm font-semibold hover:underline" href={`${base}?sort=newest`}>New arrivals</Link>
        <Link className="flex min-h-10 items-center text-sm font-semibold hover:underline" href={`${base}?inStock=true`}>In stock</Link>
        <Link className="flex min-h-10 items-center text-sm font-semibold hover:underline" href={`${base}?sort=price-asc`}>Lowest price first</Link>
        <Link href={base} className="mt-auto flex min-h-12 items-center justify-between gap-2 border-t border-white/30 pt-3 text-xs font-bold uppercase tracking-widest hover:text-brand-gold">
          Shop all {category?.name} <ArrowRight size={17} className="shrink-0" aria-hidden />
        </Link>
      </div>
      <div className={`grid content-start gap-x-5 overflow-y-auto overscroll-contain px-1 py-9 ${hasFilters ? "grid-cols-2" : ""}`}>
        <div>
          <p className={editTitle}>{category ? "Shop by style" : "Departments"}</p>
          <div className={!hasFilters && links.length > 5 ? "grid grid-cols-2 gap-x-4" : ""}>
            {category ? links.map(link => <Link key={link.href} href={link.href} className={editLink}>{link.name}</Link>) :
              overflow.map(item => (
                <div key={item.id}>
                  <Link href={item.href} className="flex min-h-10 items-center gap-2 text-sm font-extrabold hover:underline">{item.name} <ArrowUpRight size={15} aria-hidden /></Link>
                  {[...item.children, ...(item.edit?.styles ?? [])].map(child => (
                    <Link key={child.href} href={child.href} className={editLink}>{child.name}</Link>
                  ))}
                </div>
              ))}
          </div>
        </div>
        {category && <DepartmentFilters category={category} />}
      </div>
      <div className="min-h-0 py-6">
        <EditPhotos departments={category ? [category] : overflow} />
      </div>
    </div>
  );
}
