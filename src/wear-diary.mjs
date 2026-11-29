const table = '/rest/v1/fits_wear_diary';
const columns = 'id,worn_on,pieces,version';
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function sameConfirmation(row, date, ids) {
  return row.worn_on === date && row.pieces.length === ids.length &&
    row.pieces.every((piece, i) => piece.id === ids[i]);
}

export async function wearDiaryRoute({ req, path, user, origin, api, formFields, reply }) {
  if (!user) return reply(401, 'Sign in again to open your wear diary.');
  const mine = 'account_id=eq.' + user.uid;
  const json = data => reply(200, JSON.stringify(data), 'application/json');
  const conflict = () => reply(409, 'This entry has changed. Reopen your diary to see the latest version.');
  const request = (method, query, body, prefer) =>
    api(table + '?' + query, method, user.access, body, prefer);
  async function read(query) {
    const response = await request('GET', mine + '&select=' + columns + '&' + query);
    if (!response.ok) throw new Error('Diary read failed');
    return response.json();
  }
  const recent = path === '/closet/diary/recent';
  if (recent && req.method !== 'GET') return reply(405, 'Method unavailable.');
  const remove = path === '/closet/diary/delete';
  if (req.method === 'GET' && !remove) {
    let range = '';
    if (recent) {
      const today = new URL(req.url, origin).searchParams.get('today');
      const end = Date.parse(today + 'T00:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(today) || !Number.isFinite(end) ||
          new Date(end).toISOString().slice(0, 10) !== today) return reply(400, 'Invalid local date.');
      const firstDate = new Date(end - 13 * 86400000).toISOString().slice(0, 10);
      range = 'worn_on=gte.' + firstDate + '&worn_on=lte.' + today + '&';
    }
    const rows = [];
    for (let offset = 0; ; offset += 250) {
      const page = await read(range + 'order=worn_on.desc,created_at.desc,id&limit=250&offset=' + offset);
      rows.push(...page);
      if (page.length < 250) return json(rows);
    }
  }
  if (req.method !== 'POST') return reply(405, 'Method unavailable.');
  if (req.headers.origin !== origin) return reply(403, 'Invalid request origin.');
  const form = await formFields(req);
  if (!form) return reply(400, 'Expected a diary form.');
  if (form.get('csrf') !== user.csrf) return reply(403, 'Reopen your fits to continue.');
  const id = form.get('id');
  const rawVersion = form.get('version') || '';
  const version = Number(rawVersion);
  if (!uuid.test(id) || !/^\d{1,10}$/.test(rawVersion) || version > 2147483647 || (remove && !version))
    return reply(400, 'Invalid diary entry.');
  const entryFilter = mine + '&id=eq.' + id;
  const versionFilter = entryFilter + '&version=eq.' + version;
  if (remove) {
    const response = await request('DELETE', versionFilter + '&select=id', undefined, 'return=representation');
    if (!response.ok) throw new Error('Diary removal failed');
    if ((await response.json()).length || !(await read('id=eq.' + id)).length) return reply(204, '');
    return conflict();
  }

  const date = form.get('worn_on');
  const timestamp = Date.parse(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(timestamp) ||
      new Date(timestamp).toISOString().slice(0, 10) !== date) return reply(400, 'Invalid wear date.');
  let ids;
  try { ids = JSON.parse(form.get('pieces')); } catch { return reply(400, 'Invalid pieces.'); }
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 24 ||
      !ids.every(value => typeof value === 'string' && uuid.test(value))) return reply(400, 'Choose valid closet pieces.');
  ids = ids.map(value => value.toLowerCase());
  if (new Set(ids).size !== ids.length) return reply(400, 'Choose each piece once.');

  const write = version === 0
    ? await request('POST', 'select=' + columns, { id, worn_on: date, piece_ids: ids }, 'return=representation')
    : await request('PATCH', versionFilter + '&worn_on=eq.' + date + '&select=' + columns,
        { piece_ids: ids }, 'return=representation');
  if (write.ok) {
    const [saved] = await write.json();
    if (saved) return json(saved);
  } else if (write.status === 400) {
    return reply(400, 'Check your selected closet pieces and try again.');
  } else if (write.status !== 409) {
    throw new Error('Diary save failed');
  }
  // A lost acknowledgement may leave a fully committed write behind.
  const [current] = await read('id=eq.' + id);
  if (current?.version === version + 1 && sameConfirmation(current, date, ids)) return json(current);
  return conflict();
}
