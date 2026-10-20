import type { MapLocation, Nanny, NannyMarkerData } from "@/types/nanny";

/**
 * DEMO DATA. Nanny profiles, ratings and availability below are mock values
 * for the UI build and must be replaced by real data from the backend.
 * Photos are illustrated placeholders.
 */
export const MOCK_NANNIES: readonly Nanny[] = [
  { id: "n1", name: "Priya S.", photo: "/assets/nannies/nanny-01.svg", rating: 4.9, reviews: 128, experienceYears: 3, languages: ["Kannada", "English"] },
  { id: "n2", name: "Meera K.", photo: "/assets/nannies/nanny-02.svg", rating: 4.8, reviews: 96, experienceYears: 5, languages: ["Tamil", "English"] },
  { id: "n3", name: "Ananya R.", photo: "/assets/nannies/nanny-03.svg", rating: 4.7, reviews: 74, experienceYears: 2, languages: ["Hindi", "English"] },
  { id: "n4", name: "Lakshmi D.", photo: "/assets/nannies/nanny-04.svg", rating: 4.9, reviews: 211, experienceYears: 8, languages: ["Kannada", "Telugu"] },
  { id: "n5", name: "Fatima B.", photo: "/assets/nannies/nanny-05.svg", rating: 4.8, reviews: 63, experienceYears: 4, languages: ["Urdu", "Hindi"] },
  { id: "n6", name: "Sunita M.", photo: "/assets/nannies/nanny-06.svg", rating: 4.6, reviews: 58, experienceYears: 6, languages: ["Marathi", "Hindi"] },
  { id: "n7", name: "Rekha P.", photo: "/assets/nannies/nanny-07.svg", rating: 4.8, reviews: 142, experienceYears: 7, languages: ["Malayalam", "English"] },
  { id: "n8", name: "Divya T.", photo: "/assets/nannies/nanny-08.svg", rating: 4.7, reviews: 49, experienceYears: 3, languages: ["Kannada", "Hindi"] },
];

/** Bangalore areas on the stylised map (coordinates in map units). */
export const LOCATIONS: readonly MapLocation[] = [
  { id: "bangalore", name: "Bangalore", x: 820, y: 560, zoom: 1 },
  { id: "koramangala", name: "Koramangala", x: 760, y: 640, zoom: 1.25 },
  { id: "hsr-layout", name: "HSR Layout", x: 900, y: 780, zoom: 1.25 },
  { id: "indiranagar", name: "Indiranagar", x: 930, y: 440, zoom: 1.25 },
  { id: "whitefield", name: "Whitefield", x: 1400, y: 430, zoom: 1.25 },
  { id: "jayanagar", name: "Jayanagar", x: 540, y: 720, zoom: 1.25 },
  { id: "btm-layout", name: "BTM Layout", x: 680, y: 800, zoom: 1.25 },
  { id: "malleshwaram", name: "Malleshwaram", x: 520, y: 330, zoom: 1.25 },
  { id: "hebbal", name: "Hebbal", x: 760, y: 190, zoom: 1.25 },
  { id: "electronic-city", name: "Electronic City", x: 960, y: 1000, zoom: 1.25 },
  { id: "marathahalli", name: "Marathahalli", x: 1170, y: 560, zoom: 1.25 },
  { id: "jp-nagar", name: "JP Nagar", x: 560, y: 880, zoom: 1.25 },
];

export const DEFAULT_LOCATION = LOCATIONS[0]!;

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
      availableToday: rand() > 0.25,
    };
  }).sort((a, b) => a.distanceKm - b.distanceKm);
}
