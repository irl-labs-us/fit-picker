import { searchCities, getForecast } from './weather/provider.mjs';

export async function weatherRoute({req, path, user, origin, api, formFields, reply}) {
  if (!user) return reply(401, 'Sign in again.');
  const settings = path === '/closet/weather/settings';
  if (req.method !== (settings ? 'GET' : 'POST')) return reply(405, 'Method unavailable.');
  const json = value => reply(200, JSON.stringify(value), 'application/json');
  if (process.env.FITS_WEATHER_DISABLED === '1') {
    return settings ? json({mode:'unavailable',city:''}) : reply(503, 'Weather is temporarily unavailable.');
  }
  let form;
  if (!settings) {
    if (req.headers.origin !== origin) return reply(403, 'Invalid origin.');
    form = await formFields(req);
    if (!form || form.get('csrf') !== user.csrf) return reply(403, 'Reopen your outfit.');
  }
  const response = await api('/rest/v1/fits_profiles?account_id=eq.' + user.uid +
    '&select=mode:data->>locationMode,city:data->>location', 'GET', user.access);
  if (!response.ok) return reply(503, 'Weather settings unavailable.');
  const [profile] = await response.json();
  const mode = profile?.mode ?? (profile?.city ? 'city' : 'off');
  if (settings) return json({mode, city: mode === 'city' ? profile.city : ''});
  if (!['city','device'].includes(mode)) return reply(403, 'Weather is off.');
  if (path === '/closet/weather/cities') {
    const query = (form.get('city') || '').trim();
    if (!query || query.length > 120) return reply(400, 'Enter a US city.');
    return json(searchCities(query));
  }
  if (path !== '/closet/weather/forecast') return reply(404, 'Unavailable.');
  try {
    return json(await getForecast(form.get('id') || ''));
  } catch {
    return reply(503, 'Hourly weather is unavailable.');
  }
}
