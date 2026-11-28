const garment = /\b(?:t-?shirts?|shirts?|blouses?|tops?|sweaters?|knits?|cardigans?|hoodies?|sweatshirts?|jackets?|coats?|blazers?|dresses|dress|skirts?|jeans|trousers|pants|shorts|vests?|suits?|jumpsuits?|shoes?|boots?)\b/i;
const counts = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];

export function listPieces(text) {
  const entries = [];
  const phrases = text.trim().replace(/^(?:from left to right[, :]*)?(?:I (?:have|see)|there (?:are|is))\s+/i, '')
    .split(/[,;.!?\n]+|\s+\b(?:next|then)\b\s*/i);
  for (const phrase of phrases) {
    let current = '';
    const parts = phrase.split(/\s+and\s+/i);
    for (const [index, part] of parts.entries()) {
      if (current && garment.test(current) && garment.test(parts.slice(index).join(' '))) {
        entries.push(current);
        current = '';
      }
      current = current ? current + ' and ' + part : part;
    }
    if (current.trim()) entries.push(current);
  }
  const names = [];
  for (let entry of entries) {
    entry = entry.trim().replace(/^(?:and\s+|then\s+|next\s+)+/i, '').replace(/^(?:a|an|my|the)\s+/i, '');
    if (!entry) continue;
    const quantity = entry.match(/^(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(.+)$/i);
    let count = 1;
    if (quantity) {
      count = /^\d+$/.test(quantity[1]) ? Number(quantity[1]) : counts.indexOf(quantity[1].toLowerCase());
      entry = quantity[2].replace(/\bdresses\b/ig,'dress').replace(/\b(shirt|top|blouse|sweater|cardigan|hoodie|jacket|coat|skirt|blazer|vest)s\b/ig,'$1');
    }
    if (count < 1 || count + names.length > 12) throw new Error('Describe up to 12 pieces per photo.');
    if ([...entry].length > 100) throw new Error('Use a short name for each piece. Say “next” between pieces.');
    for (let i = 0; i < count; i++) names.push(entry);
  }
  return names;
}

const colors = /\b(black|white|red|orange|yellow|green|navy|blue|purple|pink|brown|beige|gr[ae]y)\b/g;
const types = [
  /\b(shirts?|blouses?|tops?|t-shirts?)\b/, /\b(sweaters?|pullovers?|cardigans?|knits?)\b/,
  /\b(jeans|denim pants|trousers|pants)\b/, /\b(dress|dresses)\b/, /\b(coats?|jackets?|blazers?)\b/,
  /\bskirts?\b/, /\bshorts\b/, /\bvests?\b/
];
function features(name) {
  const text = name.toLowerCase().replace(/grey/g,'gray')
    .replace(/\b(cream|ivory)\b/g,'white').replace(/\b(tan|camel)\b/g,'beige')
    .replace(/\b(burgundy|maroon)\b/g,'red');
  return { colors: text.match(colors) || [], types: types.filter(type=>type.test(text)) };
}

export function matchDescription(candidates, names) {
  if (!names.length || !candidates.length) return;
  const pairs = [];
  for (const [i, name] of names.entries()) {
    const spoken = features(name);
    for (const [j, piece] of candidates.entries()) {
      const seen = features([piece.color, piece.name].filter(Boolean).join(' '));
      let score = 0;
      if (spoken.colors.length && seen.colors.length) score += spoken.colors.some(c=>seen.colors.includes(c)) ? 6 : -4;
      if (spoken.types.some(t=>seen.types.includes(t))) score += 3;
      pairs.push({ i, j, score, distance: Math.abs(i-j) });
    }
  }
  pairs.sort((a,b)=>b.score-a.score || a.distance-b.distance || a.i-b.i);
  const usedNames = new Set(), usedPieces = new Set();
  for (const {i,j,score} of pairs) {
    if (usedNames.has(i) || usedPieces.has(j)) continue;
    if (score <= 0 && names.length !== candidates.length) continue;
    usedNames.add(i);
    usedPieces.add(j);
    const piece = candidates[j];
    piece.alternatives = [...new Set([piece.name,...(piece.alternatives || [])])].filter(n=>n!==names[i]);
    piece.name = names[i];
    piece.fromDescription = true;
  }
  // Keep the list in the private draft so every crop can be reassigned during review.
  candidates[0].descriptionNames = names;
}
