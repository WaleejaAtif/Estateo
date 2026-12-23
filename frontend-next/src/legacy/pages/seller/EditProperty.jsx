import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import PropertyForm from "../../components/forms/PropertyForm";
import Button from "../../components/common/Button";
import Loader from "../../components/common/Loader";
import propertyService from "../../services/propertyService";

export default function EditProperty() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [property, setProperty] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadProperty = async () => {
      setLoading(true);
      setErrorMsg("");

      try {
        const response = await propertyService.getMyProperties();
        if (!response?.success) {
          throw new Error(response?.message || "Failed to load property.");
        }

        const foundProperty = response.properties?.find(
          (item) => String(item._id) === id
        );
        if (!foundProperty) {
          throw new Error("Property not found in your listings.");
        }

        if (!cancelled) setProperty(foundProperty);
      } catch (error) {
        if (!cancelled) {
          setErrorMsg(
            error?.data?.message ||
              error?.message ||
              "Unable to load property."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadProperty();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleUpdateProperty = async (payload) => {
    setSaving(true);
    setErrorMsg("");

    try {
      const formData = new FormData();
      formData.append("title", payload.title);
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

      const response = await propertyService.update(id, formData);

      if (!response?.success) {
        throw new Error(response?.message || "Property update failed.");
      }

      const failedDocuments = await propertyService.uploadVerificationDocuments(
        id,
        payload.verificationDocuments
      );
      const documentWarning = failedDocuments.length
        ? ` Verification upload failed for ${failedDocuments.length} file(s); you can retry them here.`
        : "";

      navigate("/seller/properties", {
        replace: true,
        state: { successMessage: `${response.message}${documentWarning}` },
      });
    } catch (error) {
      setErrorMsg(
        error?.data?.message ||
          error?.message ||
          "Unable to update property. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const initialValues = property
    ? {
        ...property,
        purpose: property.listingType,
        area: property.area?.value ?? "",
        areaUnit: property.area?.unit || "marla",
        amenities: property.amenities || [],
      }
    : undefined;

  return (
    <div className="tn-seller-page">
      <DashboardHeader
        breadcrumb="Seller & Agent Portal"
        title={`Edit Property${property ? ` · ${property.title}` : ""}`}
        subtitle="Update listing details, pricing, features, or gallery links."
        actions={
          <Link to="/seller/properties">
            <Button variant="ghost" size="md">
              ← Back to My Properties
            </Button>
          </Link>
        }
      />

      {errorMsg && !property && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {errorMsg}
        </div>
      )}

      <div className="tn-seller-panel tn-seller-form-card">
        {loading ? (
          <Loader text="Loading property..." />
        ) : (
          property && (
            <>
              <PropertyForm
                initialValues={initialValues}
                onSubmit={handleUpdateProperty}
                loading={saving}
                serverError={errorMsg}
                submitLabel="Save Changes"
                showImageUpload
                requireImages={false}
                existingImages={property.images || []}
                existingDocuments={property.verificationDocuments || []}
              />
            </>
          )
        )}
      </div>
    </div>
  );
}