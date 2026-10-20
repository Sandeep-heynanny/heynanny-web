import { FootprintPair } from "@/components/ui/Footprints";

type Size = "xs" | "sm" | "md";

const sizes: Record<Size, string> = {
  xs: "h-4 w-5",
  sm: "h-5 w-6",
  md: "h-10 w-12",
};

/**
 * Small reusable loading indicator: two footprints taking alternating steps.
 * Never used as a full-screen loader.
 */
export function FootstepLoader({
  label,
  size = "sm",
  className = "",
  tone = "rose",
}: {
  label?: string;
  size?: Size;
  className?: string;
  tone?: "rose" | "milk" | "plum";
}) {
  const color = tone === "milk" ? "text-milk" : tone === "plum" ? "text-plum" : "text-footstep";
  return (
    <span role="status" aria-live="polite" className={`inline-flex items-center gap-2 ${className}`}>
      <FootprintPair stepping className={`${sizes[size]} ${color}`} />
      {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
    </span>
  );
}
