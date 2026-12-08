// "Leia também": o que é do mesmo jogo fica primeiro; depois, os jogos que o leitor mais abre. Tudo só no navegador.
export const ordenar = (itens, gosto) => [...itens].sort((a, b) =>
  b.dataset.rel - a.dataset.rel || (gosto[b.dataset.jogo] ?? 0) - (gosto[a.dataset.jogo] ?? 0));

if (globalThis.document) {
  // no alto da página o cabeçalho fica sobre a capa (o visual está em src/tailwind.css); sem script, é a barra de sempre
  const cabecalho = document.querySelector('header.fwg');
  const sobreCapa = () => cabecalho?.classList.toggle('sobre-capa', scrollY < 8);
  addEventListener('scroll', sobreCapa, { passive: true });
  sobreCapa();
  // trailer: só no clique o player do YouTube entra na página, na versão sem cookies
  for (const a of document.querySelectorAll('.trailer a')) {
    a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const player = Object.assign(document.createElement('iframe'), {
        src: `https://www.youtube-nocookie.com/embed/${a.dataset.video}?autoplay=1`,
        title: a.dataset.titulo,
        allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
      });
      a.replaceWith(player);
      player.focus();
    });
  }
  // menu de lojas do texto: abre junto da palavra clicada (sem este script ele abre no meio da tela)
  for (const menu of document.querySelectorAll('.menu-lojas')) {
    menu.addEventListener('toggle', (e) => {
      if (e.newState !== 'open') return;
      const r = menu.previousElementSibling.getBoundingClientRect();
      const cabeAbaixo = r.bottom + menu.offsetHeight + 8 <= innerHeight;
      Object.assign(menu.style, {
        inset: 'auto', margin: '0',
        top: `${cabeAbaixo ? r.bottom + 4 : r.top - menu.offsetHeight - 4}px`,
        left: `${Math.max(8, Math.min(r.left, document.documentElement.clientWidth - menu.offsetWidth - 8))}px`,
      });
      addEventListener('scroll', () => menu.hidePopover(), { once: true });
    });
  }
  let gosto = {};
  try {
    gosto = JSON.parse(localStorage.getItem('fwg-gosto')) ?? {};
    const jogo = document.querySelector('.materia')?.dataset.jogo;
    if (jogo) {
      gosto[jogo] = (gosto[jogo] ?? 0) + 1;
      localStorage.setItem('fwg-gosto', JSON.stringify(gosto));
    }
  } catch { /* sem armazenamento ou valor estragado: fica a ordem do build */ }
  const lista = document.querySelector('.relacionadas');
  if (lista) ordenar(lista.children, gosto).forEach((li, i) => { li.hidden = i >= 3; lista.append(li); });
}
