import AdminNav from "@/components/admin/AdminNav";

export default function AdminShell({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="flex min-h-dvh min-w-0 max-w-full overflow-x-clip bg-gray-50" data-admin-shell>
      <AdminNav />
      <main className={`admin-shell-content w-0 min-w-0 max-w-full flex-1 overflow-x-clip px-4 pb-8 pt-20 sm:px-6 lg:p-8 ${className}`}>
        {children}
      </main>
    </div>
  );
}
