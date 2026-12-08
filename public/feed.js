// Scroll infinito de "Mais notícias": o primeiro lote vem na página; os outros são baixados quando o fim aparece.
const lista = document.querySelector('.feed');
const fim = document.getElementById('fim-feed');
const total = Number(fim.dataset.lotes);
let proximo = 2;

const olho = new IntersectionObserver(([e]) => { if (e.isIntersecting) carregar(); });

// máscara: cartões vazios no formato das notícias; o texto fica só para leitor de tela
const mascara = '<span class="sr-only">Carregando mais notícias</span>' + '<div class="mascara" aria-hidden="true"><i></i><span><b></b><b></b><b></b></span></div>'.repeat(3);

async function carregar() {
  olho.unobserve(fim);
  fim.innerHTML = mascara;
  try {
    // o mínimo de 400 ms evita que o aviso só pisque em conexão rápida
    const [r] = await Promise.all([fetch(`/assets/feed/${proximo}.html`), new Promise((ok) => setTimeout(ok, 400))]);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    lista.insertAdjacentHTML('beforeend', await r.text()); // HTML gerado e escapado pelo nosso build
    proximo += 1;
    fim.textContent = '';
    if (proximo <= total) olho.observe(fim); // observar de novo dispara se o fim ainda está na tela
  } catch {
    const botao = document.createElement('button');
    botao.textContent = 'Não carregou. Tentar de novo';
    botao.addEventListener('click', carregar);
    fim.replaceChildren(botao);
  }
}

if (proximo <= total) olho.observe(fim);
