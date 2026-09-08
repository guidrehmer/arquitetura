import { describe, it, expect } from "vitest";
import { parsePalette } from "@/lib/parse/palette";

describe("parsePalette", () => {
  it("extrai cores no formato '#HEX | Nome | Uso'", () => {
    const raw = "#AABBCC | Carvão | fundo\n#FFE0B2 | Champanhe | detalhes";
    expect(parsePalette(raw)).toEqual([
      { hex: "#AABBCC", nome: "Carvão", uso: "fundo" },
      { hex: "#FFE0B2", nome: "Champanhe", uso: "detalhes" },
    ]);
  });

  it("ignora linhas sem código hex", () => {
    expect(parsePalette("linha solta\n#123456 | Azul | base")).toEqual([
      { hex: "#123456", nome: "Azul", uso: "base" },
    ]);
  });

  it("tolera prefixo de marcador e campos faltando", () => {
    expect(parsePalette("- #abcdef | Bege")).toEqual([
      { hex: "#abcdef", nome: "Bege", uso: "" },
    ]);
  });
});
