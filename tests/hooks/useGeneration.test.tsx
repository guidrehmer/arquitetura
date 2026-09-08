import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useGeneration } from "@/hooks/useGeneration";
import { useApp } from "@/lib/store";
import { generate } from "@/lib/llm/client";
import { toList } from "@/lib/parse/list";

vi.mock("@/lib/llm/client", () => ({ generate: vi.fn() }));
const generateMock = vi.mocked(generate);

type R = { briefing: string; perguntas: string[] };
const TAGS = ["BRIEFING", "PERGUNTAS"] as const;
const REQUIRED = ["BRIEFING"] as const;
const toResult = (b: Record<string, string>, raw: string): R => ({
  briefing: b.BRIEFING ?? raw,
  perguntas: toList(b.PERGUNTAS),
});
const opts = { slug: "briefing" as const, tags: TAGS, required: REQUIRED, toResult };

describe("useGeneration", () => {
  beforeEach(() => {
    sessionStorage.clear();
    generateMock.mockReset();
    useApp.setState({ balance: null });
  });

  it("sucesso preenche result, missing e atualiza o saldo", async () => {
    generateMock.mockResolvedValue({ text: "[BRIEFING]\nTexto\n[PERGUNTAS]\n- a\n- b", balance: 90 });
    const { result } = renderHook(() => useGeneration<Record<string, unknown>, R>(opts));
    expect(result.current.cost).toBe(8);
    expect(result.current.result).toBeNull();

    await act(() => result.current.run({ cliente: "x" }));

    expect(generateMock).toHaveBeenCalledWith("briefing", { cliente: "x" });
    expect(result.current.result).toEqual({ briefing: "Texto", perguntas: ["a", "b"] });
    expect(result.current.missing).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(useApp.getState().balance).toBe(90);
    expect(JSON.parse(sessionStorage.getItem("gen:briefing")!)).toEqual({
      result: { briefing: "Texto", perguntas: ["a", "b"] }, missing: [],
    });
  });

  it("marca blocos obrigatórios ausentes em missing e não altera o saldo sem balance", async () => {
    useApp.setState({ balance: 50 });
    generateMock.mockResolvedValue({ text: "sem tags" });
    const { result } = renderHook(() => useGeneration<Record<string, unknown>, R>(opts));
    await act(() => result.current.run({}));
    expect(result.current.result).toEqual({ briefing: "sem tags", perguntas: [] });
    expect(result.current.missing).toEqual(["BRIEFING"]);
    expect(useApp.getState().balance).toBe(50);
  });

  it("falha define error e mantém o result anterior", async () => {
    generateMock.mockResolvedValueOnce({ text: "[BRIEFING]\nAntigo" });
    const { result } = renderHook(() => useGeneration<Record<string, unknown>, R>(opts));
    await act(() => result.current.run({}));
    expect(result.current.result?.briefing).toBe("Antigo");

    generateMock.mockRejectedValueOnce(new Error("Saldo de tokens insuficiente."));
    await act(() => result.current.run({}));
    expect(result.current.error).toBe("Saldo de tokens insuficiente.");
    expect(result.current.result?.briefing).toBe("Antigo");
    expect(result.current.loading).toBe(false);
  });

  it("restaura result e missing de sessionStorage no mount", () => {
    sessionStorage.setItem("gen:briefing", JSON.stringify({
      result: { briefing: "Persistido", perguntas: ["q"] }, missing: ["X"],
    }));
    const { result } = renderHook(() => useGeneration<Record<string, unknown>, R>(opts));
    expect(result.current.result).toEqual({ briefing: "Persistido", perguntas: ["q"] });
    expect(result.current.missing).toEqual(["X"]);
  });

  it("ignora sessionStorage corrompido", () => {
    sessionStorage.setItem("gen:briefing", "{nope");
    const { result } = renderHook(() => useGeneration<Record<string, unknown>, R>(opts));
    expect(result.current.result).toBeNull();
  });

  it("reset limpa estado e a chave persistida", async () => {
    generateMock.mockResolvedValue({ text: "[BRIEFING]\nTexto" });
    const { result } = renderHook(() => useGeneration<Record<string, unknown>, R>(opts));
    await act(() => result.current.run({}));
    expect(sessionStorage.getItem("gen:briefing")).not.toBeNull();

    act(() => result.current.reset());
    expect(result.current.result).toBeNull();
    expect(result.current.missing).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(sessionStorage.getItem("gen:briefing")).toBeNull();
  });
});
