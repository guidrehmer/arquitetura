// lib/store.ts
// Saldo de tokens do usuário. A fonte de verdade é o servidor (profiles.credits):
// as rotas de API debitam e devolvem `balance`; aqui só espelhamos o valor.
import { create } from "zustand";

type AppState = {
  balance: number | null; // null = ainda não carregado / indisponível
  setBalance: (n: number) => void;
  refreshBalance: () => Promise<void>; // GET /api/me; em falha mantém o valor atual
};

export const useApp = create<AppState>((set) => ({
  balance: null,
  setBalance: (n) => set({ balance: n }),
  refreshBalance: async () => {
    try {
      const res = await fetch("/api/me");
      if (!res.ok) return;
      const data = (await res.json()) as { credits?: unknown } | null;
      if (data && typeof data.credits === "number") set({ balance: data.credits });
    } catch {
      // sem rede / storage indisponível: mantém o saldo atual
    }
  },
}));
