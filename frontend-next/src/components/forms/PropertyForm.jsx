
import { useState } from "react";
import Input from "../common/Input";
import DatePicker from "../common/DatePicker";
import Select from "../common/Select";
import Button from "../common/Button";
import { API_BASE_URL } from "../../services/api";

const PROPERTY_TYPE_OPTIONS = [
  { value: "house", label: "House" },
  { value: "apartment", label: "Apartment / Penthouse" },
  { value: "villa", label: "Luxury Villa" },
  { value: "commercial", label: "Commercial Space" },
  { value: "plot", label: "Investment Plot" },
  { value: "farmhouse", label: "Farmhouse" },
];

const PURPOSE_OPTIONS = [
  { value: "sale", label: "For Sale" },
  { value: "rent", label: "For Rent" },
];

const AREA_UNIT_OPTIONS = [
  { value: "marla", label: "Marla" },
  { value: "kanal", label: "Kanal" },
  { value: "sqft", label: "Sq. Ft." },
  { value: "sqm", label: "Sq. M." },
];

const CONDITION_OPTIONS = [
  { value: "new", label: "New" },
  { value: "excellent", label: "Excellent" },
  { value: "good", label: "Good" },
  { value: "fair", label: "Fair" },
  { value: "needs_renovation", label: "Needs renovation" },
];

const YES_NO_OPTIONS = [
  { value: "true", label: "Yes" },
  { value: "false", label: "No" },
];

const FURNISHING_OPTIONS = [
  { value: "furnished", label: "Furnished" },
  { value: "unfurnished", label: "Unfurnished" },
];

const TENANT_OPTIONS = [
  { value: "family", label: "Family" },
  { value: "bachelor", label: "Bachelor" },
  { value: "any", label: "Any" },
];

const OCCUPANCY_OPTIONS = [
  { value: "vacant", label: "Vacant" },
  { value: "occupied", label: "Occupied" },
];

const DOCUMENT_FIELDS = [
  { name: "cnicFront", label: "Seller CNIC (Front)" },
  { name: "cnicBack", label: "Seller CNIC (Back)" },
  { name: "registryFard", label: "Registry / Fard (if applicable)" },
  {
    name: "allotmentTransferLetter",
    label: "Allotment / Transfer Letter (if applicable)",
  },
  {
    name: "ownershipRentalAuthorization",
    label: "Ownership / Rental Authorization (if applicable)",
  },
];

const asSelectBoolean = (value) => (value ? "true" : "false");

export default function PropertyForm({
  initialValues = {},
  onSubmit,
  loading = false,
  serverError = "",
  submitLabel = "Publish Property",
  showImageUpload = true,
  requireImages = true,
  existingImages = [],
  existingDocuments = [],
  showSaveDraft = false,
}) {
  const [formData, setFormData] = useState({
    title: initialValues.title || "",
    propertyType: initialValues.propertyType || "villa",
    purpose: initialValues.purpose || initialValues.listingType || "sale",
    condition: initialValues.condition || "good",
    price: initialValues.price ?? "",
    city: initialValues.location?.city || "",
    areaName: initialValues.location?.area || "",
    sectorBlock: initialValues.location?.sectorBlock || "",
    address: initialValues.location?.address || initialValues.address || "",
    googleMapsUrl: initialValues.location?.googleMapsUrl || "",
    area: initialValues.area ?? "",
    areaUnit: initialValues.areaUnit || "marla",
    bedrooms: initialValues.bedrooms ?? "",
    bathrooms: initialValues.bathrooms ?? "",
    kitchens: initialValues.propertyFeatures?.kitchens ?? 0,
    furnishing: initialValues.propertyFeatures?.furnishing || "unfurnished",
    parking: asSelectBoolean(initialValues.propertyFeatures?.parking),
    balcony: asSelectBoolean(initialValues.propertyFeatures?.balcony),
    garden: asSelectBoolean(initialValues.propertyFeatures?.garden),
    electricity: asSelectBoolean(
      initialValues.propertyFeatures?.utilities?.electricity
    ),
    gas: asSelectBoolean(initialValues.propertyFeatures?.utilities?.gas),
    water: asSelectBoolean(initialValues.propertyFeatures?.utilities?.water),
    securityDeposit: initialValues.rentalDetails?.securityDeposit ?? "",
    advanceRent: initialValues.rentalDetails?.advanceRent ?? "",
    maintenanceCharges:
      initialValues.rentalDetails?.maintenanceCharges ?? "",
    rentNegotiable: asSelectBoolean(
      initialValues.rentalDetails?.rentNegotiable
    ),
    availableFrom: initialValues.rentalDetails?.availableFrom
      ? String(initialValues.rentalDetails.availableFrom).slice(0, 10)
      : "",
    tenantPreference:
      initialValues.rentalPreferences?.tenantPreference || "any",
    petsAllowed: asSelectBoolean(
      initialValues.rentalPreferences?.petsAllowed
    ),
    occupancyStatus:
      initialValues.rentalPreferences?.occupancyStatus || "vacant",
    contactName: initialValues.contactDetails?.name || "",
    contactPhone: initialValues.contactDetails?.phone || "",
    visitAvailability:
      initialValues.contactDetails?.visitAvailability || "",
    videoUrl: initialValues.videoUrl || "",
    description: initialValues.description || "",
    amenitiesText: Array.isArray(initialValues.amenities)
      ? initialValues.amenities.join(", ")
      : "",
    images: [],
  });

  const [verificationDocuments, setVerificationDocuments] = useState({});
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setErrors((prev) => ({
      ...prev,
      [name]: "",
    }));
  };

  const handleImages = (e) => {
    const selectedFiles = Array.from(e.target.files || []);

    setFormData((prev) => ({
      ...prev,
      images: selectedFiles,
    }));

    setErrors((prev) => ({
      ...prev,
      images: "",
    }));
  };

  const handleDocumentChange = (e) => {
    const { name, files } = e.target;
    setVerificationDocuments((previous) => ({
      ...previous,
      [name]: files?.[0] || null,
    }));
    setErrors((previous) => ({ ...previous, [name]: "" }));
  };

  const validate = (status) => {
    const nextErrors = {};

    if (formData.title.trim().length < 5) {
      nextErrors.title = "Title must contain at least 5 characters.";
    }

    if (formData.description.trim().length < 20) {
      nextErrors.description = "Description must contain at least 20 characters.";
    }

    if (!formData.city.trim()) {
      nextErrors.city = "City is required.";
    }

    if (!formData.areaName.trim()) {
      nextErrors.areaName = "Area / society is required.";
    }

    if (!formData.address.trim()) {
      nextErrors.address = "Complete property address is required.";
    }

    if (!formData.price || Number(formData.price) <= 0) {
      nextErrors.price =
        formData.purpose === "rent"
          ? "Enter a valid monthly rent."
          : "Enter a valid property price.";
    }

    if (!formData.area || Number(formData.area) <= 0) {
      nextErrors.area = "Enter a valid property area.";
    }

    if (!formData.contactName.trim() || formData.contactName.trim().length < 2) {
      nextErrors.contactName = "Contact person name is required.";
    }

    if (!/^[+\d][\d\s()-]{6,23}$/.test(formData.contactPhone.trim())) {
      nextErrors.contactPhone = "Enter a valid phone / WhatsApp number.";
    }

    ["googleMapsUrl", "videoUrl"].forEach((field) => {
      const value = formData[field].trim();
      if (value) {
        try {
          const parsed = new URL(value);
          if (!["http:", "https:"].includes(parsed.protocol)) {
            nextErrors[field] = "Enter a valid http or https link.";
          }
        } catch {
          nextErrors[field] = "Enter a valid http or https link.";
        }
      }
    });

    if (formData.purpose === "rent") {
      ["securityDeposit", "advanceRent", "maintenanceCharges"].forEach(
        (field) => {
          if (
            formData[field] === "" ||
            !Number.isFinite(Number(formData[field])) ||
            Number(formData[field]) < 0
          ) {
            nextErrors[field] = "Enter an amount of 0 or more.";
          }
        }
      );
      if (!formData.availableFrom) {
        nextErrors.availableFrom = "Available-from date is required.";
      }
    }

    if (showImageUpload) {
      if (requireImages && formData.images.length < 1) {
        nextErrors.images = "Please select at least one property image.";
      }

      if (formData.images.length > 10) {
        nextErrors.images = "You can upload a maximum of 10 images.";
      }

      const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

      formData.images.forEach((file) => {
        if (!allowedTypes.includes(file.type)) {
          nextErrors.images = "Only JPG, PNG and WEBP images are allowed.";
        }

        if (file.size > 5 * 1024 * 1024) {
          nextErrors.images = "Each image must be 5 MB or smaller.";
        }
      });
    }

    Object.entries(verificationDocuments).forEach(([field, file]) => {
      if (!file) return;
      if (
        !["application/pdf", "image/jpeg", "image/png"].includes(file.type)
      ) {
        nextErrors[field] = "Choose a PDF, JPG, or PNG document.";
      } else if (file.size > 4 * 1024 * 1024) {
        nextErrors[field] = "Each private document must be 4 MB or smaller.";
      }
    });

    if (status === "pending" && !formData.condition) {
      nextErrors.condition = "Property condition is required.";
    }

    return nextErrors;
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const status =
      e.nativeEvent.submitter?.value === "draft" ? "draft" : "pending";
    const validationErrors = validate(status);

    if (Object.keys(validationErrors).length) {
      setErrors(validationErrors);
      return;
    }

    const amenities = formData.amenitiesText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    onSubmit?.({
      title: formData.title.trim(),
      propertyType: formData.propertyType,
      listingType: formData.purpose,
      price: Number(formData.price),
      condition: formData.condition,
      location: {
        city: formData.city.trim(),
        area: formData.areaName.trim(),
        sectorBlock: formData.sectorBlock.trim(),
        address: formData.address.trim(),
        googleMapsUrl: formData.googleMapsUrl.trim(),
      },
      area: Number(formData.area),
      areaUnit: formData.areaUnit,
      bedrooms: Number(formData.bedrooms || 0),
      bathrooms: Number(formData.bathrooms || 0),
      propertyFeatures: {
        kitchens: Number(formData.kitchens || 0),
        furnishing: formData.furnishing,
        parking: formData.parking === "true",
        balcony: formData.balcony === "true",
        garden: formData.garden === "true",
        utilities: {
          electricity: formData.electricity === "true",
          gas: formData.gas === "true",
          water: formData.water === "true",
        },
      },
      ...(formData.purpose === "rent"
        ? {
            rentalDetails: {
              securityDeposit: Number(formData.securityDeposit),
              advanceRent: Number(formData.advanceRent),
              maintenanceCharges: Number(formData.maintenanceCharges),
              rentNegotiable: formData.rentNegotiable === "true",
              availableFrom: formData.availableFrom,
            },
            rentalPreferences: {
              tenantPreference: formData.tenantPreference,
              petsAllowed: formData.petsAllowed === "true",
              occupancyStatus: formData.occupancyStatus,
            },
          }
        : {}),
      contactDetails: {
        name: formData.contactName.trim(),
        phone: formData.contactPhone.trim(),
        visitAvailability: formData.visitAvailability.trim(),
      },
      videoUrl: formData.videoUrl.trim(),
      description: formData.description.trim(),
      amenities,
      images: formData.images,
      verificationDocuments,
    }, status);
  };

  return (
    <form className="tn-form" onSubmit={handleSubmit} noValidate>
      {serverError && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {serverError}
        </div>
      )}

      <h3>Basic Details</h3>
      <Input
        label="Property Title"
        name="title"
        placeholder="e.g. Modern Signature Villa in E-11/3"
        value={formData.title}
        onChange={handleChange}
        error={errors.title}
        required
      />

      <div className="tn-form-grid-2">
        <Select
          label="Property Type"
          name="propertyType"
          options={PROPERTY_TYPE_OPTIONS}
          value={formData.propertyType}
          onChange={handleChange}
          required
        />

        <Select
          label="Listing Purpose"
          name="purpose"
          options={PURPOSE_OPTIONS}
          value={formData.purpose}
          onChange={handleChange}
          required
        />
      </div>

      <Select
        label="Property Condition"
        name="condition"
        options={CONDITION_OPTIONS}
        value={formData.condition}
        onChange={handleChange}
        error={errors.condition}
        required
      />

      <div className="tn-field">
        <label htmlFor="tn-prop-desc" className="tn-label">
          Property Description <span className="tn-required">*</span>
        </label>
        <textarea
          id="tn-prop-desc"
          name="description"
          rows={5}
          placeholder="Describe the property, layout, condition and surroundings..."
          value={formData.description}
          onChange={handleChange}
          className="tn-textarea"
        />
        {errors.description && (
          <span className="tn-field-error" role="alert">
            {errors.description}
          </span>
        )}
      </div>

      <div className="tn-form-grid-3">
        <Input
          label={formData.purpose === "rent" ? "Monthly Rent (PKR)" : "Price (PKR)"}
          type="number"
          name="price"
          min="1"
          placeholder={formData.purpose === "rent" ? "150000" : "45000000"}
          value={formData.price}
          onChange={handleChange}
          error={errors.price}
          required
        />

        <Input
          label="Area"
          type="number"
          name="area"
          min="0.01"
          placeholder="20"
          value={formData.area}
          onChange={handleChange}
          error={errors.area}
          required
        />

        <Select
          label="Area Unit"
          name="areaUnit"
          options={AREA_UNIT_OPTIONS}
          value={formData.areaUnit}
          onChange={handleChange}
        />
      </div>

      <h3>Location</h3>
      <div className="tn-form-grid-2">
        <Input
          label="City"
          name="city"
          placeholder="Islamabad"
          value={formData.city}
          onChange={handleChange}
          error={errors.city}
          required
        />
        <Input
          label="Area / Society"
          name="areaName"
          placeholder="DHA Phase 2"
          value={formData.areaName}
          onChange={handleChange}
          error={errors.areaName}
          required
        />
      </div>

      <div className="tn-form-grid-2">
        <Input
          label="Sector / Block"
          name="sectorBlock"
          placeholder="Sector E-11/3, Block A"
          value={formData.sectorBlock}
          onChange={handleChange}
        />
        <Input
          label="Complete Address"
          name="address"
          placeholder="Street 14, House 25"
          value={formData.address}
          onChange={handleChange}
          error={errors.address}
          required
        />
      </div>

      <Input
        label="Google Maps Location"
        type="url"
        name="googleMapsUrl"
        placeholder="https://maps.google.com/..."
        value={formData.googleMapsUrl}
        onChange={handleChange}
        error={errors.googleMapsUrl}
        helperText="Paste a Google Maps share link."
      />

      {formData.purpose === "rent" && (
        <>
          <h3>Rental Details</h3>
          <div className="tn-form-grid-2">
            <Input
              label="Security Deposit (PKR)"
              type="number"
              name="securityDeposit"
              min="0"
              value={formData.securityDeposit}
              onChange={handleChange}
              error={errors.securityDeposit}
              required
            />
            <Input
              label="Advance Rent (PKR)"
              type="number"
              name="advanceRent"
              min="0"
              value={formData.advanceRent}
              onChange={handleChange}
              error={errors.advanceRent}
              required
            />
            <Input
              label="Maintenance Charges (PKR / month)"
              type="number"
              name="maintenanceCharges"
              min="0"
              value={formData.maintenanceCharges}
              onChange={handleChange}
              error={errors.maintenanceCharges}
              required
            />
            <Select
              label="Rent Negotiable"
              name="rentNegotiable"
              options={YES_NO_OPTIONS}
              value={formData.rentNegotiable}
              onChange={handleChange}
              required
            />
            <DatePicker
              label="Available From"
              name="availableFrom"
              value={formData.availableFrom}
              onChange={handleChange}
              error={errors.availableFrom}
              required
            />
          </div>
        </>
      )}

      <h3>Property Features</h3>
      <div className="tn-form-grid-2">
        <Input
          label="Bedrooms"
          type="number"
          name="bedrooms"
          min="0"
          value={formData.bedrooms}
          onChange={handleChange}
        />

        <Input
          label="Bathrooms"
          type="number"
          name="bathrooms"
          min="0"
          value={formData.bathrooms}
          onChange={handleChange}
        />
        <Input
          label="Kitchens"
          type="number"
          name="kitchens"
          min="0"
          value={formData.kitchens}
          onChange={handleChange}
        />
        <Select
          label="Furnishing"
          name="furnishing"
          options={FURNISHING_OPTIONS}
          value={formData.furnishing}
          onChange={handleChange}
        />
        <Select
          label="Parking"
          name="parking"
          options={YES_NO_OPTIONS}
          value={formData.parking}
          onChange={handleChange}
        />
        <Select
          label="Balcony"
          name="balcony"
          options={YES_NO_OPTIONS}
          value={formData.balcony}
          onChange={handleChange}
        />
        <Select
          label="Garden"
          name="garden"
          options={YES_NO_OPTIONS}
          value={formData.garden}
          onChange={handleChange}
        />
      </div>

      <div className="tn-form-grid-3">
        <Select
          label="Electricity"
          name="electricity"
          options={YES_NO_OPTIONS}
          value={formData.electricity}
          onChange={handleChange}
        />
        <Select
          label="Gas"
          name="gas"
          options={YES_NO_OPTIONS}
          value={formData.gas}
          onChange={handleChange}
        />
        <Select
          label="Water"
          name="water"
          options={YES_NO_OPTIONS}
          value={formData.water}
          onChange={handleChange}
        />
      </div>

      {formData.purpose === "rent" && (
        <>
          <h3>Rental Preferences</h3>
          <div className="tn-form-grid-3">
            <Select
              label="Tenant Preference"
              name="tenantPreference"
              options={TENANT_OPTIONS}
              value={formData.tenantPreference}
              onChange={handleChange}
              required
            />
            <Select
              label="Pets Allowed"
              name="petsAllowed"
              options={YES_NO_OPTIONS}
              value={formData.petsAllowed}
              onChange={handleChange}
              required
            />
            <Select
              label="Property Status"
              name="occupancyStatus"
              options={OCCUPANCY_OPTIONS}
              value={formData.occupancyStatus}
              onChange={handleChange}
              required
            />
          </div>
        </>
      )}

      <Input
        label="Features & Amenities"
        name="amenitiesText"
        placeholder="Swimming Pool, Parking, Security"
        value={formData.amenitiesText}
        onChange={handleChange}
        helperText="Separate amenities with commas."
      />

      <h3>Contact Details</h3>
      <p className="tn-help-text">
        Contact name and phone/WhatsApp will be visible publicly on approved listings.
      </p>
      <div className="tn-form-grid-2">
        <Input
          label="Contact Person Name"
          name="contactName"
          value={formData.contactName}
          onChange={handleChange}
          error={errors.contactName}
          required
        />
        <Input
          label="Phone / WhatsApp Number"
          type="tel"
          name="contactPhone"
          value={formData.contactPhone}
          onChange={handleChange}
          error={errors.contactPhone}
          required
        />
      </div>
      <Input
        label="Property Visit Availability"
        name="visitAvailability"
        placeholder="e.g. Weekdays after 4 PM"
        value={formData.visitAvailability}
        onChange={handleChange}
      />

      <h3>Images &amp; Videos</h3>
      {showImageUpload && (
        <div className="tn-field">
          <label className="tn-label" htmlFor="property-images">
            {requireImages ? "Property Images" : "Replace Property Images"}
            {requireImages && <span className="tn-required">*</span>}
          </label>

          <input
            id="property-images"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleImages}
            className="tn-input"
          />

          <p className="tn-help-text">
            {requireImages
              ? "Select up to 10 JPG, PNG or WEBP images, up to 5 MB each. The first image is the main listing photo."
              : "Leave empty to keep the current gallery. Selecting images replaces the entire gallery (up to 10 JPG, PNG or WEBP images, 5 MB each)."}
          </p>

          {!requireImages && existingImages.length > 0 && (
            <div className="tn-property-image-preview">
              <span className="tn-help-text">Current images</span>
              <div className="tn-property-image-preview-grid">
                {existingImages.map((image, index) => {
                  const imageUrl =
                    typeof image === "string" ? image : image?.url;
                  if (!imageUrl) return null;

                  return (
                    <img
                      key={image?.publicId || imageUrl || index}
                      src={imageUrl}
                      alt={`Current property image ${index + 1}`}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {formData.images.length > 0 && (
            <p className="tn-help-text">
              {formData.images.length} image(s) selected:{" "}
              {formData.images.map((file) => file.name).join(", ")}
            </p>
          )}

          {errors.images && (
            <span className="tn-field-error" role="alert">
              {errors.images}
            </span>
          )}
        </div>
      )}

      <Input
        label="Property Video URL (Optional)"
        type="url"
        name="videoUrl"
        placeholder="https://..."
        value={formData.videoUrl}
        onChange={handleChange}
        error={errors.videoUrl}
        helperText="Paste a hosted video link."
      />

      <h3>Private Verification Documents</h3>
      <p className="tn-help-text">
        PDF, JPG or PNG up to 4 MB each. Only you and Estateo admins can access these files.
      </p>
      {DOCUMENT_FIELDS.map((document) => {
        const existingDocument = existingDocuments.find(
          (item) => item.documentType === document.name
        );
        return (
          <div className="tn-field" key={document.name}>
            <label
              className="tn-label"
              htmlFor={`verification-${document.name}`}
            >
              {document.label}
            </label>
            <input
              id={`verification-${document.name}`}
              name={document.name}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={handleDocumentChange}
              className="tn-input"
            />
            {existingDocument && !verificationDocuments[document.name] && (
              <div className="tn-help-text">
                <span>Already uploaded securely. </span>
                {initialValues._id && (
                  <a
                    href={`${API_BASE_URL}/properties/${initialValues._id}/verification-documents/${document.name}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open saved document
                  </a>
                )}
              </div>
            )}
            {verificationDocuments[document.name] && (
              <span className="tn-help-text">
                Selected: {verificationDocuments[document.name].name}
              </span>
            )}
            {errors[document.name] && (
              <span className="tn-field-error" role="alert">
                {errors[document.name]}
              </span>
            )}
          </div>
        );
      })}

      <div className="tn-form-actions">
        <Button
          type="submit"
          name="status"
          value="pending"
          variant="primary"
          size="lg"
          loading={loading}
          className="tn-form-submit"
        >
          {submitLabel}
        </Button>
        {showSaveDraft && (
          <Button
            type="submit"
            name="status"
            value="draft"
            variant="outline"
            size="lg"
            loading={loading}
            className="tn-form-draft"
          >
            Save as Draft
          </Button>
        )}
      </div>
    </form>
  );
}
