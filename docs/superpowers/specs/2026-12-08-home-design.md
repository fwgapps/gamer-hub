# Home do `<Gamer />` — Design curto

Data: 2026-12-08 · Status: aprovado na conversa

- **Porquê:** a home só listava links; precisa explicar o que é o site e dar direção.
- **Nome:** `<Gamer />` na página (FWG é a marca principal); "FWG Gamer" nos títulos
  (`siteName`). O endereço não muda.
- **Conteúdo (terceira versão):** a home é um portal, não o conversor. Título, área grande
  de Notícias com espaço reservado, e três blocos: Ferramentas (conversor), Periféricos e
  Pro players ("em breve"). O menu aponta para Ferramentas.
- **Não objetivos:** mudar o conversor.
- **Futuro:** o site deve evoluir para portal de notícias; cada novidade entra como
  mais um bloco na home.
- **Abordagens:** (1) template `templates/home.html` no gerador atual, escolhida;
  (2) página escrita à parte, que perde o cabeçalho e o rodapé compartilhados;
  (3) cartões vindos de configuração, que não se pagam com uma ferramenta só.
- **Notícias (acrescentado):** arquivos aprovados em `content/noticias/` viram página própria
  e cartão na home, com arte oficial do jogo (com crédito) em `public/noticias/`.
