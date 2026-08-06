"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, Lock, Mail, Phone, User } from "lucide-react";
import { usePublicSettings } from "@/hooks/usePublicSettings";

function AuthInput({
  label,
  type,
  value,
  onChange,
  Icon,
  autoComplete,
  required = false,
  minLength,
}: {
  label: string;
  type: string;
  value: string;
  onChange: (value: string) => void;
  Icon: React.ElementType;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  const password = type === "password";

  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-white/65">
        {label}
      </span>
      <span className="relative block">
        <Icon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35" size={16} />
        <input
          type={password && visible ? "text" : type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          className="h-12 w-full border border-white/15 bg-black/25 pl-10 pr-10 text-sm text-white outline-none transition focus:border-brand-pink focus:ring-1 focus:ring-brand-pink"
        />
        {password && (
          <button
            type="button"
            onClick={() => setVisible((current) => !current)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 transition hover:text-white"
            aria-label={visible ? "Hide password" : "Show password"}
          >
            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </span>
    </label>
  );
}

function AuthContent() {
  const settings = usePublicSettings();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"login" | "register">(
    searchParams.get("mode") === "register" ? "register" : "login"
  );
  const [login, setLogin] = useState({ email: "", password: "" });
  const [registration, setRegistration] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const next = searchParams.get("mode");
    if (next === "login" || next === "register") setMode(next);
  }, [searchParams]);

  function switchMode(next: "login" | "register") {
    setMode(next);
    setError("");
    router.replace(`/auth/login?mode=${next}`, { scroll: false });
  }

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(login),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Login failed");
      router.push("/account");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign in");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (registration.password !== registration.confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: registration.name,
          email: registration.email,
          phone: registration.phone,
          password: registration.password,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Registration failed");
      router.push("/account");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create account");
    } finally {
      setLoading(false);
    }
  }

  const register = mode === "register";

  const infoPanel = (
    <div className="relative flex min-h-[260px] flex-col justify-center overflow-hidden bg-gradient-to-br from-[#8f1c5f] via-[#ad1e70] to-brand-pink px-8 py-12 sm:px-12 md:min-h-[620px]">
      <div className="absolute -bottom-40 -right-24 h-96 w-96 rotate-12 border border-white/20 bg-black/20" />
      <div className="relative z-10 max-w-xs">
        <p className="mb-4 text-xs font-black uppercase tracking-[0.35em] text-white/55">{settings.site_name}</p>
        <h1 className="text-4xl font-black uppercase leading-none text-white sm:text-5xl" style={{ fontFamily: "var(--font-syne)" }}>
          {register ? "Welcome!" : "Welcome back!"}
        </h1>
        <p className="mt-5 text-sm leading-7 text-white/70">
          {register
            ? `Join ${settings.site_name} for faster checkout, saved addresses, wishlists, secure order history and early access to new drops.`
            : "Sign in to manage your orders, saved addresses, wishlist and account details."}
        </p>
      </div>
    </div>
  );

  const formPanel = (
    <div className="flex min-h-[540px] items-center bg-[#25252b] px-6 py-10 sm:px-12 md:min-h-[620px]">
      <div className="mx-auto w-full max-w-sm">
        <h2 className="text-3xl font-black text-white" style={{ fontFamily: "var(--font-syne)" }}>
          {register ? "Create account" : "Sign in"}
        </h2>
        <p className="mt-2 text-sm text-white/45">
          {register ? "Enter your details below." : "Use the email and password connected to your account."}
        </p>

        <form onSubmit={register ? handleRegister : handleLogin} className="mt-8 space-y-4">
          {register ? (
            <>
              <AuthInput label="Full name" type="text" value={registration.name} onChange={(value) => setRegistration((state) => ({ ...state, name: value }))} Icon={User} autoComplete="name" required />
              <AuthInput label="Email" type="email" value={registration.email} onChange={(value) => setRegistration((state) => ({ ...state, email: value }))} Icon={Mail} autoComplete="email" required />
              <AuthInput label="Phone (optional)" type="tel" value={registration.phone} onChange={(value) => setRegistration((state) => ({ ...state, phone: value }))} Icon={Phone} autoComplete="tel" />
              <AuthInput label="Password" type="password" value={registration.password} onChange={(value) => setRegistration((state) => ({ ...state, password: value }))} Icon={Lock} autoComplete="new-password" minLength={12} required />
              <AuthInput label="Confirm password" type="password" value={registration.confirm} onChange={(value) => setRegistration((state) => ({ ...state, confirm: value }))} Icon={Lock} autoComplete="new-password" minLength={12} required />
            </>
          ) : (
            <>
              <AuthInput label="Email" type="email" value={login.email} onChange={(value) => setLogin((state) => ({ ...state, email: value }))} Icon={Mail} autoComplete="email" required />
              <AuthInput label="Password" type="password" value={login.password} onChange={(value) => setLogin((state) => ({ ...state, password: value }))} Icon={Lock} autoComplete="current-password" required />
              <div className="text-right">
                <Link href="/auth/forgot-password" className="text-xs text-white/45 transition hover:text-brand-gold">
                  Forgot password?
                </Link>
              </div>
            </>
          )}

          {error && <p role="alert" className="border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 h-12 w-full bg-brand-pink text-xs font-black uppercase tracking-[0.22em] text-white transition hover:bg-[#c81776] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Please wait…" : register ? "Create account" : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-white/50">
          {register ? "Already have an account?" : `New to ${settings.site_name}?`}{" "}
          <button type="button" onClick={() => switchMode(register ? "login" : "register")} className="font-bold text-brand-gold hover:underline">
            {register ? "Sign in" : "Create account"}
          </button>
        </p>
      </div>
    </div>
  );

  return (
    <main className="min-h-screen bg-[#1d1d22] px-4 py-10 sm:px-8">
      <div className="mx-auto grid max-w-4xl overflow-hidden border border-brand-pink/80 shadow-[0_0_30px_rgba(233,30,140,0.35)] md:grid-cols-2">
        {register ? infoPanel : formPanel}
        {register ? formPanel : infoPanel}
      </div>
    </main>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#25252b]" />}>
      <AuthContent />
    </Suspense>
  );
}
