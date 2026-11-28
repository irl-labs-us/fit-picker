import {matchHours, layerAdvice} from './weather-hours.mjs';
import {renderLooks} from './looks.mjs';

const el = id => document.getElementById(id);
const city = el('weather-city');
const choices = el('weather-choices');
const note = el('weather-status');
let plan = [];
let selected = null;
let forecast = null;
let generation = 0;
let settingsReady = false;

async function request(endpoint, fields) {
  const options = {cache:'no-store', signal:AbortSignal.timeout(20000)};
  if (fields) {
    options.method = 'POST';
    options.body = new URLSearchParams({...fields, csrf:document.querySelector('meta[name="diary-csrf"]').content});
  }
  const response = await fetch('/closet/weather/' + endpoint, options);
  if (!response.ok || response.redirected) throw new Error('Weather unavailable');
  return response.json();
}

function clearForecast() {
  generation++;
  forecast = null;
  choices.hidden = true;
  el('weather-use').hidden = true;
  for (const output of document.querySelectorAll('.period-weather')) output.textContent = '';
}

function applyForecast() {
  const hours = matchHours(plan, forecast);
  const display = new Intl.DateTimeFormat(undefined, {timeZone:forecast.zone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  note.textContent = selected.label + ' · National Weather Service · ' +
    (forecast.cachedFallback ? 'Cached forecast updated ' : 'Updated ') + display.format(new Date(forecast.updated)) + '. Times are local to this city.';
  for (const output of document.querySelectorAll('.period-weather')) {
    const i = Number(output.dataset.index);
    const h = hours[i];
    if (!h) {
      output.textContent = plan[i].time ? 'Hourly forecast unavailable for this time today.' : 'Edit plan to add a time for weather.';
      continue;
    }
    const parts = [h.temp == null ? '' : h.temp + '°F', h.summary, h.rain == null ? '' : h.rain + '% chance of precipitation', h.wind == null ? '' : 'Wind ' + h.wind + ' mph'];
    output.textContent = parts.filter(Boolean).join(' · ');
  }
  renderLooks(plan, layerAdvice(plan, hours));
}

export async function weatherForPlan(nextPlan) {
  plan = nextPlan;
  if (forecast) applyForecast();
  else renderLooks(plan);
  if (settingsReady) return;
  const current = generation;
  try {
    const config = await request('settings');
    if (current !== generation) return;
    settingsReady = true;
    if (config.mode === 'city' || config.mode === 'device') {
      city.value = config.city || '';
      el('weather-controls').hidden = false;
      note.textContent = config.mode === 'device' ? 'Choose a city for this outfit or skip weather.' : '';
    } else if (config.mode === 'unavailable') {
      note.textContent = 'Weather is temporarily unavailable. Your fits are ready without it.';
    } else {
      el('weather-profile').hidden = false;
      note.textContent = 'Weather is off in your profile.';
    }
  } catch {
    if (current === generation) note.textContent = 'Weather settings unavailable. Your fits are ready without weather.';
  }
}

async function loadForecast(place, current) {
  selected = place;
  city.value = place.label;
  choices.hidden = el('weather-use').hidden = true;
  note.textContent = 'Checking hourly weather for ' + place.label + '…';
  const result = await request('forecast', {id:place.id});
  if (current !== generation) return;
  forecast = result;
  applyForecast();
}

async function check(place) {
  clearForecast();
  const current = generation;
  renderLooks(plan);
  try {
    if (place) return await loadForecast(place,current);
    if (!city.value.trim()) {
      note.textContent = 'Enter a US city and state.';
      city.focus();
      return;
    }
    note.textContent = 'Finding your city…';
    const matches = await request('cities', {city:city.value.trim()});
    if (current !== generation) return;
    const exact = matches.filter(place => place.label.localeCompare(city.value.trim(), undefined, {sensitivity:'base'}) === 0);
    if (exact.length === 1) return await loadForecast(exact[0],current);
    if (matches.length === 1) return await loadForecast(matches[0],current);
    if (!matches.length) {
      note.textContent = 'City not found. Try the city and two-letter state, or skip weather.';
      return;
    }
    choices.replaceChildren(...matches.map(match => new Option(match.label,match.id)));
    choices.hidden = el('weather-use').hidden = false;
    note.textContent = 'Choose the city and state for this outfit.';
    choices.focus();
  } catch {
    if (current === generation) note.textContent = 'Hourly weather is unavailable. Retry or continue with your closet suggestions.';
  }
}

el('weather-check').onclick = () => check();
el('weather-use').onclick = () => check({id:choices.value,label:choices.selectedOptions[0].text});
city.oninput = () => {
  const hadWeather = Boolean(forecast);
  clearForecast();
  selected = null;
  note.textContent = '';
  if (hadWeather) renderLooks(plan);
};
el('weather-skip').onclick = () => {
  clearForecast();
  selected = null;
  note.textContent = 'Showing your fits without weather.';
  renderLooks(plan);
};
export function resetWeather() {
  clearForecast();
  selected = null;
  settingsReady = false;
  city.value = '';
  note.textContent = '';
  el('weather-controls').hidden = el('weather-profile').hidden = true;
}
