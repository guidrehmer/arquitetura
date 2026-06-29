// lib/store.ts
import { create } from "zustand";
import { createCredits, localStorageStore } from "@/lib/credits";

const INITIAL_TOKENS = 100;
const credits = createCredits(localStorageStore(), INITIAL_TOKENS);

type AppState = {
  balance: number;
  refreshBalance: () => void;
  charge: (amount: number) => boolean; // debita; false se insuficiente
};

export const useApp = create<AppState>((set) => ({
  // Estado inicial determinístico p/ evitar mismatch de hidratação SSR;
  // o saldo real do localStorage é carregado via refreshBalance() no mount.
  balance: INITIAL_TOKENS,
  refreshBalance: () => set({ balance: credits.balance() }),
  charge: (amount) => {
    const ok = credits.debit(amount);
    if (ok) set({ balance: credits.balance() });
    return ok;
  },
}));
