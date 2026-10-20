import { ArrowRight } from "lucide-react";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "milk";
type Size = "sm" | "md" | "lg";

const base =
  "group/btn inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap " +
  "transition-[background-color,box-shadow,transform,color] duration-200 ease-out active:scale-[0.97] active:duration-100 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum " +
  "disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100";

const variants: Record<Variant, string> = {
  primary: "bg-plum text-milk shadow-[0_8px_20px_-10px_rgb(33_40_66/0.6)] hover:bg-plum-soft",
  secondary: "bg-paper text-plum ring-1 ring-line hover:bg-white hover:ring-rose/50",
  ghost: "text-plum hover:bg-plum/5",
  milk: "bg-milk text-plum hover:bg-white focus-visible:outline-milk",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-[0.82rem]",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-[0.95rem]",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`.trim();
}

/** Arrow that nudges right on hover of the parent button. */
export function ButtonArrow({ className = "" }: { className?: string }) {
  return (
    <ArrowRight
      aria-hidden="true"
      className={`size-4 transition-transform duration-200 group-hover/btn:translate-x-0.5 ${className}`}
    />
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  arrow?: boolean;
  children: ReactNode;
};

export function Button({ variant, size, arrow, className = "", type = "button", children, ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} {...props}>
      {children}
      {arrow && <ButtonArrow />}
    </button>
  );
}

type LinkButtonProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: Variant;
  size?: Size;
  arrow?: boolean;
};

export function LinkButton({ variant, size, arrow, className = "", children, ...props }: LinkButtonProps) {
  return (
    <a className={buttonClasses(variant, size, className)} {...props}>
      {children}
      {arrow && <ButtonArrow />}
    </a>
  );
}
