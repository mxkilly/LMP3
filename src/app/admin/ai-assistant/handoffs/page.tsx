import Link from "next/link";
import { Search, UserRoundCheck, UsersRound } from "lucide-react";
import {
  AiEmptyState,
  AiPageHeader,
  AiStatusBadge,
} from "@/components/admin/ai-assistant/AiAdminUi";
import AiAssistantAdminShell from "@/components/admin/ai-assistant/AiAssistantAdminShell";
import { formatAiAdminDate, truncateAiText } from "@/lib/ai/adminDisplay";
import {
  AI_HANDOFF_STATUSES,
  listAiHandoffs,
  type AiHandoffStatus,
} from "@/lib/ai/admin.server";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function pageHref(page: number, status: string, search: string): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (search) params.set("q", search);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/admin/ai-assistant/handoffs${query ? `?${query}` : ""}`;
}

export default async function AiHandoffsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const requestedStatus = firstParam(params.status).toUpperCase();
  const status = AI_HANDOFF_STATUSES.includes(requestedStatus as AiHandoffStatus)
    ? requestedStatus as AiHandoffStatus
    : undefined;
  const search = firstParam(params.q).trim().slice(0, 120);
  const page = Number.parseInt(firstParam(params.page) || "1", 10) || 1;
  const result = await listAiHandoffs({ page, status, search });

  return (
    <AiAssistantAdminShell>
      <div className="space-y-6">
      <AiPageHeader
        icon={UserRoundCheck}
        title="Human handoffs"
        description="Triage requests that need a team member, take ownership, and record when the customer’s request is resolved."
      />

      <form action="/admin/ai-assistant/handoffs" method="get" className="grid gap-3 border border-gray-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_12rem_auto]" role="search">
        <label className="relative min-w-0">
          <span className="sr-only">Search handoffs</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input name="q" defaultValue={search} className="input-field min-h-11 pl-10" placeholder="Customer, contact, topic, or summary" />
        </label>
        <label>
          <span className="sr-only">Handoff status</span>
          <select name="status" defaultValue={status ?? ""} className="input-field min-h-11 bg-white py-2.5">
            <option value="">All statuses</option>
            {AI_HANDOFF_STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <button type="submit" className="btn-primary min-h-11 px-5 py-2 text-xs">Apply filters</button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="font-semibold text-gray-700">{result.total.toLocaleString("en-GH")} handoff{result.total === 1 ? "" : "s"}</p>
        {(status || search) ? <Link href="/admin/ai-assistant/handoffs" className="text-xs font-bold text-gray-500 underline underline-offset-4 hover:text-brand-black">Clear filters</Link> : null}
      </div>

      {result.handoffs.length ? (
        <div className="max-w-full overflow-x-auto border border-gray-200 bg-white">
          <table className="w-full min-w-[58rem] text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-widest text-gray-500">
              <tr>
                <th scope="col" className="px-4 py-3 text-left">Customer</th>
                <th scope="col" className="px-4 py-3 text-left">Request</th>
                <th scope="col" className="px-4 py-3 text-left">Status</th>
                <th scope="col" className="px-4 py-3 text-left">Owner</th>
                <th scope="col" className="px-4 py-3 text-left">Requested</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {result.handoffs.map((handoff) => (
                <tr key={handoff.id} className="align-top hover:bg-gray-50">
                  <td className="px-4 py-4">
                    <Link href={`/admin/ai-assistant/handoffs/${handoff.id}`} className="font-bold text-brand-black hover:text-brand-pink">
                      {handoff.contactName || handoff.conversation.customer?.name || "Guest customer"}
                    </Link>
                    <p className="mt-1 text-xs text-gray-500">{handoff.contactEmail || handoff.contactPhone || handoff.conversation.customer?.email || "No contact supplied"}</p>
                    {handoff.order ? <p className="mt-2 font-mono text-[10px] text-gray-400">Order {handoff.order.orderNumber}</p> : null}
                  </td>
                  <td className="max-w-md px-4 py-4">
                    <p className="font-semibold text-gray-800">{handoff.topic || "Customer support"}</p>
                    <p className="mt-2 text-sm leading-5 text-gray-600">{truncateAiText(handoff.summary || handoff.reason, 130)}</p>
                  </td>
                  <td className="px-4 py-4"><AiStatusBadge status={handoff.status} /></td>
                  <td className="px-4 py-4 text-sm text-gray-600">{handoff.assignedTo?.name || "Unassigned"}</td>
                  <td className="px-4 py-4 text-xs text-gray-500">{formatAiAdminDate(handoff.requestedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <AiEmptyState icon={UsersRound} title="No matching handoffs" description="Try clearing the filters. New customer requests for a person will appear here." />
      )}

      {result.totalPages > 1 ? (
        <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Handoff pages">
          <p className="text-xs text-gray-500">Page {result.page} of {result.totalPages}</p>
          <div className="flex gap-2">
            {result.page > 1 ? <Link href={pageHref(result.page - 1, status ?? "", search)} className="inline-flex min-h-11 items-center border border-gray-300 bg-white px-4 text-xs font-bold hover:border-brand-black">Previous</Link> : null}
            {result.page < result.totalPages ? <Link href={pageHref(result.page + 1, status ?? "", search)} className="inline-flex min-h-11 items-center border border-gray-300 bg-white px-4 text-xs font-bold hover:border-brand-black">Next</Link> : null}
          </div>
        </nav>
      ) : null}
      </div>
    </AiAssistantAdminShell>
  );
}
