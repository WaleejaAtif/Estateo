import { useContext } from "react";
import { FavoriteContext } from "../context/FavoriteContext";
export default function useFavorites() { return useContext(FavoriteContext); }
