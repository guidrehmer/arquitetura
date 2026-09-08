// lib/prompts/moodboard.ts
export const MOODBOARD_PROMPT = `Tarefa: criar um moodboard e paleta de cores para
um projeto de arquitetura/design de interiores.

Responda EXATAMENTE neste formato, com os marcadores em maiúsculas e nada antes do
primeiro marcador. A paleta deve ter EXATAMENTE 6 cores.

[PALETA]
#RRGGBB | Nome da cor | uso da cor no projeto
(repita em 6 linhas, uma por cor, sempre começando pelo código hex de 6 dígitos)
[CONCEITO]
<conceito criativo do moodboard em 2-4 frases.>
[MATERIAIS]
- <material principal 1>
- <material principal 2>
- <...>
[REFERENCIAS]
- <referência visual de designer/projeto 1>
- <... exatamente 5 referências>
[TEXTURAS]
- <diretriz de textura/acabamento 1>
- <...>
[PROMPT]
<um prompt pronto para gerar a imagem do moodboard.>`;
