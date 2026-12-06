# Conversor de Sensibilidade — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gerar um site estático em PT-BR que converte a sensibilidade do mouse entre jogos (Valorant, CS2, Apex e um quarto jogo), com uma página indexável por par de jogos.

**Architecture:** Núcleo de cálculo em JavaScript puro (módulos ES, sem dependências), compartilhado entre os testes em Node e o navegador. Um script de build em Node lê `data/games.json` e `site.config.json` e gera `dist/` com HTML estático (home, 12 páginas de par, Sobre, Privacidade, sitemap, robots). A interface roda no navegador sem backend.

**Tech Stack:** Node 18+ (`node --test`, sem pacotes npm), HTML/CSS/JS puro.

**Spec:** `docs/superpowers/specs/2026-12-06-conversor-sensibilidade-design.md`

## Global Constraints

- Idioma único: PT-BR. Evitar gíria muito brasileira quando existir termo neutro. Textos ficam fora do código de cálculo.
- Site estático gerado em `dist/`; nada pode depender de uma hospedagem específica (Cloudflare, Contabo ou outra).
- Nome do app e endereço base são configuração em `site.config.json` (`siteName`, `baseUrl`); nenhum host ou nome fixo em templates ou código. Valor inicial de `baseUrl`: `https://XXX.fwgapps.com`.
- URLs estáveis e curtas: `/<origem>-para-<destino>/` (ex.: `/valorant-para-cs2/`), para o 301 futuro manter o caminho.
- Fórmulas: `cm/360 = (360 / (yaw × sens × DPI)) × 2,54` e `sens_destino = sens_origem × yaw_origem / yaw_destino`. DPI padrão 800.
- Constantes de yaw: CS2 = 0,022; Apex = 0,022; Valorant = 0,07. Quarto jogo: Fortnite só se o yaw for confirmado em duas fontes independentes; caso contrário, Overwatch 2 com yaw 0,0066.
- Cada par gera título, descrição e texto próprios; nenhum par pode repetir título ou descrição de outro.
- Anúncios e afiliados vêm desligados por flag em `site.config.json` (`adsEnabled: false`, `affiliateEnabled: false`). Nenhum script de terceiros carrega sem consentimento.
- Páginas obrigatórias: Sobre e Política de Privacidade.
- Sem prazo fixo; testes unitários cobrem a conversão (valores de referência, ida e volta, entradas inválidas).

## Review Focus

1. DPI vazio, 0, negativo ou texto, e sensibilidade 0, negativa, vazia ou fora do intervalo do jogo → mensagem clara na tela, nunca `NaN`, `Infinity` ou erro no console (Task 1 e Task 4).
2. Decimal com vírgula (`0,35`), comum em teclados PT-BR → aceito como `0.35` (Task 1).
3. Origem igual ao destino → resultado igual à entrada, sem erro; a página desse par não é gerada (Task 2 e Task 3).
4. URL compartilhada adulterada (jogo inexistente, `sens` com `<script>`, DPI absurdo) → cai nos valores padrão, sem inserir HTML e sem quebrar (Task 3 e Task 4).
5. Flags ligadas mas sem consentimento, ou consentimento recusado → nenhuma requisição a terceiros (Task 5).

---

### Task 1: Projeto e núcleo de conversão

**Files:**
- Create: `package.json`, `.gitignore`, `src/convert.js`, `test/convert.test.js`

**Interfaces:**
- Produces (`src/convert.js`, todos exportados):
  - `parseNumber(text: string): number` — aceita `"0,35"` e `"0.35"`; retorna `NaN` para vazio ou inválido.
  - `cmPer360(yaw: number, sens: number, dpi: number): number`
  - `inchesPer360(cm: number): number`
  - `convertSens(fromYaw: number, sens: number, toYaw: number): number`
  - `validateInputs(input: {sens: number, dpi: number}, limits: {sensMin: number, sensMax: number}): {ok: boolean, error?: string}` — `error` em PT-BR; `dpi` válido entre 100 e 32000.

- [ ] **Step 1: Inicializar o projeto** — `git init`; `package.json` com `"type": "module"` e scripts `"test": "node --test"` e `"build": "node build/build.js"`; `.gitignore` com `dist/` e `node_modules/`.
- [ ] **Step 2: Escrever os testes em `test/convert.test.js`** (`node:test` + `node:assert/strict`):
  - `convertSens(0.022, 1, 0.07)` é próximo de `0.3143` (tolerância 0.0005); `convertSens(0.022, 1, 0.0066)` é próximo de `3.333`.
  - Ida e volta: `convertSens(b, convertSens(a, s, b), a)` é próximo de `s` para pares dos yaws acima.
  - `cmPer360(0.022, 1, 800)` é próximo de `51.96` (tolerância 0.01); `inchesPer360(51.96)` próximo de `20.45` (tolerância 0.01).
  - `parseNumber("0,35") === 0.35`, `parseNumber("0.35") === 0.35`, `parseNumber("")` e `parseNumber("abc")` são `NaN`.
  - `validateInputs` retorna `ok:false` com `error` não vazio para sens `0`, `-1`, `NaN`, acima de `sensMax`; para dpi `0`, `NaN`, `50`, `99999`; e `ok:true` para `{sens: 1, dpi: 800}` com limites `{sensMin: 0.01, sensMax: 10}`.
  - `cmPer360` e `convertSens` lançam `RangeError` com yaw, sens ou dpi `<= 0`.
- [ ] **Step 3: Rodar `npm test` e confirmar que falha** (módulo ausente).
- [ ] **Step 4: Implementar `src/convert.js`** com as assinaturas acima; `parseNumber` troca `,` por `.` e rejeita strings com mais de um separador.
- [ ] **Step 5: Rodar `npm test` e confirmar que passa.**
- [ ] **Step 6: Commit** (`feat: núcleo de conversão de sensibilidade`).

### Task 2: Dados dos jogos e pares

**Files:**
- Create: `data/games.json`, `src/games.js`, `src/pairs.js`, `test/games.test.js`

**Interfaces:**
- Consumes: `convertSens` de `src/convert.js`.
- Produces:
  - Formato de cada jogo em `games.json`: `{slug, nome, yaw, sensMin, sensMax, decimais, sensExemplo, nota}` (`nota`: uma dica curta própria do jogo, em PT-BR; `sensExemplo`: sensibilidade típica usada nos exemplos das páginas).
  - `src/games.js`: `loadGames(path: string): Game[]` (lê o JSON, valida campos e lança `Error` com a mensagem do campo ausente ou valor inválido); `getGame(games: Game[], slug: string): Game | undefined`.
  - `src/pairs.js`: `pairs(games: Game[]): {from: Game, to: Game}[]` (todos os pares ordenados com origem diferente do destino); `pairSlug(from: Game, to: Game): string` (`"valorant-para-cs2"`).

- [ ] **Step 1: Verificar os yaw** — confirmar Valorant 0,07, CS2 0,022, Apex 0,022 e o quarto jogo conforme a regra em Global Constraints (pesquisa web; anotar as fontes em um comentário de `docs/fontes-yaw.md`). Se o Fortnite não for confirmado em duas fontes, usar `overwatch-2` (0,0066).
- [ ] **Step 2: Escrever `test/games.test.js`:** `loadGames` carrega 4 jogos; `pairs` retorna `n × (n − 1)` pares (12) e nenhum com `from.slug === to.slug`; `pairSlug` retorna `valorant-para-cs2` para Valorant→CS2; os slugs de todos os pares são únicos; `loadGames` lança para um JSON sem `yaw` (usar arquivo temporário); `convertSens(cs2.yaw, 1, valorant.yaw)` é próximo de `0.3143`.
- [ ] **Step 3: Rodar e confirmar que falha.**
- [ ] **Step 4: Criar `data/games.json`** com os 4 jogos (valores de yaw do Step 1) e implementar `src/games.js` e `src/pairs.js`.
- [ ] **Step 5: Rodar `npm test` e confirmar que passa.**
- [ ] **Step 6: Commit** (`feat: dados dos jogos e pares`).

### Task 3: Estado da URL, conteúdo por par e gerador do site

**Files:**
- Create: `src/state.js`, `src/content.js`, `site.config.json`, `build/render.js`, `build/build.js`, `templates/` (um arquivo por página: `layout.html`, `tool.html`), `test/state.test.js`, `test/build.test.js`

**Interfaces:**
- Consumes: `loadGames`, `getGame`, `pairs`, `pairSlug`, `convertSens`, `cmPer360`.
- Produces:
  - `src/state.js`: tipo `State = {from: string, to: string, sens: number, dpi: number}`; `parseState(search: string, games: Game[], defaults: State): State` (qualquer parâmetro inválido ou ausente cai no valor de `defaults`; aceita `de`, `para`, `sens`, `dpi`; sens com vírgula é aceito); `serializeState(state: State): string` (retorna `?de=...&para=...&sens=...&dpi=...`).
  - `src/content.js`: `pairContent(from: Game, to: Game): {title: string, description: string, sections: {h: string, p: string}[], faq: {q: string, a: string}[]}` — texto em PT-BR montado a partir de `nome`, `nota` e dos números reais (`sensExemplo` convertido, cm/360 do exemplo) de origem e destino, de modo que cada par tenha texto diferente.
  - `site.config.json`: `{siteName, baseUrl, adsEnabled: false, adsenseClient: "", affiliateEnabled: false, affiliateLinks: [], analyticsScript: ""}`.
  - `build/render.js`: `escapeHtml(s: string): string`; `renderPage(ctx): string` (layout comum com `<title>`, descrição, canonical `baseUrl + caminho`); `renderSitemap(baseUrl: string, paths: string[]): string`; `renderRobots(baseUrl: string): string`.
  - `build/build.js`: `build({root: string, outDir: string}): Promise<void>`, que também é executado por `npm run build`. Saída: `dist/index.html`, `dist/<slug>/index.html` (12), `dist/sobre/index.html`, `dist/privacidade/index.html`, `dist/sitemap.xml`, `dist/robots.txt`, `dist/assets/` (cópia de `src/convert.js`, `src/state.js`, `src/consent.js` e de `public/*`). Cada página de par embute os dados dos jogos em `<script type="application/json" id="games-data">`.

- [ ] **Step 1: Testes em `test/state.test.js`:** `parseState("?de=valorant&para=cs2&sens=0,4&dpi=800", ...)` devolve `{from:"valorant", to:"cs2", sens:0.4, dpi:800}`; jogo inexistente, `sens=<script>`, `dpi=0` e `dpi=999999` caem nos `defaults`; `serializeState` seguido de `parseState` devolve o mesmo estado.
- [ ] **Step 2: Testes em `test/build.test.js`** (build em diretório temporário): existem 12 páginas de par e `index.html`; todos os `<title>` e todas as `<meta name="description">` são únicos; cada canonical começa com o `baseUrl` do config; o sitemap lista todas as URLs (home, 12 pares, sobre, privacidade); `robots.txt` aponta para o sitemap; nenhum arquivo em `templates/`, `src/` ou `build/` contém `fwgapps.com`; um jogo com `nota` contendo `<img onerror>` aparece escapado no HTML.
- [ ] **Step 3: Rodar e confirmar que falha.**
- [ ] **Step 4: Implementar `src/state.js`, `src/content.js`, `build/render.js`, `build/build.js` e os templates**, com as assinaturas acima. As páginas Sobre e Privacidade ficam como texto placeholder neste passo; o conteúdo final vem na Task 5.
- [ ] **Step 5: Rodar `npm test` e confirmar que passa; rodar `npm run build` e conferir que `dist/valorant-para-cs2/index.html` existe.**
- [ ] **Step 6: Commit** (`feat: gerador do site e conteúdo por par`).

### Task 4: Interface do conversor no navegador

**Files:**
- Create: `public/app.js`, `public/style.css`, `test/ui-smoke.mjs` (script de verificação, fora do `npm test`)
- Modify: `templates/tool.html` (marcação do formulário e do resultado)

**Interfaces:**
- Consumes: `parseNumber`, `convertSens`, `cmPer360`, `inchesPer360`, `validateInputs` (`./convert.js`); `parseState`, `serializeState` (`./state.js`); dados de `#games-data`.
- Produces: `public/app.js` (módulo ES, sem exports) liga o formulário: origem, destino, sens, DPI (padrão 800), botão inverter, copiar resultado e copiar link. Guarda o último estado em `localStorage` (chave `ultimo-estado`); a URL tem prioridade sobre o `localStorage`, e este sobre os padrões da página do par.

- [ ] **Step 1: Escrever `test/ui-smoke.mjs`** usando Playwright (`require('playwright')` já instalado no ambiente): abre `dist/valorant-para-cs2/index.html` por um servidor estático local; digita sens `0,4` e confere o resultado próximo de `1,27` (arredondado conforme `decimais` do destino); sens `abc` e DPI `0` mostram mensagem de erro e o resultado fica vazio, sem `NaN` nem `Infinity` no DOM e sem erros no console; botão inverter troca origem e destino; abrir `?de=cs2&para=valorant&sens=%3Cscript%3E&dpi=0` carrega os valores padrão e não injeta nó `<script>`; recarregar a página restaura o último estado do `localStorage`.
- [ ] **Step 2: Rodar o script e confirmar que falha** (`npm run build && node test/ui-smoke.mjs`).
- [ ] **Step 3: Implementar `public/app.js`, `public/style.css` e a marcação em `templates/tool.html`.** Resultados sempre atribuídos com `textContent`, nunca `innerHTML`. Layout simples, legível e responsivo (celular primeiro), com o resultado em destaque.
- [ ] **Step 4: Rodar o script de verificação e confirmar que passa; abrir uma página de par e conferir visualmente em largura de celular e de desktop.**
- [ ] **Step 5: Commit** (`feat: interface do conversor`).

### Task 5: Consentimento, anúncios/afiliados e páginas legais

**Files:**
- Create: `src/consent.js`, `public/consent.js`, `test/consent.test.js`
- Modify: `build/render.js` (blocos de anúncio e afiliado), `templates/layout.html`, conteúdo de `sobre` e `privacidade`

**Interfaces:**
- Produces:
  - `src/consent.js`: `shouldLoadThirdParty(flags: {adsEnabled: boolean, consent: "granted" | "denied" | null}): boolean` — verdadeiro só com `adsEnabled === true` e `consent === "granted"`.
  - `public/consent.js`: banner (aceitar/recusar) que grava a escolha em `localStorage` (`consentimento`) e só então injeta o script do AdSense com `adsenseClient` do config. Lê as flags de atributos `data-*` do `<body>`.
  - `build/render.js`: dois espaços de anúncio (abaixo do resultado e no fim do texto) e um bloco de afiliados, renderizados só quando `adsEnabled` / `affiliateEnabled`; links vêm de `affiliateLinks` com `rel="sponsored noopener"`. `analyticsScript` só é incluído se não vazio.

- [ ] **Step 1: Escrever `test/consent.test.js`:** `shouldLoadThirdParty` é falso para `{adsEnabled:true, consent:null}`, `{adsEnabled:true, consent:"denied"}` e `{adsEnabled:false, consent:"granted"}`, e verdadeiro para `{adsEnabled:true, consent:"granted"}`. Em `test/build.test.js`, acrescentar: com as flags padrão (desligadas), o HTML gerado não contém `adsbygoogle`, `googlesyndication` nem blocos de afiliado; com `affiliateEnabled:true` e um link configurado, o bloco aparece com `rel="sponsored noopener"`.
- [ ] **Step 2: Rodar e confirmar que falha.**
- [ ] **Step 3: Implementar `src/consent.js`, `public/consent.js` e as mudanças de render/templates.**
- [ ] **Step 4: Escrever o conteúdo final de Sobre (o que é o app, de onde vêm as fórmulas, aviso de que é estimativa) e de Privacidade (dados guardados só no navegador, cookies e anúncios, consentimento, contato), em PT-BR.**
- [ ] **Step 5: Rodar `npm test` e confirmar que passa; no navegador, com `adsEnabled` ligado em um config de teste, conferir que nenhuma requisição ao Google sai antes de aceitar o banner.**
- [ ] **Step 6: Commit** (`feat: consentimento, anúncios por flag e páginas legais`).

### Task 6: Verificação final e publicação

**Files:**
- Create: `README.md`
- Modify: nenhum código; ajustes só se a verificação achar falha

- [ ] **Step 1: Escrever `README.md`:** como rodar (`npm test`, `npm run build`), como ligar anúncios e afiliados em `site.config.json`, como adicionar um jogo (editar `games.json` e rodar o build), como publicar `dist/` (Cloudflare Pages ou pasta servida por nginx na Contabo, com um exemplo de `server` de uma linha de `root` e `try_files $uri $uri/ =404;`) e como migrar depois: `return 301 https://NOVO_DOMINIO$request_uri;` no subdomínio antigo, mantendo os mesmos caminhos.
- [ ] **Step 2: Rodar a verificação completa:** `npm test`, `npm run build`, `node test/ui-smoke.mjs`; conferir que as 12 páginas abrem, que os links internos entre pares funcionam e que o HTML não contém `XXX.fwgapps.com` fora de `baseUrl` no sitemap e nos canonicals.
- [ ] **Step 3: Conferir valores de referência no navegador:** CS2 1,0 → Valorant ≈ 0,314; CS2 1,0 → quarto jogo conforme o yaw escolhido na Task 2.
- [ ] **Step 4: Commit** (`docs: README e verificação final`).
