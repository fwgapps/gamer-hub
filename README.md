# Conversor de sensibilidade

Site estático em PT-BR que converte a sensibilidade do mouse entre jogos (Valorant, CS2, Apex Legends, Overwatch 2, Call of Duty, Rainbow Six Siege, TF2, Quake Champions, Destiny 2, CS 1.6, Left 4 Dead 2), com uma página por par de jogos. Sem dependências em produção; Node 18+.

## Rodar

```
npm test          # testes unitários e de build
npm run build     # gera dist/
node test/ui-smoke.mjs   # teste de interface (precisa de npm install e do Edge instalado)
```

`dist/` é servido por qualquer servidor estático.

## Configuração (`site.config.json`)

- `siteName`, `baseUrl` e `basePath` (pasta do conversor, padrão `/sensibilidade`): nome e endereço base (usados em canonical e sitemap).
- `adsEnabled` + `adsenseClient` (`ca-pub-...`): liga os dois espaços de anúncio. O script do AdSense só carrega depois do aceite no banner.
- `affiliateEnabled` + `affiliateLinks` (`[{"titulo": "...", "url": "https://..."}]`): liga o bloco de afiliados.
- `analyticsScript`: URL de um script de medição (vazio = nenhum).

## Adicionar um jogo

Edite `data/games.json` (campos: slug, nome, yaw, sensMin, sensMax, decimais, sensExemplo, nota), registre a fonte do yaw em `docs/fontes-yaw.md` e rode `npm run build`. Os pares novos são gerados sozinhos.

## Publicar

- **Cloudflare Pages:** projeto `gamer-hub`, comando de build `npm run build`, pasta de saída `dist`. Config em `wrangler.jsonc` e `cloudflare/_headers` (copiado para `dist/_headers` no build).
  - Manual: `npx wrangler login` e depois `npm run deploy`.
  - Automático: `.github/workflows/deploy.yml` publica a cada push em `main`. Cadastre os secrets `CLOUDFLARE_API_TOKEN` (permissão *Cloudflare Pages: Edit*) e `CLOUDFLARE_ACCOUNT_ID` no repositório.
- **nginx (Contabo):** copie `dist/` para o servidor e use:

```
server { root /var/www/sensi; location / { try_files $uri $uri/ =404; } }
```

## Migrar para outro domínio

Mude `baseUrl`, rode o build, publique no novo domínio e, no subdomínio antigo, use `return 301 https://NOVO_DOMINIO$request_uri;`. Os caminhos (`/sensibilidade/<origem>-para-<destino>/`) são os mesmos.
