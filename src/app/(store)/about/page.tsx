import type { Metadata } from "next";
import Link from "next/link";
import { getPublicSettings } from "@/lib/siteSettings.server";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings();
  return {
    title: `About ${settings.site_name}`,
    description: `Learn about ${settings.site_name} and our approach to accessible fashion and delivery across Ghana.`,
    alternates: { canonical: "/about" },
  };
}

export default async function AboutPage() {
  const settings = await getPublicSettings();
  const name = settings.site_name;
  return (
    <div className="container-store py-16 max-w-3xl mx-auto">
      <h1 className="section-heading mb-6">About {name}</h1>
      <div className="prose prose-sm max-w-none space-y-4 text-gray-600 leading-relaxed">
        <p className="text-lg text-gray-800 font-medium">
          {name} is a Ghana-focused fashion store built to make current styles easier to discover and order locally.
        </p>
        <p>
          Our goal is straightforward: offer clearly priced products, practical delivery options, secure customer accounts,
          and responsive support. Product availability, delivery timing, payment options, and returns are shown at checkout
          and in the policies linked below.
        </p>
        <p>
          We serve customers across Ghana. Available categories, sizes, colours, delivery methods, and promotions can change,
          so the product page and order confirmation are the authoritative record for each purchase.
        </p>
        <h2 className="text-xl font-black text-brand-black mt-8">What we focus on</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>Clear product and stock information</li>
          <li>Secure order history and tracking</li>
          <li>Transparent delivery charges before purchase</li>
          <li>Customer cancellation and return request tools</li>
          <li>Support through the contact channels configured by our team</li>
          <li>Opt-in marketing with an unsubscribe option</li>
        </ul>
        <p>
          Review our <Link href="/delivery-policy">Delivery Policy</Link>, <Link href="/refund-cancellation-policy">Refund &amp; Cancellation Policy</Link>,
          and <Link href="/contact">contact page</Link> before ordering.
        </p>
        <div className="bg-brand-cream border-l-4 border-brand-gold p-4 mt-6">
          <p className="font-bold text-brand-black">Thank you for shopping with {name}.</p>
          <p className="text-xs text-gray-500 mt-1">— The {name} Team</p>
        </div>
      </div>
    </div>
  );
}
