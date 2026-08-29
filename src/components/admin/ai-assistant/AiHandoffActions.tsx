"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, RotateCcw, UserRoundCheck } from "lucide-react";
import { useAdminNotifications } from "@/components/admin/AdminNotifications";

type HandoffAction = "ASSIGN_TO_ME" | "RESOLVE" | "REOPEN";

export default function AiHandoffActions({ handoffId, status }: { handoffId: string; status: string }) {
  const router = useRouter();
  const notifications = useAdminNotifications();
  const [pending, startTransition] = useTransition();
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");

  async function update(action: HandoffAction) {
    if (updating || pending) return;
    setUpdating(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/ai-assistant/handoffs/${encodeURIComponent(handoffId)}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (response.status === 401) {
        notifications.warning("Your Admin session expired. Sign in again to continue.");
        router.replace(`/admin/login?next=${encodeURIComponent(`/admin/ai-assistant/handoffs/${handoffId}`)}`);
        return;
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = payload.error || "Unable to update this handoff.";
        setError(message);
        notifications.error(message);
        return;
      }
      notifications.success(action === "RESOLVE" ? "Handoff resolved." : action === "REOPEN" ? "Handoff reopened." : "Handoff assigned to you.");
      startTransition(() => router.refresh());
    } catch {
      const message = "Unable to reach the server. Try the handoff action again.";
      setError(message);
      notifications.error(message);
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {status !== "RESOLVED" ? (
          <>
            <button type="button" onClick={() => void update("ASSIGN_TO_ME")} disabled={updating || pending} className="inline-flex min-h-11 items-center gap-2 border border-gray-300 bg-white px-4 text-xs font-bold hover:border-brand-black disabled:cursor-not-allowed disabled:opacity-50">
              <UserRoundCheck size={15} aria-hidden="true" /> Assign to me
            </button>
            <button type="button" onClick={() => void update("RESOLVE")} disabled={updating || pending} className="inline-flex min-h-11 items-center gap-2 bg-brand-black px-4 text-xs font-bold text-white hover:bg-brand-pink disabled:cursor-not-allowed disabled:opacity-50">
              <CheckCheck size={15} aria-hidden="true" /> Mark resolved
            </button>
          </>
        ) : (
          <button type="button" onClick={() => void update("REOPEN")} disabled={updating || pending} className="inline-flex min-h-11 items-center gap-2 border border-gray-300 bg-white px-4 text-xs font-bold hover:border-brand-black disabled:cursor-not-allowed disabled:opacity-50">
            <RotateCcw size={15} aria-hidden="true" /> Reopen handoff
          </button>
        )}
      </div>
      {updating || pending ? <p className="mt-2 text-xs text-gray-500" role="status">Updating handoff…</p> : null}
      {error ? <p className="mt-2 text-sm font-semibold text-red-700" role="alert">{error}</p> : null}
    </div>
  );
}
