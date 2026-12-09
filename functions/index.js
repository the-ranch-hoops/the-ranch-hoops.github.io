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
  const body = (p.body || '').replace(/\s+/g, ' ').slice(0, 160) || 'Tap to read.';
  await sendTeam(t, `${SHORT[t]}: ${p.title || 'Team news'}`, body, 'post-' + ev.params.id);
});

function t12(hm) { if (!hm) return ''; let [h, m] = hm.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; }

exports.gameDay = onSchedule({ schedule: '0 8 * * *', timeZone: 'America/Los_Angeles', region: REGION }, async () => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  for (const t of Object.keys(PATH)) {
    const f = await db.doc(`teams/${t}/public/feed`).get();
    const evs = ((f.exists && f.data().events) || []).filter(e => e.date === today && !e.cancelled);
    for (const e of evs) {
      if (e.type === 'game') {
        await sendTeam(t, `Game day! ${e.ha === 'HOME' ? 'vs' : '@'} ${e.oppShort || e.opp}`,
          `${t12(e.start)} at ${e.gym}${e.court ? ', Court ' + e.court : ''}. Wear ${e.jersey}.`, 'day-' + e.id);
      } else {
        await sendTeam(t, `${SHORT[t]} practice today`, `${t12(e.start)}${e.end ? '–' + t12(e.end) : ''} at ${e.loc}.`, 'day-' + e.id);
      }
    }
  }
});

async function whoIs(t, uid) {
  const d = await db.doc(`teams/${t}/directory/${uid}`).get();
  if (!d.exists) return 'Someone';
  const x = d.data();
  if (x.coach) return 'Coach ' + String(x.name || '').split(' ')[0];
  const kids = (x.players || []).map(p => String(p).split(' ')[0]).join(' & ');
  return String(x.name || '').split(' ')[0] + (kids ? ` (${kids})` : '');
}

exports.onChat = onDocumentCreated({ document: 'teams/{t}/chat/{id}', region: REGION }, async (ev) => {
  const m = ev.data && ev.data.data(); if (!m) return;
  const t = ev.params.t;
  const dir = await db.collection(`teams/${t}/directory`).where('coach', '==', true).get();
  await sendTeam(t, `${SHORT[t]} team chat · ${await whoIs(t, m.uid)}`, String(m.text || '').slice(0, 160), 'chat-' + t, { skip: m.uid, allow: dir.docs.map(d => d.id) });
});

exports.onDM = onDocumentCreated({ document: 'teams/{t}/dms/{th}/msgs/{id}', region: REGION }, async (ev) => {
  const m = ev.data && ev.data.data(); if (!m || !m.to) return;
  const t = ev.params.t;
  await sendTeam(t, `Message from ${await whoIs(t, m.uid)}`, String(m.text || '').slice(0, 160), 'dm-' + ev.params.th, { only: [m.to], allow: [m.to] });
});

exports.onCoachMsg = onDocumentCreated({ document: 'teams/{t}/coachdm/{fam}/msgs/{id}', region: REGION }, async (ev) => {
  const m = ev.data && ev.data.data(); if (!m) return;
  const t = ev.params.t, fam = ev.params.fam;
  if (m.uid === fam) {
    const dir = await db.collection(`teams/${t}/directory`).where('coach', '==', true).get();
    const coaches = dir.docs.map(d => d.id);
    await sendTeam(t, `To the coaches · ${await whoIs(t, fam)}`, String(m.text || '').slice(0, 160), 'cdm-' + fam, { only: coaches, allow: coaches });
  } else {
    await sendTeam(t, `${SHORT[t]} coaches`, String(m.text || '').slice(0, 160), 'cdm-' + fam, { only: [fam], allow: [fam] });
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
  const kids = (after.players || []).map(p => String(p).split(' ')[0]).join(' & ');
  const who = String(after.name || 'A family').trim() + (kids ? ` (${kids})` : '');
  await sendTeam(t, `${SHORT[t]}: new request to join`, `${who} wants to join. Tap to approve.`, 'join-' + ev.params.uid,
    { only: c, allow: c, link: SITE + 'coach/' });
});
