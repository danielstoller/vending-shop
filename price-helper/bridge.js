// Passes messages between the shop page and the helper. It never sees anything else on the page.
let port = null;
const toPage = m => window.postMessage({ vendHelper: 1, ...m }, '*');
function connect() {
  if (port) return port;
  port = chrome.runtime.connect({ name: 'shop' });
  port.onMessage.addListener(toPage);
  port.onDisconnect.addListener(() => { port = null; });
  return port;
}
function onMessage(e) {
  if (e.source !== window || !e.data || e.data.vendShop !== 1) return;
  try {
    const { type, names, items, n, change, inpage } = e.data;
    if (['hello', 'start', 'stop', 'cart', 'save'].includes(type)) connect().postMessage({ type, names, items, n, change, inpage });
  } catch { port = null; } // the helper was reloaded; the page needs a reload too
}
window.addEventListener('message', onMessage);
