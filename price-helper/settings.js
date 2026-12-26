import { call, attach } from './github.js';
const $ = i => document.getElementById(i);
const say = (t, c = '') => { $('msg').textContent = t; $('msg').className = c; };
let saved = (await chrome.storage.local.get('site')).site, typed = !!saved;
if (saved) { $('repo').value = saved.repo || ''; $('url').value = saved.url; if (saved.token) $('token').placeholder = 'Saved. Leave empty to keep it.'; $('off').hidden = false; $('auto').checked = saved.auto !== false; }
$('auto').onchange = async () => { if (saved) { saved.auto = $('auto').checked; await chrome.storage.local.set({ site: saved }); say(saved.auto ? 'It will update by itself.' : 'It will only update when you press Refresh prices.'); } };
const repo = () => $('repo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/*$/, '');
$('url').oninput = () => { typed = true; };
$('repo').oninput = () => {
  const [o, n] = repo().split('/');
  if (!typed && o && n) $('url').value = `https://${o.toLowerCase()}.github.io/` + (n.toLowerCase() === o.toLowerCase() + '.github.io' ? '' : n + '/');
  $('make').href = 'https://github.com/settings/personal-access-tokens/new?name=Vending+shop+prices&expires_in=none&contents=write' + (o ? '&target_name=' + encodeURIComponent(o) : '');
};
if (saved) $('repo').oninput();
$('f').onsubmit = async e => {
  e.preventDefault();
  const site = { repo: repo(), url: $('url').value.trim().replace(/[?#].*$/, '').replace(/[^/]*\.html$/, ''), token: $('token').value.trim() || saved?.token, auto: $('auto').checked, since: Date.now() };
  const cartOnly = !site.repo && !$('token').value.trim();
  if (cartOnly) { delete site.token; delete site.repo; }
  if (!cartOnly && !/^[\w.-]+\/[\w.-]+$/.test(site.repo)) return say('Type the repository as owner/name.', 'bad');
  if (!cartOnly && !site.token) return say('Paste a GitHub key.', 'bad');
  if (!site.url.endsWith('/')) site.url += '/';
  const u = new URL(site.url), origin = u.protocol + '//' + u.hostname + '/*';
  if (u.protocol !== 'https:' && u.hostname !== 'localhost') return say('The website address must start with https://', 'bad');
  // Chrome only shows this question right after a click, so it comes first.
  if (!await chrome.permissions.request({ origins: [origin] })) return say('Chrome needs your OK to work on that website.', 'bad');
  $('go').disabled = true; say('Checking…');
  try {
    if (cartOnly) {
      await attach(site);
      await chrome.storage.local.set({ site }); saved = site;
      $('token').placeholder = 'github_pat_…'; $('off').hidden = false; $('go').disabled = false;
      return say('Done. Open that shop and use the button in its cart.', 'ok');
    }
    await call(site, '/contents/shared.json');
    // Storing a loose scrap of text changes nothing on the website, but GitHub only allows it if the key can save.
    const t = await call(site, '/git/blobs', { method: 'POST', body: JSON.stringify({ content: 'ok' }) });
    if (!t.ok) throw Error('GitHub did not accept a test save (error ' + t.status + '). Check that the repository is not empty or archived.');
    await attach(site);
    await chrome.storage.local.set({ site }); saved = site;
    $('token').value = ''; $('token').placeholder = 'Saved. Leave empty to keep it.'; $('off').hidden = false;
    say(site.auto ? 'Connected. The first update starts within a few hours, or right away if you open the website and press Refresh prices.' : 'Connected. Open the website and press Refresh prices.', 'ok');
  } catch (x) { say(x.message, 'bad'); }
  $('go').disabled = false;
};
$('off').onclick = async () => {
  await chrome.scripting.unregisterContentScripts({ ids: ['shop'] }).catch(() => {});
  await chrome.storage.local.remove('site'); saved = null; $('off').hidden = true; $('f').reset(); $('token').placeholder = 'github_pat_…'; typed = false;
  say('Disconnected. Any key was deleted from this browser. You can also delete it on GitHub. Filling carts from the main shop still works.');
};
