import { parseNumber, validateInputs } from './convert.js';

export function parseState(search, games, defaults) {
  const q = new URLSearchParams(search);
  const known = (slug) => games.some((g) => g.slug === slug);
  const from = known(q.get('de')) ? q.get('de') : defaults.from;
  const to = known(q.get('para')) ? q.get('para') : defaults.to;
  const g = games.find((x) => x.slug === from);
  const sens = parseNumber(q.get('sens') ?? '');
  const dpi = parseNumber(q.get('dpi') ?? '');
  const limits = { sensMin: g.sensMin, sensMax: g.sensMax };
  return {
    from,
    to,
    sens: validateInputs({ sens, dpi: 800 }, limits).ok ? sens : defaults.sens,
    dpi: validateInputs({ sens: 1, dpi }, { sensMin: 0, sensMax: 1 }).ok ? dpi : defaults.dpi,
  };
}

export const serializeState = (s) =>
  `?de=${encodeURIComponent(s.from)}&para=${encodeURIComponent(s.to)}&sens=${s.sens}&dpi=${s.dpi}`;
