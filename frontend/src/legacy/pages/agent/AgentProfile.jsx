import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Select from "../../components/common/Select";
import { FormSkeleton } from "../../components/common/Skeleton";
import agentService from "../../services/agentService";

const AVAILABILITY_OPTIONS = [
  { value: "available", label: "Available" },
  { value: "busy", label: "Busy" },
  { value: "away", label: "Away" },
];

export default function AgentProfile() {
  const [agent, setAgent] = useState(null);
  const [form, setForm] = useState({
    phone: "",
    whatsapp: "",
    city: "",
    bio: "",
    availability: "available",
    officeLocation: "",
    desk: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await agentService.getProfile();
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load profile.");
      }
      const data = response.agent || {};
      setAgent(data);
      setForm({
        phone: data.phone || "",
        whatsapp: data.whatsapp || "",
        city: data.city || "",
        bio: data.bio || "",
        availability: data.availability || "available",
        officeLocation: data.officeLocation || "",
        desk: data.desk || "",
      });
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load your profile."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = await agentService.updateProfile({
        phone: form.phone.trim(),
        whatsapp: form.whatsapp.trim(),
        city: form.city.trim(),
        bio: form.bio.trim(),
        availability: form.availability,
        officeLocation: form.officeLocation.trim(),
        desk: form.desk.trim(),
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to save profile.");
      }
      setSuccess(response.message || "Profile updated.");
      await loadProfile();
    } catch (saveError) {
      setError(
        saveError?.data?.message ||
          saveError?.message ||
          "Unable to save your profile."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Agent Portal"
        title="My Profile"
        subtitle="Update your contact details and availability."
      />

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

      <div className="tn-buyer-panel">
        {loading ? (
          <FormSkeleton fields={6} />
        ) : (
          <form className="tn-form" onSubmit={handleSubmit} noValidate>
            <div className="tn-form-grid-2">
              <Input
                label="Full Name"
                value={agent?.name || ""}
                disabled
              />
              <Input
                label="Email"
                value={agent?.email || ""}
                disabled
              />
              <Input
                label="Phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={(event) =>
                  setForm((current) => ({ ...current, phone: event.target.value }))
                }
                maxLength={30}
              />
              <Input
                label="WhatsApp"
                name="whatsapp"
                type="tel"
                value={form.whatsapp}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    whatsapp: event.target.value,
                  }))
                }
                maxLength={30}
              />
              <Input
                label="City"
                name="city"
                value={form.city}
                onChange={(event) =>
                  setForm((current) => ({ ...current, city: event.target.value }))
                }
                maxLength={100}
              />
              <Select
                label="Availability"
                name="availability"
                value={form.availability}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    availability: event.target.value,
                  }))
                }
                options={AVAILABILITY_OPTIONS}
                placeholder=""
              />
              <Input
                label="Office Location"
                name="officeLocation"
                value={form.officeLocation}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    officeLocation: event.target.value,
                  }))
                }
                maxLength={100}
              />
              <Input
                label="Desk / Team"
                name="desk"
                value={form.desk}
                onChange={(event) =>
                  setForm((current) => ({ ...current, desk: event.target.value }))
                }
                maxLength={80}
              />
            </div>
            <div className="tn-field">
              <label className="tn-label" htmlFor="agent-bio">
                Bio
              </label>
              <textarea
                id="agent-bio"
                className="tn-textarea"
                rows={4}
                maxLength={1000}
                value={form.bio}
                onChange={(event) =>
                  setForm((current) => ({ ...current, bio: event.target.value }))
                }
                placeholder="A short professional introduction"
              />
            </div>
            <Button type="submit" variant="primary" loading={saving}>
              Save Profile
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
