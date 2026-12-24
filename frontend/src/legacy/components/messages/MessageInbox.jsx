import { useCallback, useEffect, useRef, useState } from "react";
import Button from "../common/Button";

const formatTime = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-PK", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      });
};

export default function MessageInbox({
  loadConversations,
  loadMessages,
  sendMessage,
  emptyTitle = "No Conversations",
  emptyDescription = "Messages will appear here.",
}) {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [conversation, setConversation] = useState(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  const refreshConversations = useCallback(async () => {
    try {
      const response = await loadConversations();
      if (response?.success) {
        setConversations(
          Array.isArray(response.conversations) ? response.conversations : []
        );
      }
    } catch {
      // keep existing list on refresh failure
    }
  }, [loadConversations]);

  const refreshActiveMessages = useCallback(async () => {
    if (!activeId) return;
    try {
      const response = await loadMessages(activeId);
      if (response?.success) {
        setConversation(response.conversation || null);
        setMessages(Array.isArray(response.messages) ? response.messages : []);
      }
    } catch {
      // keep existing messages on refresh failure
    }
  }, [activeId, loadMessages]);

  useEffect(() => {
    setLoading(true);
    refreshConversations().finally(() => setLoading(false));
  }, [refreshConversations]);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshConversations();
      refreshActiveMessages();
    }, 8000);
    return () => clearInterval(interval);
  }, [refreshConversations, refreshActiveMessages]);

  const openConversation = async (conversationId) => {
    setActiveId(conversationId);
    setMessagesLoading(true);
    setError("");
    try {
      const response = await loadMessages(conversationId);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load messages.");
      }
      setConversation(response.conversation || null);
      setMessages(Array.isArray(response.messages) ? response.messages : []);
    } catch (loadError) {
      setError(
        loadError?.data?.message || loadError?.message || "Unable to load messages."
      );
    } finally {
      setMessagesLoading(false);
    }
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (event) => {
    event.preventDefault();
    if (!activeId || sending || !text.trim()) return;
    setSending(true);
    setError("");
    try {
      const response = await sendMessage(activeId, text.trim());
      if (!response?.success) {
        throw new Error(response?.message || "Unable to send message.");
      }
      setText("");
      await refreshActiveMessages();
      await refreshConversations();
    } catch (sendError) {
      setError(
        sendError?.data?.message || sendError?.message || "Unable to send message."
      );
    } finally {
      setSending(false);
    }
  };

  const activeConversation = conversations.find((c) => c._id === activeId);

  return (
    <div className="tn-message-inbox">
      <div className="tn-message-list">
        {loading ? (
          <p className="tn-buyer-cell-sub">Loading conversations…</p>
        ) : conversations.length === 0 ? (
          <p className="tn-buyer-cell-sub">
            {emptyTitle}. {emptyDescription}
          </p>
        ) : (
          conversations.map((item) => (
            <button
              key={item._id}
              type="button"
              className={`tn-message-item ${
                item._id === activeId ? "is-active" : ""
              }`}
              onClick={() => openConversation(item._id)}
            >
              <div className="tn-message-item-title">
                {item.customer?.name ||
                  item.customerName ||
                  item.agentUser?.name ||
                  "Conversation"}
              </div>
              <div className="tn-message-item-sub">
                {item.property?.title || "Property"}
              </div>
              <div className="tn-message-item-preview">
                {item.lastMessage?.text
                  ? String(item.lastMessage.text).slice(0, 60)
                  : "No messages yet"}
              </div>
              <div className="tn-message-item-time">
                {formatTime(item.lastMessageAt)}
              </div>
            </button>
          ))
        )}
      </div>

      <div className="tn-message-thread">
        {!activeId ? (
          <div className="tn-message-empty">
            <p>Select a conversation to view messages.</p>
          </div>
        ) : (
          <>
            <div className="tn-message-thread-header">
              <strong>
                {activeConversation?.customer?.name ||
                  activeConversation?.customerName ||
                  activeConversation?.agentUser?.name ||
                  "Conversation"}
              </strong>
              <span className="tn-buyer-cell-sub">
                {activeConversation?.property?.title || ""}
              </span>
            </div>
            {error && (
              <div className="tn-form-alert tn-form-alert--error" role="alert">
                {error}
              </div>
            )}
            <div className="tn-message-messages">
              {messagesLoading ? (
                <p className="tn-buyer-cell-sub">Loading messages…</p>
              ) : messages.length === 0 ? (
                <p className="tn-buyer-cell-sub">No messages yet.</p>
              ) : (
                messages.map((message) => (
                  <div
                    key={message._id}
                    className={`tn-message-bubble ${
                      message.senderRole === "agent" ? "is-agent" : "is-customer"
                    }`}
                  >
                    <p>{message.text}</p>
                    <span className="tn-message-time">
                      {formatTime(message.createdAt)}
                    </span>
                  </div>
                ))
              )}
              <div ref={bottomRef} />
            </div>
            <form className="tn-message-compose" onSubmit={handleSend}>
              <input
                type="text"
                className="tn-input"
                placeholder="Type a message..."
                value={text}
                onChange={(event) => setText(event.target.value)}
                maxLength={2000}
                aria-label="Message text"
              />
              <Button type="submit" variant="primary" loading={sending}>
                Send
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
