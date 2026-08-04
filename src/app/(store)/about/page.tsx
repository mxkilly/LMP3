import { Metadata } from "next";

export const metadata: Metadata = {
  title: "About LAMPSI",
  description: "Ghana's hottest fashion brand — bold, affordable, local.",
};

export default function AboutPage() {
  return (
    <div className="container-store py-16 max-w-3xl mx-auto">
      <h1 className="section-heading mb-6">About LAMPSI</h1>
      <div className="prose prose-sm max-w-none space-y-4 text-gray-600 leading-relaxed">
        <p className="text-lg text-gray-800 font-medium">
          LAMPSI is Ghana&apos;s home-grown fast-fashion brand — built for the bold,
          the trendy, and the unapologetically Ghanaian.
        </p>
        <p>
          We started LAMPSI because we saw a gap: Ghanaians deserve access to
          trendy, affordable fashion without having to wait weeks for
          international shipping or pay inflated import duties. Our mission is
          simple — bring the hottest styles to your doorstep anywhere in Ghana,
          at prices that make sense.
        </p>
        <p>
          From Accra to Kumasi, Takoradi to Tamale — LAMPSI delivers. We stock
          everything from everyday basics and party fits to Ankara-inspired
          prints and Kente-occasion wear. Whether you&apos;re dressing for a wedding
          in Kumasi, a night out in Osu, or a beach day in Cape Coast, we have
          the look.
        </p>
        <h2 className="text-xl font-black text-brand-black mt-8">
          Why LAMPSI?
        </h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>New drops every week — stay ahead of the trend</li>
          <li>Affordable GHS pricing — no hidden import fees</li>
          <li>Pay with cash or MoMo when your order arrives</li>
          <li>Ghana-wide delivery to all 16 regions</li>
          <li>Easy 7-day returns</li>
          <li>Size-inclusive ranges including Curve+</li>
          <li>Ghana-inspired prints celebrating our culture</li>
        </ul>
        <p>
          LAMPSI is more than a store — it&apos;s a movement. We celebrate Ghanaian
          style, support local aesthetics, and bring global fashion energy home.
        </p>
        <div className="bg-brand-cream border-l-4 border-brand-gold p-4 mt-6">
          <p className="font-bold text-brand-black">
            &ldquo;Dress the way you want to be addressed.&rdquo;
          </p>
          <p className="text-xs text-gray-500 mt-1">— The LAMPSI Team</p>
        </div>
      </div>
    </div>
  );
}
