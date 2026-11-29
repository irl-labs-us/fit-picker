// Closet entries have a confirmed name and an optional image, but no structured
// garment type. Classify the current name each time so edits take effect.
const categories = [
  ['top', /\b(?:dress shirts?|dress tops?|dress blouses?)\b/i],
  ['bottom', /\bdress (?:pants|trousers|shorts)\b/i],
  ['shoe', /\b(?:shoes?|boots?|sneakers?|trainers?|loafers?|flats?|sandals?|heels?|pumps?|mules?|clogs?|brogues?|derbies)\b/i],
  ['layer', /\b(?:jackets?|blazers?|coats?|raincoats?|cardigans?|parkas?|windbreakers?|wraps?|trench|vests?)\b/i],
  ['dress', /\b(?:dress|dresses|gowns?|sundresses?|sundress)\b/i],
  ['one-piece', /\b(?:jumpsuits?|rompers?|boilersuits?)\b/i],
  ['bottom', /\b(?:jeans?|trousers?|pants|slacks|chinos?|skirts?|shorts|leggings|joggers?|culottes|skorts?)\b/i],
  ['top', /\b(?:shirts?|tees?|tshirts?|blouses?|sweaters?|knits?|tops?|tanks?|polos?|hoodies?|turtlenecks?|sweatshirts?|pullovers?|camisoles?|bodysuits?|henleys?|button[- ](?:down|up)s?)\b/i]
];

export function garmentType(name) {
  return categories.find(([, pattern]) => pattern.test(name))?.[0];
}

const occasions = [
  { name: 'the celebration', activity: /\b(wedding|ceremony|gala|cocktail|formal|dressy|reception)\b/i,
    preferred: /\b(silk|satin|lace|dress|gown|jumpsuit|heels?|flats?|tailored|blazer)\b/i },
  { name: 'a workout', activity: /\b(work\s*out|exercise|gym|yoga|training)\b/i,
    preferred: /\b(athletic|sport|running|leggings|joggers|trainers|sneakers|tank)\b/i },
  { name: 'work', activity: /\b(work|office|business|client|meeting|interview|conference|presentation)\b/i,
    preferred: /\b(oxford|blouse|button[- ](?:down|up)|shirt|trousers|slacks|chinos|loafers|blazer|tailored)\b/i },
  { name: 'going out', activity: /\b(dinner|date|restaurant|theat(?:er|re))\b/i,
    preferred: /\b(silk|satin|dress|jumpsuit|skirt|boots?|heels?|blouse)\b/i },
  { name: 'time outside', activity: /\b(outdoors?|park|hike|hiking|walk(?:ing)?|rain(?:y)?)\b/i,
    preferred: /\b(boots?|trainers?|sneakers?|raincoat|jeans|tee|hoodie|jacket|joggers)\b/i },
  { name: 'the day', preferred: /\b(jeans|tees?|knit|sweater|cardigan|sneakers?)\b/i }
];

const jeans = /\bjeans?\b|\bdenim (?:pants|trousers)\b/i;
const distressed = /\b(?:distressed|ripped|torn|shredded|holes?)\b/i;
const rainwear = /raincoat|rain jacket|rain shell|waterproof/i;

export function weatherReason(advice, layer) {
  if (advice?.need) {
    const { part, later, reason, wetPeriod } = advice;
    const when = part.activity + ' at ' + part.time;
    let text = layer
      ? (later ? 'Carry ' : 'Wear ') + layer.name + ' for ' + when + ' (' + reason + ').'
      : 'For ' + when + ', expect ' + reason + '. No extra layer is available for this option.';
    if (wetPeriod && wetPeriod.part !== part) {
      text += ' Also plan for ' + wetPeriod.reason + ' during ' + wetPeriod.part.activity + ' at ' + wetPeriod.part.time + '.';
    }
    if (wetPeriod && layer && !rainwear.test(layer.name)) text += ' Check whether this layer suits wet weather.';
    return text;
  }
  if (layer) return 'Bring ' + layer.name + ' as an extra layer.';
  return advice?.mild ? 'Your timed outdoor plans look mild. No extra layer is suggested.' : '';
}

const pairKey = (first, second) => JSON.stringify([first.id, second?.id ?? null]);

function indexWear(rows, items, today) {
  const lastWorn = new Map();
  const yesterdayIds = new Set();
  const known = new Map(items.map(item => [item.id, item]));
  const midnight = Date.parse(today + 'T00:00:00Z');
  for (const row of rows) {
    // Compare calendar labels, independent of daylight-saving transitions.
    const age = (midnight - Date.parse(row.worn_on + 'T00:00:00Z')) / 86400000;
    if (!Number.isInteger(age) || age < 0 || age >= 14 || !Array.isArray(row.pieces)) continue;
    const byType = new Map();
    for (const piece of row.pieces) {
      const type = garmentType(known.get(piece.id)?.name ?? piece.name);
      if (!byType.has(type)) byType.set(type, []);
      byType.get(type).push(piece);
      if (age === 1) yesterdayIds.add(piece.id);
    }
    function remember(first, second) {
      const key = pairKey(first, second);
      if (!lastWorn.has(key) || lastWorn.get(key) < row.worn_on) lastWorn.set(key, row.worn_on);
    }
    for (const top of byType.get('top') || []) {
      for (const bottom of byType.get('bottom') || []) remember(top, bottom);
    }
    for (const type of ['dress', 'one-piece']) {
      for (const garment of byType.get(type) || []) {
        for (const shoe of byType.get('shoe') || [null]) remember(garment, shoe);
      }
    }
  }
  return { lastWorn, yesterdayIds };
}

// Among suitable companions in their original order, the first unseen pair wins.
// Once every combination has been logged, choose the oldest last confirmation.
function companion(first, options, lastWorn) {
  let oldest;
  for (const item of options) {
    const date = lastWorn.get(pairKey(first, item)) || '';
    if (!date) return { item, date };
    if (!oldest || date < oldest.date) oldest = { item, date };
  }
  return oldest;
}

function bestFit(available, score, lastWorn, yesterdayIds) {
  const highestTier = group => group.filter(item => score(item) === score(group[0]));
  const shoes = highestTier(available.shoe);
  const bottoms = highestTier(available.bottom);
  const repeatJeans = item => yesterdayIds.has(item.id) && jeans.test(item.name);
  const otherBottoms = bottoms.filter(item => !repeatJeans(item));
  const candidates = [];
  for (const garment of [...available.dress, ...available['one-piece']]) {
    const match = companion(garment, shoes.length ? shoes : [null], lastWorn);
    candidates.push({ base: [garment], shoe: match.item, date: match.date, fit: score(garment), repeatJeans: false });
  }
  if (bottoms.length) {
    for (const top of highestTier(available.top)) {
      const match = companion(top, otherBottoms.length ? otherBottoms : bottoms, lastWorn);
      const bottom = match.item;
      candidates.push({ base: [top, bottom], shoe: shoes[0], date: match.date,
        fit: (score(top) + score(bottom)) / 2, repeatJeans: repeatJeans(bottom) });
      if (!match.date) break; // Subsequent tops cannot improve on this pairing.
    }
  }
  candidates.sort((a, b) => b.fit - a.fit || a.repeatJeans - b.repeatJeans || a.date.localeCompare(b.date));
  return candidates[0];
}

export function selectLooks(items, plan, weatherAdvice, history = [], today = new Date().toLocaleDateString('sv-SE')) {
  const activity = plan.map(part => part.activity).join(' ');
  const outdoors = plan.some(part => part.setting === 'Outdoors') || /\b(outdoors?|outside)\b/i.test(activity);
  const context = activity + (outdoors ? ' outdoors' : '');
  const occasion = occasions.find(option => !option.activity || option.activity.test(context));
  const wantsUnripped = /\b(?:clean|unripped|non[- ]distressed)(?:,?\s+(?:clean|unripped|non[- ]distressed))*\s+(?:jeans|denim)\b/i.test(activity)
    || /\b(?:no|avoid|without)\s+(?:ripped|distressed|torn)\b/i.test(activity);
  const wantsJeans = /\b(?:wear|only|want|require|requires|need|prefer|in)\s+(?:clean |unripped |dark |blue )*(?:jeans|denim(?!\s+(?:jacket|coat|shirt|dress|skirt|vest|layer)\b))\b/i.test(activity)
    || /\b(?:unripped|clean|non[- ]distressed)\s+(?:jeans|denim(?!\s+(?:jacket|coat|shirt|dress|skirt|vest|layer)\b))\b/i.test(activity);
  const wantsPants = wantsJeans || /\b(?:prefer|want|wear|only)\s+(?:pants|trousers)\b/i.test(activity);
  const avoidDress = wantsPants || /\b(?:no|without|avoid)\s+(?:a\s+)?dress(?:es)?\b/i.test(activity);
  const avoidSkirt = wantsPants || /\b(?:no|without|avoid)\s+(?:a\s+)?skirts?\b/i.test(activity);
  const groups = { top: [], bottom: [], dress: [], 'one-piece': [], shoe: [], layer: [] };
  const seenNames = new Set();
  for (const item of items) {
    const name = item.name.trim().replace(/\s+/g, ' ').toLowerCase();
    if (seenNames.has(name)) continue;
    seenNames.add(name);
    const type = garmentType(item.name);
    if (!type || (avoidDress && type === 'dress') || (avoidSkirt && /\bsk(?:irt|ort)s?\b/i.test(name))) continue;
    if (wantsJeans && (type === 'one-piece' || (type === 'bottom' && !jeans.test(name)))) continue;
    if (wantsUnripped && type === 'bottom' && jeans.test(name) && distressed.test(name.replace(/non[- ]distressed/g, ''))) continue;
    groups[type].push(item);
  }
  const score = item => Number(occasion.preferred.test(item.name));
  for (const group of Object.values(groups)) group.sort((a, b) => score(b) - score(a));

  const { lastWorn, yesterdayIds } = indexWear(history, items, today);
  const isYesterdayJeans = item => yesterdayIds.has(item.id) && jeans.test(item.name);
  const yesterday = groups.bottom.find(isYesterdayJeans);
  // Keep the best non-repeat outfit as the benchmark even after its pieces
  // have been assigned to an earlier card.
  const freshBottoms = groups.bottom.filter(item => !isYesterdayJeans(item));
  const freshGroups = { ...groups, bottom: freshBottoms };
  const freshBenchmark = yesterday ? bestFit(freshGroups, score, lastWorn, yesterdayIds)?.fit : undefined;
  const used = new Set();
  const looks = [];
  const needsLayer = (weatherAdvice?.need ?? outdoors) || /\b(chilly|cold|cool|rain|breezy)\b/i.test(activity);
  while (looks.length < 3) {
    const available = Object.fromEntries(Object.entries(groups).map(([type, group]) =>
      [type, group.filter(item => !used.has(item.id))]));
    if (freshBenchmark !== undefined && available.top.length) {
      const topScore = score(available.top[0]);
      available.bottom = available.bottom.filter(item =>
        !isYesterdayJeans(item) || (topScore + score(item)) / 2 > freshBenchmark);
    }
    const best = bestFit(available, score, lastWorn, yesterdayIds);
    if (!best) break;
    const { base, shoe, date } = best;
    const rainLayer = weatherAdvice?.wetPeriod && available.layer.find(item => rainwear.test(item.name));
    const layer = needsLayer && (rainLayer || available.layer[0]);
    const pieces = [...base];
    if (layer) pieces.push(layer);
    if (shoe) pieces.push(shoe);
    const anchor = base.find(item => score(item));
    let reason;
    if (anchor && looks.length === 0) reason = `For ${occasion.name}, start with ${anchor.name}.`;
    else if (base.length === 1) reason = `${base[0].name} gives you a one-piece option for ${occasion.name}.`;
    else reason = `Pair ${base[0].name} with ${base[1].name} for ${occasion.name}.`;
    if (!looks.length && (lastWorn.size || yesterday)) {
      const bottom = base[1];
      if (best.repeatJeans) reason += ` You wore ${bottom.name} yesterday. It still fits your ${wantsUnripped ? 'request for unripped denim' : 'plans best among the available choices'}.`;
      else if (bottom && yesterday) reason += ` You wore ${yesterday.name} yesterday. Try ${bottom.name} today.`;
      if (date) reason += ` You last logged this pairing on ${date}.`;
      else reason += ' You haven’t logged this pairing in the last 14 days.';
    }
    const weather = weatherReason(weatherAdvice, layer);
    if (weather) reason += ' ' + weather;
    looks.push({ pieces, reason });
    for (const item of pieces) used.add(item.id);
  }

  const notes = [];
  if (!looks.length) {
    if (!items.length) notes.push('Add a few pieces to your closet to get your first fit.');
    else if (groups.top.length) notes.push('Add or identify a matching bottom in your closet to make a fit.');
    else if (groups.bottom.length) notes.push('Add or identify a top in your closet to make a fit.');
    else notes.push('Add or identify a top and bottom or a one-piece outfit that fits your request.');
  } else {
    if (looks.length < 3) notes.push(`Your saved pieces give you ${looks.length === 1 ? 'one combination' : 'two combinations'}. Each fit uses different pieces.`);
    if (!groups.shoe.length) notes.push('Add or identify shoes in your closet to include footwear.');
  }
  return { looks, shortage: notes.join(' ') };
}
