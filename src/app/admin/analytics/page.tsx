"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { Globe2, MapPin, MousePointerClick, TrendingUp, ShoppingBag, DollarSign, RefreshCw, PackageSearch } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatPrice } from "@/lib/utils";

interface DailyRevenue { date: string; revenue: number; }
interface StatusCount  { status: string; count: number; }
interface TopProduct   { productId: string; name: string; revenue: number; orders: number; }
interface RecentOrder  { id: string; orderNumber: string; name: string; total: number; status: string; createdAt: string; }
interface ViewedProduct { productId: string; name: string; slug: string; views: number; }
interface VisitorLocation { country: string; city: string; visits: number; }
interface CustomerLocation { region: string; city: string; customers: number; }
interface StockOpportunity {
  productId: string;
  name: string;
  slug: string;
  stock: number;
  views: number;
  placedOrderUnits: number;
  currentWishlistCount: number;
  stockNotificationCount: number;
  demandPoints: number;
  score: number;
  priority: "HIGH" | "MEDIUM" | "WATCH";
  trendPercent: number | null;
  placedOrderConversionPercent: number;
}

interface AnalyticsData {
  totalRevenue: number;
  dailyRevenue: DailyRevenue[];
  statusCounts: StatusCount[];
  topProducts: TopProduct[];
  recentOrders: RecentOrder[];
  mostViewedProducts: ViewedProduct[];
  visitorLocations: VisitorLocation[];
  customerLocations: CustomerLocation[];
  stockOpportunities: StockOpportunity[];
}

const STATUS_COLOR: Record<string, string> = {
  PENDING:    "bg-yellow-100 text-yellow-700",
  CONFIRMED:  "bg-blue-100 text-blue-700",
  PROCESSING: "bg-indigo-100 text-indigo-700",
  SHIPPED:    "bg-purple-100 text-purple-700",
  DELIVERED:  "bg-green-100 text-green-700",
  CANCELLED:  "bg-red-100 text-red-700",
};

const OPPORTUNITY_COLOR: Record<StockOpportunity["priority"], string> = {
  HIGH: "bg-red-100 text-red-700",
  MEDIUM: "bg-amber-100 text-amber-800",
  WATCH: "bg-gray-100 text-gray-600",
};

export default function AnalyticsPage() {
  const router = useRouter();
  const [data, setData]     = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays]     = useState(30);

  function load() {
    setLoading(true);
    fetch(`/api/admin/analytics?days=${days}`)
      .then((r) => {
        if (r.status === 401) { router.push("/admin/login"); return null; }
        return r.json();
      })
      .then((d) => { if (d) setData(d); })
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, [days]); // eslint-disable-line react-hooks/exhaustive-deps

  const maxRevenue = data
    ? Math.max(...data.dailyRevenue.map((d) => d.revenue), 1)
    : 1;

  const totalOrders = data
    ? data.statusCounts.reduce((s, c) => s + c.count, 0)
    : 0;

  return (
    <AdminShell>
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-black">Analytics</h1>
          <div className="flex items-center gap-3">
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="text-sm border border-gray-300 px-3 py-2"
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last 365 days</option>
            </select>
            <button onClick={load} className="p-2 border border-gray-300 hover:bg-gray-50">
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {loading && !data ? (
          <div className="grid gap-4 min-[390px]:grid-cols-2 lg:grid-cols-3 mb-8">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
        ) : data ? (
          <>
            {/* KPI cards */}
            <div className="grid gap-4 min-[390px]:grid-cols-2 lg:grid-cols-3 mb-8">
              <div className="border border-gray-200 p-5">
                <div className="flex items-center gap-2 text-gray-500 text-xs uppercase tracking-widest mb-2">
                  <DollarSign size={14} />
                  Revenue (paid orders)
                </div>
                <p className="text-2xl font-black">{formatPrice(data.totalRevenue)}</p>
                <p className="text-xs text-gray-400 mt-1">Last {days} days</p>
              </div>

              <div className="border border-gray-200 p-5">
                <div className="flex items-center gap-2 text-gray-500 text-xs uppercase tracking-widest mb-2">
                  <ShoppingBag size={14} />
                  Total Orders
                </div>
                <p className="text-2xl font-black">{totalOrders}</p>
                <p className="text-xs text-gray-400 mt-1">All statuses</p>
              </div>

              <div className="border border-gray-200 p-5 col-span-2 lg:col-span-1">
                <div className="flex items-center gap-2 text-gray-500 text-xs uppercase tracking-widest mb-2">
                  <TrendingUp size={14} />
                  Avg. Order Value
                </div>
                <p className="text-2xl font-black">
                  {totalOrders > 0 ? formatPrice(data.totalRevenue / totalOrders) : "—"}
                </p>
                <p className="text-xs text-gray-400 mt-1">Paid orders only</p>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6 mb-6">
              {/* Revenue chart */}
              <div className="border border-gray-200 p-5">
                <h2 className="text-sm font-bold uppercase tracking-widest mb-4">Daily Revenue</h2>
                {data.dailyRevenue.every((d) => d.revenue === 0) ? (
                  <p className="text-sm text-gray-400 py-8 text-center">No paid orders in this period</p>
                ) : (
                  <div className="flex items-end gap-1 h-40">
                    {data.dailyRevenue.map((d) => (
                      <div
                        key={d.date}
                        className="flex-1 flex flex-col items-center gap-0.5 group"
                        title={`${d.date}: ${formatPrice(d.revenue)}`}
                      >
                        <div
                          className="w-full bg-brand-black opacity-80 group-hover:opacity-100 transition-opacity rounded-t-sm"
                          style={{ height: `${(d.revenue / maxRevenue) * 100}%`, minHeight: d.revenue > 0 ? "2px" : "0" }}
                        />
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex justify-between text-xs text-gray-400 mt-2">
                  <span>{data.dailyRevenue[0]?.date}</span>
                  <span>{data.dailyRevenue[data.dailyRevenue.length - 1]?.date}</span>
                </div>
              </div>

              {/* Orders by status */}
              <div className="border border-gray-200 p-5">
                <h2 className="text-sm font-bold uppercase tracking-widest mb-4">Orders by Status</h2>
                <div className="space-y-2">
                  {[...data.statusCounts].sort((a, b) => b.count - a.count).map((s) => (
                    <div key={s.status} className="flex items-center gap-3">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full w-28 text-center ${STATUS_COLOR[s.status] || "bg-gray-100 text-gray-600"}`}>
                        {s.status}
                      </span>
                      <div className="flex-1 bg-gray-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-brand-black h-full rounded-full"
                          style={{ width: `${(s.count / totalOrders) * 100}%` }}
                        />
                      </div>
                      <span className="text-sm font-bold w-6 text-right">{s.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* Top products */}
              <div className="border border-gray-200 p-5">
                <h2 className="text-sm font-bold uppercase tracking-widest mb-4">Top Products by Revenue</h2>
                {data.topProducts.length === 0 ? (
                  <p className="text-sm text-gray-400">No sales yet</p>
                ) : (
                  <div className="space-y-3">
                    {data.topProducts.slice(0, 7).map((p, i) => (
                      <div key={p.productId} className="flex items-center gap-3">
                        <span className="text-xs text-gray-400 w-4">{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{p.name}</p>
                          <p className="text-xs text-gray-400">{p.orders} orders</p>
                        </div>
                        <span className="text-sm font-bold">{formatPrice(p.revenue)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent orders */}
              <div className="border border-gray-200 p-5">
                <h2 className="text-sm font-bold uppercase tracking-widest mb-4">Recent Orders</h2>
                <div className="space-y-2">
                  {data.recentOrders.map((o) => (
                    <div key={o.id} className="flex items-center gap-3 text-sm">
                      <span className="font-mono text-xs text-gray-500 w-24 truncate">{o.orderNumber}</span>
                      <span className="flex-1 truncate text-xs">{o.name}</span>
                      <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${STATUS_COLOR[o.status] || "bg-gray-100 text-gray-600"}`}>{o.status}</span>
                      <span className="font-bold text-xs">{formatPrice(o.total)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <section className="mt-6 border border-gray-200 p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-2">
                  <PackageSearch size={17} className="mt-0.5 text-brand-pink" />
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-widest">Stock Opportunities</h2>
                    <p className="mt-1 text-xs text-gray-400">Weighted consented demand, live stock, and non-cancelled/non-refunded placed units.</p>
                  </div>
                </div>
                <p className="text-xs font-semibold text-gray-500">Advisory only â€” inventory is never changed here.</p>
              </div>
              {data.stockOpportunities.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-400">No stock opportunities in this period.</p>
              ) : (
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead className="border-b border-gray-200 text-[10px] uppercase tracking-widest text-gray-500">
                      <tr><th className="pb-3 pr-4">Product</th><th className="pb-3 pr-4">Priority</th><th className="pb-3 pr-4 text-right">Stock</th><th className="pb-3 pr-4 text-right">Demand</th><th className="pb-3 pr-4 text-right">Placed units</th><th className="pb-3 pr-4 text-right">Placed-order conversion</th><th className="pb-3 text-right">Opportunity</th></tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {data.stockOpportunities.map((item) => (
                        <tr key={item.productId}>
                          <td className="py-3 pr-4"><p className="max-w-64 truncate font-semibold text-gray-900">{item.name}</p><p className="mt-0.5 text-[10px] text-gray-400">{item.views} views Â· {item.currentWishlistCount} wishlists Â· {item.stockNotificationCount} alerts</p></td>
                          <td className="py-3 pr-4"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${OPPORTUNITY_COLOR[item.priority]}`}>{item.priority === "WATCH" ? "Watch" : item.priority}</span></td>
                          <td className="py-3 pr-4 text-right font-semibold">{item.stock}</td>
                          <td className="py-3 pr-4 text-right">{item.demandPoints}</td>
                          <td className="py-3 pr-4 text-right">{item.placedOrderUnits}</td>
                          <td className="py-3 pr-4 text-right">{item.placedOrderConversionPercent}%</td>
                          <td className="py-3 text-right font-black">{item.score}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div className="mt-6 grid gap-6 xl:grid-cols-3">
              <AnalyticsList
                icon={MousePointerClick}
                title="Most Viewed Products"
                description="Product pages viewed in this period"
                empty="No product visits have been recorded yet."
                items={data.mostViewedProducts.map((product) => ({
                  key: product.productId,
                  primary: product.name,
                  secondary: `${product.views} view${product.views === 1 ? "" : "s"}`,
                }))}
              />
              <AnalyticsList
                icon={Globe2}
                title="Visitor Reach"
                description="Aggregate country and city visits; no IPs are stored"
                empty="No visitor locations have been recorded yet."
                items={data.visitorLocations.map((location) => ({
                  key: `${location.country}-${location.city}`,
                  primary: [location.city, location.country].filter((value) => value !== "Unknown").join(", ") || "Unknown location",
                  secondary: `${location.visits} visit${location.visits === 1 ? "" : "s"}`,
                }))}
              />
              <AnalyticsList
                icon={MapPin}
                title="Customer Locations"
                description="Checkout city and region from placed orders"
                empty="No customer locations have been recorded yet."
                items={data.customerLocations.map((location) => ({
                  key: `${location.region}-${location.city}`,
                  primary: [location.city, location.region].filter((value) => value !== "Unknown").join(", ") || "Unknown location",
                  secondary: `${location.customers} order${location.customers === 1 ? "" : "s"}`,
                }))}
              />
            </div>
          </>
        ) : null}
    </AdminShell>
  );
}

function AnalyticsList({ icon: Icon, title, description, empty, items }: {
  icon: typeof TrendingUp;
  title: string;
  description: string;
  empty: string;
  items: { key: string; primary: string; secondary: string }[];
}) {
  return (
    <section className="border border-gray-200 p-5">
      <div className="flex items-start gap-2">
        <Icon size={16} className="mt-0.5 text-brand-pink" />
        <div><h2 className="text-sm font-bold uppercase tracking-widest">{title}</h2><p className="mt-1 text-xs text-gray-400">{description}</p></div>
      </div>
      {items.length === 0 ? <p className="py-7 text-center text-sm text-gray-400">{empty}</p> : <ol className="mt-4 space-y-3">{items.map((item, index) => <li key={item.key} className="flex items-center gap-3"><span className="w-4 text-xs text-gray-400">{index + 1}</span><span className="min-w-0 flex-1 truncate text-sm font-medium">{item.primary}</span><span className="text-xs font-bold text-gray-500">{item.secondary}</span></li>)}</ol>}
    </section>
  );
}
