/* MVYB Hoops push alerts.
   - A coach posts to a team with "Send a phone alert" checked -> every approved family on that team gets it.
   - Every morning at 8:00 Pacific: a reminder for each team that has a game or practice that day. */
const { onDocumentCreated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();

const SITE = 'https://the-ranch-hoops.github.io/';
const PATH = { buf: 'buffs', nug: 'nuggets', lal: 'lakers' };
const SHORT = { buf: 'Buffaloes', nug: 'Nuggets', lal: 'Lakers' };
/* Every alert below falls back to plain words when a detail is missing, so nothing ever shows up blank or as "undefined". */
const REGION = 'us-west2';
const COACH_EMAILS = ['niko.sirios@gmail.com', 'adamalfaro7@gmail.com'];

async function sendTeam(t, title, body, tag, opts) {
  opts = opts || {};
  const [tokSnap, memSnap] = await Promise.all([
    db.collection(`teams/${t}/tokens`).get(),
    db.collection(`teams/${t}/members`).where('status', '==', 'ok').get()
  ]);
  const ok = new Set(memSnap.docs.map(d => d.id));
  const owner = {}, tokens = [];
  tokSnap.docs.forEach(d => { if (!ok.has(d.id) && !(opts.allow || []).includes(d.id)) return; if (opts.only && !opts.only.includes(d.id)) return; if (opts.skip && opts.skip === d.id) return; (d.data().tokens || []).forEach(x => { tokens.push(x); owner[x] = d.id; }); });
  if (!tokens.length) return 0;
  const link = opts.link || (SITE + PATH[t] + '/');
  let sent = 0;
  for (let i = 0; i < tokens.length; i += 500) {
    const batch = tokens.slice(i, i + 500);
    const res = await admin.messaging().sendEachForMulticast({
      tokens: batch,
      webpush: {
        notification: { title, body, icon: SITE + PATH[t] + '/icon-192.png', badge: SITE + PATH[t] + '/icon-192.png', tag: tag || undefined },
        fcmOptions: { link }
      }
    });
    sent += res.successCount;
    const dead = [];
    res.responses.forEach((r, j) => {
      const c = r.error && r.error.code;
      if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token') dead.push(batch[j]);
    });
    await Promise.all(dead.map(tk => db.doc(`teams/${t}/tokens/${owner[tk]}`).update({ tokens: admin.firestore.FieldValue.arrayRemove(tk) }).catch(() => {})));
  }
  return sent;
}

exports.onPost = onDocumentCreated({ document: 'teams/{t}/posts/{id}', region: REGION }, async (ev) => {
  const p = ev.data && ev.data.data();
  if (!p || p.notify === false) return;
  const t = ev.params.t;
  const body = cl(p.body).slice(0, 160) || 'Tap to read.';
  await sendTeam(t, `${SHORT[t]}: ${cl(p.title) || 'Team news'}`, body, 'post-' + ev.params.id);
});

function cl(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function first(x) { return cl(x).split(' ')[0]; }
function kidsOf(a) { return (a || []).map(first).filter(Boolean).join(' & '); }
function msgBody(m) { return cl(m && m.text).slice(0, 160) || 'New message. Tap to read.'; }
function t12(hm) { if (!hm) return ''; let [h, m] = hm.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; }

/* ---------- Game & practice reminders (runs every 15 minutes, Pacific time) ----------
   Practices: 4 hours before. If that would be before 7 AM, it goes at 7 PM the night before.
   Games:     tip before 10:30 AM      -> 7:00 PM the night before
              tip 10:30 AM - 1:00 PM   -> 8:00 AM that morning
              tip after 1:00 PM        -> 2 hours before the arrive-by time
   Nothing goes out 9 PM - 7 AM. Each event gets one reminder; if its time or date changes, it gets a fresh one. */
const TZ = 'America/Los_Angeles';
const BALL = { buf: 'size 6 ball', nug: 'size 5 ball', lal: 'size 5 ball' };
function ptMs(date, hm) {
  const [y, mo, d] = date.split('-').map(Number), [h, mi] = (hm || '0:0').split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(guess)).map(x => [x.type, x.value]));
  const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return guess - (shown - guess);
}
function prevDay(date) { const [y, m, d] = date.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d - 1)); return t.toISOString().slice(0, 10); }
function mins(hm) { const [h, m] = (hm || '0:0').split(':').map(Number); return h * 60 + m; }
function hm(n) { return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); }
function sendAt(e, arrive) {
  const tip = mins(e.start);
  if (e.type === 'event') return { at: ptMs(prevDay(e.date), '19:00'), eve: true };
  if (e.type === 'game') {
    if (tip < 10 * 60 + 30) return { at: ptMs(prevDay(e.date), '19:00'), eve: true };
    if (tip <= 13 * 60) return { at: ptMs(e.date, '08:00') };
    return { at: ptMs(e.date, e.start) - (2 * 60 + (arrive || 0)) * 60000 };
  }
  if (tip - 240 < 7 * 60) return { at: ptMs(prevDay(e.date), '19:00'), eve: true };
  return { at: ptMs(e.date, e.start) - 4 * 3600000 };
}
function quiet(ms) { const h = +new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', hour: 'numeric' }).format(new Date(ms)); return h >= 21 || h < 7; }

exports.gameDay = onSchedule({ schedule: 'every 15 minutes', timeZone: TZ, region: REGION }, async () => {
  const now = Date.now();
  if (quiet(now)) return;
  for (const t of Object.keys(PATH)) {
    const f = await db.doc(`teams/${t}/public/feed`).get();
    if (!f.exists) continue;
    const feed = f.data(), arrive = +feed.arrive || 0;
    for (let e of (feed.events || [])) {
      if (e.type === 'event' && !e.start && e.at) e = Object.assign({}, e, { start: e.at });
      if (e.cancelled || !e.date || !e.start) continue;
      const start = ptMs(e.date, e.start);
      if (start < now + 45 * 60000 || start > now + 30 * 3600000) continue; // too close to bother, or too far off
      const { at, eve } = sendAt(e, arrive);
      if (now < at || now - at > 12 * 3600000) continue;
      const key = (e.id + '_' + e.date + '_' + e.start).replace(/[^A-Za-z0-9_-]/g, '');
      const ref = db.doc(`teams/${t}/reminders/${key}`);
      const claimed = await db.runTransaction(async tx => { const s = await tx.get(ref); if (s.exists) return false; tx.set(ref, { at: now, ev: e.id }); return true; });
      if (!claimed) continue;
      const when = eve || e.date !== new Date(now).toLocaleDateString('en-CA', { timeZone: TZ }) ? 'tomorrow' : 'today';
      if (e.type === 'event') {
        await sendTeam(t, `${SHORT[t]} ${cl(e.title).toLowerCase() || 'team event'} ${when} · ${t12(e.start)}`,
          `${cl(e.loc) || 'See the app for the location'}.${cl(e.note) ? ' ' + cl(e.note).slice(0, 140) : ''}`, 'rem-' + key);
      } else if (e.type === 'game') {
        const ab = arrive ? hm(mins(e.start) - arrive) : '';
        await sendTeam(t, `${SHORT[t]} game ${when} · ${t12(e.start)} ${cl(e.oppShort || e.opp) ? (e.ha === 'HOME' ? ' vs ' : ' @ ') + cl(e.oppShort || e.opp) : ''}`.replace(/ +/g, ' '),
          `${ab ? 'Arrive by ' + t12(ab) + ' at ' : 'At '}${cl(e.gym) || 'the gym listed in the app'}${cl(e.court) ? ', Court ' + cl(e.court) : ''}. Wear ${cl(e.jersey) || 'your game jersey'}. Bring a ${BALL[t]} and water.`, 'rem-' + key);
      } else {
        await sendTeam(t, `${SHORT[t]} practice ${when} · ${t12(e.start)}`,
          `${t12(e.start)}${e.end ? '–' + t12(e.end) : ''} at ${cl(e.loc) || 'the usual gym'}. Bring a ${BALL[t]} and water.${cl(e.note) ? ' ' + cl(e.note).slice(0, 80) : ''}`, 'rem-' + key);
      }
    }
  }
});

async function whoIs(t, uid) {
  const d = await db.doc(`teams/${t}/directory/${uid}`).get();
  if (!d.exists) return 'Someone';
  const x = d.data();
  if (x.coach) return first(x.name) ? 'Coach ' + first(x.name) : 'Coach';
  const kids = kidsOf(x.players), nm = first(x.name);
  if (!nm) return kids ? `${kids}'s family` : 'A parent';
  return nm + (kids ? ` (${kids})` : '');
}

exports.onChat = onDocumentCreated({ document: 'teams/{t}/chat/{id}', region: REGION }, async (ev) => {
  const m = ev.data && ev.data.data(); if (!m) return;
  const t = ev.params.t;
  const dir = await db.collection(`teams/${t}/directory`).where('coach', '==', true).get();
  await sendTeam(t, `${SHORT[t]} team chat · ${await whoIs(t, m.uid)}`, msgBody(m), 'chat-' + t, { skip: m.uid, allow: dir.docs.map(d => d.id) });
});

exports.onDM = onDocumentCreated({ document: 'teams/{t}/dms/{th}/msgs/{id}', region: REGION }, async (ev) => {
  const m = ev.data && ev.data.data(); if (!m || !m.to) return;
  const t = ev.params.t;
  await sendTeam(t, `Message from ${await whoIs(t, m.uid)}`, msgBody(m), 'dm-' + ev.params.th, { only: [m.to], allow: [m.to] });
});

exports.onCoachMsg = onDocumentCreated({ document: 'teams/{t}/coachdm/{fam}/msgs/{id}', region: REGION }, async (ev) => {
  const m = ev.data && ev.data.data(); if (!m) return;
  const t = ev.params.t, fam = ev.params.fam;
  if (m.uid === fam) {
    const dir = await db.collection(`teams/${t}/directory`).where('coach', '==', true).get();
    const coaches = dir.docs.map(d => d.id);
    await sendTeam(t, `To the coaches · ${await whoIs(t, fam)}`, msgBody(m), 'cdm-' + fam, { only: coaches, allow: coaches });
  } else {
    await sendTeam(t, `${SHORT[t]} coaches`, msgBody(m), 'cdm-' + fam, { only: [fam], allow: [fam] });
  }
});

let coachUids = null;
async function coaches() {
  if (coachUids) return coachUids;
  const r = await Promise.all(COACH_EMAILS.map(e => admin.auth().getUserByEmail(e).then(u => u.uid).catch(() => null)));
  coachUids = r.filter(Boolean); return coachUids;
}

// A family asks to join a team -> both coaches get an alert that opens the Coaches' Hub.
exports.onJoin = onDocumentWritten({ document: 'teams/{t}/members/{uid}', region: REGION }, async (ev) => {
  const before = ev.data.before.exists ? ev.data.before.data() : null;
  const after = ev.data.after.exists ? ev.data.after.data() : null;
  if (!after || after.status !== 'pending' || (before && before.status === 'pending')) return;
  const t = ev.params.t, c = await coaches();
  const kids = kidsOf(after.players);
  const who = (cl(after.name) || 'A family') + (kids ? ` (${kids})` : '');
  await sendTeam(t, `${SHORT[t]}: new request to join`, `${who} wants to join. Tap to approve.`, 'join-' + ev.params.uid,
    { only: c, allow: c, link: SITE + 'coach/' });
});
