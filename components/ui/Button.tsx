// components/ui/Button.tsx
import { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-[var(--accent)] text-[#14110f] hover:bg-[var(--accent-strong)]",
  secondary: "bg-transparent border border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]",
  danger: "bg-transparent text-[var(--danger)] hover:underline",
};

export function Button(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const { className = "", variant = "primary", ...rest } = props;
  return (
    <button
      {...rest}
      className={`inline-flex min-h-[44px] items-center justify-center rounded-md px-4 py-2
        font-medium transition disabled:opacity-50 disabled:cursor-not-allowed
        ${VARIANTS[variant]} ${className}`}
    />
  );
}
