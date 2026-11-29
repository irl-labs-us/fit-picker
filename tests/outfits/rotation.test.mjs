import assert from 'node:assert/strict';
import test from 'node:test';
import { selectLooks, weatherReason } from '../../src/outfit-ui/select.mjs';

const today = '2026-03-09'; // First local date after the US spring clock change.
const closet = (...names) => names.map((name, i) => ({ id: 'piece-' + i, name }));
const row = (worn_on, ...pieces) => ({ worn_on, pieces });
const pick = (items, history, activity = 'Office', advice) =>
  selectLooks(items, [{ activity, setting: 'Indoors' }], advice, history, today).looks[0];

test('the fourth equally suitable top competes with every recent pairing', () => {
  const items = closet('White shirt', 'Blue shirt', 'Green shirt', 'Rust shirt', 'Tailored trousers', 'Loafers');
  const entries = items.slice(0, 3).map(top => row(today, top, items[4]));
  assert.equal(pick(items, []).pieces[0], items[0]);
  const fresh = pick(items, entries);
  assert.equal(fresh.pieces[0], items[3]);
  assert.match(fresh.reason, /last 14 days/);
  assert.deepEqual(pick(items, entries), fresh);
});

test('yesterday’s particular jeans outrank pair novelty, with an unripped denim exception', () => {
  const items = closet('Blue Oxford shirt', 'Green Oxford shirt', 'Indigo jeans', 'Black jeans with distressed knees');
  const entries = [row('2026-03-08', items[0], items[2]), row(today, items[0], items[3]), row(today, items[1], items[3])];
  const casual = pick(items, entries, 'Casual office, distressed denim welcome');
  assert.equal(casual.pieces[1], items[3]);
  assert.match(casual.reason, /wore Indigo jeans yesterday/);
  const client = pick(items, entries, 'Client meeting, clean, unripped denim');
  assert.deepEqual(client.pieces, [items[1], items[2]]);
  assert.match(client.reason, /unripped denim/);
});

test('14 local dates include today and day 13, exclude day 14 and future dates, and use last confirmed wear', () => {
  const items = closet('Blue shirt', 'Red shirt', 'Brown trousers');
  const [a,b,pants] = items;
  assert.equal(pick(items, [row('2026-02-23', a,pants), row('2026-03-10', a,pants)]).pieces[0], a);
  assert.equal(pick(items, [row('2026-02-24', a,pants)]).pieces[0], b);
  const history = [row('2026-02-24', a,pants), row(today, a,pants), row('2026-02-25', b,pants)];
  const picked = pick(items, history);
  assert.equal(picked.pieces[0], b);
  assert.match(picked.reason, /2026-02-25/);
});

test('renamed garment IDs survive and two same-day entries stay distinct after actual swaps', () => {
  const items = closet('White shirt', 'Rust shirt', 'Gray pants', 'Navy pants', 'Green boots');
  const [a,b,x,y,shoe] = items;
  const old = { ...a, name:'Old name' };
  const first = pick(items, [row(today,old,x), row(today,b,y)]);
  assert.deepEqual(first.pieces,[a,y,shoe]);
  const corrected = pick(items, [row(today,b,x), row(today,b,y)]);
  assert.deepEqual(corrected.pieces,[a,x,shoe]);
  assert.deepEqual(pick(items, []).pieces,[a,x,shoe]);
});

test('different shoes and layers alone do not make separates fresh', () => {
  const items = closet('White shirt', 'Red shirt', 'Navy pants', 'Black boots', 'Sneakers', 'Light coat');
  const [top,other,bottom,,shoe,layer] = items;
  assert.equal(pick(items,[row(today,top,bottom,shoe,layer)]).pieces[0],other);
});

test('one-piece pairing includes eligible shoes, or the one-piece alone when none are available', () => {
  const items = closet('Silk dress', 'Satin jumpsuit', 'Blue flats', 'Tan flats');
  const [dress,suit,blue,tan] = items;
  assert.deepEqual(pick(items,[row(today,dress,blue)],'Wedding').pieces,[dress,tan]);
  assert.deepEqual(pick(items,[row(today,dress,blue),row(today,dress,tan)],'Wedding').pieces,[suit,blue]);
  assert.deepEqual(pick([dress,suit],[row(today,dress)],'Wedding').pieces,[suit]);
  assert.deepEqual(pick([dress,suit],[row(today,dress,blue)],'Wedding').pieces,[dress]);
});

test('weather and occasion survive seeded history and all displayed looks remain disjoint', () => {
  const items = closet('Silk dress', 'Casual tee', 'Black jeans', 'Plum heels', 'Sneakers', 'Denim jacket', 'Olive raincoat');
  const part = { activity:'Outdoor wedding',time:'17:00',setting:'Outdoors' };
  const weather = { need:true,part,later:true,reason:'80% chance of precipitation',wetPeriod:{part} };
  const result = selectLooks(items,[part],weather,[row(today,items[0],items[3])],today);
  assert.deepEqual(result.looks[0].pieces,[items[0],items[6],items[3]]);
  assert.ok(result.looks[0].reason.includes(weatherReason(weather,items[6])));
  assert.match(result.looks[0].reason,/Carry Olive raincoat/);
  assert.equal(new Set(result.looks.flatMap(look=>look.pieces)).size,result.looks.flatMap(look=>look.pieces).length);
});

test('an equally suitable bottom prevents yesterday’s jeans returning as a routine alternative', () => {
  const items = closet('Blue Oxford shirt','Green Oxford shirt','Indigo jeans','Black distressed jeans');
  const history = [row('2026-03-08',items[0],items[2])];
  const plan = [{activity:'Casual office',setting:'Indoors'}];
  const { looks, shortage } = selectLooks(items,plan,null,history,today);
  assert.equal(looks.length,1);
  assert.equal(looks[0].pieces[1],items[3]);
  assert.match(shortage,/one combination/);
});

test('requesting a denim jacket keeps non-jean bottoms available', () => {
  const items = closet('Blue shirt','Navy trousers','Denim jacket');
  const look = pick(items,[], 'Cold outside, wear denim jacket');
  assert.deepEqual(look.pieces,items);
});

test('a better or equally suitable one-piece also keeps yesterday’s jeans off alternate cards', () => {
  for (const outfit of ['Silk dress', 'Satin jumpsuit']) {
    const items = closet(outfit, 'Silk blouse', 'Indigo jeans', 'Heels', 'Flats');
    const history = [row('2026-03-08', items[1], items[2])];
    for (const activity of ['Wedding', 'Gym']) {
      const { looks } = selectLooks(items, [{ activity, setting:'Indoors' }], null, history, today);
      assert.equal(looks[0].pieces[0], items[0]);
      assert.ok(looks.every(look => !look.pieces.includes(items[2])));
    }
  }
});
