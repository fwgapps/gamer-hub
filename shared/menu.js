// Menu do celular do cabeçalho FWG: abre/fecha, Esc, trava o scroll e cometas no fundo (igual ao fwgapps.com).
const btn = document.getElementById('fwg-menu-btn');
const menu = document.getElementById('mobile-menu');
const cv = document.getElementById('fwg-comets');
const rgb = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).split(',').map(Number);
let stop = () => {};

function comets() {
  const ctx = cv.getContext('2d');
  const colors = ['--setor-rgb', '--setor-1-rgb', '--setor-2-rgb'].map(rgb);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = 'round';
  const list = [];
  let next = 0.3, last = 0, raf = 0;
  const spawn = () => {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const angle = ((25 + Math.random() * 40) * Math.PI) / 180;
    const r = Math.random();
    const bright = r < 0.35 ? 0.3 + Math.random() * 0.2 : r < 0.75 ? 0.55 + Math.random() * 0.2 : 0.85 + Math.random() * 0.15;
    const curved = Math.random() > 0.25;
    const turn = curved ? (0.2 + Math.random() * 0.4) * (Math.random() < 0.5 ? 1 : -1) : (Math.random() - 0.5) * 0.1;
    const fromTop = Math.random() < 0.5;
    list.push({
      x: fromTop ? (dir > 0 ? -40 + Math.random() * w * 0.6 : w + 40 - Math.random() * w * 0.6) : dir > 0 ? -40 : w + 40,
      y: fromTop ? -30 : Math.random() * h * 0.5,
      dx: Math.cos(angle) * dir, dy: Math.sin(angle), speed: 300 + Math.random() * 280, turn, bright,
      tail: (0.18 + bright * 0.3) * (0.8 + Math.random() * 0.4),
      rgb: colors[Math.floor(Math.random() * colors.length)], trail: [],
    });
  };
  const frame = (now) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    const t = now / 1000;
    next -= dt;
    if (next <= 0 && list.length < 5) { spawn(); next = 0.6 + Math.random() * 1.6; }
    ctx.clearRect(0, 0, w, h);
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      const a = c.turn * dt, cos = Math.cos(a), sin = Math.sin(a), ndx = c.dx * cos - c.dy * sin;
      c.dy = c.dx * sin + c.dy * cos; c.dx = ndx;
      c.x += c.dx * c.speed * dt; c.y += c.dy * c.speed * dt;
      c.trail.push({ x: c.x, y: c.y, t });
      while (c.trail.length > 1 && t - c.trail[0].t > c.tail) c.trail.shift();
      const out = c.y > h + 120 || c.y < -160 || c.x < -160 || c.x > w + 160;
      if (out && c.trail.every((p) => p.y > h + 60 || p.y < -100 || p.x < -100 || p.x > w + 100)) { list.splice(i, 1); continue; }
      const [r, g, b] = c.rgb, n = c.trail.length, ws = 0.5 + c.bright * 0.9;
      for (let k = 1; k < n; k++) {
        const fade = k / n;
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(Math.pow(fade, 1.5) * c.bright * 0.9).toFixed(3)})`;
        ctx.lineWidth = (0.4 + fade * 1.9) * ws;
        ctx.beginPath(); ctx.moveTo(c.trail[k - 1].x, c.trail[k - 1].y); ctx.lineTo(c.trail[k].x, c.trail[k].y); ctx.stroke();
      }
      ctx.shadowColor = `rgb(${r}, ${g}, ${b})`; ctx.shadowBlur = 4 + c.bright * 14;
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.35 + c.bright * 0.65).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(c.x, c.y, 1.3 + c.bright * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); };
}

function set(open) {
  if (open === menu.hasAttribute('data-open')) return;
  menu.toggleAttribute('data-open', open);
  btn.setAttribute('aria-expanded', String(open));
  btn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  document.body.style.overflow = open ? 'hidden' : '';
  stop();
  stop = open && !matchMedia('(prefers-reduced-motion: reduce)').matches ? comets() : () => {};
  // com o menu aberto o resto da página não recebe foco nem é lido
  for (const el of document.body.children) if (el !== menu) el.inert = open;
  (open ? document.getElementById('fwg-menu-close') : btn).focus();
}

btn.addEventListener('click', () => set(!menu.hasAttribute('data-open')));
document.getElementById('fwg-menu-close').addEventListener('click', () => set(false));
menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => set(false)));
addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
// no desktop o menu some pelo CSS; sem fechar, a página ficaria inerte
matchMedia('(min-width: 768px)').addEventListener('change', (e) => { if (e.matches) set(false); });

// Já estamos no conversor e clicamos no link "Conversor" do menu/rodapé: não recarrega, volta ao topo e a borda dos selects pisca.
const painel = document.getElementById('conversor');
const base = painel && JSON.parse(document.getElementById('page-defaults')?.textContent ?? '{}').base;
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
  if (a.origin !== location.origin || a.hash) return;
  const here = a.pathname === location.pathname;
  const toolLink = painel && base && a.pathname.startsWith(base) && a.closest('header, footer'); // link de navegação para qualquer par do conversor
  if (!here && !toolLink) return;
  e.preventDefault();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  piscar();
});

function piscar() {
  if (!painel) return;
  painel.classList.remove('destaque');
  void painel.offsetWidth; // reinicia a animação se clicarem de novo
  painel.classList.add('destaque');
  painel.addEventListener('animationend', () => painel.classList.remove('destaque'), { once: true });
}

// Chegou ao conversor vindo de outra página do site (link, troca de jogo, inverter): pisca também. Visita de fora, F5 e voltar, não.
if (performance.getEntriesByType('navigation')[0]?.type === 'navigate' && document.referrer.startsWith(`${location.origin}/`)) piscar();
