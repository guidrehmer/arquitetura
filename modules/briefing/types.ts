// modules/briefing/types.ts
export type BriefingInput = {
  cliente: string;
  tipoProjeto: string;
  areaM2: string;
  ambientes: string;
  prazo: string;
  estiloReferencias: string;
  usuarios: string;
  necessidades: string;
  restricoes: string;
  orcamento: string;
};

export type BriefingResult = {
  briefing: string;
  perguntas: string[];
};
