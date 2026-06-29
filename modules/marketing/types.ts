// modules/marketing/types.ts
export type MarketingInput = {
  tipoConteudo: string;
  plataforma: "Instagram" | "LinkedIn" | "TikTok" | "WhatsApp";
  descricao: string;
  tom: string;
  nicho: string;
};

export type MarketingResult = {
  legenda: string;
  legendaB: string;
  stories: string[];
  hashtags: string;
  dicaImagem: string;
};
