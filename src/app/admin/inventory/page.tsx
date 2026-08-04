"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";

interface VariantStock {
  id: string;
  sku?: string | null;
  size?: string | null;
  color?: string | null;
  stock: number;
  product: { name: string; id: string };
}

export default function AdminInventoryPage() {
  const router = useRouter();
  const [variants, setVariants] = useState<VariantStock[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/inventory")
      .then((r) => {
        if (r.status === 401) { router.push("/admin/login"); return null; }
        return r.json();
      })
      .then((data) => {
        if (data) setVariants(data.variants || []);
      })
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8 overflow-auto">
        <h1 className="text-2xl font-black mb-6">Inventory</h1>

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-12 bg-gray-100 shimmer" />)}
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-sm overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-widest">
                <tr>
                  <th className="text-left px-4 py-3">Product</th>
                  <th className="text-left px-4 py-3">Size</th>
                  <th className="text-left px-4 py-3">Color</th>
                  <th className="text-left px-4 py-3">SKU</th>
                  <th className="text-left px-4 py-3">Stock</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => (
                  <tr key={v.id} className="border-t border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-sm">{v.product.name}</td>
                    <td className="px-4 py-3 text-gray-500">{v.size || "—"}</td>
                    <td className="px-4 py-3 text-gray-500">{v.color || "—"}</td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-400">{v.sku || "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`font-bold ${v.stock === 0 ? "text-red-600" : v.stock <= 5 ? "text-yellow-600" : "text-green-600"}`}>
                        {v.stock}
                      </span>
                    </td>
                  </tr>
                ))}
                {variants.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-10 text-center text-gray-400">No inventory data</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
