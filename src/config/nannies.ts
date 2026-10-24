import type { MapLocation, Nanny, NannyMarkerData } from "@/types/nanny";

/**
 * Caregiver profiles shown on the home page (from their HeyNanny profile cards).
 * Photos are still the illustrated placeholders. Availability is confirmed by
 * a coordinator, so it is not shown as live.
 */
export const MOCK_NANNIES: readonly Nanny[] = [
  { id: "n1", name: "Akka Mahadevi B.", photo: "/assets/nannies/nanny-01.svg", role: "Japa Nanny", experienceYears: 8, languages: ["Kannada", "Hindi"], age: 36, preferredHours: "Live-In", currentLocation: "Bangalore" },
  { id: "n2", name: "Paravva", photo: "/assets/nannies/nanny-02.svg", role: "Japa Nanny", experienceYears: 7, languages: ["Kannada"], age: 38, preferredHours: "Live-In", currentLocation: "Bangalore" },
  { id: "n3", name: "Uma GP", photo: "/assets/nannies/nanny-03.svg", role: "Nanny", experienceYears: 4, languages: ["Kannada", "Hindi"], age: 27, preferredHours: "8–10 hours", currentLocation: "Hulimavu" },
];

/** Bangalore areas on the stylised map (coordinates in map units). */
export const LOCATIONS: readonly MapLocation[] = [
  { id: "bangalore", name: "Bangalore", x: 820, y: 560, zoom: 1, lat: 12.9716, lng: 77.5946 },
  { id: "koramangala", name: "Koramangala", x: 760, y: 640, zoom: 1.25, lat: 12.9352, lng: 77.6245 },
  { id: "hsr-layout", name: "HSR Layout", x: 900, y: 780, zoom: 1.25, lat: 12.9116, lng: 77.6474 },
  { id: "indiranagar", name: "Indiranagar", x: 930, y: 440, zoom: 1.25, lat: 12.9784, lng: 77.6408 },
  { id: "whitefield", name: "Whitefield", x: 1400, y: 430, zoom: 1.25, lat: 12.9698, lng: 77.75 },
  { id: "jayanagar", name: "Jayanagar", x: 540, y: 720, zoom: 1.25, lat: 12.925, lng: 77.5938 },
  { id: "btm-layout", name: "BTM Layout", x: 680, y: 800, zoom: 1.25, lat: 12.9166, lng: 77.6101 },
  { id: "malleshwaram", name: "Malleshwaram", x: 520, y: 330, zoom: 1.25, lat: 13.0031, lng: 77.5643 },
  { id: "hebbal", name: "Hebbal", x: 760, y: 190, zoom: 1.25, lat: 13.0358, lng: 77.597 },
  { id: "electronic-city", name: "Electronic City", x: 960, y: 1000, zoom: 1.25, lat: 12.8452, lng: 77.6602 },
  { id: "marathahalli", name: "Marathahalli", x: 1170, y: 560, zoom: 1.25, lat: 12.9569, lng: 77.7011 },
  { id: "jp-nagar", name: "JP Nagar", x: 560, y: 880, zoom: 1.25, lat: 12.9077, lng: 77.5851 },
];

export const DEFAULT_LOCATION = LOCATIONS[0]!;

/** Distance in km between two lat/lng points (haversine). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Map a GPS position to the nearest area on the map (within 15 km), else the city view. */
export function areaForCoords(c: { lat: number; lng: number }): MapLocation {
  let best: MapLocation | null = null;
  let bestKm = Infinity;
  for (const l of LOCATIONS.slice(1)) {
    if (l.lat === undefined || l.lng === undefined) continue;
    const km = distanceKm(c, { lat: l.lat, lng: l.lng });
    if (km < bestKm) {
      best = l;
      bestKm = km;
    }
  }
  const base = best && bestKm <= 15 ? best : DEFAULT_LOCATION;
  return { ...base, id: `gps-${base.id}`, name: best && bestKm <= 15 ? `Near ${base.name}` : "Your location" };
}

/** Small deterministic PRNG so marker layouts are stable per location. */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * DEMO: lay mock nannies out around a location. Replace with real nearby
 * nannies from the backend (the map component only needs offsets/coords).
 */
export function mockNanniesAround(location: MapLocation): NannyMarkerData[] {
  const rand = seeded(location.id);
  return MOCK_NANNIES.map((n, i) => {
    const angle = (i / MOCK_NANNIES.length) * Math.PI * 2 + rand() * 0.6;
    const radius = 85 + rand() * 95;
    const dx = Math.cos(angle) * radius;
    const dy = Math.sin(angle) * radius * 0.75;
    return {
      ...n,
      dx,
      dy,
      distanceKm: Math.round((Math.hypot(dx, dy) / 90) * 10) / 10,
      availableToday: false, // confirmed by a coordinator, not live
    };
  }).sort((a, b) => a.distanceKm - b.distanceKm);
}
