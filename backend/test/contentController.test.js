const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const Blog = require("../models/Blog");
const Service = require("../models/Service");
const adminRoutes = require("../routes/adminRoutes");
const { superAdminOnly } = require("../middleware/roleMiddleware");
const controller = require("../controllers/contentController");

const original = {
  blogFind: Blog.find,
  blogFindById: Blog.findById,
  blogFindByIdAndUpdate: Blog.findByIdAndUpdate,
  blogCreate: Blog.create,
  blogDelete: Blog.findByIdAndDelete,
  blogUpdateOne: Blog.updateOne,
  blogCollection: Blog.db.collection,
  serviceFind: Service.find,
  serviceFindById: Service.findById,
  serviceFindByIdAndUpdate: Service.findByIdAndUpdate,
  serviceCreate: Service.create,
  serviceDelete: Service.findByIdAndDelete,
  serviceUpdateOne: Service.updateOne,
};

const makeResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

afterEach(() => {
  Blog.find = original.blogFind;
  Blog.findById = original.blogFindById;
  Blog.findByIdAndUpdate = original.blogFindByIdAndUpdate;
  Blog.create = original.blogCreate;
  Blog.findByIdAndDelete = original.blogDelete;
  Blog.updateOne = original.blogUpdateOne;
  Blog.db.collection = original.blogCollection;
  Service.find = original.serviceFind;
  Service.findById = original.serviceFindById;
  Service.findByIdAndUpdate = original.serviceFindByIdAndUpdate;
  Service.create = original.serviceCreate;
  Service.findByIdAndDelete = original.serviceDelete;
  Service.updateOne = original.serviceUpdateOne;
});

const skipInitialSeed = () => {
  Blog.db.collection = () => ({
    async findOne() {
      return { _id: "initial-public-content-v1" };
    },
  });
};

test("initial blog content is validated and normalized before storage", () => {
  const blog = controller.buildContentPayload("blog", {
    title: "  New Blog  ",
    description: " Description ",
    content: " Body ",
    author: " Author ",
    category: " Market ",
    tags: "property, Islamabad, ,",
    status: "published",
  });

  assert.equal(blog.title, "New Blog");
  assert.equal(blog.slug, "new-blog");
  assert.deepEqual(blog.tags, ["property", "Islamabad"]);
  assert.equal(blog.status, "published");
  assert.ok(blog.publishedAt instanceof Date);
});

test("service display order validation rejects negative and fractional values", () => {
  assert.throws(
    () => controller.buildContentPayload("service", {
      title: "Service",
      description: "Description",
      displayOrder: "-1",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => controller.buildContentPayload("service", {
      title: "Service",
      description: "Description",
      displayOrder: "1.5",
    }),
    { statusCode: 400 }
  );
});

test("public listings query published blogs and active services only", async () => {
  skipInitialSeed();
  let blogFilter;
  let serviceFilter;
  Blog.find = (filter) => {
    blogFilter = filter;
    return { sort() { return this; }, async lean() { return [{ status: "published" }]; } };
  };
  Service.find = (filter) => {
    serviceFilter = filter;
    return { sort() { return this; }, async lean() { return [{ isActive: true }]; } };
  };

  const blogResponse = makeResponse();
  await controller.getPublicBlogs({}, blogResponse, (error) => { throw error; });
  const serviceResponse = makeResponse();
  await controller.getPublicServices({}, serviceResponse, (error) => { throw error; });

  assert.deepEqual(blogFilter, { status: "published" });
  assert.deepEqual(serviceFilter, { isActive: true });
  assert.equal(blogResponse.body.blogs.length, 1);
  assert.equal(serviceResponse.body.services.length, 1);
});

test("initial public content migration inserts existing website content without overwriting it", async () => {
  const blogSeeds = [];
  const serviceSeeds = [];
  let migration;
  Blog.db.collection = () => ({
    async findOne() { return null; },
    async insertOne(record) { migration = record; },
  });
  Blog.updateOne = async (filter, update, options) => {
    blogSeeds.push({ filter, update, options });
  };
  Service.updateOne = async (filter, update, options) => {
    serviceSeeds.push({ filter, update, options });
  };

  await controller.ensureDefaultContent();

  assert.equal(blogSeeds.length, 3);
  assert.equal(serviceSeeds.length, 3);
  assert.ok(blogSeeds.every((seed) => seed.update.$setOnInsert && seed.options.upsert));
  assert.ok(serviceSeeds.every((seed) => seed.update.$setOnInsert && seed.options.upsert));
  assert.equal(migration._id, "initial-public-content-v1");
});

test("blog publishing transitions preserve first publication date and drafts clear it", async () => {
  const originalDate = new Date("2026-01-01T00:00:00.000Z");
  Blog.findById = async () => ({ publishedAt: originalDate });
  let capturedUpdate;
  Blog.findByIdAndUpdate = async (id, update) => {
    capturedUpdate = update;
    return { _id: id, ...update };
  };

  const publishResponse = makeResponse();
  await controller.updateBlogStatus(
    { params: { id: "blog-id" }, body: { status: "published" } },
    publishResponse,
    (error) => { throw error; }
  );
  assert.equal(capturedUpdate.publishedAt, originalDate);
  assert.equal(publishResponse.body.blog.status, "published");

  const draftResponse = makeResponse();
  await controller.updateBlogStatus(
    { params: { id: "blog-id" }, body: { status: "draft" } },
    draftResponse,
    (error) => { throw error; }
  );
  assert.equal(capturedUpdate.publishedAt, null);
});

test("blog and service create, edit, activate, and delete operations persist changes", async () => {
  const blogId = "blog-id";
  const serviceId = "service-id";
  const savedBlog = {
    _id: blogId,
    title: "Old Blog",
    description: "Old description",
    content: "Old content",
    author: "Author",
    category: "Market",
    tags: [],
    status: "draft",
    async save() {},
  };
  const savedService = {
    _id: serviceId,
    title: "Old Service",
    description: "Old service description",
    displayOrder: 1,
    isActive: false,
    async save() {},
  };
  let createdBlog;
  let createdService;
  Blog.create = async (payload) => {
    createdBlog = payload;
    return { _id: blogId, ...payload };
  };
  Service.create = async (payload) => {
    createdService = payload;
    return { _id: serviceId, ...payload };
  };
  Blog.findById = async () => savedBlog;
  Service.findById = async () => savedService;
  Blog.findByIdAndDelete = async () => savedBlog;
  Service.findByIdAndDelete = async () => savedService;
  Blog.findByIdAndUpdate = async (id, update) => ({ _id: id, ...update });
  Service.findByIdAndUpdate = async (id, update) => ({ _id: id, ...update });

  const blogCreateResponse = makeResponse();
  await controller.createBlog(
    {
      body: {
        title: "New Blog",
        description: "New description",
        content: "New content",
        author: "Editor",
        category: "Market",
        tags: "homes, buyers",
        status: "draft",
      },
    },
    blogCreateResponse,
    (error) => { throw error; }
  );
  assert.equal(blogCreateResponse.statusCode, 201);
  assert.equal(createdBlog.slug, "new-blog");
  assert.deepEqual(createdBlog.tags, ["homes", "buyers"]);

  const blogUpdateResponse = makeResponse();
  await controller.updateBlog(
    {
      params: { id: blogId },
      body: { title: "Edited Blog", description: "Edited description" },
    },
    blogUpdateResponse,
    (error) => { throw error; }
  );
  assert.equal(savedBlog.title, "Edited Blog");
  assert.equal(savedBlog.slug, "edited-blog");

  const serviceCreateResponse = makeResponse();
  await controller.createService(
    {
      body: {
        title: "New Service",
        description: "New service description",
        displayOrder: "4",
      },
    },
    serviceCreateResponse,
    (error) => { throw error; }
  );
  assert.equal(serviceCreateResponse.statusCode, 201);
  assert.equal(createdService.displayOrder, 4);

  const serviceUpdateResponse = makeResponse();
  await controller.updateService(
    {
      params: { id: serviceId },
      body: { title: "Edited Service", displayOrder: "2" },
    },
    serviceUpdateResponse,
    (error) => { throw error; }
  );
  assert.equal(savedService.title, "Edited Service");
  assert.equal(savedService.displayOrder, 2);

  const activationResponse = makeResponse();
  await controller.updateServiceStatus(
    { params: { id: serviceId }, body: { isActive: true } },
    activationResponse,
    (error) => { throw error; }
  );
  assert.equal(activationResponse.body.service.isActive, true);

  const blogDeleteResponse = makeResponse();
  await controller.deleteBlog(
    { params: { id: blogId } },
    blogDeleteResponse,
    (error) => { throw error; }
  );
  const serviceDeleteResponse = makeResponse();
  await controller.deleteService(
    { params: { id: serviceId } },
    serviceDeleteResponse,
    (error) => { throw error; }
  );
  assert.equal(blogDeleteResponse.body.success, true);
  assert.equal(serviceDeleteResponse.body.success, true);
});

test("only super admins are allowed through content-management routes", () => {
  const route = adminRoutes.stack.find(
    (layer) => layer.route?.path === "/blogs" && layer.route.methods.get
  );
  assert.ok(route);
  assert.equal(route.route.stack[0].handle, superAdminOnly);

  const authorize = (role) => {
    const response = makeResponse();
    let passed = false;
    superAdminOnly({ user: { role } }, response, () => { passed = true; });
    return { passed, response };
  };
  assert.equal(authorize("admin").response.statusCode, 403);
  assert.equal(authorize("super_admin").passed, true);
});
