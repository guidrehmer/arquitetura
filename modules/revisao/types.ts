// modules/revisao/types.ts
export const FOCOS = [
  "Medidas",
  "Compatibilidade de materiais",
  "Normas ABNT",
  "Erros de execução",
  "Custo-benefício",
  "Acessibilidade",
] as const;

export type RevisaoInput = {
  tipoRevisao: string;
  ambiente: string;
  memorial: string;
  focos: string[];
};

export type RevisaoResult = {
  problemas: string[];
  atencao: string[];
  sugestoes: string[];
  parecer: string;
  nota: string;
};
