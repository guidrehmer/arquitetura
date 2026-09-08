// hooks/useFormState.ts
"use client";
import { useState } from "react";

export function useFormState<T extends object>(initial: T) {
  const [input, setInput] = useState<T>(initial);
  const set = (k: keyof T) => (e: { target: { value: string } }) =>
    setInput((p) => ({ ...p, [k]: e.target.value }));
  return { input, setInput, set };
}
