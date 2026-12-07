# Descubra sua sens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página `/sensibilidade/descobrir/` com assistente de 6 passos que recomenda uma faixa de cm/360 e a sens equivalente no jogo escolhido.

**Architecture:** Regra pura em `src/recomendar.js` (sem DOM), reaproveitando `cmPer360`/`sensFromCm`. Página estática gerada por `build/build.js` a partir de `templates/descobrir.html`. O assistente roda em `public/descobrir.js`, no estilo de `public/app.js`. Nada é guardado no navegador.

**Tech Stack:** JS puro (ESM), Node 18+ `node --test`, Tailwind só para o tema, Playwright (`test/ui-smoke.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-07-descubra-sua-sens-design.md`

## Global Constraints

- Site estático, sem dependências novas em produção; Node 18+.
- Textos em PT-BR. Os resultados dizem "ponto de partida recomendado", nunca "sens ideal/correta". Frase fixa no resultado: `Ponto de partida recomendado, não uma regra. Teste no treino e ajuste aos poucos.`
- Nada de `localStorage`, cookies ou URL com as respostas.
- Acessibilidade igual à do conversor: tudo operável por teclado, foco visível, erros em `role="alert"`, SVG com `role="img"` e `<title>`.
- Nenhum host fixo em `templates/`, `src/` ou `build/` (há teste para isso). O prefixo vem de `site.config.json` (`basePath`).
- Tipos: `PADS = ['pequeno','medio','grande']`, `PEGADAS = ['palm','claw','fingertip']`, `MOVIMENTOS = ['pulso','ambos','braco']`, `ESTILOS = ['precisao','equilibrado','agressivo']`.

## Review Focus

1. DPI fora de 100–32000 ou sens atual fora do intervalo do jogo: mensagem de erro, passo não avança, nunca `NaN`/`Infinity` na tela (Task 3, Task 4).
2. Mousepad pequeno com precisão ou braço: faixa cortada em `2 × largura` do pad, com aviso (Task 1).
3. DPI extremo faz a sens sugerida sair do que o jogo aceita (ex.: Valorant com 32000 DPI dá ~0,0098 < 0,01): aviso em vez de valor silencioso (Task 1).
4. Voltar mantém as respostas, e trocar o jogo revalida a sens atual contra o novo intervalo (Task 3, Task 4).
5. Celular (sem "passar o mouse"): tocar na opção da pegada mostra o desenho (Task 4).

---

### Task 1: Regra de recomendação e fontes

**Files:**
- Create: `src/recomendar.js`
- Create: `docs/fontes-sensibilidade.md`
- Test: `test/recomendar.test.js`

**Interfaces:**
- Consumes: `cmPer360(yaw, sens, dpi)`, `sensFromCm(yaw, cm, dpi)` de `src/convert.js`.
- Produces:
  - `export const PADS, PEGADAS, MOVIMENTOS, ESTILOS` (listas acima).
  - `export const FAIXAS_BASE = { precisao: [45, 65], equilibrado: [33, 50], agressivo: [22, 35] }`
  - `export const AJUSTE_MOVIMENTO = { pulso: 0.85, ambos: 1, braco: 1.1 }`
  - `export const LARGURA_PAD_CM = { pequeno: 25, medio: 35, grande: 45 }`
  - `export function recomendar(entrada: { jogo: { nome, yaw, sensMin, sensMax, decimais }, dpi: number, pad, pegada, movimento, estilo, sensAtual?: number }): { faixaCm: [number, number], centroCm: number, sens: { lenta: number, centro: number, rapida: number }, avisos: string[], comparacao: null | { posicao: 'dentro' | 'mais-rapida' | 'mais-lenta', percent: number } }`
  - Lança `RangeError` com mensagem `<campo> inválido` para pad, pegada, movimento ou estilo fora das listas, e para `dpi` não finito ou ≤ 0.

Regras (cada uma pinada por um teste):
- Faixa = `FAIXAS_BASE[estilo] × AJUSTE_MOVIMENTO[movimento]`, arredondada a 0,1 cm.
- Teto = `2 × LARGURA_PAD_CM[pad]`: se o máximo passa do teto, vira o teto e entra o aviso `Seu mousepad limita a faixa a ${teto} cm por volta; acima disso você teria que levantar o mouse.` Se o mínimo ficar acima do máximo, o mínimo vira o máximo.
- `centroCm = round1((min + max) / 2)`. `sens.lenta` usa o maior cm, `sens.rapida` o menor, `sens.centro` o centro; todos via `sensFromCm`, arredondados a `jogo.decimais`.
- Se algum dos três valores de sens sai de `[sensMin, sensMax]`, entra o aviso `Com este DPI, a sensibilidade sugerida fica fora do intervalo que o ${jogo.nome} aceita (${sensMin} a ${sensMax}). Ajuste o DPI.` (uma vez só).
- `pegada` só é validada: não altera a faixa (as fontes não sustentam o efeito; registrar isso no doc de fontes).
- `comparacao`: `null` sem `sensAtual`; senão `atualCm = cmPer360(yaw, sensAtual, dpi)`; `posicao` é `dentro` se `min ≤ atualCm ≤ max`, `mais-rapida` se abaixo, `mais-lenta` se acima; `percent = Math.round(Math.abs(atualCm - centroCm) / centroCm * 100)`.

- [ ] **Step 1: Escrever os testes que falham** em `test/recomendar.test.js`, com `VAL = { nome: 'Valorant', yaw: 0.07, sensMin: 0.01, sensMax: 10, decimais: 3 }` e base `{ jogo: VAL, dpi: 800, pad: 'grande', pegada: 'palm', movimento: 'ambos', estilo: 'equilibrado' }`:
  - `faixa equilibrado/ambos/grande` → `faixaCm` `[33, 50]`, `centroCm` `41.5`, `sens` `{ lenta: 0.327, centro: 0.393, rapida: 0.495 }`, `avisos` `[]`, `comparacao` `null`.
  - `pulso encurta e braço alonga`: agressivo+pulso+grande → `faixaCm` `[18.7, 29.8]`; precisao+braco+grande → `[49.5, 71.5]`.
  - `mousepad pequeno corta o máximo`: precisao+braco+pequeno → `faixaCm` `[49.5, 50]`, `centroCm` `49.8`, `avisos` contém o texto do mousepad com `50 cm`.
  - `pegada não altera a faixa`: as três pegadas dão resultado `deepEqual`.
  - `comparacao`: `sensAtual 0.4` → `{ posicao: 'dentro', percent: 2 }`; `0.8` → `{ posicao: 'mais-rapida', percent: 51 }`; `0.2` → `{ posicao: 'mais-lenta', percent: 97 }`.
  - `DPI extremo avisa`: `dpi: 32000` → `avisos` com um item contendo `Ajuste o DPI` e `Valorant`; com `dpi: 800` não há aviso.
  - `entradas inválidas`: `pad: 'xl'`, `estilo: 'x'`, `movimento: 'x'`, `pegada: 'x'`, `dpi: 0`, `dpi: NaN` → `assert.throws(..., RangeError)`.
- [ ] **Step 2: Rodar** `node --test test/recomendar.test.js`. Esperado: falha (módulo inexistente).
- [ ] **Step 3: Implementar** `src/recomendar.js` com as constantes e a função acima.
- [ ] **Step 4: Escrever `docs/fontes-sensibilidade.md`** no formato de `docs/fontes-yaw.md` (título, data 2026-12-07, tabela). Conteúdo: a tabela das faixas base e dos ajustes, o motivo da regra do teto (pad com pelo menos metade do cm/360), a decisão de a pegada não pesar, e as fontes da pesquisa (ProSettings via SteamDB: medianas ≈ 51,7 cm CS2 e ≈ 60,5 cm Valorant; Aimlabs: 50 cm Valorant/CS2 e 35 cm Overwatch 2; guias de braço 30–60 cm; calculadora csdb.gg: pad ≥ metade do cm/360). Anotar que as fontes divergem e que os valores são pontos de partida.
- [ ] **Step 5: Rodar** `npm test`. Esperado: tudo passa.
- [ ] **Step 6: Commit**

```bash
git add src/recomendar.js test/recomendar.test.js docs/fontes-sensibilidade.md
git commit -m "feat: regra de recomendação de sensibilidade (cm/360)"
```

---

### Task 2: Página gerada no build, desenhos da pegada e menu

**Files:**
- Create: `templates/descobrir.html`
- Modify: `build/build.js` (cópia de `recomendar.js` para os assets; geração da página; sitemap)
- Modify: `site.config.json` (item de menu)
- Test: `test/build.test.js`

**Interfaces:**
- Consumes: `options(sel)`, `safeJson`, `href`, `under`, `write`, `page`, `defFrom`, `defTo` já definidos em `build/build.js`.
- Produces: página em `sensibilidade/descobrir/index.html` e, no HTML, os ids que a Task 3 e a Task 4 usam:
  - Passos: `section.passo[data-passo="1".."6"]`, `#d-progresso`, `#d-voltar`, `#d-proxima`, `#d-erro` (`role="alert"`).
  - Campos: `select#d-jogo` (dentro de `<label>Jogo ...</label>`, como pede `comboBusca`), `#d-dpi`, `#d-sens`, botões `[data-dpi]`, rádios `name="pad"|"pegada"|"movimento"|"estilo"` com os valores de `PADS`, `PEGADAS`, `MOVIMENTOS`, `ESTILOS`.
  - Pegada: `#d-previa` com três `svg[data-pegada="palm"|"claw"|"fingertip"]`, cada um `role="img"` com `<title>` em português.
  - Resultado (`section#d-resultado[hidden]`): `#d-faixa`, `#d-centro`, `#d-sens-centro`, `#d-sens-lenta`, `#d-sens-rapida`, `#d-comparacao`, `#d-avisos`, `#d-barra`, `#d-pad-legenda`, `a#d-link`, `button#d-refazer`.
  - `script#games-data` e `script#page-defaults` (`{ from, to, base }`), no mesmo formato da página do conversor.

- [ ] **Step 1: Escrever os testes que falham** em `test/build.test.js`:
  - `página descobrir existe, tem canonical e entra no sitemap`: `read('sensibilidade/descobrir/index.html')` contém `<link rel="canonical" href="${config.baseUrl}${B}/descobrir/">`; `sitemap.xml` contém `<loc>${config.baseUrl}${B}/descobrir/</loc>`.
  - Atualizar o teste existente do sitemap: `(sm.match(/<loc>/g) || []).length` passa de `113` para `114`.
  - Atualizar `títulos e descrições únicos`: incluir `'sensibilidade/descobrir/index.html'` na lista de páginas.
  - `descobrir tem os 3 desenhos da pegada e os passos`: o HTML contém `data-pegada="palm"`, `"claw"`, `"fingertip"`, seis `data-passo=`, `id="games-data"` e `id="page-defaults"`.
  - `menu aponta para a página nova`: `read('index.html')` contém `href="/sensibilidade/descobrir/"`.
- [ ] **Step 2: Rodar** `node --test test/build.test.js`. Esperado: falha nos testes novos e no de contagem.
- [ ] **Step 3: Criar `templates/descobrir.html`** com `{{heading}}`/`{{{optionsJogo}}}`/`{{{gamesJson}}}`/`{{{defaultsJson}}}` no padrão de `templates/tool.html`: um `<h1>`, `<section class="painel" id="descobrir">` com o assistente nos 6 passos (ordem: jogo; DPI + sens atual opcional com os atalhos `400, 800, 1600, 3200`; mousepad; pegada; movimento; estilo) e o resultado. Textos de cada opção:
  - Mousepad: `Pequeno (até ~30 cm)`, `Médio (30 a 40 cm)`, `Grande (40 cm ou mais)`.
  - Pegada: `Palm grip: a mão inteira apoiada no mouse`, `Claw grip: dedos arqueados, palma só atrás`, `Fingertip grip: só as pontas dos dedos tocam`.
  - Movimento: `Mais pelo pulso`, `Pulso e braço`, `Mais pelo braço`.
  - Estilo: `Precisão: mira lenta, duelos`, `Equilibrado`, `Agressivo e rápido`.
  Os três SVGs ficam dentro de `#d-previa`, desenhados à mão, vistos de cima, em `viewBox="0 0 160 120"`, só com formas simples (mouse arredondado, mão como contorno e dedos) usando `currentColor` e `var(--acento)`; `<title>` de cada um descreve a pegada. Nenhum arquivo externo.
- [ ] **Step 4: Editar `build/build.js`**: incluir `['recomendar.js', 'recomendar.js']` na lista de arquivos copiados de `src/`; ler `templates/descobrir.html` e, depois do `write('sobre', ...)`, chamar `write(under('descobrir'), page(under('descobrir'), 'Descubra sua sensibilidade: ponto de partida recomendado', 'Responda 6 perguntas rápidas e receba uma faixa de cm por volta e a sensibilidade equivalente no seu jogo.', fill(descobrir, { optionsJogo: options(defFrom.slug), gamesJson: safeJson(games), defaultsJson: safeJson({ from: defFrom.slug, to: defTo.slug, base: href('') }) })))`.
- [ ] **Step 5: Editar `site.config.json`**: acrescentar em `nav`, depois do Conversor, `{ "href": "/sensibilidade/descobrir/", "label": "Descubra sua sens" }`.
- [ ] **Step 6: Rodar** `npm test`. Esperado: tudo passa.
- [ ] **Step 7: Commit**

```bash
git add templates/descobrir.html build/build.js site.config.json test/build.test.js
git commit -m "feat: página Descubra sua sens (estrutura, SVGs da pegada e menu)"
```

---

### Task 3: Assistente e estilos

**Files:**
- Create: `public/descobrir.js`
- Modify: `src/style.css`
- Modify: `templates/descobrir.html` (apenas `<script type="module" src="/assets/descobrir.js">` no fim, se ainda não estiver)

**Interfaces:**
- Consumes: `recomendar`, `PADS...` de `./recomendar.js`; `parseNumber`, `validateInputs`, `padPercent`, `padLegend` de `./convert.js`; `comboBusca` de `./combo.js`; os ids da Task 2. No navegador esses módulos ficam todos em `/assets/`, lado a lado.
- Produces: comportamento do assistente (sem API para outras tasks).

Comportamento (cada item é checado pelo smoke test da Task 4):
- Um passo visível por vez; `#d-progresso` diz `Passo N de 6`; `#d-voltar` oculto no passo 1; no passo 6 o botão vira `Ver resultado` (`#d-proxima` com esse texto).
- Ao avançar, valida o passo: jogo sempre válido; passo 2 usa `validateInputs({ sens, dpi }, { sensMin, sensMax })` do jogo (sens vazia é aceita, mas DPI não); passos 3 a 6 exigem um rádio marcado, senão `#d-erro` diz `Escolha uma opção para continuar.`. Erro vai no `#d-erro` e o foco volta ao campo com problema. Se o jogo mudar depois, a sens atual é validada de novo ao avançar do passo 2.
- Voltar não apaga respostas. Foco vai para o título do passo ao trocar de passo.
- Pegada: ao passar o mouse (`mouseover`), focar (`focusin`) ou marcar (`change`) uma opção, `#d-previa` mostra só o `svg[data-pegada]` correspondente; ao sair do mouse volta ao da opção marcada, ou fica vazio se nenhuma estiver marcada.
- Resultado: chama `recomendar`, preenche `#d-faixa` (`33 a 50 cm`), `#d-centro`, os três valores de sens (formatados com vírgula e `decimais` do jogo), `#d-avisos` (um `<p>` por aviso), `#d-comparacao` (`Você está X% mais rápido(a) que o centro da faixa`, `mais lento(a)`, ou `Sua sens atual está dentro da faixa`; vazio sem sens atual), `#d-barra` e `#d-pad-legenda` com `padPercent(centroCm)` e `padLegend(centroCm)`, e `#d-link` apontando para `${defaults.base}${jogo}-para-${outro}/?sens=${sensCentro}&dpi=${dpi}` (número com ponto, como `goToPair` do `app.js`), onde `outro` é `defaults.to`, ou `defaults.from` se `defaults.to === jogo`. Foco vai para o título do resultado. `#d-refazer` volta ao passo 1 sem apagar respostas.
- Select de jogo com busca por apelido usando `comboBusca` (mesmo `apelidos` do `app.js`).
- Nada de `localStorage` nem alteração da URL.

Estilos em `src/style.css` (reaproveitar variáveis e classes existentes: `.painel`, `.atalhos`, `.pad`, `.trilho`, `.erro`, `.resultado`, `button.principal`): `.passo` (um por vez, via `hidden`), lista de opções em rádios com área de toque de pelo menos 44 px e borda `var(--acento)` na opção marcada, `#d-previa` com altura reservada (sem salto de layout) e o `svg` ocupando a largura, `.progresso`.

- [ ] **Step 1: Escrever `public/descobrir.js`** conforme o comportamento acima, no estilo de `public/app.js` (módulo ES, `const $ = (id) => document.getElementById(id)`).
- [ ] **Step 2: Escrever o CSS** em `src/style.css`.
- [ ] **Step 3: Rodar** `npm run build`. Esperado: sem erros; `dist/assets/descobrir.js`, `dist/assets/recomendar.js` e `dist/sensibilidade/descobrir/index.html` existem.
- [ ] **Step 4: Rodar** `npm test`. Esperado: tudo passa.
- [ ] **Step 5: Commit**

```bash
git add public/descobrir.js src/style.css templates/descobrir.html
git commit -m "feat: assistente Descubra sua sens (passos, pegada com desenho, resultado)"
```

---

### Task 4: Teste de interface, README e verificação final

**Files:**
- Modify: `test/ui-smoke.mjs`
- Modify: `README.md`

**Interfaces:**
- Consumes: ids e comportamento das Tasks 2 e 3; `base` e `page`/`problems` já existentes em `test/ui-smoke.mjs`.
- Produces: cobertura do percurso completo e documentação.

- [ ] **Step 1: Permitir outro navegador no smoke test.** Em `test/ui-smoke.mjs`, trocar `chromium.launch({ channel: 'msedge' })` por `chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'msedge' })`. No README, anotar a variável.
- [ ] **Step 2: Escrever os trechos novos antes de `assert.deepEqual(problems, [])`**, em `/sensibilidade/descobrir/`:
  - Percurso feliz: escolher Valorant; DPI `800`; passo 3 `grande`; passo 4 `palm`; passo 5 `ambos`; passo 6 `equilibrado`; `Ver resultado`. Esperar `#d-faixa` com `33 a 50 cm`, `#d-sens-centro` com `0,393`, `#d-link` com `href` terminando em `/valorant-para-cs2/?sens=0.393&dpi=800`.
  - Erros (Review Focus 1): DPI `0` no passo 2 → `#d-erro` não vazio e o passo continua o 2; sens atual `99` no Valorant → erro; nenhum texto `NaN` ou `Infinity` em `document.body.innerText`.
  - Mousepad pequeno (Review Focus 2): precisão + braço + pequeno → `#d-avisos` contém `limita a faixa a 50 cm`.
  - DPI extremo (Review Focus 3): DPI `32000` com Valorant → `#d-avisos` contém `Ajuste o DPI`.
  - Voltar (Review Focus 4): no passo 4 marcar `claw`, voltar ao 3 e avançar de novo; `claw` continua marcada. Trocar o jogo no passo 1 depois de preencher uma sens atual inválida para o novo jogo e avançar → erro no passo 2.
  - Pegada no toque (Review Focus 5): contexto novo com `hasTouch: true` e viewport `390x844`; tocar em `claw` → `#d-previa svg[data-pegada="claw"]` visível e os outros dois ocultos; `mouseover` em `palm` com mouse mostra o `palm`.
  - Sem armazenamento: `await page.evaluate(() => localStorage.length)` não aumenta por causa do assistente (comparar antes e depois, usando uma origem limpa).
- [ ] **Step 3: Rodar** `npm run build && CHROMIUM_PATH=/opt/pw-browsers/chromium node test/ui-smoke.mjs`. Se esse caminho não existir, usar `ls /opt/pw-browsers` para achar o executável do Chromium. Esperado: `ui-smoke: ok`. Corrigir o assistente se algo falhar.
- [ ] **Step 4: Atualizar o `README.md`**: uma linha na intro (`Inclui a página Descubra sua sens, que recomenda uma faixa de cm por volta`), a seção `## Descubra sua sens` com onde ficam a regra (`src/recomendar.js`), a página (`templates/descobrir.html`, `public/descobrir.js`) e as fontes (`docs/fontes-sensibilidade.md`), e a variável `CHROMIUM_PATH`.
- [ ] **Step 5: Rodar** `npm test`. Esperado: tudo passa.
- [ ] **Step 6: Commit e push**

```bash
git add test/ui-smoke.mjs README.md
git commit -m "test: percurso da página Descubra sua sens; docs no README"
git push -u origin claude/peaceful-volta-tiwb69
```
