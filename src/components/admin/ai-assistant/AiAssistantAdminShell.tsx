import AdminShell from "@/components/admin/AdminShell";
import AiAdminSubnav from "@/components/admin/ai-assistant/AiAdminSubnav";

export default function AiAssistantAdminShell({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell>
      <div className="mx-auto max-w-7xl space-y-6">
        <AiAdminSubnav />
        {children}
      </div>
    </AdminShell>
  );
}
