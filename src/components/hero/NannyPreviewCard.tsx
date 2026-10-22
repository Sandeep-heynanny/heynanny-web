"use client";

import { BadgeCheck, Briefcase, GraduationCap, Heart, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import type { NannyMarkerData } from "@/types/nanny";

/** Trust badges we can back up (replaces star ratings until real reviews exist). */
export function TrustBadges({ className = "" }: { className?: string }) {
  const badges = [
    { icon: GraduationCap, label: "HeyNanny-trained" },
    { icon: ShieldCheck, label: "Background verified" },
    { icon: Sparkles, label: "New on HeyNanny" },
  ];
  return (
    <ul className={`flex flex-wrap gap-1 ${className}`} aria-label="Caregiver badges">
      {badges.map(({ icon: Icon, label }) => (
        <li key={label} className="inline-flex items-center gap-1 rounded-full bg-blush px-2 py-0.5 text-[0.65rem] font-semibold text-plum">
          <Icon className="size-3 text-rose-deep" aria-hidden="true" />
          {label}
        </li>
      ))}
    </ul>
  );
}

export function AvailabilityBadge({ available }: { available: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${available ? "text-[#3f7f52]" : "text-muted"}`}>
      <span className={`size-2 rounded-full ${available ? "bg-success" : "bg-muted/50"}`} aria-hidden="true" />
      {available ? "Available today" : "Available this week"}
    </span>
  );
}

/** Large featured nanny card (desktop map, mobile carousel). */
export function NannyPreviewCard({
  nanny,
  onViewProfile,
  className = "",
}: {
  nanny: NannyMarkerData;
  onViewProfile: (nanny: NannyMarkerData) => void;
  className?: string;
}) {
  const [saved, setSaved] = useState(false);
  return (
    <article className={`rounded-[20px] border border-line bg-paper p-2.5 shadow-lift ${className}`} aria-label={nanny.name}>
      <div className="relative overflow-hidden rounded-[18px] bg-blush">
        <Image src={nanny.photo} alt={`${nanny.name}, verified HeyNanny caregiver`} width={240} height={240} className="aspect-[5/4] w-full object-cover" />
        <button
          type="button"
          onClick={() => setSaved((s) => !s)}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${nanny.name} from saved` : `Save ${nanny.name}`}
          className="absolute right-2.5 top-2.5 grid size-9 place-items-center rounded-full bg-white/90 text-rose-deep shadow-soft transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-plum"
        >
          <Heart className={`size-4 ${saved ? "fill-current" : ""}`} aria-hidden="true" />
        </button>
      </div>
      <div className="px-1.5 pb-1 pt-3">
        <p className="text-[0.95rem] font-bold text-plum">{nanny.name}</p>
        <TrustBadges className="mt-1.5" />
        <ul className="mt-2 space-y-1 text-xs text-muted">
          <li className="flex items-center gap-2">
            <Briefcase className="size-4 text-rose-deep" aria-hidden="true" />
            {nanny.experienceYears} years experience
          </li>
          <li className="flex items-center gap-2">
            <MapPin className="size-4 text-rose-deep" aria-hidden="true" />
            {nanny.distanceKm} km away
          </li>
          <li>
            <AvailabilityBadge available={nanny.availableToday} />
          </li>
        </ul>
        <Button arrow size="sm" className="mt-3 w-full" onClick={() => onViewProfile(nanny)}>
          View Profile
        </Button>
      </div>
    </article>
  );
}

/** Compact card shown behind the featured card for a layered effect. */
export function NannyMiniCard({ nanny, onSelect }: { nanny: NannyMarkerData; onSelect: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(nanny.id)}
      aria-label={`Show ${nanny.name}`}
      className="w-full rounded-[20px] border border-line bg-paper p-2 text-left shadow-soft transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-plum"
    >
      <Image src={nanny.photo} alt={`${nanny.name}, HeyNanny caregiver`} width={160} height={160} className="aspect-square w-full rounded-[14px] bg-blush object-cover" />
      <span className="mt-1.5 block px-1 text-xs font-bold text-plum">{nanny.name}</span>
      <span className="mt-0.5 flex items-center gap-1 px-1 text-xs text-muted">
        <BadgeCheck className="size-3 text-success" aria-hidden="true" /> Verified
      </span>
      <span className="flex items-center gap-1 px-1 text-xs text-muted">
        <MapPin className="size-3 text-rose-deep" aria-hidden="true" /> {nanny.distanceKm} km
      </span>
      <span className="mt-1 block px-1 pb-1">
        <AvailabilityBadge available={nanny.availableToday} />
      </span>
    </button>
  );
}
