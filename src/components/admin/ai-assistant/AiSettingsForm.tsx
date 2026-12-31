"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Bot, CheckCircle2, Save, ShieldCheck } from "lucide-react";
import { useAdminNotifications } from "@/components/admin/AdminNotifications";
import { AI_OFFLINE_MESSAGE_MAX_LENGTH, type AiCapability, type AiSettingsInput } from "@/lib/ai/config";

type SettingsPayload = {
  settings: AiSettingsInput;
  provider: {
    openai: { model: string; configured: boolean };
    gemini: { model: string; configured: boolean };
  };
  backgroundRemoval: {
    selected: "fal" | "removebg";
    falConfigured: boolean;
    removeBgConfigured: boolean;
  };
  whatsapp: {
    configured: boolean;
    handoffTemplateConfigured: boolean;
    templateApprovalStatus: string;
    handoffTemplateApproved: boolean;
    retryWorkerConfigured: boolean;
    recipientConfigured: boolean;
    ready: boolean;
    readinessIssues: string[];
  };
  retentionCleanupConfigured: boolean;
  rateLimitBackend: string;
};

type FieldErrors = Record<string, string>;
type ChangeSetting = <Key extends keyof AiSettingsInput>(key: Key, value: AiSettingsInput[Key]) => void;

const CAPABILITY_LABELS: Record<AiCapability, { label: string; description: string }> = {
  styling: { label: "Styling advice", description: "Build catalog looks and clearly labelled custom sewing concepts around occasions and preferences." },
  catalog: { label: "Catalogue search", description: "Find live, purchasable LAMPSI products." },
  image_search: { label: "Photo search", description: "Use a customer image to guide similar-product discovery." },
  order_support: { label: "Order support", description: "Help authenticated customers with order questions." },
  policies: { label: "Policy answers", description: "Answer from published delivery, returns, terms, and privacy content." },
  human_handoff: { label: "Human handoff", description: "Create a request for an administrator when a person is needed." },
};

const DAYS = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
] as const;

function FieldError({ name, errors }: { name: string; errors: FieldErrors }) {
  return errors[name] ? <p className="mt-1 text-xs font-semibold text-red-700" id={`${name}-error`}>{errors[name]}</p> : null;
}

function finiteInputValue(event: React.ChangeEvent<HTMLInputElement>): number | null {
  const value = event.currentTarget.valueAsNumber;
  return Number.isFinite(value) ? value : null;
}

function SettingsSection({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="border border-gray-200 bg-white p-5 sm:p-6">
      <div className="border-b border-gray-200 pb-4">
        <h2 className="text-sm font-black uppercase tracking-widest text-gray-800">{title}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-500">{description}</p>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function ReadinessPanel({ payload }: { payload: SettingsPayload }) {
  const rows = [
    { label: "OpenAI chat", ready: payload.provider.openai.configured, detail: payload.provider.openai.configured ? `Model: ${payload.provider.openai.model}` : "Server key is not configured" },
    { label: "Gemini chat", ready: payload.provider.gemini.configured, detail: payload.provider.gemini.configured ? `Model: ${payload.provider.gemini.model}` : "Server key is not configured" },
    { label: "fal image removal", ready: payload.backgroundRemoval.falConfigured, detail: payload.backgroundRemoval.selected === "fal" ? "Selected for background removal" : "Optional; not selected" },
    { label: "WhatsApp service", ready: payload.whatsapp.configured, detail: "Optional handoff alerts" },
    { label: "Handoff template", ready: payload.whatsapp.handoffTemplateApproved, detail: payload.whatsapp.handoffTemplateConfigured ? `Meta status: ${payload.whatsapp.templateApprovalStatus}` : "Template name is not configured" },
    { label: "Admin recipient", ready: payload.whatsapp.recipientConfigured, detail: payload.whatsapp.recipientConfigured ? "A valid recipient is saved" : "Add an Admin WhatsApp recipient" },
    { label: "Handoff retry worker", ready: payload.whatsapp.retryWorkerConfigured, detail: payload.whatsapp.retryWorkerConfigured ? "Dedicated urgent-alert retries enabled" : "External scheduler is required" },
    { label: "Retention cleanup", ready: payload.retentionCleanupConfigured, detail: payload.retentionCleanupConfigured ? "Secured daily schedule" : "CRON_SECRET is required before enabling" },
    { label: "Rate limiting", ready: payload.rateLimitBackend === "Upstash Redis", detail: payload.rateLimitBackend },
  ];
  return (
    <section className="grid gap-3 border border-gray-200 bg-white p-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="AI service readiness">
      {rows.map((row) => (
        <div key={row.label} className="flex items-start gap-3 border-l-2 border-gray-200 pl-3">
          {row.ready ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" /> : <AlertTriangle size={17} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />}
          <div><p className="text-xs font-black uppercase tracking-widest text-gray-700">{row.label}</p><p className="mt-1 text-xs leading-5 text-gray-500">{row.detail}</p></div>
        </div>
      ))}
    </section>
  );
}

function ProviderSection({ payload, errors, change }: { payload: SettingsPayload; errors: FieldErrors; change: ChangeSetting }) {
  return (
    <SettingsSection title="AI providers" description="Choose one provider for AZL. Switching does not transfer credits or automatically fall back to the other provider. Background removal is configured separately on the server.">
      <label className="block max-w-lg text-sm font-semibold">
        AZL chat and photo search
        <select
          value={payload.settings.chatProvider}
          onChange={(event) => change("chatProvider", event.target.value as AiSettingsInput["chatProvider"])}
          className="input-field mt-2 bg-white"
          aria-invalid={Boolean(errors.chatProvider)}
          aria-describedby={errors.chatProvider ? "chatProvider-error" : "chat-provider-help"}
        >
          <option value="OPENAI">OpenAI {payload.provider.openai.configured ? "— key configured" : "— key missing"}</option>
          <option value="GEMINI">Google Gemini {payload.provider.gemini.configured ? "— key configured" : "— key missing"}</option>
        </select>
        <span id="chat-provider-help" className="mt-2 block text-xs leading-5 font-normal text-gray-500">
          Secrets are set in deployment environment variables, never in this form. The assistant must also be enabled above; choose a funded, tested provider before saving.
        </span>
        <FieldError name="chatProvider" errors={errors} />
      </label>
      <p className="mt-4 text-xs leading-5 text-gray-500">
        Background removal: {payload.backgroundRemoval.selected === "fal" ? "fal Bria RMBG 3.0" : "remove.bg (legacy)"}.
        {" "}To switch manually, set BACKGROUND_REMOVAL_PROVIDER=fal and FAL_KEY on the preview deployment after validating output quality. fal does not power AZL chat.
      </p>
    </SettingsSection>
  );
}

function IdentitySection({ settings, errors, change }: { settings: AiSettingsInput; errors: FieldErrors; change: ChangeSetting }) {
  return (
    <SettingsSection title="Identity and voice" description="Customer-facing name and copy. Hidden runtime and safety instructions remain server-side and are not shown in this Admin interface.">
      <div className="grid gap-5 lg:grid-cols-2">
        <label className="block text-sm font-semibold">
          Assistant name
          <input value={settings.assistantName} onChange={(event) => change("assistantName", event.target.value)} maxLength={40} className="input-field mt-2" aria-invalid={Boolean(errors.assistantName)} aria-describedby={errors.assistantName ? "assistantName-error" : undefined} />
          <FieldError name="assistantName" errors={errors} />
        </label>
        <label className="block text-sm font-semibold lg:col-span-2">
          Welcome message
          <textarea value={settings.welcomeMessage} onChange={(event) => change("welcomeMessage", event.target.value)} maxLength={500} rows={3} className="input-field mt-2 resize-y" aria-invalid={Boolean(errors.welcomeMessage)} aria-describedby={errors.welcomeMessage ? "welcomeMessage-error" : undefined} />
          <FieldError name="welcomeMessage" errors={errors} />
        </label>
        <label className="block text-sm font-semibold lg:col-span-2">
          Offline / unavailable message
          <textarea
            value={settings.offlineMessage}
            onChange={(event) => change("offlineMessage", event.target.value)}
            maxLength={AI_OFFLINE_MESSAGE_MAX_LENGTH}
            rows={3}
            className="input-field mt-2 resize-y"
            aria-invalid={Boolean(errors.offlineMessage)}
            aria-describedby={`offlineMessage-help offlineMessage-count${errors.offlineMessage ? " offlineMessage-error" : ""}`}
          />
          <span className="mt-1 flex flex-col gap-1 text-xs leading-5 font-normal text-gray-500 sm:flex-row sm:items-start sm:justify-between">
            <span id="offlineMessage-help">Shown when the AI provider cannot respond. Plain text only; HTML and markup are rejected.</span>
            <span id="offlineMessage-count" className="shrink-0 tabular-nums">{settings.offlineMessage.length}/{AI_OFFLINE_MESSAGE_MAX_LENGTH}</span>
          </span>
          <FieldError name="offlineMessage" errors={errors} />
        </label>
        <label className="block text-sm font-semibold lg:col-span-2">
          Response style
          <textarea value={settings.personality} onChange={(event) => change("personality", event.target.value)} maxLength={800} rows={4} className="input-field mt-2 resize-y" aria-invalid={Boolean(errors.personality)} aria-describedby="personality-help" />
          <p id="personality-help" className="mt-1 text-xs leading-5 text-gray-500">Set a concise, high-level tone. This field does not expose or replace the server’s protected model instructions.</p>
          <FieldError name="personality" errors={errors} />
        </label>
      </div>
    </SettingsSection>
  );
}

function AvailabilitySection({ settings, errors, change }: { settings: AiSettingsInput; errors: FieldErrors; change: ChangeSetting }) {
  const scheduledDays = new Set(settings.scheduleDays);

  function toggleDay(day: number) {
    const scheduleDays = settings.scheduleDays.includes(day)
      ? settings.scheduleDays.filter((item) => item !== day)
      : [...settings.scheduleDays, day].sort((left, right) => left - right);
    change("scheduleDays", scheduleDays);
  }

  return (
    <SettingsSection title="Availability" description="Choose when the assistant responds and when the human support team is considered online.">
      <div className="grid gap-5 lg:grid-cols-2">
        <label className="block text-sm font-semibold">
          AI response mode
          <select value={settings.humanMode} onChange={(event) => change("humanMode", event.target.value as AiSettingsInput["humanMode"])} className="input-field mt-2 bg-white">
            <option value="ALWAYS_AI">Always allow AI</option>
            <option value="WHEN_HUMAN_OFFLINE">Only when the human team is offline</option>
            <option value="SCHEDULED">Outside the human support schedule</option>
          </select>
        </label>
        <fieldset>
          <legend className="text-sm font-semibold">Human team status</legend>
          <div className="mt-2 grid grid-cols-2 border border-gray-300">
            {(["ONLINE", "OFFLINE"] as const).map((status) => (
              <label key={status} className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 px-3 text-xs font-bold ${settings.humanStatus === status ? "bg-brand-black text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
                <input type="radio" name="humanStatus" value={status} checked={settings.humanStatus === status} onChange={() => change("humanStatus", status)} className="sr-only" />
                {status === "ONLINE" ? "Online" : "Offline"}
              </label>
            ))}
          </div>
        </fieldset>

        {settings.humanMode === "SCHEDULED" ? (
          <fieldset className="space-y-4 border border-gray-200 bg-gray-50 p-4 lg:col-span-2">
            <legend className="px-1 text-sm font-semibold">Human support schedule</legend>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => (
                <label key={day.value} className={`inline-flex min-h-11 cursor-pointer items-center border px-3 text-xs font-bold ${scheduledDays.has(day.value) ? "border-brand-black bg-brand-black text-white" : "border-gray-300 bg-white text-gray-600"}`}>
                  <input type="checkbox" checked={scheduledDays.has(day.value)} onChange={() => toggleDay(day.value)} className="sr-only" />
                  {day.label}
                </label>
              ))}
            </div>
            <FieldError name="scheduleDays" errors={errors} />
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="text-sm font-semibold">Starts<input type="time" value={settings.scheduleStart} onChange={(event) => change("scheduleStart", event.target.value)} className="input-field mt-2" /><FieldError name="scheduleStart" errors={errors} /></label>
              <label className="text-sm font-semibold">Ends<input type="time" value={settings.scheduleEnd} onChange={(event) => change("scheduleEnd", event.target.value)} className="input-field mt-2" /><FieldError name="scheduleEnd" errors={errors} /></label>
              <label className="text-sm font-semibold">Timezone<input value={settings.timezone} onChange={(event) => change("timezone", event.target.value)} maxLength={80} className="input-field mt-2" placeholder="Africa/Accra" /><FieldError name="timezone" errors={errors} /></label>
            </div>
          </fieldset>
        ) : null}
      </div>
    </SettingsSection>
  );
}

function ControlsSection({ settings, errors, change, capabilities }: { settings: AiSettingsInput; errors: FieldErrors; change: ChangeSetting; capabilities: AiCapability[] }) {
  const enabledCapabilities = new Set(settings.capabilities);

  function toggleCapability(capability: AiCapability) {
    const next = settings.capabilities.includes(capability)
      ? settings.capabilities.filter((item) => item !== capability)
      : [...settings.capabilities, capability];
    change("capabilities", next);
  }

  return (
    <SettingsSection title="Capabilities and limits" description="Allow only the tasks the assistant should perform, then set conservative operational and retention limits.">
      <fieldset>
        <legend className="text-sm font-semibold">Allowed capabilities</legend>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {capabilities.map((capability) => {
            const copy = CAPABILITY_LABELS[capability];
            return (
              <label key={capability} className={`flex cursor-pointer items-start gap-3 border p-4 ${enabledCapabilities.has(capability) ? "border-brand-black bg-gray-50" : "border-gray-200 bg-white hover:border-gray-400"}`}>
                <input type="checkbox" checked={enabledCapabilities.has(capability)} onChange={() => toggleCapability(capability)} className="mt-1 h-4 w-4 accent-brand-black" />
                <span><span className="block text-sm font-bold text-gray-800">{copy.label}</span><span className="mt-1 block text-xs leading-5 text-gray-500">{copy.description}</span></span>
              </label>
            );
          })}
        </div>
        <FieldError name="capabilities" errors={errors} />
      </fieldset>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-sm font-semibold">Products per reply<input type="number" min={1} max={8} value={settings.recommendationCount} onChange={(event) => { const value = finiteInputValue(event); if (value != null) change("recommendationCount", value); }} className="input-field mt-2" /><FieldError name="recommendationCount" errors={errors} /></label>
        <label className="text-sm font-semibold">Daily request limit<input type="number" min={1} max={100000} value={settings.dailyRequestLimit} onChange={(event) => { const value = finiteInputValue(event); if (value != null) change("dailyRequestLimit", value); }} className="input-field mt-2" /><FieldError name="dailyRequestLimit" errors={errors} /></label>
        <label className="text-sm font-semibold">Maximum output tokens<input type="number" min={256} max={4000} step={64} value={settings.maxOutputTokens} onChange={(event) => { const value = finiteInputValue(event); if (value != null) change("maxOutputTokens", value); }} className="input-field mt-2" /><FieldError name="maxOutputTokens" errors={errors} /></label>
        <label className="text-sm font-semibold">Retention target (days)<input type="number" min={7} max={365} value={settings.retentionDays} onChange={(event) => { const value = finiteInputValue(event); if (value != null) change("retentionDays", value); }} className="input-field mt-2" /><FieldError name="retentionDays" errors={errors} /></label>
      </div>
      <p className="mt-3 text-xs leading-5 text-gray-500">Retention is a configured target; the deployment’s cleanup process must enforce it.</p>
    </SettingsSection>
  );
}

function HandoffSection({ settings, errors, change, whatsappReady, readinessIssues }: { settings: AiSettingsInput; errors: FieldErrors; change: ChangeSetting; whatsappReady: boolean; readinessIssues: string[] }) {
  return (
    <SettingsSection title="WhatsApp handoff alerts" description="Optionally notify one administrator through the existing WhatsApp Business integration when a customer asks for a person.">
      <label className="flex cursor-pointer items-start justify-between gap-4 border border-gray-200 bg-gray-50 p-4">
        <span><span className="block text-sm font-bold text-gray-800">Send handoff alerts</span><span className="mt-1 block text-xs leading-5 text-gray-500">Requires the WhatsApp service, approved handoff template, dedicated retry worker, and a valid recipient.</span></span>
        <input type="checkbox" checked={settings.handoffWhatsAppEnabled} onChange={(event) => change("handoffWhatsAppEnabled", event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-brand-black" />
      </label>
      <FieldError name="handoffWhatsAppEnabled" errors={errors} />
      {!whatsappReady ? (
        <div className="mt-3 flex items-start gap-2 rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div><p className="font-bold">WhatsApp handoff alerts are not ready:</p><ul className="mt-1 list-disc space-y-1 pl-4">{readinessIssues.map((issue) => <li key={issue}>{issue}</li>)}</ul></div>
        </div>
      ) : null}
      <label className="mt-5 block max-w-lg text-sm font-semibold">
        Admin WhatsApp recipient
        <input type="tel" inputMode="tel" autoComplete="tel" value={settings.handoffWhatsAppRecipient} onChange={(event) => change("handoffWhatsAppRecipient", event.target.value)} maxLength={30} className="input-field mt-2" placeholder="233XXXXXXXXX" aria-describedby="handoff-recipient-help" />
        <span id="handoff-recipient-help" className="mt-1 block text-xs leading-5 font-normal text-gray-500">Include the country code. Payment credentials and model secrets are never requested here.</span>
        <FieldError name="handoffWhatsAppRecipient" errors={errors} />
      </label>
    </SettingsSection>
  );
}

export default function AiSettingsForm({ capabilities }: { capabilities: AiCapability[] }) {
  const router = useRouter();
  const notifications = useAdminNotifications();
  const [payload, setPayload] = useState<SettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch("/api/admin/ai-assistant/settings", { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) {
        router.replace("/admin/login?next=%2Fadmin%2Fai-assistant%2Fsettings");
        return;
      }
      const next = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(next.error || "Unable to load AI Assistant settings.");
      setPayload(next as SettingsPayload);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load AI Assistant settings.";
      setLoadError(message);
      notifications.error(message);
    } finally {
      setLoading(false);
    }
  }, [notifications, router]);

  useEffect(() => { void load(); }, [load]);

  function change<Key extends keyof AiSettingsInput>(key: Key, value: AiSettingsInput[Key]) {
    setPayload((current) => current ? { ...current, settings: { ...current.settings, [key]: value } } : current);
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!payload) return;
    setSaving(true);
    setFieldErrors({});
    try {
      const response = await fetch("/api/admin/ai-assistant/settings", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload.settings),
      });
      if (response.status === 401) {
        notifications.warning("Your Admin session expired. Sign in again to save changes.");
        router.replace("/admin/login?next=%2Fadmin%2Fai-assistant%2Fsettings");
        return;
      }
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        throw new Error(result.error || "Unable to save AI Assistant settings.");
      }
      notifications.success("AI Assistant settings saved.");
      router.refresh();
    } catch (error) {
      notifications.error(error instanceof Error ? error.message : "Unable to save AI Assistant settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="space-y-4" aria-busy="true" aria-label="Loading AI Assistant settings"><div className="h-28 animate-pulse bg-gray-100" /><div className="h-80 animate-pulse border border-gray-200 bg-white" /><div className="h-80 animate-pulse border border-gray-200 bg-white" /></div>;
  }
  if (loadError || !payload) {
    return <div className="border border-red-200 bg-red-50 p-5" role="alert"><p className="text-sm font-semibold text-red-800">{loadError || "AI Assistant settings are unavailable."}</p><button type="button" onClick={() => void load()} className="mt-4 inline-flex min-h-11 items-center border border-red-300 bg-white px-4 text-xs font-bold text-red-800 hover:border-red-500">Try again</button></div>;
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <ReadinessPanel payload={payload} />
      <fieldset disabled={saving} className="space-y-6 disabled:opacity-70">
        <legend className="sr-only">AI Assistant settings</legend>
        <section className="border border-gray-200 bg-white p-5 sm:p-6" aria-labelledby="enable-assistant-heading">
          <label className="flex cursor-pointer items-start justify-between gap-5">
            <span className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center bg-gray-100 text-brand-pink"><Bot size={19} aria-hidden="true" /></span>
              <span><span id="enable-assistant-heading" className="block text-sm font-black uppercase tracking-widest text-gray-800">Enable AI Assistant</span><span className="mt-2 block text-sm leading-6 text-gray-500">Make the assistant available according to the operating mode below. Saving is blocked until the server-side AI provider is ready.</span></span>
            </span>
            <input type="checkbox" checked={payload.settings.enabled} onChange={(event) => change("enabled", event.target.checked)} className="mt-2 h-5 w-5 shrink-0 accent-brand-black" aria-describedby={fieldErrors.enabled ? "enabled-error" : undefined} />
          </label>
          <FieldError name="enabled" errors={fieldErrors} />
        </section>
        <ProviderSection payload={payload} errors={fieldErrors} change={change} />
        <IdentitySection settings={payload.settings} errors={fieldErrors} change={change} />
        <AvailabilitySection settings={payload.settings} errors={fieldErrors} change={change} />
        <ControlsSection settings={payload.settings} errors={fieldErrors} change={change} capabilities={capabilities} />
        <HandoffSection settings={payload.settings} errors={fieldErrors} change={change} whatsappReady={payload.whatsapp.ready} readinessIssues={payload.whatsapp.readinessIssues} />
      </fieldset>
      <div className="sticky bottom-3 z-10 flex flex-col gap-3 border border-gray-300 bg-white/95 p-4 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-xs leading-5 text-gray-500"><ShieldCheck size={16} className="shrink-0" aria-hidden="true" /> Secret keys and protected model instructions remain server-side.</p>
        <button type="submit" disabled={saving} className="btn-primary min-h-11 shrink-0 gap-2 px-6 py-2 text-xs"><Save size={15} aria-hidden="true" /> {saving ? "Saving…" : "Save settings"}</button>
      </div>
    </form>
  );
}
