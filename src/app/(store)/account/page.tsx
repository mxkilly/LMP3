"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User, Package, Heart, MapPin, LogOut, Pencil, Sparkles } from "lucide-react";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
}

export default function AccountPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then(({ user }) => setUser(user))
      .finally(() => setLoading(false));
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/login");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="container-store py-12">
        <div className="h-8 bg-gray-100 shimmer w-48 mb-6" />
        <div className="grid sm:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 bg-gray-100 shimmer" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container-store py-20 text-center">
        <User size={56} className="mx-auto text-gray-200 mb-4" />
        <h1 className="text-2xl font-black mb-2">Sign in to your account</h1>
        <p className="text-gray-500 mb-6">
          Track orders, manage your wishlist and more
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/auth/login" className="btn-primary px-10">
            Sign In
          </Link>
          <Link href="/auth/register" className="btn-outline px-10">
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  const MENU = [
    { href: "/account/orders", icon: Package, label: "My Orders", desc: "Track and view all orders" },
    { href: "/wishlist", icon: Heart, label: "Wishlist", desc: "Your saved items" },
    { href: "/account/addresses", icon: MapPin, label: "Addresses", desc: "Manage delivery addresses" },
    { href: "/account/style-preferences", icon: Sparkles, label: "Style Preferences", desc: "Manage optional AI styling choices" },
    { href: "/account/profile", icon: Pencil, label: "Edit Profile", desc: "Update name, email, password" },
  ];

  return (
    <div className="container-store py-8">
      {/* Profile header */}
      <div className="flex items-center gap-4 mb-8 border-b pb-6">
        <div className="h-14 w-14 rounded-full bg-brand-black flex items-center justify-center text-white font-bold text-xl">
          {user.name[0].toUpperCase()}
        </div>
        <div>
          <h1 className="text-xl font-black">{user.name}</h1>
          <p className="text-sm text-gray-500">{user.email}</p>
          {user.phone && (
            <p className="text-sm text-gray-500">{user.phone}</p>
          )}
        </div>
      </div>

      {/* Menu grid */}
      <div className="grid sm:grid-cols-3 gap-4 mb-8">
        {MENU.map(({ href, icon: Icon, label, desc }) => (
          <Link
            key={href}
            href={href}
            className="border border-gray-200 p-5 hover:border-brand-black transition-colors group"
          >
            <Icon
              size={24}
              className="mb-3 text-gray-400 group-hover:text-brand-black transition-colors"
            />
            <p className="font-bold text-sm">{label}</p>
            <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
          </Link>
        ))}
      </div>

      <button
        onClick={handleLogout}
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-brand-red transition-colors"
      >
        <LogOut size={16} />
        Sign Out
      </button>
    </div>
  );
}
