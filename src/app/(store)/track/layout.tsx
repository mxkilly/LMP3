import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Order Tracking",
  robots: { index: false, follow: false, noarchive: true },
};

export default function TrackingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
