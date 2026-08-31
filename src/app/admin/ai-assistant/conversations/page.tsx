import Link from "next/link";
import { MessageSquareText, Search, UsersRound } from "lucide-react";
import {
  AiEmptyState,
  AiPageHeader,
  AiStatusBadge,
} from "@/components/admin/ai-assistant/AiAdminUi";
import AiAssistantAdminShell from "@/components/admin/ai-assistant/AiAssistantAdminShell";
import { formatAiAdminDate, truncateAiText } from "@/lib/ai/adminDisplay";
import {
  AI_CONVERSATION_STATUSES,
  listAiConversations,
  type AiConversationStatus,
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
  return `/admin/ai-assistant/conversations${query ? `?${query}` : ""}`;
}

export default async function AiConversationsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const requestedStatus = firstParam(params.status).toUpperCase();
  const status = AI_CONVERSATION_STATUSES.includes(requestedStatus as AiConversationStatus)
    ? requestedStatus as AiConversationStatus
    : undefined;
  const search = firstParam(params.q).trim().slice(0, 120);
  const page = Number.parseInt(firstParam(params.page) || "1", 10) || 1;
  const result = await listAiConversations({ page, status, search });

  return (
    <AiAssistantAdminShell>
      <div className="space-y-6">
      <AiPageHeader
        icon={MessageSquareText}
        title="Conversations"
        description="Review customer and guest transcripts without exposing hidden prompts, message metadata, or anonymous-session identifiers."
      />

      <form action="/admin/ai-assistant/conversations" method="get" className="grid gap-3 border border-gray-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_12rem_auto]" role="search">
        <label className="relative min-w-0">
          <span className="sr-only">Search conversations</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input name="q" defaultValue={search} className="input-field min-h-11 pl-10" placeholder="Customer name, email, page, or conversation ID" />
        </label>
        <label>
          <span className="sr-only">Conversation status</span>
          <select name="status" defaultValue={status ?? ""} className="input-field min-h-11 bg-white py-2.5">
            <option value="">All statuses</option>
            {AI_CONVERSATION_STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <button type="submit" className="btn-primary min-h-11 px-5 py-2 text-xs">Apply filters</button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="font-semibold text-gray-700">{result.total.toLocaleString("en-GH")} conversation{result.total === 1 ? "" : "s"}</p>
        {(status || search) ? <Link href="/admin/ai-assistant/conversations" className="text-xs font-bold text-gray-500 underline underline-offset-4 hover:text-brand-black">Clear filters</Link> : null}
      </div>

      {result.conversations.length ? (
        <div className="max-w-full overflow-x-auto border border-gray-200 bg-white">
          <table className="w-full min-w-[52rem] text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-widest text-gray-500">
              <tr>
                <th scope="col" className="px-4 py-3 text-left">Customer</th>
                <th scope="col" className="px-4 py-3 text-left">Latest activity</th>
                <th scope="col" className="px-4 py-3 text-left">Status</th>
                <th scope="col" className="px-4 py-3 text-right">Messages</th>
                <th scope="col" className="px-4 py-3 text-right">Handoffs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {result.conversations.map((conversation) => {
                const latest = conversation.messages[0];
                return (
                  <tr key={conversation.id} className="align-top hover:bg-gray-50">
                    <td className="px-4 py-4">
                      <Link href={`/admin/ai-assistant/conversations/${conversation.id}`} className="font-bold text-brand-black hover:text-brand-pink">
                        {conversation.customer?.name || conversation.customer?.email || "Guest customer"}
                      </Link>
                      <p className="mt-1 font-mono text-[10px] text-gray-400">{conversation.id}</p>
                      {conversation.sourcePage ? <p className="mt-2 max-w-64 truncate text-xs text-gray-500">{conversation.sourcePage}</p> : null}
                    </td>
                    <td className="max-w-sm px-4 py-4">
                      <p className="text-xs text-gray-400">{formatAiAdminDate(conversation.lastActivityAt)}</p>
                      <p className="mt-2 text-sm leading-5 text-gray-600">
                        {latest ? truncateAiText(latest.content, 110) : "No messages recorded."}
                      </p>
                    </td>
                    <td className="px-4 py-4"><AiStatusBadge status={conversation.status} /></td>
                    <td className="px-4 py-4 text-right font-bold tabular-nums">{conversation._count.messages}</td>
                    <td className="px-4 py-4 text-right font-bold tabular-nums">{conversation._count.handoffs}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <AiEmptyState icon={UsersRound} title="No matching conversations" description="Try clearing the search or choosing another status. New assistant sessions will appear here automatically." />
      )}

      {result.totalPages > 1 ? (
        <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Conversation pages">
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
