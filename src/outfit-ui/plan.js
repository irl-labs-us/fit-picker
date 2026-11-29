import { resetOutfitChoice } from './looks.mjs';
import { weatherForPlan, resetWeather } from './weather-ui.mjs';
const el = id => document.getElementById(id);
const periods = ['Morning','Afternoon','Evening'];
const sample = ['Walk to work', 'At the office', 'Walk to dinner'];
const settings = ['Unspecified', 'Indoors', 'Outdoors', 'Door-to-door ride'];
const times = ['08:00','13:00','18:00'];
const empty = () => periods.map((_,i)=>({activity:'',time:times[i],setting:settings[0]}));
let saved, draft, origin, savedOrigin, description, savedDescription;
function show(id){
  cancelVoice();
  document.querySelectorAll(".voice-help").forEach(note=>note.textContent="");
  for(const name of ['chat','editor','review']) el(name).hidden=name!==id;
  window.scrollTo(0,0);
}
function node(tag,value,cls){
  const n=document.createElement(tag);
  n.textContent=value;
  if(cls)n.className=cls;
  return n;
}

el('preset').onclick=()=>{
  draft=empty();
  draft.forEach((part,i)=>{part.activity=sample[i];part.setting=i===1?'Indoors':'Outdoors'});
  description='';origin='Example day'; edit();
};
el('chat').onsubmit=e=>{
  e.preventDefault();
  const field=el('answer');
  description=field.value.trim();
  if(!description){field.setCustomValidity('Describe at least one activity.');field.reportValidity();field.setCustomValidity('');return}
  draft=isSchedule(description)?splitDay(description):[occasion(description)];
  origin='Your description';
  edit();
};

function edit(){
  el('origin').textContent=origin+' · Adjust any activity, time or setting. Leave unused periods blank.';
  el('original').hidden=!description;
  el('original').open=false;
  el('verbatim').textContent=description || '';
  if(description)el('origin').textContent='Suggested split from your description. Check the activities and suggested times before continuing.';
  const single=draft.length===1;
  el('editTitle').textContent=single?'Review your occasion':'Review your plans';
  el('switch').textContent=single?'Split into parts of the day':'Keep as one occasion';
  if(single)el('origin').textContent='Add a time or setting if it matters for this outfit.';
  const fields=el('fields');fields.replaceChildren();
  draft.forEach((part,i)=>{
    const group=document.createElement('fieldset');
    group.append(node('legend',single?'Occasion':periods[i]));
    for(const [key,title,tag] of [['activity','Activity','textarea'],['time','Time','input'],['setting','Setting','select']]){
      const label=node('label',title), input=document.createElement(tag);
      if(key==='setting') for(const s of settings)input.add(new Option(s,s));
      if(key==='time'){input.type='time';input.required=!single}
      if(key==='activity'){input.maxLength=5000;input.rows=2}
      input.value=part[key];input.oninput=()=>{part[key]=input.value};
      if(key==='activity'){
        input.id='activity-'+i;
        label.htmlFor=input.id;
        group.append(label,input);
        addMic(input,single?'occasion':periods[i]+' activity');
      }else{label.append(input);group.append(label)}
    }
    fields.append(group);
  });
  show('editor');
}
el('change').onclick=()=>{draft=structuredCopy(saved);origin=savedOrigin;description=savedDescription;edit()};
function structuredCopy(data){return data.map(x=>({...x}))}
el('cancel').onclick=()=>show(saved?'review':'chat');
el('restart').onclick=()=>{resetOutfitChoice();resetWeather();saved=null;el('answer').value='';show('chat')};
el('editor').onsubmit=e=>{
  e.preventDefault();
  if(!draft.some(p=>p.activity.trim())){
    const first=el('fields').querySelector('textarea');
    first.setCustomValidity('Add at least one activity to see your fits.');first.reportValidity();
    first.setCustomValidity('');return;
  }
  saved=structuredCopy(draft);savedOrigin=origin;savedDescription=description;
  const single=saved.length===1;
  el('resultTitle').textContent=single?'Your occasion':'Your day';
  el('source').textContent='Plan source · '+origin;
  el('timeline').replaceChildren();
  saved.forEach((p,i)=>{
    if(!p.activity.trim())return;
    const row=node('div','','row'),aside=node('div',''),info=node('div','');
    aside.append(node('strong',single?'Occasion':periods[i]),node('small',p.time));
    info.append(node('strong',p.activity,'summary'),node('small',p.setting==='Unspecified'?'':p.setting));
    const weather = node('small','','period-weather');
    weather.dataset.index = i;
    info.append(weather);
    row.append(aside,info);el('timeline').append(row);
  });
  weatherForPlan(saved);
  show('review');
};

let cancelVoice = () => {};
function addMic(field, name) {
  const row = node('div', '', 'voice-row');
  const help = node('p', '', 'voice-help');
  help.setAttribute('role', 'status');
  const button = node('button', '', 'mic');
  button.type = 'button';
  const title = 'Dictate ' + name;
  button.setAttribute('aria-label', title);
  button.title = title;
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6"/></svg>';
  field.before(row);
  row.append(field, button);
  row.after(help);
  let current;
  button.onclick = () => {
    if (current) { current.stop(); return; }
    cancelVoice();
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const hint = 'Tap the microphone at the bottom right of your iPhone keyboard, then speak.';
    if (!window.isSecureContext || !Recognition) {
      help.textContent = hint;
      field.focus();
      return;
    }
    const session = new Recognition();
    const original = field.value;
    const start = field.selectionStart, end = field.selectionEnd;
    function finish() {
      current = null;
      field.readOnly = false;
      button.setAttribute('aria-label', title);
      button.setAttribute('aria-pressed', 'false');
      cancelVoice = () => {};
    }
    current = session;
    cancelVoice = () => { finish(); session.abort(); };
    field.readOnly = true;
    button.setAttribute('aria-label','Stop dictation');
    button.setAttribute('aria-pressed','true');
    session.lang = document.documentElement.lang;
    help.textContent = 'Starting microphone…';
    session.onstart = () => { if(current===session) help.textContent='Listening…'; };
    session.onresult = event => {
      if(current!==session)return;
      const spoken = event.results[0][0].transcript.trim();
      const before = original.slice(0,start), after = original.slice(end);
      const insertion = (/\S$/.test(before)?' ':'') + spoken + (/^\S/.test(after)?' ':'');
      if(original.length-(end-start)+insertion.length>field.maxLength){
        help.textContent='The activity is full. Shorten it and try again.';return;
      }
      field.value=before+insertion+after;
      field.setSelectionRange(start+insertion.length,start+insertion.length);
      field.dispatchEvent(new Event('input',{bubbles:true}));
      help.textContent='Dictation added.';
    };
    session.onerror = () => { if(current===session){finish();help.textContent=hint;field.focus();} };
    session.onend = () => { if(current===session){finish();if(help.textContent==='Listening…')help.textContent='Dictation ended.';} };
    try { session.start(); } catch { finish(); help.textContent=hint;field.focus(); }
  };
}
addMic(el('answer'),'your answer');
window.addEventListener('pagehide',()=>cancelVoice());

function splitDay(text) {
  const schedule = empty();
  // Keep clock abbreviations together when splitting dictated sentences.
  const normalized = text.replace(/\b([ap])\.m\./gi,'$1m');
  const parts = normalized.replace(/\b(?:followed by|after that)\b/gi,"then").split(/(?:[;\n]+|[.!?]+\s+|,\s*(?!\s*(?:then|and)\b)|\s*,?\s*\b(?:and then|then)\b\s*|\s+and\s+(?=(?:in the |this |tonight|after |at |I\b|we\b|dinner|lunch|breakfast)))/i)
    .map(part=>part.trim()).filter(Boolean);
  // A spoken lead-in such as "in the morning, ..." belongs with its activity.
  const chunks=[];
  let prefix='';
  for(const part of parts){
    if(/^(?:(?:and )?(?:in the |this |after |before |at )?(?:morning|afternoon|evening|night|tonight|noon|breakfast|lunch|dinner|\d{1,2}(?::\d{2})?\s*(?:am|pm)))$/i.test(part)){
      prefix+=part+', ';
    }else{chunks.push(prefix+part);prefix='';}
  }
  if(prefix)chunks.push(prefix.slice(0,-2));
  const entries=chunks.map(activity=>{
    const clock=activity.match(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])m\b/i);
    const full=activity.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    let hour,minute='00';
    if(clock){hour=Number(clock[1])%12+(clock[3].toLowerCase()==='p'?12:0);minute=clock[2]||'00'}
    else if(full){hour=Number(full[1]);minute=full[2]}
    let slot;
    if(hour!==undefined)slot=hour<12?0:hour<17?1:2;
    else if(/\b(evening|tonight|night|dinner|supper|after work)\b/i.test(activity))slot=2;
    else if(/\b(afternoon|lunch|midday|noon)\b/i.test(activity))slot=1;
    else if(/\b(morning|breakfast|sunrise)\b/i.test(activity))slot=0;
    return {activity,slot,time:hour===undefined?null:String(hour).padStart(2,'0')+':'+minute};
  });
  const timed=new Set();
  entries.forEach((entry,i)=>{
    const slot=entry.slot ?? Math.round(i*2/Math.max(1,entries.length-1));
    const block=schedule[slot];
    block.activity+=(block.activity?' · ':'')+entry.activity;
    if(entry.time&&!timed.has(slot)){block.time=entry.time;timed.add(slot)}
  });
  return schedule;
}

function isSchedule(text) {
  if (/\b(?:whole day|all.day itinerary|several stops|multiple activities)\b/i.test(text)) return true;
  const cues=[
    /\b(morning|breakfast|sunrise)\b/i,
    /\b(afternoon|lunch|noon)\b/i,
    /\b(evening|tonight|dinner|supper)\b/i
  ];
  const groups=cues.filter(cue=>cue.test(text)).length;
  const sequence=/\bthen\b|\bfollowed by\b|\bafter that\b/i.test(text);
  const clockCount=(text.match(/\b\d{1,2}(?::\d{2})?\s*[ap]\.?m\b/gi)||[]).length;
  const stops=text.split(/,|;|\band\b/i).filter(clause=>/\b(work|commute|gym|yoga|school|meeting|office|brunch|breakfast|lunch|dinner|concert|party)\b/i.test(clause));
  return sequence || stops.length>1 || ((groups>1 || clockCount>1) && /[,;.\n]|\band\b/i.test(text));
}
function occasion(activity) {
  const timeMention=/\b(?:\d{1,2}\s*[ap]\.?m\b|\d{1,2}:\d{2})/i.test(activity);
  const timed=timeMention && splitDay(activity).find(part=>part.activity && /\d/.test(part.activity));
  return {activity,time:timed?timed.time:'',setting:'Unspecified'};
}
el('switch').onclick=()=>{
  if(draft.length===1){
    const event=draft[0];
    draft=splitDay(event.activity);
    const first=draft.find(part=>part.activity);
    if(first){first.setting=event.setting;if(event.time)first.time=event.time;}
  }else{
    const parts=draft.filter(part=>part.activity.trim());
    const event=occasion(parts.map(part=>part.activity).join('; '));
    if(parts.length===1)Object.assign(event,parts[0]);
    draft=[event];
  }
  edit();
};

// A restored tab must recheck the active account before displaying its closet.
window.addEventListener('pageshow', event => {
  if (event.persisted) window.location.reload();
});
