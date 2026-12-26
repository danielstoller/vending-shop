// Works out what a finished check means for the website: new prices, photos, new products and extra stores.
import { save, load } from './github.js';
import { read, compare } from './newitems.js';
const LINK = { C: i => 'https://www.costco.com/p/-/x/' + i, S: i => 'https://www.samsclub.com/ip/' + i, B: i => 'https://www.bjs.com/product/x/' + (i.length === 10 ? '300000000' + i : i) };
const key = o => o.s + ':' + o.id;
export const day = (t = Date.now()) => { const d = new Date(t); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };

export async function everything() {
  const [list, shared] = await Promise.all([load('products.json'), load('shared.json')]);
  const all = JSON.parse(JSON.stringify([...list, ...(shared.items || [])]));
  for (const p of all) p.offers.push(...(shared.more?.[p.id] || []));
  return { all, shared };
}
export function plan({ all, shared }, { prices, imgs, titles }, now = Date.now()) {
  const ck = day(now), gone = new Set(shared.gone || []), known = new Map(), c = { auto: true, prices: {}, imgs: {}, items: [], more: {} };
  for (const p of all) for (const o of p.offers) known.set(key(o), [p, o]);
  const last = o => shared.prices?.[key(o)] || [o.reg, o.off, o.ck];
  let moved = 0, odd = 0;
  for (const [k, [reg, off]] of Object.entries(prices)) {
    if (!known.has(k)) continue;
    const [p, o] = known.get(k), was = last(o);
    if (gone.has(p.id)) continue;
    if (imgs[k]) c.imgs[k] = imgs[k];
    if (!(reg > 0 && off >= 0 && off < reg)) continue;
    if (reg / was[0] < 0.4 || reg / was[0] > 2.5) { odd++; continue; }
    if (was[0] !== reg || was[1] !== off) moved++;
    c.prices[k] = [reg, off, ck];
  }
  const brands = [...new Set(all.map(p => p.brand).filter(Boolean))], pool = [...all];
  let room = Math.min(60, 600 - (shared.items || []).length);
  for (const [k, title] of Object.entries(titles)) {
    if (known.has(k) || !prices[k]) continue;
    const [reg, off] = prices[k], r = read(title, reg, brands);
    if (!r || !(off >= 0 && off < reg)) continue;
    const s = k[0], id = k.slice(2), offer = { s, id, reg, off, ct: r.ct, url: LINK[s](id), ck };
    const near = pool.map(p => [compare(r, p), p]).filter(x => x[0]), same = near.find(x => x[0] === 'same')?.[1];
    // A listing the club still sells under its old number, with the same count and price, is a repeat.
    const repeat = near.some(([, p]) => p.offers.some(o => o.s === s && o.ct === r.ct && Math.abs(last(o)[0] - reg) < 0.02));
    if (same && gone.has(same.id) || repeat) continue;
    if (same) {
      if (same.offers.some(o => o.s === s && prices[key(o)])) continue; // that store already has a live listing for it
      (c.more[same.id] ||= []).push(offer); same.offers.push(offer);
    } else {
      if (room-- <= 0) continue;
      const { ct, ...item } = r, p = { id: 'a-' + s + id, ...item, color: '#7a5a3a', auto: true, offers: [offer] };
      if (gone.has(p.id)) continue;
      c.items.push(p); pool.push(p);
    }
    known.set(k, [same || pool.at(-1), offer]);
    if (imgs[k]) c.imgs[k] = imgs[k];
  }
  return { change: c, moved, odd, seen: Object.keys(c.prices).length, added: c.items.map(p => p.name) };
}
export async function publish(found) {
  const r = plan(await everything(), found);
  if (!r.seen) return { ...r, change: undefined, err: 'No listed products were found, so nothing was changed.' };
  const shared = await save(r.change);
  return { ok: true, shared, moved: r.moved, odd: r.odd, seen: r.seen, added: r.added };
}
