import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RenderModule } from "@/modules/render/RenderModule";
import { useApp } from "@/lib/store";
import { generate } from "@/lib/llm/client";

vi.mock("@/lib/llm/client", () => ({ generate: vi.fn() }));
const generateMock = vi.mocked(generate);
const fetchMock = vi.fn();

function jsonResponse(body: unknown, ok = true) {
  return { ok, json: async () => body } as unknown as Response;
}

function preencherEGerar() {
  fireEvent.change(screen.getByLabelText("Tipo de ambiente"), { target: { value: "Sala" } });
  fireEvent.change(screen.getByLabelText("Estilo arquitetônico"), { target: { value: "Moderno" } });
  fireEvent.click(screen.getByRole("button", { name: "Gerar render" }));
}

describe("RenderModule", () => {
  beforeEach(() => {
    sessionStorage.clear();
    generateMock.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    useApp.setState({ balance: null });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("mostra prompt e imagem em sucesso e espelha o saldo das duas etapas", async () => {
    generateMock.mockResolvedValue({ text: "[PROMPT]\nUm render\n[VARIACOES]\n- noite", balance: 95 });
    fetchMock.mockResolvedValue(jsonResponse({ image: "QUJD", mimeType: "image/png", balance: 85 }));
    render(<RenderModule />);
    preencherEGerar();

    expect(await screen.findByText("Um render")).toBeInTheDocument();
    expect(await screen.findByAltText("Render gerado")).toHaveAttribute("src", "data:image/png;base64,QUJD");
    expect(screen.getByText("noite")).toBeInTheDocument();
    expect(useApp.getState().balance).toBe(85);
    expect(JSON.parse(sessionStorage.getItem("gen:render")!)).toEqual({ prompt: "Um render", variacoes: ["noite"] });
    expect(fetchMock).toHaveBeenCalledWith("/api/render-image", expect.objectContaining({ method: "POST" }));
  });

  it("mantém o prompt visível quando a imagem falha e exibe o erro com role=alert", async () => {
    generateMock.mockResolvedValue({ text: "[PROMPT]\nUm render", balance: 95 });
    fetchMock.mockResolvedValue(jsonResponse({ error: "Saldo de tokens insuficiente." }, false));
    render(<RenderModule />);
    preencherEGerar();

    expect(await screen.findByRole("alert")).toHaveTextContent("Saldo de tokens insuficiente.");
    expect(screen.getByText("Um render")).toBeInTheDocument();
    expect(screen.queryByAltText("Render gerado")).not.toBeInTheDocument();
    expect(useApp.getState().balance).toBe(95);
    expect(screen.getByRole("button", { name: "Gerar render" })).toBeEnabled();
  });

  it("restaura prompt/variações da sessão (sem imagem) no mount", () => {
    sessionStorage.setItem("gen:render", JSON.stringify({ prompt: "Persistido", variacoes: ["a"] }));
    render(<RenderModule />);
    expect(screen.getByText("Persistido")).toBeInTheDocument();
    expect(screen.getByText("a")).toBeInTheDocument();
    expect(screen.queryByAltText("Render gerado")).not.toBeInTheDocument();
    expect(screen.queryByText(/a imagem e o prompt aparecerão aqui/)).not.toBeInTheDocument();
  });
});
