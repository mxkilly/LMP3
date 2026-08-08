import AdminShell from "@/components/admin/AdminShell";
import { AdminPageLoadingSkeleton } from "@/components/ui/PageLoadingSkeleton";

export default function AdminLoading() {
  return <AdminShell><AdminPageLoadingSkeleton /></AdminShell>;
}
