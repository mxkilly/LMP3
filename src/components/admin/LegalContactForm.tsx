"use client";

import { Save } from "lucide-react";
import type { LegalContactKey, LegalContactSettings } from "@/lib/legalPolicies";

const FIELDS: ReadonlyArray<{
  key: LegalContactKey;
  label: string;
  type?: "email" | "tel" | "text";
  placeholder: string;
  helper?: string;
  wide?: boolean;
}> = [
  { key: "legal_business_name", label: "Legal / Business Name", placeholder: "Verified business or proprietor name", helper: "LAMPSI is used as the trading-name fallback when this is blank." },
  { key: "legal_registration_details", label: "Registration / Legal Status (optional)", placeholder: "Enter verified details only", helper: "Never add a registration number or legal status that has not been verified." },
  { key: "contact_email", label: "Customer Support Email", type: "email", placeholder: "support@lampsigh.com" },
  { key: "privacy_contact_email", label: "Privacy Contact Email", type: "email", placeholder: "privacy@lampsigh.com", helper: "The support email is used when this is blank." },
  { key: "contact_phone", label: "Customer Support Phone", type: "tel", placeholder: "+233 24 000 0000" },
  { key: "contact_whatsapp", label: "Customer Support WhatsApp", type: "tel", placeholder: "233240000000", helper: "Include the Ghana country code. Digits are saved without spaces." },
  { key: "contact_address", label: "Business / Pickup Address", placeholder: "Current business or pickup address", wide: true },
  { key: "returns_address", label: "Returns Address / Instructions", placeholder: "Current return destination or instruction", wide: true },
];

export default function LegalContactForm({
  contacts,
  saving,
  errors,
  onChange,
  onSave,
}: {
  contacts: LegalContactSettings;
  saving: boolean;
  errors: Record<string, string>;
  onChange: (key: LegalContactKey, value: string) => void;
  onSave: () => void;
}) {
  const missingCoreDetails = !contacts.legal_business_name
    || !contacts.contact_email
    || !(contacts.contact_phone || contacts.contact_whatsapp)
    || !contacts.contact_address
    || !contacts.returns_address;
  return (
    <section className="border border-gray-200 bg-white p-4 sm:p-6" aria-labelledby="legal-contact-editor-heading">
      <div className="border-b border-gray-200 pb-4">
        <h2 id="legal-contact-editor-heading" className="text-lg font-black text-brand-black">Business &amp; Contact Information</h2>
        <p className="mt-1 max-w-3xl text-xs leading-5 text-gray-500">These values are substituted into public policies and shown in their contact panel. Fill them with current, verified information before submitting the site for payment-provider review.</p>
      </div>

      {missingCoreDetails && (
        <p className="mt-4 border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold leading-5 text-amber-900" role="status">
          Verified business name, support email, a phone or WhatsApp number, business address, and returns instructions must all be completed before payment-provider review. Public pages use safe fallbacks for any missing value.
        </p>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {FIELDS.map((field) => {
          const inputId = `legal-contact-${field.key}`;
          const errorId = `${inputId}-error`;
          const helperId = `${inputId}-helper`;
          return (
            <div key={field.key} className={field.wide ? "sm:col-span-2" : ""}>
              <label htmlFor={inputId} className="block text-xs font-semibold text-gray-800">{field.label}</label>
              <input
                id={inputId}
                name={field.key}
                type={field.type ?? "text"}
                value={contacts[field.key]}
                onChange={(event) => onChange(field.key, event.target.value)}
                placeholder={field.placeholder}
                className={`input-field mt-1 ${errors[field.key] ? "border-red-500" : ""}`}
                aria-invalid={Boolean(errors[field.key]) || undefined}
                aria-describedby={[field.helper ? helperId : "", errors[field.key] ? errorId : ""].filter(Boolean).join(" ") || undefined}
                maxLength={field.key.includes("address") || field.key === "legal_registration_details" ? 500 : field.key === "legal_business_name" ? 200 : 254}
              />
              {field.helper && <p id={helperId} className="mt-1 text-xs leading-5 text-gray-400">{field.helper}</p>}
              {errors[field.key] && <p id={errorId} role="alert" className="mt-1 text-xs font-semibold text-red-700">{errors[field.key]}</p>}
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex justify-end border-t border-gray-200 pt-5">
        <button type="button" onClick={onSave} disabled={saving} className="btn-primary inline-flex min-h-11 items-center gap-2 px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60">
          <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : "Save Contact Details"}
        </button>
      </div>
    </section>
  );
}
