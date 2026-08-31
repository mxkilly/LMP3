import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BellRing,
  ExternalLink,
  Mail,
  Package,
  Phone,
  ShoppingBag,
  UserRound,
  UserRoundCheck,
} from "lucide-react";
import AiHandoffActions from "@/components/admin/ai-assistant/AiHandoffActions";
import AiAssistantAdminShell from "@/components/admin/ai-assistant/AiAssistantAdminShell";
import AiTranscript from "@/components/admin/ai-assistant/AiTranscript";
import { AiPageHeader, AiStatusBadge } from "@/components/admin/ai-assistant/AiAdminUi";
import { getAiHandoffDetail } from "@/lib/ai/admin.server";
import { formatAiAdminDate } from "@/lib/ai/adminDisplay";
import { formatPrice } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AiHandoffDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const handoff = await getAiHandoffDetail(id);
  if (!handoff) notFound();

  const customer = handoff.conversation.customer;
  const contactName = handoff.contactName || customer?.name || "Guest customer";
  const contactEmail = handoff.contactEmail || customer?.email;
  const contactPhone = handoff.contactPhone || customer?.phone;

  return (
    <AiAssistantAdminShell>
      <div className="space-y-6">
      <Link href="/admin/ai-assistant/handoffs" className="inline-flex min-h-11 items-center gap-2 text-xs font-bold text-gray-600 hover:text-brand-black">
        <ArrowLeft size={15} aria-hidden="true" /> Back to handoffs
      </Link>
      <AiPageHeader
        icon={UserRoundCheck}
        title={handoff.topic || "Customer handoff"}
        description={`Requested by ${contactName} on ${formatAiAdminDate(handoff.requestedAt)}`}
        actions={<AiStatusBadge status={handoff.status} />}
      />

      <section className="border border-gray-200 bg-white p-5" aria-labelledby="handoff-actions-heading">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div>
            <h2 id="handoff-actions-heading" className="text-xs font-black uppercase tracking-widest text-gray-700">Ownership and resolution</h2>
            <p className="mt-2 text-sm leading-6 text-gray-500">
              {handoff.assignedTo
                ? `Assigned to ${handoff.assignedTo.name}${handoff.assignedAt ? ` since ${formatAiAdminDate(handoff.assignedAt)}` : ""}.`
                : "This request is not assigned to an administrator."}
              {handoff.resolvedAt ? ` Resolved ${formatAiAdminDate(handoff.resolvedAt)}.` : ""}
            </p>
          </div>
          <AiHandoffActions handoffId={handoff.id} status={handoff.status} />
        </div>
      </section>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-6">
          <section className="border border-gray-200 bg-white p-5" aria-labelledby="request-heading">
            <h2 id="request-heading" className="text-sm font-black uppercase tracking-widest">Request details</h2>
            <dl className="mt-5 space-y-5">
              <div>
                <dt className="text-xs font-bold uppercase tracking-widest text-gray-400">Reason</dt>
                <dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-gray-800">{handoff.reason}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-widest text-gray-400">AI summary</dt>
                <dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-gray-800">{handoff.summary}</dd>
              </div>
            </dl>
          </section>

          <section className="border border-gray-200 bg-white p-4 sm:p-5" aria-labelledby="handoff-transcript-heading">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-4">
              <h2 id="handoff-transcript-heading" className="text-sm font-black uppercase tracking-widest">Conversation context</h2>
              <Link href={`/admin/ai-assistant/conversations/${handoff.conversation.id}`} className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-brand-black">
                Full conversation <ExternalLink size={12} aria-hidden="true" />
              </Link>
            </div>
            {handoff.conversation.messages.length
              ? <AiTranscript messages={handoff.conversation.messages} />
              : <p className="py-10 text-center text-sm text-gray-500">No transcript is available.</p>}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="border border-gray-200 bg-white p-5" aria-labelledby="contact-heading">
            <h2 id="contact-heading" className="text-xs font-black uppercase tracking-widest text-gray-700">Customer contact</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start gap-2"><UserRound size={15} className="mt-0.5 text-gray-400" aria-hidden="true" /><div><dt className="sr-only">Name</dt><dd>{contactName}</dd></div></div>
              {contactEmail ? <div className="flex items-start gap-2"><Mail size={15} className="mt-0.5 text-gray-400" aria-hidden="true" /><div className="min-w-0"><dt className="sr-only">Email</dt><dd className="break-all"><a href={`mailto:${contactEmail}`} className="hover:text-brand-pink">{contactEmail}</a></dd></div></div> : null}
              {contactPhone ? <div className="flex items-start gap-2"><Phone size={15} className="mt-0.5 text-gray-400" aria-hidden="true" /><div><dt className="sr-only">Phone</dt><dd><a href={`tel:${contactPhone}`} className="hover:text-brand-pink">{contactPhone}</a></dd></div></div> : null}
            </dl>
            {!contactEmail && !contactPhone ? <p className="mt-3 text-sm leading-6 text-gray-500">No direct contact method was supplied.</p> : null}
          </section>

          {handoff.order ? (
            <section className="border border-gray-200 bg-white p-5" aria-labelledby="order-heading">
              <h2 id="order-heading" className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-700"><ShoppingBag size={14} aria-hidden="true" /> Linked order</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="text-xs text-gray-400">Order</dt><dd className="mt-1 font-mono font-bold">{handoff.order.orderNumber}</dd></div>
                <div><dt className="text-xs text-gray-400">Total</dt><dd className="mt-1 font-bold">{formatPrice(handoff.order.total)}</dd></div>
                <div><dt className="text-xs text-gray-400">Order / payment</dt><dd className="mt-1"><AiStatusBadge status={handoff.order.status} /> <AiStatusBadge status={handoff.order.paymentStatus} /></dd></div>
              </dl>
              <Link href="/admin/orders" className="mt-4 inline-flex min-h-11 items-center gap-2 text-xs font-bold text-gray-600 hover:text-brand-black">Open order management <ExternalLink size={12} aria-hidden="true" /></Link>
            </section>
          ) : null}

          {handoff.products.length ? (
            <section className="border border-gray-200 bg-white p-5" aria-labelledby="products-heading">
              <h2 id="products-heading" className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-700"><Package size={14} aria-hidden="true" /> Referenced products</h2>
              <ul className="mt-4 space-y-3">
                {handoff.products.map((product) => (
                  <li key={product.id}><Link href={`/admin/products/${product.id}/edit`} className="text-sm font-bold hover:text-brand-pink">{product.name}</Link></li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="border border-gray-200 bg-white p-5" aria-labelledby="delivery-heading">
            <h2 id="delivery-heading" className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-700"><BellRing size={14} aria-hidden="true" /> Handoff alerts</h2>
            {handoff.whatsappDispatches.length ? (
              <ul className="mt-4 space-y-3">
                {handoff.whatsappDispatches.map((dispatch) => (
                  <li key={dispatch.id} className="border-t border-gray-100 pt-3 first:border-0 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-bold">{dispatch.event.replaceAll("_", " ")}</span><AiStatusBadge status={dispatch.status} /></div>
                    <p className="mt-1 text-xs text-gray-400">{formatAiAdminDate(dispatch.sentAt || dispatch.createdAt)} · {dispatch.attempts} attempt{dispatch.attempts === 1 ? "" : "s"}</p>
                    {dispatch.errorCode ? <p className="mt-1 text-xs font-semibold text-red-700">Provider code: {dispatch.errorCode}</p> : null}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm leading-6 text-gray-500">No WhatsApp handoff alert was recorded.</p>}
          </section>
        </aside>
      </div>
      </div>
    </AiAssistantAdminShell>
  );
}
