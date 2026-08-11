export type AdminSettingsAccessDecision =
  | { ok: true; adminId: string }
  | { ok: false; status: 401; error: "Unauthorized" };

export function authorizeAdminSettingsWrite(adminId: string | null | undefined): AdminSettingsAccessDecision {
  return adminId
    ? { ok: true, adminId }
    : { ok: false, status: 401, error: "Unauthorized" };
}
