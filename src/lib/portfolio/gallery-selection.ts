export type PortfolioMode = "none" | "all" | "selected" | "off";
export type SelectionOverride = "inherit" | "include" | "exclude";

export function isPortfolioPhotoIncluded(
  mode: PortfolioMode,
  collectionSelection: SelectionOverride | null | undefined,
  photoSelection: SelectionOverride | null | undefined,
) {
  // Existing "none" galleries may already have explicitly included media.
  if (mode === "off") return false;
  if (photoSelection === "exclude") return false;
  if (photoSelection === "include") return true;
  if (collectionSelection === "exclude") return false;
  if (collectionSelection === "include") return true;
  return mode === "all";
}
