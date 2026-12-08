# Página da notícia: leitura mais atraente

Data: 2026-12-08 · Status: aguardando aprovação

## Intenção

A matéria não está atraente de ler: título enorme, texto pequeno e uniforme, sem
abertura, e nada para continuar lendo.

Objetivo: leitura confortável e escaneável. Fora do escopo: comentários, botões
de compartilhar, tempo real, mudanças na home. Fracasso seria texto picotado ou
afirmação que não está nas fontes.

## Abordagens

- A) Só visual e montagem da página. Barato, sem tocar nos textos.
- **B) A, mais estrutura no texto (escolhida pelo dono).** Mais escaneável, mas
  muda o formato do arquivo, o parser, a skill e as notícias publicadas.

## A página, de cima para baixo

1. Etiqueta do jogo em vermelho (omitida quando `geral`).
2. Título menor que o atual.
3. Resumo como abertura, maior e em cinza.
4. Data e tempo de leitura (200 palavras por minuto, mínimo 1).
5. Imagem mais larga que o texto, com o crédito logo abaixo.
6. Caixa "Em resumo" com os pontos.
7. Texto maior, com mais respiro, subtítulos e listas.
8. Fontes, discretas.
9. "Leia também": 3 cartões, primeiro do mesmo jogo, depois as mais novas.

## Formato do arquivo

Tudo opcional; notícia sem esses itens continua válida.

```markdown
---
titulo: "..."
pontos:
  - Primeiro ponto
  - Segundo ponto
---

Parágrafo.

## Subtítulo

- item de lista
- outro item
```

Nada de Markdown além de `## ` e `- `. Todo texto continua escapado.

## Onde muda

- `build/noticias.js`: `parseNoticia` lê `pontos`; `paginaNoticia` monta a página.
- `build/build.js`: passa as outras notícias para o "Leia também".
- `src/style.css`: estilos de `.materia`.
- `.claude/skills/noticias-games/SKILL.md`: formato novo. `pontos` com 2 a 4
  itens; subtítulo só em texto de 4 parágrafos ou mais; lista quando houver três
  ou mais valores ou itens em sequência.
- `test/build.test.js`: parser, escape e "Leia também".

## Notícias já publicadas

As 5 ganham pontos e, onde couber, subtítulos e listas, sem fato novo. O dono
aprova os textos no chat antes de eles entrarem.

## Decisões do construtor

Tamanhos, espaçamentos e cores, dentro da direção de arte "Painel de periférico".

## Mudança depois de ver pronto

O dono não gostou da caixa "Em resumo" e escolheu um placar: `pontos` deu lugar a
`placar`, com 2 ou 3 itens `valor | legenda`.
