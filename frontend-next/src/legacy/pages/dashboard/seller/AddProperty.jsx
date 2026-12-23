import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import PropertyForm from "../../components/forms/PropertyForm";
import Button from "../../components/common/Button";
import api from "../../services/api";

export default function AddProperty() {
  const navigate = useNavigate();

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleCreateProperty = async (payload) => {
    setSubmitting(true);
    setErrorMsg("");

    try {
      const locationParts = payload.location
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);

      const propertyArea = locationParts[0];
      const city = locationParts.slice(1).join(", ");

      if (!city) {
        throw new Error("Enter location in Area, City format.");
      }

      const formData = new FormData();

      formData.append("title", payload.title);
      formData.append("description", payload.description);
      formData.append("propertyType", payload.propertyType);
      formData.append("listingType", payload.listingType);
      formData.append("price", String(payload.price));
      formData.append("bedrooms", String(payload.bedrooms));
      formData.append("bathrooms", String(payload.bathrooms));

      formData.append(
        "location",
        JSON.stringify({
          city,
          area: propertyArea,
          address: payload.address || `${propertyArea}, ${city}`,
        })
      );

      formData.append(
        "area",
        JSON.stringify({
          value: payload.area,
          unit: payload.areaUnit,
        })
      );

      formData.append("amenities", JSON.stringify(payload.amenities));

      payload.images.forEach((file) => {
        formData.append("images", file);
      });

      // Content-Type yahan manually set NAHI karna (browser boundary khud lagata hai)
      const res = await api.post("/properties", formData);
      const data = res?.success !== undefined ? res : res?.data;

      console.log("PROPERTY API RESPONSE:", data);

      if (!data?.success) {
        throw new Error(data?.message || "Property submission failed.");
      }

      navigate("/seller/properties", {
        replace: true,
        state: {
          successMessage:
            "Property submitted successfully. Waiting for admin approval.",
        },
      });
    } catch (error) {
  console.error("ADD PROPERTY ERROR:", error);

  setErrorMsg(
    error?.data?.message ||
    error?.message ||
    "Unable to submit property. Please try again."
  );

  window.scrollTo({ top: 0, behavior: "smooth" });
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
              Back to Properties
            </Button>
          </Link>
        }
      />

      <PropertyForm
        onSubmit={handleCreateProperty}
        loading={submitting}
        serverError={errorMsg}
        submitLabel={submitting ? "Submitting..." : "Publish Property"}
      />
    </div>
  );
}