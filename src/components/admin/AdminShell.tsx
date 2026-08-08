import AdminNav from "@/components/admin/AdminNav";

export default function AdminShell({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="flex min-h-screen bg-gray-50">
      <AdminNav />
      <main className={`min-w-0 flex-1 overflow-auto px-4 pb-8 pt-20 sm:px-6 lg:p-8 ${className}`}>
        {children}
      </main>
    </div>
  );
}
