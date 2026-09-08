import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BriefingModule } from "@/modules/briefing/BriefingModule";
import { useApp } from "@/lib/store";
import { generate } from "@/lib/llm/client";

vi.mock("@/lib/llm/client", () => ({ generate: vi.fn() }));
const generateMock = vi.mocked(generate);

function preencherEGerar() {
  fireEvent.change(screen.getByLabelText("Cliente"), { target: { value: "Ana" } });
  fireEvent.change(screen.getByLabelText("Tipo de projeto"), { target: { value: "Residencial" } });
  fireEvent.click(screen.getByRole("button", { name: "Gerar briefing" }));
}

describe("BriefingModule", () => {
  beforeEach(() => {
    sessionStorage.clear();
    generateMock.mockReset();
    useApp.setState({ balance: null });
  });

  it("gera, exibe o briefing e as perguntas, e atualiza o saldo", async () => {
    generateMock.mockResolvedValue({ text: "[BRIEFING]\nTexto\n[PERGUNTAS]\n- a\n- b", balance: 90 });
    render(<BriefingModule />);
    expect(screen.getByText(/Gerar briefing" — o documento/)).toBeInTheDocument();

    preencherEGerar();

    expect(await screen.findByText("Texto")).toBeInTheDocument();
    expect(screen.getByText("a")).toBeInTheDocument();
    expect(screen.getByText("b")).toBeInTheDocument();
    expect(useApp.getState().balance).toBe(90);
    expect(screen.queryByText(/o documento estruturado aparecerá aqui/)).not.toBeInTheDocument();
    expect(generateMock).toHaveBeenCalledWith(
      "briefing",
      expect.objectContaining({ cliente: "Ana", tipoProjeto: "Residencial" }),
    );
  });

  it("mostra o erro do servidor com role=alert", async () => {
    generateMock.mockRejectedValue(new Error("Saldo de tokens insuficiente."));
    render(<BriefingModule />);
    preencherEGerar();
    expect(await screen.findByRole("alert")).toHaveTextContent("Saldo de tokens insuficiente.");
    expect(useApp.getState().balance).toBeNull();
  });
});
