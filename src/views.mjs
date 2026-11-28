import { fits, colors, dimensions } from './shared/profile.mjs';
export function esc(v=''){return String(v).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
export function page(title, content, account){
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Fits</title><link rel="stylesheet" href="/style.css"></head><body><main><header><span class="logo">Fits</span><span>${account ? `Signed in · ${esc(account)}`:'Private pilot'}</span></header>${content}</main></body></html>`;
}
function choices(title,name,options,value){
 return `<fieldset><legend>${title}</legend><div class="choices">${['',...options].map(v=>`<label><input type="radio" name="${name}" value="${esc(v)}" ${(value||'')===v?'checked':''}><span>${esc(v||'No preference')}</span></label>`).join('')}</div></fieldset>`;
}
export function login(error='', destination='/profile'){
  return page('Sign in', `<h1>Sign in</h1><form method="post" action="${destination === '/closet/outfits' ? '/login?next=outfits' : destination === '/closet' ? '/login?next=closet' : '/login'}"><label>Email<input name="email" type="email" required autocomplete="username"></label><label>Password<input name="password" type="password" required autocomplete="current-password"></label>${error ? `<p role="alert">${esc(error)}</p>` : ''}<button class="primary">Sign in</button></form>`);
}
export function profile(s,row,message='',error=false,cityError=false){
 const d=JSON.parse(row.data);
 const hidden=`<input type="hidden" name="csrf" value="${esc(s.csrf)}">`;
 return page('Your profile',`<nav aria-label="Account"><a href="/closet">My closet</a></nav><h1>Your profile</h1><p>Start with what matters to you. Every detail is optional.</p><form method="post" action="/profile">${hidden}<input type="hidden" name="version" value="${esc(row.version)}">
 ${choices('Favorite fit','fit',fits,d.fit)}${choices('Favorite colors','color',colors,d.color)}
 <details><summary>Fit notes</summary><label>What makes a piece comfortable for you?<textarea maxlength="600" name="notes" aria-describedby="fit-example">${esc(d.notes)}</textarea></label>
 <p id="fit-example">For example, “I like room through the shoulders so I can layer a sweater underneath.”</p></details>
 <details><summary>Sizes &amp; measurements</summary><p>Optional. Saved privately in your Fits account.</p><label>Brand sizes<textarea name="brands" maxlength="600" placeholder="One brand and size per line">${esc(d.brands)}</textarea></label><label>Measurement unit<select name="unit"><option value="in">Inches</option><option value="cm" ${d.unit==='cm'?'selected':''}>Centimeters</option></select></label><div class="grid">${dimensions.map(([key,label])=>`<label>${label}<input name="${key}" type="number" step="0.01" min="0.01" max="999.99" value="${esc(d[key])}"></label>`).join('')}</div></details>
 <details class="weather" ${cityError?'open':''}><summary>Weather location</summary>
 <label>Location for weather<select name="locationMode">
 <option value="off">Leave unset</option>
 <option value="city" ${(d.locationMode ?? (d.location ? 'city' : 'off'))==='city'?'selected':''}>Use a city or area</option>
 <option value="device" ${d.locationMode==='device'?'selected':''}>Ask for device location when checking weather</option>
 </select></label>
 <label class="city">City or area<input name="location" ${cityError?'autofocus aria-invalid="true" aria-describedby="city-error"':''} maxlength="120" value="${esc(d.location)}" placeholder="e.g. Chicago, IL"></label>
 ${cityError?'<p id="city-error" role="alert">Enter a city or area, or choose Leave unset.</p>':''}
 <p class="device-hint">For this pilot, choose a city when checking an outfit. Your device location stays private.</p></details>
 <button class="primary">Save profile</button>${message?`<p role="${error?'alert':'status'}">${esc(message)}</p>`:''}</form><footer><form method="post" action="/logout">${hidden}<button class="link">Sign out</button></form></footer>`,s.name);
}
