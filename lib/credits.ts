// lib/credits.ts
// Interface de armazenamento trocável (localStorage hoje, Supabase depois).
export type CreditStore = {
  get: () => string | null;
  set: (v: string) => void;
};

export function createCredits(store: CreditStore, initial: number) {
  const read = (): number => {
    const raw = store.get();
    const parsed = raw === null ? NaN : Number(raw);
    if (!Number.isFinite(parsed)) {
      // Sem valor ou storage corrompido: (re)inicializa com o saldo padrão.
      store.set(String(initial));
      return initial;
    }
    return parsed;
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
