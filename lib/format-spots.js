export function isNumericSpots(spots) {
  return typeof spots === "number";
}

export function formatSpots(spots) {
  if (typeof spots === "number") {
    return `${spots} spot${spots === 1 ? "" : "s"} available`;
  }
  if (spots != null && spots !== "") {
    return String(spots);
  }
  return "Spots info coming soon";
}
