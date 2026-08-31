import Link from "next/link";
import {
  BarChart3,
  Bot,
  CircleCheckBig,
  Clock3,
  CreditCard,
  MessageSquareText,
  MousePointerClick,
  PackagePlus,
  Sparkles,
  UserRoundCheck,
} from "lucide-react";
import { AiPageHeader, AiStatCard, AiStatusBadge } from "@/components/admin/ai-assistant/AiAdminUi";
import AiAssistantAdminShell from "@/components/admin/ai-assistant/AiAssistantAdminShell";
import { getAiAnalytics } from "@/lib/ai/admin.server";
import { formatAiAdminDate } from "@/lib/ai/adminDisplay";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function eventCount(rows: Array<{ eventType: string; _count: { _all: number } }>, type: string): number {
  return rows.find((row) => row.eventType === type)?._count._all ?? 0;
}

export default async function AiAnalyticsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const requestedDays = Number.parseInt(firstParam(params.days) || "30", 10);
  const days: 7 | 30 | 90 = requestedDays === 7 || requestedDays === 90 ? requestedDays : 30;
  const analytics = await getAiAnalytics(days);
  const responseEvents = eventCount(analytics.byEvent, "RESPONSE");
  const productClicks = eventCount(analytics.byEvent, "PRODUCT_CLICK");
  const addToBagEvents = eventCount(analytics.byEvent, "ADD_TO_BAG");
  const successfulEvents = analytics.byStatus.find((row) => row.status === "SUCCESS")?._count._all ?? 0;
  const successRate = analytics.totals._count._all
    ? Math.round((successfulEvents / analytics.totals._count._all) * 100)
    : 0;
  const averageLatency = Math.round(analytics.totals._avg.latencyMs ?? 0);

  return (
    <AiAssistantAdminShell>
      <div className="space-y-6">
      <AiPageHeader
        icon={BarChart3}
        title="Assistant analytics"
        description="Operational usage, reliability, handoff, and product-engagement signals. Counts are derived from first-party AI usage records."
        actions={
          <div className="flex border border-gray-300 bg-white" aria-label="Analytics date range">
            {([7, 30, 90] as const).map((range) => (
              <Link
                key={range}
                href={`/admin/ai-assistant/analytics?days=${range}`}
                aria-current={days === range ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border-r border-gray-300 px-3 text-xs font-bold last:border-r-0 ${days === range ? "bg-brand-black text-white" : "text-gray-600 hover:bg-gray-50"}`}
              >
                {range} days
              </Link>
            ))}
          </div>
        }
      />

      <section aria-label="Usage summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AiStatCard icon={Bot} label="AI responses" value={responseEvents.toLocaleString("en-GH")} detail={`${successRate}% successful AI responses`} />
        <AiStatCard icon={Clock3} label="Average latency" value={averageLatency ? `${averageLatency} ms` : "—"} detail="Across AI response attempts only" />
        <AiStatCard icon={Sparkles} label="Tokens" value={(analytics.totals._sum.totalTokens ?? 0).toLocaleString("en-GH")} detail={`${(analytics.totals._sum.toolCallCount ?? 0).toLocaleString("en-GH")} tool calls`} />
        <AiStatCard icon={UserRoundCheck} label="Handoffs" value={analytics.handoffsRequested.toLocaleString("en-GH")} detail={`${analytics.handoffsResolved.toLocaleString("en-GH")} resolved during the period`} />
      </section>

      <section aria-label="Engagement summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AiStatCard icon={MessageSquareText} label="Conversations started" value={analytics.conversationsStarted.toLocaleString("en-GH")} detail={`${analytics.conversationsClosed.toLocaleString("en-GH")} conversations closed`} />
        <AiStatCard icon={MousePointerClick} label="Product clicks" value={productClicks.toLocaleString("en-GH")} detail="Clicks attributed to assistant suggestions" />
        <AiStatCard icon={PackagePlus} label="Add to bag" value={addToBagEvents.toLocaleString("en-GH")} detail="Add-to-bag events attributed to the assistant" />
        <AiStatCard icon={Sparkles} label="Recommendations" value={(analytics.totals._sum.recommendationCount ?? 0).toLocaleString("en-GH")} detail={`${(analytics.totals._sum.imageCount ?? 0).toLocaleString("en-GH")} uploaded image inputs`} />
      </section>

      <div>
        <h2 className="text-sm font-black uppercase tracking-widest text-gray-800">Commerce funnel</h2>
        <p className="mt-1 text-xs leading-5 text-gray-500">Approximate, privacy-conscious rates use distinct attributed conversations; completed orders use the durable order marker.</p>
        <section aria-label="AI commerce conversion funnel" className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <AiStatCard
            icon={MousePointerClick}
            label="Recommendation click-through"
            value={`${analytics.funnel.clickThroughRate}%`}
            detail={`${analytics.funnel.clickedConversations.toLocaleString("en-GH")} of ${analytics.funnel.recommendedConversations.toLocaleString("en-GH")} recommended conversations`}
          />
          <AiStatCard
            icon={PackagePlus}
            label="Add-to-bag conversion"
            value={`${analytics.funnel.addToBagRate}%`}
            detail={`${analytics.funnel.addToBagConversations.toLocaleString("en-GH")} distinct conversations added an item`}
          />
          <AiStatCard
            icon={CreditCard}
            label="Checkout starts"
            value={analytics.funnel.checkoutConversations.toLocaleString("en-GH")}
            detail={`${analytics.funnel.checkoutStartRate}% of add-to-bag conversations`}
          />
          <AiStatCard
            icon={CircleCheckBig}
            label="AI-assisted orders"
            value={analytics.funnel.assistedOrders.toLocaleString("en-GH")}
            detail={`${analytics.funnel.completedOrderRate}% checkout-to-order conversion`}
          />
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
        <section className="border border-gray-200 bg-white" aria-labelledby="daily-activity-heading">
          <div className="border-b border-gray-200 px-5 py-4">
            <h2 id="daily-activity-heading" className="text-sm font-black uppercase tracking-widest">Daily activity</h2>
          </div>
          {analytics.daily.length ? (
            <div className="max-w-full overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm">
                <thead className="bg-gray-50 text-xs uppercase tracking-widest text-gray-500">
                  <tr><th scope="col" className="px-4 py-3 text-left">Date</th><th scope="col" className="px-4 py-3 text-right">Responses</th><th scope="col" className="px-4 py-3 text-right">Tokens</th><th scope="col" className="px-4 py-3 text-right">Recommendations</th><th scope="col" className="px-4 py-3 text-right">Avg latency</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {analytics.daily.map((row) => (
                    <tr key={row.day.toISOString()}>
                      <td className="px-4 py-3 font-semibold">{formatAiAdminDate(row.day, false)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{row._count._all.toLocaleString("en-GH")}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{(row._sum.totalTokens ?? 0).toLocaleString("en-GH")}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{(row._sum.recommendationCount ?? 0).toLocaleString("en-GH")}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{Math.round(row._avg.latencyMs ?? 0).toLocaleString("en-GH")} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="p-8 text-center text-sm text-gray-500">No AI usage has been recorded during this period.</p>}
        </section>

        <div className="space-y-6">
          <section className="border border-gray-200 bg-white" aria-labelledby="status-heading">
            <div className="border-b border-gray-200 px-5 py-4"><h2 id="status-heading" className="text-sm font-black uppercase tracking-widest">Event outcomes</h2></div>
            {analytics.byStatus.length ? (
              <ul className="divide-y divide-gray-100">
                {analytics.byStatus.map((row) => (
                  <li key={row.status} className="flex items-center justify-between gap-3 px-5 py-3"><AiStatusBadge status={row.status} /><span className="font-black tabular-nums">{row._count._all.toLocaleString("en-GH")}</span></li>
                ))}
              </ul>
            ) : <p className="p-5 text-sm text-gray-500">No outcomes recorded.</p>}
          </section>

          <section className="border border-gray-200 bg-white" aria-labelledby="intent-heading">
            <div className="border-b border-gray-200 px-5 py-4"><h2 id="intent-heading" className="text-sm font-black uppercase tracking-widest">Top intents</h2></div>
            {analytics.byIntent.length ? (
              <ol className="divide-y divide-gray-100">
                {analytics.byIntent.map((row) => (
                  <li key={row.intent || "unknown"} className="flex items-center justify-between gap-3 px-5 py-3"><span className="text-sm font-semibold capitalize">{(row.intent || "Unclassified").replaceAll("_", " ")}</span><span className="font-black tabular-nums">{row._count._all.toLocaleString("en-GH")}</span></li>
                ))}
              </ol>
            ) : <p className="p-5 text-sm text-gray-500">No classified intents recorded.</p>}
          </section>
        </div>
      </div>

      <section className="border border-gray-200 bg-white" aria-labelledby="products-heading">
        <div className="border-b border-gray-200 px-5 py-4"><h2 id="products-heading" className="text-sm font-black uppercase tracking-widest">Products engaged from assistant suggestions</h2></div>
        {analytics.topProducts.length ? (
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-widest text-gray-500"><tr><th scope="col" className="px-5 py-3 text-left">Product</th><th scope="col" className="px-5 py-3 text-right">Clicks</th><th scope="col" className="px-5 py-3 text-right">Added to bag</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {analytics.topProducts.map((product) => (
                  <tr key={product.id}><td className="px-5 py-3"><Link href={`/admin/products/${product.id}/edit`} className="font-bold hover:text-brand-pink">{product.name}</Link></td><td className="px-5 py-3 text-right font-semibold tabular-nums">{product.clicks}</td><td className="px-5 py-3 text-right font-semibold tabular-nums">{product.adds}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="p-8 text-center text-sm text-gray-500">No product engagement has been attributed to the assistant during this period.</p>}
      </section>
      </div>
    </AiAssistantAdminShell>
  );
}
