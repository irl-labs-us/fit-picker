export const fits = ['Relaxed', 'Tailored', 'Close-fitting'];
export const colors = ['Earth tones', 'Brights', 'Neutrals'];
export const dimensions = [['height','Height'], ['bust','Bust / chest'], ['waist','Waist'], ['hips','Hips'], ['inseam','Inseam']];

export function parseProfile(form) {
  const get = key => (form.get(key) ?? '').trim();
  const data = Object.fromEntries(['fit','color','location','brands','notes','unit'].map(key=>[key,get(key)]));
  if (![...fits,''].includes(data.fit) || ![...colors,''].includes(data.color) || !['in','cm'].includes(data.unit)) return null;
  data.locationMode = form.get('locationMode') ?? (data.location ? 'city' : 'off');
  if (!['off','city','device'].includes(data.locationMode)) return null;
  if (data.locationMode !== 'city') data.location = '';
  if (data.locationMode === 'city' && !data.location) return null;
  if (data.location.length>120 || data.brands.length>600 || data.notes.length>600) return null;
  for (const [key] of dimensions) {
    const value=get(key);
    if (value && (!/^\d{1,3}(\.\d{1,2})?$/.test(value) || Number(value)<=0)) return null;
    data[key]=value;
  }
  return data;
}
