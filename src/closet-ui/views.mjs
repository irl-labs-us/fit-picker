import { randomUUID } from 'node:crypto';
import { esc } from '../views.mjs';

const assets = '/closet/assets/';
const hidden = (name, value) => `<input type="hidden" name="${name}" value="${esc(value)}">`;
const idPart = id => encodeURIComponent(id);
const date = value => new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric',
  hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
}).format(new Date(value));

function shell(title, back, content) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Fits</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="${assets}closet.css"><script type="module" src="${assets}import.js"></script></head><body class="wardrobe"><main>
    <header><a class="logo" href="/closet" aria-label="Fits closet">Fits</a>${back}</header>${content}</main></body></html>`;
}

const micIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></svg>';

function photoPicker(csrf, personalPhotos) {
  const options = personalPhotos ? `<div class="photo-options">
    <label class="file-label">Take a photo<input id="camera" disabled type="file" accept="image/*" capture="environment"></label>
    <label class="file-label">Choose a photo<input id="choose-photo" disabled type="file" accept="image/*"></label>
    <button type="button" class="text-button" id="use-sample">Use sample photo</button>
    </div>` : '';
  return `<section class="import-panel" aria-labelledby="photo-title">
    <h2 id="photo-title">Add from a photo</h2>
    <div class="import-grid">
    <figure><img id="source-preview" src="${assets}sample.jpg" alt="Sample flat lay with a striped shirt, folded jeans, and a rust-colored dress" width="960" height="640"><figcaption><div class="photo-caption"><span id="source-caption">Sample photo</span><button id="photo-mic" class="secondary" type="button" aria-pressed="false" aria-describedby="voice-help" disabled>${micIcon}<span>Describe photo</span></button></div><small id="voice-help">Dictation uses your browser’s speech service.</small><div id="voice-status" role="status" aria-live="polite"></div></figcaption></figure>
    <div>${options}
    <form id="photo-import">${hidden('csrf', csrf)}${hidden('request_id', randomUUID())}
      <label for="piece-description">Describe the pieces (optional)</label>
      <p id="dictation-help">Speak or type the pieces from left to right and say “next” between them.</p>
      <textarea id="piece-description" rows="2" maxlength="1200" aria-describedby="dictation-help" placeholder="Cream sweater, next blue shirt, next black jeans"></textarea>
      <ol id="description-preview" aria-label="Pieces to match" hidden></ol>
      <details id="rail-settings" hidden><summary>Clothes lined up on a rail?</summary><label>Approximate number of pieces<select id="rail-count"><option value="">Estimate automatically</option>${Array.from({length:11},(_,i)=>`<option>${i+2}</option>`).join('')}</select></label></details>
      <p id="photo-purpose">Fits on Railway will identify pieces in the sample photo. Your review is saved privately in Supabase.</p>
      <label class="check consent"><input type="checkbox" id="photo-consent" required>Allow this photo to be processed</label>
      <button class="primary" id="identify" disabled type="submit">Identify clothes</button>
      <p id="photo-status" role="status" aria-live="polite" hidden></p>
    </form><noscript>Enable JavaScript to identify clothes in a photo. You can also add pieces by name.</noscript></div></div></section>`;
}

function pendingCard(draft, csrf) {
  const id = idPart(draft.id);
  return `<article class="draft" data-pending="${id}"><img class="draft-preview" src="/closet/image/original/${id}" alt="" loading="lazy">
    <div><a href="/closet/review/${id}">Continue review</a>
    <p>${draft.keep_original ? 'Original kept' : 'Expires '+esc(date(draft.expires_at))}</p></div>
    <details class="compact"><summary>Manage</summary>
    ${draft.keep_original ? '' : `<form method="post" action="/closet/retain/${id}">${hidden('csrf',csrf)}<button class="text-button">Keep original</button></form>`}
    <form method="post" action="/closet/discard/${id}">${hidden('csrf',csrf)}<button class="text-button">Discard draft</button></form></details></article>`;
}

function savedItem(item, csrf) {
  const image = item.image_path || item.has_image;
  return `<article class="saved-item">
    ${image ? `<img src="/closet/image/item/${idPart(item.id)}" alt="" loading="lazy">` : '<div class="named-placeholder" aria-hidden="true"><span></span></div>'}
    <details class="edit-item"><summary><span>${esc(item.name)}</span><span class="edit-label">Edit</span></summary>
    <form method="post" action="/closet/item/${idPart(item.id)}">${hidden('csrf', csrf)}<label>Piece name<input name="name" maxlength="100" required value="${esc(item.name)}"></label><button class="secondary">Save changes</button></form>
    </details></article>`;
}

export function closetPage({ account, items = [], drafts = [], csrf, message = '', personalPhotos = false }) {
  const pending = drafts.filter(draft => draft.state !== 'confirmed');
  const retained = drafts.filter(draft => draft.state === 'confirmed' && draft.keep_original);
  return shell('My closet', '<a href="/profile">Your profile</a>', `
    <h1 data-closet-account="${esc(account)}">My closet</h1><p><a href="/closet/outfits">Find an outfit</a> · <a href="/closet/outfits#diary">Wear diary</a></p>${message ? `<p role="status">${esc(message)}</p>` : ''}
    <form method="post" action="/closet/add" class="quick-add">${hidden('csrf', csrf)}${hidden('request_id', randomUUID())}
    <label for="piece-name">Add a piece by name</label><div class="add-row"><input id="piece-name" name="name" maxlength="100" placeholder="e.g. Black linen trousers" required><button class="secondary">Add piece</button></div></form>
    ${pending.length ? `<section><h2>Unfinished reviews</h2>${pending.map(draft=>pendingCard(draft,csrf)).join('')}</section>` : ''}
    ${photoPicker(csrf, personalPhotos)}
    <section class="saved-section"><h2>Saved pieces <span class="count">${items.length}</span></h2>
    ${items.length ? `<div class="item-list">${items.map(item=>savedItem(item,csrf)).join('')}</div>` : '<p class="empty">Your confirmed pieces will appear here.</p>'}</section>
    ${retained.length ? `<section><h2>Kept originals</h2>${retained.map(draft => `<article class="draft"><img class="draft-preview" src="/closet/image/original/${idPart(draft.id)}" alt="" loading="lazy"><div><a href="/closet/image/original/${idPart(draft.id)}">View original</a><p>${esc(date(draft.created_at))}</p></div><details class="compact"><summary>Manage</summary><form method="post" action="/closet/discard/${idPart(draft.id)}">${hidden('csrf',csrf)}<button class="text-button">Delete original</button></form></details></article>`).join('')}</section>` : ''}`);
}

function markers(candidates) {
  const boxes = candidates.map(piece => {
    if (!Array.isArray(piece.region) || piece.region.length !== 4 || !piece.region.every(Number.isFinite)) return '';
    const [x,y,w,h] = piece.region.map(n => Math.round(Math.min(1, Math.max(0, n)) * 1000));
    return `<a href="#piece-${piece.index}" data-piece="${piece.index}" aria-label="Review piece ${piece.index+1}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" class="garment-outline"/><svg x="${x}" y="${y}" width="77" height="100" viewBox="0 0 55 55" preserveAspectRatio="xMinYMin meet"><circle cx="25" cy="25" r="21"/><text x="25" y="26" text-anchor="middle" dominant-baseline="middle">${piece.index+1}</text></svg></a>`;
  }).join('');
  return boxes ? `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" class="photo-markers" aria-label="Numbered garment suggestions">${boxes}</svg>` : '';
}

export function reviewPage({ account, draft, candidates = [], csrf, message = '' }) {
  const id = idPart(draft.id);
  const progress = draft.review_progress || {};
  const names = candidates[0]?.descriptionNames || [];
  return shell('Review pieces', '<a href="/closet">My closet</a>', `
    <h1>Review pieces</h1><p class="lede">Choose the pieces you own and correct any names before saving.</p>
    ${message ? `<p role="status">${esc(message)}</p>` : ''}
    ${names.length ? `<p>Your list: ${names.map(esc).join(', ')}. Check each match or choose another name.</p><datalist id="described-pieces">${[...new Set(names)].map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist>` : ''}
    <figure class="review-image"><div><img src="/closet/image/original/${id}" alt="Original closet photo">${markers(candidates)}</div>
    ${candidates.length ? `<figcaption id="piece-voice" hidden><span id="piece-target">Tap a numbered piece to describe it.</span>
      <button class="secondary" id="piece-mic" type="button" aria-pressed="false" aria-describedby="piece-voice-help" disabled hidden>${micIcon}<span>Describe piece</span></button>
      <small id="piece-voice-help" hidden>Dictation uses your browser’s speech service.</small><p id="piece-voice-status" role="status"></p></figcaption>` : ''}</figure>
    <p class="expiry">${draft.keep_original ? 'You chose to keep this original.' : 'This unfinished photo expires '+esc(date(draft.expires_at))+'.'}</p>
    ${candidates.length ? `<form id="review" data-account="${esc(account)}" data-draft="${id}" method="post" action="/closet/review/${id}">${hidden('csrf',csrf)}
    <p id="autosave-status" role="status"></p><small>Dictate a piece name with your browser’s speech service.</small><div class="candidate-list">${candidates.map(candidate=>`<article id="piece-${candidate.index}" class="candidate">
    <img class="crop" src="/closet/image/candidate/${id}/${candidate.index}" alt="Crop of piece ${candidate.index+1}">
    <div><label class="check select-piece"><input name="keep_${candidate.index}" ${progress['keep_'+candidate.index] ? 'checked' : ''} type="checkbox" value="1">Save piece ${candidate.index+1}</label>
    ${candidate.fromDescription ? '<small>Matched to your description</small>' : candidate.uncertain ? '<small>Suggested from a partial view</small>' : ''}
    <label class="name-label">Piece name<input name="name_${candidate.index}" ${names.length ? 'list="described-pieces"' : ''} maxlength="100" value="${esc(progress['name_'+candidate.index] ?? candidate.name)}"></label><button class="secondary row-mic" type="button" aria-pressed="false" data-field="name_${candidate.index}" disabled>${micIcon}<span>Dictate name</span></button><small class="row-voice-status" role="status"></small>${candidate.alternatives?.length ? `<div class="type-options">${candidate.alternatives.map(name=>`<button type="button" class="text-button" data-name-field="name_${candidate.index}">${esc(name)}</button>`).join('')}</div>` : ''}</div></article>`).join('')}</div>
    <div class="finalize"><label class="check"><input type="checkbox" name="keep_original" value="1" ${(progress.keep_original ?? draft.keep_original)?'checked':''}>Keep original photo</label>
    <p>Once your pieces are saved, Fits deletes the original unless you keep it. Each saved piece keeps its own crop.</p>
    <button class="primary" type="submit">Save selected pieces</button><p role="status" id="selection-status" hidden></p></div></form>` : '<p>No pieces were identified. You can add any missed pieces by name in My closet.</p>'}
    <section class="draft-actions"><a href="/closet">Finish later</a>
    ${draft.keep_original ? '' : `<form method="post" action="/closet/retain/${id}">${hidden('csrf',csrf)}<button class="text-button">Keep original now</button></form>`}
    <form method="post" action="/closet/discard/${id}">${hidden('csrf',csrf)}<button class="text-button">Discard draft</button></form></section>`);
}
