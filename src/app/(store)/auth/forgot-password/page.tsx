"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, ArrowLeft, CheckCircle } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [sent, setSent]         = useState(false);
  const [error, setError]       = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    setError("");
    try {
      await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      setSent(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gray-50">
      <div className="w-full max-w-md bg-white border border-gray-200 p-8">
        <Link
          href="/auth/login"
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-brand-black mb-6 transition-colors"
        >
          <ArrowLeft size={13} />
          Back to login
        </Link>

        {sent ? (
          <div className="text-center py-4">
            <CheckCircle size={48} className="mx-auto text-green-500 mb-4" />
            <h1 className="font-black text-xl mb-2">Check your email</h1>
            <p className="text-sm text-gray-500 mb-6">
              If an account with <strong>{email}</strong> exists, we&apos;ve sent a password reset link.
              It expires in 1 hour.
            </p>
            <p className="text-xs text-gray-400">
              Didn&apos;t get it? Check your spam folder or{" "}
              <button
                type="button"
                onClick={() => { setSent(false); setEmail(""); }}
                className="underline text-brand-black cursor-pointer"
              >
                try again
              </button>
              .
            </p>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <div className="inline-flex h-12 w-12 items-center justify-center bg-brand-gold/10 rounded-full mb-4">
                <Mail size={22} className="text-brand-gold-dark" />
              </div>
              <h1 className="font-black text-2xl mb-1">Forgot password?</h1>
              <p className="text-sm text-gray-500">
                Enter your email and we&apos;ll send you a reset link.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  autoFocus
                  className="input-field"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={255}
                />
              </div>

              {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || !email}
                className="btn-primary w-full py-3 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? "Sending…" : "Send Reset Link"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
