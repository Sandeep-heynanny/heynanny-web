"use client";

import Image from "next/image";

import { SERVICES } from "@/config/services";
import { formatRs } from "@/lib/format";
import type { BookableServiceId } from "@/types/service";

/** Radio-card picker for the service; Elderly Care is shown but disabled. */
export function ServiceSelector({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (id: BookableServiceId) => void;
  error?: string;
}) {
  return (
    <fieldset aria-describedby={error ? "service-error" : undefined}>
      <legend className="mb-2 text-sm font-semibold text-ink">Service</legend>
      <div className="grid grid-cols-2 gap-2.5">
        {SERVICES.map((s) => {
          const checked = s.id === value;
          const disabled = !s.available;
          return (
            <label
              key={s.id}
              className={`relative flex cursor-pointer items-center gap-2.5 rounded-2xl border bg-white p-2 pr-3 transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blush ${
                checked ? "border-plum ring-1 ring-plum" : "border-line hover:border-rose/60"
              } ${disabled ? "cursor-not-allowed opacity-55" : ""}`}
            >
              <input
                type="radio"
                name="service"
                value={s.id}
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(s.id as BookableServiceId)}
                className="sr-only"
              />
              <Image src={s.image.src} alt={s.image.alt} width={44} height={44} className="size-11 shrink-0 rounded-xl object-cover" />
              <span className="min-w-0">
                <span className="block text-[0.82rem] font-bold leading-tight text-plum">{s.name}</span>
                <span className="mt-0.5 block text-[0.72rem] text-muted">
                  {disabled || s.price === undefined ? "Coming soon" : `${s.priceFrom ? "From " : ""}${formatRs(s.price, false)} + GST`}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {error && (
        <p id="service-error" className="mt-1.5 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </fieldset>
  );
}
