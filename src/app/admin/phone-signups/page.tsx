"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import AdminNav from "@/components/admin/AdminNav";

interface Signup {
  id: string;
  phone: string;
  source: string;
  createdAt: string;
}

export default function PhoneSignupsPage() {
  const [signups, setSignups] = useState<Signup[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/phone-signups")
      .then((r) => r.json())
      .then(({ signups: s }) => setSignups(s ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function handleDownload() {
    const csv = ["Phone,Source,Date", ...signups.map(s =>
      `${s.phone},${s.source},${new Date(s.createdAt).toLocaleDateString()}`
    )].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lampsi-phone-signups-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8 overflow-auto">
        <div className="max-w-3xl">
          <div className="flex items-center justify-between mb-1">
            <h1 className="text-2xl font-black">Phone Signups</h1>
            {signups.length > 0 && (
              <button
                type="button"
                onClick={handleDownload}
                className="btn-outline flex items-center gap-2 text-sm"
              >
                <Download size={14} /> Export CSV
              </button>
            )}
          </div>
          <p className="text-gray-500 text-sm mb-8">
            Ghana phone numbers collected via WhatsApp drop alerts on the homepage.
          </p>

          {loading ? (
            <div className="text-gray-400 text-sm">Loading...</div>
          ) : signups.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-sm">No phone signups yet.</p>
              <p className="text-xs mt-1">They&apos;ll appear here when customers subscribe via the homepage.</p>
            </div>
          ) : (
            <>
              <p className="text-xs text-gray-500 mb-4">{signups.length} subscriber{signups.length !== 1 ? "s" : ""}</p>
              <div className="border border-gray-200 divide-y divide-gray-100">
                {signups.map((s) => (
                  <div key={s.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <p className="text-sm font-mono font-medium">{s.phone}</p>
                      <p className="text-xs text-gray-400">via {s.source}</p>
                    </div>
                    <p className="text-xs text-gray-400">
                      {new Date(s.createdAt).toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
