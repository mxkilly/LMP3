"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, Loader2, ShieldAlert } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";

type Service = {
  id: string;
  name: string;
  configured: boolean;
  ready?: boolean;
  required: boolean;
  intentionallyDisabled?: boolean;
  variables: string[];
  purpose: string;
  readiness?: {
    approvalCheck: string;
    approvedTemplateCount: number;
    templates: Array<{ variable: string; configured: boolean; configuredName: string | null; approvalStatus: string }>;
    senderCredentialsConfigured: boolean;
    businessAccountIdConfigured: boolean;
    graphApiVersion: string;
    language: string;
    allDedicatedOrderTemplatesConfigured: boolean;
    retryWorkerEnabled: boolean;
    webhook: { verifyTokenConfigured: boolean; appSecretConfigured: boolean; ready: boolean };
    legacyOrderTemplateConfigured: boolean;
  };
};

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
              const disabledByDesign = service.intentionallyDisabled;
              const ready = (service.ready ?? service.configured) && !disabledByDesign;
              return (
                <section key={service.id} className="border border-gray-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="font-bold">{service.name}</h2>
                      <p className="mt-1 text-xs leading-relaxed text-gray-500">{service.purpose}</p>
                    </div>
                    {disabledByDesign ? (
                      <span className="flex items-center gap-1 text-xs font-bold text-amber-700"><ShieldAlert size={15} /> Disabled</span>
                    ) : ready ? (
                      <span className="flex items-center gap-1 text-xs font-bold text-green-700"><CheckCircle2 size={15} /> Ready</span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs font-bold text-amber-700"><CircleAlert size={15} /> {service.configured ? "Check readiness" : service.required ? "Required" : "Not set"}</span>
                    )}
                  </div>
                  <div className="mt-4 border-t pt-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Environment variables</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {service.variables.map((variable) => (
                        <code key={variable} className="rounded bg-gray-100 px-2 py-1 text-[10px] text-gray-700">{variable}</code>
                      ))}
                    </div>
                  </div>
                  {service.readiness && (
                    <div className="mt-4 border-t pt-3 text-xs">
                      <dl className="grid gap-2 sm:grid-cols-2">
                        {[
                          ["Sender credentials", service.readiness.senderCredentialsConfigured],
                          ["WhatsApp Business Account ID", service.readiness.businessAccountIdConfigured],
                          ["All 8 order templates", service.readiness.allDedicatedOrderTemplatesConfigured],
                          ["AI retry worker", service.readiness.retryWorkerEnabled],
                          ["Webhook verification", service.readiness.webhook.ready],
                        ].map(([label, configured]) => (
                          <div key={String(label)} className="flex items-center justify-between gap-3 rounded bg-gray-50 px-2 py-1.5">
                            <dt className="text-gray-600">{label}</dt>
                            <dd className={configured ? "font-bold text-green-700" : "font-bold text-amber-700"}>{configured ? "Configured" : "Not configured"}</dd>
                          </div>
                        ))}
                        <div className="flex items-center justify-between gap-3 rounded bg-gray-50 px-2 py-1.5"><dt className="text-gray-600">Language</dt><dd className="font-mono font-semibold">{service.readiness.language}</dd></div>
                        <div className="flex items-center justify-between gap-3 rounded bg-gray-50 px-2 py-1.5"><dt className="text-gray-600">Graph API</dt><dd className="font-mono font-semibold">{service.readiness.graphApiVersion}</dd></div>
                      </dl>
                      {service.readiness.legacyOrderTemplateConfigured && (
                        <p className="mt-3 rounded border border-amber-200 bg-amber-50 p-2 font-semibold text-amber-800">Legacy order-status fallback is configured. Fresh Production setup must remove it and use all 8 dedicated templates.</p>
                      )}
                      <p className="font-bold text-gray-700">Template approval: {service.readiness.approvalCheck.replace(/_/g, " ").toLowerCase()}</p>
                      <p className="mt-1 text-gray-500">{service.readiness.approvedTemplateCount} configured template{service.readiness.approvedTemplateCount === 1 ? " is" : "s are"} verified as approved by Meta.</p>
                      <ul className="mt-3 space-y-1.5" aria-label="WhatsApp template readiness">
                        {service.readiness.templates.map((template) => (
                          <li key={template.variable} className="grid gap-1 rounded border border-gray-100 p-2 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-3">
                            <span><code className="block break-all text-[10px] text-gray-600">{template.variable}</code><span className="mt-0.5 block break-all text-[10px] text-gray-500">{template.configuredName || "No template name configured"}</span></span>
                            <span className={template.approvalStatus === "APPROVED" ? "font-bold text-green-700" : "font-bold text-amber-700"}>{template.approvalStatus.replace(/_/g, " ")}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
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
