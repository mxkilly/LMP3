"use client";

/**
 * Single-line scrolling ticker that sits between the hero and the
 * category grid. A continuous band of store details so the first thing a
 * shopper reads after the hero is a reason to keep shopping — not another
 * grid of tiles. Pauses on hover so the text stays readable.
 */
const DETAILS = [
  "NEW ARRIVALS DAILY",
  "FREE SHIPPING OVER GH₵300",
  "PAY ON DELIVERY",
  "14-DAY RETURNS",
  "CASH ON DELIVERY",
  "SHOP WOMEN · CURVE+ · MEN",
];

export default function HeaderTicker() {
  const doubled = [...DETAILS, ...DETAILS];

  return (
    <section className="border-y border-black/5 bg-white py-2.5 overflow-hidden">
      <div className="flex items-center gap-10 animate-marquee">
        {doubled.map((item, i) => (
          <span
            key={i}
            className="text-[11px] font-bold uppercase tracking-[0.2em] text-gray-600 whitespace-nowrap group"
          >
            {item}
          </span>
        ))}
      </div>
    </section>
  );
}
