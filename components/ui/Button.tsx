// components/ui/Button.tsx
import { ButtonHTMLAttributes } from "react";

export function Button(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className = "", ...rest } = props;
  return (
    <button
      {...rest}
      className={`rounded-md px-4 py-2 font-medium transition disabled:opacity-50
        disabled:cursor-not-allowed bg-[var(--accent)] text-[#14110f]
        hover:bg-[var(--accent-strong)] ${className}`}
    />
  );
}
