import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import ProfileForm from "../../components/forms/ProfileForm";
import Button from "../../components/common/Button";
import ChangePasswordForm from "../../components/forms/ChangePasswordForm";
import { useAuth } from "../../hooks/useAuth";
import userService from "../../services/userService";
import authService from "../../services/authService";

export default function BuyerProfile() {
  const { user, updateProfile } = useAuth();
  const [profileValues, setProfileValues] = useState(user || {});
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  const loadProfile = useCallback(async () => {
    setProfileLoading(true);
    setProfileError("");

    try {
      const response = await userService.getProfile();
      if (!response?.success || !response.user) {
        throw new Error(response?.message || "Unable to load your profile.");
      }
      setProfileValues(response.user);
    } catch (error) {
      setProfileError(
        error?.data?.message ||
          error?.message ||
          "Unable to load your profile."
      );
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleProfileSubmit = async (data) => {
    setProfileSaving(true);
    setProfileError("");
    setProfileSuccess("");

    try {
      const updatedUser = await updateProfile(data);
      setProfileValues(updatedUser);
      setProfileSuccess("Profile details updated.");
      return true;
    } catch (error) {
      setProfileError(
        error?.data?.message ||
          error?.message ||
          "Unable to update your profile."
      );
      return false;
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (passwordData) => {
    setPasswordSaving(true);
    setPasswordError("");
    setPasswordSuccess("");

    try {
      const response = await authService.changePassword(passwordData);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to change your password.");
      }
      setPasswordSuccess(response.message);
      return true;
    } catch (error) {
      setPasswordError(
        error?.data?.message ||
          error?.message ||
          "Unable to change your password."
      );
      return false;
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Buyer Portal"
        title="Account & Profile Settings"
        subtitle="Update your contact details and account security."
        actions={
          <Link to="/buyer/preferences">
            <Button variant="outline" size="md">
              Buying &amp; Rental Preferences
            </Button>
          </Link>
        }
      />

      <div className="tn-buyer-profile-grid">
        <div className="tn-buyer-panel">
          <h2>Profile Information</h2>
          <ProfileForm
            initialValues={profileValues}
            showBuyerFields
            onSubmit={handleProfileSubmit}
            loading={profileSaving || profileLoading}
            serverError={profileError}
            successMessage={profileSuccess}
          />
        </div>

        <div className="tn-buyer-panel">
          <h2>Change Password</h2>
          <ChangePasswordForm
            onSubmit={handlePasswordSubmit}
            loading={passwordSaving}
            serverError={passwordError}
            successMessage={passwordSuccess}
          />
        </div>
      </div>
    </div>
  );
}
