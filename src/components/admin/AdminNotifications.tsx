"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

export type AdminNotificationType = "success" | "error" | "warning" | "info";

interface AdminNotification {
  id: string;
  type: AdminNotificationType;
  message: string;
}

interface AdminNotificationApi {
  notify: (type: AdminNotificationType, message: string) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
}

const AdminNotificationContext = createContext<AdminNotificationApi | null>(null);
const MAX_NOTIFICATIONS = 3;

const styles: Record<AdminNotificationType, string> = {
  success: "border-green-300 bg-green-50 text-green-950",
  error: "border-red-300 bg-red-50 text-red-950",
  warning: "border-amber-300 bg-amber-50 text-amber-950",
  info: "border-blue-300 bg-blue-50 text-blue-950",
};

const icons = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

function NotificationItem({
  notification,
  dismiss,
}: {
  notification: AdminNotification;
  dismiss: (id: string) => void;
}) {
  const Icon = icons[notification.type];

  return (
    <div
      className={`pointer-events-auto flex w-full items-start gap-3 border px-4 py-3 shadow-lg ${styles[notification.type]}`}
      role={notification.type === "error" ? "alert" : "status"}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm font-semibold leading-5">{notification.message}</p>
      <button
        type="button"
        onClick={() => dismiss(notification.id)}
        className="-mr-1 inline-flex h-9 w-9 shrink-0 items-center justify-center hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-offset-2"
        aria-label="Dismiss notification"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export function AdminNotificationsProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);

  const dismiss = useCallback((id: string) => {
    setNotifications((current) => current.filter((notification) => notification.id !== id));
  }, []);

  const notify = useCallback((type: AdminNotificationType, message: string) => {
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
    setNotifications((current) => [...current, { id, type, message }].slice(-MAX_NOTIFICATIONS));
    window.setTimeout(() => dismiss(id), type === "error" ? 7_000 : 5_000);
  }, [dismiss]);

  const api = useMemo<AdminNotificationApi>(() => ({
    notify,
    success: (message) => notify("success", message),
    error: (message) => notify("error", message),
    warning: (message) => notify("warning", message),
    info: (message) => notify("info", message),
  }), [notify]);

  return (
    <AdminNotificationContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-4 top-4 z-[400] ml-auto flex max-w-sm flex-col gap-2 sm:right-6 sm:left-auto sm:top-6 sm:w-[24rem]"
        aria-live="polite"
        aria-relevant="additions"
      >
        {notifications.map((notification) => (
          <NotificationItem key={notification.id} notification={notification} dismiss={dismiss} />
        ))}
      </div>
    </AdminNotificationContext.Provider>
  );
}

export function useAdminNotifications(): AdminNotificationApi {
  const context = useContext(AdminNotificationContext);
  if (!context) throw new Error("useAdminNotifications must be used inside AdminNotificationsProvider");
  return context;
}
