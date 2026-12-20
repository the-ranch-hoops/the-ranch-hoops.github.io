// Pulls the whole MVYB league (every division) from the league website and saves it for the Coaches' Hub.
// Runs from .github/workflows/league-sync.yml. Writes one Firestore doc: league/current.
// New season? Update SUB (subseason id), LEAGUE (league_instance id) and DIVS (division page ids)
// from the league site's season page.
const BASE = 'https://www.murrietavalleyyouthbasketball.com';
const SUB = 969239, LEAGUE = 233506, SEASON = 'Winter 2026-2027';
const DIVS = [ // [key, label, division page id]
  ['STARS', 'STARS', 9677332], ['K1', 'Beginner K/1', 9677250], ['12', 'Advanced 1/2', 9677255],
  ['34', '3/4 Boys', 9677266], ['345G', '3/4/5 Girls', 9677281], ['56', '5/6 Boys', 9677288],
  ['678G', '6/7/8 Girls', 9677307], ['78', '7/8 Boys', 9677314], ['HS', 'HS Boys', 9677324]];
const DRY = process.argv.includes('--dry');

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(path) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(BASE + path, { headers: { 'User-Agent': 'Mozilla/5.0 (MVYB Coaches Hub league sync; one coach team)', 'Accept': 'text/html' } });
      if (r.ok) return await r.text();
      console.log('HTTP', r.status, path);
    } catch (e) { console.log('fetch error', path, e.message); }
    await sleep(3000 * (i + 1));
  }
  throw new Error('Could not load ' + path);
}
const txt = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const pidOf = h => { const m = String(h).match(/\/page\/show\/(\d+)/); return m ? +m[1] : null; };
const ymd = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
function hm(s) { const m = String(s).match(/(\d+):(\d+)\s*(AM|PM)/i); if (!m) return ''; let h = +m[1] % 12; if (/pm/i.test(m[3])) h += 12; return String(h).padStart(2, '0') + ':' + m[2]; }

function parseStandings(html) {
  const out = [];
  for (const row of html.split(/<tr id='standing_/).slice(1)) {
    const ti = +row.match(/^(\d+)/)[1];
    const full = (row.match(/title='([^']+)'/) || [])[1] || '';
    const logo = (row.match(/background-image:url\(([^)]+_small\.[a-z]+)\)/i) || [])[1] || '';
    const href = (row.match(/class="teamName"[^>]*href="([^"]+)"/) || [])[1] || '';
    const short = txt((row.match(/class="teamName"[^>]*>([^<]*)</) || [])[1]);
    const tds = [...row.split('</tr>')[0].matchAll(/<td(?![^>]*class="name)[^>]*>([\s\S]*?)<\/td>/g)].map(m => txt(m[1]));
    out.push({ ti, pid: pidOf(href), full: txt(full), short, logo, w: +tds[0] || 0, l: +tds[1] || 0, t: +tds[2] || 0 });
  }
  return out;
}
function parseDay(html, d) {
  const out = [];
  for (const row of html.split('<tr id="game_list_row_').slice(1)) {
    const body = row.split('</tr>')[0];
    const id = +body.match(/^(\d+)/)[1];
    const teams = [...body.matchAll(/class="teamName"[^>]*href="([^"]+)"[^>]*>([^<]*)</g)].map(m => ({ pid: pidOf(m[1]), name: txt(m[2]) }));
    const tds = [...body.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
    if (teams.length < 2 || tds.length < 6) continue;
    const sc = x => { const v = txt(x); return /^\d+$/.test(v) ? +v : null; };
    const stat = tds[5];
    const final = /final\.gif|>\s*final\s*</i.test(stat);
    const label = txt(stat);
    const st = final ? 'final' : /cancel/i.test(label) ? 'cancelled' : /postpone/i.test(label) ? 'postponed' : /forfeit/i.test(label) ? 'forfeit' : hm(label) ? 'sched' : (label || 'sched');
    out.push({ id, d, t: hm(label), v: teams[0].pid, vn: teams[0].name, vs: sc(tds[1]), h: teams[1].pid, hn: teams[1].name, hs: sc(tds[3]), loc: txt(tds[4]), st });
  }
  return out;
}

const first = await get(`/schedule/day/league_instance/${LEAGUE}?subseason=${SUB}`);
const dates = [...new Set([...first.matchAll(new RegExp(`/schedule/day/league_instance/${LEAGUE}/(\\d{4})/(\\d{1,2})/(\\d{1,2})`, 'g'))].map(m => ymd(m[1], m[2], m[3])))].sort();
console.log('Game dates on the site:', dates.join(', '));
let games = [];
for (const d of dates) {
  const [y, m, dd] = d.split('-').map(Number);
  const g = parseDay(await get(`/schedule/day/league_instance/${LEAGUE}/${y}/${m}/${dd}?subseason=${SUB}`), d);
  console.log(d, g.length, 'games,', g.filter(x => x.st === 'final').length, 'final');
  games = games.concat(g); await sleep(700);
}
const divs = [];
for (const [key, name, pid] of DIVS) {
  const teams = parseStandings(await get(`/standings/show/${pid}?subseason=${SUB}`));
  console.log(name, teams.length, 'teams');
  divs.push({ key, name, pid, teams }); await sleep(700);
}
if (!games.length || divs.every(d => !d.teams.length)) throw new Error('Nothing parsed — the league site layout may have changed.');

let db = null, prev = null;
if (!DRY) {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  initializeApp({ credential: applicationDefault(), projectId: 'mvyb-hoops' });
  db = getFirestore();
  prev = (await db.doc('league/current').get()).data() || null;
}
// A finished game's row stops showing its start time, so keep the time we saw before.
const oldT = {}; (prev && prev.games || []).forEach(g => { if (g.t) oldT[g.id] = g.t; });
games.forEach(g => { if (!g.t && oldT[g.id]) g.t = oldT[g.id]; });
const sig = (await import('node:crypto')).createHash('sha1').update(JSON.stringify({ games, divs })).digest('hex');
const doc = { season: SEASON, sub: SUB, source: BASE, dates, divs, games, checked: new Date().toISOString() };
if (DRY) { console.log(JSON.stringify(doc).length, 'bytes'); console.log(JSON.stringify(doc).slice(0, 1500)); process.exit(0); }
if (prev && prev.sig === sig) { await db.doc('league/current').update({ checked: doc.checked }); console.log('No changes since last check.'); }
else { await db.doc('league/current').set(Object.assign(doc, { sig, updated: doc.checked })); console.log('Saved league/current —', games.length, 'games,', games.filter(g => g.st === 'final').length, 'final.'); }
