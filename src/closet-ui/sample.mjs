import { readFile } from 'node:fs/promises';
import jpeg from 'jpeg-js';
import { detectPixels } from './detect.mjs';

const jpegUrl = bytes => 'data:image/jpeg;base64,' + bytes.toString('base64');
let sampleResult;

function crop({ width, height, data }, region) {
  const [x, y, w, h] = region.map((v, i) => Math.round(v * (i % 2 ? height : width)));
  const rgba = Buffer.alloc(w * h * 4);
  for (let row = 0; row < h; row++) {
    const start = ((y + row) * width + x) * 3;
    for (let col = 0; col < w; col++) {
      const i = (row * w + col) * 4;
      rgba[i] = data[start + col * 3];
      rgba[i + 1] = data[start + col * 3 + 1];
      rgba[i + 2] = data[start + col * 3 + 2];
      rgba[i + 3] = 255;
    }
  }
  return jpegUrl(jpeg.encode({ width: w, height: h, data: rgba }, 83).data);
}

async function scanSample() {
  const bytes = await readFile(new URL('./sample.jpg', import.meta.url));
  const photo = jpeg.decode(bytes, { formatAsRGBA: false });
  const pieces = await detectPixels(photo.width, photo.height, photo.data);
  return {
    original: jpegUrl(bytes),
    candidates: pieces.map(piece => ({ ...piece, image: crop(photo, piece.region) })),
  };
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
