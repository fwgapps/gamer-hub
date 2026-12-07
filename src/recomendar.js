import { cmPer360, sensFromCm } from './convert.js';

export const PADS = ['pequeno', 'medio', 'grande'];
export const PEGADAS = ['palm', 'claw', 'fingertip'];
export const MOVIMENTOS = ['pulso', 'ambos', 'braco'];
export const ESTILOS = ['precisao', 'equilibrado', 'agressivo'];

export const FAIXAS_BASE = { precisao: [45, 65], equilibrado: [33, 50], agressivo: [22, 35] };
export const AJUSTE_MOVIMENTO = { pulso: 0.85, ambos: 1, braco: 1.1 };
export const LARGURA_PAD_CM = { pequeno: 25, medio: 35, grande: 45 };

// Somar um epsilon evita que 29.75 (que em ponto flutuante vira 29.749999...) arredonde para baixo.
const round = (v, casas) => {
  const f = 10 ** casas;
  return Math.round((v + Number.EPSILON * Math.abs(v)) * f) / f;
};
const round1 = (v) => round(v, 1);

const invalido = (campo) => new RangeError(`${campo} inválido`);

// Meia volta (180°) do mouse precisa caber no mousepad: é a mesma regra do teto da faixa.
export function padMeiaVolta(centroCm, pad) {
  const largura = LARGURA_PAD_CM[pad];
  const meia = centroCm / 2;
  return {
    percent: Math.round(Math.min(100, meia / largura * 100) * 10) / 10,
    legenda: `Meia volta ocupa ${String(round1(meia)).replace('.', ',')} cm do seu mousepad de ${largura} cm.`,
  };
}

export function recomendar({ jogo, dpi, pad, pegada, movimento, estilo, sensAtual }) {
  if (!PADS.includes(pad)) throw invalido('pad');
  if (!PEGADAS.includes(pegada)) throw invalido('pegada');
  if (!MOVIMENTOS.includes(movimento)) throw invalido('movimento');
  if (!ESTILOS.includes(estilo)) throw invalido('estilo');
  if (!(typeof dpi === 'number' && Number.isFinite(dpi) && dpi > 0)) throw invalido('dpi');

  const avisos = [];
  const ajuste = AJUSTE_MOVIMENTO[movimento];
  let [min, max] = FAIXAS_BASE[estilo].map((v) => round1(v * ajuste));

  const teto = 2 * LARGURA_PAD_CM[pad];
  if (max > teto) {
    max = teto;
    avisos.push(`Seu mousepad limita a faixa a ${teto} cm por volta; acima disso você teria que levantar o mouse.`);
  }
  if (min > max) min = max;

  const centroCm = round1((min + max) / 2);
  const paraSens = (cm) => round(sensFromCm(jogo.yaw, cm, dpi), jogo.decimais);
  const sens = { lenta: paraSens(max), centro: paraSens(centroCm), rapida: paraSens(min) };

  if (Object.values(sens).some((s) => s < jogo.sensMin || s > jogo.sensMax)) {
    avisos.push(`Com este DPI, a sensibilidade sugerida fica fora do intervalo que o ${jogo.nome} aceita (${jogo.sensMin} a ${jogo.sensMax}). Ajuste o DPI.`);
  }

  let comparacao = null;
  if (sensAtual !== undefined && sensAtual !== null) {
    const atualCm = cmPer360(jogo.yaw, sensAtual, dpi);
    const posicao = atualCm < min ? 'mais-rapida' : atualCm > max ? 'mais-lenta' : 'dentro';
    comparacao = { posicao, percent: Math.round(Math.abs(atualCm - centroCm) / centroCm * 100) };
  }

  return { faixaCm: [min, max], centroCm, sens, avisos, comparacao };
}
