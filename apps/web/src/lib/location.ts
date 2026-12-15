export interface HeritageAtelier {
  id: string;
  name: string;
  city: string;
  address: string;
  hours: string;
  latitude: number;
  longitude: number;
}

export interface DetectedLocation {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  label: string;
  fullAddress: string;
  city?: string;
  state?: string;
  postcode?: string;
  detectedAt: number;
}

export const LOCATION_STORAGE_KEY = "devi_detected_location";

export const HERITAGE_ATELIERS: HeritageAtelier[] = [
  {
    id: "mumbai",
    name: "Mumbai Flagship",
    city: "Mumbai",
    address: "14 Rope Walk Lane, Kala Ghoda, Fort, Mumbai 400001",
    hours: "11:00 AM – 8:00 PM",
    latitude: 18.9281,
    longitude: 72.8323,
  },
  {
    id: "delhi",
    name: "New Delhi Salon",
    city: "New Delhi",
    address: "One Style Mile, Kalka Das Marg, Mehrauli, Delhi 110030",
    hours: "11:00 AM – 8:00 PM",
    latitude: 28.5245,
    longitude: 77.1855,
  },
  {
    id: "jaipur",
    name: "Jaipur Craft House",
    city: "Jaipur",
    address: "Haveli 28, Johari Bazar, Pink City, Jaipur 302003",
    hours: "10:30 AM – 7:30 PM",
    latitude: 26.9196,
    longitude: 75.8266,
  },
];

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatLocationLabel(
  loc: Pick<DetectedLocation, "label" | "postcode" | "fullAddress">
): string {
  const base = loc.label?.trim() || "";
  let pin = loc.postcode?.trim() || "";
  if (!pin && loc.fullAddress) {
    const match = loc.fullAddress.match(/\b\d{6}\b/);
    if (match) pin = match[0];
  }
  if (!pin) return base;
  if (!base) return pin;
  if (base.includes(pin)) return base;
  return `${base}, ${pin}`;
}

export function loadSavedLocation(): DetectedLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DetectedLocation;
    if (
      typeof parsed?.latitude === "number" &&
      typeof parsed?.longitude === "number" &&
      typeof parsed?.label === "string"
    ) {
      return {
        ...parsed,
        label: formatLocationLabel(parsed),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLocation(location: DetectedLocation): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(location));
  } catch {
    // Ignore storage quota errors
  }
}

function getCurrentPositionPromise(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("Geolocation is not supported by your browser."));
      return;
    }

    navigator.geolocation.getCurrentPosition(resolve, (err) => {
      switch (err.code) {
        case err.PERMISSION_DENIED:
          reject(
            new Error(
              "Location permission was denied. Please allow location access in your browser settings and try again."
            )
          );
          break;
        case err.POSITION_UNAVAILABLE:
          reject(
            new Error(
              "Unable to determine your exact position. Please ensure device location services are enabled."
            )
          );
          break;
        case err.TIMEOUT:
          reject(
            new Error("Location detection timed out. Please try again.")
          );
          break;
        default:
          reject(new Error("Could not detect your exact location."));
      }
    }, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0,
    });
  });
}

export async function detectExactLocation(): Promise<DetectedLocation> {
  const position = await getCurrentPositionPromise();
  const { latitude, longitude, accuracy } = position.coords;

  const coordText = `${latitude.toFixed(5)}°, ${longitude.toFixed(5)}°`;
  let label = coordText;
  let fullAddress = `Coordinates: ${coordText}`;
  let city: string | undefined;
  let state: string | undefined;
  let postcode: string | undefined;

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      latitude
    )}&lon=${encodeURIComponent(longitude)}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "Accept-Language": "en",
      },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        address?: Record<string, string | undefined>;
      };
      const addr = data.address || {};
      const area =
        addr.suburb ||
        addr.neighbourhood ||
        addr.city_district ||
        addr.quarter ||
        addr.road;
      city = addr.city || addr.town || addr.village || addr.county || addr.state_district;
      state = addr.state;
      postcode =
        addr.postcode?.trim() ||
        data.display_name?.match(/\b\d{6}\b/)?.[0] ||
        undefined;

      if (data.display_name) {
        fullAddress = data.display_name;
      }

      const labelParts = [area, city || state].filter(Boolean);
      const baseLabel =
        labelParts.length > 0 ? labelParts.slice(0, 2).join(", ") : coordText;
      label = formatLocationLabel({
        label: baseLabel,
        postcode,
        fullAddress,
      });
    }
  } catch {
    // Graceful fallback to GPS coordinates if reverse geocoding is unavailable
  }

  const detected: DetectedLocation = {
    latitude,
    longitude,
    accuracyMeters: Number.isFinite(accuracy) ? accuracy : undefined,
    label,
    fullAddress,
    city,
    state,
    postcode,
    detectedAt: Date.now(),
  };

  saveLocation(detected);
  return detected;
}
