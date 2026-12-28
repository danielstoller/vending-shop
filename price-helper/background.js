import { save, attach, SHOP } from './github.js';
import { everything, publish } from './sync.js';
const TERMS = ['chips variety pack', 'full size candy bars', 'cookies snack packs', 'snack cakes', 'muffins', 'pastries', 'crackers snack packs', 'granola bars',
  'nuts snack packs', 'soda cans', 'energy drinks', 'sports drinks', 'iced tea bottles'];
const CLUB = {
  C: { url: t => 'https://www.costco.com/s?keyword=' + encodeURIComponent(t), terms: TERMS },
  S: { url: t => 'https://www.samsclub.com/s/' + encodeURIComponent(t), terms: TERMS },
  B: { url: t => 'https://www.bjs.com/search/' + encodeURIComponent(t), terms: TERMS.map(t => t.replace('full size candy', 'candy')) },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ports = new Set();
const tell = m => { for (const p of ports) try { p.postMessage(m); } catch { ports.delete(p); } };
let run = null;

// Only links to the clubs' own photos are passed on.
const ID = /^[CSB]:\d{5,12}$/;
const IMG = /^https:\/\/(gdx-assets\.costco\.com|i5\.samsclubimages\.com|bjs\.scene7\.com)\/[^\s"'<>]+$/;
const flat = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '');
// Waits for a search page to fill in, then reads it. Gives up on one page after ms.
async function read(tab, term, ms) {
  let last = -1, r = null;
  for (const end = Date.now() + ms; Date.now() < end && !run.stop;) {
    await sleep(1200);
    await chrome.tabs.get(tab); // throws if the tab was closed
    try { r = (await chrome.scripting.executeScript({ target: { tabId: tab }, files: ['extract.js'] }))[0].result; } catch { continue; }
    let h = r.href; try { h = decodeURIComponent(h); } catch {}
    if (r.blocked) return r;
    if (!flat(h).includes(flat(term))) { r = null; continue; } // still showing the previous search
    if (r.rows.length && r.rows.length === last) return r;
    last = r.rows.length;
  }
  return r;
}
// Reads the general searches first, then searches by name for each listed product that has not turned up.
async function club(s, prices, imgs, titles) {
  const { url, terms } = CLUB[s];
  let tab, found = 0, done = 0;
  const left = () => [...new Set(run.names.filter(([k]) => k[0] === s && !prices[k]).map(([, n]) => n))];
  const tried = new Set(), next = () => done < terms.length ? terms[done] : left().find(n => !tried.has(n));
  try {
    for (let term; !run.stop && (term = next());) {
      tried.add(term);
      tell({ type: 'progress', club: s, done, of: done < terms.length ? terms.length + left().length : done + left().filter(n => !tried.has(n)).length + 1 });
      if (tab) await chrome.tabs.update(tab, { url: url(term) });
      else { tab = (await chrome.tabs.create({ url: url(term), active: false })).id; run.tabs.push(tab); await chrome.storage.session.set({ tabs: run.tabs }); }
      const r = await read(tab, term, done < terms.length ? 25000 : 12000);
      if (r?.blocked) { // never answered by the helper; the tab stays open only if a person is there to see it
        if (run.auto) await chrome.tabs.remove(tab);
        return 'check';
      }
      for (const [id, reg, off, img, title] of r?.rows || []) {
        const key = s + ':' + id;
        prices[key] = [reg, off]; found++;
        if (IMG.test(img)) imgs[key] = img;
        if (title) titles[key] = title;
      }
      done++;
      if (done === terms.length && !found) break; // the site is down or has changed, so do not keep trying
    }
    tell({ type: 'progress', club: s, done, of: done });
    await chrome.tabs.remove(tab);
    return run.stop ? 'stopped' : found ? 'ok' : 'empty';
  } catch { return 'closed'; }
}
async function go(which = Object.keys(CLUB)) {
  run.tabs = [];
  // If the computer went to sleep during an earlier check, close the tabs it left behind.
  const { tabs = [] } = await chrome.storage.session.get('tabs');
  for (const t of tabs) await chrome.tabs.remove(t).catch(() => {});
  const prices = {}, imgs = {}, titles = {}, clubs = {}, { site } = await chrome.storage.local.get('site');
  // The website's own list decides which products to look for by name.
  if (site?.token) try { const { all, shared } = await everything(), gone = new Set(shared.gone || []); run.names = all.filter(p => !gone.has(p.id)).flatMap(p => p.offers.map(o => [o.s + ':' + o.id, p.name])).filter(([k]) => ID.test(k)); } catch {}
  await Promise.all(which.map(async s => { clubs[s] = await club(s, prices, imgs, titles); }));
  let sent;
  if (site?.token && Object.keys(prices).length) try { sent = await publish({ prices, imgs, titles }); } catch (e) { sent = { err: e.message }; }
  const last = { at: Date.now(), prices, imgs, clubs }, { log = {} } = await chrome.storage.local.get('log');
  for (const s of which) log[s] = { tried: Date.now(), ok: clubs[s] === 'ok' && sent?.ok ? Date.now() : log[s]?.ok || 0 };
  log.err = sent?.err || '';
  run = null;
  await chrome.storage.session.remove('tabs');
  await chrome.storage.local.set({ log, ...(Object.keys(prices).length && { last }) });
  await flag();
  tell({ type: 'done', ...last, sent });
}
// Checks each club once a week while Chrome is open. A club that could not be read is tried again two days later.
const DAY = 864e5;
async function due() {
  if (run) return;
  const { site, log = {} } = await chrome.storage.local.get(['site', 'log']);
  if (!site?.token || site.auto === false || !(await chrome.windows.getAll({ windowTypes: ['normal'] })).length) return;
  const which = Object.keys(CLUB).filter(s => Date.now() - (log[s]?.ok || 0) > 7 * DAY && Date.now() - (log[s]?.tried || 0) > 2 * DAY);
  if (which.length && !run) { run = { stop: false, auto: true, names: [] }; go(which); }
}
// A small "!" on the icon after a month without a good check, so nobody has to remember to look.
async function flag() {
  const { site, log = {} } = await chrome.storage.local.get(['site', 'log']);
  const old = site?.token ? Object.keys(CLUB).filter(s => log[s] && Date.now() - Math.max(log[s].ok, site.since || 0) > 30 * DAY) : [];
  await chrome.action.setBadgeText({ text: old.length ? '!' : '' });
  await chrome.action.setTitle({ title: old.length ? 'No new prices for a month. ' + (log.err || 'Open the shop and press Refresh prices to see why.') : 'Vending shop price helper' });
}
chrome.alarms.get('check').then(a => a || chrome.alarms.create('check', { delayInMinutes: 1, periodInMinutes: 180 }));
chrome.alarms.onAlarm.addListener(async () => { await flag(); await due(); });
// Only the website this computer's key belongs to may change anything. Every other page can just fill carts.
async function owns(p) {
  const { site } = await chrome.storage.local.get('site');
  return !!(site?.repo && site.token && site.url && (p.sender?.url || '').toLowerCase().startsWith(site.url.toLowerCase()));
}
chrome.runtime.onConnect.addListener(p => {
  ports.add(p);
  p.onDisconnect.addListener(() => ports.delete(p));
  p.onMessage.addListener(async m => {
    if (m.type === 'hello') {
      const { last } = await chrome.storage.local.get('last');
      p.postMessage({ type: 'ready', linked: await owns(p), running: !!run, last });
    } else if (m.type === 'start' && !run) {
      run = { stop: false, names: (Array.isArray(m.names) ? m.names : []).filter(x => /^[CSB]:\d{5,12}$/.test(x?.[0])).slice(0, 2000).map(([k, n]) => [k, String(n).slice(0, 80)]) }; // set before waiting so a second press cannot start another run
      go();
    } else if (m.type === 'cart') {
      const items = (Array.isArray(m.items) ? m.items : []).slice(0, 100)
        .filter(i => /^[CSB]$/.test(i?.s) && /^\d{5,12}$/.test(i.id) && i.qty > 0)
        .map(i => ({ s: i.s, id: i.id, qty: Math.min(50, Math.floor(i.qty)), name: String(i.name).slice(0, 100), about: String(i.about || '').slice(0, 80), img: /^https:\/\/[^\s"'<>]+$/.test(i.img) ? i.img : '' }));
      if (!items.length) return;
      await chrome.storage.session.set({ items }); // nothing is added until the person confirms in fill.html
      // Shown inside the shop page. It is still the helper's own page, so the website cannot press its button.
      if (m.inpage && /^https:\/\/[^/]+\.github\.io\//.test(p.sender?.url || '')) p.postMessage({ type: 'confirm', url: chrome.runtime.getURL('fill.html') });
      else chrome.tabs.create({ url: 'fill.html', windowId: p.sender?.tab?.windowId });
    }
    else if (m.type === 'save') {
      let v; try { if (!await owns(p)) throw Error('This computer has no key for this shop.'); v = { ok: true, shared: await save(m.change) }; } catch (e) { v = { err: e.message }; }
      p.postMessage({ type: 'saved', n: m.n, ...v });
    }
    else if (m.type === 'stop' && run) run.stop = true;
  });
});
// The icon opens the shop. Settings are under Options.
chrome.action.onClicked.addListener(async () => {
  const { site } = await chrome.storage.local.get('site');
  chrome.tabs.create({ url: site?.url || SHOP });
});
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  const { site } = await chrome.storage.local.get('site');
  if (site?.url) attach(site); // Chrome drops the connection when the helper is updated
  else if (reason === 'install') chrome.tabs.create({ url: SHOP }); // nothing to set up, so go straight to the shop
});
