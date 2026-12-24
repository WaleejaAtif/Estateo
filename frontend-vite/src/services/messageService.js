import api from "./api";

const messageService = {
  getConversations() {
    return api.get("/messages");
  },

  getConversationMessages(id) {
    return api.get(`/messages/${id}/messages`);
  },

  sendMessage(id, text) {
    return api.post(`/messages/${id}/messages`, { text });
  },

  startConversation(payload) {
    return api.post("/messages", payload);
  },
};

export default messageService;
