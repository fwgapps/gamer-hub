import { convertSens, cmPer360, inchesPer360 } from './convert.js';

const fmt = (n, d) => n.toFixed(d).replace('.', ',');

export function pairContent(from, to) {
  const dpi = 800;
  const sens = from.sensExemplo;
  const res = convertSens(from.yaw, sens, to.yaw);
  const cm = cmPer360(from.yaw, sens, dpi);
  const ex = `${fmt(sens, from.decimais)} no ${from.nome}`;
  const exTo = `${fmt(res, to.decimais)} no ${to.nome}`;
  const same = from.yaw === to.yaw;
  const ratio = from.yaw / to.yaw;
  return {
    title: `Converter sensibilidade do ${from.nome} para o ${to.nome}`,
    description: `Converta a sensibilidade do ${from.nome} para o ${to.nome} mantendo o mesmo cm/360. Exemplo: ${ex} equivale a ${exTo} com DPI ${dpi}.`,
    sections: [
      {
        h: `Como converter do ${from.nome} para o ${to.nome}`,
        p: `Informe a sensibilidade que você usa no ${from.nome} e o DPI do mouse. A calculadora mostra o valor equivalente no ${to.nome}, com o mesmo cm/360, ou seja, a mesma distância de mouse para dar uma volta completa.`,
      },
      {
        h: 'Por que os números são diferentes',
        p: same
          ? `${from.nome} e ${to.nome} usam o mesmo yaw (${fmt(from.yaw, 4)}), então a sensibilidade é a mesma nos dois jogos.`
          : `O yaw do ${from.nome} é ${fmt(from.yaw, 4)} e o do ${to.nome} é ${fmt(to.yaw, 4)}. Por isso, a sensibilidade do ${to.nome} é a do ${from.nome} multiplicada por ${fmt(ratio, 4)}.`,
      },
      {
        h: 'Exemplo com números reais',
        p: `Com ${ex} e DPI ${dpi}, o giro completo leva ${fmt(cm, 1)} cm (${fmt(inchesPer360(cm), 1)} polegadas). No ${to.nome}, o mesmo giro pede ${exTo}.`,
      },
      { h: `Dica para o ${from.nome}`, p: from.nota },
      { h: `Dica para o ${to.nome}`, p: to.nota },
    ],
    faq: [
      { q: `Qual é o equivalente de ${ex} no ${to.nome}?`, a: `Com o mesmo DPI, é ${exTo}.` },
      { q: 'O DPI muda a conversão?', a: 'Não, desde que o DPI seja o mesmo nos dois jogos. Ele só altera o cm/360 mostrado.' },
      { q: `A conversão do ${from.nome} para o ${to.nome} é exata?`, a: 'É uma estimativa baseada no yaw de cada jogo. Ajuste um pouco no treino, se precisar.' },
    ],
  };
}
