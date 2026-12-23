import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import MessageInbox from "../../components/messages/MessageInbox";
import Button from "../../components/common/Button";
import Modal from "../../components/common/Modal";
import Select from "../../components/common/Select";
import messageService from "../../services/messageService";
import inquiryService from "../../services/inquiryService";
import propertyService from "../../services/propertyService";
import { useAuth } from "../../hooks/useAuth";

export default function Messages() {
  const { user } = useAuth();
  const [inboxKey, setInboxKey] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [properties, setProperties] = useState([]);
  const [propertyId, setPropertyId] = useState("");
  const [text, setText] = useState("");
  const [loadingProps, setLoadingProps] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const role = user?.role;

  const loadProperties = useCallback(async () => {
    setLoadingProps(true);
    setError("");
    try {
      const rows = [];
      if (role === "buyer") {
        const response = await inquiryService.getMyInquiries({ limit: 100 });
        const inquiries = Array.isArray(response?.inquiries)
          ? response.inquiries
          : Array.isArray(response?.data)
            ? response.data
            : [];
        inquiries.forEach((inquiry) => {
          const property = inquiry?.property;
          if (property?._id && property?.assignedAgent) {
            rows.push({
              _id: property._id,
              title: property.title || "Property",
              agentName: property.assignedAgent?.name || "Agent",
            });
          }
        });
      } else if (role === "seller") {
        const response = await propertyService.getMyProperties({ limit: 100 });
        const items = Array.isArray(response?.properties)
          ? response.properties
          : Array.isArray(response?.data)
            ? response.data
            : [];
        items.forEach((property) => {
          if (property?._id && property?.assignedAgent) {
            rows.push({
              _id: property._id,
              title: property.title || "Property",
              agentName: property.assignedAgent?.name || "Agent",
            });
          }
        });
      }
      const seen = new Set();
      setProperties(
        rows.filter((row) => {
          const key = String(row._id);
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
      );
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load your properties."
      );
    } finally {
      setLoadingProps(false);
    }
  }, [role]);

  useEffect(() => {
    if (modalOpen) loadProperties();
  }, [modalOpen, loadProperties]);

  const handleStart = async (event) => {
    event.preventDefault();
    if (sending || !propertyId || !text.trim()) return;
    setSending(true);
    setError("");
    try {
      const response = await messageService.startConversation({
        propertyId,
        text: text.trim(),
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to start conversation.");
      }
      setModalOpen(false);
      setPropertyId("");
      setText("");
      setInboxKey((key) => key + 1);
    } catch (startError) {
      setError(
        startError?.data?.message ||
          startError?.message ||
          "Unable to start conversation."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Messages"
        title="Messages"
        subtitle="Chat with your assigned agent."
        actions={
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            New Conversation
          </Button>
        }
      />
      <div className="tn-buyer-panel">
        <MessageInbox
          key={inboxKey}
          loadConversations={messageService.getConversations}
          loadMessages={messageService.getConversationMessages}
          sendMessage={messageService.sendMessage}
          emptyTitle="No Conversations"
          emptyDescription="Start a conversation with your agent using the button above."
        />
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => {
          if (!sending) setModalOpen(false);
        }}
        title="New Conversation"
        subtitle="Choose a property with an assigned agent."
        closeOnBackdrop={!sending}
      >
        <form className="tn-form" onSubmit={handleStart} noValidate>
          {error && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {error}
            </div>
          )}
          <Select
            label="Property"
            name="propertyId"
            value={propertyId}
            onChange={(event) => setPropertyId(event.target.value)}
            options={properties.map((property) => ({
              value: property._id,
              label: `${property.title} — ${property.agentName}`,
            }))}
            placeholder={
              loadingProps ? "Loading properties..." : "Select a property"
            }
            disabled={loadingProps}
          />
          {properties.length === 0 && !loadingProps && (
            <p className="tn-buyer-cell-sub">
              No properties with an assigned agent were found.
            </p>
          )}
          <div className="tn-field">
            <label className="tn-label" htmlFor="new-message-text">
              Message
            </label>
            <textarea
              id="new-message-text"
              className="tn-textarea"
              rows={4}
              maxLength={2000}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Write your first message..."
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            loading={sending}
            disabled={!propertyId || !text.trim()}
          >
            Start Conversation
          </Button>
        </form>
      </Modal>
    </div>
  );
}
