import { convertSens, cmPer360 } from './convert.js';

const fmt = (n, d) => n.toFixed(d).replace('.', ',');

export function pairContent(from, to) {
  const dpi = 800;
  const sens = from.sensExemplo;
  const res = convertSens(from.yaw, sens, to.yaw);
  const same = from.yaw === to.yaw;
  const yaws = same
    ? `${from.nome} e ${to.nome} usam o mesmo yaw (${fmt(from.yaw, 4)}).`
    : `O yaw do ${from.nome} é ${fmt(from.yaw, 4)} e o do ${to.nome} é ${fmt(to.yaw, 4)}.`;
  return {
    title: `Converter sensibilidade do ${from.nome} para o ${to.nome}`,
    description: `Converta a sensibilidade do ${from.nome} para o ${to.nome} mantendo o mesmo cm/360. Exemplo: ${fmt(sens, from.decimais)} no ${from.nome} equivale a ${fmt(res, to.decimais)} no ${to.nome} com DPI ${dpi}.`,
    conta: `Yaw é quantos graus a câmera gira a cada passo do mouse com sensibilidade 1. ${yaws}`,
    formula: same
      ? 'Use o mesmo número nos dois jogos.'
      : `Sensibilidade no ${to.nome} = sensibilidade no ${from.nome} × ${fmt(from.yaw / to.yaw, 4)}`,
    tabela: [0.5, 0.75, 1, 1.5, 2].map((m) => {
      // arredonda antes de converter, para a linha bater com o valor que a pessoa lê
      const s = Number((sens * m).toFixed(from.decimais));
      return [fmt(s, from.decimais), fmt(convertSens(from.yaw, s, to.yaw), to.decimais), fmt(cmPer360(from.yaw, s, dpi), 1)];
    }),
    dicas: [from.nota, to.nota],
    faq: [
      { q: 'O DPI muda a conversão?', a: 'Não, desde que o DPI seja o mesmo nos dois jogos. Ele só altera o cm/360 mostrado.' },
      { q: 'A conversão é exata?', a: 'É uma estimativa baseada no yaw de cada jogo. Ajuste um pouco no treino, se precisar.' },
    ],
  };
}
