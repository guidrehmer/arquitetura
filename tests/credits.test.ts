import { describe, it, expect, beforeEach } from "vitest";
import { createCredits } from "@/lib/credits";

// store em memória para teste (interface trocável)
function memStore() {
  let v: string | null = null;
  return {
    get: () => v,
    set: (x: string) => { v = x; },
  };
}

describe("createCredits", () => {
  let store: ReturnType<typeof memStore>;
  beforeEach(() => { store = memStore(); });

  it("inicia com o saldo padrão", () => {
    const c = createCredits(store, 100);
    expect(c.balance()).toBe(100);
  });

  it("debita quando há saldo suficiente", () => {
    const c = createCredits(store, 100);
    expect(c.debit(30)).toBe(true);
    expect(c.balance()).toBe(70);
  });

  it("não debita e mantém saldo quando insuficiente", () => {
    const c = createCredits(store, 10);
    expect(c.debit(30)).toBe(false);
    expect(c.balance()).toBe(10);
  });

  it("persiste o saldo no store", () => {
    const c = createCredits(store, 100);
    c.debit(5);
    const c2 = createCredits(store, 100); // relê do store
    expect(c2.balance()).toBe(95);
  });
});
