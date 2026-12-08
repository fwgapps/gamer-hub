// Select com pesquisa (combobox ARIA). O <select> continua guardando o valor e disparando "change".
const normalizar = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, ''); // "csgo" acha "CS GO"

export function comboBusca(select, apelidos = {}, nada = 'Nenhum jogo encontrado') {
  const rotulo = select.parentElement.firstChild.textContent.trim();
  const caixa = document.createElement('span');
  caixa.className = 'combo';
  const input = document.createElement('input');
  const lista = document.createElement('ul');
  lista.id = `${select.id}-lista`;
  lista.setAttribute('role', 'listbox');
  lista.setAttribute('aria-label', rotulo);
  lista.hidden = true;
  for (const [k, v] of Object.entries({ id: `${select.id}-busca`, role: 'combobox', autocomplete: 'off', spellcheck: 'false', 'aria-label': rotulo, 'aria-autocomplete': 'list', 'aria-controls': lista.id, 'aria-expanded': 'false' })) input.setAttribute(k, v);
  caixa.append(input, lista);
  select.before(caixa);
  select.hidden = true;

  let ativo = -1;
  const itens = () => [...lista.querySelectorAll('[data-valor]')];
  const marcar = (i) => {
    const lis = itens();
    ativo = lis.length ? (i + lis.length) % lis.length : -1;
    lis.forEach((li, n) => li.classList.toggle('ativo', n === ativo));
    if (ativo < 0) return input.removeAttribute('aria-activedescendant');
    input.setAttribute('aria-activedescendant', lis[ativo].id);
    lis[ativo].scrollIntoView({ block: 'nearest' });
  };
  const abrir = (termo = '') => {
    const achados = [...select.options].filter((o) => [o.text, ...(apelidos[o.value] ?? [])].some((n) => normalizar(n).includes(normalizar(termo))));
    lista.replaceChildren(...achados.map((o) => {
      const li = document.createElement('li');
      li.id = `${lista.id}-${o.value}`;
      li.dataset.valor = o.value;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(o.selected));
      li.textContent = o.text;
      return li;
    }));
    if (!achados.length) lista.innerHTML = '<li role="option" aria-disabled="true"></li>';
    if (!achados.length) lista.firstChild.textContent = nada;
    lista.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    marcar(termo ? 0 : select.selectedIndex);
  };
  // fechar sempre devolve ao campo o nome do jogo escolhido: texto digitado pela metade não vale
  const fechar = () => {
    lista.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    input.value = select.selectedOptions[0].text;
  };
  const escolher = (valor) => {
    const mudou = select.value !== valor;
    select.value = valor;
    fechar();
    if (mudou) select.dispatchEvent(new Event('change'));
  };

  const abrirTudo = () => { if (lista.hidden) { abrir(); input.select(); } };
  input.addEventListener('focus', abrirTudo);
  input.addEventListener('click', abrirTudo);
  input.addEventListener('input', () => abrir(input.value));
  input.addEventListener('blur', fechar);
  input.addEventListener('keydown', (e) => {
    const dir = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (dir) {
      e.preventDefault();
      if (lista.hidden) abrir(); else marcar(ativo + dir);
    } else if (!lista.hidden && e.key === 'Enter') {
      e.preventDefault();
      if (ativo >= 0) escolher(itens()[ativo].dataset.valor);
    } else if (!lista.hidden && e.key === 'Escape') {
      e.preventDefault();
      fechar();
    }
  });
  lista.addEventListener('mousedown', (e) => e.preventDefault()); // o campo não perde o foco antes do clique
  lista.addEventListener('click', (e) => {
    e.preventDefault(); // dentro do <label>, o clique voltaria ao campo e reabriria a lista
    const li = e.target.closest('[data-valor]');
    if (li) escolher(li.dataset.valor);
  });
  select.addEventListener('change', fechar);
  fechar();
}
