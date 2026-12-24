import { useRef, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Button from "../../components/common/Button";
import api from "../../services/api";

const ACCEPT = ".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel";

const previewImport = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return api.post("/admin/properties/import/preview", formData);
};

const runImport = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return api.post("/admin/properties/import", formData);
};

export default function ImportProperties() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0] || null;
    setFile(selected);
    setPreview(null);
    setResult(null);
    setError("");
  };

  const handlePreview = async () => {
    if (!file) {
      setError("Please choose an Excel file first.");
      return;
    }
    setLoadingPreview(true);
    setError("");
    setResult(null);
    try {
      const response = await previewImport(file);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to preview file.");
      }
      setPreview(response);
    } catch (previewError) {
      setError(previewError?.data?.message || previewError?.message || "Unable to preview file.");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleImport = async () => {
    if (!file || !preview) return;
    setImporting(true);
    setError("");
    try {
      const response = await runImport(file);
      if (!response?.success) {
        throw new Error(response?.message || "Import failed.");
      }
      setResult(response);
      setPreview(null);
    } catch (importError) {
      setError(importError?.data?.message || importError?.message || "Import failed.");
    } finally {
      setImporting(false);
    }
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const previewColumns = [
    { key: "rowNumber", label: "Row" },
    {
      key: "summary",
      label: "Property",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{row.summary?.title || "—"}</div>
          <div className="tn-admin-cell-sub">
            {row.summary?.type} • {row.summary?.listing} • {row.summary?.city}
          </div>
        </div>
      ),
    },
    {
      key: "price",
      label: "Price",
      render: (row) => (row.summary?.price != null ? row.summary.price.toLocaleString() : "—"),
    },
    {
      key: "seller",
      label: "Seller",
      render: (row) => row.summary?.seller || "—",
    },
    {
      key: "status",
      label: "Status",
      render: (row) =>
        row.valid ? (
          <StatusBadge status="Valid" variant="success" />
        ) : row.duplicate ? (
          <StatusBadge status="Duplicate" variant="warning" />
        ) : (
          <StatusBadge status="Invalid" variant="danger" />
        ),
    },
    {
      key: "errors",
      label: "Issues",
      render: (row) =>
        row.errors?.length ? (
          <span className="tn-admin-cell-sub">{row.errors.join(" ")}</span>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Import Properties (Excel)"
        subtitle="Upload an .xlsx file, preview the records, then import valid properties as pending approvals."
      />

      <div className="tn-filters-panel" style={{ marginBottom: 20 }}>
        <div className="tn-form-field">
          <label className="tn-label" htmlFor="import-file">
            Excel File (.xlsx / .xls)
          </label>
          <input
            id="import-file"
            ref={fileInputRef}
            type="file"
            accept={ACCEPT}
            onChange={handleFileChange}
            className="tn-input"
          />
          <span className="tn-field-helper">
            Required columns: Title, Description, Property Type, Listing Type (sale/rent), Price, City, Area, Address, Area Value, Area Unit. Optional: Seller Email, Bedrooms, Bathrooms, etc.
          </span>
        </div>
        <div className="tn-form-actions">
          <Button variant="secondary" onClick={handlePreview} loading={loadingPreview} disabled={!file || importing}>
            Preview File
          </Button>
          <Button variant="primary" onClick={handleImport} loading={importing} disabled={!preview || importing}>
            Import {preview ? `${preview.validCount} Valid Rows` : ""}
          </Button>
          <Button variant="outline" onClick={reset} disabled={importing || loadingPreview}>
            Reset
          </Button>
        </div>
      </div>

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}

      {preview && (
        <>
          <div className="tn-form-alert tn-form-alert--success" role="status">
            {preview.totalRows} rows found — {preview.validCount} valid, {preview.errorCount} with errors
            {preview.duplicateCount ? `, ${preview.duplicateCount} duplicates` : ""}.
            {preview.missingFields?.length ? ` Missing data in: ${preview.missingFields.join(", ")}.` : ""}
          </div>
          <DataTable
            columns={previewColumns}
            data={preview.rows}
            emptyTitle="No Rows"
            emptyDescription="The file appears to be empty."
          />
        </>
      )}

      {result && (
        <div className="tn-form-alert tn-form-alert--success" role="status">
          Import complete: {result.imported} imported, {result.failed} skipped out of {result.totalRows} rows.
          All imported properties are pending admin approval.
        </div>
      )}
    </div>
  );
}
