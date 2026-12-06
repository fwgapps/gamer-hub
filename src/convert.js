const positive = (name, v) => {
  if (!(typeof v === 'number' && Number.isFinite(v) && v > 0)) throw new RangeError(`${name} deve ser maior que zero`);
};

export function parseNumber(text) {
  const s = String(text ?? '').trim();
  if (!/^\d+([.,]\d+)?$|^[.,]\d+$/.test(s)) return NaN;
  return Number(s.replace(',', '.'));
}

export function cmPer360(yaw, sens, dpi) {
  positive('yaw', yaw); positive('sens', sens); positive('dpi', dpi);
  return (360 / (yaw * sens * dpi)) * 2.54;
}

// Desenho do resultado: o trajeto do mouse sobre um mousepad grande.
export const PAD_CM = 45;
export const padPercent = (cm) => Math.min(100, (cm / PAD_CM) * 100);
export const padLegend = (cm) => (cm > PAD_CM
  ? `Passa de um mousepad de ${PAD_CM} cm: você teria que levantar o mouse.`
  : `O quadro representa um mousepad de ${PAD_CM} cm de largura.`);

export function sensFromCm(yaw, cm, dpi) {
  positive('yaw', yaw); positive('cm', cm); positive('dpi', dpi);
  return (360 * 2.54) / (yaw * cm * dpi);
}

export function inchesPer360(cm) {
  return cm / 2.54;
}

export function convertSens(fromYaw, sens, toYaw) {
  positive('yaw de origem', fromYaw); positive('sens', sens); positive('yaw de destino', toYaw);
  return (sens * fromYaw) / toYaw;
}

export function validateInputs({ sens, dpi }, { sensMin, sensMax }) {
  if (!Number.isFinite(dpi) || dpi < 100 || dpi > 32000) return { ok: false, campo: 'dpi', error: 'Informe um DPI entre 100 e 32000.' };
  if (!Number.isFinite(sens) || sens <= 0) return { ok: false, campo: 'sens', error: 'Informe uma sensibilidade maior que zero.' };
  if (sens < sensMin || sens > sensMax) return { ok: false, campo: 'sens', error: `A sensibilidade deve ficar entre ${sensMin} e ${sensMax} neste jogo.` };
  return { ok: true };
}
