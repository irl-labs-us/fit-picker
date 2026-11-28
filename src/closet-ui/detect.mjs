import { detectGarments } from './model.mjs';

export const maxEdge = 960;
export const maxSuggestions = 12;

// The detector can report a sleeve or collar as another piece. Drop small
// boxes almost entirely enclosed by a more confident, larger garment.
function isDetailOf(piece, other) {
  if (piece.w * piece.h > other.w * other.h * 0.45) return false;
  const right = Math.min(piece.x + piece.w, other.x + other.w);
  const bottom = Math.min(piece.y + piece.h, other.y + other.h);
  const width = Math.max(0, right - Math.max(piece.x, other.x));
  const height = Math.max(0, bottom - Math.max(piece.y, other.y));
  return width * height / (piece.w * piece.h) >= 0.9;
}

export async function detectPhoto({ width, height, rgb }) {
  if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= maxEdge)) {
    throw new RangeError('Unsupported photo dimensions.');
  }
  if (typeof rgb !== 'string' || rgb.length !== width * height * 4 || !/^[A-Za-z0-9+/]+$/.test(rgb)) {
    throw new TypeError('Invalid photo pixels.');
  }
  return detectPixels(width, height, Buffer.from(rgb, 'base64'));
}

export async function detectPixels(width, height, rgb) {
  const boxes = await detectGarments({ w: width, h: height, rgb });
  const pieces = [];
  for (const box of boxes) {
    if (box.score < 0.35 || pieces.some(other => isDetailOf(box, other))) continue;
    pieces.push(box);
    if (pieces.length === maxSuggestions) break;
  }
  return pieces.sort((a, b) => a.x - b.x || a.y - b.y).map(box => ({
    name: box.label,
    region: [box.x / width, box.y / height, box.w / width, box.h / height],
  }));
}
