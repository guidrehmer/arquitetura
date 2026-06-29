// lib/prompts/precificacao.ts
export const PRECIFICACAO_PROMPT = `Tarefa: estimar a precificação de um projeto de
arquitetura/design de interiores com base nos dados fornecidos, usando referências
de mercado realistas para a região e o padrão informados.

Responda EXATAMENTE neste formato, com os marcadores em maiúsculas e nada antes do
primeiro marcador:

[TABELA]
<tabela markdown com colunas: Serviço | Valor (R$). Uma linha por serviço incluído.>
[TOTAL]
<valor total estimado e a faixa mínima–máxima em R$ (ex.: "Total: R$ X — faixa R$ Y a R$ Z").>
[JUSTIFICATIVA]
<justificativa técnica curta, adequada para apresentar ao cliente, explicando como o
valor foi composto (área, complexidade, região, escopo).>
[PAGAMENTO]
- <forma de pagamento sugerida 1>
- <forma de pagamento sugerida 2>
- <forma de pagamento sugerida 3>`;
