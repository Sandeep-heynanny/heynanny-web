import { ArrowRight } from "lucide-react";
import Image from "next/image";

import { formatRs } from "@/lib/format";
import type { Service } from "@/types/service";

function PriceLine({ service }: { service: Service }) {
  if (service.price === undefined) return null;
  // Plans: say the price is HeyNanny's fee and show the nanny's salary beside it,
  // so the two aren't confused. Flexi Care keeps its per-day price.
  if (service.nannySalary) {
    return (
      <div className="mt-1.5">
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-[0.68rem] text-muted">HeyNanny fee {service.priceFrom ? "from" : ""}</span>
          <span className="text-[0.82rem] font-bold text-plum">{formatRs(service.price, false)}</span>
          <span className="text-[0.68rem] text-muted">+ GST</span>
        </p>
        <p className="text-[0.68rem] text-muted">
          Nanny salary <span className="font-semibold text-plum">{service.nannySalary}</span>
        </p>
      </div>
    );
  }
  return (
    <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
      <span className="text-[0.82rem] font-bold text-plum">
        {service.priceFrom ? "From " : ""}
        {formatRs(service.price, false)}
      </span>
      <span className="text-[0.68rem] text-muted">+ GST</span>
    </p>
  );
}

export function ServiceCard({ service, onBook }: { service: Service; onBook: (service: Service) => void }) {
  if (!service.available) {
    return (
      <div
        aria-disabled="true"
        aria-label={`${service.name}, coming soon, not bookable yet`}
        role="group"
        className="relative flex h-full cursor-not-allowed flex-col rounded-[18px] border border-line bg-paper/70 p-2.5"
      >
        <div className="relative overflow-hidden rounded-[14px]">
          <Image
            src={service.image.src}
            alt={service.image.alt}
            width={480}
            height={480}
            className="aspect-[16/11] w-full object-cover opacity-55 grayscale-[45%]"
          />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-paper px-3 py-1.5 text-xs font-bold text-plum shadow-soft">
            Coming Soon
          </span>
        </div>
        <div className="flex flex-1 items-end justify-between gap-3 px-1 pb-0.5 pt-2.5">
          <div className="opacity-70">
            <h3 className="text-[0.82rem] font-bold text-plum">{service.name}</h3>
            <p className="mt-0.5 line-clamp-2 min-h-[2.4em] text-[0.7rem] leading-snug text-muted">{service.tagline}</p>
            <p className="mt-1.5 text-xs font-bold uppercase tracking-[0.14em] text-rose-deep">Coming soon</p>
          </div>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-beige text-muted/50" aria-hidden="true">
            <ArrowRight className="size-4" />
          </span>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onBook(service)}
      aria-label={`Book ${service.name}${service.price !== undefined ? `, ${service.nannySalary ? "HeyNanny fee " : ""}${service.priceFrom ? "from " : ""}${formatRs(service.price, false)} plus GST${service.nannySalary ? `, nanny salary ${service.nannySalary}` : ""}` : ""}`}
      className="group relative flex h-full w-full flex-col rounded-[18px] border border-line bg-paper p-2.5 text-left shadow-soft transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-[3px] hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
    >
      <div className="relative overflow-hidden rounded-[14px] bg-blush">
        <Image
          src={service.image.src}
          alt={service.image.alt}
          width={480}
          height={480}
          className="aspect-[16/11] w-full object-cover transition-transform duration-[250ms] ease-out group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-1 items-end justify-between gap-3 px-1 pb-0.5 pt-2.5">
        <div>
          <h3 className="text-[0.82rem] font-bold text-plum">{service.name}</h3>
          <p className="mt-0.5 line-clamp-2 min-h-[2.4em] text-[0.7rem] leading-snug text-muted">{service.tagline}</p>
          <PriceLine service={service} />
        </div>
        <span
          className="grid size-8 shrink-0 place-items-center rounded-full bg-blush text-rose-deep transition-colors duration-200 group-hover:bg-plum group-hover:text-milk"
          aria-hidden="true"
        >
          <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}
