"use client";

import { useState } from "react";
import { isSafeAdminReturnPath } from "@/lib/adminRouteAccess";

export default function AdminLoginPage() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Invalid credentials");
        return;
      }

      const nextPath = new URL(window.location.href).searchParams.get("next");
      if (isSafeAdminReturnPath(nextPath)) window.location.replace(nextPath);
      else window.location.replace("/admin/dashboard");
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-black">
      <div className="bg-white w-full max-w-sm p-8">
        <div className="text-center mb-8">
          <p className="font-black text-2xl tracking-[0.15em]">LAMPSI</p>
          <p className="text-xs text-gray-500 uppercase tracking-widest mt-1">
            Admin Panel
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-login-email" className="block text-xs font-semibold uppercase tracking-wider mb-1">
              Email
            </label>
            <input
              id="admin-login-email"
              type="email"
              required
              autoComplete="email"
              className="input-field"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div>
            <label htmlFor="admin-login-password" className="block text-xs font-semibold uppercase tracking-wider mb-1">
              Password
            </label>
            <input
              id="admin-login-password"
              type="password"
              required
              autoComplete="current-password"
              className="input-field"
              value={form.password}
              onChange={(e) =>
                setForm((f) => ({ ...f, password: e.target.value }))
              }
            />
          </div>

          {error && <p role="alert" className="text-brand-red text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-3"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="text-xs text-center text-gray-400 mt-6">
          First deployment? <a className="underline hover:text-brand-black" href="/admin/register">Set up an administrator</a>
        </p>
      </div>
    </div>
  );
}
