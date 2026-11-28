import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPixels } from '../../src/closet-ui/detect.mjs';

test('touching garment colors yield reviewable guesses even with no complete silhouettes', async () => {
  const w=180,h=120;
  const rgb=Buffer.alloc(w*h*3,210);
  for(let y=10;y<110;y++) for(let x=8;x<172;x++) {
    const color=x<65?[168,32,24]:x<110?[39,66,165]:[32,140,59];
    rgb.set(color,(y*w+x)*3);
  }
  const guesses=await detectPixels(w,h,rgb);
  assert.ok(guesses.length>=3);
  for(const guess of guesses) {
    assert.ok(guess.uncertain);
    assert.ok(guess.alternatives.length);
    assert.ok(guess.region.every(n=>Number.isFinite(n) && n>=0 && n<=1));
  }
  rgb.fill(180);
  assert.equal((await detectPixels(w,h,rgb)).length,0);
  assert.equal((await detectPixels(w,h,rgb,4)).length,4);
});
