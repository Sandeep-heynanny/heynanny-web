/**
 * Neighbourhoods in the cities we serve, used to label the hero map around
 * the visitor's detected location. Coordinates are approximate area centres.
 * Add a city here when HeyNanny launches there.
 */
export type Area = { name: string; lat: number; lng: number };
export type CityAreas = { city: string; lat: number; lng: number; areas: readonly Area[] };

export const CITY_AREAS: readonly CityAreas[] = [
  {
    city: "Bengaluru",
    lat: 12.9716,
    lng: 77.5946,
    areas: [
      { name: "Koramangala", lat: 12.9352, lng: 77.6245 },
      { name: "HSR Layout", lat: 12.9116, lng: 77.6474 },
      { name: "Indiranagar", lat: 12.9784, lng: 77.6408 },
      { name: "Whitefield", lat: 12.9698, lng: 77.75 },
      { name: "Jayanagar", lat: 12.925, lng: 77.5938 },
      { name: "BTM Layout", lat: 12.9166, lng: 77.6101 },
      { name: "Malleshwaram", lat: 13.0031, lng: 77.5643 },
      { name: "Hebbal", lat: 13.0358, lng: 77.597 },
      { name: "Electronic City", lat: 12.8452, lng: 77.6602 },
      { name: "Marathahalli", lat: 12.9569, lng: 77.7011 },
      { name: "JP Nagar", lat: 12.9077, lng: 77.5851 },
      { name: "Bellandur", lat: 12.926, lng: 77.6762 },
      { name: "Sarjapur Road", lat: 12.9081, lng: 77.6886 },
      { name: "Banashankari", lat: 12.9255, lng: 77.5468 },
      { name: "Rajajinagar", lat: 12.9915, lng: 77.5554 },
      { name: "Yelahanka", lat: 13.1007, lng: 77.5963 },
      { name: "Bannerghatta Road", lat: 12.8876, lng: 77.5971 },
      { name: "KR Puram", lat: 13.0077, lng: 77.6954 },
      { name: "Basavanagudi", lat: 12.9421, lng: 77.5739 },
      { name: "Frazer Town", lat: 12.9978, lng: 77.6143 },
    ],
  },
  {
    city: "Hyderabad",
    lat: 17.385,
    lng: 78.4867,
    areas: [
      { name: "Gachibowli", lat: 17.4401, lng: 78.3489 },
      { name: "Madhapur", lat: 17.4483, lng: 78.3915 },
      { name: "HITEC City", lat: 17.4435, lng: 78.3772 },
      { name: "Kondapur", lat: 17.46, lng: 78.357 },
      { name: "Banjara Hills", lat: 17.4156, lng: 78.4347 },
      { name: "Jubilee Hills", lat: 17.4325, lng: 78.4073 },
      { name: "Kukatpally", lat: 17.4948, lng: 78.3996 },
      { name: "Miyapur", lat: 17.4968, lng: 78.3614 },
      { name: "Manikonda", lat: 17.4027, lng: 78.3863 },
      { name: "Begumpet", lat: 17.4447, lng: 78.4664 },
      { name: "Secunderabad", lat: 17.4399, lng: 78.4983 },
      { name: "Ameerpet", lat: 17.4375, lng: 78.4482 },
      { name: "Kokapet", lat: 17.3964, lng: 78.3376 },
      { name: "Nanakramguda", lat: 17.4152, lng: 78.3416 },
    ],
  },
  {
    city: "Delhi NCR",
    lat: 28.6139,
    lng: 77.209,
    areas: [
      { name: "Saket", lat: 28.5245, lng: 77.2066 },
      { name: "Greater Kailash", lat: 28.5482, lng: 77.238 },
      { name: "Lajpat Nagar", lat: 28.5677, lng: 77.2433 },
      { name: "Vasant Kunj", lat: 28.52, lng: 77.159 },
      { name: "Hauz Khas", lat: 28.5494, lng: 77.2001 },
      { name: "Dwarka", lat: 28.5921, lng: 77.046 },
      { name: "Rohini", lat: 28.7495, lng: 77.0565 },
      { name: "Gurugram", lat: 28.4595, lng: 77.0266 },
      { name: "Golf Course Road", lat: 28.438, lng: 77.101 },
      { name: "Sohna Road", lat: 28.41, lng: 77.043 },
      { name: "DLF Phase 1", lat: 28.4717, lng: 77.0959 },
      { name: "Noida", lat: 28.5355, lng: 77.391 },
      { name: "Noida Sector 62", lat: 28.6271, lng: 77.3727 },
      { name: "Indirapuram", lat: 28.646, lng: 77.369 },
      { name: "Greater Noida West", lat: 28.604, lng: 77.433 },
      { name: "Punjabi Bagh", lat: 28.6683, lng: 77.1167 },
    ],
  },
];

/** Map units per kilometre on the stylised hero map. */
export const MAP_UNITS_PER_KM = 34;

export type AreaLabel = { id: string; name: string; x: number; y: number; current?: boolean };

/**
 * Areas around the visitor, laid out on the stylised map relative to their
 * position (which sits at `origin`). Empty when they're not near a city we serve.
 */
export function areaLabelsAround(
  coords: { lat: number; lng: number },
  origin: { x: number; y: number },
  bounds: { width: number; height: number },
  opts: { radiusKm?: number; max?: number; currentName?: string } = {},
): AreaLabel[] {
  const { radiusKm = 14, max = 10, currentName } = opts;
  const kmPerLat = 111.32;
  const kmPerLng = 111.32 * Math.cos((coords.lat * Math.PI) / 180);
  const current = currentName?.trim().toLowerCase();

  const all = CITY_AREAS.flatMap((c) => c.areas).map((a) => {
    const dx = (a.lng - coords.lng) * kmPerLng;
    const dy = (a.lat - coords.lat) * kmPerLat;
    return { a, km: Math.hypot(dx, dy), x: origin.x + dx * MAP_UNITS_PER_KM, y: origin.y - dy * MAP_UNITS_PER_KM };
  });

  return all
    .filter((p) => p.km <= radiusKm)
    // Their own area is labelled at the home marker; skip duplicates and labels on top of it.
    .filter((p) => p.km > 1.3 && p.a.name.toLowerCase() !== current)
    .filter((p) => p.x > 60 && p.x < bounds.width - 60 && p.y > 40 && p.y < bounds.height - 20)
    .sort((p, q) => p.km - q.km)
    // Nearest first; drop a label that would overlap one already placed (or the home label).
    .reduce<typeof all>((placed, p) => {
      const clash = [{ x: origin.x, y: origin.y - 120 }, ...placed].some(
        (o) => Math.abs(o.x - p.x) < 8 * Math.max(p.a.name.length, 8) && Math.abs(o.y - p.y) < 28,
      );
      return clash ? placed : [...placed, p];
    }, [])
    .slice(0, max)
    .map((p) => ({ id: p.a.name.toLowerCase().replace(/\s+/g, "-"), name: p.a.name, x: p.x, y: p.y }));
}
