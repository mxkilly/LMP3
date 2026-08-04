"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShoppingCart,
  Package,
  AlertTriangle,
  TrendingUp,
  Star,
  Truck,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import MuiSkeleton from "@mui/material/Skeleton";
import AdminNav from "@/components/admin/AdminNav";
import { formatPrice } from "@/lib/utils";

interface Stats {
  totalOrders: number;
  pendingOrders: number;
  totalProducts: number;
  lowStockVariants: number;
  pendingReviews: number;
  revenue: number;
  recentOrders: {
    id: string;
    orderNumber: string;
    name: string;
    total: number;
    status: string;
    createdAt: string;
  }[];
  unfulfilledOrders: {
    id: string;
    orderNumber: string;
    name: string;
    total: number;
    status: string;
    deliveryMethod: string;
    createdAt: string;
  }[];
  lowStockItems: {
    id: string;
    stock: number;
    size: string | null;
    color: string | null;
    product: { id: string; name: string; slug: string };
  }[];
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: "text-yellow-600 bg-yellow-100",
  CONFIRMED: "text-blue-600 bg-blue-100",
  SHIPPED: "text-purple-600 bg-purple-100",
  DELIVERED: "text-green-600 bg-green-100",
  CANCELLED: "text-red-600 bg-red-100",
};

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/admin/stats")
      .then((r) => {
        if (r.status === 401) {
          router.push("/admin/login");
          return null;
        }
        return r.json();
      })
      .then((data) => {
        if (data) setStats(data);
      })
      .finally(() => setLoading(false));
  }, [router]);

  const statCards = stats
    ? [
        {
          icon: TrendingUp,
          label: "Revenue (Paid)",
          value: formatPrice(stats.revenue),
          color: "text-green-600",
          bg: "bg-green-50",
        },
        {
          icon: ShoppingCart,
          label: "Total Orders",
          value: stats.totalOrders,
          color: "text-blue-600",
          bg: "bg-blue-50",
        },
        {
          icon: Package,
          label: "Pending Orders",
          value: stats.pendingOrders,
          color: "text-yellow-600",
          bg: "bg-yellow-50",
        },
        {
          icon: AlertTriangle,
          label: "Low Stock",
          value: stats.lowStockVariants,
          color: "text-red-600",
          bg: "bg-red-50",
        },
        {
          icon: Star,
          label: "Reviews Pending",
          value: stats.pendingReviews,
          color: "text-brand-gold",
          bg: "bg-yellow-50",
        },
      ]
    : [];

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8 overflow-auto">
        <h1 className="text-2xl font-black mb-8">Dashboard</h1>

        {loading ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-white border border-gray-200 p-5 rounded-sm">
                  <MuiSkeleton variant="circular" width={40} height={40} sx={{ mb: 1.5 }} />
                  <MuiSkeleton variant="text" width="60%" height={32} />
                  <MuiSkeleton variant="text" width="80%" height={16} />
                </div>
              ))}
            </div>
            <div className="bg-white border border-gray-200 rounded-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <MuiSkeleton variant="text" width={120} height={20} />
              </div>
              <div className="p-5 flex flex-col gap-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <MuiSkeleton key={i} variant="rectangular" height={40} />
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Stat cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
              {statCards.map(({ icon: Icon, label, value, color, bg }) => (
                <div
                  key={label}
                  className="bg-white border border-gray-200 p-5 rounded-sm"
                >
                  <div
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-full ${bg} mb-3`}
                  >
                    <Icon size={18} className={color} />
                  </div>
                  <p className="text-2xl font-black">{value}</p>
                  <p className="text-xs text-gray-500 mt-1 uppercase tracking-widest">
                    {label}
                  </p>
                </div>
              ))}
            </div>

            {/* Quick panels: unfulfilled orders + low stock */}
            {((stats?.unfulfilledOrders?.length ?? 0) > 0 || (stats?.lowStockItems?.length ?? 0) > 0) && (
              <div className="grid lg:grid-cols-2 gap-4 mb-4">
                {/* Unfulfilled orders */}
                {(stats?.unfulfilledOrders?.length ?? 0) > 0 && (
                  <div className="bg-orange-50 border border-orange-200 rounded-sm overflow-hidden">
                    <div className="px-4 py-3 border-b border-orange-100 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Truck size={15} className="text-orange-600" />
                        <h2 className="font-bold text-sm uppercase tracking-widest text-orange-800">
                          Need to Ship ({stats!.unfulfilledOrders.length})
                        </h2>
                      </div>
                      <Link href="/admin/orders" className="text-xs text-orange-600 hover:text-orange-800 flex items-center gap-1">
                        All Orders <ArrowRight size={11} />
                      </Link>
                    </div>
                    <div className="divide-y divide-orange-100">
                      {stats!.unfulfilledOrders.slice(0, 5).map((o) => (
                        <div key={o.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                          <div>
                            <p className="font-mono text-xs font-bold text-orange-900">{o.orderNumber}</p>
                            <p className="text-xs text-orange-700">{o.name}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-xs">{formatPrice(o.total)}</p>
                            <span className="text-[9px] font-bold uppercase bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded-full">
                              {o.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Low stock */}
                {(stats?.lowStockItems?.length ?? 0) > 0 && (
                  <div className="bg-red-50 border border-red-200 rounded-sm overflow-hidden">
                    <div className="px-4 py-3 border-b border-red-100 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AlertTriangle size={15} className="text-red-500" />
                        <h2 className="font-bold text-sm uppercase tracking-widest text-red-800">
                          Low Stock ({stats!.lowStockItems.length})
                        </h2>
                      </div>
                      <Link href="/admin/inventory" className="text-xs text-red-600 hover:text-red-800 flex items-center gap-1">
                        Inventory <ArrowRight size={11} />
                      </Link>
                    </div>
                    <div className="divide-y divide-red-100">
                      {stats!.lowStockItems.map((v) => (
                        <div key={v.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                          <div>
                            <p className="font-medium text-xs text-red-900 truncate max-w-[180px]">
                              {v.product.name}
                            </p>
                            <p className="text-[10px] text-red-600">
                              {[v.size, v.color].filter(Boolean).join(" · ") || "Default"}
                            </p>
                          </div>
                          <span className={`font-black text-sm ${v.stock <= 2 ? "text-red-600" : "text-orange-500"}`}>
                            {v.stock} left
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Recent orders */}
            <div className="bg-white border border-gray-200 rounded-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h2 className="font-bold text-sm uppercase tracking-widest">
                  Recent Orders
                </h2>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-widest">
                  <tr>
                    <th className="text-left px-5 py-3">Order</th>
                    <th className="text-left px-5 py-3 hidden sm:table-cell">Customer</th>
                    <th className="text-left px-5 py-3 hidden md:table-cell">Date</th>
                    <th className="text-left px-5 py-3">Total</th>
                    <th className="text-left px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.recentOrders.map((o) => (
                    <tr key={o.id} className="border-t border-gray-100 hover:bg-gray-50">
                      <td className="px-5 py-3 font-mono text-xs">
                        {o.orderNumber}
                      </td>
                      <td className="px-5 py-3 hidden sm:table-cell">
                        {o.name}
                      </td>
                      <td className="px-5 py-3 hidden md:table-cell text-gray-500">
                        {new Date(o.createdAt).toLocaleDateString("en-GH")}
                      </td>
                      <td className="px-5 py-3 font-semibold">
                        {formatPrice(o.total)}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            STATUS_STYLES[o.status] || "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
