// lib/credits.ts
// Interface de armazenamento trocável (localStorage hoje, Supabase depois).
export type CreditStore = {
  get: () => string | null;
  set: (v: string) => void;
};

export function createCredits(store: CreditStore, initial: number) {
  const read = (): number => {
    const raw = store.get();
    if (raw === null) {
      store.set(String(initial));
      return initial;
    }
    return Number(raw);
  };

  return {
    balance: () => read(),
    // Debita só se houver saldo. Retorna true em sucesso. Nunca fica negativo.
    debit: (amount: number): boolean => {
      const cur = read();
      if (cur < amount) return false;
      store.set(String(cur - amount));
      return true;
    },
  };
}

// Adaptador localStorage para uso no app (não usado nos testes).
export const localStorageStore = (key = "credits"): CreditStore => ({
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(key)),
  set: (v) => { if (typeof window !== "undefined") localStorage.setItem(key, v); },
});
