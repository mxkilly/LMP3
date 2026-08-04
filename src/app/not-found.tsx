import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-white">
      <p className="text-[120px] font-black text-gray-100 leading-none select-none">404</p>
      <h1 className="text-2xl font-black -mt-4 mb-3 text-brand-black">Page not found</h1>
      <p className="text-gray-500 text-sm text-center max-w-xs mb-8">
        This page doesn&apos;t exist or may have been moved. Check the URL or head back to the store.
      </p>
      <div className="flex gap-3">
        <Link href="/" className="btn-primary text-sm px-6 py-3">
          Back to Home
        </Link>
        <Link href="/shop" className="btn-outline text-sm px-6 py-3">
          Shop All
        </Link>
      </div>
    </div>
  );
}
