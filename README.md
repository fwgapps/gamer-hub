# Conversor de sensibilidade

Site estático em PT-BR que converte a sensibilidade do mouse entre jogos (Valorant, CS2, Apex Legends, Overwatch 2, Call of Duty, Rainbow Six Siege, TF2, Quake Champions, Destiny 2, CS 1.6, Left 4 Dead 2), com uma página por par de jogos. Inclui a página Descubra sua sens, que recomenda uma faixa de cm por volta com base em perguntas sobre mousepad, pegada e estilo de mira. Sem dependências em produção; Node 18+.

## Rodar

```
npm test          # testes unitários e de build
npm run build     # gera dist/
node test/ui-smoke.mjs   # teste de interface (precisa de npm install e do Edge instalado; com outro Chromium, use CHROMIUM_PATH=/caminho/do/chromium)
```

`dist/` é servido por qualquer servidor estático.

## Descubra sua sens

Página `/sensibilidade/descobrir/` que faz seis perguntas e recomenda uma faixa de cm por volta de 360°, com a sensibilidade equivalente no jogo escolhido.

- Regra de recomendação: `src/recomendar.js` (testada em `test/`).
- Página: `templates/descobrir.html` e `public/descobrir.js`.
- Fontes dos valores usados: `docs/fontes-sensibilidade.md`.
- O teste de interface (`node test/ui-smoke.mjs`) usa o Edge; defina `CHROMIUM_PATH` para usar outro Chromium.

## Configuração (`site.config.json`)

- `siteName`, `baseUrl` e `basePath` (pasta do conversor, padrão `/sensibilidade`): nome e endereço base (usados em canonical e sitemap).
- `adsEnabled` + `adsenseClient` (`ca-pub-...`): liga os dois espaços de anúncio. O script do AdSense só carrega depois do aceite no banner.
- `affiliateEnabled` + `affiliateLinks` (`[{"titulo": "...", "url": "https://..."}]`): liga o bloco de afiliados.
- `analyticsScript`: URL de um script de medição (vazio = nenhum).

## Adicionar um jogo

Edite `data/games.json` (campos: slug, nome, yaw, sensMin, sensMax, decimais, sensExemplo, nota), registre a fonte do yaw em `docs/fontes-yaw.md` e rode `npm run build`. Os pares novos são gerados sozinhos.

## Publicar

- **Cloudflare (Workers com static assets):** o projeto conectado ao GitHub usa build `npm run build` e deploy `npx wrangler deploy`, publicando a cada push em `main`. Config em `wrangler.jsonc` (o `name` deve ser igual ao nome do projeto no painel) e `cloudflare/_headers` (copiado para `dist/_headers` no build).
  - Manual: `npx wrangler login` e depois `npm run deploy`.
- **nginx (Contabo):** copie `dist/` para o servidor e use:

```
server { root /var/www/sensi; location / { try_files $uri $uri/ =404; } }
```

## Migrar para outro domínio

Mude `baseUrl`, rode o build, publique no novo domínio e, no subdomínio antigo, use `return 301 https://NOVO_DOMINIO$request_uri;`. Os caminhos (`/sensibilidade/<origem>-para-<destino>/`) são os mesmos.
