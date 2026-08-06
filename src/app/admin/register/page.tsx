"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";

interface RegistrationState {
  adminExists: boolean;
  authenticated: boolean;
}

export default function AdminRegistrationPage() {
  const router = useRouter();
  const [registrationState, setRegistrationState] = useState<RegistrationState | null>(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", setupToken: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/register", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to check administrator setup.");
        return data as RegistrationState;
      })
      .then((data) => {
        if (data.adminExists && !data.authenticated) {
          router.replace("/admin/login");
          return;
        }
        setRegistrationState(data);
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to check administrator setup."));
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/admin/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          password: form.password,
          setupToken: registrationState?.adminExists ? undefined : form.setupToken,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to create administrator.");

      if (data.isFirstAdmin) {
        router.push("/admin/dashboard");
        router.refresh();
        return;
      }

      setSuccess(`${data.admin.name} can now sign in with ${data.admin.email}.`);
      setForm({ name: "", email: "", password: "", confirm: "", setupToken: "" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create administrator.");
    } finally {
      setSaving(false);
    }
  }

  if (!registrationState) {
    return (
      <main className="min-h-screen bg-brand-black px-4 py-10 flex items-center justify-center">
        <p className="text-sm font-semibold text-white">Checking administrator access…</p>
      </main>
    );
  }

  const isFirstAdmin = !registrationState.adminExists;

  const registrationForm = (
    <section className="w-full max-w-lg bg-white p-6 sm:p-8 border border-gray-200">
      <p className="text-xs font-bold uppercase tracking-[0.28em] text-brand-pink">
        {isFirstAdmin ? "Secure setup" : "Administrator access"}
      </p>
      <h1 className="mt-2 text-3xl font-black">
        {isFirstAdmin ? "Create the first administrator" : "Add an administrator"}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-gray-500">
        {isFirstAdmin
          ? "The first administrator must provide the deployment setup token."
          : "Create a separate administrator account. The new administrator will use their own email and password."}
      </p>

      <form className="mt-6 space-y-4" onSubmit={submit}>
        <label className="block text-xs font-bold uppercase tracking-wider" htmlFor="admin-name">
          Full name
          <input id="admin-name" required autoComplete="name" value={form.name} onChange={(event) => setForm((value) => ({ ...value, name: event.target.value }))} className="input-field mt-1" />
        </label>
        <label className="block text-xs font-bold uppercase tracking-wider" htmlFor="admin-email">
          Email
          <input id="admin-email" type="email" required autoComplete="email" value={form.email} onChange={(event) => setForm((value) => ({ ...value, email: event.target.value }))} className="input-field mt-1" />
        </label>
        <label className="block text-xs font-bold uppercase tracking-wider" htmlFor="admin-password">
          Password
          <input id="admin-password" type="password" required minLength={12} autoComplete="new-password" value={form.password} onChange={(event) => setForm((value) => ({ ...value, password: event.target.value }))} className="input-field mt-1" />
        </label>
        <label className="block text-xs font-bold uppercase tracking-wider" htmlFor="admin-password-confirm">
          Confirm password
          <input id="admin-password-confirm" type="password" required minLength={12} autoComplete="new-password" value={form.confirm} onChange={(event) => setForm((value) => ({ ...value, confirm: event.target.value }))} className="input-field mt-1" />
        </label>

        {isFirstAdmin && (
          <label className="block text-xs font-bold uppercase tracking-wider" htmlFor="admin-setup-token">
            Setup token
            <input id="admin-setup-token" type="password" required autoComplete="off" value={form.setupToken} onChange={(event) => setForm((value) => ({ ...value, setupToken: event.target.value }))} className="input-field mt-1" />
          </label>
        )}

        {error && <p role="alert" className="text-sm text-brand-red">{error}</p>}
        {success && <p role="status" className="text-sm font-semibold text-green-700">{success}</p>}
        <button className="btn-primary w-full" type="submit" disabled={saving}>
          {saving ? "Creating…" : "Create administrator"}
        </button>
      </form>

      {isFirstAdmin && (
        <Link className="mt-6 block text-center text-xs font-semibold text-gray-500 hover:text-brand-black" href="/admin/login">
          Back to administrator sign in
        </Link>
      )}
    </section>
  );

  if (isFirstAdmin) {
    return (
      <main className="min-h-screen bg-brand-black px-4 py-10 sm:flex sm:items-center sm:justify-center">
        {registrationForm}
      </main>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <AdminNav />
      <main className="flex-1 overflow-auto p-6 sm:p-10">
        {registrationForm}
      </main>
    </div>
  );
}
