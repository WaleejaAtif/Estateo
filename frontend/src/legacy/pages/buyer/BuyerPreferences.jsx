import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import Input from "../../components/common/Input";
import DatePicker from "../../components/common/DatePicker";
import Select from "../../components/common/Select";
import Button from "../../components/common/Button";
import { FormSkeleton } from "../../components/common/Skeleton";
import buyerService from "../../services/buyerService";

const DEFAULT_PREFERENCES = {
  intent: "both",
  buying: {
    propertyType: "any",
    location: "",
    minBudget: "",
    maxBudget: "",
    bedrooms: "",
    bathrooms: "",
    minSize: "",
    maxSize: "",
    sizeUnit: "marla",
    timeline: "flexible",
  },
  rental: {
    propertyType: "any",
    location: "",
    minMonthlyRent: "",
    maxMonthlyRent: "",
    bedrooms: "",
    bathrooms: "",
    furnishing: "any",
    tenantType: "any",
    moveInDate: "",
  },
};

const PROPERTY_TYPES = [
  { value: "any", label: "Any property type" },
  { value: "house", label: "House" },
  { value: "apartment", label: "Apartment" },
  { value: "villa", label: "Villa" },
  { value: "commercial", label: "Commercial" },
  { value: "plot", label: "Plot" },
  { value: "farmhouse", label: "Farmhouse" },
];
const SIZE_UNITS = [
  { value: "marla", label: "Marla" },
  { value: "kanal", label: "Kanal" },
  { value: "sqft", label: "Square feet" },
  { value: "sqm", label: "Square metres" },
];
const TIMELINES = [
  { value: "immediately", label: "Immediately" },
  { value: "within_1_month", label: "Within 1 month" },
  { value: "1_3_months", label: "1–3 months" },
  { value: "3_6_months", label: "3–6 months" },
  { value: "flexible", label: "Flexible" },
];
const FURNISHING = [
  { value: "any", label: "Any" },
  { value: "furnished", label: "Furnished" },
  { value: "unfurnished", label: "Unfurnished" },
];
const TENANT_TYPES = [
  { value: "any", label: "Any tenant type" },
  { value: "family", label: "Family" },
  { value: "bachelor", label: "Bachelor" },
];

const dateInputValue = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

export default function BuyerPreferences() {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasPreferences, setHasPreferences] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await buyerService.getPreferences();
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load preferences.");
      }
      const saved = response.preferences || {};
      setPreferences({
        ...DEFAULT_PREFERENCES,
        ...saved,
        buying: {
          ...DEFAULT_PREFERENCES.buying,
          ...(saved.buying || {}),
        },
        rental: {
          ...DEFAULT_PREFERENCES.rental,
          ...(saved.rental || {}),
          moveInDate: dateInputValue(saved.rental?.moveInDate),
        },
      });
      setHasPreferences(Boolean(response.hasPreferences));
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load preferences."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  const updateSection = (section, event) => {
    const { name, value } = event.target;
    setPreferences((current) => ({
      ...current,
      [section]: { ...current[section], [name]: value },
    }));
    setError("");
    setSuccess("");
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = await buyerService.savePreferences({
        intent: preferences.intent,
        buying: preferences.buying,
        rental: preferences.rental,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to save preferences.");
      }
      setHasPreferences(true);
      setSuccess("Your property preferences have been saved.");
    } catch (saveError) {
      setError(
        saveError?.data?.message ||
          saveError?.message ||
          "Unable to save preferences."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Buyer Portal"
        title="Buying & Rental Preferences"
        subtitle="Tell us what you are looking for to see relevant approved listings."
      />

      <div className="tn-buyer-panel">
        {error && (
          <div className="tn-form-alert tn-form-alert--error" role="alert">
            {error}
          </div>
        )}
        {success && (
          <div className="tn-form-alert tn-form-alert--success" role="status">
            {success}
          </div>
        )}
        {loading ? (
          <FormSkeleton fields={5} />
        ) : (
          <form className="tn-form" onSubmit={handleSave}>
            <Select
              label="What are you looking for?"
              name="intent"
              options={[
                { value: "buy", label: "Buying" },
                { value: "rent", label: "Renting" },
                { value: "both", label: "Both buying and renting" },
              ]}
              value={preferences.intent}
              onChange={(event) => {
                setPreferences((current) => ({
                  ...current,
                  intent: event.target.value,
                }));
                setSuccess("");
              }}
              required
            />

            {["buy", "both"].includes(preferences.intent) && (
              <section className="tn-buyer-preference-section">
                <h2>Buying preferences</h2>
                <div className="tn-form-grid-2">
                  <Select
                    label="Property Type"
                    name="propertyType"
                    options={PROPERTY_TYPES}
                    value={preferences.buying.propertyType}
                    onChange={(event) => updateSection("buying", event)}
                  />
                  <Input
                    label="Preferred Location"
                    name="location"
                    placeholder="City, area, or society"
                    maxLength={120}
                    value={preferences.buying.location}
                    onChange={(event) => updateSection("buying", event)}
                  />
                  <Input
                    label="Minimum Budget (PKR)"
                    type="number"
                    name="minBudget"
                    min="0"
                    value={preferences.buying.minBudget}
                    onChange={(event) => updateSection("buying", event)}
                  />
                  <Input
                    label="Maximum Budget (PKR)"
                    type="number"
                    name="maxBudget"
                    min="0"
                    value={preferences.buying.maxBudget}
                    onChange={(event) => updateSection("buying", event)}
                  />
                  <Input
                    label="Minimum Bedrooms"
                    type="number"
                    name="bedrooms"
                    min="0"
                    max="50"
                    step="1"
                    value={preferences.buying.bedrooms}
                    onChange={(event) => updateSection("buying", event)}
                  />
                  <Input
                    label="Minimum Bathrooms"
                    type="number"
                    name="bathrooms"
                    min="0"
                    max="50"
                    step="1"
                    value={preferences.buying.bathrooms}
                    onChange={(event) => updateSection("buying", event)}
                  />
                  <Input
                    label="Minimum Size"
                    type="number"
                    name="minSize"
                    min="0"
                    value={preferences.buying.minSize}
                    onChange={(event) => updateSection("buying", event)}
                  />
                  <Input
                    label="Maximum Size"
                    type="number"
                    name="maxSize"
                    min="0"
                    value={preferences.buying.maxSize}
                    onChange={(event) => updateSection("buying", event)}
                  />
                  <Select
                    label="Size Unit"
                    name="sizeUnit"
                    options={SIZE_UNITS}
                    value={preferences.buying.sizeUnit}
                    onChange={(event) => updateSection("buying", event)}
                  />
                  <Select
                    label="Buying Timeline"
                    name="timeline"
                    options={TIMELINES}
                    value={preferences.buying.timeline}
                    onChange={(event) => updateSection("buying", event)}
                  />
                </div>
              </section>
            )}

            {["rent", "both"].includes(preferences.intent) && (
              <section className="tn-buyer-preference-section">
                <h2>Rental preferences</h2>
                <div className="tn-form-grid-2">
                  <Select
                    label="Property Type"
                    name="propertyType"
                    options={PROPERTY_TYPES}
                    value={preferences.rental.propertyType}
                    onChange={(event) => updateSection("rental", event)}
                  />
                  <Input
                    label="Preferred Location"
                    name="location"
                    placeholder="City, area, or society"
                    maxLength={120}
                    value={preferences.rental.location}
                    onChange={(event) => updateSection("rental", event)}
                  />
                  <Input
                    label="Minimum Monthly Rent (PKR)"
                    type="number"
                    name="minMonthlyRent"
                    min="0"
                    value={preferences.rental.minMonthlyRent}
                    onChange={(event) => updateSection("rental", event)}
                  />
                  <Input
                    label="Maximum Monthly Rent (PKR)"
                    type="number"
                    name="maxMonthlyRent"
                    min="0"
                    value={preferences.rental.maxMonthlyRent}
                    onChange={(event) => updateSection("rental", event)}
                  />
                  <Input
                    label="Minimum Bedrooms"
                    type="number"
                    name="bedrooms"
                    min="0"
                    max="50"
                    step="1"
                    value={preferences.rental.bedrooms}
                    onChange={(event) => updateSection("rental", event)}
                  />
                  <Input
                    label="Minimum Bathrooms"
                    type="number"
                    name="bathrooms"
                    min="0"
                    max="50"
                    step="1"
                    value={preferences.rental.bathrooms}
                    onChange={(event) => updateSection("rental", event)}
                  />
                  <Select
                    label="Furnishing"
                    name="furnishing"
                    options={FURNISHING}
                    value={preferences.rental.furnishing}
                    onChange={(event) => updateSection("rental", event)}
                  />
                  <Select
                    label="Tenant Type"
                    name="tenantType"
                    options={TENANT_TYPES}
                    value={preferences.rental.tenantType}
                    onChange={(event) => updateSection("rental", event)}
                  />
                  <DatePicker
                    label="Move-in Date"
                    name="moveInDate"
                    value={preferences.rental.moveInDate}
                    onChange={(event) => updateSection("rental", event)}
                  />
                </div>
              </section>
            )}

            <p className="tn-field-helper">
              {hasPreferences
                ? "Your saved criteria are used to find approved sale and rental listings."
                : "Your preferences are private to your account and can be changed anytime."}
            </p>
            <Button type="submit" variant="primary" size="md" loading={saving}>
              Save Preferences
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
