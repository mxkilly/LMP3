import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shop",
  description: "Browse all currently available fashion products.",
  alternates: { canonical: "/shop" },
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return children;
}
