import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import favoriteService from "../services/favoriteService";
import { useAuth } from "./useAuth";

export default function useBuyerFavorites() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isBuyer = String(user?.role || "").toLowerCase() === "buyer";
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFavorites = useCallback(async () => {
    if (!isBuyer) {
      setFavorites([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await favoriteService.getAll();
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load saved properties.");
      }
      setFavorites(
        Array.isArray(response.favorites) ? response.favorites : []
      );
    } catch (loadError) {
      setError(
        loadError?.status === 403
          ? "Favorites are available to buyer accounts only."
          : loadError?.data?.message ||
          loadError?.message ||
          "Unable to load saved properties."
      );
    } finally {
      setLoading(false);
    }
  }, [isBuyer]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const favoriteIds = useMemo(
    () =>
      favorites
        .map((favorite) => String(favorite.property?._id || ""))
        .filter(Boolean),
    [favorites]
  );

  const toggleFavorite = useCallback(
    async (propertyId, property) => {
      if (!propertyId) return false;
      if (!isBuyer) {
        if (!user) navigate("/login");
        else setError("Favorites are available to buyer accounts only.");
        return false;
      }

      const id = String(propertyId);
      const existing = favorites.find(
        (favorite) => String(favorite.property?._id) === id
      );
      setError("");

      try {
        if (existing) {
          const response = await favoriteService.remove(id);
          if (!response?.success) {
            throw new Error(response?.message || "Unable to remove favorite.");
          }
          setFavorites((previous) =>
            previous.filter(
              (favorite) => String(favorite.property?._id) !== id
            )
          );
        } else {
          const response = await favoriteService.add(id);
          if (!response?.success) {
            throw new Error(response?.message || "Unable to save favorite.");
          }
          setFavorites((previous) => [
            {
              ...(response.favorite || {}),
              property: property || response.favorite?.property,
            },
            ...previous,
          ]);
        }

        return true;
      } catch (toggleError) {
        setError(
          toggleError?.status === 403
            ? "Favorites are available to buyer accounts only."
            : toggleError?.data?.message ||
            toggleError?.message ||
            "Unable to update your favorites."
        );
        return false;
      }
    },
    [favorites, isBuyer, navigate, user]
  );

  return {
    favorites,
    favoriteIds,
    loading,
    error,
    toggleFavorite,
    refreshFavorites: loadFavorites,
  };
}
