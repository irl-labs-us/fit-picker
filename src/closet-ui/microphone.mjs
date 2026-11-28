export function setupMicrophone({ button, status, description, getTarget = () => description, replaceName = false, onListening }) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const label = button.querySelector('span');
  if (!Recognition) {
    status.textContent = 'Voice input is unavailable in this browser. You can still type a description below.';
    return () => {};
  }
  let active;
  let field;
  let idleLabel;
  button.disabled = false;
  function finish(session, message) {
    if (active !== session) return;
    active = undefined;
    label.textContent = idleLabel;
    button.disabled = false;
    button.setAttribute('aria-pressed', 'false');
    field.readOnly = false;
    status.textContent = message;
    onListening(false);
  }
  function cancel() {
    if (!active) return;
    const session = active;
    finish(session, '');
    session.abort();
  }
  button.addEventListener('click', () => {
    if (active) {
      button.disabled = true;
      label.textContent = 'Finishing…';
      active.stop();
      return;
    }
    const session = new Recognition();
    field = getTarget();
    if (!field) return;
    idleLabel = label.textContent;
    const previous = replaceName ? '' : field.value.trim();
    let heard = '';
    session.lang = document.documentElement.lang || 'en';
    session.continuous = true;
    session.interimResults = true;
    active = session;
    field.readOnly = true;
    onListening(true);
    label.textContent = 'Stop dictation';
    button.setAttribute('aria-pressed', 'true');
    status.textContent = 'Starting microphone…';
    session.onstart = () => {
      if (active === session) status.textContent = replaceName ? 'Listening… Describe this piece.' : 'Listening… Say “next” between pieces.';
    };
    session.onresult = event => {
      if (active !== session) return;
      const results = Array.from(event.results);
      const transcript = result => result[0].transcript.trim();
      heard = results.filter(result => result.isFinal).map(transcript).join(' ').trim();
      if (heard) {
        const combined = [previous, heard].filter(Boolean).join(', ');
        if (combined.length > field.maxLength) {
          finish(session, 'Description is full. Shorten it before adding more.');
          session.abort();
          return;
        }
        field.value = combined;
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
      status.textContent = results.map(transcript).join(' ') || 'Listening…';
    };
    session.onerror = event => {
      const errors = {
        'not-allowed': 'Microphone access was denied. Allow it in your browser settings to try again.',
        'service-not-allowed': 'Speech recognition is unavailable in this browser.',
        'audio-capture': 'Microphone unavailable. Check your microphone and try again.',
        'no-speech': 'No speech detected. Tap the microphone to try again.',
        network: 'Speech recognition lost its connection. Tap the microphone to try again.'
      };
      finish(session, errors[event.error] || 'Dictation stopped. Tap the microphone to try again.');
    };
    session.onend = () => finish(session, heard ? 'Description added.' : 'No speech detected. Tap the microphone to try again.');
    try {
      session.start();
    } catch {
      finish(session, 'Microphone unavailable. Check your browser permissions and try again.');
    }
  });
  window.addEventListener('pagehide', cancel);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); });
  return cancel;
}
