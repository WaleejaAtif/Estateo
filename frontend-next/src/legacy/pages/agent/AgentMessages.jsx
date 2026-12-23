import DashboardHeader from "../../components/dashboard/DashboardHeader";
import MessageInbox from "../../components/messages/MessageInbox";
import agentService from "../../services/agentService";

export default function AgentMessages() {
  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Agent Portal"
        title="Messages"
        subtitle="Chat with buyers and sellers about your assigned properties."
      />
      <div className="tn-buyer-panel">
        <MessageInbox
          loadConversations={agentService.getConversations}
          loadMessages={agentService.getConversationMessages}
          sendMessage={agentService.sendMessage}
          emptyTitle="No Conversations"
          emptyDescription="Conversations with customers will appear here."
        />
      </div>
    </div>
  );
}
