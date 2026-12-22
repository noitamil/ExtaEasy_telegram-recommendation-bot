// Telegram Mini App glue. The same build runs on the web, in Telegram and in the iOS app;
// this file only does something when Telegram's WebApp object is present.
const tg = () => window.Telegram?.WebApp;
export const inTelegram = () => !!tg()?.initData;

export function initTelegram() {
  const w = tg();
  if (!w || !w.initData) return;
  try {
    w.ready();
    w.expand();
    w.disableVerticalSwipes?.(); // otherwise scrolling a long screen can close the app
    w.setHeaderColor?.('#EEEAE6');
    w.setBackgroundColor?.('#EEEAE6');
    w.setBottomBarColor?.('#EEEAE6');
    document.documentElement.classList.add('tg');
  } catch { /* old Telegram clients */ }
}

/** Telegram's own haptics; returns false when not in Telegram. */
export function tgHaptic(style = 'medium') {
  const hf = tg()?.HapticFeedback;
  if (!hf || !tg().initData) return false;
  try { hf.impactOccurred(style); return true; } catch { return false; }
}

/** Share text inside Telegram (opens the chat picker). Returns false when not in Telegram. */
export function tgShare(text) {
  const w = tg();
  if (!w?.initData) return false;
  try { w.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(text)}`); return true; } catch { return false; }
}

/** The startapp parameter of a direct link (t.me/bot/app?startapp=XYZ), or '' outside Telegram. */
export function tgStartParam() {
  try {
    const w = tg();
    if (w?.initDataUnsafe?.start_param) return w.initDataUnsafe.start_param;
    const m = (location.hash + '&' + location.search).match(/tgWebAppStartParam=([^&]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  } catch { return ''; }
}
