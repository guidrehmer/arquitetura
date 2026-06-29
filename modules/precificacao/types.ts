// modules/precificacao/types.ts
export const SERVICOS = [
  "Projeto de interiores",
  "Projeto luminotécnico",
  "Detalhamento de marcenaria",
  "Projeto executivo",
  "Layout / planta humanizada",
  "Acompanhamento de obra",
] as const;

export type PrecificacaoInput = {
  area: string;
  tipoProjeto: string;
  complexidade: "Baixa" | "Média" | "Alta";
  regiao: string;
  prazo: string;
  servicos: string[];
};

export type PrecificacaoResult = {
  tabela: string;
  total: string;
  justificativa: string;
  pagamento: string[];
};
