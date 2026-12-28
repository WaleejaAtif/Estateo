import api from "./api";

const contentService = {
  getPublishedBlogs() {
    return api.get("/content/blogs");
  },

  getActiveServices() {
    return api.get("/content/services");
  },
};

export default contentService;
