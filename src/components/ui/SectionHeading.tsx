import type { ReactNode } from "react";

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`text-xs font-bold uppercase tracking-[0.18em] text-rose-deep ${className}`}>{children}</p>
  );
}

export function SectionHeading({
  id,
  eyebrow,
  title,
  subtitle,
  align = "left",
  tone = "plum",
  className = "",
}: {
  id: string;
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  align?: "left" | "center";
  tone?: "plum" | "milk";
  className?: string;
}) {
  const center = align === "center" ? "text-center mx-auto" : "";
  return (
    <div className={`max-w-2xl ${center} ${className}`}>
      {eyebrow && <Eyebrow className={tone === "milk" ? "!text-blush" : ""}>{eyebrow}</Eyebrow>}
      <h2
        id={id}
        className={`mt-2 font-display text-2xl leading-[1.1] sm:text-[1.75rem] ${tone === "milk" ? "text-milk" : "text-plum"}`}
      >
        {title}
      </h2>
      {subtitle && (
        <p className={`mt-1 text-sm ${tone === "milk" ? "text-blush/90" : "text-muted"}`}>{subtitle}</p>
      )}
    </div>
  );
}
