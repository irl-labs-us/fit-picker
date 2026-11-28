import { setupMicrophone } from './microphone.mjs';
import { listPieces } from './description.mjs';

const photoForm = document.querySelector('#photo-import');
if (photoForm) {
  setupImport(photoForm);
  const prefix = 'fits-review:' + document.querySelector('[data-closet-account]').dataset.closetAccount + ':';
  const pending = new Set(Array.from(document.querySelectorAll('[data-pending]'), card => card.dataset.pending));
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix) && !pending.has(key.slice(prefix.length).split(':')[0])) localStorage.removeItem(key);
    }
  } catch { /* Browser storage can be unavailable. */ }
}
const review = document.querySelector('#review');
if (review) setupReview(review);

function setupPieceVoice(form) {
  const markers = document.querySelector('.photo-markers');

  const button = document.querySelector('#piece-mic');
  const status = document.querySelector('#piece-voice-status');
  const target = document.querySelector('#piece-target');
  const save = form.querySelector('button[type="submit"]');
  let field, marker;
  let stopActive;
  function connect(options) {
    const cancel = setupMicrophone({
      ...options, replaceName: true,
      onListening(value) {
        stopActive = value ? cancel : undefined;
        save.disabled = value;
      }
    });
    options.button.addEventListener('click', () => {
      if (stopActive && stopActive !== cancel) stopActive();
    }, true);
    return cancel;
  }
  for (const mic of form.querySelectorAll('.row-mic')) {
    connect({button: mic, description: form.elements.namedItem(mic.dataset.field), status: mic.nextElementSibling});
  }
  if (!markers) return;
  connect({
    button, status, getTarget: () => field
  });
  const availability = status.textContent;
  document.querySelector('#piece-voice').hidden = false;
  function updateTarget() {
    target.textContent = 'Piece ' + (Number(marker.dataset.piece) + 1) + ' · ' + field.value;
  }
  markers.addEventListener('click', event => {
    const next = event.target.closest('[data-piece]');
    if (!next) return;
    event.preventDefault();
    if (next === marker) return;
    stopActive?.();
    marker?.removeAttribute('aria-current');
    field?.removeEventListener('input', updateTarget);
    marker = next;
    field = form.elements.namedItem('name_' + next.dataset.piece);
    marker.setAttribute('aria-current', 'true');
    field.addEventListener('input', updateTarget);
    updateTarget();
    button.querySelector('span').textContent = 'Describe piece ' + (Number(next.dataset.piece) + 1);
    button.hidden = false;
    document.querySelector('#piece-voice-help').hidden = false;
    status.textContent = availability;
  });
}

function autosaveReview(form) {
  const prefix = 'fits-review:' + form.dataset.account + ':' + form.dataset.draft + ':';
  const status = document.querySelector('#autosave-status');
  const fields = Array.from(form.querySelectorAll('input[name^="name_"],input[name^="keep_"]'));
  const pending = new Map();
  let sending = false;
  let timer;
  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(sync, delay);
  }
  async function sync() {
    if (sending || !pending.size) return;
    clearTimeout(timer);
    sending = true;
    const batch = new Map(pending);
    const body = new URLSearchParams(batch);
    body.set('csrf', form.elements.csrf.value);
    status.textContent = 'Saving to your account…';
    let delay = 0;
    try {
      const response = await fetch('/closet/progress/' + form.dataset.draft, {method: 'POST', body, keepalive: true});
      if (response.status !== 204) throw new Error('Save unavailable');
      for (const [name, value] of batch) {
        if (pending.get(name) !== value) continue;
        pending.delete(name);
        try {
          if (localStorage.getItem(prefix + name) === value) localStorage.removeItem(prefix + name);
        } catch { /* Sync still works without browser storage. */ }
      }
      if (!pending.size) status.textContent = 'Saved to your account.';
    } catch {
      status.textContent = 'Account save pending. Reconnect or sign in again to sync.';
      delay = 5000;
    } finally {
      sending = false;
      if (pending.size) schedule(delay);
    }
  }
  for (const field of fields) {
    const checkbox = field.type === 'checkbox';
    const valueChanged = checkbox ? field.checked !== field.defaultChecked : field.value !== field.defaultValue;
    if (valueChanged) {
      record({target: field});
      continue;
    }
    let value;
    try { value = localStorage.getItem(prefix + field.name); } catch { continue; }
    if (value === null) continue;
    pending.set(field.name, value);
    if (field.type === 'checkbox') field.checked = value === 'true';
    else field.value = value;
  }
  status.textContent = 'Edits autosave to your account.';
  sync();
  window.addEventListener('online', sync);
  window.addEventListener('pagehide', sync);
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); });
  function record(event) {
    const field = event.target;
    if (!fields.includes(field)) return;
    const value = field.type === 'checkbox' ? String(field.checked) : field.value;
    pending.set(field.name, value);
    try { localStorage.setItem(prefix + field.name, value); } catch { /* Keep the edit pending in memory. */ }
    status.textContent = 'Saving to your account…';
    schedule(200);
  }
  form.addEventListener('input', record);
  form.addEventListener('change', record);
}

function setupReview(form) {
  autosaveReview(form);
  setupPieceVoice(form);
  const status = document.getElementById('selection-status');
  const selected = () => form.querySelectorAll('input[name^="keep_"]:checked:not([name="keep_original"])');
  form.addEventListener('change', () => { status.hidden = true; });
  form.addEventListener('click', event => {
    const choice = event.target.closest('[data-name-field]');
    if (choice) {
      const input = form.elements.namedItem(choice.dataset.nameField);
      input.value = choice.textContent;
      input.setCustomValidity('');
      input.dispatchEvent(new Event('input', { bubbles:true }));
      input.focus();
    }
  });
  form.addEventListener('submit', event => {
    const choices = selected();
    if (!choices.length) {
      event.preventDefault();
      status.hidden = false;
      status.textContent = 'Choose at least one piece, or discard this draft.';
      form.querySelector('.select-piece input')?.focus();
      return;
    }
    for (const choice of choices) {
      const name = form.elements.namedItem(choice.name.replace('keep_', 'name_'));
      if (!name.value.trim()) {
        event.preventDefault();
        name.setCustomValidity('Give this piece a name.');
        name.reportValidity();
        name.addEventListener('input', () => name.setCustomValidity(''), { once: true });
        return;
      }
    }
  });
}

function setupImport(form) {
  const preview = document.querySelector('#source-preview');
  const caption = document.querySelector('#source-caption');
  const purpose = document.querySelector('#photo-purpose');
  const button = document.querySelector('#identify');
  const consent = document.querySelector('#photo-consent');
  const status = document.querySelector('#photo-status');
  const sampleUrl = preview.src;
  const sampleDescription = preview.alt;
  const samplePurpose = purpose.textContent;
  const railSettings = document.querySelector('#rail-settings');
  const railCount = document.querySelector('#rail-count');
  const inputs = [...document.querySelectorAll('.photo-options input')];
  const sampleButton = document.querySelector('#use-sample');
  const description = document.querySelector('#piece-description');
  const previewList = document.querySelector('#description-preview');
  function updateList() {
    previewList.replaceChildren();
    try {
      const names = listPieces(description.value);
      for (const name of names) {
        const li = document.createElement('li');
        li.textContent = name;
        previewList.append(li);
      }
      description.setCustomValidity('');
      return names;
    } catch (error) {
      description.setCustomValidity(error.message);
      return null;
    } finally {
      previewList.hidden = !previewList.childElementCount;
    }
  }
  description.addEventListener('input', () => {
    updateList();
    form.elements.request_id.value = crypto.randomUUID();
  });
  const mic = document.querySelector('#photo-mic');
  let decoding = false;
  let listening = false;
  const cancelVoice = setupMicrophone({
    button: mic, status: document.querySelector('#voice-status'), description,
    onListening(value) { listening = value; button.disabled = value || decoding; }
  });
  let source = null;
  let revision = 0;

  function notify(message) {
    status.hidden = !message;
    status.textContent = message;
  }

  function resetSample() {
    cancelVoice();
    decoding = false;
    revision++;
    source = null;
    railSettings.hidden = true;
    railSettings.open = false;
    railCount.value = '';
    form.elements.request_id.value = crypto.randomUUID();
    preview.src = sampleUrl;
    preview.alt = sampleDescription;
    caption.textContent = 'Sample photo';
    purpose.textContent = samplePurpose;
    consent.disabled = false;
    consent.checked = false;
    inputs.forEach(input => { input.value = ''; });
    button.disabled = false;
    notify('');
  }

  sampleButton?.addEventListener('click', resetSample);
  for (const input of inputs) input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    resetSample();
    const active = revision;
    decoding = true;
    consent.disabled = true;
    button.disabled = true;
    try {
      if (file.size > 24 * 1024 * 1024) throw new Error('Choose a photo smaller than 24 MB.');
      const canvas = await resizePhoto(file);
      if (active !== revision) return;
      source = canvas;
      railSettings.hidden = false;
      preview.src = canvas.toDataURL('image/jpeg', 0.8);
      preview.alt = 'Preview of your selected photo';
      caption.textContent = 'Your selected photo';
      purpose.textContent = 'Fits on Railway will receive a resized copy to identify garments. The photo and suggested crops are saved privately in Supabase for your review.';
      notify('');
    } catch (error) {
      if (active === revision) notify(error.message || 'Try another photo.');
    } finally {
      if (active === revision) {
        decoding = false;
        consent.checked = false;
        consent.disabled = false;
        button.disabled = listening;
      }
    }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!consent.checked || button.disabled) return;
    const names = updateList();
    if (!names) return description.reportValidity();
    button.disabled = true;
    if (sampleButton) sampleButton.disabled = true;
    inputs.forEach(input => { input.disabled = true; });
    const csrf = form.elements.csrf.value;
    const body = { csrf, request_id: form.elements.request_id.value, consent: true };
    if (names.length) body.names = names;
    const micWasDisabled = mic.disabled;
    mic.disabled = true;
    description.disabled = true;
    notify('Identifying pieces…');
    try {
      if (source) {
        if (railCount.value) body.railCount = Number(railCount.value);
        body.width = source.width;
        body.height = source.height;
        body.rgb = encodePixels(source);
      } else {
        body.source = 'sample';
      }
      const result = await post(source ? '/closet/photo' : '/closet/import', body);
      if (typeof result.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(result.id)) throw new Error('Reopen My closet to find your draft.');
      window.location.assign('/closet/review/' + result.id);
    } catch (error) {
      if (error.status === 422 && source) railSettings.open = true;
      notify(error.message || 'Your photo could not be processed. Try again.');
      button.disabled = false;
      if (sampleButton) sampleButton.disabled = false;
      mic.disabled = micWasDisabled;
      description.disabled = false;
      inputs.forEach(input => { input.disabled = false; });
    }
  });
  inputs.forEach(input => { input.disabled = false; });
  button.disabled = false;
}

async function post(path, payload) {
  const response = await fetch(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  if (response.status === 401 || (response.redirected && new URL(response.url).pathname === '/login')) {
    throw new Error('Your session ended. Sign in again to continue.');
  }
  if (response.status === 422) throw Object.assign(new Error('For clothes on a rail, choose roughly how many pieces you see and tap Identify clothes again.'), {status:422});
  if (!response.ok) throw new Error('Fits could not save this draft. Try again or add a piece by name.');
  return response.json();
}

async function resizePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const ratio = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } catch {
    throw new Error('This photo could not be opened. Try a JPEG or PNG.');
  } finally { URL.revokeObjectURL(url); }
}

function encodePixels(canvas) {
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  const rgb = new Uint8Array(canvas.width * canvas.height * 3);
  for (let i = 0, j = 0; i < data.length; i += 4) {
    rgb[j++] = data[i]; rgb[j++] = data[i + 1]; rgb[j++] = data[i + 2];
  }
  const chunks = [];
  for (let i = 0; i < rgb.length; i += 8192) chunks.push(String.fromCharCode(...rgb.subarray(i, i + 8192)));
  return btoa(chunks.join(''));
}
