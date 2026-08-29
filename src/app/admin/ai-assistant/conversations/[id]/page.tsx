import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bot, Clock3, Gauge, Mail, MessageSquareText, Phone, UserRound } from "lucide-react";
import AiTranscript from "@/components/admin/ai-assistant/AiTranscript";
import AiAssistantAdminShell from "@/components/admin/ai-assistant/AiAssistantAdminShell";
import { AiPageHeader, AiStatusBadge } from "@/components/admin/ai-assistant/AiAdminUi";
import { getAiConversationDetail } from "@/lib/ai/admin.server";
import { formatAiAdminDate } from "@/lib/ai/adminDisplay";

export const dynamic = "force-dynamic";

export default async function AiConversationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const conversation = await getAiConversationDetail(id);
  if (!conversation) notFound();

  const averageLatency = Math.round(conversation.usage._avg.latencyMs ?? 0);

  return (
    <AiAssistantAdminShell>
      <div className="space-y-6">
      <Link href="/admin/ai-assistant/conversations" className="inline-flex min-h-11 items-center gap-2 text-xs font-bold text-gray-600 hover:text-brand-black">
        <ArrowLeft size={15} aria-hidden="true" /> Back to conversations
      </Link>
      <AiPageHeader
        icon={MessageSquareText}
        title={conversation.customer?.name || conversation.customer?.email || "Guest conversation"}
        description={`Started ${formatAiAdminDate(conversation.startedAt)} · ${conversation._count.messages} recorded messages`}
        actions={<AiStatusBadge status={conversation.status} />}
      />

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0 border border-gray-200 bg-white p-4 sm:p-5" aria-labelledby="transcript-heading">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-4">
            <h2 id="transcript-heading" className="text-sm font-black uppercase tracking-widest">Transcript</h2>
            <p className="text-xs text-gray-400">Times shown in Africa/Accra</p>
          </div>
          {conversation.messages.length ? <AiTranscript messages={conversation.messages} /> : <p className="py-10 text-center text-sm text-gray-500">No messages were recorded for this conversation.</p>}
          {conversation._count.messages > conversation.messages.length ? (
            <p className="mt-4 border border-gray-200 bg-gray-50 p-3 text-xs text-gray-500" role="note">
              Showing the latest {conversation.messages.length} of {conversation._count.messages} messages.
            </p>
          ) : null}
        </section>

        <aside className="space-y-4">
          <section className="border border-gray-200 bg-white p-5" aria-labelledby="customer-heading">
            <h2 id="customer-heading" className="text-xs font-black uppercase tracking-widest text-gray-700">Customer</h2>
            {conversation.customer ? (
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-start gap-2"><UserRound size={15} className="mt-0.5 text-gray-400" aria-hidden="true" /><div><dt className="sr-only">Name</dt><dd>{conversation.customer.name}</dd></div></div>
                <div className="flex items-start gap-2"><Mail size={15} className="mt-0.5 text-gray-400" aria-hidden="true" /><div className="min-w-0"><dt className="sr-only">Email</dt><dd className="break-all"><a href={`mailto:${conversation.customer.email}`} className="hover:text-brand-pink">{conversation.customer.email}</a></dd></div></div>
                {conversation.customer.phone ? <div className="flex items-start gap-2"><Phone size={15} className="mt-0.5 text-gray-400" aria-hidden="true" /><div><dt className="sr-only">Phone</dt><dd><a href={`tel:${conversation.customer.phone}`} className="hover:text-brand-pink">{conversation.customer.phone}</a></dd></div></div> : null}
              </dl>
            ) : <p className="mt-3 text-sm leading-6 text-gray-500">Guest session. Anonymous-session hashes are intentionally hidden.</p>}
          </section>

          <section className="border border-gray-200 bg-white p-5" aria-labelledby="context-heading">
            <h2 id="context-heading" className="text-xs font-black uppercase tracking-widest text-gray-700">Session context</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div><dt className="text-xs text-gray-400">Assistant</dt><dd className="mt-1 font-semibold">{conversation.assistantNameSnapshot}</dd></div>
              <div><dt className="text-xs text-gray-400">Source</dt><dd className="mt-1 font-semibold">{conversation.source}</dd></div>
              <div><dt className="text-xs text-gray-400">Source page</dt><dd className="mt-1 break-words font-semibold">{conversation.sourcePage || "Not recorded"}</dd></div>
              <div><dt className="text-xs text-gray-400">Last activity</dt><dd className="mt-1 font-semibold">{formatAiAdminDate(conversation.lastActivityAt)}</dd></div>
            </dl>
          </section>

          <section className="border border-gray-200 bg-white p-5" aria-labelledby="usage-heading">
            <h2 id="usage-heading" className="text-xs font-black uppercase tracking-widest text-gray-700">Usage summary</h2>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div><dt className="flex items-center gap-1 text-xs text-gray-400"><Bot size={13} aria-hidden="true" /> Events</dt><dd className="mt-1 text-lg font-black">{conversation.usage._count._all}</dd></div>
              <div><dt className="flex items-center gap-1 text-xs text-gray-400"><Gauge size={13} aria-hidden="true" /> Tokens</dt><dd className="mt-1 text-lg font-black">{(conversation.usage._sum.totalTokens ?? 0).toLocaleString("en-GH")}</dd></div>
              <div><dt className="flex items-center gap-1 text-xs text-gray-400"><Clock3 size={13} aria-hidden="true" /> Avg latency</dt><dd className="mt-1 text-lg font-black">{averageLatency ? `${averageLatency} ms` : "—"}</dd></div>
              <div><dt className="text-xs text-gray-400">Recommendations</dt><dd className="mt-1 text-lg font-black">{conversation.usage._sum.recommendationCount ?? 0}</dd></div>
            </dl>
          </section>

          <section className="border border-gray-200 bg-white p-5" aria-labelledby="handoffs-heading">
            <h2 id="handoffs-heading" className="text-xs font-black uppercase tracking-widest text-gray-700">Handoffs ({conversation._count.handoffs})</h2>
            {conversation.handoffs.length ? (
              <ul className="mt-4 space-y-3">
                {conversation.handoffs.map((handoff) => (
                  <li key={handoff.id} className="border-t border-gray-100 pt-3 first:border-0 first:pt-0">
                    <Link href={`/admin/ai-assistant/handoffs/${handoff.id}`} className="text-sm font-bold hover:text-brand-pink">{handoff.topic || handoff.reason}</Link>
                    <div className="mt-2 flex flex-wrap items-center gap-2"><AiStatusBadge status={handoff.status} /><span className="text-xs text-gray-400">{formatAiAdminDate(handoff.requestedAt)}</span></div>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-gray-500">No human handoffs.</p>}
          </section>
        </aside>
      </div>
      </div>
    </AiAssistantAdminShell>
  );
}
