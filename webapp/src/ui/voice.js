// Voice input. On iPhone: our own native plugin (EESpeech, Swift, in ios/App/App/AppDelegate.swift),
// Apple speech recognition, on-device when the language supports it. In a browser: Web Speech API if present.
// If neither exists, the mic button hides and the keyboard's own dictation still works.

const isNative = !!window.Capacitor?.isNativePlatform?.();
let EESpeech = null;
// Dynamic import keeps the no-build browser mode working (python -m http.server).
if (isNative) import('@capacitor/core').then((m) => { EESpeech = m.registerPlugin('EESpeech'); }).catch(() => {});
const WebSR = !isNative && (window.SpeechRecognition || window.webkitSpeechRecognition);

export const voiceSupported = () => !!(isNative || WebSR);

/**
 * Start listening. onText gets the full transcript so far; onEnd fires once when listening stops.
 * Returns a stop() function. Rejects with 'denied' | 'unavailable' | 'error'.
 * @param {{ onText: (t: string) => void, onEnd: () => void, language?: string }} cb
 */
export async function listen({ onText, onEnd, language = navigator.language || 'en-US' }) {
  if (isNative) {
    if (!EESpeech) throw new Error('unavailable');
    const subs = [];
    let ended = false;
    const finish = () => { if (ended) return; ended = true; subs.forEach((s) => s.remove()); onEnd(); };
    subs.push(await EESpeech.addListener('partial', (d) => onText(d.text || '')));
    subs.push(await EESpeech.addListener('ended', finish));
    try {
      await EESpeech.start({ language });
    } catch (e) {
      subs.forEach((s) => s.remove());
      const m = String(e?.message || e);
      throw new Error(/denied/.test(m) ? 'denied' : /unavailable/.test(m) ? 'unavailable' : 'error');
    }
    return () => { EESpeech.stop().catch(() => {}); };
  }
  if (WebSR) {
    const rec = new WebSR();
    rec.lang = language; rec.interimResults = true; rec.continuous = true;
    rec.onresult = (ev) => onText(Array.from(ev.results).map((r) => r[0].transcript).join(' '));
    rec.onerror = () => {};
    rec.onend = onEnd;
    rec.start();
    return () => rec.stop();
  }
  throw new Error('unavailable');
}
