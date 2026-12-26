// Construit le site dans dist/. Render : Build Command « node build.mjs », Publish Directory « dist ».
// SASPAY_KEY ne sert qu'ici, pendant la construction : elle n'est jamais copiée dans le site.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';

const KEY = (process.env.SASPAY_KEY || '').trim();
const API = process.env.SASPAY_API || (KEY.startsWith('sk_test_') ? 'https://sandbox-api.saspay.me/api/v1' : 'https://api.saspay.me/api/v1');
const DB = process.env.DB_URL || 'https://afrika-yeelen-default-rtdb.firebaseio.com';
const journal = [];
const note = t => { journal.push(t); console.log(t); };

async function saspay(route, body) {
  const r = await fetch(API + route, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('SasPay ' + r.status + ' : ' + (j.error?.message || JSON.stringify(j.error || j)));
  return j.data ?? j;
}

// Liens déjà créés : réutilisés à chaque déploiement
async function existants() {
  const liste = [];
  try {
    for (let page = 1; page <= 20; page++) { const d = await saspay('/payment-links/?page=' + page); liste.push(...(d.results || d)); if (!d.next) break; }
  } catch (e) { note('⚠️ Liste des liens illisible (' + e.message + ')'); }
  return liste;
}

async function lien(liste, d) {
  let l = liste.find(x => x.url && x.name === d.name && x.amount_type === d.amount_type && x.is_active !== false && (d.amount_type === 'FREE' || Number(x.amount) === Number(d.amount)));
  l ??= await saspay('/payment-links/', d);
  if (!l.url) throw new Error('SasPay n’a pas renvoyé l’adresse du lien.');
  return l.url;
}

const config = { PAY_LINK: '', LINKS: {} };
try {
  if (!KEY) note('❌ SASPAY_KEY absente : ajoutez-la dans Environment puis redéployez.');
  else {
    const liste = await existants();
    const commun = { currency: 'XOF', require_phone: true };
    config.PAY_LINK = await lien(liste, { name: 'AFRIKA YEELEN - Panier', amount_type: 'FREE', min_amount: '200.00', ...commun });
    const res = await fetch(DB + '/products.json');
    if (!res.ok) throw new Error('Firebase refuse la lecture des produits (' + res.status + ').');
    for (const [id, p] of Object.entries((await res.json()) || {})) {
      const prix = Number(p?.price), name = String(p?.name || '').trim().slice(0, 150);
      if (!name || p.active === false) continue;
      if (!(prix >= 200)) { note('⚠️ ' + name + ' : moins de 200 F, pas de lien.'); continue; }
      try { config.LINKS[id] = { url: await lien(liste, { name, amount_type: 'FIXED', amount: prix.toFixed(2), ...commun }), prix }; }
      catch (e) { note('❌ ' + name + ' : ' + e.message); }
    }
    note('✅ Paiement activé : ' + Object.keys(config.LINKS).length + ' produit(s) au prix exact.');
  }
} catch (e) { note('❌ ' + e.message); }

const skip = new Set(['build.mjs', 'render.yaml', 'README.md', '.gitignore']);
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
const files = readdirSync('.').filter(f => !skip.has(f) && statSync(f).isFile()).sort();
const hash = createHash('sha256').update(JSON.stringify(config));
for (const f of files) {
  const data = readFileSync(f);
  if ((KEY && data.includes(KEY)) || /sk_(live|test)_[A-Za-z0-9]{8,}/.test(data.toString())) { console.error('ARRÊT : clé secrète dans ' + f); process.exit(1); }
  hash.update(data);
  copyFileSync(f, 'dist/' + f);
}
const texte = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
writeFileSync('dist/config.js', `window.AY_CONFIG = ${JSON.stringify(config)};\n`);
writeFileSync('dist/etat.html', readFileSync('etat.html', 'utf8').replace(/<main>.*<\/main>/s, '<main>' + journal.map(l => '<p>' + texte(l) + '</p>').join('') + '<p>Construit le ' + new Date().toISOString().slice(0, 16).replace('T', ' à ') + ' (UTC)</p></main>'));
writeFileSync('dist/sw.js', readFileSync('sw.js', 'utf8').replace('FILES=[]', 'FILES=' + JSON.stringify(['./', ...files.filter(f => !['sw.js', 'config.js', '404.html', 'etat.html'].includes(f))])).replace("'dev'", `'${hash.digest('hex').slice(0, 12)}'`));
