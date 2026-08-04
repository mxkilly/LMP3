"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AdminRegistrationPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", setupToken: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to create administrator.");
      router.push("/admin/dashboard");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create administrator.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-brand-black px-4 py-10 sm:flex sm:items-center sm:justify-center">
      <section className="w-full max-w-md bg-white p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.28em] text-brand-pink">Secure setup</p>
        <h1 className="mt-2 text-3xl font-black">Create an administrator</h1>
        <p className="mt-2 text-sm leading-relaxed text-gray-500">
          The first administrator needs the deployment setup token. After setup, only signed-in administrators can add another admin.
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
          <label className="block text-xs font-bold uppercase tracking-wider" htmlFor="admin-setup-token">
            Setup token
            <input id="admin-setup-token" type="password" required autoComplete="off" value={form.setupToken} onChange={(event) => setForm((value) => ({ ...value, setupToken: event.target.value }))} className="input-field mt-1" />
          </label>

          {error && <p role="alert" className="text-sm text-brand-red">{error}</p>}
          <button className="btn-primary w-full" type="submit" disabled={saving}>
            {saving ? "Creating…" : "Create administrator"}
          </button>
        </form>

        <Link className="mt-6 block text-center text-xs font-semibold text-gray-500 hover:text-brand-black" href="/admin/login">
          Back to administrator sign in
        </Link>
      </section>
    </main>
  );
}
