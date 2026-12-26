"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CircleAlert, Loader2, ShieldAlert } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";

type ReadinessState = "READY" | "CONFIGURED_DISABLED" | "PARTIAL" | "MISSING" | "ERROR";

type TemplateReadiness = {
  group: "order" | "ai" | "optional";
  label: string;
  variable: string;
  configured: boolean;
  configuredName: string | null;
  approvalStatus: string;
};

type AiVisualizationReadiness = {
  kind: "ai-visualization";
  featureEnabled: boolean;
  openAiConfigured: boolean;
  blobConfigured: boolean;
  modelConfigured: boolean;
  cacheReachable: boolean;
  model: string;
  cache: {
    reachable: boolean;
    total: number;
    ready: number;
    pending: number;
    failed: number;
    lastGeneration: { status: string; errorCode: string | null; updatedAt: string } | null;
  };
};

type WhatsAppReadiness = {
  kind: "whatsapp";
  approvalCheck: string;
  approvedTemplateCount: number;
  templates: TemplateReadiness[];
  accessTokenConfigured: boolean;
  phoneNumberIdConfigured: boolean;
  senderCredentialsConfigured: boolean;
  businessAccountIdConfigured: boolean;
  graphApiVersion: string;
  language: string;
  allDedicatedOrderTemplatesConfigured: boolean;
  aiHandoffConfigured: boolean;
  templateApprovalsVerified: boolean;
  retryWorkerEnabled: boolean;
  webhook: { verifyTokenConfigured: boolean; appSecretConfigured: boolean; ready: boolean };
  legacyOrderTemplateConfigured: boolean;
};

type Service = {
  id: string;
  name: string;
  configured: boolean;
  ready?: boolean;
  status?: ReadinessState;
  required: boolean;
  intentionallyDisabled?: boolean;
  variables: string[];
  purpose: string;
  readiness?: AiVisualizationReadiness | WhatsAppReadiness;
};

function ReadinessRow({ label, ready, readyLabel = "Configured", missingLabel = "Missing" }: { label: string; ready: boolean; readyLabel?: string; missingLabel?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded bg-gray-50 px-2 py-1.5">
      <dt className="text-gray-600">{label}</dt>
      <dd className={ready ? "font-bold text-green-700" : "font-bold text-amber-700"}>{ready ? readyLabel : missingLabel}</dd>
    </div>
  );
}

function formatAdminTimestamp(value: string): string {
  return value.replace("T", " ").replace(/\.\d{3}Z$/, " UTC");
}

function AiVisualizationDetails({ readiness }: { readiness: AiVisualizationReadiness }) {
  return (
    <div className="mt-4 border-t pt-3 text-xs">
      <h3 className="mb-2 text-[10px] font-black uppercase tracking-wider text-gray-500">AI Product Visualization readiness</h3>
      <dl className="grid gap-2 sm:grid-cols-2">
        <ReadinessRow label="OpenAI API key" ready={readiness.openAiConfigured} />
        <ReadinessRow label="Blob storage token" ready={readiness.blobConfigured} />
        <ReadinessRow label="Generation model" ready={readiness.modelConfigured} />
        <ReadinessRow label="Storefront feature" ready={readiness.featureEnabled} readyLabel="Enabled" missingLabel="Disabled" />
        <ReadinessRow label="Visualization cache" ready={readiness.cacheReachable} readyLabel="Available" missingLabel="Error" />
        <div className="flex items-center justify-between gap-3 rounded bg-gray-50 px-2 py-1.5"><dt className="text-gray-600">Model</dt><dd className="max-w-40 truncate font-mono font-semibold" title={readiness.model}>{readiness.model}</dd></div>
      </dl>
      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
        {[["Cached", readiness.cache.total], ["Ready", readiness.cache.ready], ["Pending", readiness.cache.pending], ["Failed", readiness.cache.failed]].map(([label, value]) => (
          <div key={String(label)} className="rounded border border-gray-100 px-1 py-2"><strong className="block text-sm text-gray-900">{value}</strong><span className="text-[10px] text-gray-500">{label}</span></div>
        ))}
      </div>
      {readiness.cache.lastGeneration ? (
        <p className="mt-3 text-gray-500">Last generation: <strong className="text-gray-700">{readiness.cache.lastGeneration.status}</strong> · <time dateTime={readiness.cache.lastGeneration.updatedAt}>{formatAdminTimestamp(readiness.cache.lastGeneration.updatedAt)}</time>{readiness.cache.lastGeneration.errorCode ? ` · ${readiness.cache.lastGeneration.errorCode}` : ""}</p>
      ) : <p className="mt-3 text-gray-500">No cached generation has been recorded yet.</p>}
      <Link href="/admin/products" className="btn-outline mt-3 inline-flex min-h-11 items-center px-4 text-xs">Manage / clear product caches</Link>
    </div>
  );
}

function WhatsAppDetails({ readiness }: { readiness: WhatsAppReadiness }) {
  const groups = [
    { id: "order", title: "Customer order templates" },
    { id: "ai", title: "AI/Admin handoff" },
    { id: "optional", title: "Optional marketing templates" },
  ] as const;

  return (
    <div className="mt-4 border-t pt-3 text-xs">
      <dl className="grid gap-2 sm:grid-cols-2">
        <ReadinessRow label="WhatsApp access token" ready={readiness.accessTokenConfigured} />
        <ReadinessRow label="Phone number ID" ready={readiness.phoneNumberIdConfigured} />
        <ReadinessRow label="Sender credentials" ready={readiness.senderCredentialsConfigured} />
        <ReadinessRow label="WhatsApp Business Account ID" ready={readiness.businessAccountIdConfigured} />
        <ReadinessRow label="Webhook verify token" ready={readiness.webhook.verifyTokenConfigured} />
        <ReadinessRow label="App secret" ready={readiness.webhook.appSecretConfigured} />
        <ReadinessRow label="Webhook verification" ready={readiness.webhook.ready} />
        <ReadinessRow label="All 8 order templates" ready={readiness.allDedicatedOrderTemplatesConfigured} />
        <ReadinessRow label="AI handoff template" ready={readiness.aiHandoffConfigured} />
        <ReadinessRow label="Template approvals" ready={readiness.templateApprovalsVerified} readyLabel="Verified" missingLabel="Check required" />
        <ReadinessRow label="AI retry worker" ready={readiness.retryWorkerEnabled} readyLabel="Enabled" missingLabel="Disabled" />
        <div className="flex items-center justify-between gap-3 rounded bg-gray-50 px-2 py-1.5"><dt className="text-gray-600">Language / Graph API</dt><dd className="font-mono font-semibold">{readiness.language} / {readiness.graphApiVersion}</dd></div>
      </dl>
      {readiness.legacyOrderTemplateConfigured && (
        <p className="mt-3 rounded border border-amber-200 bg-amber-50 p-2 font-semibold text-amber-800">Legacy order-status fallback is configured. Fresh Production setup must remove it and use all 8 dedicated templates.</p>
      )}
      <p className="mt-3 font-bold text-gray-700">Template approval: {readiness.approvalCheck.replace(/_/g, " ").toLowerCase()}</p>
      <p className="mt-1 text-gray-500">{readiness.approvedTemplateCount} configured template{readiness.approvedTemplateCount === 1 ? " is" : "s are"} verified as approved by Meta.</p>
      {groups.map((group) => {
        const templates = readiness.templates.filter((template) => template.group === group.id);
        if (!templates.length) return null;
        return (
          <div key={group.id} className="mt-4">
            <h3 className="text-[10px] font-black uppercase tracking-wider text-gray-500">{group.title}</h3>
            <ul className="mt-2 space-y-1.5" aria-label={`${group.title} readiness`}>
              {templates.map((template) => (
                <li key={template.variable} className="grid gap-1 rounded border border-gray-100 p-2 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-3">
                  <span><span className="block font-semibold text-gray-800">{template.label}</span><code className="mt-0.5 block break-all text-[10px] text-gray-600">{template.variable}</code><span className="mt-0.5 block break-all text-[10px] text-gray-500">{template.configuredName || "No template name configured"}</span></span>
                  <span className={template.approvalStatus === "APPROVED" ? "font-bold text-green-700" : "font-bold text-amber-700"}>{template.approvalStatus.replace(/_/g, " ")}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function readinessBadge(service: Service) {
  if (service.intentionallyDisabled) return { label: "Disabled", tone: "amber" as const, icon: "disabled" as const };
  switch (service.status) {
    case "READY": return { label: "Ready", tone: "green" as const, icon: "ready" as const };
    case "CONFIGURED_DISABLED": return { label: "Configured but disabled", tone: "amber" as const, icon: "disabled" as const };
    case "PARTIAL": return { label: "Partially configured", tone: "amber" as const, icon: "warning" as const };
    case "MISSING": return { label: "Missing configuration", tone: "amber" as const, icon: "warning" as const };
    case "ERROR": return { label: "Error", tone: "red" as const, icon: "warning" as const };
    default:
      if (service.ready ?? service.configured) return { label: "Ready", tone: "green" as const, icon: "ready" as const };
      return { label: service.required ? "Required" : "Not set", tone: "amber" as const, icon: "warning" as const };
  }
}

export default function SystemStatusPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/system-status", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Could not load service status");
        setServices(payload.services || []);
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load service status"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminShell className="bg-gray-50">
        <div className="mx-auto max-w-4xl">
          <h1 className="text-2xl font-black">System Status</h1>
          <p className="mt-1 text-sm text-gray-500">
            This page checks whether each integration has the required environment variables. It never reveals secret values.
          </p>

          {loading && <div className="mt-8 flex items-center gap-2 text-sm text-gray-500"><Loader2 className="animate-spin" size={16} /> Checking configuration…</div>}
          {error && <div className="mt-8 border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {services.map((service) => {
              const badge = readinessBadge(service);
              return (
                <section key={service.id} className="border border-gray-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="font-bold">{service.name}</h2>
                      <p className="mt-1 text-xs leading-relaxed text-gray-500">{service.purpose}</p>
                    </div>
                    <span className={`flex items-center gap-1 text-xs font-bold ${badge.tone === "green" ? "text-green-700" : badge.tone === "red" ? "text-red-700" : "text-amber-700"}`}>
                      {badge.icon === "ready" ? <CheckCircle2 size={15} /> : badge.icon === "disabled" ? <ShieldAlert size={15} /> : <CircleAlert size={15} />}
                      {badge.label}
                    </span>
                  </div>
                  <div className="mt-4 border-t pt-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Environment variables</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {service.variables.map((variable) => (
                        <code key={variable} className="rounded bg-gray-100 px-2 py-1 text-[10px] text-gray-700">{variable}</code>
                      ))}
                    </div>
                  </div>
                  {service.readiness?.kind === "ai-visualization" && <AiVisualizationDetails readiness={service.readiness} />}
                  {service.readiness?.kind === "whatsapp" && <WhatsAppDetails readiness={service.readiness} />}
                </section>
              );
            })}
          </div>

          <div className="mt-6 border border-blue-200 bg-blue-50 p-4 text-xs leading-relaxed text-blue-900">
            Add or change variables in Vercel under <strong>Project → Settings → Environment Variables</strong>, then redeploy. Store contact details, social links, policies and delivery fees under <strong>Admin → Settings</strong>; those database-backed values update without a code change.
          </div>
        </div>
    </AdminShell>
  );
}
