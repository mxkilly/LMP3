"use client";

import { useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, KeyRound, CheckCircle } from "lucide-react";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router       = useRouter();
  const token        = searchParams.get("token") || "";

  const [password, setPassword]     = useState("");
  const [confirm, setConfirm]       = useState("");
  const [showPw, setShowPw]         = useState(false);
  const [loading, setLoading]       = useState(false);
  const [done, setDone]             = useState(false);
  const [error, setError]           = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Reset failed. Please request a new link.");
      } else {
        setDone(true);
        setTimeout(() => router.push("/auth/login"), 3000);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="text-center py-4">
        <p className="text-red-600 mb-4">Invalid reset link.</p>
        <Link href="/auth/forgot-password" className="btn-primary">
          Request New Link
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="text-center py-4">
        <CheckCircle size={48} className="mx-auto text-green-500 mb-4" />
        <h2 className="font-black text-xl mb-2">Password reset!</h2>
        <p className="text-sm text-gray-500 mb-4">Redirecting you to login…</p>
        <Link href="/auth/login" className="btn-primary">Login Now</Link>
      </div>
    );
  }

  return (
    <>
      <div className="mb-6">
        <div className="inline-flex h-12 w-12 items-center justify-center bg-brand-black rounded-full mb-4">
          <KeyRound size={22} className="text-white" />
        </div>
        <h1 className="font-black text-2xl mb-1">Set new password</h1>
        <p className="text-sm text-gray-500">Choose a strong password for your account.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold mb-1">
            New Password
          </label>
          <div className="relative">
            <input
              type={showPw ? "text" : "password"}
              required
              autoFocus
              className="input-field pr-10"
              placeholder="Min. 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              maxLength={128}
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              tabIndex={-1}
            >
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">
            Confirm Password
          </label>
          <input
            type={showPw ? "text" : "password"}
            required
            className="input-field"
            placeholder="Re-enter password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            minLength={8}
            maxLength={128}
          />
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading || !password || !confirm}
          className="btn-primary w-full py-3 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? "Resetting…" : "Reset Password"}
        </button>

        <p className="text-center text-xs text-gray-400">
          Remember it?{" "}
          <Link href="/auth/login" className="underline text-brand-black">
            Log in
          </Link>
        </p>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gray-50">
      <div className="w-full max-w-md bg-white border border-gray-200 p-8">
        <Suspense fallback={<div className="h-48 bg-gray-50 animate-pulse" />}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
