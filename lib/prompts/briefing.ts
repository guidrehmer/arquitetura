// lib/prompts/briefing.ts
export const BRIEFING_PROMPT = `Tarefa: produzir um documento de briefing técnico
de arquitetura/design de interiores a partir dos dados do cliente fornecidos.

Responda EXATAMENTE neste formato, com os marcadores em maiúsculas e nada antes
do primeiro marcador:

[BRIEFING]
<documento estruturado em seções, cada uma iniciada por um título markdown de
nível 2 (## ...), nesta ordem: Identificação, Perfil de Uso, Diretrizes
Estéticas, Programa de Necessidades, Restrições, Cronograma, Investimento.
Seja técnico, específico aos dados informados e use o vocabulário da profissão.>
[PERGUNTAS]
- <pergunta complementar 1 que ainda falta esclarecer com o cliente>
- <pergunta complementar 2>
- <pergunta complementar 3>`;
