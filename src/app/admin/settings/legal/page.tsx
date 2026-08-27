"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Scale } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import LegalContactForm from "@/components/admin/LegalContactForm";
import LegalPolicyEditor, { type AdminLegalPolicy } from "@/components/admin/LegalPolicyEditor";
import { useAdminNotifications } from "@/components/admin/AdminNotifications";
import type { LegalContactKey, LegalContactSettings, LegalPolicyId } from "@/lib/legalPolicies";

const EMPTY_CONTACTS: LegalContactSettings = {
  contact_email: "",
  privacy_contact_email: "",
  contact_phone: "",
  contact_whatsapp: "",
  contact_address: "",
  returns_address: "",
  legal_business_name: "",
  legal_registration_details: "",
};

export default function LegalPoliciesSettingsPage() {
  const router = useRouter();
  const notifications = useAdminNotifications();
  const [policies, setPolicies] = useState<AdminLegalPolicy[]>([]);
  const [contacts, setContacts] = useState<LegalContactSettings>(EMPTY_CONTACTS);
  const [selectedId, setSelectedId] = useState<LegalPolicyId>("terms");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [savingPolicy, setSavingPolicy] = useState<LegalPolicyId | null>(null);
  const [policyErrors, setPolicyErrors] = useState<Partial<Record<LegalPolicyId, string>>>({});
  const [savingContacts, setSavingContacts] = useState(false);
  const [contactErrors, setContactErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/admin/legal-policies", { credentials: "same-origin", cache: "no-store" });
        if (response.status === 401) {
          router.replace("/admin/login?next=%2Fadmin%2Fsettings%2Flegal");
          return;
        }
        if (!response.ok) throw new Error("Unable to load legal policies.");
        const payload = await response.json();
        if (!active) return;
        setPolicies(Array.isArray(payload.policies) ? payload.policies : []);
        setContacts({ ...EMPTY_CONTACTS, ...(payload.contacts ?? {}) });
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : "Unable to load legal policies.";
        setLoadError(message);
        notifications.error(message);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [notifications, router]);

  const selectedPolicy = useMemo(
    () => policies.find((policy) => policy.id === selectedId) ?? policies[0],
    [policies, selectedId]
  );

  function updatePolicy(content: string) {
    if (!selectedPolicy) return;
    setPolicies((current) => current.map((policy) => policy.id === selectedPolicy.id ? { ...policy, content } : policy));
    setPolicyErrors((current) => ({ ...current, [selectedPolicy.id]: "" }));
  }

  async function savePolicy() {
    if (!selectedPolicy) return;
    setSavingPolicy(selectedPolicy.id);
    setPolicyErrors((current) => ({ ...current, [selectedPolicy.id]: "" }));
    try {
      const response = await fetch("/api/admin/legal-policies", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "policy", policyId: selectedPolicy.id, content: selectedPolicy.content }),
      });
      if (response.status === 401) {
        notifications.warning("Your Admin session expired. Sign in again to save changes.");
        router.replace("/admin/login?next=%2Fadmin%2Fsettings%2Flegal");
        return;
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = payload.fieldErrors?.content || payload.error || `Unable to save ${selectedPolicy.title}.`;
        setPolicyErrors((current) => ({ ...current, [selectedPolicy.id]: message }));
        throw new Error(payload.error || message);
      }
      setPolicies((current) => current.map((policy) => policy.id === selectedPolicy.id
        ? { ...policy, updatedAt: payload.updatedAt, usingDefault: false }
        : policy));
      notifications.success(`${selectedPolicy.title} saved successfully.`);
    } catch (error) {
      notifications.error(error instanceof Error ? error.message : `Unable to save ${selectedPolicy.title}.`);
    } finally {
      setSavingPolicy(null);
    }
  }

  function updateContact(key: LegalContactKey, value: string) {
    setContacts((current) => ({ ...current, [key]: value }));
    setContactErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function saveContacts() {
    setSavingContacts(true);
    setContactErrors({});
    try {
      const response = await fetch("/api/admin/legal-policies", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "contacts", contacts }),
      });
      if (response.status === 401) {
        notifications.warning("Your Admin session expired. Sign in again to save changes.");
        router.replace("/admin/login?next=%2Fadmin%2Fsettings%2Flegal");
        return;
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setContactErrors(payload.fieldErrors ?? {});
        throw new Error(payload.error || "Unable to save contact details.");
      }
      setContacts({ ...EMPTY_CONTACTS, ...payload.contacts });
      window.dispatchEvent(new Event("lampsi-settings-updated"));
      notifications.success("Legal business and contact details saved successfully.");
    } catch (error) {
      notifications.error(error instanceof Error ? error.message : "Unable to save contact details.");
    } finally {
      setSavingContacts(false);
    }
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <Link href="/admin/settings" className="inline-flex min-h-11 items-center gap-2 text-xs font-bold text-gray-600 hover:text-brand-black">
            <ArrowLeft size={15} aria-hidden="true" /> Back to Site Settings
          </Link>
          <div className="mt-3 flex items-start gap-3">
            <Scale size={24} className="mt-1 shrink-0 text-brand-gold-dark" aria-hidden="true" />
            <div>
              <h1 className="text-2xl font-black text-brand-black">Legal &amp; Policies</h1>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-gray-500">Maintain the four public customer policies and the verified identity and contact details they reference. Each policy saves independently.</p>
            </div>
          </div>
        </header>

        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading legal policy settings">
            <div className="h-20 animate-pulse bg-gray-100" />
            <div className="h-96 animate-pulse bg-gray-100" />
          </div>
        ) : loadError ? (
          <div className="border border-red-200 bg-red-50 p-5" role="alert">
            <p className="text-sm font-semibold text-red-800">{loadError}</p>
            <button type="button" onClick={() => window.location.reload()} className="btn-outline mt-4 min-h-11 px-4 py-2 text-sm">Try again</button>
          </div>
        ) : (
          <>
            <LegalContactForm contacts={contacts} saving={savingContacts} errors={contactErrors} onChange={updateContact} onSave={saveContacts} />

            <nav className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Choose a legal policy to edit">
              {policies.map((policy) => (
                <button
                  key={policy.id}
                  type="button"
                  onClick={() => setSelectedId(policy.id)}
                  aria-pressed={selectedPolicy?.id === policy.id}
                  className={`min-h-12 border px-3 py-2 text-left text-xs font-bold transition-colors ${selectedPolicy?.id === policy.id ? "border-brand-black bg-brand-black text-white" : "border-gray-200 bg-white text-gray-700 hover:border-gray-500"}`}
                >
                  {policy.title}
                </button>
              ))}
            </nav>

            {selectedPolicy && (
              <LegalPolicyEditor
                policy={selectedPolicy}
                saving={savingPolicy === selectedPolicy.id}
                error={policyErrors[selectedPolicy.id] ?? ""}
                onChange={updatePolicy}
                onSave={savePolicy}
              />
            )}
          </>
        )}
      </div>
    </AdminShell>
  );
}
