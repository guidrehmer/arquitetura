import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ModuleShell } from "@/components/ModuleShell";

const base = {
  title: "Título",
  subtitle: "Sub.",
  cost: 8,
  hint: "Preencha os campos.",
  loading: false,
  error: null,
};

describe("ModuleShell", () => {
  it("mostra cabeçalho, custo e a dica quando não há resultado", () => {
    render(<ModuleShell {...base} result={null}><form /></ModuleShell>);
    expect(screen.getByRole("heading", { level: 2, name: "Título" })).toBeInTheDocument();
    expect(screen.getByText("Sub. Custo: 8 tokens.")).toBeInTheDocument();
    expect(screen.getByText("Preencha os campos.")).toBeInTheDocument();
  });

  it("esconde a dica quando há resultado e renderiza o resultado", () => {
    render(<ModuleShell {...base} result={<p>Resultado</p>}><form /></ModuleShell>);
    expect(screen.queryByText("Preencha os campos.")).not.toBeInTheDocument();
    expect(screen.getByText("Resultado")).toBeInTheDocument();
  });

  it("esconde a dica enquanto carrega", () => {
    render(<ModuleShell {...base} loading result={null}><form /></ModuleShell>);
    expect(screen.queryByText("Preencha os campos.")).not.toBeInTheDocument();
  });

  it("exibe o erro com role=alert", () => {
    render(<ModuleShell {...base} error="Saldo de tokens insuficiente." result={null}><form /></ModuleShell>);
    expect(screen.getByRole("alert")).toHaveTextContent("Saldo de tokens insuficiente.");
  });

  it("exibe aviso de resposta incompleta com role=status", () => {
    render(<ModuleShell {...base} missing={["PALETA", "CONCEITO"]} result={<p>r</p>}><form /></ModuleShell>);
    expect(screen.getByRole("status")).toHaveTextContent("Resposta incompleta: faltou PALETA, CONCEITO.");
  });

  it("não exibe status quando missing está vazio", () => {
    render(<ModuleShell {...base} missing={[]} result={<p>r</p>}><form /></ModuleShell>);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("aceita custo como texto", () => {
    render(<ModuleShell {...base} cost="15 (10 no modo preservar)" result={null}><form /></ModuleShell>);
    expect(screen.getByText("Sub. Custo: 15 (10 no modo preservar) tokens.")).toBeInTheDocument();
  });
});
