import { Settings2 } from "lucide-react";
import { AiPageHeader } from "@/components/admin/ai-assistant/AiAdminUi";
import AiAssistantAdminShell from "@/components/admin/ai-assistant/AiAssistantAdminShell";
import AiSettingsForm from "@/components/admin/ai-assistant/AiSettingsForm";
import { AI_CAPABILITIES } from "@/lib/ai/config";

export const dynamic = "force-dynamic";

export default function AiAssistantSettingsPage() {
  return (
    <AiAssistantAdminShell>
      <div className="space-y-6">
        <AiPageHeader
          icon={Settings2}
          title="Assistant settings"
          description="Control availability, customer-facing voice, allowed capabilities, limits, retention target, and optional handoff alerts."
        />
        <AiSettingsForm capabilities={[...AI_CAPABILITIES]} />
      </div>
    </AiAssistantAdminShell>
  );
}
