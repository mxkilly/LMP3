"use client";

import { use } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import ProductForm from "@/components/admin/ProductForm";
import { ChevronRight } from "lucide-react";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  return (
    <AdminShell>
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
          <Link href="/admin/products" className="hover:text-brand-black transition-colors">
            Products
          </Link>
          <ChevronRight size={14} />
          <span className="text-gray-800 font-semibold">Edit Product</span>
        </nav>

        <h1 className="text-2xl font-black mb-8">Edit Product</h1>

        <ProductForm productId={id} />
    </AdminShell>
  );
}
