// Runs inside a product page. Sets the quantity, presses Add to Cart, and reads back what the site says it added.
async function addToCart(s, id, qty) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const shown = b => b && b.offsetParent !== null && !b.disabled;
  const $$ = q => [...document.querySelectorAll(q)], aria = b => b.getAttribute('aria-label') || '';
  const until = async (f, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(400)) { const v = f(); if (v) return v; } return null; };
  const text = () => document.body.innerText || '';
  if (!location.href.includes(id)) return { stale: true };
  let name = '';
  const site = {
    C: { add: () => $$('[data-testid^="Button_addToCartDrawer"]').find(shown), plus: () => $$('[data-testid^="qty-increase-addToCart"]').find(shown),
      got: () => { for (const d of $$('[role=dialog]')) if (/Added to Cart/i.test(d.innerText)) return +(d.innerText.match(/Qty:\s*(\d+)/) || [0, 0])[1]; return 0; } },
    B: { add: () => $$('button').find(b => /^add to cart$/i.test(b.innerText.trim()) && shown(b)), plus: () => $$('.increase-button').find(shown),
      got: () => +(text().match(/(\d+)\s+Added to Cart/i) || [0, 0])[1] },
    S: { add: () => (name ||= (document.querySelector('h1')?.innerText || '').trim()) && $$('[data-automation-id="atc"]').find(b => shown(b) && aria(b).replace(/^Add( to Cart)? - /i, '').trim() === name),
      plus: () => name && $$('button').find(b => shown(b) && aria(b).startsWith('Increase quantity ' + name)) },
  }[s];
  if (!await until(() => site.add() || (s === 'S' && site.plus()), 20000))
    return { added: 0, why: 'no button', blocked: /press (?:&|and) hold|robot or human|verify (?:that )?you|access denied/i.test(document.title + text().slice(0, 3000)) };
  await sleep(1500);
  if (s !== 'S') {
    for (let i = 1; i < qty; i++) { const p = site.plus(); if (!p) break; p.click(); await sleep(400); }
    site.add()?.click();
    return { added: Math.min(qty, await until(site.got, 12000) || 0) };
  }
  // Sam's adds one, then swaps the button for a plus/minus control that names the quantity in the cart.
  const now = () => { const b = site.plus(); return b ? +(aria(b).match(/Current Quantity (\d+)/) || [0, 0])[1] : 0; };
  const start = now();
  for (let i = 1; i <= qty; i++) {
    const b = await until(() => site.plus() || site.add(), 8000);
    if (!b) break;
    b.click();
    if (!await until(() => now() >= start + i, 10000)) break;
    await sleep(600);
  }
  return { added: Math.max(0, Math.min(qty, now() - start)) };
}
