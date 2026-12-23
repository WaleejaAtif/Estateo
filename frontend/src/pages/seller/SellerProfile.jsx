import { useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import ProfileForm from "../../components/forms/ProfileForm";
import ChangePasswordForm from "../../components/forms/ChangePasswordForm";

export default function SellerProfile({
  user = {
    name: "Shahid",
    email: "Shahid@tradesnexus.net",
    phone: "+92 304 8641786",
    city: "Islamabad",
    bio: "Trades Nexus · IK Tower, E-11/3, Islamabad — Real estate marketing & listings.",
  },
}) {
  const [profileValues, setProfileValues] = useState(user);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState("");

  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState("");

  const handleProfileSave = (data) => {
    setSavingProfile(true);
    setProfileSuccess("");
    setTimeout(() => {
      setProfileValues((prev) => ({ ...prev, ...data }));
      setSavingProfile(false);
      setProfileSuccess("Seller profile updated.");
    }, 350);
  };

  const handlePasswordSave = () => {
    setSavingPassword(true);
    setPasswordSuccess("");
    setTimeout(() => {
      setSavingPassword(false);
      setPasswordSuccess("Password changed successfully.");
    }, 350);
  };

  return (
    <div className="tn-seller-page">
      <DashboardHeader
        breadcrumb="Seller & Agent Portal"
        title="Seller & Agency Profile"
        subtitle="Manage your contact information, bio, and password."
      />

      <div className="tn-seller-profile-grid">
        <div className="tn-seller-panel">
          <h2>Profile Details</h2>
          <ProfileForm
            initialValues={profileValues}
            onSubmit={handleProfileSave}
            loading={savingProfile}
            successMessage={profileSuccess}
          />
        </div>

        <div className="tn-seller-panel">
          <h2>Security &amp; Password</h2>
          <ChangePasswordForm
            onSubmit={handlePasswordSave}
            loading={savingPassword}
            successMessage={passwordSuccess}
          />
        </div>
      </div>
    </div>
  );
}