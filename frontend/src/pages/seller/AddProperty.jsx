import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import PropertyForm from "../../components/forms/PropertyForm";
import Button from "../../components/common/Button";
import propertyService from "../../services/propertyService";

export default function AddProperty() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleCreateProperty = async (payload, status) => {
    setSubmitting(true);
    setErrorMsg("");

    try {
      const formData = new FormData();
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
        JSON.stringify({
          value: payload.area,
          unit: payload.areaUnit,
        })
      );
      formData.append(
        "propertyFeatures",
        JSON.stringify(payload.propertyFeatures)
      );
      if (payload.rentalDetails) {
        formData.append("rentalDetails", JSON.stringify(payload.rentalDetails));
        formData.append(
          "rentalPreferences",
          JSON.stringify(payload.rentalPreferences)
        );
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
        ? ` Verification upload failed for ${failedDocuments.length} file(s); you can retry them from Edit Property.`
        : "";

      navigate("/seller/properties", {
        replace: true,
        state: { successMessage: `${response.message}${documentWarning}` },
      });
    } catch (error) {
      setErrorMsg(
        error?.data?.message ||
          error?.message ||
          "Unable to submit property. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="tn-seller-page">
      <DashboardHeader
        breadcrumb="Seller & Agent Portal"
        title="Add New Property"
        subtitle="Create a property listing with pricing, specifications, highlights, and imagery."
        actions={
          <Link to="/seller/properties">
            <Button variant="ghost" size="md">
              ← Back to My Properties
            </Button>
          </Link>
        }
      />

      <div className="tn-seller-panel tn-seller-form-card">
        <PropertyForm
          onSubmit={handleCreateProperty}
          loading={submitting}
          serverError={errorMsg}
          submitLabel="Submit for Approval"
          showSaveDraft
        />
      </div>
    </div>
  );
}