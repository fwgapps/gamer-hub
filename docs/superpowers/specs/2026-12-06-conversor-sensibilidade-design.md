# Conversor de Sensibilidade entre Jogos — Design

Data: 2026-12-06 · Status: aguardando aprovação

## Intenção e porquê

Um app novo e independente para jogadores: converte a sensibilidade do mouse
de um jogo para outro, mantendo a mesma sensação de movimento. A intenção é
atrair tráfego de busca em português (PT-BR, que também atende Portugal) e
monetizar com anúncios e afiliados (mouses, mousepads). O foco em português
é deliberado: há menos concorrência do que em inglês. É a primeira de uma
possível linha de ferramentas gamer pequenas.

## Roadmap (fora do escopo desta v1, só para orientar a estrutura)

- **v1 (este design):** conversor de sensibilidade.
- **v2:** catálogo de jogadores profissionais lusófonos (configurações e
  equipamento), reaproveitando o conversor em cada página de jogador.
- **v3 (ideia do dono, a decidir):** versão mais leve do catálogo, só com
  periféricos e quem os usa, sem sensibilidade nem mira. Pede menos dados e
  encaixa melhor nos afiliados, e pode até vir antes da v2.
- **Mais adiante:** um mini blog/notícias gamer, se o site crescer. Por isso
  o nome e a estrutura não devem ficar presos a "sensibilidade", e o gerador
  de páginas deve poder receber conteúdo editorial (ex.: arquivos Markdown)
  sem refazer o site.

## Objetivos

- O jogador escolhe o jogo de origem, digita a sensibilidade (e o DPI) e
  recebe a sensibilidade equivalente em outro jogo, mais o cm/360.
- Uma página própria e indexável por par de jogos (ex.: "Valorant para CS2").
- Funciona bem no celular, sem login e sem backend.
- Resultados corretos. Número errado destrói a confiança numa ferramenta
  assim.
- Pronto para anúncios (AdSense) e para um bloco de afiliados, ativados por
  configuração.

## Não objetivos (v1)

- Sensibilidade de mira com zoom/scope (ADS) e multiplicadores por arma.
- Contas, histórico na nuvem, backend, banco de dados (não são necessários
  agora, mas não estão proibidos para versões futuras).
- Outros idiomas (inglês, PT-PT).
- Mais de 4 jogos.
- Catálogo de pros e de periféricos (ver Roadmap).

## Anti-objetivos (seria fracasso mesmo "funcionando")

- Páginas por par com texto quase idêntico: o Google trata como conteúdo
  fino e o AdSense recusa.
- Conversões erradas ou não verificadas.
- Poluir a página com anúncios a ponto de atrapalhar o uso.

## Restrições

- Não há limitação técnica de arquitetura. A v1 será estática (HTML, CSS e
  JavaScript puro) por ser uma **escolha**: usa menos recursos, é mais barata
  e mais simples de manter. Se uma versão futura precisar de backend (contas,
  banco de dados para o catálogo, etc.), isso é permitido.
- Hospedagem livre: a v1 roda em Cloudflare, no servidor da Contabo ou em
  qualquer outra. Nada no design depende de uma delas.
- Sem prazo fixo. A qualidade da v1 vale mais que a velocidade.
- Privacidade: se houver anúncios para visitantes da Europa, é preciso
  banner de consentimento (GDPR/LGPD) e página de política de privacidade.
  O AdSense exige essa página.
- Mensuração de tráfego humano por uma ferramenta sem cookies (por exemplo
  Cloudflare Web Analytics, ou outra equivalente), sem acoplar o app a ela.

## Abordagens consideradas

1. **Uma página única com app em JS.** Mais simples, mas só uma URL para o
   Google indexar. Não resolve o objetivo de SEO.
2. **Páginas estáticas por par, geradas por um script, com o mesmo JS de
   conversão.** Uma URL por par, cada uma com texto próprio, e o cálculo
   roda no navegador. Escolhida.
3. **Framework (Astro/Next).** Entrega o mesmo resultado com mais peso e mais
   manutenção do que uma ferramenta desse tamanho precisa.

A escolha da 2 é uma decisão minha, sustentada pelo objetivo de SEO.

## Design

### Jogos da v1
Valorant, CS2, Apex Legends, Fortnite. São 12 pares direcionais (4 × 3),
ou seja, 12 páginas mais a home da ferramenta.

### Cálculo
Cada jogo tem um valor de yaw (graus por contagem do mouse a sensibilidade
1.0). A conversão mantém o mesmo cm/360:

- `cm/360 = (360 / (yaw × sens × DPI)) × 2,54`
- `sens_destino = sens_origem × yaw_origem / yaw_destino`
- Se o DPI for informado, ele entra no cm/360 e na conversão. O DPI do
  destino é o mesmo do origem por padrão.

Constantes de partida, a verificar contra fonte antes de publicar: CS2 e
Apex = 0,022; Valorant = 0,07; Fortnite = a confirmar. Se não for possível
confirmar o valor do Fortnite de forma confiável, ele é trocado por
Overwatch 2 (0,0066) ou fica de fora.

### Dados
Um arquivo `games.json` com nome, slug, yaw, intervalo válido de
sensibilidade e observações por jogo. Adicionar um jogo novo é editar esse
arquivo e rodar o gerador.

### Interface
Uma tela só:

```
 [ Jogo de origem v ]  [ Sensibilidade ]  [ DPI 800 ]
            [ ⇄ inverter ]
 [ Jogo de destino v ]
 ───────────────────────────────
 Sensibilidade no destino:  0,314
 cm/360: 32,4   ·  polegadas/360: 12,8
 [ Copiar ]  [ Compartilhar link ]
```

- Resultado calculado ao digitar, sem botão de enviar.
- Parâmetros na URL (`?de=valorant&sens=0.4&dpi=800`), assim o link
  compartilhado abre pronto.
- Último jogo, sensibilidade e DPI guardados em `localStorage`.
- Casas decimais coerentes com cada jogo (ex.: 3 casas no CS2).

### Idiomas
- Um único idioma: **PT-BR**, que serve também o público de Portugal.
  Evita-se vocabulário muito brasileiro quando existir termo neutro, para
  não afastar quem lê de Portugal.
- Inglês e PT-PT não fazem parte da v1. Os textos ficam separados do
  código, então adicionar outro idioma depois é possível sem refazer o app.

### Páginas e SEO
- Home da ferramenta e 12 páginas de par, geradas por um script Node simples
  a partir de um template e do `games.json`.
- Cada página tem título e descrição próprios, um texto único (como usar,
  por que as sensibilidades diferem, exemplo numérico real do par) e um FAQ
  curto. Evita-se copiar o mesmo parágrafo em todas.
- `sitemap.xml`, `robots.txt`, tag canonical e links internos entre os pares.
- Páginas obrigatórias: Sobre e Política de Privacidade.

### Monetização
- Dois espaços de anúncio, um abaixo do resultado e um no fim do texto,
  desativados por uma flag de configuração até o AdSense aprovar o site.
- Um bloco de afiliados ("mouses populares", "mousepads") com links
  configuráveis em arquivo, também ligado por flag. Sem links no código
  até o dono se cadastrar nos programas.
- Banner de consentimento antes de carregar anúncios ou scripts de
  terceiros.

### Testes
Testes unitários da função de conversão com valores de referência
conhecidos (ex.: CS2 1,0 equivale a cerca de 0,314 no Valorant; CS2 1,0
equivale a cerca de 3,33 no Overwatch), ida e volta (A→B→A volta ao valor
original) e entradas inválidas.

## Deixado para quem for construir

- Estrutura de pastas e estilo visual.
- Texto de cada página, em PT-BR, sem repetição entre pares.
- Casas decimais por jogo e limites de entrada.
- Como empacotar o site para a hospedagem escolhida.

## Nome, endereço e migração futura

- "TryHard" é o nome de trabalho do projeto, mas o domínio já está ocupado,
  então o nome será trocado no futuro.
- Na v1 o app tem um nome voltado a sensibilidade e fica num subdomínio do
  fwgapps.com (`XXX.fwgapps.com`, com XXX a definir).
- Se um domínio próprio for comprado, o subdomínio passa a redirecionar para
  ele com redirecionamento permanente (301), página a página.
- Consequências para a construção: o endereço base e o nome do app são
  configuração (não ficam espalhados no código), e as URLs das páginas (ex.:
  `/valorant-para-cs2`) devem ser estáveis e curtas, para que o 301 mantenha
  o mesmo caminho no domínio novo e preserve o ranking.

## Pendências para o dono

- Subdomínio da v1 (`XXX.fwgapps.com`) e o nome público do app, voltados a
  sensibilidade (ex.: algo com "sens" ou "sensi"). Não bloqueia o desenvolvimento.
- Onde publicar: Cloudflare, Contabo ou outro (não bloqueia o desenvolvimento).
- Contas de AdSense e de afiliados, que são feitas depois do site no ar.
