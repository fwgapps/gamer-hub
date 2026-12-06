# Direção de arte: Painel de periférico

Data: 2026-12-06 · Status: escolhida pelo dono (opção C entre 3 pranchas)

Vale para o conversor de sensibilidade (v1) e como base para as próximas
ferramentas. O nome e o logotipo do produto ainda são TBD: o logotipo provisório
é só tipográfico.

## Ideia

A página parece o software de um mouse gamer. O conversor é um painel de
controle de verdade, com cartões de jogo, campos e uma barra de cm/360, e não um
formulário solto. As ferramentas seguintes (catálogo de pros e de periféricos)
usam os mesmos componentes de painel.

## Cores

| Papel | Valor |
| --- | --- |
| Fundo da página | `#17171A` |
| Superfície 1 (painéis) | `#222226` |
| Superfície 2 (campos, cartões) | `#2E2E33` |
| Texto | `#FFFFFF` |
| Texto secundário | `#A0A0A8` |
| Acento (ações, número em destaque, item selecionado) | `#E5252A` |

- Superfícies se separam por degraus de tom, não por linhas nem sombras.
- Um único vermelho. Sem degradê e sem brilho.
- Contraste do texto secundário sobre o fundo e do branco sobre o vermelho a
  verificar (meta: 4,5:1 ou mais) antes de construir.

## Tipografia

Chakra Petch (400, 500, 700) em tudo. Números do resultado em 700 e bem grandes.
Hospedar a fonte no próprio site (não carregar do Google Fonts), por causa do
consentimento de terceiros definido no design.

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
