import { useState } from "react";
import { Link } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import PropertyGrid from "../../components/property/PropertyGrid";
import FavoriteFeedback from "../../components/property/FavoriteFeedback";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Button from "../../components/common/Button";
import useBuyerFavorites from "../../hooks/useBuyerFavorites";

const AREA_UNITS = {
  sqft: "Sq. Ft.",
  sqm: "Sq. M.",
  marla: "Marla",
  kanal: "Kanal",
};

const mapFavoriteProperty = (property) => ({
  ...property,
  location:
    typeof property.location === "string"
      ? property.location
      : [property.location?.area, property.location?.city]
          .filter(Boolean)
          .join(", ") || "Location unavailable",
  purpose: property.listingType === "rent" ? "For Rent" : "For Sale",
  area: property.area?.value ?? property.area,
  areaUnit:
    AREA_UNITS[property.area?.unit] || property.areaUnit || property.area?.unit,
});

export default function MyFavorites() {
  const {
    favorites,
    favoriteIds,
    loading,
    error,
    toggleFavorite,
    refreshFavorites,
  } = useBuyerFavorites();
  const [pendingRemoveId, setPendingRemoveId] = useState(null);
  const [removing, setRemoving] = useState(false);

  const properties = favorites
    .map((favorite) => favorite.property)
    .filter(Boolean)
    .map(mapFavoriteProperty);

  const handleConfirmRemove = async () => {
    if (!pendingRemoveId || removing) return;

    setRemoving(true);
    const success = await toggleFavorite(pendingRemoveId);
    if (success) setPendingRemoveId(null);
    setRemoving(false);
  };

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Buyer Portal"
        title="Saved Favorites"
        subtitle="Properties you shortlisted for comparison or private viewings."
        actions={
          <Link to="/properties">
            <Button variant="primary" size="md">
              + Add More Properties
            </Button>
          </Link>
        }
      />

      <PropertyGrid
        properties={properties}
        loading={loading}
        favoriteIds={favoriteIds}
        onToggleFavorite={(propertyId) => setPendingRemoveId(propertyId)}
        emptyTitle={error ? "Saved properties could not be loaded" : "No Saved Properties Yet"}
        emptyDescription={
          error
            ? "Please try again in a moment."
            : "Use the heart on an approved listing to save it to this buyer account."
        }
        emptyActionLabel={error ? "Try again" : ""}
        onEmptyAction={error ? refreshFavorites : undefined}
      />
      <FavoriteFeedback message={error} />

      <ConfirmDialog
        isOpen={Boolean(pendingRemoveId)}
        onClose={() => {
          if (!removing) setPendingRemoveId(null);
        }}
        onConfirm={handleConfirmRemove}
        loading={removing}
        title="Remove from Favorites"
        message="Remove this property from your saved list?"
        confirmText="Remove"
        variant="danger"
      />
    </div>
  );
}
