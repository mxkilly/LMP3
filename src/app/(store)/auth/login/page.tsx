"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, User, Mail, Lock, Phone } from "lucide-react";

/*
 * Animated Login & Register — ported from animated-login-page-2 reference.
 * Reference mechanics preserved exactly:
 *   - Two curved shapes animate between login and register states
 *   - CSS --S / --D stagger variables on each animated element
 *   - container.active class toggle pattern → React isRegister state
 *   - Gradient-scroll button hover (::before scrolling gradient)
 *   - Border + glow in LAMPSI brand colors (gold/pink replaces reference brown)
 */

/* Staggered field — direct port of reference .animation class with --S / --D vars */
function AnimField({
  children,
  s,
  d,
  isActive,
  direction,
}: {
  children: React.ReactNode;
  s: number;       // --S: stagger index when exiting
  d: number;       // --D: stagger index when entering (active)
  isActive: boolean;
  direction: "login" | "register";
}) {
  const entering = isActive;
  const delay = entering ? `${d * 0.1}s` : `${s * 0.1}s`;
  const translateOut = direction === "login" ? "-120%" : "120%";

  return (
    <div
      className="transition-all duration-700 ease-in-out"
      style={{
        transform: entering ? "translateX(0)" : `translateX(${translateOut})`,
        opacity: entering ? 1 : 0,
        filter: entering ? "blur(0)" : "blur(10px)",
        transitionDelay: delay,
      }}
    >
      {children}
    </div>
  );
}

/* Floating label input — reference style: underline border, label lifts on focus/valid */
function FloatingInput({
  type,
  label,
  value,
  onChange,
  Icon,
  required,
  minLength,
  autoComplete,
  accentColor = "#C9A84C",
}: {
  type: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  Icon: React.ElementType;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
  accentColor?: string;
}) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  const inputType  = isPassword ? (show ? "text" : "password") : type;

  return (
    <div className="relative w-full" style={{ height: 50, marginTop: 20 }}>
      <input
        type={inputType}
        required={required}
        minLength={minLength}
        placeholder=" "
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="peer w-full h-full bg-transparent border-none outline-none text-sm text-white font-semibold border-b-2 border-white/40 pr-8 transition-[border-color] duration-500"
        style={{ borderBottom: "2px solid rgba(255,255,255,0.4)" }}
        onFocus={(e) => (e.currentTarget.style.borderBottomColor = accentColor)}
        onBlur={(e) => {
          e.currentTarget.style.borderBottomColor = e.currentTarget.value
            ? accentColor
            : "rgba(255,255,255,0.4)";
        }}
      />
      <label
        className="absolute left-0 top-1/2 -translate-y-1/2 text-sm text-white/70 transition-all duration-500 pointer-events-none peer-focus:top-[-5px] peer-focus:text-xs peer-focus:translate-y-0 peer-valid:top-[-5px] peer-valid:text-xs peer-valid:translate-y-0"
        style={{ transitionProperty: "top, font-size, color, transform" }}
      >
        {label}
      </label>
      <div className="absolute right-0 top-1/2 -translate-y-1/2 text-white/50">
        {isPassword ? (
          <button type="button" onClick={() => setShow((v) => !v)} className="text-white/50 hover:text-white/80 transition-colors cursor-pointer">
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        ) : (
          <Icon size={16} />
        )}
      </div>
    </div>
  );
}

function AuthContent() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const initialMode  = searchParams.get("mode") === "register" ? "register" : "login";
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const isRegister   = mode === "register";

  const [login, setLogin] = useState({ email: "", password: "" });
  const [reg, setReg]     = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const m = searchParams.get("mode");
    if (m === "register" || m === "login") setMode(m);
  }, [searchParams]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const res  = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(login) });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Login failed"); return; }
      router.push("/account"); router.refresh();
    } catch { setError("Network error. Please try again."); }
    finally   { setLoading(false); }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (reg.password !== reg.confirm) { setError("Passwords do not match"); return; }
    setLoading(true); setError("");
    try {
      const res  = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: reg.name, email: reg.email, phone: reg.phone, password: reg.password }) });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Registration failed"); return; }
      router.push("/account"); router.refresh();
    } catch { setError("Network error. Please try again."); }
    finally   { setLoading(false); }
  }

  function switchMode(next: "login" | "register") {
    setMode(next);
    setError("");
  }

  return (
    <div className="min-h-screen bg-[#25252b] flex items-center justify-center p-4">
      {/* Reference gradient-scroll button styles */}
      <style>{`
        .lampsi-btn {
          position: relative;
          width: 100%;
          height: 45px;
          background: transparent;
          border-radius: 40px;
          cursor: pointer;
          font-size: 13px;
          font-weight: 700;
          overflow: hidden;
          z-index: 1;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          transition: color 0.3s;
          margin-top: 25px;
        }
        .lampsi-btn::before {
          content: "";
          position: absolute;
          height: 300%;
          width: 100%;
          top: -100%;
          left: 0;
          z-index: -1;
          transition: 0.5s;
        }
        .lampsi-btn:hover::before { top: 0; }
        .lampsi-btn:hover { color: #fff; }
        .lampsi-btn:disabled { opacity: 0.45; cursor: not-allowed; }
        .btn-login  { border: 2px solid #C9A84C; color: #C9A84C; }
        .btn-login::before  { background: linear-gradient(#25252b, #C9A84C, #25252b, #C9A84C); }
        .btn-register { border: 2px solid #E91E8C; color: #E91E8C; }
        .btn-register::before { background: linear-gradient(#25252b, #E91E8C, #25252b, #E91E8C); }
        .regi-link { font-size: 13px; text-align: center; margin: 18px 0 8px; }
        .regi-link a, .regi-link button { text-decoration: none; font-weight: 600; background: none; border: none; cursor: pointer; font-size: 13px; }
        .regi-link a:hover, .regi-link button:hover { text-decoration: underline; }
      `}</style>

      {/*
        Reference container: 750×450px, border + glow in accent color.
        LAMPSI: gold glow for login, pink for register, transitions between.
      */}
      <div
        className="relative w-full overflow-hidden transition-[box-shadow,border-color] duration-700"
        style={{
          maxWidth: 750,
          height: 480,
          border: `2px solid ${isRegister ? "#E91E8C" : "#C9A84C"}`,
          boxShadow: `0 0 25px ${isRegister ? "#E91E8C" : "#C9A84C"}`,
        }}
      >
        {/* curved-shape — right side, reference: rotate(10deg) skewY(40deg) → flat when active */}
        <div
          className="absolute pointer-events-none z-20"
          style={{
            right: 0,
            top: -5,
            height: 600,
            width: 850,
            background: isRegister
              ? "linear-gradient(45deg, #25252b, #E91E8C)"
              : "linear-gradient(45deg, #25252b, #C9A84C)",
            transform: isRegister ? "rotate(0deg) skewY(0deg)" : "rotate(10deg) skewY(40deg)",
            transformOrigin: "bottom right",
            transition: "transform 1.5s ease, background 0.7s ease",
            transitionDelay: isRegister ? "0.5s" : "1.6s",
          }}
        />
        {/* curved-shape2 — bottom left, reference: flat → rotate(-11deg) skewY(-41deg) when active */}
        <div
          className="absolute pointer-events-none z-20"
          style={{
            left: 250,
            top: "100%",
            height: 700,
            width: 850,
            background: "#25252b",
            borderTop: `3px solid ${isRegister ? "#E91E8C" : "#C9A84C"}`,
            transform: isRegister ? "rotate(-11deg) skewY(-41deg)" : "rotate(0deg) skewY(0deg)",
            transformOrigin: "bottom left",
            transition: "transform 1.5s ease, border-color 0.7s ease",
            transitionDelay: isRegister ? "1.2s" : "0.5s",
          }}
        />

        {/* LOGIN form — left half */}
        <div className="absolute left-0 top-0 w-1/2 h-full flex flex-col justify-center px-10 z-10">
          <AnimField s={21} d={0} isActive={!isRegister} direction="login">
            <h2 className="text-3xl font-black text-white" style={{ fontFamily: "var(--font-syne)" }}>Login</h2>
          </AnimField>
          <form onSubmit={handleLogin}>
            <AnimField s={22} d={1} isActive={!isRegister} direction="login">
              <FloatingInput type="email" label="Email" value={login.email} onChange={(v) => setLogin((f) => ({ ...f, email: v }))} Icon={Mail} required autoComplete="email" />
            </AnimField>
            <AnimField s={23} d={2} isActive={!isRegister} direction="login">
              <FloatingInput type="password" label="Password" value={login.password} onChange={(v) => setLogin((f) => ({ ...f, password: v }))} Icon={Lock} required autoComplete="current-password" />
            </AnimField>
            <AnimField s={23} d={2} isActive={!isRegister} direction="login">
              <div className="mt-2 text-right">
                <a href="/auth/forgot-password" className="text-[11px] text-white/40 hover:text-brand-gold transition-colors">
                  Forgot password?
                </a>
              </div>
            </AnimField>
            {error && !isRegister && (
              <AnimField s={24} d={3} isActive={!isRegister} direction="login">
                <p className="text-red-400 text-xs mt-3">{error}</p>
              </AnimField>
            )}
            <AnimField s={24} d={3} isActive={!isRegister} direction="login">
              <button type="submit" className="lampsi-btn btn-login" disabled={loading || isRegister}>
                {loading && !isRegister ? "Signing in…" : "Login"}
              </button>
            </AnimField>
            <AnimField s={25} d={4} isActive={!isRegister} direction="login">
              <p className="regi-link text-white/60">
                No account?{" "}
                <button type="button" onClick={() => switchMode("register")} className="text-brand-gold">
                  Sign Up
                </button>
              </p>
            </AnimField>
          </form>
        </div>

        {/* LOGIN info panel — right half */}
        <div
          className="absolute right-0 top-0 w-1/2 h-full flex flex-col justify-center z-30 pointer-events-none"
          style={{
            padding: "0 40px 60px 150px",
            textAlign: "right",
          }}
        >
          <AnimField s={20} d={0} isActive={!isRegister} direction="login">
            <h2 className="text-3xl font-black text-white uppercase leading-tight" style={{ fontFamily: "var(--font-syne)" }}>
              WELCOME<br />BACK!
            </h2>
          </AnimField>
          <AnimField s={21} d={1} isActive={!isRegister} direction="login">
            <p className="text-white/50 text-sm mt-3 leading-relaxed">
              Ghana&apos;s premium fashion drop. Sign in to access your orders, wishlist and exclusive drops.
            </p>
          </AnimField>
        </div>

        {/* REGISTER form — right half */}
        <div className="absolute right-0 top-0 w-1/2 h-full flex flex-col justify-center px-10 z-10">
          <AnimField s={0} d={17} isActive={isRegister} direction="register">
            <h2 className="text-3xl font-black text-white" style={{ fontFamily: "var(--font-syne)" }}>Register</h2>
          </AnimField>
          <form onSubmit={handleRegister}>
            <AnimField s={1} d={18} isActive={isRegister} direction="register">
              <FloatingInput type="text" label="Full name" value={reg.name} onChange={(v) => setReg((f) => ({ ...f, name: v }))} Icon={User} required autoComplete="name" accentColor="#E91E8C" />
            </AnimField>
            <AnimField s={2} d={19} isActive={isRegister} direction="register">
              <FloatingInput type="email" label="Email" value={reg.email} onChange={(v) => setReg((f) => ({ ...f, email: v }))} Icon={Mail} required autoComplete="email" accentColor="#E91E8C" />
            </AnimField>
            <AnimField s={3} d={19} isActive={isRegister} direction="register">
              <FloatingInput type="tel" label="Phone (optional)" value={reg.phone} onChange={(v) => setReg((f) => ({ ...f, phone: v }))} Icon={Phone} autoComplete="tel" accentColor="#E91E8C" />
            </AnimField>
            <AnimField s={4} d={20} isActive={isRegister} direction="register">
              <FloatingInput type="password" label="Password (min 12)" value={reg.password} onChange={(v) => setReg((f) => ({ ...f, password: v }))} Icon={Lock} required minLength={12} autoComplete="new-password" accentColor="#E91E8C" />
            </AnimField>
            {error && isRegister && (
              <AnimField s={5} d={21} isActive={isRegister} direction="register">
                <p className="text-red-400 text-xs mt-3">{error}</p>
              </AnimField>
            )}
            <AnimField s={5} d={21} isActive={isRegister} direction="register">
              <button type="submit" className="lampsi-btn btn-register" disabled={loading || !isRegister}>
                {loading && isRegister ? "Creating account…" : "Register"}
              </button>
            </AnimField>
            <AnimField s={6} d={22} isActive={isRegister} direction="register">
              <p className="regi-link text-white/60">
                Have an account?{" "}
                <button type="button" onClick={() => switchMode("login")} className="text-brand-pink">
                  Sign In
                </button>
              </p>
            </AnimField>
          </form>
        </div>

        {/* REGISTER info panel — left half */}
        <div
          className="absolute left-0 top-0 w-1/2 h-full flex flex-col justify-center z-30 pointer-events-none"
          style={{ padding: "0 150px 60px 38px" }}
        >
          <AnimField s={0} d={17} isActive={isRegister} direction="register">
            <h2 className="text-3xl font-black text-white uppercase leading-tight" style={{ fontFamily: "var(--font-syne)" }}>
              WELCOME!
            </h2>
          </AnimField>
          <AnimField s={1} d={18} isActive={isRegister} direction="register">
            <p className="text-white/50 text-sm mt-3 leading-relaxed">
              Join LAMPSI for early access to new drops, exclusive discounts and faster checkout.
            </p>
          </AnimField>
        </div>

        {/* Mobile: stack vertically */}
        <style>{`
          @media (max-width: 640px) {
            .auth-container { height: auto !important; }
          }
        `}</style>
      </div>

      <div
        className="absolute top-6 left-1/2 -translate-x-1/2 text-white/40 text-xs font-black tracking-[0.4em] uppercase select-none"
        style={{ fontFamily: "var(--font-syne)" }}
      >
        LAMPSI
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#25252b] flex items-center justify-center">
        <div className="text-white/30 text-sm tracking-widest">LAMPSI</div>
      </div>
    }>
      <AuthContent />
    </Suspense>
  );
}
