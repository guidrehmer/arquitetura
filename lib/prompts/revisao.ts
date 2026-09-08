// lib/prompts/revisao.ts
export const REVISAO_PROMPT = `Tarefa: revisar tecnicamente uma especificação/memorial
de marcenaria ou marmoraria de arquitetura/interiores, segundo o foco indicado.

Responda EXATAMENTE neste formato, com os marcadores em maiúsculas e nada antes do
primeiro marcador:

[PROBLEMAS]
- <problema encontrado com explicação técnica objetiva>
- <...>
[ATENCAO]
- <ponto de atenção 1>
- <...>
[SUGESTOES]
- <sugestão de melhoria 1>
- <...>
[PARECER]
<parecer final em 2-4 frases.>
[NOTA]
<um número inteiro de 0 a 10, apenas o número.>`;
