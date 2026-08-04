"use client";

import { use } from "react";
import Link from "next/link";
import AdminNav from "@/components/admin/AdminNav";
import ProductForm from "@/components/admin/ProductForm";
import { ChevronRight } from "lucide-react";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8 overflow-auto">
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
          <Link href="/admin/products" className="hover:text-brand-black transition-colors">
            Products
          </Link>
          <ChevronRight size={14} />
          <span className="text-gray-800 font-semibold">Edit Product</span>
        </nav>

        <h1 className="text-2xl font-black mb-8">Edit Product</h1>

        <ProductForm productId={id} />
      </main>
    </div>
  );
}
