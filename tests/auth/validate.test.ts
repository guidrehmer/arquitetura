// tests/auth/validate.test.ts
import { describe, it, expect } from "vitest";
import { validateNewUser } from "@/lib/auth/validate";

describe("validateNewUser", () => {
  it("aceita email válido e senha >= 8", () => {
    expect(validateNewUser({ email: "a@b.com", password: "12345678" }))
      .toEqual({ ok: true });
  });
  it("rejeita email inválido", () => {
    expect(validateNewUser({ email: "invalido", password: "12345678" }))
      .toEqual({ ok: false, error: "E-mail inválido." });
  });
  it("rejeita senha curta", () => {
    expect(validateNewUser({ email: "a@b.com", password: "123" }))
      .toEqual({ ok: false, error: "A senha deve ter ao menos 8 caracteres." });
  });
});
