"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { DEFAULT_LOCATION, mockNanniesAround } from "@/config/nannies";
import type { MapLocation, NannyMarkerData } from "@/types/nanny";

export type SearchStage = "finding" | "checking" | "done";

export type GeoCoords = { lat: number; lng: number; accuracy?: number };

type DiscoveryContextValue = {
  location: MapLocation;
  setLocation: (location: MapLocation) => void;
  /** The customer's GPS position, only if they allowed location access. */
  coords: GeoCoords | null;
  setCoords: (coords: GeoCoords | null) => void;
  stage: SearchStage;
  nannies: NannyMarkerData[];
  /** Null until the first search completes (avoids SSR/client mismatch). */
  nannyCount: number | null;
};

const DiscoveryContext = createContext<DiscoveryContextValue | null>(null);

const STAGE_MS = { finding: 900, checking: 900 } as const;

/**
 * Selected location + nearby-nanny search state, shared by the header
 * location picker and the map hero.
 */
export function DiscoveryProvider({ children }: { children: ReactNode }) {
  const [location, setLocationState] = useState<MapLocation>(DEFAULT_LOCATION);
  const [coords, setCoords] = useState<GeoCoords | null>(null);
  const [stage, setStage] = useState<SearchStage>("finding");
  const [nannyCount, setNannyCount] = useState<number | null>(null);
  const timers = useRef<number[]>([]);

  const scheduleResults = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [
      window.setTimeout(() => setStage("checking"), STAGE_MS.finding),
      window.setTimeout(() => {
        // Demo mode: random 10–20 so the UI can be reviewed.
        // TODO: Replace demo random count with real available nanny count from backend.
        const demoCount = Math.floor(Math.random() * 11) + 10;
        setNannyCount(demoCount);
        setStage("done");
      }, STAGE_MS.finding + STAGE_MS.checking),
    ];
  }, []);

  const runSearch = useCallback(() => {
    setStage("finding");
    scheduleResults();
  }, [scheduleResults]);

  // Initial search on mount (stage already starts at "finding").
  useEffect(() => {
    scheduleResults();
    return () => timers.current.forEach(clearTimeout);
  }, [scheduleResults]);

  const setLocation = useCallback(
    (next: MapLocation) => {
      setLocationState(next);
      runSearch();
    },
    [runSearch],
  );

  const nannies = useMemo(() => mockNanniesAround(location), [location]);

  const value = useMemo(
    () => ({ location, setLocation, coords, setCoords, stage, nannies, nannyCount }),
    [location, setLocation, coords, stage, nannies, nannyCount],
  );

  return <DiscoveryContext.Provider value={value}>{children}</DiscoveryContext.Provider>;
}

export function useDiscovery() {
  const ctx = useContext(DiscoveryContext);
  if (!ctx) throw new Error("useDiscovery must be used inside <DiscoveryProvider>");
  return ctx;
}
