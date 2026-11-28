// Only use a forecast interval on today's date in the chosen city's time zone.
// Repeated wall-clock hours during a fall-back transition are ambiguous.
export function matchHours(plan, forecast, now = new Date()) {
  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: forecast.zone, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  });
  const today = clock.format(now).slice(0,10);
  return plan.map(part => {
    if (!part.time || !part.activity.trim()) return null;
    const target = today + ' ' + part.time;
    const matches = forecast.periods.filter(period => {
      const start = Date.parse(period.start);
      const end = Date.parse(period.end);
      // Convert the last instant of each interval independently for DST.
      return clock.format(start) <= target && target <= clock.format(end - 1);
    });
    return matches.length === 1 ? matches[0] : null;
  });
}

function outside(part) {
  if (part.setting === 'Outdoors') return true;
  return part.setting === 'Unspecified' && /\b(walk|walking|hike|hiking|outdoors?|outside)\b/i.test(part.activity);
}

export function layerAdvice(plan, hours) {
  const exposure = plan.map((part,i) => ({part, hour:hours[i]}))
    .filter(({part}) => part.activity.trim() && outside(part))
    .sort((a,b) => a.part.time.localeCompare(b.part.time));
  if (!exposure.length) return {need:false};
  const firstTime = plan.filter(p => p.activity.trim() && p.time).map(p => p.time).sort()[0];
  const risks = exposure.flatMap(({part,hour}) => {
    if (!hour) return [];
    const rain = hour.rain >= 40 || /\b(rain|showers|drizzle|thunderstorms?|snow|sleet)\b/i.test(hour.summary);
    const cold = Number.isFinite(hour.temp) && hour.temp < 55;
    const wind = Number.isFinite(hour.wind) && hour.wind >= 18;
    if (!rain && !cold && !wind) return [];
    const conditions = [];
    if (rain) conditions.push(hour.rain == null ? hour.summary : hour.rain + '% chance of precipitation');
    if (cold) conditions.push(hour.temp + '°F');
    if (wind) conditions.push('wind around ' + hour.wind + ' mph');
    const reason = conditions.join(', ');
    return [{part, rain, reason, later:part.time > firstTime}];
  });
  if (risks.length) return {need:true, ...risks[0], wetPeriod:risks.find(r=>r.rain)};
  if (exposure.some(({hour}) => !hour || hour.temp == null || hour.rain == null || hour.wind == null)) return null;
  return {need:false, mild:true};
}
