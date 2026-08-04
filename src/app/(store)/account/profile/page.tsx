"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, ArrowLeft, Eye, EyeOff } from "lucide-react";
import Link from "next/link";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName]   = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [saving, setSaving]   = useState(false);
  const [saved, setSaved]     = useState(false);
  const [profileErr, setProfileErr] = useState("");

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw]         = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew]         = useState(false);
  const [pwSaving, setPwSaving]   = useState(false);
  const [pwSaved, setPwSaved]     = useState(false);
  const [pwErr, setPwErr]         = useState("");

  useEffect(() => {
    fetch("/api/account/profile")
      .then((r) => {
        if (r.status === 401) { router.push("/auth/login"); return null; }
        return r.json();
      })
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          setName(data.user.name);
          setEmail(data.user.email);
          setPhone(data.user.phone ?? "");
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setProfileErr("");
    setSaved(false);

    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), email: email.trim(), phone: phone.trim() || null }),
    });
    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      setProfileErr(data.error || "Failed to save");
      return;
    }
    setUser(data.user);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwSaving(true);
    setPwErr("");
    setPwSaved(false);

    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
    });
    const data = await res.json();
    setPwSaving(false);

    if (!res.ok) {
      setPwErr(data.error || "Failed to change password");
      return;
    }
    setCurrentPw("");
    setNewPw("");
    setPwSaved(true);
    setTimeout(() => setPwSaved(false), 3000);
  }

  if (loading) {
    return (
      <div className="container-store py-12">
        <div className="h-8 bg-gray-100 shimmer w-48 mb-6" />
        <div className="h-64 bg-gray-100 shimmer" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="container-store py-8 max-w-lg">
      <Link href="/account" className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-brand-black mb-6 transition-colors">
        <ArrowLeft size={15} />
        Back to Account
      </Link>

      <h1 className="text-2xl font-black mb-8">Edit Profile</h1>

      {/* ── Profile form ───────────────────────────────────────────── */}
      <form onSubmit={handleProfileSave} className="space-y-5 mb-12 border border-gray-200 p-6">
        <h2 className="font-bold text-sm uppercase tracking-widest">Personal Information</h2>

        <div>
          <label className="block text-xs font-semibold mb-1">Full Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-field"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Email Address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-field"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Phone Number <span className="text-gray-400 font-normal">(optional)</span></label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="input-field"
            placeholder="+233 XX XXX XXXX"
          />
        </div>

        {profileErr && <p className="text-red-500 text-sm">{profileErr}</p>}

        <button
          type="submit"
          disabled={saving}
          className="btn-primary px-8 py-3 flex items-center gap-2 disabled:opacity-60"
        >
          {saving ? <Loader2 size={15} className="animate-spin" /> : saved ? <Check size={15} /> : null}
          {saved ? "Saved!" : saving ? "Saving…" : "Save Changes"}
        </button>
      </form>

      {/* ── Password form ──────────────────────────────────────────── */}
      <form onSubmit={handlePasswordChange} className="space-y-5 border border-gray-200 p-6">
        <h2 className="font-bold text-sm uppercase tracking-widest">Change Password</h2>

        <div>
          <label className="block text-xs font-semibold mb-1">Current Password</label>
          <div className="relative">
            <input
              type={showCurrent ? "text" : "password"}
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              className="input-field pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowCurrent((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
            >
              {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">New Password</label>
          <div className="relative">
            <input
              type={showNew ? "text" : "password"}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="input-field pr-10"
              required
              minLength={8}
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
            >
              {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-1">Minimum 8 characters</p>
        </div>

        {pwErr && <p className="text-red-500 text-sm">{pwErr}</p>}

        <button
          type="submit"
          disabled={pwSaving}
          className="btn-primary px-8 py-3 flex items-center gap-2 disabled:opacity-60"
        >
          {pwSaving ? <Loader2 size={15} className="animate-spin" /> : pwSaved ? <Check size={15} /> : null}
          {pwSaved ? "Password Changed!" : pwSaving ? "Changing…" : "Change Password"}
        </button>
      </form>
    </div>
  );
}
