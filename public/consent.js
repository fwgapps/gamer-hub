import { shouldLoadThirdParty } from './consent-logic.js';

const KEY = 'consentimento';
const adsEnabled = document.body.dataset.adsEnabled === 'true';
const client = document.body.dataset.adsenseClient || '';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

function loadAds() {
  if (!/^ca-pub-\d+$/.test(client)) return;
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
  document.head.append(s);
  document.querySelectorAll('.anuncio').forEach((slot) => {
    const ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    ins.dataset.adClient = client;
    ins.dataset.adFormat = 'auto';
    slot.append(ins);
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  });
}

function decide(value) {
  try { localStorage.setItem(KEY, value); } catch { /* sem armazenamento: vale só nesta visita */ }
  document.getElementById('banner-consentimento')?.remove();
  if (shouldLoadThirdParty({ adsEnabled, consent: value })) loadAds();
}

if (adsEnabled) {
  const saved = read();
  if (saved === 'granted' || saved === 'denied') {
    if (shouldLoadThirdParty({ adsEnabled, consent: saved })) loadAds();
  } else {
    const b = document.createElement('div');
    b.id = 'banner-consentimento';
    b.setAttribute('role', 'dialog');
    b.setAttribute('aria-label', 'Consentimento de anúncios');
    const p = document.createElement('p');
    p.textContent = 'Usamos anúncios de terceiros, que podem usar cookies. Você aceita?';
    const yes = document.createElement('button');
    yes.type = 'button'; yes.className = 'principal'; yes.textContent = 'Aceitar';
    yes.addEventListener('click', () => decide('granted'));
    const no = document.createElement('button');
    no.type = 'button'; no.textContent = 'Recusar';
    no.addEventListener('click', () => decide('denied'));
    b.append(p, yes, no);
    document.body.append(b);
  }
}
