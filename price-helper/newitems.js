// Turns a club's listing title into a product, or null when anything about it is unclear.
// A skipped product costs nothing. A wrong pack size would show a wrong price, so doubt always means no.
const DRINKS = new Set(['soda', 'water', 'energy', 'sports', 'tea']);
const BAN = /holiday|christmas|valentine|halloween|easter|winter|festive|powder|electrolyte sticks|\bi\.?v\.? |k-?cup|\bpods?\b|tea bags|coffee|creamer|frozen|refrigerat|yogurt|hummus|jerky|\bbeef\b|\bmilk\b(?! chocolate)|\bkids?\b|gerber|sesame street|toddler|baby|\bdogs?\b|\bpets?\b|\bcats?\b|gift|\btins?\b|\bkit\b|\bbox\b(?!,)|pallet|\bcases\b|\bshots?\b|english muffin|(muffin|brownie|cake) mix|\bdip\b|spread|queso|salsa|gum\b|mints?\b(?! chocolate)|family size|party size|fun size|snack size|miniature|\bminis\b|\d+ ?(pcs|pieces?)\b|gallon|\bgal\b|pitcher|tumbler|\bcups? & lid|plates?|vitamin c|supplement|cereal(?! bars?)|\boats,|almond beverage|soup|noodle|graham crackers, honey/i;
const CATS = [
  ['chips', /cracker jack/i],
  ['energy', /energy drink|energy variety|\bred bull\b|\bmonster\b|\bcelsius\b/i], ['sports', /sports? drink|gatorade|gatorlyte|powerade|body ?armor|\bpropel\b|hydration drink/i],
  ['tea', /\b(iced |brewed |sweet |green |oolong |lemon )?tea\b|lemonade|\bjuice\b/i], ['water', /\bwater\b|seltzer/i], ['soda', /\bsoda\b|\bcola\b|ginger ale|root beer|\bpepsi\b|\bsprite\b|\bfanta\b|mountain dew|dr\.? pepper|7up/i],
  ['cookies', /cookies?\b|biscuits?\b|\bwafers?\b(?! bar)|\boreo\b/i], ['bars', /\b(granola|protein|nut|cereal|energy|snack|breakfast|fruit|oat|wafer|crumble|chewy|crispy) bars?\b|\bclif\b|krispies treats/i],
  ['bakery', /snack cakes?|cup ?cakes?\b|\bmuffins?\b|do(ugh)?nuts?\b|donettes|honey buns?|\bdanish\b|brownies?\b|twinkies|krimpets|kandy kakes|pop-?tarts|toaster pastr|cinnamon rolls?\b|swiss rolls?\b|croissants?\b|little bites|cr[eè]me pies?\b|fruit pies?\b|cherry pies?\b|coffee cakes?\b/i],
  ['crackers', /crackers?\b|goldfish|cheez-?it|cracker sandwich/i], ['candy', /\bcand(y|ies)\b|chocolate bars?|peanut butter cups|gumm(y|ies)|licorice|airheads|skittles|starburst|m&m|\bkinder\b/i],
  ['chips', /chips?\b|crisps?\b|pretzels?|popcorn|popped corn|\bpuffs?\b|straws\b|frito|doritos|cheetos|\btakis\b|sunchips|popcorners|pringles|skinny ?pop|snack mix|chex mix|snack variety/i],
  ['nuts', /peanuts|almonds|cashews|pistachios|trail mix|mixed nuts|sunflower (seeds|kernels)|corn nuts/i],
];
const UNIT = { chips: 'bag', nuts: 'bag', candy: 'bar', bars: 'bar', cookies: 'pack', bakery: 'pack', crackers: 'pack', soda: 'can', energy: 'can', water: 'bottle', sports: 'bottle', tea: 'bottle' };
export const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.®™]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const one = (t, re) => { const v = [...new Set([...t.matchAll(re)].map(m => +m[1]))]; return v.length === 1 ? v[0] : v.length ? NaN : 0; };

export function read(title, cost, brands = []) {
  const t = String(title || '').replace(/\s+/g, ' ').trim();
  if (t.length < 8 || t.length > 220 || BAN.test(t)) return null;
  const ct = one(t, /(?<![\d.])(\d{1,3})\s*-?\s*(?:count|ct|pk|packs?)\b/gi);
  const oz = one(t.replace(/\d+\s?g protein/gi, ''), /(?<![\d.-])(\d*\.?\d+)\s*-?\s*(?:fl\.?\s*)?(?:oz|ounces?)\b/gi);
  if (!(ct >= 10 && ct <= 100) || Number.isNaN(oz) || /\d\s?-\s?[\d.]+ ?oz|\b\d+(\.\d+)? ?(ml|l|liters?|lbs?|quarts?)\b/i.test(t)) return null;
  const cat = CATS.find(([, re]) => re.test(t))?.[0];
  if (!cat) return null;
  if (cat === 'water' || DRINKS.has(cat) && /\bwater\b|seltzer/i.test(t)) return null; // the shop does not carry water
  // Cakes are often counted one by one but wrapped in pairs. Only a listing that gives the weight of each pack is safe.
  if (cat === 'bakery' && (!oz || /pop-?tarts|toaster pastr/i.test(t))) return null;
  const wet = DRINKS.has(cat), each = cost / ct;
  if (wet ? !(oz >= 6.5 && oz <= 34) : oz ? !(oz >= 0.4 && oz <= (cat === 'bakery' ? 5.2 : 3.2)) : !(ct >= 20 && ct <= 72)) return null; // without a size, only a normal snack multipack count will do
  if (!(each >= (wet ? 0.08 : 0.1) && each <= (wet ? 4 : 2.75))) return null;
  const n = ' ' + norm(t) + ' ', known = brands.filter(b => n.slice(0, 60).includes(' ' + norm(b) + ' ')).sort((a, b) => n.indexOf(' ' + norm(a) + ' ') - n.indexOf(' ' + norm(b) + ' ') || b.length - a.length)[0];
  const brand = known || t.split(/[\s,]+/).slice(0, 2).filter((w, i) => !i || !(FILL.has(norm(w)) || /^(original|variety|hydration|still|sparkling|premium|pure|&)$/i.test(w))).join(' ').slice(0, 30);
  const variety = /variety|assort/i.test(t) && !/\bmix\b/i.test(t);
  const seg = t.replace(/\([^)]*\)/g, '').replace(/(?<![\d.])\d{1,3}\s*-?\s*(?:count|ct|pk|packs?)\b\.?/gi, '').replace(/\d*\.?\d+\s*-?\s*(?:fl\.?\s*)?(?:oz|ounces?)\b\.?/gi, '')
    .replace(/variety[- ]?packs?( of (mini )?snacks and chips)?|\bvariety\b|assorted|\d+ cookies per pack|\d+\s?g (plant[- ]based )?protein|\b(cookie )?snack (packs?|bags?|pouches)|multi-?packs?|individual(ly)?( wrapped)?( packs?| bags?)?|plastic bottles?|\b(mini )?cans\b|\bbottles?\b|soft drink|gluten free|non-gmo|usda organic|full size|bulk\b|fridge pack|caffeine free/gi, '')
    .split(/[,/]/).map(s => s.replace(/\s+/g, ' ').replace(/^[\s.&-]+|[\s.&-]+$/g, '')).filter(s => /[a-z]{3}/i.test(s));
  if (!seg.length) return null;
  if (seg[1] && norm(seg[0]) === norm(brand)) seg.splice(0, 2, seg[0] + ' ' + seg[1]);
  const name = (seg[0] + (seg[1] && seg[1].length <= 28 && (seg[0] + seg[1]).length < 56 ? ', ' + seg[1] : '')).slice(0, 70).trim() + (variety ? ' variety' : '');
  const unit = cat === 'water' && /\bcans?\b|sparkling water|seltzer/i.test(t) && !/bottle/i.test(t) || cat === 'tea' && /\bcans?\b/i.test(t) ? 'can' : UNIT[cat];
  return { cat, name, brand, size: oz ? oz + ' oz' : 'snack pack', unit, ct };
}
// Words that say nothing about which product it is, so "Oreo Sandwich Cookies" and "Oreo cookies" count as the same.
const FILL = new Set('a an and the of with n in made pack packs snack snacks sandwich sandwiches cookie cookies cracker crackers chips potato soda soft drink drinks beverage sports energy bar bars candy chocolatey flavored original style cooked natural water bottled purified thirst quencher iced tea real bag bags can cans bottle bottles pepperidge farm nabisco kelloggs kellogg glaceau'.split(' '));
export const sig = p => [...new Set(norm(p.name + ' ' + (norm(p.name).includes(norm(p.brand)) ? '' : p.brand)).split(' ').filter(w => w && !FILL.has(w) && !/^\d+$/.test(w)))].sort();
const near = (a, b) => { const x = parseFloat(a), y = parseFloat(b); return !(x && y) || Math.abs(x - y) <= 0.07 * Math.max(x, y); };
// 'same' = surely the same product, 'maybe' = too close to call, '' = different.
export function compare(a, b) {
  if (a.cat !== b.cat || !near(a.size, b.size)) return '';
  const x = sig(a), y = sig(b), both = x.filter(w => y.includes(w)).length;
  if (!both) return '';
  if (both === x.length && both === y.length) return parseFloat(a.size) && parseFloat(b.size) ? 'same' : 'maybe';
  return both === Math.min(x.length, y.length) ? 'maybe' : '';
}
