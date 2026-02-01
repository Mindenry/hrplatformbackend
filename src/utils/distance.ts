/**
 * Calculate distance between two coordinates using Haversine formula
 * @param lat1 Latitude of first point
 * @param lng1 Longitude of first point
 * @param lat2 Latitude of second point
 * @param lng2 Longitude of second point
 * @returns Distance in meters
 */
export function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth's radius in meters
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c; // Distance in meters

  return distance;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Check if a location is within the allowed radius
 * @param userLat User's latitude
 * @param userLng User's longitude
 * @param companyLat Company's latitude
 * @param companyLng Company's longitude
 * @param maxRadius Maximum allowed radius in meters
 * @returns Object with isWithinRadius and distance
 */
export function checkLocationWithinRadius(
  userLat: number,
  userLng: number,
  companyLat: number,
  companyLng: number,
  maxRadius: number
): { isWithinRadius: boolean; distance: number } {
  const distance = calculateDistance(userLat, userLng, companyLat, companyLng);
  return {
    isWithinRadius: distance <= maxRadius,
    distance: Math.round(distance),
  };
}

