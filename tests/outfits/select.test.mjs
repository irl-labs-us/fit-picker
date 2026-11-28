import assert from 'node:assert/strict';
import test from 'node:test';
import { selectLooks } from '../../src/outfit-ui/select.mjs';

const closet = names => names.map((name, index) => ({ id: String(index), name, has_image: index === 0 }));
const plan = (activity, setting = 'Indoors') => [{ activity, setting }];

test('occasion changes the first fit and keeps the original item and image identity', () => {
  const items = closet(['Green satin dress', 'Blue Oxford shirt', 'Tailored trousers', 'Black loafers']);
  const work = selectLooks(items, plan('Client meeting'));
  const wedding = selectLooks(items, plan('Wedding reception'));
  assert.deepEqual(work.looks[0].pieces, [items[1], items[2], items[3]]);
  assert.equal(wedding.looks[0].pieces[0], items[0]);
  assert.ok(work.looks.every(look => look.pieces.every(piece => items.includes(piece))));
  assert.match(work.shortage, /two combinations/);
});

test('current corrected name determines the type and displayed reason', () => {
  const items = closet(['Mystery piece', 'Cotton trousers']);
  assert.equal(selectLooks(items, plan('Office')).looks.length, 0);
  items[0].name = 'Lilac button-down';
  const { looks } = selectLooks(items, plan('Office'));
  assert.equal(looks.length, 1);
  assert.equal(looks[0].pieces[0].name, 'Lilac button-down');
  assert.match(looks[0].reason, /Lilac button-down/);
});

test('unknown and sparse inventories never invent a missing piece', () => {
  for (const names of [[], ['Unknown piece'], ['Black shoes', 'Belt'], ['T-shirt']]) {
    const result = selectLooks(closet(names), plan('Work'));
    assert.equal(result.looks.length, 0);
    assert.ok(result.shortage.length);
  }
  const result = selectLooks(closet(['Sundress']), plan('Picnic'));
  assert.match(result.shortage, /footwear/);
  assert.equal(result.looks[0].pieces.length, 1);
});

test('honors dress exclusion, includes owned outdoor layer, and keeps alternatives distinct', () => {
  const items = closet(['Floral dress', 'Dress shirt', 'Red tee', 'Black jeans', 'Grey pants', 'Olive raincoat']);
  const result = selectLooks(items, plan('Outside with no dresses', 'Outdoors'));
  assert.equal(result.looks.length, 2);
  assert.ok(result.looks.every(look => !look.pieces.includes(items[0])));
  assert.deepEqual(result.looks.filter(look => look.pieces.includes(items[5])), [result.looks[0]]);
});

test('equally suitable alternatives vary pieces and explain the changed pairing', () => {
  const items = closet(['White blouse', 'Green shirt', 'Navy trousers', 'Black slacks']);
  const { looks } = selectLooks(items, plan('Work'));
  assert.deepEqual(looks[1].pieces, [items[1], items[3]]);
  assert.ok(!looks[1].pieces.some(item => looks[0].pieces.includes(item)));
  assert.equal(new Set(looks.map(look => look.reason)).size, 2);
  assert.ok(looks[1].pieces.every(item => looks[1].reason.includes(item.name)));
});

test('reads outdoor occasions from free text and distinguishes a shirt dress from a dress shirt', () => {
  const items = closet(['Satin shirt dress', 'White dress shirt', 'Dark trousers', 'Black jacket']);
  const wedding = selectLooks(items, plan('Outdoor wedding', 'Unspecified')).looks[0];
  assert.deepEqual(wedding.pieces, [items[0], items[3]]);
  const office = selectLooks(items, plan('Office, no dresses')).looks[0];
  assert.deepEqual(office.pieces, [items[1], items[2]]);
});

test('handles a work out request as exercise', () => {
  const items = closet(['Blue dress shirt', 'Office trousers', 'Athletic tank', 'Yoga leggings']);
  const workout = selectLooks(items, plan('Time to work out')).looks[0];
  assert.deepEqual(workout.pieces, [items[2], items[3]]);
});

test('one dress with several shoes gives one fit', () => {
  const items = closet(['Satin dress', 'Black flats', 'Plum heels', 'Tan sandals']);
  const { looks, shortage } = selectLooks(items, plan('Wedding'));
  assert.deepEqual(looks.map(look => look.pieces), [[items[0], items[1]]]);
  assert.match(shortage, /one combination/);
});

test('three fits share no garments, shoes, layers or duplicate display names', () => {
  const items = closet(['Striped Oxford shirt', ' striped  OXFORD shirt ', 'Navy tailored trousers',
    'Indigo jeans', 'Black blazer', 'Black loafers', 'Rust slip dress', 'Tan sandals',
    'Green tee', 'Red boots', 'Blue jacket']);
  const { looks } = selectLooks(items, plan('Work outdoors'));
  assert.deepEqual(looks[0].pieces.map(item => item.name), ['Striped Oxford shirt', 'Navy tailored trousers', 'Black blazer', 'Black loafers']);
  assert.equal(looks.length, 3);
  const names = looks.flatMap(look => look.pieces.map(item => item.name.trim().replace(/\s+/g, ' ').toLowerCase()));
  assert.equal(new Set(names).size, names.length);
});
