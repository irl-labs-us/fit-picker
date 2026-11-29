import { reviewWear, localDate, displayDate } from './diary.mjs';
import { selectLooks, garmentType, weatherReason } from './select.mjs';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function closetLink(label) {
  const link = element('a', label);
  link.href = '/closet';
  return link;
}

function outfitCard(look, index, inventory) {
  const card = element('article', '', index ? 'alt' : 'box');
  card.append(element('h3', look.pieces.map(piece => piece.name).join(' + ')));
  const images = element('ul', '', 'pieces');
  for (const piece of look.pieces.filter(piece => piece.has_image)) {
    const item = element('li');
    const image = element('img');
    image.src = '/closet/image/item/' + encodeURIComponent(piece.id);
    image.alt = piece.name;
    item.append(image);
    images.append(item);
  }
  if (images.childElementCount) card.append(images);
  card.append(element('p', look.reason));
  const review = element('button', 'Review what I wore', 'primary');
  review.type = 'button';
  review.onclick = () => reviewWear(look.pieces, inventory);
  card.append(review);
  return card;
}

function button(label, action, className = 'link') {
  const control = element('button', label, className);
  control.type = 'button';
  control.onclick = action;
  return control;
}

function repeatPicker(history, inventory, choose) {
  const details = document.createElement('details');
  details.className = 'repeat-picker';
  details.append(element('summary', 'Repeat a look'));
  const label = element('label', 'Confirmed outfit');
  const select = document.createElement('select');
  for (const entry of history) {
    const names = entry.pieces.map(piece => piece.name).join(' + ');
    select.add(new Option(displayDate(entry.worn_on) + ' · ' + names, entry.id));
  }
  label.append(select);
  const fields = document.createElement('div');
  const apply = button('Use this look today', null, 'primary');
  details.append(label, fields, apply);
  function update() {
    fields.replaceChildren();
    const entry = history.find(row => row.id === select.value);
    const replacements = new Map();
    const current = new Map(inventory.map(item => [item.id,item]));
    const included = new Set(entry.pieces.map(piece => piece.id));
    function ids() {
      return entry.pieces.map(piece => replacements.get(piece.id)?.value || piece.id);
    }
    function validate() {
      const selected = ids();
      apply.disabled = selected.some(id => !current.has(id)) || new Set(selected).size !== selected.length;
    }
    for (const piece of entry.pieces.filter(piece => !current.has(piece.id))) {
      const replacement = element('label', piece.name + ' is unavailable. Choose a replacement.');
      const options = document.createElement('select');
      options.add(new Option('Choose a closet piece', ''));
      for (const item of inventory.filter(item => !included.has(item.id))) {
        options.add(new Option(item.name, item.id));
      }
      replacement.append(options);
      fields.append(replacement);
      replacements.set(piece.id,options);
      options.onchange = validate;
    }
    validate();
    apply.onclick = () => choose({id:entry.id, version:entry.version, ids:ids()});
  }
  select.onchange = update;
  update();
  return details;
}

let currentRequest;
let lastPlan;
let lastWeather;
let repeat;
export function resetOutfitChoice() {
  currentRequest?.abort();
  lastPlan = null;
  lastWeather = null;
  repeat = null;
}
document.addEventListener('wear-diary-changed', () => {
  repeat = null;
  if (lastPlan && !document.getElementById('review').hidden) renderLooks(lastPlan,lastWeather);
});

export async function renderLooks(plan, weatherAdvice) {
  currentRequest?.abort();
  const controller = new AbortController();
  currentRequest = controller;
  lastPlan = plan;
  lastWeather = weatherAdvice;
  const host = document.getElementById('looks');
  host.replaceChildren(element('p', 'Checking your saved closet…'));
  const today = localDate();
  const options = {cache:'no-store',signal:controller.signal};
  try {
    const historyOptions = {cache:'no-store', signal:AbortSignal.timeout(5000)};
    const [response, recent] = await Promise.all([
      fetch('/closet/outfits/items', options),
      fetch('/closet/diary/recent?today=' + today, historyOptions)
        .then(r => r.ok && !r.redirected ? r.json() : null).catch(() => null)
    ]);
    if (controller.signal.aborted) return;
    if (response.status === 401) {
      const login = element('a', 'Sign in again');
      login.href = '/login?next=outfits';
      host.replaceChildren(element('p', 'Your session has ended.'), login);
      return;
    }
    if (!response.ok) throw new Error('Closet unavailable');
    const items = await response.json();
    if (controller.signal.aborted) return;
    const history = recent || [];
    const ranked = selectLooks(items, plan, weatherAdvice, history, today);
    function paint() {
      host.replaceChildren();
      const entry = repeat && history.find(row => row.id === repeat.id && row.version === repeat.version);
      const pieces = entry ? repeat.ids.map(id => items.find(item => item.id === id)) : [];
      if (entry && pieces.length && pieces.every(Boolean)) {
        host.append(element('h2','Your repeat pick'));
        let layer = pieces.find(piece => garmentType(piece.name) === 'layer');
        if (weatherAdvice?.need && !layer) {
          const layers = items.filter(item => garmentType(item.name) === 'layer');
          layer = (weatherAdvice.wetPeriod && layers.find(item => /raincoat|rain jacket|rain shell|waterproof/i.test(item.name))) || layers[0];
          if (layer) pieces.push(layer);
        }
        const advice = weatherReason(weatherAdvice,layer);
        host.append(outfitCard({pieces, reason:('You chose the look from ' + displayDate(entry.worn_on) + ' for today. ' + advice).trim()},0,items));
        host.append(button('Back to suggested fit', () => { repeat = null; paint(); }));
      } else {
        repeat = null;
        ranked.looks.forEach((look, index) => {
          if (index === 0) host.append(element('h2', 'Your primary fit'));
          if (index === 1) host.append(element('h2', ranked.looks.length === 3 ? 'Two alternatives' : 'One alternative'));
          host.append(outfitCard(look, index, items));
        });
        if (ranked.shortage) host.append(element('p', ranked.shortage), closetLink('Review my closet'));
        if (history.length) host.append(repeatPicker(history,items,selection => { repeat = selection; paint(); }));
      }
      if (recent === null) host.append(element('p','Wear history is unavailable. Showing closet suggestions without rotation.','note'));
    }
    paint();
  } catch {
    if (controller.signal.aborted) return;
    host.replaceChildren(element('p', 'Your closet couldn’t be loaded.'), button('Try again', () => renderLooks(plan, weatherAdvice)));
  }
}
