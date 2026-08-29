import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  CircleCheckBig,
  Clock3,
  MessageSquareText,
  MessagesSquare,
  Settings2,
  UserRoundCheck,
} from "lucide-react";
import {
  AiEmptyState,
  AiPageHeader,
  AiStatCard,
  AiStatusBadge,
} from "@/components/admin/ai-assistant/AiAdminUi";
import AiAssistantAdminShell from "@/components/admin/ai-assistant/AiAssistantAdminShell";
import { getAiAdminOverview } from "@/lib/ai/admin.server";
import { formatAiAdminDate, truncateAiText } from "@/lib/ai/adminDisplay";

export const dynamic = "force-dynamic";

export default async function AiAssistantDashboardPage() {
  const overview = await getAiAdminOverview();
  const { input: settings, aiAvailable, humanOnline } = overview.runtime;
  const pendingHandoffs = overview.openHandoffs + overview.assignedHandoffs;

  return (
    <AiAssistantAdminShell>
      <div className="space-y-6">
      <AiPageHeader
        icon={Bot}
        title="AI Style Assistant"
        description={`Monitor ${settings.assistantName}’s customer conversations, respond to human handoffs, and manage the assistant’s operational controls.`}
        actions={
          <Link href="/admin/ai-assistant/settings" className="btn-primary min-h-11 gap-2 px-4 py-2 text-xs">
            <Settings2 size={15} aria-hidden="true" /> Configure
          </Link>
        }
      />

      <section aria-labelledby="assistant-state-heading" className="border border-gray-200 bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="assistant-state-heading" className="text-sm font-black uppercase tracking-widest text-gray-800">Current operating state</h2>
            <p className="mt-2 text-sm leading-6 text-gray-500">
              {settings.enabled
                ? aiAvailable
                  ? `${settings.assistantName} is available to customers now.`
                  : humanOnline
                    ? "The human team is marked online, so the configured availability mode is keeping AI responses off."
                    : "The assistant is enabled but outside its configured availability window."
                : "The assistant is disabled and will not appear to customers."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <AiStatusBadge status={settings.enabled ? "READY" : "NEEDS_SETUP"} />
            <span className="inline-flex border border-gray-200 bg-gray-50 px-2 py-1 text-[10px] font-black uppercase tracking-widest text-gray-700">
              Human team {humanOnline ? "online" : "offline"}
            </span>
          </div>
        </div>
      </section>

      {!overview.providerConfigured ? (
        <div className="flex items-start gap-3 border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="status">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">OpenAI is not configured on the server.</p>
            <p className="mt-1 leading-6">Add the server-side environment key before enabling the assistant. Secret values are never displayed here.</p>
          </div>
        </div>
      ) : null}

      <section aria-label="AI Assistant summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AiStatCard icon={MessagesSquare} label="All conversations" value={overview.totalConversations} detail="Across customer and guest sessions" href="/admin/ai-assistant/conversations" />
        <AiStatCard icon={MessageSquareText} label="Active conversations" value={overview.openConversations + overview.handoffConversations} detail={`${overview.handoffConversations} currently in handoff`} href="/admin/ai-assistant/conversations?status=OPEN" />
        <AiStatCard icon={UserRoundCheck} label="Pending handoffs" value={pendingHandoffs} detail={`${overview.openHandoffs} unassigned · ${overview.assignedHandoffs} assigned`} href="/admin/ai-assistant/handoffs" />
        <AiStatCard icon={Clock3} label="Requests today" value={overview.requestsToday} detail={`~${overview.tokensToday.toLocaleString("en-GH")} tokens · ${overview.failedRequestsToday} non-successful`} href="/admin/ai-assistant/analytics" />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="border border-gray-200 bg-white" aria-labelledby="recent-handoffs-heading">
          <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
            <h2 id="recent-handoffs-heading" className="text-sm font-black uppercase tracking-widest">Handoffs needing attention</h2>
            <Link href="/admin/ai-assistant/handoffs" className="text-xs font-bold text-gray-500 hover:text-brand-black">View all</Link>
          </div>
          {overview.recentHandoffs.length ? (
            <ul className="divide-y divide-gray-100">
              {overview.recentHandoffs.map((handoff) => (
                <li key={handoff.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/admin/ai-assistant/handoffs/${handoff.id}`} className="font-bold text-brand-black hover:text-brand-pink">
                        {handoff.contactName || handoff.conversation.customer?.name || handoff.topic || "Customer handoff"}
                      </Link>
                      <p className="mt-1 text-xs text-gray-400">{formatAiAdminDate(handoff.requestedAt)}</p>
                    </div>
                    <AiStatusBadge status={handoff.status} />
                  </div>
                  <p className="mt-3 text-sm leading-6 text-gray-600">{truncateAiText(handoff.reason, 150)}</p>
                  {handoff.assignedTo ? <p className="mt-2 text-xs font-semibold text-gray-500">Assigned to {handoff.assignedTo.name}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-5">
              <AiEmptyState icon={CircleCheckBig} title="No pending handoffs" description="New requests for a team member will appear here." />
            </div>
          )}
        </section>

        <section className="border border-gray-200 bg-white" aria-labelledby="recent-conversations-heading">
          <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
            <h2 id="recent-conversations-heading" className="text-sm font-black uppercase tracking-widest">Recent conversations</h2>
            <Link href="/admin/ai-assistant/conversations" className="text-xs font-bold text-gray-500 hover:text-brand-black">View all</Link>
          </div>
          {overview.recentConversations.length ? (
            <ul className="divide-y divide-gray-100">
              {overview.recentConversations.map((conversation) => (
                <li key={conversation.id} className="flex items-start justify-between gap-4 p-5">
                  <div className="min-w-0">
                    <Link href={`/admin/ai-assistant/conversations/${conversation.id}`} className="font-bold text-brand-black hover:text-brand-pink">
                      {conversation.customer?.name || conversation.customer?.email || "Guest customer"}
                    </Link>
                    <p className="mt-1 text-xs text-gray-400">{conversation._count.messages} messages · {formatAiAdminDate(conversation.lastActivityAt)}</p>
                    {conversation.sourcePage ? <p className="mt-2 truncate text-xs text-gray-500">From {conversation.sourcePage}</p> : null}
                  </div>
                  <AiStatusBadge status={conversation.status} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-5">
              <AiEmptyState icon={MessagesSquare} title="No conversations yet" description="Conversations will appear after the assistant is enabled and customers begin using it." />
            </div>
          )}
        </section>
      </div>

      <section className="grid gap-3 border border-gray-200 bg-white p-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Service readiness">
        {[
          ["AI provider", overview.providerConfigured, overview.providerConfigured ? `Model: ${overview.model}` : "Server key is not configured"],
          ["WhatsApp service", overview.whatsappConfigured, "Optional handoff alerts"],
          ["Handoff template", overview.handoffTemplateConfigured, "Required for WhatsApp alerts"],
          ["Handoff retry worker", overview.handoffRetryWorkerConfigured, overview.handoffRetryWorkerConfigured ? "Dedicated urgent-alert retries enabled" : "External scheduler is required"],
          ["Retention cleanup", overview.retentionCleanupConfigured, overview.retentionCleanupConfigured ? "Secured daily schedule" : "CRON_SECRET is required"],
          ["Rate limiting", overview.rateLimitBackend === "Upstash Redis", overview.rateLimitBackend],
        ].map(([label, ready, detail]) => (
          <div key={String(label)} className="border-l-2 border-gray-200 pl-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-black uppercase tracking-widest text-gray-700">{String(label)}</p>
              <AiStatusBadge status={ready ? "READY" : "NEEDS_SETUP"} />
            </div>
            <p className="mt-2 text-xs leading-5 text-gray-500">{String(detail)}</p>
          </div>
        ))}
      </section>
      </div>
    </AiAssistantAdminShell>
  );
}
