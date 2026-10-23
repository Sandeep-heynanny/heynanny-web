"use client";

import { CircleCheck, Crosshair, LoaderCircle, MapPin } from "lucide-react";
import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import type { BookingFormValues, BookingInput } from "@/lib/booking-schema";

type Status = "idle" | "locating" | "denied" | "error";

/**
 * Optional: the customer can share their exact location with the booking.
 * The browser asks for permission first; nothing is saved unless they allow it.
 */
export function LocationShare() {
  const { control, setValue } = useFormContext<BookingFormValues, unknown, BookingInput>();
  const location = useWatch({ control, name: "location" });
  const [status, setStatus] = useState<Status>("idle");

  const share = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("error");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue(
          "location",
          {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            accuracy: Math.round(pos.coords.accuracy),
          },
          { shouldDirty: true },
        );
        setStatus("idle");
      },
      (err) => setStatus(err.code === err.PERMISSION_DENIED ? "denied" : "error"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  if (location) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-success/40 bg-success/10 px-4 py-3 text-sm">
        <p className="flex items-center gap-2 font-semibold text-plum">
          <CircleCheck className="size-4 shrink-0 text-success" aria-hidden="true" />
          Location shared{location.accuracy ? ` (within ~${location.accuracy} m)` : ""}
        </p>
        <span className="flex shrink-0 items-center gap-3 text-xs font-bold">
          <a
            href={`https://www.google.com/maps?q=${location.lat},${location.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-plum underline decoration-rose underline-offset-4"
          >
            View
          </a>
          <button
            type="button"
            onClick={() => setValue("location", undefined, { shouldDirty: true })}
            className="text-plum underline decoration-rose underline-offset-4"
          >
            Remove
          </button>
        </span>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={share}
        disabled={status === "locating"}
        className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-plum/30 bg-white px-4 py-3 text-left text-sm transition hover:border-plum/60 hover:bg-blush/30 focus-visible:outline-2 focus-visible:outline-plum disabled:opacity-70"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blush text-plum">
          {status === "locating" ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Crosshair className="size-4" aria-hidden="true" />
          )}
        </span>
        <span>
          <span className="block font-bold text-plum">{status === "locating" ? "Getting your location…" : "Share my current location"}</span>
          <span className="block text-xs text-muted">Optional. Helps us match nearby nannies and confirm travel distance.</span>
        </span>
      </button>
      {(status === "denied" || status === "error") && (
        <p role="status" className="mt-1.5 flex items-start gap-1.5 text-xs text-muted">
          <MapPin className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {status === "denied"
            ? "Location permission was not given. That's fine: we'll use the address above. To share it later, allow location for heynanny.in in your browser settings."
            : "We couldn't get your location. That's fine: we'll use the address above."}
        </p>
      )}
    </div>
  );
}
