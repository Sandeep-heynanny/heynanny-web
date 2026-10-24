"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Crosshair, LoaderCircle, MapPin, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { areaForCoords, LOCATIONS } from "@/config/nannies";
import { useDiscovery } from "@/providers/DiscoveryProvider";

/**
 * Location pill + searchable area list, with an optional "Use my current
 * location" (browser permission). The GPS position is kept in DiscoveryProvider
 * and attached to the booking. Suggestions are a static list for now.
 */
export function LocationSelector({ compact = false }: { compact?: boolean }) {
  const { location, setLocation, setCoords } = useDiscovery();
  const [geo, setGeo] = useState<"idle" | "locating" | "denied" | "error">("idle");

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const inputId = useId();

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    // The city-wide "Bangalore" entry is the default view only; list areas.
    return LOCATIONS.filter((l) => l.id !== "bangalore" && (!q || l.name.toLowerCase().includes(q)));
  }, [query]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const close = (restoreFocus = true) => {
    setOpen(false);
    setQuery("");
    setActive(0);
    if (restoreFocus) buttonRef.current?.focus();
  };

  const useMyLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeo("error");
      return;
    }
    setGeo("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy),
        };
        setCoords(c);
        setLocation(areaForCoords(c));
        setGeo("idle");
        close();
      },
      (err) => setGeo(err.code === err.PERMISSION_DENIED ? "denied" : "error"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  const choose = (index: number) => {
    const next = results[index];
    if (!next) return;
    setLocation(next);
    setCoords(null); // a picked area replaces the GPS position
    close();
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-paper/90 font-semibold text-plum shadow-soft transition hover:border-rose/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
          compact ? "h-9 max-w-[9rem] px-3 text-[0.82rem]" : "h-10 px-4 text-[0.82rem]"
        }`}
      >
        <MapPin className="size-4 shrink-0 text-rose-deep" aria-hidden="true" />
        <span className="truncate">{location.name}</span>
        <span className="sr-only">, change location</span>
        <ChevronDown className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-x-4 top-[4.25rem] z-50 rounded-3xl border border-line bg-paper p-3 shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80"
          >
            <label htmlFor={inputId} className="sr-only">
              Search your location
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                ref={inputRef}
                id={inputId}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={results[active] ? `${listId}-${results[active].id}` : undefined}
                placeholder="Search your location"
                autoComplete="off"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActive((a) => Math.min(a + 1, results.length - 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActive((a) => Math.max(a - 1, 0));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    choose(active);
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    close();
                  }
                }}
                className="h-11 w-full rounded-2xl border border-line bg-white pl-10 pr-3 text-[0.95rem] text-ink placeholder:text-muted/70 focus:border-rose focus:outline-none focus:ring-4 focus:ring-blush"
              />
            </div>
            <button
              type="button"
              onClick={useMyLocation}
              disabled={geo === "locating"}
              className="mt-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-plum transition hover:bg-blush/60 focus-visible:outline-2 focus-visible:outline-plum disabled:opacity-70"
            >
              {geo === "locating" ? (
                <LoaderCircle className="size-4 animate-spin text-rose-deep" aria-hidden="true" />
              ) : (
                <Crosshair className="size-4 text-rose-deep" aria-hidden="true" />
              )}
              {geo === "locating" ? "Getting your location…" : "Use my current location"}
            </button>
            {(geo === "denied" || geo === "error") && (
              <p role="status" className="px-3 pb-1 text-xs text-muted">
                {geo === "denied"
                  ? "Location permission wasn't given. Pick your area below instead."
                  : "Couldn't get your location. Pick your area below instead."}
              </p>
            )}
            <p className="px-2 pb-1 pt-3 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-muted">Popular areas</p>
            <ul id={listId} role="listbox" aria-label="Areas" className="max-h-64 overflow-y-auto">
              {results.length === 0 && <li className="px-3 py-3 text-sm text-muted">No areas match “{query}”.</li>}
              {results.map((l, i) => (
                <li
                  key={l.id}
                  id={`${listId}-${l.id}`}
                  role="option"
                  aria-selected={l.id === location.id}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => choose(i)}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-plum ${
                    i === active ? "bg-blush/60" : ""
                  }`}
                >
                  <MapPin className="size-4 text-rose" aria-hidden="true" />
                  <span className="flex-1">{l.name}</span>
                  {l.id === location.id && <span className="text-xs font-semibold text-rose-deep">Selected</span>}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
