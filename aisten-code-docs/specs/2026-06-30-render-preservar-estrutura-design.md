# Spec — Modo "Preservar Estrutura" no Render (fidelidade à referência)

> Quando o usuário anexa uma imagem de referência no módulo Render, o render
> gerado deve **respeitar a foto original** (ângulo, geometria, materiais, cores,
> móveis, letreiros) e apenas elevar o realismo — em vez de reimaginar a cena.

**Data:** 2026-06-30
**Status:** Aprovado para planejamento

## Problema

Hoje, mesmo com uma referência anexada, o app envia ao Gemini o **prompt criativo
gerado pelo Claude** (descrição densa pensada para criar do zero). Esse texto domina
e o modelo reinventa o ambiente (ex.: troca tijolo branco pintado por pedra rústica,
muda iluminação e móveis). A referência vira inspiração fraca, não base preservada.

## Solução

Quando há referência, parar de usar o prompt criativo e enviar uma **instrução de
preservação** explícita + a referência. Sem referência, o comportamento atual
(text-to-image com prompt do Claude) é mantido.

## Comportamento

- **Com referência (modo preservar):**
  - NÃO chama o Claude (`/api/generate`) para a imagem.
  - Monta a instrução: preâmbulo fixo de preservação + campo opcional "Ajustes" +
    "detalhes" do formulário.
  - Envia `{ prompt: instrução, referenceImage, aspectRatio }` para
    `/api/render-image`.
  - Exibe a imagem + a instrução efetivamente usada (copiável). Não exibe "3
    variações" neste modo.
- **Sem referência (modo criar — inalterado):** Claude gera prompt + 3 variações →
  `/api/render-image` (text-to-image) → exibe imagem + prompt + variações.

### Preâmbulo de preservação (fixo)

> "Gere um render fotorrealista DESTE MESMO ambiente. Preserve fielmente o ângulo de
> câmera, o enquadramento, a geometria, o layout, as proporções, os materiais e
> cores existentes (por exemplo, paredes de tijolo branco pintado), os móveis e suas
> posições, e textos/letreiros visíveis. NÃO troque materiais, NÃO adicione nem
> remova elementos. Apenas eleve o realismo: qualidade de texturas, iluminação
> natural coerente, sombras suaves e acabamento fotográfico."

Se houver "Ajustes", acrescenta: `"\n\nAjustes solicitados: <texto>."`
Se houver "detalhes", acrescenta: `"\n\nDetalhes: <texto>."`

## Unidades e responsabilidades

| Unidade | Mudança |
|---|---|
| `lib/llm/gemini.ts` | Nova função pura `buildPreservationInstruction(ajustes?, detalhes?): string` — preâmbulo fixo + ajustes + detalhes. |
| `modules/render/types.ts` | Acrescenta `ajustes?: string` ao `RenderInput`. |
| `modules/render/RenderModule.tsx` | Campo opcional "Ajustes (o que manter / o que mudar)"; no submit, ramifica: com referência usa `buildPreservationInstruction` e pula o Claude; sem referência mantém o fluxo atual. Em modo preservar, mostra a instrução usada no lugar do prompt criativo. |

## Fluxo de dados (modo preservar)

1. Form + referência anexada → submit.
2. `instrucao = buildPreservationInstruction(input.ajustes, input.detalhes)`.
3. `POST /api/render-image { prompt: instrucao, referenceImage, referenceMime, aspectRatio }`.
4. Exibe imagem (download) + a `instrucao` (copiável). Débito de 15 tokens só em sucesso.

## Erros e tokens

- Mesmos erros já tratados na rota (`/api/render-image`): chave ausente, quota,
  bloqueio, referência > 5 MB, sem sessão — mensagens pt-BR.
- Custo: 15 tokens, débito só em sucesso (inalterado). Modo preservar economiza a
  chamada ao Claude.

## Testes

- `buildPreservationInstruction`:
  - sem ajustes nem detalhes → contém as diretivas-chave de preservação ("DESTE
    MESMO ambiente", "NÃO troque materiais").
  - com ajustes → inclui "Ajustes solicitados: ...".
  - com detalhes → inclui "Detalhes: ...".

## Expectativa / limite conhecido

A instrução melhora muito a fidelidade, mas o Gemini faz image-to-image por
orientação — não trava a geometria pixel a pixel. Para fidelidade milimétrica a
partir de modelos (SketchUp), o caminho futuro é Stable Diffusion + ControlNet.

## Fora de escopo

- Integração ControlNet/SD.
- Controle numérico de "intensidade" da preservação.
- Histórico/galeria de renders.
