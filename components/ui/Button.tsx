import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

// Shared buttons. Teal primary, quiet secondary. No red: nothing here should look like an alarm.
type Variant = "primary" | "secondary" | "quiet";

export function buttonClass(variant: Variant = "primary", extra = "") {
  const base =
    "inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-medium transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";
  const styles: Record<Variant, string> = {
    primary: "bg-primary text-white hover:opacity-90",
    secondary: "border border-line bg-surface text-ink hover:bg-primary-soft",
    quiet: "text-primary hover:bg-primary-soft",
  };
  return `${base} ${styles[variant]} ${extra}`;
}

export function Button({
  variant,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button {...props} className={buttonClass(variant, className)} />;
}

export function ButtonLink({
  href,
  variant,
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, className)}>
      {children}
    </Link>
  );
}
