import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import PropertyForm from "../../components/forms/PropertyForm";
import Button from "../../components/common/Button";
import Select from "../../components/common/Select";
import Loader from "../../components/common/Loader";
import propertyService from "../../services/propertyService";
import adminService from "../../services/adminService";

export default function AdminAddProperty() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [loadingSellers, setLoadingSellers] = useState(true);
  const [sellers, setSellers] = useState([]);
  const [sellerId, setSellerId] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    const loadSellers = async () => {
      setLoadingSellers(true);
      try {
        const response = await adminService.getUsers({ role: "seller", limit: 100 });
        if (!response?.success) {
          throw new Error(response?.message || "Unable to load sellers.");
        }
        if (!cancelled) {
          setSellers(
            (response.users || []).filter((user) => user.accountStatus !== "suspended")
          );
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMsg(error?.data?.message || error?.message || "Unable to load sellers.");
        }
      } finally {
        if (!cancelled) setLoadingSellers(false);
      }
    };
    loadSellers();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreateProperty = async (payload, status) => {
    if (!sellerId) {
      setErrorMsg("Select the seller who owns this property.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    try {
      const formData = new FormData();
      formData.append("sellerId", sellerId);
      formData.append("title", payload.title);
      formData.append("status", status);
      formData.append("description", payload.description);
      formData.append("propertyType", payload.propertyType);
      formData.append("listingType", payload.listingType);
      formData.append("condition", payload.condition);
      formData.append("price", String(payload.price));
      formData.append("bedrooms", String(payload.bedrooms));
      formData.append("bathrooms", String(payload.bathrooms));
      formData.append("location", JSON.stringify(payload.location));
      formData.append(
        "area",
        JSON.stringify({ value: payload.area, unit: payload.areaUnit })
      );
      formData.append("propertyFeatures", JSON.stringify(payload.propertyFeatures));
      if (payload.rentalDetails) {
        formData.append("rentalDetails", JSON.stringify(payload.rentalDetails));
        formData.append("rentalPreferences", JSON.stringify(payload.rentalPreferences));
      }
      formData.append("contactDetails", JSON.stringify(payload.contactDetails));
      formData.append("videoUrl", payload.videoUrl);
      formData.append("amenities", JSON.stringify(payload.amenities));
      payload.images.forEach((image) => formData.append("images", image));

      const response = await propertyService.create(formData);
      if (!response?.success) {
        throw new Error(response?.message || "Property submission failed.");
      }

      const failedDocuments = await propertyService.uploadVerificationDocuments(
        response.property._id,
        payload.verificationDocuments
      );
      const documentWarning = failedDocuments.length
        ? ` Verification upload failed for ${failedDocuments.length} file(s).`
        : "";

      navigate("/admin/properties", {
        replace: true,
        state: { successMessage: `${response.message}${documentWarning}` },
      });
    } catch (error) {
      setErrorMsg(error?.data?.message || error?.message || "Unable to submit property.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="tn-seller-page">
      <DashboardHeader
        breadcrumb="Super Admin Control Panel"
        title="Add Property"
        subtitle="Create a listing on behalf of an active seller."
        actions={
          <Link to="/admin/properties">
            <Button variant="ghost" size="md">
              ← Back to Properties
            </Button>
          </Link>
        }
      />

      <div className="tn-seller-panel tn-seller-form-card">
        {loadingSellers ? (
          <Loader text="Loading sellers..." />
        ) : (
          <>
            <div className="tn-form" style={{ marginBottom: "1rem" }}>
              <Select
                label="Property Owner (Seller)"
                name="sellerId"
                placeholder="Select seller"
                options={sellers.map((seller) => ({
                  value: seller._id,
                  label: `${seller.name} — ${seller.email}`,
                }))}
                value={sellerId}
                onChange={(event) => setSellerId(event.target.value)}
                required
              />
            </div>
            <PropertyForm
              onSubmit={handleCreateProperty}
              loading={submitting}
              serverError={errorMsg}
              submitLabel="Submit for Approval"
              showSaveDraft
            />
          </>
        )}
      </div>
    </div>
  );
}
