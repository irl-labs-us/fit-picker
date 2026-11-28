import { readFile } from 'node:fs/promises';
import jpeg from 'jpeg-js';
import { detectPixels } from './detect.mjs';

const jpegUrl = bytes => 'data:image/jpeg;base64,' + bytes.toString('base64');
let sampleResult;

function crop({ width, height, data }, region, maxSide = 420) {
  const [x, y, w, h] = region.map((v, i) => Math.round(v * (i % 2 ? height : width)));
  const ratio = Math.min(1, maxSide / Math.max(w, h));
  const outW = Math.max(1, Math.round(w * ratio));
  const outH = Math.max(1, Math.round(h * ratio));
  const rgba = Buffer.alloc(outW * outH * 4);
  for (let row = 0; row < outH; row++) {
    const sy = Math.min(height - 1, y + Math.floor(row * h / outH));
    for (let col = 0; col < outW; col++) {
      const sx = Math.min(width - 1, x + Math.floor(col * w / outW));
      const src = (sy * width + sx) * 3;
      const dst = (row * outW + col) * 4;
      data.copy(rgba, dst, src, src + 3);
      rgba[dst + 3] = 255;
    }
  }
  return jpegUrl(jpeg.encode({ width: outW, height: outH, data: rgba }, 80).data);
}

export async function identifyPhoto(photo, original, railCount, describedCount = 0) {
  let pieces = await detectPixels(photo.width, photo.height, photo.data, railCount);
  if (!pieces.length && !railCount && describedCount && describedCount <= photo.width) {
    pieces = describedCount === 1
      ? [{ name:'Unidentified piece', uncertain:true, region:[0,0,1,1] }]
      : await detectPixels(photo.width, photo.height, photo.data, describedCount);
  }
  return {
    original: original ?? crop(photo, [0, 0, 1, 1], 960),
    candidates: pieces.map(piece => ({ ...piece, image: crop(photo, piece.region) })),
  };
}

async function scanSample() {
  const bytes = await readFile(new URL('./sample.jpg', import.meta.url));
  const photo = jpeg.decode(bytes, { formatAsRGBA: false });
  return identifyPhoto(photo, jpegUrl(bytes));
}

// The shared fixture never changes during a deploy. Each user still gets a
// separate private draft and separate copies of the original and its crops.
export async function sampleImport() {
  sampleResult ??= scanSample().catch(error => {
    sampleResult = undefined;
    throw error;
  });
  return structuredClone(await sampleResult);
}
