# Direção de arte: Painel de periférico

Data: 2026-12-06 · Status: opção C (painel de periférico), alinhada ao padrão fwgapps.com em 2026-12-06

Vale para o conversor de sensibilidade (v1) e como base para as próximas
ferramentas. O nome e o logotipo do produto ainda são TBD: o logotipo provisório
é só tipográfico.

## Ideia

A página parece o software de um mouse gamer. O conversor é um painel de
controle de verdade, com cartões de jogo, campos e uma barra de cm/360, e não um
formulário solto. As ferramentas seguintes (catálogo de pros e de periféricos)
usam os mesmos componentes de painel.

## Família FWG

O site é a tag **`<Gamer />`**, irmã da `<Studio />` do fwgapps.com. Só o
conceito de painel é próprio; a identidade vem do fwgapps.com.

| Papel | Valor |
| --- | --- |
| Fundo | `#0A0A0A` |
| Painéis / campos | `#141416` / `#1F2026` |
| Texto / secundário | `#FFFFFF` / `#A3A3AD` |
| Acento (ações, número, seleção) | `#A020F0` (roxo FWG) |
| Tag no cabeçalho | mono, texto violeta→ciano `#8B5CF6`→`#06B6D4` (marca, única exceção a degradê) |

Tipografia: Space Grotesk (variável, hospedada em `public/fonts/`). Botões e campos com
cantos de 12px, painéis 16px, como no fwgapps.com. Superfícies por degrau de tom.

## Componentes de referência

- Cartão de jogo: nome do jogo, sensibilidade e DPI; o cartão de origem
  selecionado tem contorno vermelho.
- Resultado: rótulo pequeno, número grande em branco, barra de cm/360 em
  vermelho sobre `#2E2E33`.
- Botão principal: fundo vermelho, texto branco, cantos de 6px. Um por tela.

## Fora desta decisão

Layout das páginas, textos e ilustrações (fotos de mouse, por exemplo, só com
crédito, caso entrem). A página sand-and-moss em `public/` foi um rascunho de
outra direção e deve ser refeita nesta antes de qualquer uso.
