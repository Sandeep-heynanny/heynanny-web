/**
 * Turn GPS coordinates into a neighbourhood + city, e.g. "HSR Layout" / "Bengaluru".
 *
 * 1. OpenStreetMap Nominatim (suburb / neighbourhood level). Free, no key;
 *    fine for one lookup per visitor (their policy: max ~1 request/second, no autocomplete).
 * 2. Fallback: BigDataCloud's free client endpoint, using its most detailed area.
 *
 * The result is cached for the browser session. Returns null on any failure
 * so callers can simply carry on without a name.
 */
export type ReversePlace = { area: string; city?: string };

const CACHE_KEY = "hn_place_v1";
const clean = (s?: string) => (s ?? "").trim() || undefined;

async function fromOsm(lat: number, lng: number): Promise<ReversePlace | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1&accept-language=en`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return null;
  const a = ((await res.json()) as { address?: Record<string, string> }).address ?? {};
  const city = clean(a.city) ?? clean(a.town) ?? clean(a.state_district) ?? clean(a.county);
  const area = clean(a.suburb) ?? clean(a.neighbourhood) ?? clean(a.quarter) ?? clean(a.city_district) ?? clean(a.village);
  return area ? { area, city } : null;
}

type BdcEntry = { name?: string; order?: number };
async function fromBigDataCloud(lat: number, lng: number): Promise<ReversePlace | null> {
  const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return null;
  const d = (await res.json()) as {
    locality?: string;
    city?: string;
    localityInfo?: { administrative?: BdcEntry[]; informative?: BdcEntry[] };
  };
  const city = clean(d.city);
  // Most detailed named area that isn't just the city / district again.
  const entries = [...(d.localityInfo?.administrative ?? []), ...(d.localityInfo?.informative ?? [])]
    .filter((e) => clean(e.name) && (e.order ?? 0) >= 8)
    .filter((e) => !city || !e.name!.toLowerCase().includes(city.toLowerCase()))
    .sort((x, y) => (y.order ?? 0) - (x.order ?? 0));
  const area = clean(entries[0]?.name) ?? clean(d.locality) ?? city;
  return area ? { area, city } : null;
}

export async function reverseGeocode(lat: number, lng: number): Promise<ReversePlace | null> {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`; // ~100 m
  try {
    const hit = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? "null") as { key: string; place: ReversePlace } | null;
    if (hit?.key === key) return hit.place;
  } catch {
    /* storage unavailable */
  }

  let place: ReversePlace | null = null;
  try {
    place = await fromOsm(lat, lng);
  } catch {
    /* try the fallback */
  }
  if (!place) {
    try {
      place = await fromBigDataCloud(lat, lng);
    } catch {
      place = null;
    }
  }

  if (place) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ key, place }));
    } catch {
      /* storage unavailable */
    }
  }
  return place;
}
