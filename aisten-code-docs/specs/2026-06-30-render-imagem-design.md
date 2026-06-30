# Spec — Automação de Render (geração de imagem no módulo Render)

> Evolui o módulo "Render com IA": além do prompt otimizado, passa a **gerar a
> imagem do render dentro da plataforma** usando o Gemini (Nano Banana 2), com
> imagem de referência opcional (image-to-image).

**Data:** 2026-06-30
**Status:** Aprovado para planejamento

## Objetivo

Hoje o módulo Render só produz um prompt de texto para o usuário colar em outra
ferramenta. Esta entrega gera a **imagem** diretamente: o prompt otimizado alimenta
o Gemini, que devolve o render. Se o usuário anexar uma foto/planta/croqui, o modelo
faz image-to-image (respeita o espaço existente).

## Decisões de produto

- **Saída:** prompt otimizado + 3 variações (mantidos) **e** a imagem do render.
- **Referência:** opcional. Com referência → image-to-image; sem → text-to-image.
- **Backend de imagem:** Gemini `gemini-3.1-flash-image-preview` (Nano Banana 2).
- **Aspect ratio:** 16:9 (padrão), 3:2, 9:16.
- **Custo:** Render passa de 5 → **15 tokens** (cobre prompt + imagem).
- A imagem de referência **não é armazenada** (passa em base64 só na requisição).

## Fluxo (dois passos encadeados)

1. Usuário preenche o formulário atual (ambiente, estilo, iluminação, formato,
   detalhes) + opcionalmente anexa uma imagem de referência e escolhe o aspect ratio.
2. App chama `POST /api/generate` (módulo "render", Claude) → recebe prompt + 3
   variações em blocos rotulados (comportamento atual, inalterado).
3. App chama `POST /api/render-image` com `{ prompt, referenceImage?, aspectRatio }`
   → Gemini gera a imagem → retorna `{ image (base64), mimeType }`.
4. UI exibe: prompt + variações (com copiar) e a imagem (visualizar + baixar).

## Unidades e responsabilidades

| Unidade | Responsabilidade |
|---|---|
| `lib/llm/gemini.ts` | Funções puras: `buildGeminiRequest({prompt, referenceImage?, aspectRatio})` monta o corpo (text-only ou com `inline_data` para image-to-image, aspect ratio embutido no texto); `parseGeminiResponse(json)` extrai `{image, mimeType}` ou um erro de bloqueio. |
| `app/api/render-image/route.ts` | Proxy seguro. Exige sessão (Supabase). Recebe `{prompt, referenceImage?, aspectRatio}`, usa `buildGeminiRequest`, chama o endpoint do Gemini com `GOOGLE_API_KEY` (server-only), devolve `{image, mimeType}` ou erro pt-BR com status apropriado. |
| `modules/render/RenderModule.tsx` (mod.) | Upload opcional de referência (lido em base64, limite ~5 MB), seletor de aspect ratio, segunda chamada encadeada, estados de loading em dois estágios, exibição da imagem + botão de download. Débito único só em sucesso. |
| `modules/render/types.ts` (mod.) | Acrescenta `aspectRatio` ao input e `imagem` (data URL) + `mimeType` ao resultado. |
| `lib/modules.ts` (mod.) | Custo do Render 5 → 15 tokens. |

## Contrato da rota `/api/render-image`

- **Entrada:** `{ prompt: string, referenceImage?: string (base64 sem prefixo data:), referenceMime?: string, aspectRatio: "16:9" | "3:2" | "9:16" }`.
- **Saída sucesso:** `{ image: string (base64), mimeType: string }` (HTTP 200).
- **Erros:** 401 sem sessão; 400 prompt ausente; 500 chave ausente
  (`GOOGLE_API_KEY`); 502/500 falha do Gemini; mensagem específica quando a
  resposta vem bloqueada por safety ("A geração foi bloqueada. Ajuste a descrição.").

## Comportamento, erros e tokens

- **Loading em dois estágios:** "Gerando prompt…" depois "Renderizando imagem…".
- **Débito único de 15 tokens**, somente quando a imagem é gerada com sucesso.
  Se o passo de imagem falhar → mensagem clara, **sem débito** e sem exibir
  resultado parcial.
- **Pré-checagem de saldo** antes de iniciar (≥ 15).
- **Erros pt-BR:** chave ausente, bloqueio de safety, quota/429, referência grande.
- **Limite da referência:** ~5 MB; o cliente recusa arquivos maiores com mensagem.

## Testes

- `lib/llm/gemini.ts`:
  - `buildGeminiRequest` sem referência → corpo só com `text` e aspect ratio embutido.
  - `buildGeminiRequest` com referência → inclui parte `inline_data` com mime e dados.
  - `parseGeminiResponse` com imagem → `{image, mimeType}`.
  - `parseGeminiResponse` só com texto / bloqueio → erro identificável.
- Guard de sessão da rota `/api/render-image` (Supabase server mockado): 401 sem usuário.

## Variável de ambiente (nova)

- `GOOGLE_API_KEY` — somente servidor; em `.env.local` e no Vercel (Production).
  Sem ela, `/api/render-image` retorna erro claro; o prompt em texto segue funcionando.

## Fora de escopo

- Galeria/histórico de renders.
- Edição iterativa da imagem gerada (refinos sucessivos).
- Armazenamento da referência ou do resultado em Supabase Storage.
- Geração em lote.
