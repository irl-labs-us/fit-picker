import { weatherRoute } from './weather-route.mjs';
import { readFileSync } from 'node:fs';
import { wearDiaryRoute } from './wear-diary.mjs';
import { closetPage, reviewPage } from './closet-ui/views.mjs';
import { matchDescription } from './closet-ui/description.mjs';
import { unpackPhoto } from './closet-ui/detect.mjs';
import { identifyPhoto, sampleImport } from './closet-ui/sample.mjs';

const assetTypes = { 'microphone.mjs': 'text/javascript', 'description.mjs': 'text/javascript', 'closet.css': 'text/css', 'import.js': 'text/javascript', 'sample.jpg': 'image/jpeg' };
const outfitFiles = { 'weather-ui.mjs':'text/javascript', 'weather-hours.mjs':'text/javascript', 'diary.mjs': 'text/javascript', 'plan.js': 'text/javascript', 'looks.mjs': 'text/javascript', 'select.mjs': 'text/javascript', 'outfits.css': 'text/css' };
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const items = '/rest/v1/fits_closet_items';
const drafts = '/rest/v1/fits_closet_imports';

export async function closetRoute({ req, path, user, origin, api, formFields, reply, html, redirect }) {
  const [, , action, id, part, extra] = path.split('/');
  if (path.startsWith('/closet/weather/')) {
    return weatherRoute({req,path,user,origin,api,formFields,reply});
  }
  if (path === '/closet/diary' || path === '/closet/diary/delete' || path === '/closet/diary/recent') {
    return wearDiaryRoute({ req, path, user, origin, api, formFields, reply });
  }
  if (!user && path === '/closet/outfits/items') return reply(401, 'Sign in again.');
  if (!user && path === '/closet/outfits') return redirect('/login?next=outfits');
  if (!user) return req.method === 'GET' ? redirect('/login?next=closet') : reply(401, 'Sign in again.');
  if (req.method === 'GET' && action === 'assets' && !part && Object.hasOwn(assetTypes, id)) {
    return reply(200, readFileSync(new URL('./closet-ui/' + id, import.meta.url)), assetTypes[id]);
  }
  const missing = () => reply(404, 'Closet entry unavailable.');
  const invalid = message => reply(400, message);
  const mine = 'account_id=eq.' + user.uid;

  async function request(table, method, query, body, prefer) {
    const response = await api(table + (query ? '?' + query : ''), method, user.access, body, prefer);
    if (!response.ok) throw new Error('Closet database request failed: ' + response.status);
    return response.status === 204 || response.headers.get('content-length') === '0' ? null : response.json();
  }
  async function list(table, query) {
    const rows = [];
    for (let offset = 0; ; offset += 250) {
      const page = await request(table, 'GET', mine + '&' + query + '&order=created_at.desc,id&limit=250&offset=' + offset);
      rows.push(...page);
      if (page.length < 250) return rows;
    }
  }
  const rowFilter = value => mine + '&id=eq.' + value;
  const lookup = async (table, value, columns) =>
    (await request(table, 'GET', rowFilter(value) + '&select=' + columns))[0];

  if (req.method === 'GET') {
    if (path === '/closet/outfits') {
      return html(readFileSync(new URL('./outfit-ui/index.html', import.meta.url), 'utf8').replace('__DIARY_CSRF__', user.csrf));
    }
    if (path === '/closet/outfits/items') {
      const inventory = await list(items, 'select=id,name,has_image');
      return reply(200, JSON.stringify(inventory), 'application/json');
    }
    if (action === 'outfits' && !part && Object.hasOwn(outfitFiles, id)) {
      return reply(200, readFileSync(new URL('./outfit-ui/' + id, import.meta.url)), outfitFiles[id]);
    }
    if (path === '/closet') {
      const [inventory, imports] = await Promise.all([
        list(items, 'select=id,name,has_image,created_at'),
        list(drafts, 'select=id,state,expires_at,keep_original,created_at&or=(state.eq.pending,keep_original.eq.true)')
      ]);
      return html(closetPage({ account: user.uid, items: inventory.map(i => ({ ...i, image_path: i.has_image ? '/closet/image/item/' + i.id : null })),
        drafts: imports, csrf: user.csrf, personalPhotos: true, message: '' }));
    }
    if (action === 'review' && uuid.test(id) && !part) {
      const draft = await lookup(drafts, id, 'id,state,expires_at,keep_original,created_at,candidates,review_progress');
      if (!draft) return missing();
      if (draft.state === 'confirmed') return redirect('/closet');
      return html(reviewPage({ account: user.uid, draft, csrf: user.csrf, candidates: draft.candidates.map((c, index) =>
        ({ ...c, image: undefined, index, image_path: '/closet/image/candidate/' + id + '/' + index })) }));
    }
    if (action === 'image' && uuid.test(part) && ['item','original','candidate'].includes(id)) {
      let image;
      if (id === 'candidate' && /^\d{1,2}$/.test(extra) && path.split('/').length === 6) {
        image = (await lookup(drafts, part, 'candidates'))?.candidates[Number(extra)]?.image;
      } else if (!extra && id === 'original') image = (await lookup(drafts, part, 'original'))?.original;
      else if (!extra && id === 'item') image = (await lookup(items, part, 'image'))?.image;
      if (!image?.startsWith('data:image/jpeg;base64,')) return missing();
      return reply(200, Buffer.from(image.slice('data:image/jpeg;base64,'.length), 'base64'), 'image/jpeg');
    }
    return missing();
  }

  if (req.method !== 'POST') return reply(405, 'Method unavailable.');
  if (req.headers.origin !== origin) return reply(403, 'Invalid request origin.');
  if (path === '/closet/import' || path === '/closet/photo') {
    const personal = path === '/closet/photo';
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') return invalid('Expected a photo selection.');
    const chunks = [];
    let bytes = 0;
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > (personal ? 960 * 960 * 4 + 8192 : 8192)) return reply(413, 'Photo too large.');
      chunks.push(chunk);
    }
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString()); } catch { return invalid('Invalid selection.'); }
    if (body?.csrf !== user.csrf) return reply(403, 'Reopen your closet.');
    if (!uuid.test(body.request_id) || body.consent !== true) return invalid('Confirm the photo before identifying clothes.');
    const names = body.names === undefined ? [] : body.names;
    if (!Array.isArray(names) || names.length > 12 || names.some(name=>typeof name !== 'string' || !name.trim() || [...name].length > 100)) return invalid('Describe up to 12 pieces with short names.');
    if (!personal && ((body.source !== 'sample' && body.sample !== 'everyday') ||
        Object.keys(body).some(k => !['source','sample','request_id','csrf','consent','keep_original','names'].includes(k))))
      return invalid('Choose the built-in sample.');
    const existing = await lookup(drafts, body.request_id, 'id');
    if (!existing) {
      let photo;
      if (personal) {
        if (body.railCount !== undefined && (!Number.isInteger(body.railCount) || body.railCount < 2 || body.railCount > 12 || body.width < body.railCount)) return invalid('Choose a count from 2 to 12.');
        try { photo = unpackPhoto(body); } catch { return invalid('Unsupported photo. Please choose another image.'); }
      }
      const { original, candidates } = personal ? await identifyPhoto(photo, undefined, body.railCount, names.length) : await sampleImport();
      if (!candidates.length) return reply(422, 'No pieces found.');
      matchDescription(candidates, names);
      await request(drafts, 'POST', 'on_conflict=account_id,id&select=id', {
        id: body.request_id, original, candidates, keep_original: body.keep_original === true
      }, 'resolution=ignore-duplicates,return=representation');
    }
    return reply(200, JSON.stringify({ id: body.request_id }), 'application/json');
  }
  const form = await formFields(req);
  if (!form) return invalid('Invalid form.');
  if (form.get('csrf') !== user.csrf) return reply(403, 'Reopen your closet.');
  const validName = name => typeof name === 'string' && name.trim().length > 0 && [...name.trim()].length <= 100;
  if (action === 'progress' && uuid.test(id) && !part) {
    const edits = {};
    for (const [key, value] of form) {
      if (key === 'csrf') continue;
      if (/^name_\d{1,2}$/.test(key) && [...value].length <= 100) edits[key] = value;
      else if (/^keep_(?:original|\d{1,2})$/.test(key) && ['true','false'].includes(value)) edits[key] = value === 'true';
      else return invalid('Invalid review edit.');
    }
    const response = await api('/rest/v1/rpc/fits_save_review', 'POST', user.access, { draft_id: id, edits });
    if (response.status === 400) return invalid('Invalid review edit.');
    if (!response.ok) throw new Error('Unable to save review progress');
    return await response.json() ? reply(204, '') : missing();
  }
  if (path === '/closet/add' || (action === 'item' && uuid.test(id) && !part)) {
    const name = form.get('name')?.trim();
    if (!validName(name)) return invalid('Enter a piece name of up to 100 characters.');
    if (action === 'add') {
      const itemId = form.get('request_id');
      if (!uuid.test(itemId)) return invalid('Reopen your closet and try again.');
      await request(items, 'POST', 'on_conflict=account_id,id&select=id', { id: itemId, name }, 'resolution=ignore-duplicates,return=representation');
    } else {
      const changed = await request(items, 'PATCH', rowFilter(id) + '&select=id', { name }, 'return=representation');
      if (!changed.length) return missing();
    }
  } else if (uuid.test(id) && !part && action === 'review') {
    const selections = {};
    for (const [key] of form) {
      const index = /^keep_(\d{1,2})$/.exec(key)?.[1];
      if (index === undefined) continue;
      const name = form.get('name_' + index)?.trim();
      if (!validName(name)) return invalid('Enter a name for each selected piece.');
      selections[index] = name;
    }
    if (!Object.keys(selections).length) return invalid('Select at least one piece, or discard this import.');
    const response = await api('/rest/v1/rpc/fits_confirm_closet','POST',user.access,
      { draft_id: id, selections, retain_original: form.has('keep_original') });
    if (response.status === 400) return invalid('Check the selected pieces and try again.');
    if (!response.ok) throw new Error('Unable to confirm import');
    if (!(await response.json())) return missing();
  } else if (uuid.test(id) && !part && ['discard','retain'].includes(action)) {
    const changed = action === 'discard'
      ? await request(drafts, 'DELETE', rowFilter(id) + '&select=id', undefined, 'return=representation')
      : await request(drafts, 'PATCH', rowFilter(id) + '&state=eq.pending&select=id', { keep_original: true }, 'return=representation');
    if (!changed.length) return missing();
  } else return missing();
  return redirect('/closet');
}
