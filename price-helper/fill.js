const CLUB = {
  C: ['Costco', id => 'https://www.costco.com/p/-/x/' + id, 'https://www.costco.com/CheckoutCartView'],
  S: ["Sam's Club", id => 'https://www.samsclub.com/ip/' + id, 'https://www.samsclub.com/cart'],
  B: ["BJ's", id => 'https://www.bjs.com/product/x/' + (id.length === 10 ? '300000000' + id : id), 'https://www.bjs.com/cart'],
};
const $ = i => document.getElementById(i), sleep = ms => new Promise(r => setTimeout(r, ms));
const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const link = (href, text) => el('a', { href, target: '_blank', textContent: text });
let items = [];
// Inside the shop page, the page has its own heading, and is told while items are being added.
if (parent !== window) document.body.classList.add('in');
const busy = b => { if (parent !== window) parent.postMessage({ vendFill: 1, busy: b }, '*'); };
function status(i, text, cls = '') { i.st.textContent = text; i.st.className = cls; }

async function one(tab, i) {
  const url = CLUB[i.s][1](i.id);
  await chrome.tabs.update(tab, { url });
  for (let n = 0; n < 15; n++) {
    await sleep(1000);
    let r, began = false;
    try {
      const target = { tabId: tab };
      const [{ result: here }] = await chrome.scripting.executeScript({ target, func: () => document.readyState !== 'loading' && location.href });
      if (!here || !here.includes(i.id)) continue; // still on the previous page
      await chrome.scripting.executeScript({ target, files: ['addtocart.js'] });
      began = true;
      r = (await chrome.scripting.executeScript({ target, func: (...a) => addToCart(...a), args: [i.s, i.id, i.qty] }))[0].result;
    } catch {
      await chrome.tabs.get(tab); // throws if the tab was closed
      if (began) return { added: 0 }; // it may have been added, so never retry
      continue;
    }
    return r && !r.stale ? r : { added: 0 };
  }
  return { added: 0, why: 'no button' };
}
async function club(s, list) {
  let tab;
  try {
    tab = (await chrome.tabs.create({ url: 'about:blank', active: false })).id;
    for (const i of list) {
      status(i, 'Adding…');
      const r = await one(tab, i);
      if (r.blocked) {
        for (const x of list.slice(list.indexOf(i))) status(x, 'Not added. The site wants to check you are a person: answer it in the open tab, then try again.', 'bad');
        return;
      }
      if (r.added >= i.qty) { status(i, `Added ${r.added}`, 'ok'); i.box.checked = false; }
      else { status(i, r.why ? 'Not added. No Add to Cart button showed; it may be out of stock, in-club only, or need a sign-in.' : r.added ? `Only ${r.added} of ${i.qty} added. Check the cart.` : 'Could not confirm. Check the cart before trying again.', 'bad'); i.box.checked = false; }
    }
    await chrome.tabs.remove(tab);
  } catch { for (const i of list) if (i.st.textContent === 'Adding…') status(i, 'The tab closed before this finished. Check the cart.', 'bad'); }
}
$('go').onclick = async () => {
  const todo = items.filter(i => i.box.checked);
  if (!todo.length) { $('msg').textContent = 'Check at least one item.'; return; }
  $('go').disabled = true; $('msg').textContent = 'Working. Keep the shop open. The clubs open in background tabs and close by themselves.'; busy(true);
  for (const i of items) i.box.disabled = true;
  await Promise.all(Object.keys(CLUB).map(s => { const l = todo.filter(i => i.s === s); return l.length ? club(s, l) : null; }));
  for (const i of items) i.box.disabled = false;
  busy(false); $('go').disabled = false; $('msg').textContent = 'Finished. Open each cart above to review it and check out.';
};
chrome.storage.session.get('items').then(d => {
  items = d.items || [];
  for (const s in CLUB) {
    const l = items.filter(i => i.s === s); if (!l.length) continue;
    $('list').append(el('h2', {}, el('span', { textContent: CLUB[s][0] }), link(CLUB[s][2], 'Open cart')));
    for (const i of l) {
      i.box = el('input', { type: 'checkbox', checked: true }); i.st = el('small');
      $('list').append(el('label', {}, i.box, i.img ? el('img', { src: i.img, alt: '', referrerPolicy: 'no-referrer' }) : el('i'), el('span', {}, el('b', { textContent: i.name }), el('small', { textContent: i.about || '' }), i.st), el('span', { className: 'n' }, `${i.qty} case${i.qty > 1 ? 's' : ''}`, link(CLUB[s][1](i.id), 'View'))));
    }
  }
});
