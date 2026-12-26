// Saves shared.json in the website's GitHub repository. The key never leaves this extension except to api.github.com.
const API = 'https://api.github.com/repos/';
export async function call(site, path, opt = {}) {
  let r;
  try {
    r = await fetch(API + site.repo + path, { ...opt, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + site.token, 'X-GitHub-Api-Version': '2022-11-28', ...opt.headers } });
  } catch { throw Error('GitHub could not be reached. Check your internet connection and try again.'); }
  if (r.status === 401) throw Error('The GitHub key has expired or is wrong. Make a new one in the helper settings.');
  if (r.status === 403) throw Error('The GitHub key is not allowed to change this website. It needs "Contents: Read and write".');
  if (r.status === 404) throw Error('GitHub could not find that repository or file with this key.');
  return r;
}
// The shop this helper works with straight away, without any setup. It comes from manifest.json.
export const SHOP = chrome.runtime.getManifest().content_scripts[0].matches[0].slice(0, -1);
// Lets the helper talk to another shop's page too, and only that page.
export async function attach(site) {
  const u = new URL(site.url);
  await chrome.scripting.unregisterContentScripts({ ids: ['shop'] }).catch(() => {});
  if ((u.origin + u.pathname).startsWith(SHOP)) return; // already covered
  await chrome.scripting.registerContentScripts([{ id: 'shop', matches: [u.protocol + '//' + u.hostname + u.pathname + '*'], js: ['bridge.js'], runAt: 'document_idle' }]);
}
const okPrice = v => Array.isArray(v) && +v[0] > 0 && +v[1] >= 0 && +v[1] < +v[0] && /^\d{4}-\d\d-\d\d$/.test(v[2]);
const clubPic = /^https:\/\/(gdx-assets\.costco\.com|i5\.samsclubimages\.com|bjs\.scene7\.com)\/[^\s"'<>]+$/;
const jpg = u => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u) && u.length < 90000;

// Applies one change to the saved data. Anything that does not look right is refused.
export function apply(d, c) {
  d = { at: 0, ...d, prices: { ...d.prices }, items: [...(d.items || [])], gone: [...(d.gone || [])], pics: { ...d.pics }, imgs: { ...d.imgs }, more: { ...d.more } };
  if (c.prices) for (const [k, v] of Object.entries(c.prices)) if (/^[CSB]:[\w-]{1,40}$/.test(k) && okPrice(v)) d.prices[k] = [+v[0], +v[1], v[2]];
  if (c.imgs) for (const [k, u] of Object.entries(c.imgs)) if (/^[CSB]:[\w-]{1,40}$/.test(k) && clubPic.test(u)) d.imgs[k] = u;
  if (c.items) for (const p of c.items) if (/^a-[CSB]\d{5,12}$/.test(p.id) && !d.gone.includes(p.id) && !d.items.some(x => x.id === p.id)) d.items.push(p);
  if (c.more) for (const [id, list] of Object.entries(c.more)) d.more[id] = [...(d.more[id] || []).filter(o => !list.some(n => n.s === o.s && n.id === o.id)), ...list];
  if (c.auto) { // products this helper added are dropped once no club has shown them for four months
    const cut = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
    d.items = d.items.filter(p => !p.auto || [...p.offers, ...(d.more[p.id] || [])].some(o => (d.prices[o.s + ':' + o.id]?.[2] || o.ck) > cut));
  }
  if (c.add) {
    const p = c.add;
    if (typeof p.id !== 'string' || !p.name || !p.offers?.length || (p.pic && !jpg(p.pic))) throw Error('That item is missing something, so it was not saved.');
    const { custom, ...item } = p;
    d.items = d.items.filter(x => x.id !== p.id).concat(item); d.gone = d.gone.filter(i => i !== p.id);
  }
  if (typeof c.gone === 'string') d.gone = [...new Set([...d.gone, c.gone])];
  if (typeof c.back === 'string') d.gone = d.gone.filter(i => i !== c.back);
  if (Array.isArray(c.pic)) { if (!c.pic[1]) delete d.pics[c.pic[0]]; else if (jpg(c.pic[1])) d.pics[c.pic[0]] = c.pic[1]; else throw Error('That picture is too large.'); }
  d.at = Date.now();
  return d;
}
const enc = s => { const b = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < b.length; i += 8192) o += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(o); };
// Reads a file from the repository, always the newest copy.
export async function load(file) {
  const { site } = await chrome.storage.local.get('site');
  if (!site?.token) throw Error('The price helper is not connected to this website yet. Right-click its icon in Chrome and choose Options.');
  return (await call(site, '/contents/' + file, { headers: { Accept: 'application/vnd.github.raw+json' } })).json();
}
let queue = Promise.resolve();
// One save at a time. If someone else saved in between, GitHub answers 409 and the change is applied to their version.
export function save(change) { const p = queue.then(() => write(change)); queue = p.catch(() => {}); return p; }
async function write(change) {
  const { site } = await chrome.storage.local.get('site');
  if (!site?.token) throw Error('The price helper is not connected to this website yet. Right-click its icon in Chrome and choose Options.');
  for (let n = 0; n < 3; n++) {
    const { sha } = await (await call(site, '/contents/shared.json')).json();
    const old = await (await call(site, '/git/blobs/' + sha, { headers: { Accept: 'application/vnd.github.raw+json' } })).json();
    const next = apply(old, change);
    const r = await call(site, '/contents/shared.json', { method: 'PUT', body: JSON.stringify({ message: change.prices ? 'Refresh prices' + (change.items?.length ? ' and add ' + change.items.length + ' new' : '') : 'Update the shop list', content: enc(JSON.stringify(next) + '\n'), sha }) });
    if (r.ok) return next;
    if (r.status !== 409) throw Error('GitHub did not accept the change (error ' + r.status + '). Try again in a minute.');
  }
  throw Error('Someone else was saving at the same time. Try again.');
}
