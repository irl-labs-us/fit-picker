import test from 'node:test';
import assert from 'node:assert/strict';
import { listPieces, matchDescription } from '../../src/closet-ui/description.mjs';

test('phone dictation keeps color phrases, separates pieces and expands quantities', () => {
  assert.deepEqual(listPieces('I have a shirt and a black and white sweater, next two blue jeans.'), ['shirt','black and white sweater','blue jeans','blue jeans']);
  assert.deepEqual(listPieces('a cream sweater next a navy shirt'), ['cream sweater','navy shirt']);
  assert.throws(()=>listPieces('50 shirts'));
});

test('photo colors can match a list given out of order, while unrelated extra names stay suggestions', () => {
  const crops=[{name:'Top',color:'White'},{name:'Top',color:'Blue'}];
  matchDescription(crops,['blue shirt','cream cardigan','pink skirt']);
  assert.deepEqual(crops.map(c=>c.name),['cream cardigan','blue shirt']);
  assert.equal(crops[0].descriptionNames.length,3);
  assert.ok(crops.every(c=>c.alternatives.includes('Top')));
});

test('similar crops preserve spoken order and old drafts need no description', () => {
  const crops=[{name:'Top'},{name:'Top'}];
  matchDescription(crops,[]);
  assert.deepEqual(crops,[{name:'Top'},{name:'Top'}]);
  matchDescription(crops,['linen shirt','silk shirt']);
  assert.deepEqual(crops.map(c=>c.name),['linen shirt','silk shirt']);
});
