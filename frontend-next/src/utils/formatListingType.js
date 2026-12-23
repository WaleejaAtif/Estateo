export function formatListingType(listingType) {
  switch (String(listingType || "").trim().toLowerCase()) {
    case "sale":
      return "For Sale";
    case "rent":
      return "For Rent";
    default:
      return "Not specified";
  }
}
