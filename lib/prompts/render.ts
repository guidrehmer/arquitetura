// lib/prompts/render.ts
export const RENDER_PROMPT = `Tarefa: gerar um PROMPT de geração de imagem
otimizado para a ferramenta indicada e 3 dicas de variação.

Responda EXATAMENTE neste formato, com os marcadores em maiúsculas e nada antes
do primeiro marcador:

[PROMPT]
<um único prompt de geração de imagem, denso e específico, adequado à ferramenta
de saída informada (ChatGPT/DALL-E, Midjourney, Gemini ou Stable Diffusion).
Inclua ambiente, estilo, iluminação, materiais, cores e composição.>
[VARIACOES]
- <dica de variação 1>
- <dica de variação 2>
- <dica de variação 3>`;
