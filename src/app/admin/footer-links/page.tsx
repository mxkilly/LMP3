"use client";

import { useEffect, useState } from "react";
import { Trash2, Plus, GripVertical } from "lucide-react";
import AdminNav from "@/components/admin/AdminNav";

interface FooterLink {
  id: string;
  label: string;
  href: string;
  section: string;
  sortOrder: number;
  isActive: boolean;
}

export default function FooterLinksPage() {
  const [links, setLinks] = useState<FooterLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [newLink, setNewLink] = useState({ label: "", href: "", section: "help" });
  const [adding, setAdding] = useState(false);

  async function load() {
    const r = await fetch("/api/admin/footer-links");
    const { links: l } = await r.json();
    setLinks(l ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    await fetch("/api/admin/footer-links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newLink, sortOrder: links.filter(l => l.section === newLink.section).length }),
    });
    setNewLink({ label: "", href: "", section: "help" });
    setAdding(false);
    load();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this link?")) return;
    await fetch(`/api/admin/footer-links/${id}`, { method: "DELETE" });
    load();
  }

  async function handleToggle(link: FooterLink) {
    await fetch(`/api/admin/footer-links/${link.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !link.isActive }),
    });
    load();
  }

  const helpLinks    = links.filter((l) => l.section === "help");
  const companyLinks = links.filter((l) => l.section === "company");

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8 overflow-auto">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-black mb-1">Footer Links</h1>
          <p className="text-gray-500 text-sm mb-8">Manage Help and Company footer navigation links.</p>

          {loading ? (
            <div className="text-gray-400 text-sm">Loading...</div>
          ) : (
            <div className="space-y-8">
              {[
                { title: "Help", section: "help", items: helpLinks },
                { title: "Company", section: "company", items: companyLinks },
              ].map(({ title, section, items }) => (
                <section key={section}>
                  <h2 className="text-sm font-bold uppercase tracking-widest mb-3 border-b pb-2">{title}</h2>
                  <div className="space-y-2 mb-4">
                    {items.map((link) => (
                      <div key={link.id} className="flex items-center gap-3 p-3 border border-gray-200 bg-white">
                        <GripVertical size={14} className="text-gray-300 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium ${!link.isActive ? "line-through text-gray-400" : ""}`}>{link.label}</p>
                          <p className="text-xs text-gray-400 truncate">{link.href}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggle(link)}
                          className={`text-xs px-2 py-1 border cursor-pointer transition-colors ${
                            link.isActive ? "border-green-300 text-green-700 hover:bg-green-50" : "border-gray-300 text-gray-500 hover:bg-gray-50"
                          }`}
                        >
                          {link.isActive ? "Active" : "Hidden"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(link.id)}
                          className="text-red-400 hover:text-red-600 transition-colors cursor-pointer"
                          aria-label="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    {items.length === 0 && (
                      <p className="text-xs text-gray-400 py-2">No links in this section.</p>
                    )}
                  </div>
                </section>
              ))}

              <section>
                <h2 className="text-sm font-bold uppercase tracking-widest mb-3 border-b pb-2">Add Link</h2>
                <form onSubmit={handleAdd} className="flex gap-3 flex-wrap">
                  <input
                    type="text"
                    placeholder="Label"
                    required
                    value={newLink.label}
                    onChange={(e) => setNewLink((f) => ({ ...f, label: e.target.value }))}
                    className="input-field flex-1 min-w-[140px]"
                  />
                  <input
                    type="text"
                    placeholder="/path or https://..."
                    required
                    value={newLink.href}
                    onChange={(e) => setNewLink((f) => ({ ...f, href: e.target.value }))}
                    className="input-field flex-1 min-w-[200px]"
                  />
                  <select
                    value={newLink.section}
                    onChange={(e) => setNewLink((f) => ({ ...f, section: e.target.value }))}
                    className="input-field w-auto"
                  >
                    <option value="help">Help</option>
                    <option value="company">Company</option>
                  </select>
                  <button type="submit" disabled={adding} className="btn-primary flex items-center gap-2 whitespace-nowrap">
                    <Plus size={14} /> {adding ? "Adding..." : "Add Link"}
                  </button>
                </form>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
