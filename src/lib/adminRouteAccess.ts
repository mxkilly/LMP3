const PUBLIC_ADMIN_PATHS = new Set(["/admin/login", "/admin/register"]);

function normalizePath(pathname: string): string {
  const normalized = pathname.trim().replace(/\/+$/, "");
  return normalized || "/admin";
}

export function isPublicAdminPath(pathname: string): boolean {
  return PUBLIC_ADMIN_PATHS.has(normalizePath(pathname));
}

export function adminLoginRedirect(pathname: string): string {
  return `/admin/login?next=${encodeURIComponent(normalizePath(pathname))}`;
}

export function isSafeAdminReturnPath(pathname: string | null): pathname is string {
  if (!pathname) return false;
  const normalized = normalizePath(pathname);
  return normalized.startsWith("/admin/") && !isPublicAdminPath(normalized);
}
