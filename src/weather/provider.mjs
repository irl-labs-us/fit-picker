import { readFileSync } from 'node:fs';

const normalize = text => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const cities = new Map();
const postalCodes = new Set();
for (const line of readFileSync(new URL('./places.tsv', import.meta.url), 'utf8').trimEnd().split('\n')) {
  const [id, name, state, lat, lon] = line.split('\t');
  postalCodes.add(state.toLowerCase());
  const label = name + ', ' + state;
  const key = normalize(name);
  cities.set(id, { id, label, key, searchKey: normalize(label), state: state.toLowerCase(), lat, lon });
}

export function searchCities(query) {
  if (typeof query !== 'string' || query.length > 100) return [];
  const normalized = normalize(query).replace(/^(nyc|new york city)( ny)?$/, 'new york ny');
  if (normalized.length < 2) return [];
  const terms = normalized.split(' ');
  const region = terms.length > 1 && postalCodes.has(terms.at(-1)) ? terms.at(-1) : '';
  const locality = region ? terms.slice(0, -1).join(' ') : normalized;
  const matches = [];
  for (const city of cities.values()) {
    if (region && region !== city.state) continue;
    let rank;
    if (city.key === locality || city.searchKey === normalized ||
        (locality === 'honolulu' && city.key === 'urban honolulu')) rank = 0;
    else if (city.key.startsWith(locality)) rank = 1;
    else if (city.key.includes(' ' + locality)) rank = 2;
    else continue;
    matches.push({ city, rank });
  }
  matches.sort((a, b) => a.rank - b.rank || a.city.label.localeCompare(b.city.label));
  return matches.slice(0, 12).map(({ city: { id, label } }) => ({ id, label }));
}

const minute = 60000;
const hour = 60 * minute;
const nws = 'https://api.weather.gov';
const headers = {
  'User-Agent': 'Fits/0.1 (https://github.com/irl-labs-us/fit-picker)',
  Accept: 'application/geo+json'
};

async function nwsProperties(fetcher, url, signal) {
  const response = await fetcher(url, { headers, redirect: 'error', signal });
  if (!response.ok) throw new Error('NWS forecast unavailable.');
  return (await response.json()).properties;
}

function summarizePeriod(period) {
  const start = Date.parse(period.startTime);
  const end = Date.parse(period.endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start ||
      !Number.isFinite(period.temperature) || !['F', 'C'].includes(period.temperatureUnit)) return null;
  const chance = period.probabilityOfPrecipitation;
  const rain = chance?.unitCode === 'wmoUnit:percent' && Number.isFinite(chance.value) &&
    chance.value >= 0 && chance.value <= 100 ? chance.value : null;
  // If NWS supplies a range, retain its upper sustained wind speed for the outfit.
  const windMatch = /^(\d+(?:\.\d+)?)(?:\s+to\s+(\d+(?:\.\d+)?))?\s+mph$/i.exec(period.windSpeed);
  const wind = windMatch ? Number(windMatch[2] || windMatch[1]) : null;
  return {
    start: period.startTime, end: period.endTime,
    temp: period.temperatureUnit === 'F' ? period.temperature : Math.round(period.temperature * 9 / 5 + 32),
    rain, wind, summary: typeof period.shortForecast === 'string' ? period.shortForecast.slice(0, 180) : ''
  };
}

function usable(forecast, now) {
  const age = now - Date.parse(forecast.updated);
  return age >= -5 * minute && age <= 24 * hour &&
    forecast.periods.some(period => Date.parse(period.end) > now);
}

async function loadForecast(city, fetcher, now) {
  const signal = AbortSignal.timeout(8000);
  const point = await nwsProperties(fetcher, nws + '/points/' + city.lat + ',' + city.lon, signal);
  const endpoint = point?.forecastHourly;
  if (typeof endpoint !== 'string' ||
      !/^https:\/\/api\.weather\.gov\/gridpoints\/[A-Z]{3}\/-?\d+,-?\d+\/forecast\/hourly$/.test(endpoint) ||
      typeof point.timeZone !== 'string' || !point.timeZone) throw new Error('Hourly coverage unavailable.');
  new Intl.DateTimeFormat('en-US', { timeZone: point.timeZone });
  const hourly = await nwsProperties(fetcher, endpoint, signal);
  if (!Array.isArray(hourly?.periods)) throw new Error('Missing hourly periods.');
  const forecast = {
    city: city.label, zone: point.timeZone, updated: hourly.updateTime,
    periods: hourly.periods.slice(0, 200).filter(Boolean).map(summarizePeriod).filter(Boolean),
    cachedFallback: false
  };
  if (!usable(forecast, now())) throw new Error('No current forecast available.');
  return forecast;
}

export function createForecastProvider({ fetcher = fetch, now = Date.now } = {}) {
  const cache = new Map();
  const pending = new Map();
  return async function getForecast(id) {
    const city = cities.get(id);
    if (!city) throw new RangeError('Choose a listed city.');
    const cached = cache.get(id);
    if (cached && now() - cached.fetched < 15 * minute && usable(cached.forecast, now())) return cached.forecast;
    if (pending.has(id)) return pending.get(id);
    const refresh = async () => {
      try {
        if (pending.size >= 12) throw new Error('Forecast service is busy.');
        const forecast = await loadForecast(city, fetcher, now);
        cache.delete(id);
        cache.set(id, { forecast, fetched: now() });
        if (cache.size > 128) cache.delete(cache.keys().next().value);
        return forecast;
      } catch {
        if (cached && now() - cached.fetched <= 2 * hour && usable(cached.forecast, now())) {
          return { ...cached.forecast, cachedFallback: true };
        }
        throw new Error('Forecast unavailable.');
      }
    };
    const result = refresh();
    pending.set(id, result);
    try { return await result; } finally { pending.delete(id); }
  };
}

export const getForecast = createForecastProvider();
