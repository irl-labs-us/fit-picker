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

export function selectLooks(items, plan, weatherAdvice) {
  const activity = plan.map(part => part.activity).join(' ');
  const outdoors = plan.some(part => part.setting === 'Outdoors') || /\b(outdoors?|outside)\b/i.test(activity);
  const context = activity + (outdoors ? ' outdoors' : '');
  const occasion = occasions.find(option => !option.activity || option.activity.test(context));
  const wantsPants = /\b(?:prefer|want|wear|only)\s+(?:pants|trousers)\b/i.test(activity);
  const avoidDress = wantsPants || /\b(?:no|without|avoid)\s+(?:a\s+)?dress(?:es)?\b/i.test(activity);
  const avoidSkirt = wantsPants || /\b(?:no|without|avoid)\s+(?:a\s+)?skirts?\b/i.test(activity);
  const groups = { top: [], bottom: [], dress: [], 'one-piece': [], shoe: [], layer: [] };
  const seenNames = new Set();
  for (const item of items) {
    const name = item.name.trim().replace(/\s+/g, ' ').toLowerCase();
    if (seenNames.has(name)) continue;
    seenNames.add(name);
    const type = garmentType(item.name);
    if (!type || (avoidDress && type === 'dress') || (avoidSkirt && /\bsk(?:irt|ort)s?\b/i.test(item.name))) continue;
    groups[type].push(item);
  }

  const score = item => Number(occasion.preferred.test(item.name));
  for (const group of Object.values(groups)) {
    group.sort((a, b) => score(b) - score(a));
  }
  // Only the top three entries in a category can contribute to the three
  // highest-ranked base combinations. Leave shoes and layers as complements.
  const bases = [...groups.dress.slice(0, 3), ...groups['one-piece'].slice(0, 3)].map(item => [item]);
  for (const top of groups.top.slice(0, 3)) {
    for (const bottom of groups.bottom.slice(0, 3)) bases.push([top, bottom]);
  }
  const baseScore = pieces => pieces.reduce((sum, item) => sum + score(item), 0) / pieces.length;
  bases.sort((a, b) => baseScore(b) - baseScore(a));

  const used = new Set();
  const looks = [];
  const needsLayer = (weatherAdvice?.need ?? outdoors) || /\b(chilly|cold|cool|rain|breezy)\b/i.test(activity);
  for (const base of bases) {
    if (base.some(item => used.has(item.id))) continue;
    const pieces = [...base];
    const availableLayers = groups.layer.filter(item => !used.has(item.id));
    const rainLayer = weatherAdvice?.wetPeriod && availableLayers.find(item => /raincoat|rain jacket|rain shell|waterproof/i.test(item.name));
    const layer = needsLayer && (rainLayer || availableLayers[0]);
    const shoe = groups.shoe.find(item => !used.has(item.id));
    if (layer) pieces.push(layer);
    if (shoe) pieces.push(shoe);

    const anchor = base.find(item => score(item));
    let reason;
    if (anchor && looks.length === 0) reason = `For ${occasion.name}, start with ${anchor.name}.`;
    else if (base.length === 1) reason = `${base[0].name} gives you a one-piece option for ${occasion.name}.`;
    else reason = `Pair ${base[0].name} with ${base[1].name} for ${occasion.name}.`;
    if (weatherAdvice?.need) {
      const {part, later} = weatherAdvice;
      const when = part.activity + ' at ' + part.time;
      const conditions = weatherAdvice.reason;
      if (layer) reason += ' ' + (later ? 'Carry ' : 'Wear ') + layer.name + ' for ' + when + ' (' + conditions + ').';
      else reason += ' For ' + when + ', expect ' + conditions + '. No extra layer is available for this option.';
      if (weatherAdvice.wetPeriod && weatherAdvice.wetPeriod.part !== part) {
        const wet = weatherAdvice.wetPeriod;
        reason += ' Also plan for ' + wet.reason + ' during ' + wet.part.activity + ' at ' + wet.part.time + '.';
      }
      if (weatherAdvice.wetPeriod && layer && !rainLayer) reason += ' Check whether this layer suits wet weather.';
    } else if (!layer && weatherAdvice?.mild) {
      reason += ' Your timed outdoor plans look mild. No extra layer is suggested.';
    } else if (layer) reason += ` Bring ${layer.name} as an extra layer.`;
    looks.push({ pieces, reason });
    for (const item of pieces) used.add(item.id);
    if (looks.length === 3) break;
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
