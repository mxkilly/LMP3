import AdminNav from "@/components/admin/AdminNav";
import { AdminPageLoadingSkeleton } from "@/components/ui/PageLoadingSkeleton";

export default function AdminLoading() {
  return <div className="flex min-h-screen"><AdminNav /><AdminPageLoadingSkeleton /></div>;
}
