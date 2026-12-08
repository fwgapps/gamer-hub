# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Site estático em PT-BR (FWG Gamer, tag `<Gamer />`) portal gamer com notícias na home e ferramentas; a primeira é o conversor de sensibilidade de mouse, com uma página indexável por par de jogos. Sem dependências em produção. Código, comentários, textos e commits são em português.

## Comandos

```
npm install
npm test                                  # unitários e de build (node:test)
node --test test/convert.test.js          # um arquivo
node --test --test-name-pattern="sitemap" test/build.test.js   # um teste pelo nome
npm run build                             # gera dist/ (HTML + CSS do Tailwind)
node test/ui-smoke.mjs                    # interface; exige build antes e o Edge instalado
node test/cls.mjs                         # mede layout shift; mesmas exigências
npm run build:teste                       # build com 20 notícias falsas, para conferir o layout; não publicar
npm run deploy                            # build + wrangler deploy
```

Não há lint. `ui-smoke.mjs` e `cls.mjs` não entram no `npm test`. Para ver o site, use a configuração `dist` de `.claude/launch.json` (porta 8080); não há watch, então rode o build a cada mudança.

## Arquitetura

`build/build.js` é o gerador: lê `site.config.json`, `data/games.json` e `templates/`, apaga `dist/` e escreve tudo de novo. `build/render.js` tem o `fill()` (`{{chave}}` escapa, `{{{chave}}}` insere HTML cru), a montagem de cabeçalho/rodapé a partir de `shared/`, sitemap e robots. O build do Tailwind roda depois, então `build()` sozinho (como nos testes) não gera `style.css`.

**O mesmo código roda no Node e no navegador.** O build copia para `dist/assets/`:

- `src/convert.js`, `src/state.js` (puros, sem APIs do Node, pois vão para o navegador)
- `src/consent.js` → `consent-logic.js` (renomeado; `public/consent.js` é quem o importa)
- `shared/menu.js` → `fwg-menu.js`
- tudo de `public/`

Por isso os imports em `public/*.js` (ex.: `./convert.js`) só resolvem em `dist/`. Um módulo novo de `src/` usado no navegador precisa entrar na lista de cópia em `build.js`.

**Páginas de par** (`<basePath>/<origem>-para-<destino>/`): o resultado já é calculado no build, para a página nascer completa sem salto de layout; `public/app.js` depois assume e recalcula. Mudança na conta ou na formatação deve valer nos dois lados. Trocar de jogo no navegador navega para a página do outro par. O texto de cada par vem de `src/content.js`.

`<basePath>/` só redireciona (noindex, fora do sitemap) para o `defaultPair`, e o `build.js` reescreve os links de `nav`/`cta` para apontarem direto ao par, evitando a piscada do redirecionamento.

**Notícias:** `build/noticias.js` publica só os `.md` direto em `content/noticias/` com `status: aprovado` (rascunhos ficam em `rascunhos/`). O cabeçalho é lido por um parser próprio, não é YAML completo: campo novo precisa entrar em `parseNoticia`. O slug é o nome do arquivo sem a data, e a imagem é `public/noticias/<slug>.jpg`. As 5 mais novas ficam no topo da home; as demais vêm em lotes de 6, que `public/feed.js` busca em `dist/assets/feed/`.

**CSS:** `src/style.css` estiliza as páginas e o conversor; `src/tailwind.css` o importa e adiciona Tailwind v4 sem preflight, usado no cabeçalho/rodapé de `shared/` (resets restritos a `.fwg`). As cores do setor ficam no `@theme` de `tailwind.css`.

## Regras do projeto

- Nenhum domínio fixo em `templates/`, `src/` ou `build/`: use `baseUrl` do config (há teste para isso).
- Jogo novo: `data/games.json` (`slug, nome, yaw, sensMin, sensMax, decimais, sensExemplo, nota`; `apelidos` alimenta a busca), mais a fonte do yaw em `docs/fontes-yaw.md`. Sem fontes concordantes, o jogo não entra: número errado é o pior defeito do site. `test/build.test.js` fixa a contagem de páginas de par e do sitemap, que precisa ser atualizada.
- Páginas por par não podem ter texto quase idêntico (conteúdo fino, recusado pelo AdSense).
- Anúncios, afiliados e analytics ligam só por `site.config.json`; o script do AdSense só carrega após o aceite no banner.
- Direção de arte em `docs/superpowers/specs/2026-12-06-direcao-de-arte.md`. Specs e planos ficam em `docs/superpowers/`.
- Notícias seguem a skill `noticias-games` (`.claude/skills/`): só o dono aprova, e commit ou deploy só quando ele pedir. Mudança no formato do arquivo vale na skill e em `parseNoticia`.
- Não amarrar nomes nem estrutura do site a "sensibilidade": o conversor é uma ferramenta entre outras que virão.

## Publicação

Cloudflare Workers com static assets: cada push em `main` publica (`wrangler.jsonc`; `cloudflare/_headers` vai para `dist/_headers`). Atenção: `origin/HEAD` aponta para `claude/conversor-sensibilidade`, não para `main`. Alternativa em nginx e migração de domínio estão no `README.md`.
