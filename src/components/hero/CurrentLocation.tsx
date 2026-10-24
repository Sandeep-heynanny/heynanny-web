"use client";

import { MapPin } from "lucide-react";
import { useEffect, useRef } from "react";

import { areaForCoords, DEFAULT_LOCATION } from "@/config/nannies";
import { reverseGeocode } from "@/lib/reverse-geocode";
import { useDiscovery } from "@/providers/DiscoveryProvider";

/**
 * Asks for the browser location once on load and shows the detected area.
 * If permission is refused or anything fails, it renders nothing and the
 * page carries on with the default view.
 */
export function CurrentLocation({ compact = false }: { compact?: boolean }) {
  const { location, setLocation, setCoords } = useDiscovery();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const c = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy),
        };
        setCoords(c);
        const mapArea = areaForCoords(c); // positions the stylised map if they're in a known area
        const place = await reverseGeocode(c.lat, c.lng);
        setLocation({ ...mapArea, name: place?.area ?? mapArea.name, city: place?.city });
      },
      () => {
        /* permission refused or unavailable: leave the default view as is */
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  }, [setCoords, setLocation]);

  // Nothing detected (yet, or permission refused): show nothing.
  if (location.id === DEFAULT_LOCATION.id) return null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-paper/90 font-semibold text-plum shadow-soft ${
        compact ? "h-9 max-w-[9rem] px-3 text-[0.82rem]" : "h-10 max-w-[14rem] px-4 text-[0.82rem]"
      }`}
      title={location.city && location.city !== location.name ? `${location.name}, ${location.city}` : location.name}
    >
      <MapPin className="size-4 shrink-0 text-rose-deep" aria-hidden="true" />
      <span className="truncate">{location.name}</span>
    </span>
  );
}
