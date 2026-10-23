import Image from "next/image";

/**
 * The ORIGINAL Hey Nanny logo asset (transparent PNG), recoloured to the
 * navy brand colour #324667 (Oct 2026). Do not recreate or restyle it.
 * Intrinsic size is 610×507.
 */
export function Logo({ className = "h-12 w-auto", priority = false }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/assets/brand/hey-nanny-logo-navy.png"
      alt="Hey Nanny"
      width={610}
      height={507}
      priority={priority}
      className={className}
    />
  );
}
