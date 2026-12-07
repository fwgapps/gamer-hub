# Descubra sua sens — design

Data: 2026-12-07. Status: aguardando aprovação.

## Intenção e porquê

Hoje o site responde "qual sens uso no jogo B para ter a mesma sensação do jogo A?". Não ajuda quem quer descobrir **qual sens combina com ela**, que é uma pergunta anterior. A feature recomenda um ponto de partida de sensibilidade para a pessoa, tenha ela noção da própria sens ou não.

A medida central é **cm por volta (cm/360)**: comparável entre jogos e já usada pelo site (`cmPer360`, `sensFromCm` em `src/convert.js`). A recomendação é uma **faixa de cm/360**, traduzida para a sens do jogo escolhido.

Entrega em duas etapas, nesta ordem (decisão do usuário):

1. **Questionário** (este design).
2. **Teste de mira opcional** no site, que mede o desempenho em sens diferentes. Fora do escopo agora; este design só reserva o lugar dele na página.

## Metas

- Uma página nova, `/sensibilidade/descobrir/`, com um assistente de 6 passos.
- Resultado: faixa de cm/360, valor central sugerido, sens equivalente no jogo escolhido, e link para o conversor.
- Quem informa a sens atual vê quanto ela está acima ou abaixo da faixa.
- Pergunta de pegada com os nomes da comunidade (Palm, Claw, Fingertip) e desenho que aparece ao passar o mouse, ao tocar ou ao focar pelo teclado.
- Regra de recomendação numa função pura, testada com `node --test`.

## Não metas

- Teste de mira (etapa 2).
- Recomendação por IA ou servidor, contas, histórico, salvar respostas.
- Prometer uma sens "ideal" ou "correta". O texto sempre diz "ponto de partida recomendado".
- Recomendar DPI, mouse ou mousepad.

## Anti-metas (seria fracasso mesmo funcionando)

- Recomendar uma volta que não cabe no mousepad da pessoa.
- Apresentar a faixa como verdade científica.
- Quebrar a acessibilidade que o conversor já tem (teclado, foco, leitor de tela).
- Ficar mais pesado ou lento que o conversor. O site é estático e sem dependências em produção, e continua assim.

## Fluxo (um passo por tela)

1. **Jogo**, da lista de `data/games.json`.
2. **DPI**, com os atalhos que o conversor já oferece (400, 800, 1600) e a mesma validação (`validateInputs`).
3. **Mousepad:** pequeno (até ~30 cm), médio (30 a 40 cm), grande (40 cm ou mais).
4. **Pegada:** Palm grip, Claw grip, Fingertip grip, cada uma com descrição curta em português e desenho.
5. **Como mexe o mouse:** pulso, braço ou os dois.
6. **Estilo de jogo:** precisão (mira lenta, duelos), equilibrado, agressivo e rápido.

A sens atual é **opcional**, no passo 2 junto do DPI, e só serve para a comparação no resultado. Não altera a faixa recomendada.

Cada passo tem Voltar e Próxima. As respostas ficam em memória na página (sem armazenamento persistente, para não depender do aceite de cookies).

### Pegada: desenhos

- Três SVGs desenhados à mão, em estilo esquemático, vistos de cima: mão sobre o mouse, na cor do tema, sem arquivos externos.
  - Palm: palma inteira apoiada, dedos esticados sobre os botões.
  - Claw: dedos arqueados, palma só na parte de trás.
  - Fingertip: só as pontas dos dedos tocam, palma levantada.
- Aparecem ao passar o mouse sobre a opção, e também ao tocar ou receber foco (celular e teclado).
- Cada SVG tem `title` e texto alternativo em português.
- Se o usuário tiver fotos melhores depois, a troca é só substituir os arquivos.

## Regra de recomendação (proposta, a ser fechada na implementação)

Entrada: jogo, DPI, mousepad, pegada, movimento, estilo, sens atual (opcional).
Saída: `{ faixaCm: [min, max], centroCm, sensSugerida, avisos[], comparacao? }`.

Estrutura da regra:

1. **Faixa base por estilo.** Valores de partida, a validar contra as fontes abaixo:
   - Precisão: 45 a 65 cm/360
   - Equilibrado: 33 a 50 cm/360
   - Agressivo e rápido: 22 a 35 cm/360
2. **Movimento desloca a faixa.** Pulso empurra para menos cm (mais rápido); braço para mais cm. O ajuste é uma porcentagem pequena e fixa, documentada.
3. **Pegada pesa pouco.** Palm e Claw não mudam a faixa. Fingertip permite uma pequena preferência por sens mais rápida. Se a documentação concluir que não há base para isso, a pegada não afeta a conta e serve só como dado para a etapa 2. Decisão do construtor, registrada.
4. **O mousepad limita o máximo.** Regra de bolso das fontes: o pad deve ter pelo menos metade do cm/360 (para fazer meia volta sem levantar o mouse). Se a faixa passar disso, o máximo é cortado e a tela mostra um aviso.
5. **O jogo converte, não altera.** A faixa em cm/360 é a mesma para qualquer jogo; o jogo só define o `yaw` para chegar à sens (`sensFromCm`). Exceção a avaliar na pesquisa: jogos em que a comunidade usa claramente uma faixa diferente (por exemplo Overwatch 2).
6. **Resultado.** Mostra a faixa, o centro, a sens do jogo para o centro e para os dois extremos, e o desenho do mousepad do conversor (`padPercent`) com o trajeto.
7. **Comparação com a sens atual.** "Você está X% mais rápido(a) / mais lento(a) que o centro da faixa", ou "dentro da faixa".

## Fontes para as faixas

A pesquisa de 2026-12-07 mostrou números que **divergem bastante** entre fontes, então a faixa precisa ser tratada como aproximada:

- Medianas de profissionais (ProSettings, via SteamDB): CS2 ≈ 51,7 cm/360 (metade dos jogadores entre ~42 e ~55); Valorant ≈ 60,5 cm/360 (entre ~47 e ~73). Outra fonte com amostra pequena traz medianas diferentes (Valorant ≈ 43,6; CS2 ≈ 61,1).
- Aimlabs sugere pontos de partida por jogo: 50 cm (Valorant e CS2), 35 cm (Overwatch 2), 30 cm (Fortnite).
- Guias de hardware: mira com braço fica em ~30 a 60 cm/360; o pad deve ter pelo menos metade do cm/360. Várias dessas fontes são blogs de fabricantes, então pesam menos.

O construtor deve:

- Registrar as fontes em `docs/fontes-sensibilidade.md`, no mesmo formato de `docs/fontes-yaw.md`.
- Ajustar os valores de partida acima se as fontes pedirem, anotando o motivo.
- Não inventar números sem fonte.

## Aprovação do texto de resultado

O texto do resultado sempre deixa claro que é uma estimativa e sugere testar no treino do jogo. Frase mestre: "Ponto de partida recomendado, não uma regra. Teste no treino e ajuste aos poucos."

## Abordagens consideradas

- **A. Página nova com assistente (escolhida pelo usuário).** Encaixa no padrão do projeto (JS puro, regra pura testável), ajuda a aparecer em buscas e abriga o teste de mira da etapa 2.
- B. Modo dentro do conversor atual. Descartada: deixa a tela do conversor pesada e sem página própria.
- C. Recomendação por IA ou servidor. Descartada: o site é estático e o resultado seria difícil de testar.

## Estrutura técnica

- `src/recomendar.js`: função pura com a regra. Sem DOM. Usa `cmPer360`, `sensFromCm`, `validateInputs` de `src/convert.js` e o `yaw` de `data/games.json`.
- `templates/descobrir.html`: a página, no layout existente (`templates/layout.html`).
- `public/descobrir.js`: o assistente (passos, validação, resultado), no estilo de `public/app.js`.
- Desenhos SVG da pegada embutidos no template ou em `public/`.
- `build/build.js`: gerar a nova página e incluí-la no sitemap; o canonical segue `baseUrl` + `basePath`.
- Link da página nova no cabeçalho ou no conversor.
- Testes: `test/recomendar.test.js` (regra, limites, mousepad pequeno, comparação com a sens atual) e um caso no `test/build.test.js` para a página gerada; o teste de interface (`test/ui-smoke.mjs`) cobre um percurso completo.

## O que fica para o construtor

- Fechar os valores exatos das faixas e dos ajustes, com fonte, em `docs/fontes-sensibilidade.md`.
- Decidir se Overwatch 2 e outros jogos têm faixa própria.
- Redação final das perguntas e dos avisos em PT-BR.
- Arte final dos SVGs, mantendo o estilo do tema.

## Etapa 2 (só reservada)

A página deixa um espaço depois do resultado para o futuro "Teste de mira". Nada dele é construído agora.
