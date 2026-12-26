// Optional preflight for fixed-size, explicitly line-broken text. CSS px, not device pixels.
const MM_PER_CSS_PX = 25.4 / 96;
function positive(n, name) {
  if (typeof n !== 'number') throw new TypeError(name + ' must be a number');
  if (!Number.isFinite(n) || n <= 0) throw new RangeError(name + ' must be positive and finite');
  return n;
}
export async function measure(text, style, box) {
  if (typeof text !== 'string' || !style || typeof style !== 'object' || Array.isArray(style) ||
      !box || typeof box !== 'object' || Array.isArray(box)) throw new TypeError('expected text, style, box');
  const {fontFamily, fontSizePt, lineHeight = 1.2, minFontSizePt} = style;
  if (typeof fontFamily !== 'string' || !fontFamily.trim()) throw new TypeError('fontFamily required');
  positive(fontSizePt, 'fontSizePt'); positive(lineHeight,'lineHeight');
  if (minFontSizePt !== undefined) positive(minFontSizePt,'minFontSizePt');
  const w = positive(box.width,'box.width'), h = positive(box.height,'box.height');
  const doc = globalThis.document;
  if (!doc?.fonts?.ready) throw new Error('Browser document with FontFaceSet required');
  await doc.fonts.ready; // no network / explicit font loading in this module
  const ctx = doc.createElement('canvas').getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.font = fontSizePt + 'pt ' + fontFamily;
  const lines = text === '' ? [] : text.split(/\r\n|\r|\n/);
  let widthMm = 0;
  for (const line of lines) widthMm = Math.max(widthMm,ctx.measureText(line).width * MM_PER_CSS_PX);
  const heightMm = lines.length * (fontSizePt * 25.4 / 72) * lineHeight;
  const issues = [];
  if (widthMm > w || heightMm > h) issues.push({code:'TEXT_OVERFLOW'});
  if (minFontSizePt !== undefined && fontSizePt < minFontSizePt) issues.push({code:'BELOW_MIN_FONT_PT'});
  return {widthMm,heightMm,issues};
}
