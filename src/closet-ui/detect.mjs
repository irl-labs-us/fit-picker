import { detectGarments } from './model.mjs';
import { railSuggestions, regionColor } from './rail.mjs';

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

export function unpackPhoto({ width, height, rgb }) {
  if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= maxEdge)) {
    throw new RangeError('Unsupported photo dimensions.');
  }
  if (typeof rgb !== 'string' || rgb.length !== width * height * 4 || !/^[A-Za-z0-9+/]+$/.test(rgb)) {
    throw new TypeError('Invalid photo pixels.');
  }
  return { width, height, data: Buffer.from(rgb, 'base64') };
}

export async function detectPixels(width, height, rgb, railCount) {
  const image = {w:width,h:height,rgb};
  const boxes = railCount ? [] : await detectGarments(image);
  const pieces = [];
  for (const box of boxes) {
    if (box.score < 0.35 || pieces.some(other => isDetailOf(box, other))) continue;
    pieces.push(box);
    if (pieces.length === maxSuggestions) break;
  }
  const coveredWidth = pieces.reduce((sum, piece) => sum + piece.w, 0);
  if (pieces.length < 3 || coveredWidth < width * .55) {
    const partials = railSuggestions(image, maxSuggestions, railCount);
    if (partials.length >= 2) {
      for (const partial of partials) {
        const alreadyFound = pieces.some(piece => {
          const intersectW = Math.min(piece.x+piece.w,partial.x+partial.w)-Math.max(piece.x,partial.x);
          const intersectH = Math.min(piece.y+piece.h,partial.y+partial.h)-Math.max(piece.y,partial.y);
          return intersectW > partial.w*.45 && intersectH > partial.h*.35;
        });
        if (!alreadyFound && pieces.length < maxSuggestions) pieces.push(partial);
      }
    }
    if (!pieces.length) pieces.push(...boxes.slice(0,maxSuggestions).map(box=>({...box,uncertain:true})));
  }
  return pieces.sort((a, b) => a.x - b.x || a.y - b.y).map(box => ({
    name: box.label, color: regionColor(image, box), uncertain: !!box.uncertain, alternatives: box.alternatives,
    region: [box.x / width, box.y / height, box.w / width, box.h / height],
  }));
}
