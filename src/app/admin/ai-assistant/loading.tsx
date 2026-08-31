import AiAssistantAdminShell from "@/components/admin/ai-assistant/AiAssistantAdminShell";

export default function AiAssistantAdminLoading() {
  return (
    <AiAssistantAdminShell>
      <div className="space-y-6" aria-busy="true" aria-label="Loading AI Assistant administration">
        <div className="h-24 animate-pulse bg-gray-100" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-36 animate-pulse border border-gray-200 bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse border border-gray-200 bg-white" />
      </div>
    </AiAssistantAdminShell>
  );
}
