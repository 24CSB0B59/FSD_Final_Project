/** Events with walk-in style spots are free for all ticket types. */
export function isWalkInRegistration(spots) {
  if (typeof spots !== "string") {
    return false;
  }
  const normalized = spots.toLowerCase();
  return normalized.includes("walk") && normalized.includes("in");
}
