import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchCities, createForecastProvider } from '../../src/weather/provider.mjs';

const city = '3651000';
const minute = 60_000;
const clock = Date.parse('2026-11-28T23:30:00Z');
const hourlyURL = 'https://api.weather.gov/gridpoints/OKX/35,44/forecast/hourly';

function fixture() {
  const state = { time: clock, calls: [], offline: false, endpoint: hourlyURL };
  const period = {
    startTime: '2026-11-28T18:00:00-05:00', endTime: '2026-11-29T18:00:00-05:00',
    temperature: 10, temperatureUnit: 'C', probabilityOfPrecipitation: { value: 0, unitCode: 'wmoUnit:percent' },
    windSpeed: '5 to 10 mph', shortForecast: 'Mostly clear'
  };
  const hourly = { updateTime: new Date(clock - minute).toISOString(), periods: [period] };
  const provider = createForecastProvider({
    now: () => state.time,
    fetcher: async (url, options) => {
      state.calls.push(url);
      assert.equal(options.redirect, 'error');
      assert(options.signal instanceof AbortSignal);
      if (state.offline) throw new Error('Offline test');
      if (url.includes('/points/')) return Response.json({ properties: { timeZone: 'America/New_York', forecastHourly: state.endpoint } });
      assert.equal(url, hourlyURL);
      return Response.json({ properties: hourly });
    }
  });
  return { state, period, hourly, provider };
}

test('Census search resolves state-specific places and accents and bounds results', () => {
  assert.deepEqual(searchCities('New York, NY')[0], { id: city, label: 'New York, NY' });
  assert.equal(searchCities('NYC')[0].id, city);
  assert.equal(searchCities('Springfield MA')[0].label, 'Springfield, MA');
  assert.equal(searchCities('san juan pr')[0].label, 'San Juan, PR');
  assert(searchCities('san jo').some(city => city.label.startsWith('San Jose')));
  assert.equal(searchCities('honolulu')[0].label, 'Urban Honolulu, HI');
  assert(searchCities('po').length <= 12);
  assert.deepEqual(searchCities('!'), []);
});

test('hourly mapping preserves zone and local offsets and normalizes numbers', async () => {
  const { provider } = fixture();
  const forecast = await provider(city);
  assert.equal(forecast.zone, 'America/New_York');
  assert.equal(forecast.cachedFallback, false);
  assert.deepEqual(forecast.periods[0], { start: '2026-11-28T18:00:00-05:00', end: '2026-11-29T18:00:00-05:00',
    temp: 50, wind: 10, rain: 0, summary: 'Mostly clear' });
});

test('unknown values remain unknown and uncovered periods are not invented', async () => {
  const { period, provider } = fixture();
  period.probabilityOfPrecipitation.value = null;
  period.windSpeed = '';
  const [result] = (await provider(city)).periods;
  assert.equal(result.rain, null);
  assert.equal(result.wind, null);
});

test('concurrent and fresh lookups reuse one point and one hourly request', async () => {
  const { state, provider } = fixture();
  const [a, b] = await Promise.all([provider(city), provider(city)]);
  assert.deepEqual(a,b);
  state.time += 14 * minute;
  assert.deepEqual(await provider(city), a);
  assert.equal(state.calls.length, 2);
});

test('refresh outage returns clearly marked bounded cached fallback', async () => {
  const { state, provider } = fixture();
  await provider(city);
  state.time += 16 * minute;
  state.offline = true;
  assert.equal((await provider(city)).cachedFallback, true);
  state.time += 105 * minute;
  await assert.rejects(provider(city), /unavailable/);
});

test('older issuance, elapsed forecast coverage and non-NWS points fail closed', async () => {
  const old = fixture();
  old.hourly.updateTime = new Date(clock - 25 * 60 * minute).toISOString();
  await assert.rejects(old.provider(city));
  const past = fixture();
  past.period.startTime = new Date(clock - 3 * minute).toISOString();
  past.period.endTime = new Date(clock - minute).toISOString();
  await assert.rejects(past.provider(city));
  const unexpected = fixture();
  unexpected.state.endpoint = 'https://example.org/gridpoints/OKX/35,44/forecast/hourly';
  await assert.rejects(unexpected.provider(city));
  assert.equal(unexpected.state.calls.length, 1);
  await assert.rejects(unexpected.provider('unlisted'), RangeError);
  assert.equal(unexpected.state.calls.length, 1);
});
