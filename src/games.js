import { readFileSync } from 'node:fs';

const NUM = ['yaw', 'sensMin', 'sensMax', 'decimais', 'sensExemplo'];
const STR = ['slug', 'nome', 'nota'];

export function loadGames(path) {
  const list = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(list) || !list.length) throw new Error('games.json deve ser uma lista não vazia');
  for (const g of list) {
    for (const k of STR) if (typeof g[k] !== 'string' || !g[k]) throw new Error(`Jogo ${g.slug ?? '?'}: campo ausente ou inválido: ${k}`);
    for (const k of NUM) if (typeof g[k] !== 'number' || !Number.isFinite(g[k]) || g[k] < 0) throw new Error(`Jogo ${g.slug}: campo ausente ou inválido: ${k}`);
    if (g.yaw <= 0) throw new Error(`Jogo ${g.slug}: campo ausente ou inválido: yaw`);
  }
  return list;
}

export const getGame = (games, slug) => games.find((g) => g.slug === slug);
