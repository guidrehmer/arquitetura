import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import {
  readSession, writeSession, clearSession, subscribeSession, getServerSnapshot, useSessionValue,
} from "@/lib/session";

describe("lib/session (store)", () => {
  beforeEach(() => sessionStorage.clear());

  it("getServerSnapshot devolve null", () => {
    sessionStorage.setItem("k", JSON.stringify({ a: 1 }));
    expect(getServerSnapshot()).toBeNull();
  });

  it("readSession lê do sessionStorage e devolve o mesmo objeto enquanto o valor não muda", () => {
    sessionStorage.setItem("k", JSON.stringify({ a: 1 }));
    const first = readSession<{ a: number }>("k");
    expect(first).toEqual({ a: 1 });
    expect(readSession("k")).toBe(first);
    sessionStorage.setItem("k", JSON.stringify({ a: 2 }));
    expect(readSession("k")).toEqual({ a: 2 });
  });

  it("readSession devolve null para chave ausente ou JSON corrompido", () => {
    expect(readSession("nada")).toBeNull();
    sessionStorage.setItem("k", "{nope");
    expect(readSession("k")).toBeNull();
  });

  it("writeSession persiste, atualiza o snapshot e notifica; clearSession remove e notifica", () => {
    const cb = vi.fn();
    const unsub = subscribeSession("k", cb);
    const value = { a: 1 };
    writeSession("k", value);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem("k")).toBe(JSON.stringify(value));
    expect(readSession("k")).toBe(value);

    clearSession("k");
    expect(cb).toHaveBeenCalledTimes(2);
    expect(sessionStorage.getItem("k")).toBeNull();
    expect(readSession("k")).toBeNull();

    unsub();
    writeSession("k", 2);
    expect(cb).toHaveBeenCalledTimes(2);
  });

  it("useSessionValue restaura no mount e reage a writeSession/clearSession", () => {
    sessionStorage.setItem("k", JSON.stringify("persistido"));
    const { result } = renderHook(() => useSessionValue<string>("k"));
    expect(result.current).toBe("persistido");
    act(() => writeSession("k", "novo"));
    expect(result.current).toBe("novo");
    act(() => clearSession("k"));
    expect(result.current).toBeNull();
  });
});

describe("useSessionValue na hidratação", () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  function View() {
    const v = useSessionValue<string>("k");
    return <p>{v ?? "vazio"}</p>;
  }

  it("HTML do servidor é 'vazio', hidrata sem aviso e depois mostra o valor do sessionStorage", async () => {
    const html = renderToString(<View />);
    expect(html).toContain("vazio");

    sessionStorage.setItem("k", JSON.stringify("persistido"));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);
    await act(async () => { hydrateRoot(container, <View />); });

    expect(container.textContent).toBe("persistido");
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });
});
