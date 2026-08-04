"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";
import { Mail, RefreshCw, Download } from "lucide-react";

interface EmailSignup {
  id: string;
  email: string;
  source: string;
  createdAt: string;
}

export default function EmailSignupsPage() {
  const router = useRouter();
  const [signups, setSignups]   = useState<EmailSignup[]>([]);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(true);

  function load() {
    setLoading(true);
    fetch("/api/admin/email-signups")
      .then((r) => {
        if (r.status === 401) { router.push("/admin/login"); return null; }
        return r.json();
      })
      .then((d) => { if (d) { setSignups(d.signups || []); setTotal(d.total || 0); } })
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function exportCsv() {
    const rows = [["Email", "Source", "Date"]];
    signups.forEach((s) => {
      rows.push([s.email, s.source, new Date(s.createdAt).toLocaleDateString("en-GH")]);
    });
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "email-subscribers.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8 overflow-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-black flex items-center gap-2">
              <Mail size={22} />
              Email Subscribers
            </h1>
            <p className="text-sm text-gray-500 mt-1">{total} subscriber{total !== 1 ? "s" : ""}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={exportCsv}
              disabled={signups.length === 0}
              className="flex items-center gap-2 border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
            >
              <Download size={14} />
              Export CSV
            </button>
            <button onClick={load} className="p-2 border border-gray-300 hover:bg-gray-50 cursor-pointer">
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-12 bg-gray-100 shimmer" />)}
          </div>
        ) : signups.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <Mail size={48} className="mx-auto mb-4 opacity-20" />
            <p className="text-lg font-semibold">No email subscribers yet</p>
            <p className="text-sm mt-1">Subscribers from the footer newsletter form will appear here</p>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-widest">
                <tr>
                  <th className="text-left px-4 py-3">Email</th>
                  <th className="text-left px-4 py-3">Source</th>
                  <th className="text-left px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody>
                {signups.map((s) => (
                  <tr key={s.id} className="border-t border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs">{s.email}</td>
                    <td className="px-4 py-3 text-xs text-gray-500 capitalize">{s.source}</td>
                    <td className="px-4 py-3 text-xs text-gray-400">
                      {new Date(s.createdAt).toLocaleDateString("en-GH")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
