// tests/auth/guards.test.ts
import { describe, it, expect } from "vitest";
import { requireUser, requireAdmin } from "@/lib/auth/guards";

describe("requireUser", () => {
  it("permite quando há usuário", () => {
    expect(requireUser({ id: "1", email: "a@b.com" })).toEqual({ ok: true });
  });
  it("redireciona para /login sem usuário", () => {
    expect(requireUser(null)).toEqual({ ok: false, redirect: "/login" });
  });
});

describe("requireAdmin", () => {
  it("permite admin", () => {
    expect(requireAdmin({ id: "1", email: "a@b.com" }, { id: "1", is_admin: true }))
      .toEqual({ ok: true });
  });
  it("redireciona /login sem usuário", () => {
    expect(requireAdmin(null, null)).toEqual({ ok: false, redirect: "/login" });
  });
  it("redireciona /render para usuário comum", () => {
    expect(requireAdmin({ id: "1", email: "a@b.com" }, { id: "1", is_admin: false }))
      .toEqual({ ok: false, redirect: "/render" });
  });
});
