# DESIGN.md — devpdro.com.br

Registro do estilo que o site já usa (`src/styles/global.css`). Seção nova segue isto; nada de cor ou fonte nova.

## Tom
Papel e tinta: editorial, calmo, com um único sinal de cor. Sem cartões com sombra pesada, sem gradientes
decorativos (exceção: o painel tingido de cada projeto, com a cor da própria interface do projeto).

## Cores (tokens Tailwind)
| Token | Valor | Uso |
|---|---|---|
| `paper` | #edede7 | fundo |
| `paper-deep` | #e3e3db | fundo de bloco destacado |
| `paper-edge` | #d3d4c9 | réguas, bordas, sublinhado de link |
| `ink` | #1a1d1a | texto principal |
| `ink-soft` | #4a4f49 | prosa |
| `ink-faint` | #797e77 | metadado, legenda |
| `signal` | #2b3fd9 | o único sinal: botão, foco, hover, destaque |
| `signal-deep` | #1c2ba3 | hover do botão |

## Tipografia
- Títulos e UI: Familjen Grotesk (`font-display`/`font-sans`).
- Prosa: Source Serif 4, classe `.prosa` (1.0625rem → 1.125rem no md, line-height 1.72, max 68ch).
- Título de seção: `text-3xl md:text-4xl font-semibold tracking-[-0.02em]`.
- Metadado: `text-sm text-ink-faint`.

## Layout
- Seção: `px-6 py-16 md:px-10 md:py-24`, conteúdo em `mx-auto max-w-5xl`.
- Grid de duas colunas: `md:grid-cols-[17rem_1fr] md:gap-14` (rótulo à esquerda, conteúdo à direita).
- Réguas: `border-paper-edge` (linha do tempo usa `border-l`).

## Componentes
- `.link-tinta`: link sublinhado fino que fica ultramarino no hover.
- `.botao-carimbo`: bloco sólido ultramarino. **No máximo um por seção.**
- `TechBadges`: ícone + nome; sem ícone, só o nome.

## Movimento
- `.entrada` (+ `entrada-2`, `entrada-3`, `entrada-4`): surgir 0.7s `cubic-bezier(0.22, 1, 0.36, 1)` no carregamento, com atrasos 0 / 0.08 / 0.16 / 0.24s; o último termina em 0.94s (total < 1 s).
- `data-reveal` em qualquer elemento: aparece ao entrar na tela (opacidade + 16px, 0.6s, mesmo easing), via `initReveal` em `src/lib/reveal.ts`; só esconde sob `.js-reveal` no `<html>`, que o script põe apenas sem reduce-motion e com IntersectionObserver.
- Toda animação some com `prefers-reduced-motion: reduce`; conteúdo nunca depende de JS para aparecer.

## Foco e acessibilidade
- Foco visível: outline 2px `signal`, offset 3px.
- Link "pular para o conteúdo" no topo.
