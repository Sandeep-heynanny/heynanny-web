"use client";

import { AnimatePresence, motion } from "framer-motion";
import { House } from "lucide-react";

import {
  MAP_BLOCKS,
  MAP_HEIGHT,
  MAP_LABELS,
  MAP_LAKES,
  MAP_MAJOR,
  MAP_MINOR,
  MAP_PARKS,
  MAP_TREES,
  MAP_WIDTH,
} from "@/components/hero/map-geometry";
import { NannyMarker } from "@/components/hero/NannyMarker";
import { LOCATIONS } from "@/config/nannies";
import { useElementSize } from "@/hooks/useElementSize";
import type { SearchStage } from "@/providers/DiscoveryProvider";
import type { AreaLabel } from "@/config/areas";
import type { MapLocation, NannyMarkerData } from "@/types/nanny";

export type NearbyNannyMapProps = {
  selectedLocation: MapLocation;
  nannyMarkers: NannyMarkerData[];
  selectedNannyId?: string;
  onSelectNanny?: (id: string) => void;
  /** Multiplier on the location's own zoom (zoom controls). */
  zoom?: number;
  /** Where the selected location sits in the viewport (0–1 fractions). */
  focus?: { x: number; y: number };
  maxMarkers?: number;
  stage?: SearchStage;
  className?: string;
  /**
   * Area names around the visitor's real location. When given, they replace
   * the default Bengaluru labels and landmarks.
   */
  areaLabels?: AreaLabel[];
};

/**
 * Provider-independent, stylised map. Renders a soft brand-coloured SVG map
 * and positions nanny markers relative to the selected location.
 *
 * To move to Google Maps / Mapbox later, keep this component's props and swap
 * the SVG world for the provider's map, projecting marker lat/lng instead of
 * the `dx/dy` offsets used here.
 */
export function NearbyNannyMap({
  selectedLocation,
  nannyMarkers,
  selectedNannyId,
  onSelectNanny = () => {},
  zoom = 1,
  focus = { x: 0.5, y: 0.5 },
  maxMarkers = 8,
  stage = "done",
  className = "",
  areaLabels,
}: NearbyNannyMapProps) {
  const [ref, size] = useElementSize<HTMLDivElement>();

  // Base scale keeps the map legible on small screens.
  const base = size.width < 640 ? 0.8 : size.width < 1100 ? 0.95 : 1.05;
  const scale = base * selectedLocation.zoom * zoom;
  const x = size.width * focus.x - selectedLocation.x * scale;
  const y = size.height * focus.y - selectedLocation.y * scale;
  const showMarkers = stage !== "finding";
  const markers = nannyMarkers.slice(0, maxMarkers);

  return (
    <div ref={ref} className={`overflow-hidden bg-map-land ${className || "relative"}`}>
      {size.width > 0 && (
        <motion.div
          className="absolute left-0 top-0"
          style={{ width: MAP_WIDTH, height: MAP_HEIGHT, originX: 0, originY: 0 }}
          initial={false}
          animate={{ x, y, scale }}
          transition={{ type: "spring", stiffness: 60, damping: 20, mass: 1 }}
        >
          <MapArtwork currentId={selectedLocation.id} areaLabels={areaLabels} home={selectedLocation} />

          {/* Selected location: plum home marker with a soft blush radius */}
          <div
            className="pointer-events-none absolute"
            style={{ left: selectedLocation.x, top: selectedLocation.y }}
            aria-hidden="true"
          >
            <svg width="520" height="520" viewBox="-260 -260 520 520" className="absolute -left-[260px] -top-[260px] overflow-visible">
              <circle r="230" fill="var(--color-blush)" opacity="0.35" />
              <circle r="150" fill="var(--color-blush)" opacity="0.5" />
              <circle r="90" fill="var(--color-blush)" opacity="0.8" className="radar" />
              <circle r="78" fill="var(--color-blush)" />
            </svg>
            <div style={{ transform: `scale(${1 / scale})` }} className="absolute -left-8 -top-8 grid size-16 place-items-center">
              <span className="grid size-16 place-items-center rounded-full bg-plum text-milk shadow-[0_12px_30px_-10px_rgb(33_40_66/0.7)] ring-4 ring-milk">
                <House className="size-7" strokeWidth={1.8} />
              </span>
            </div>
          </div>

          <AnimatePresence>
            {showMarkers &&
              markers.map((n, i) => (
                <div
                  key={`${selectedLocation.id}-${n.id}`}
                  className="absolute"
                  style={{ left: selectedLocation.x + n.dx, top: selectedLocation.y + n.dy }}
                >
                  <NannyMarker
                    nanny={n}
                    index={i}
                    selected={n.id === selectedNannyId}
                    onSelect={onSelectNanny}
                    inverseScale={1 / scale}
                  />
                </div>
              ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}

function MapArtwork({
  currentId,
  areaLabels,
  home,
}: {
  currentId: string;
  areaLabels?: AreaLabel[];
  home: MapLocation;
}) {
  return (
    <svg
      width={MAP_WIDTH}
      height={MAP_HEIGHT}
      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      className="absolute inset-0"
      aria-hidden="true"
      focusable="false"
    >
      <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="var(--color-map-land)" />
      <g fill="var(--color-map-block)" opacity="0.9">
        {MAP_BLOCKS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g fill="none" stroke="var(--color-map-road)" strokeWidth="5" strokeLinecap="round" opacity="0.95">
        {MAP_MINOR.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g fill="var(--color-map-park)">
        {MAP_PARKS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g fill="#d8d9bf">
        {MAP_TREES.map(([tx, ty], i) => (
          <g key={i} transform={`translate(${tx} ${ty})`}>
            <circle r="6" cy="-4" />
            <rect x="-1.2" y="0" width="2.4" height="6" rx="1" />
          </g>
        ))}
      </g>
      <g fill="var(--color-map-water)">
        {MAP_LAKES.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g stroke="var(--color-map-casing)" strokeWidth="17">
          {MAP_MAJOR.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        <g stroke="var(--color-map-road)" strokeWidth="12">
          {MAP_MAJOR.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </g>
      <g className="font-sans" textAnchor="middle">
        {areaLabels ? (
          <>
            {areaLabels.map((l) => (
              <text key={l.id} x={l.x} y={l.y} fontSize="17" fontWeight="600" letterSpacing="0.5" fill="var(--color-plum)" opacity="0.4">
                {l.name}
              </text>
            ))}
            {/* The visitor's own area, just above the home marker */}
            <text x={home.x} y={home.y - 120} fontSize="19" fontWeight="700" letterSpacing="0.5" fill="var(--color-plum)" opacity="0.75">
              {home.name}
            </text>
          </>
        ) : (
          <>
            {MAP_LABELS.map((l) => (
              <text
                key={l.text}
                x={l.x}
                y={l.y}
                fontSize="15"
                fontStyle="italic"
                fill={l.kind === "water" ? "#7d9290" : "#8f927a"}
                opacity="0.75"
              >
                {l.text}
              </text>
            ))}
            {LOCATIONS.filter((l) => l.id !== "bangalore").map((l) => (
              <text
                key={l.id}
                x={l.x}
                y={l.y - 110}
                fontSize="17"
                fontWeight="600"
                letterSpacing="0.5"
                fill="var(--color-plum)"
                opacity={l.id === currentId ? 0.7 : 0.38}
              >
                {l.name}
              </text>
            ))}
          </>
        )}
      </g>
    </svg>
  );
}
