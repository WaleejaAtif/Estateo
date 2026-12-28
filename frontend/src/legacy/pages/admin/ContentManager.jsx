import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import adminService from "../../services/adminService";

const EMPTY_BLOG = {
  title: "",
  description: "",
  content: "",
  author: "",
  category: "",
  tags: "",
  status: "draft",
};

const EMPTY_SERVICE = {
  title: "",
  description: "",
  displayOrder: "0",
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

export default function ContentManager({ type }) {
  const isBlog = type === "blog";
  const title = isBlog ? "Blog Management" : "Services Management";
  const plural = isBlog ? "blogs" : "services";
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(isBlog ? EMPTY_BLOG : EMPTY_SERVICE);
  const [editing, setEditing] = useState(null);
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = isBlog
        ? await adminService.getBlogs()
        : await adminService.getServices();
      const data = isBlog ? response?.blogs : response?.services;
      if (!response?.success || !Array.isArray(data)) {
        throw new Error(response?.message || `Unable to load ${plural}.`);
      }
      setRecords(data);
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          `Unable to load ${plural}.`
      );
    } finally {
      setLoading(false);
    }
  }, [isBlog, plural]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadRecords();
    });
    return () => {
      active = false;
    };
  }, [loadRecords]);

  const resetForm = () => {
    setEditing(null);
    setForm(isBlog ? EMPTY_BLOG : EMPTY_SERVICE);
    setImage(null);
  };

  const editRecord = (record) => {
    setEditing(record);
    setImage(null);
    setForm(
      isBlog
        ? {
            title: record.title || "",
            description: record.description || "",
            content: record.content || "",
            author: record.author || "",
            category: record.category || "",
            tags: (record.tags || []).join(", "),
            status: record.status || "draft",
          }
        : {
            title: record.title || "",
            description: record.description || "",
            displayOrder: String(record.displayOrder ?? 0),
          }
    );
    setError("");
    setMessage("");
  };

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        payload.append(key, value);
      });
      const statusOverride = event.nativeEvent.submitter?.value;
      if (isBlog && statusOverride) payload.set("status", statusOverride);
      if (image) payload.append("image", image);
      const response = editing
        ? isBlog
          ? await adminService.updateBlog(editing._id, payload)
          : await adminService.updateService(editing._id, payload)
        : isBlog
          ? await adminService.createBlog(payload)
          : await adminService.createService(payload);
      if (!response?.success) {
        throw new Error(response?.message || `Unable to save ${isBlog ? "blog" : "service"}.`);
      }
      setMessage(response.warning || response.message || `${isBlog ? "Blog" : "Service"} saved.`);
      resetForm();
      await loadRecords();
    } catch (saveError) {
      setError(
        saveError?.data?.message ||
          saveError?.message ||
          `Unable to save ${isBlog ? "blog" : "service"}.`
      );
    } finally {
      setSaving(false);
    }
  };

  const updateState = async (record) => {
    setError("");
    setMessage("");
    try {
      const response = isBlog
        ? await adminService.updateBlogStatus(
            record._id,
            record.status === "published" ? "draft" : "published"
          )
        : await adminService.updateServiceStatus(record._id, !record.isActive);
      if (!response?.success) {
        throw new Error(response?.message || `Unable to update ${isBlog ? "blog" : "service"} status.`);
      }
      setMessage(
        isBlog
          ? response.blog.status === "published"
            ? "Blog published."
            : "Blog saved as a draft."
          : response.service.isActive
            ? "Service activated."
            : "Service deactivated."
      );
      await loadRecords();
    } catch (stateError) {
      setError(
        stateError?.data?.message ||
          stateError?.message ||
          `Unable to update ${isBlog ? "blog" : "service"} status.`
      );
    }
  };

  const removeRecord = async (record) => {
    if (!window.confirm(`Delete "${record.title}"? This cannot be undone.`)) return;
    setError("");
    setMessage("");
    try {
      const response = isBlog
        ? await adminService.deleteBlog(record._id)
        : await adminService.deleteService(record._id);
      if (!response?.success) {
        throw new Error(response?.message || `Unable to delete ${isBlog ? "blog" : "service"}.`);
      }
      setMessage(response.warning || response.message || "Deleted.");
      if (editing?._id === record._id) resetForm();
      await loadRecords();
    } catch (deleteError) {
      setError(
        deleteError?.data?.message ||
          deleteError?.message ||
          `Unable to delete ${isBlog ? "blog" : "service"}.`
      );
    }
  };

  const columns = [
    {
      key: "title",
      label: isBlog ? "Blog" : "Service",
      render: (record) => (
        <div>
          <div className="tn-admin-cell-title">{record.title}</div>
          <div className="tn-admin-cell-sub">
            {isBlog
              ? `${record.category || "Uncategorized"} · Updated ${formatDate(record.updatedAt)}`
              : `Display order ${record.displayOrder ?? 0}`}
          </div>
        </div>
      ),
    },
    {
      key: "state",
      label: "Status",
      render: (record) => (
        <span className="tn-admin-role-pill">
          {isBlog ? record.status : record.isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (record) => (
        <div className="tn-admin-row-actions">
          <Button variant="outline" size="sm" onClick={() => editRecord(record)}>
            Edit
          </Button>
          <Button variant="secondary" size="sm" onClick={() => updateState(record)}>
            {isBlog
              ? record.status === "published"
                ? "Unpublish"
                : "Publish"
              : record.isActive
                ? "Deactivate"
                : "Activate"}
          </Button>
          <Button variant="danger" size="sm" onClick={() => removeRecord(record)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Super Admin Control Panel"
        title={title}
        subtitle={`Create, update, and control the ${plural} shown on the public website.`}
      />

      {error && <div className="tn-form-alert tn-form-alert--error" role="alert">{error}</div>}
      {message && <div className="tn-form-alert tn-form-alert--success" role="status">{message}</div>}

      <section className="tn-admin-panel">
        <div className="tn-admin-panel-header">
          <h2>{editing ? `Edit ${isBlog ? "Blog" : "Service"}` : `Add ${isBlog ? "Blog" : "Service"}`}</h2>
          {editing && (
            <Button variant="outline" size="sm" onClick={resetForm}>
              Cancel Edit
            </Button>
          )}
        </div>
        <form className="tn-content-editor" onSubmit={(event) => save(event)}>
          <Input
            label="Title"
            name="title"
            value={form.title}
            onChange={updateField}
            required
            maxLength={180}
          />
          <label className="tn-content-field tn-content-field--wide">
            <span className="tn-label">Description</span>
            <textarea
              className="tn-input tn-content-textarea"
              name="description"
              value={form.description}
              onChange={updateField}
              required
              rows={3}
              maxLength={isBlog ? 500 : 1000}
            />
          </label>

          {isBlog ? (
            <>
              <Input
                label="Author"
                name="author"
                value={form.author}
                onChange={updateField}
                required
                maxLength={120}
              />
              <Input
                label="Category"
                name="category"
                value={form.category}
                onChange={updateField}
                required
                maxLength={100}
              />
              <Input
                label="Tags (comma separated)"
                name="tags"
                value={form.tags}
                onChange={updateField}
                placeholder="Property, Islamabad, Market"
              />
              <label className="tn-content-field">
                <span className="tn-label">Content</span>
                <textarea
                  className="tn-input tn-content-textarea"
                  name="content"
                  value={form.content}
                  onChange={updateField}
                  required
                  rows={10}
                />
              </label>
            </>
          ) : (
            <Input
              label="Display order"
              name="displayOrder"
              type="number"
              min="0"
              step="1"
              value={form.displayOrder}
              onChange={updateField}
              required
            />
          )}

          <label className="tn-content-field">
            <span className="tn-label">{isBlog ? "Cover image" : "Service image / icon"}</span>
            <input
              className="tn-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => setImage(event.target.files?.[0] || null)}
            />
          </label>
          {(editing?.coverImage || editing?.image) && !image && (
            <img
              className="tn-content-image-preview"
              src={isBlog ? editing.coverImage : editing.image}
              alt={`${editing.title} preview`}
            />
          )}

          <div className="tn-admin-row-actions">
            {isBlog ? (
              <>
                <Button
                  type="submit"
                  variant="outline"
                  value="draft"
                  loading={saving}
                >
                  Save Draft
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  value="published"
                  loading={saving}
                >
                  {editing?.status === "published" ? "Save & Publish" : "Publish"}
                </Button>
              </>
            ) : (
              <Button type="submit" loading={saving}>
                {editing ? "Save Changes" : "Add Service"}
              </Button>
            )}
          </div>
        </form>
      </section>

      <section className="tn-admin-panel">
        <h2>All {plural[0].toUpperCase() + plural.slice(1)}</h2>
        {loading ? (
          <Loader text={`Loading ${plural}...`} />
        ) : (
          <DataTable
            columns={columns}
            data={records}
            emptyTitle={`No ${plural} yet`}
            emptyDescription={`Add a ${isBlog ? "blog" : "service"} to manage public website content.`}
          />
        )}
      </section>
    </div>
  );
}
