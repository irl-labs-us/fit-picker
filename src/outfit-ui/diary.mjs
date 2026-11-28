import { garmentType } from './select.mjs';

const byId = id => document.getElementById(id);
const dialog = byId('diary');
const title = byId('diary-title');
const content = byId('diary-content');
const status = byId('diary-status');
const labels = { top: 'Top', bottom: 'Bottom', layer: 'Layer', shoe: 'Shoes', dress: 'Dress', 'one-piece': 'One-piece' };
let screen = 0;
let saving = false;

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function button(text, action, primary = false) {
  const node = element('button', text);
  node.type = 'button';
  node.className = primary ? 'primary' : 'link';
  node.onclick = action;
  return node;
}

function openScreen(heading) {
  screen++;
  title.textContent = heading;
  content.replaceChildren();
  status.replaceChildren();
  if (!dialog.open) dialog.showModal();
  title.focus();
  dialog.scrollTop = 0;
  return screen;
}

export function localDate() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

export function displayDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {year:'numeric', month:'long', day:'numeric'});
}

async function request(path, fields) {
  const options = { cache: 'no-store', signal: AbortSignal.timeout(15000) };
  if (fields) {
    options.method = 'POST';
    options.body = new URLSearchParams({...fields, csrf: document.querySelector('meta[name="diary-csrf"]').content});
  }
  const response = await fetch(path, options);
  if (!response.ok || response.redirected) {
    const error = new Error('Diary request failed');
    error.status = response.redirected ? 401 : response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

function explain(error) {
  if (error.status === 401 || error.status === 403) {
    const login = element('a', 'Sign in again');
    login.href = '/login?next=outfits';
    status.replaceChildren('Your session needs refreshing. ', login);
  } else if (error.status === 409) {
    status.replaceChildren('This entry changed. ', button('View latest diary', () => historyView()));
  } else if (error.status === 400) {
    status.textContent = 'Check your pieces. Choose items from your current closet and try again.';
  } else {
    status.textContent = 'Fits could not finish this request. Please try again.';
  }
}

async function write(path, fields, success) {
  if (saving) return;
  saving = true;
  const controls = [...dialog.querySelectorAll('button, select')];
  controls.forEach(control => { control.disabled = true; });
  status.textContent = 'Saving…';
  try {
    await request(path, fields);
  } catch (error) {
    explain(error);
    return;
  } finally {
    saving = false;
    controls.forEach(control => { control.disabled = false; });
  }
  document.dispatchEvent(new Event('wear-diary-changed'));
  await historyView(success);
}

function picker(piece, items, slot) {
  const label = element('label', labels[slot] || 'Piece');
  const select = document.createElement('select');
  label.append(select);
  if (slot === 'layer') select.add(new Option('No layer', ''));
  if (piece) select.add(new Option(piece.name, piece.id));
  const groups = new Map();
  for (const item of items) {
    if (item.id === piece?.id) continue;
    const groupName = garmentType(item.name) === slot ? 'Matching pieces' : 'Other closet pieces';
    if (!groups.has(groupName)) {
      const group = document.createElement('optgroup');
      group.label = groupName;
      groups.set(groupName, group);
    }
    groups.get(groupName).append(new Option(item.name, item.id));
  }
  for (const name of ['Matching pieces', 'Other closet pieces']) {
    if (groups.has(name)) select.append(groups.get(name));
  }
  select.value = piece?.id || '';
  return {label, select};
}

export function reviewWear(pieces, items, entry) {
  openScreen('What did you wear?');
  const form = document.createElement('form');
  const date = entry?.worn_on || localDate();
  content.append(element('p', displayDate(date)), form);
  const slots = pieces.map(piece => picker(piece, items, garmentType(piece.name)));
  if (entry && !pieces.some(piece => garmentType(piece.name) === 'layer') && items.some(item => garmentType(item.name) === 'layer')) {
    slots.push(picker(null, items, 'layer'));
  }
  const id = entry?.id || crypto.randomUUID();
  const confirm = element('button', entry ? 'Save changes' : 'Confirm what I wore');
  confirm.type = 'submit';
  confirm.className = 'primary';
  form.append(...slots.map(slot => slot.label), confirm, button('Cancel', () => entry ? historyView() : dialog.close()));
  form.onsubmit = event => {
    event.preventDefault();
    const ids = slots.map(slot => slot.select.value).filter(Boolean);
    if (!ids.length || new Set(ids).size !== ids.length) {
      status.textContent = 'Choose at least one piece and use each piece only once.';
      return;
    }
    write('/closet/diary', { id, worn_on: date, pieces: JSON.stringify(ids), version: entry?.version || 0 }, entry ? 'Changes saved.' : 'Outfit recorded.');
  };
}

async function edit(entry) {
  const current = openScreen('Edit what I wore');
  status.textContent = 'Loading your closet…';
  try {
    const items = await request('/closet/outfits/items');
    if (current === screen && dialog.open) reviewWear(entry.pieces, items, entry);
  } catch (error) {
    if (current !== screen) return;
    explain(error);
    content.append(button('Try again', () => edit(entry)));
  }
}

function entryCard(entry) {
  const card = document.createElement('article');
  card.className = 'box';
  const list = document.createElement('ul');
  list.append(...entry.pieces.map(piece => element('li', piece.name)));
  const remove = () => {
    openScreen('Remove this entry?');
    content.append(element('p', displayDate(entry.worn_on)), list,
      button('Remove entry', () => write('/closet/diary/delete', {id:entry.id, version:entry.version}, 'Entry removed.'), true),
      button('Keep entry', () => historyView()));
  };
  card.append(element('h2', displayDate(entry.worn_on)), list, button('Edit pieces', () => edit(entry)), button('Remove', remove));
  return card;
}

async function historyView(message = '') {
  const current = openScreen('Wear diary');
  status.textContent = 'Loading your diary…';
  try {
    const entries = await request('/closet/diary');
    if (screen !== current || !dialog.open) return;
    if (entries.length) content.append(...entries.map(entryCard));
    else content.append(element('p', 'Your diary is empty. Choose a suggested fit and confirm what you wore to add your first entry.'));
    status.textContent = message;
  } catch (error) {
    if (screen !== current) return;
    explain(error);
    if (message) status.prepend(message + ' ');
    content.append(button('Reload diary', () => historyView()));
  }
}

byId('open-diary').onclick = () => historyView();
byId('close-diary').onclick = () => dialog.close();
dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
if (location.hash === '#diary') historyView();
