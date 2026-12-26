// Runs inside a club's search page and returns {href, blocked, rows: [[id, regular price, discount, photo link, title], ...]}.
(() => {
  const host = location.hostname, rows = new Map(), num = s => +String(s).replace(/,/g, '');
  const put = (id, reg, off, img, title) => { if (id && reg > 0) rows.set(id, [id, +reg.toFixed(2), off, img || '', String(title || '').replace(/\s+/g, ' ').trim().slice(0, 240)]); };
  if (host.endsWith('costco.com')) {
    for (const e of document.querySelectorAll('[data-testid^="ProductTile_"]')) {
      const t = e.innerText, p = t.match(/\$([\d,]+\.\d\d)/), d = t.match(/After \$([\d.]+) OFF/i), off = d ? num(d[1]) : 0;
      if (p) put(e.dataset.testid.slice(12), num(p[1]) + off, off, e.querySelector('img')?.src, e.querySelector('img')?.alt); // shown price already has the sale taken off
    }
  } else if (host.endsWith('samsclub.com')) {
    for (const e of document.querySelectorAll('[data-item-id]')) {
      const t = e.innerText, p = t.match(/current price (?:Now )?\$([\d,]+\.\d\d)/), d = t.match(/\$([\d.]+) off/), off = d ? num(d[1]) : 0;
      let id;
      for (const a of e.querySelectorAll('a')) {
        let h = a.href; try { h = decodeURIComponent(h); } catch {}
        id = h.match(/\/ip\/[^?&\s]*?(\d{6,})/)?.[1]; if (id) break;
      }
      if (p) put(id, num(p[1]) + off, off, e.querySelector('img[src*="samsclubimages"]')?.src, e.querySelector('[data-automation-id="product-title"]')?.innerText || e.querySelector('img[src*="samsclubimages"]')?.alt);
    }
  } else if (host.endsWith('bjs.com')) {
    for (const e of document.querySelectorAll('[id^="productData_"]')) {
      const a = e.querySelector('[data-testid="product-title-link"]'), p = e.querySelector('.display-price');
      const id = a?.getAttribute('href').match(/\/(\d+)\/?(?:\?|$)/)?.[1];
      const c = p?.textContent.replace(/[\s,]/g, '').match(/^\$(\d+)(?:\.(\d\d))?/); // "$1899" means 18.99
      const d = e.innerText.match(/\$([\d.]+) off(?! \d)/); // a coupon, not yet taken off
      if (c) put(id && id.length === 19 ? id.slice(9) : id, c[2] ? +c[1] + c[2] / 100 : c[1] / 100, d ? num(d[1]) : 0, 'https://bjs.scene7.com/is/image/bjs/' + e.id.slice(12) + '?$bjs-400$', a?.innerText); // photos load on scroll, so build the link
    }
  }
  const text = document.title + ' ' + (document.body?.innerText || '').slice(0, 3000);
  return { href: location.href, rows: [...rows.values()],
    blocked: !rows.size && /press (?:&|and) hold|robot or human|verify (?:that )?you(?: are|'re) (?:a )?human|access denied|unusual traffic/i.test(text) };
})();
