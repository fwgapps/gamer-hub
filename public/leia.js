// "Leia também": o que é do mesmo jogo fica primeiro; depois, os jogos que o leitor mais abre. Tudo só no navegador.
export const ordenar = (itens, gosto) => [...itens].sort((a, b) =>
  b.dataset.rel - a.dataset.rel || (gosto[b.dataset.jogo] ?? 0) - (gosto[a.dataset.jogo] ?? 0));

if (globalThis.document) {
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
