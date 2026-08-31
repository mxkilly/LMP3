import Link from "next/link";
import type { LucideIcon } from "lucide-react";

const STATUS_STYLES: Record<string, string> = {
  OPEN: "border-amber-200 bg-amber-50 text-amber-800",
  HANDOFF: "border-blue-200 bg-blue-50 text-blue-800",
  ASSIGNED: "border-blue-200 bg-blue-50 text-blue-800",
  RESOLVED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  CLOSED: "border-gray-200 bg-gray-100 text-gray-700",
  SUCCESS: "border-emerald-200 bg-emerald-50 text-emerald-800",
  FAILED: "border-red-200 bg-red-50 text-red-800",
  RATE_LIMITED: "border-amber-200 bg-amber-50 text-amber-800",
  BLOCKED: "border-red-200 bg-red-50 text-red-800",
  TIMEOUT: "border-orange-200 bg-orange-50 text-orange-800",
  READY: "border-emerald-200 bg-emerald-50 text-emerald-800",
  NEEDS_SETUP: "border-amber-200 bg-amber-50 text-amber-800",
};

export function AiPageHeader({
  icon: Icon,
  title,
  description,
  actions,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-gray-200 pb-6 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center border border-gray-200 bg-white text-brand-pink">
          <Icon size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-black text-brand-black">{title}</h1>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-gray-500">{description}</p>
        </div>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function AiStatusBadge({ status }: { status: string }) {
  const label = status.replaceAll("_", " ");
  return (
    <span className={`inline-flex border px-2 py-1 text-[10px] font-black uppercase tracking-widest ${STATUS_STYLES[status] ?? "border-gray-200 bg-gray-50 text-gray-700"}`}>
      {label}
    </span>
  );
}

export function AiStatCard({
  icon: Icon,
  label,
  value,
  detail,
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  detail?: string;
  href?: string;
}) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-widest text-gray-500">{label}</p>
        <Icon size={17} className="shrink-0 text-brand-pink" aria-hidden="true" />
      </div>
      <p className="mt-4 text-3xl font-black leading-none text-brand-black">{value}</p>
      {detail ? <p className="mt-2 text-xs leading-5 text-gray-500">{detail}</p> : null}
    </>
  );

  return href ? (
    <Link href={href} className="block min-h-36 border border-gray-200 bg-white p-5 transition-colors hover:border-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2">
      {content}
    </Link>
  ) : (
    <article className="min-h-36 border border-gray-200 bg-white p-5">{content}</article>
  );
}

export function AiEmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="border border-dashed border-gray-300 bg-white px-5 py-12 text-center" role="status">
      <Icon size={28} className="mx-auto text-gray-400" aria-hidden="true" />
      <h2 className="mt-4 text-sm font-black uppercase tracking-widest text-gray-800">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">{description}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}
