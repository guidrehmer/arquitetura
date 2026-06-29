// components/ui/Card.tsx
import { HTMLAttributes } from "react";

export function Card(props: HTMLAttributes<HTMLDivElement>) {
  const { className = "", ...rest } = props;
  return (
    <div
      {...rest}
      className={`rounded-lg border border-[var(--border)] bg-[var(--surface)]
        p-5 ${className}`}
    />
  );
}
