/* MVYB Hoops — team (parent & guardian) app. One file serves every team; each team folder sets window.TEAM. */
const TM=window.TEAM;const K=TM.k;
const $=id=>document.getElementById(id);
const st={user:null,member:null,feed:null,roster:null,season:null,posts:[],rsvp:{},view:localStorage.getItem('tv.'+K)||'sched',filter:'all',past:false,logos:{},unsub:[],seenPosts:+(localStorage.getItem('seen.'+K)||0)};
const ICON={
 sched:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
 news:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M8 9h5M8 13h5"/></svg>',
 team:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .3 5.5 2.6 5.5 5.8"/></svg>',
 stand:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/></svg>',
 chat:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4"/></svg>',
 me:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>'};
const TABS=[['sched','Schedule'],['news','News'],['chat','Chat'],['team','Team'],['stand','Standings'],['me','Me']];
const MON=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'],DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function pd(s){const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)}
function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function t12(hm){if(!hm)return '';let [h,m]=hm.split(':').map(Number);const ap=h>=12?'PM':'AM';h=h%12||12;return h+':'+String(m).padStart(2,'0')+' '+ap}
function longDate(s){const d=pd(s);return DOW[d.getDay()]+', '+['January','February','March','April','May','June','July','August','September','October','November','December'][d.getMonth()]+' '+d.getDate()}
function ago(ms){const s=(Date.now()-ms)/1000;if(s<60)return 'just now';if(s<3600)return Math.floor(s/60)+'m ago';if(s<86400)return Math.floor(s/3600)+'h ago';const d=new Date(ms);return MON[d.getMonth()].slice(0,1)+MON[d.getMonth()].slice(1).toLowerCase()+' '+d.getDate()}
function toast(m){const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2400)}
function mapUrl(q){q=encodeURIComponent(q);return isIOS()?'https://maps.apple.com/?q='+q:'https://www.google.com/maps/search/?api=1&query='+q}
function linkify(s){return esc(s).replace(/https?:\/\/[^\s<]+/g,u=>`<a href="${u}" target="_blank" rel="noopener">${u}</a>`)}
function logo(key){return (key&&st.logos[key])||''}
function applyTheme(){const r=document.documentElement.style;r.setProperty('--c1',TM.c1);r.setProperty('--c2',TM.c2);r.setProperty('--ink',TM.ink);r.setProperty('--dfont',TM.font);r.setProperty('--dskew',TM.skew)}

function header(){const rec=st.season&&st.season.rec;const r=rec&&(rec.w+rec.l+rec.t)?`${rec.w}-${rec.l}${rec.t?'-'+rec.t:''}`:'';
  return `<header class="top"><img src="logo.png" alt=""><div class="tt"><div class="nm disp"><span class="skw">${esc(TM.short)}</span></div><div class="sub">${esc(TM.label)}</div></div><button class="rf" id="rf" aria-label="Refresh" title="Refresh"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg></button></header><div class="stripe"></div>`}
function wireRefresh(){const b=document.getElementById('rf');if(b)b.onclick=()=>{b.classList.add('spin');setTimeout(()=>location.reload(),250)}}
function schedSig(){const E=(st.feed&&st.feed.events)||[];if(!st.feed)return null;return E.map(e=>[e.id,e.date,e.start,e.end,e.loc,e.gym,e.court,e.cancelled?1:0].join('|')).sort().join(';')}
function schedNew(){const g=schedSig();if(g==null)return false;const k='ss.'+K,v=localStorage.getItem(k);if(v==null){localStorage.setItem(k,g);return false}return v!==g}
function newsCount(){return st.posts.filter(p=>(p.at||0)>st.seenPosts).length}
function appBadge(){setIconBadge(newsCount()+(typeof unreadCount==='function'?unreadCount():0)+(schedNew()?1:0))}
function tabsBar(){const unread=st.posts.some(p=>(p.at||0)>st.seenPosts);if(st.view==='sched'&&schedSig()!=null)localStorage.setItem('ss.'+K,schedSig());const sn=schedNew();
  return `<nav class="tabs">${TABS.map(([k,n])=>`<button data-tab="${k}" class="${st.view===k?'on':''}" aria-label="${n}">${ICON[k]}<span>${n}${k==='sched'&&sn&&st.view!=='sched'?'<i class="badge"></i>':''}${k==='news'&&unread&&st.view!=='news'?'<i class="badge"></i>':''}${k==='chat'&&typeof unreadCount==='function'&&unreadCount()&&st.view!=='chat'?'<i class="badge"></i>':''}</span></button>`).join('')}</nav>`}

/* ---------------- boot & auth ---------------- */
async function boot(){applyTheme();
  try{st.logos=await (await fetch('logos.json')).json()}catch(e){}
  if('serviceWorker' in navigator){try{st.sw=await navigator.serviceWorker.register('sw.js')}catch(e){}}
  if(!FB.ready){document.body.innerHTML=header()+`<main><div class="card"><b>Almost ready.</b><p class="mute">The coaches are finishing setup. Check back soon.</p></div></main>`;return}
  FB.auth.onAuthStateChanged(u=>{st.unsub.forEach(f=>f());st.unsub=[];st.user=u;st.member=null;
    if(!u)return renderGate();
    const off=FB.db.doc(`teams/${K}/members/${u.uid}`).onSnapshot(s=>{st.member=s.exists?s.data():null;
      if(!st.member){FB.db.doc(`teams/${K}/public/feed`).get().then(()=>{st.member={name:(u.displayName||u.email||'Coach'),players:[],status:'ok',coach:true,virtual:true};if(!st.live)startLive();render()}).catch(()=>renderJoin());return}
      if(st.member.status==='ok'){if(!st.live)startLive();render()}else{stopLive();renderWait()}},e=>renderGate(FB.errText(e)));
    st.unsub.push(off)})}
function stopLive(){try{chatStop()}catch(e){}(st.liveOff||[]).forEach(f=>f());st.liveOff=[];st.live=false}
function startLive(){st.live=true;st.liveOff=[];const L=st.liveOff,rr=()=>{if(st.view==='chat'&&document.getElementById('chatBody'))return chatBadge();render()};setTimeout(()=>{try{chatStart()}catch(e){}},0);
  L.push(FB.db.doc(`teams/${K}/public/feed`).onSnapshot(s=>{st.feed=s.exists?s.data():null;rr()}));
  L.push(FB.db.doc(`teams/${K}/public/roster`).onSnapshot(s=>{st.roster=s.exists?s.data():null;rr()}));
  L.push(FB.db.doc(`teams/${K}/public/season`).onSnapshot(s=>{st.season=s.exists?s.data():null;rr()}));
  L.push(FB.db.collection(`teams/${K}/posts`).orderBy('at','desc').limit(60).onSnapshot(q=>{st.posts=q.docs.map(d=>Object.assign({id:d.id},d.data()));rr()}));
  L.push(FB.db.collection(`teams/${K}/rsvp`).onSnapshot(q=>{const o={};q.docs.forEach(d=>o[d.id]=d.data());st.rsvp=o;rr()}));}

function renderGate(msg){let mode='in';
  const draw=()=>{document.body.innerHTML=`<div class="gate"><img class="logo" src="logo.png" alt=""><h1 class="disp"><span class="skw">${esc(TM.short)}</span></h1><div class="sub">${esc(TM.label)}</div>
    <p class="mute" style="text-align:center;margin:14px 0 4px">${mode==='up'?'Create your parent / guardian account.':'Sign in to see the schedule, news and RSVP for practices and games.'}</p>
    ${FB.googleOK?`<button class="btn full gbtn" id="gG" style="margin-top:14px"><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z"/><path fill="#FBBC05" d="M10.4 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.9l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg> Continue with Google</button>`:`<div class="install" style="margin-top:14px">On iPhone and Safari, sign in with your email (Gmail works too). <b>Already signed up with Google?</b> Type your Gmail below and tap <b>Forgot password?</b> to set a password.</div>`}
    ${FB.googleOK?'<div class="or">or use email</div>':''}
    ${mode==='up'?`<label for="gN">Your name</label><input id="gN" autocomplete="name" placeholder="First and last name">`:''}
    <label for="gE">Email</label><input id="gE" type="email" autocomplete="email" inputmode="email">
    <label for="gP">Password</label><input id="gP" type="password" autocomplete="${mode==='up'?'new-password':'current-password'}">
    <button class="btn full" id="gGo" style="margin-top:14px">${mode==='up'?'Create account':'Sign in'}</button>
    <div class="row" style="justify-content:space-between;margin-top:10px"><button class="chip" id="gSw">${mode==='up'?'I already have an account':'Create account'}</button>${mode==='in'?'<button class="chip" id="gR">Forgot password?</button>':''}</div>
    <div id="gM" class="err">${esc(msg||'')}</div>${installTip()}</div>`;
    pwToggles();
    $('gSw').onclick=()=>{mode=mode==='up'?'in':'up';msg='';draw()};
    if($('gR'))$('gR').onclick=async()=>{const e=$('gE').value;if(!e){$('gM').textContent='Type your email first, then tap Forgot password.';return}try{await FB.reset(e);$('gM').className='okm';$('gM').textContent='Check your email for a reset link.'}catch(x){$('gM').textContent=FB.errText(x)}};
    if($('gG'))$('gG').onclick=async()=>{const b=$('gG');b.disabled=true;$('gM').textContent='';try{await FB.signInGoogle()}catch(x){$('gM').textContent=FB.errText(x)+(isIOS()?' If it keeps happening on iPhone, use email and password instead.':'')}finally{b.disabled=false}};
    $('gGo').onclick=async()=>{const e=$('gE').value,p=$('gP').value;$('gM').className='err';$('gM').textContent='';
      try{if(mode==='up'){const n=$('gN').value.trim();if(!n){$('gM').textContent='Add your name so the coach knows who you are.';return}await FB.signUpEmail(e,p,n)}else await FB.signInEmail(e,p)}catch(x){$('gM').textContent=FB.errText(x)}}};
  draw()}
function installTip(){if(isStandalone())return '';
  const ios=isIOS();
  return `<div class="install" style="margin-top:22px"><b>Optional: put it on your Home Screen</b><br>${ios?'It opens like an app. On iPhone, alerts only work from the Home Screen icon.':'It opens like an app.'}
  <div style="margin-top:6px;line-height:1.5">${ios?'In <b>Safari</b>: tap <b>Share</b> (the square with the up arrow — or <b>•••</b> next to the address bar, then Share) → <b>Add to Home Screen</b> → leave <b>Open as Web App</b> on → <b>Add</b>. Then open it from the new icon and sign in once more there.':'In <b>Chrome</b>: tap <b>⋮</b> (top right) → <b>Add to Home screen</b> (or <b>Install app</b>) → <b>Install</b>.'}</div></div>`}

function renderJoin(){const u=st.user;
  document.body.innerHTML=`<div class="gate"><img class="logo" src="logo.png" alt=""><h1 class="disp"><span class="skw">${esc(TM.short)}</span></h1><div class="sub">${esc(TM.label)}</div>
   <p class="mute" style="text-align:center">Tell the coaches who you are. You’re in as soon as you’re approved.</p>
   <label for="jN">Your name</label><input id="jN" value="${esc(u.displayName||'')}" autocomplete="name">
   <label for="jR">You are the player’s…</label><select id="jR"><option>Parent</option><option>Guardian</option><option>Grandparent</option><option>Family member</option><option>Other</option></select>
   <label for="jP">Player’s name</label><input id="jP" placeholder="First and last name">
   <div class="small mute" style="margin-top:6px">Two kids on this team? Separate names with a comma.</div>
   <label for="jPh">Mobile number (optional — only the coaches see it)</label><input id="jPh" type="tel" autocomplete="tel">
   <button class="btn full" id="jGo" style="margin-top:16px">Ask to join</button><div id="jM" class="err"></div>
   <button class="chip" id="jOut" style="margin-top:16px">Sign out (${esc(u.email||'')})</button></div>`;
  $('jOut').onclick=()=>FB.auth.signOut();
  $('jGo').onclick=async()=>{const name=$('jN').value.trim(),pl=$('jP').value.split(',').map(s=>s.trim()).filter(Boolean);
    if(!name||!pl.length){$('jM').textContent='Add your name and your player’s name.';return}
    try{await FB.db.doc(`teams/${K}/members/${u.uid}`).set({uid:u.uid,name,rel:$('jR').value,players:pl,phone:$('jPh').value.trim(),email:u.email||'',status:'pending',at:Date.now()})}catch(x){$('jM').textContent=FB.errText(x)}}}
function renderWait(){const m=st.member;
  document.body.innerHTML=`<div class="gate"><img class="logo" src="logo.png" alt=""><h1 class="disp"><span class="skw">${esc(TM.short)}</span></h1><div class="sub">${esc(TM.label)}</div>
   <div class="card" style="margin-top:18px;text-align:center">${m.status==='no'?`<b>The coach didn’t approve this request.</b><p class="mute">If that’s a mistake, reach out to ${esc(TM.approver)} directly.</p>`:`<b>Request sent ✔</b><p class="mute">${esc(TM.approver)} will approve you shortly. This page opens up on its own once you’re in.</p><div class="small mute">${esc(m.name)} · ${esc((m.players||[]).join(', '))}</div>`}</div>
   ${installTip()}<button class="chip" id="wOut">Sign out</button></div>`;
  $('wOut').onclick=()=>FB.auth.signOut()}

/* ---------------- main render ---------------- */
function render(){if(!st.member||st.member.status!=='ok')return;
  const y=window.scrollY;const keep=document.querySelector('.sheet-bg,.viewer');
  document.body.innerHTML='<div class="hdr">'+header()+(st.member.coach?`<div class="cbar"><img class="ic" src="/app/ic/parentview.png" alt=""> Parent view — exactly what families see <a href="../coach/">Back to Hub</a></div>`:'')+'</div>'+`<main id="main"></main>`+tabsBar();wireRefresh();if(keep)document.body.appendChild(keep);
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{st.view=b.dataset.tab;localStorage.setItem('tv.'+K,st.view);render();window.scrollTo(0,0)});
  ({sched:vSched,news:vNews,chat:vChat,team:vTeam,stand:vStand,me:vMe})[st.view]();
  if(st.lastView===st.view)window.scrollTo(0,y);st.lastView=st.view;appBadge()}

function events(){return ((st.feed&&st.feed.events)||[]).map(e=>e.type==='event'&&!e.start?Object.assign({},e,{start:e.at||''}):e).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))}
function myPlayers(){return (st.member&&st.member.players)||[]}
function rsvpOf(ev,pl){const d=st.rsvp[st.user.uid];return d&&d.r&&d.r[ev]&&d.r[ev][pl]||''}
function sameP(a,b){a=String(a||'').trim().toLowerCase();b=String(b||'').trim().toLowerCase();return !!a&&(a===b||a.split(' ')[0]===b.split(' ')[0]&&(a.indexOf(' ')<0||b.indexOf(' ')<0))}
function splitN(p){return String(p||'').split(/\s*(?:&|\+|\/|,|\band\b)\s*/i).map(x=>x.trim()).filter(Boolean)}
function counts(ev){const c={y:[],m:[],n:[]},seen=[],T=[];
  Object.entries(st.rsvp).forEach(([id,d])=>{const r=d.r&&d.r[ev];if(r)Object.entries(r).forEach(([p0,s])=>splitN(p0).forEach(p=>T.push({p,s,co:id==='_coach'})))});
  // family answers before the coaches' sheet; full names before first-name-only
  T.sort((a,b)=>(a.co-b.co)||((b.p.indexOf(' ')>0)-(a.p.indexOf(' ')>0)));
  T.forEach(({p,s})=>{if(c[s]&&!seen.some(x=>sameP(x,p))){seen.push(p);c[s].push(p)}});return c}
function coachSet(ev,pl){const d=st.rsvp[st.user.uid];return d&&d.cb&&d.cb[ev]&&d.cb[ev][pl]||''}
function evTitle(e){return e.type==='game'?`${e.ha==='HOME'?'vs':'@'} ${esc(e.oppShort||e.opp)}`:e.type==='practice'?'Practice':esc(e.title||'Team event')}
function evWhere(e){return e.type==='game'?[e.gym,e.court?'Court '+e.court:''].filter(Boolean).join(' · '):(e.loc||'')}
function resultOf(e){if(e.us==null||e.us===''||e.them==null||e.them==='')return null;const u=+e.us,o=+e.them;return {u,o,c:u>o?'W':u<o?'L':'T'}}
const SWATCH={white:'#ffffff',black:'#111111',navy:'#0E2240',purple:'#552583',gold:'#FDB927',yellow:'#FDB927',blue:'#1d4ed8',red:'#b91c1c',green:'#166534',gray:'#9ca3af',grey:'#9ca3af'};
function jersey(e,big){const n=e.jersey||'';const c=SWATCH[n.toLowerCase()]||'#888';return `<span class="jy ${big?'big':''}"><i style="background:${c}"></i>${big?'Wear the <b>'+esc(n)+'</b> side':'Wear '+esc(n)}</span>`}
function arriveBy(e){const m=+((st.feed||{}).arrive||0);if(!m||e.type!=='game')return '';return t12(addMin(e.start,-m))}
function offList(){const f=st.feed||{};const L=(f.off||[]).map(o=>Object.assign({kind:'off'},o));
  const g=events().filter(e=>e.type==='game').map(e=>e.date).sort();if(g.length>1){const d=pd(g[0]);const end=pd(g[g.length-1]);const has=new Set(g);
    for(let x=new Date(d);x<=end;x.setDate(x.getDate()+7)){const s=ymd(x);if(!has.has(s)&&!L.some(o=>s>=o.from&&s<=o.to&&o.scope!=='practice'))L.push({kind:'bye',from:s,to:s,label:'No game this Saturday',scope:'games'})}}
  return L.sort((a,b)=>a.from.localeCompare(b.from))}
function gymRow(){const g=(st.feed||{}).gymThru;if(!g)return null;const d=pd(g);d.setDate(d.getDate()+1);if(d.getDate()!==1){d.setMonth(d.getMonth()+1);d.setDate(1)}const nm=MONTHS[d.getMonth()];
  return {d:ymd(d),h:`<div class="off gym"><div class="dt"><div class="mo">${MON[d.getMonth()]}</div><div class="d">🏀</div></div><div class="eb"><div class="ty">Practice gym</div><div class="ti">${nm} practice times coming soon</div><div class="mt">MVYB awards indoor gym space one month at a time by lottery. We’ll post ${nm} practices as soon as the league assigns them.</div></div></div>`}}
function offRow(o){const a=pd(o.from),b=pd(o.to);const same=o.from===o.to;
  return `<div class="off"><div class="dt"><div class="mo">${MON[a.getMonth()]}</div><div class="d">${a.getDate()}</div><div class="dw">${DOW[a.getDay()]}</div></div><div class="eb"><div class="ty">${o.kind==='bye'?'Bye week':'Week off'}</div><div class="ti">${esc(o.label||'Off')}</div><div class="mt">${same?longDate(o.from):longDate(o.from)+' – '+longDate(o.to)} · ${o.scope==='practice'?'no practice':o.scope==='games'?'no game':'no practice or games'}</div></div></div>`}
function evRow(e){const d=pd(e.date),past=e.date<ymd(new Date()),r=resultOf(e),c=counts(e.id),mine=myPlayers().map(p=>rsvpOf(e.id,p));const ab=arriveBy(e);
  return `<button class="ev ${past?'past':''} ${e.cancelled?'cx':''} ${e.type==='game'?'gm':''}" data-ev="${esc(e.id)}"><div class="dt"><div class="mo">${MON[d.getMonth()]}</div><div class="d">${d.getDate()}</div><div class="dw">${DOW[d.getDay()]}</div></div>
   <div class="eb"><div class="ty ${e.type==='game'?'g':'p'}">${e.type==='game'?'Game':e.type==='practice'?'Practice':'Event'} · ${t12(e.start)}${e.end?' – '+t12(e.end):''}${ab&&!past?` · arrive by ${ab}`:''}</div>
   <div class="ti">${e.type==='game'&&logo(e.logo)?`<img src="${logo(e.logo)}" alt="">`:''}${evTitle(e)}</div><div class="mt">${esc(e.type==='game'?e.gym:e.loc||'')}</div>
   <div>${e.cancelled?'<span class="tag cx">Cancelled</span>':''}${e.type==='game'?`${jersey(e)}${e.court?`<span class="tag court">Court ${esc(e.court)}</span>`:''}<span class="tag ${e.ha==='HOME'?'home':'away'}">${e.ha==='HOME'?'Home':'Away'}</span>${e.video?'<span class="tag" style="background:#c4302b;color:#fff">▶ Game film</span>':''}`:''}${e.note?`<span class="tag">${esc(e.note)}</span>`:''}</div>
   ${!past&&!e.cancelled?`<div class="rs">${mine.some(x=>!x)?'<span>Reply needed</span>':mine.map(s=>`<span class="${s}">${s==='y'?'✔ Going':s==='m'?'? Maybe':'✕ Can’t go'}</span>`).join('')}<span class="mute" style="background:none">${c.y.length} going</span></div>`:''}</div>
   ${r?`<div class="res ${r.c==='W'?'w':r.c==='L'?'l':''}">${r.c} ${r.u}-${r.o}</div>`:''}</button>`}
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
function vSched(){const all=events(),today=ymd(new Date());const offs=offList();
  const over=e=>{if(resultOf(e))return true;if(e.date!==today)return false;const t=e.end||e.start;const m=String(t||'').match(/^(\d{1,2}):(\d{2})/);if(!m)return false;const x=new Date();x.setHours(+m[1],+m[2]+(e.end?0:75),0,0);return Date.now()>x.getTime()};
  const nx=all.find(e=>e.date>=today&&!e.cancelled&&!over(e));
  let h='';
  if(nx){const ab=arriveBy(nx);h+=`<button class="card next ev" data-ev="${esc(nx.id)}" style="display:block;padding:16px"><div class="k">Next up · ${nx.date===today?'Today':longDate(nx.date)}</div><div class="t disp"><span class="skw">${nx.type==='practice'?'Practice':evTitle(nx)}</span></div>
    <div class="m">${t12(nx.start)}${nx.end?' – '+t12(nx.end):''}${ab?` · <b>arrive by ${ab}</b>`:''}<br>${esc(nx.type==='game'?nx.gym:nx.loc||'')}</div>
    ${nx.type==='game'?`<div class="nxk">${jersey(nx,true)}${nx.court?`<span class="ct">Court <b>${esc(nx.court)}</b></span>`:''}</div>`:''}${nx.type==='game'&&logo(nx.logo)?`<img class="lg" src="${logo(nx.logo)}" alt="">`:''}</button>`}
  h+=`<div class="chips"><button class="chip ${st.cal?'':'on'}" data-cal="0">List</button><button class="chip ${st.cal?'on':''}" data-cal="1">Calendar</button><span style="width:8px"></span>${st.cal?'':[['all','All'],['game','Games'],['practice','Practices']].map(([k,n])=>`<button class="chip ${st.filter===k?'on':''}" data-f="${k}">${n}</button>`).join('')}</div>`;
  if(!all.length)h+=`<div class="empty">The schedule will show up here once the coach posts it.</div>`;
  else if(st.cal)h+=calView(all,offs);
  else{const L=all.filter(e=>st.filter==='all'||e.type===st.filter);const up=L.filter(e=>e.date>=today),past=L.filter(e=>e.date<today).reverse();
    const rows=up.map(e=>({d:e.date,h:evRow(e)})).concat(offs.filter(o=>o.to>=today&&(st.filter==='all'||(st.filter==='game'?o.scope!=='practice':o.scope!=='games'))).map(o=>({d:o.from,h:offRow(o),o:1}))).sort((a,b)=>a.d.localeCompare(b.d)||(a.o?-1:1));
    {const gr=gymRow();if(gr&&st.filter!=='game'&&gr.d>=today)rows.push(gr);rows.sort((a,b)=>a.d.localeCompare(b.d))}
    let mo='';rows.forEach(r=>{const m=pd(r.d).getMonth();if(m+'-'+pd(r.d).getFullYear()!==mo){mo=m+'-'+pd(r.d).getFullYear();h+=`<div class="h">${MONTHS[m]}</div>`}h+=r.h});
    if(past.length)h+=`<button class="chip" id="pastT" style="margin:14px 0 8px">${st.past?'Hide':'Show'} past (${past.length})</button>`+(st.past?past.map(evRow).join(''):'')}
  h+=`<div style="margin-top:14px"><button class="btn alt" id="ics"><img class="ic" src="/app/ic/calendar.png" alt=""> Add the whole season to my calendar</button></div>`;
  $('main').innerHTML=h;
  document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{st.filter=b.dataset.f;render()});
  document.querySelectorAll('[data-cal]').forEach(b=>b.onclick=()=>{st.cal=b.dataset.cal==='1';render()});
  document.querySelectorAll('[data-cm]').forEach(b=>b.onclick=()=>{st.calM=(st.calM||0)+(+b.dataset.cm);render()});
  if($('pastT'))$('pastT').onclick=()=>{st.past=!st.past;render()};
  $('ics').onclick=()=>downloadIcs(all.filter(e=>!e.cancelled),TM.short+' '+TM.label);
  document.querySelectorAll('[data-ev]').forEach(b=>b.onclick=()=>openEvent(b.dataset.ev))}
function calView(all,offs){const t=new Date();const base=new Date(t.getFullYear(),t.getMonth()+(st.calM||0),1);const y=base.getFullYear(),m=base.getMonth();
  const first=new Date(y,m,1),start=new Date(first);start.setDate(1-first.getDay());const today=ymd(new Date());
  let h=`<div class="card cal"><div class="calh"><button class="chip" data-cm="-1" aria-label="Previous month">‹</button><b>${MONTHS[m]} ${y}</b><button class="chip" data-cm="1" aria-label="Next month">›</button></div><div class="calg">${['S','M','T','W','T','F','S'].map(x=>`<div class="cdw">${x}</div>`).join('')}`;
  for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);const s=ymd(d);const evs=all.filter(e=>e.date===s);const off=offs.find(o=>s>=o.from&&s<=o.to);
    if(i>=35&&d.getMonth()!==m)break;
    h+=`<div class="cd ${d.getMonth()!==m?'om':''} ${s===today?'td':''} ${off?'offd':''}"><div class="cn">${d.getDate()}</div>${evs.map(e=>`<button class="ce ${e.type==='game'?'g':'p'} ${e.cancelled?'x':''}" data-ev="${esc(e.id)}">${e.type==='game'?(logo(e.logo)?`<img src="${logo(e.logo)}" alt="">`:'')+t12(e.start).replace(/\s?[AP]M/,''):e.type==='event'?esc(e.short||'Event'):'Prac'}</button>`).join('')}${off&&!evs.length?`<div class="co">${off.kind==='bye'?'No game':'Off'}</div>`:''}</div>`}
  h+=`</div><div class="calk"><span><i class="g"></i>Game</span><span><i class="p"></i>Practice</span><span><i class="o"></i>Off / no game</span></div></div>`;
  const mo=offs.filter(o=>pd(o.from).getMonth()===m||pd(o.to).getMonth()===m);if(mo.length)h+=mo.map(offRow).join('');
  return h}
function openEvent(id){const e=events().find(x=>x.id===id);if(!e)return;
  const bg=document.createElement('div');bg.className='sheet-bg';document.body.appendChild(bg);
  const draw=()=>{const r=resultOf(e),c=counts(e.id),past=e.date<ymd(new Date()),where=e.type==='game'?e.gym:e.loc;
    const named=Object.values(st.rsvp).reduce((n,d)=>n,0);
    bg.innerHTML=`<div class="sheet"><div class="grab"></div>
     <div class="ty ${e.type==='game'?'g':'p'}" style="font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase">${e.type==='game'?'Game':e.type==='event'?'Team event':'Practice'}${e.cancelled?' · Cancelled':''}</div>
     <h2 class="disp" style="font-size:34px;margin:4px 0;display:flex;align-items:center;gap:10px">${e.type==='game'&&logo(e.logo)?`<img src="${logo(e.logo)}" style="width:44px;height:44px;object-fit:contain" alt="">`:''}<span class="skw">${evTitle(e)}</span></h2>
     ${r?`<div class="res ${r.c==='W'?'w':r.c==='L'?'l':''}" style="font-size:30px">${r.c==='W'?'Win':r.c==='L'?'Loss':'Tie'} ${r.u}-${r.o}</div>`:''}
     ${e.video&&/^https:\/\//.test(e.video)?`<a href="${esc(e.video)}" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;gap:10px;margin:12px 0;padding:14px;border-radius:14px;background:#c4302b;color:#fff;font-weight:900;font-size:18px;text-decoration:none"><img class="ic" src="/app/ic/film.png" alt=""> Watch the game</a>`:''}
     <dl class="kv"><dt>When</dt><dd>${longDate(e.date)}<br>${t12(e.start)}${e.end?' – '+t12(e.end):''}</dd>
      <dt>Where</dt><dd>${esc(where||'')}${e.court?' · Court '+esc(e.court):''}${e.addr?`<br><span class="mute small">${esc(e.addr)}</span>`:''}</dd>
      ${e.type==='game'&&arriveBy(e)?`<dt>Arrive by</dt><dd><b>${arriveBy(e)}</b></dd>`:''}
      ${e.type==='game'?`<dt>Jersey</dt><dd>${jersey(e,true)}<div class="small mute" style="margin-top:4px">We’re the ${e.ha==='HOME'?'home team, so we wear the light side':'away team, so we wear the dark side'}. Undershirts are optional: white or ${esc(TM.dark||e.jersey||'black')}.</div></dd>${e.court?`<dt>Court</dt><dd><b style="font-size:18px">Court ${esc(e.court)}</b></dd>`:''}${e.opp?`<dt>Opponent</dt><dd>${esc(e.opp)}${e.oppRec?` <span class="mute">(${esc(e.oppRec)})</span>`:''}</dd>`:''}`:''}
      ${e.note?`<dt>Note</dt><dd>${esc(e.note)}</dd>`:''}</dl>
     <div class="row">${where?`<a class="btn alt" href="${mapUrl((where||'')+' '+(TM.city||'CA'))}" target="_blank" rel="noopener"><img class="ic" src="/app/ic/court.png" alt=""> Directions</a>`:''}<button class="btn alt" id="eIcs"><img class="ic" src="/app/ic/calendar.png" alt=""> Add to calendar</button></div>
     ${!past&&!e.cancelled?`<div class="h">Can you make it?</div>${myPlayers().map(p=>{const s=rsvpOf(e.id,p);return `<div class="rsvp"><div class="who">${esc(p)}${coachSet(e.id,p)?`<div class="small mute">${esc(coachSet(e.id,p))} marked this</div>`:''}</div><div class="seg"><button class="y ${s==='y'?'on':''}" data-p="${esc(p)}" data-s="y">Going</button><button class="m ${s==='m'?'on':''}" data-p="${esc(p)}" data-s="m">Maybe</button><button class="n ${s==='n'?'on':''}" data-p="${esc(p)}" data-s="n">Can’t go</button></div></div>`}).join('')}
      <div class="avail"><div><b style="color:var(--ok)">Going ${c.y.length}</b>${c.y.map(esc).join('<br>')||'<span class="mute">—</span>'}</div><div><b style="color:var(--maybe)">Maybe ${c.m.length}</b>${c.m.map(esc).join('<br>')||'<span class="mute">—</span>'}</div><div><b style="color:var(--bad)">Can’t ${c.n.length}</b>${c.n.map(esc).join('<br>')||'<span class="mute">—</span>'}</div></div>`:''}
     <button class="btn full alt" id="eX" style="margin-top:16px">Close</button></div>`;
    bg.querySelector('#eX').onclick=()=>bg.remove();bg.onclick=ev=>{if(ev.target===bg)bg.remove()};
    bg.querySelector('#eIcs').onclick=()=>downloadIcs([e],evTitle(e).replace(/&[^;]+;/g,''));
    bg.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{const p=b.dataset.p,s=b.dataset.s;const cur=rsvpOf(e.id,p);const val=cur===s?'':s;
      const d=st.rsvp[st.user.uid]=st.rsvp[st.user.uid]||{r:{}};d.r=d.r||{};d.r[e.id]=d.r[e.id]||{};if(val)d.r[e.id][p]=val;else delete d.r[e.id][p];draw();if(d.cb&&d.cb[e.id])delete d.cb[e.id][p];
      try{await FB.fs.doc(`teams/${K}/rsvp/${st.user.uid}`).set({by:st.member.name,at:Date.now(),r:{[e.id]:{[p]:val?val:firebase.firestore.FieldValue.delete()}},cb:{[e.id]:{[p]:firebase.firestore.FieldValue.delete()}}},{merge:true})}catch(x){toast('Didn’t save — check your connection.')}})};
  draw()}
function icsEsc(s){return String(s||'').replace(/[\\,;]/g,m=>'\\'+m).replace(/\n/g,'\\n')}
function icsDT(date,hm){return date.replace(/-/g,'')+'T'+(hm||'00:00').replace(':','')+'00'}
function addMin(hm,m){let [h,x]=hm.split(':').map(Number);x+=h*60+m;return String(Math.floor(x/60)%24).padStart(2,'0')+':'+String(x%60).padStart(2,'0')}
function downloadIcs(list,name){const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MVYB Hoops//EN','CALSCALE:GREGORIAN',
  'BEGIN:VTIMEZONE','TZID:America/Los_Angeles','BEGIN:STANDARD','DTSTART:19701101T020000','RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU','TZOFFSETFROM:-0700','TZOFFSETTO:-0800','END:STANDARD','BEGIN:DAYLIGHT','DTSTART:19700308T020000','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU','TZOFFSETFROM:-0800','TZOFFSETTO:-0700','END:DAYLIGHT','END:VTIMEZONE'];
  list.forEach(e=>{const t=(e.type==='game'?`${TM.short}: ${e.ha==='HOME'?'vs':'@'} ${e.oppShort||e.opp}`:e.type==='event'?`${TM.short}: ${e.title||'Team event'}`:`${TM.short} practice`);
    L.push('BEGIN:VEVENT','UID:'+e.id+'@mvyb-hoops','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART;TZID=America/Los_Angeles:'+icsDT(e.date,e.start),'DTEND;TZID=America/Los_Angeles:'+icsDT(e.date,e.end||addMin(e.start,60)),
      'SUMMARY:'+icsEsc(t),'LOCATION:'+icsEsc(e.type==='game'?[e.gym,e.court?'Court '+e.court:''].filter(Boolean).join(' '):e.loc),'DESCRIPTION:'+icsEsc(e.type==='game'?'Wear '+(e.jersey||''):(e.note||'')),'END:VEVENT')});
  L.push('END:VCALENDAR');const blob=new Blob([L.join('\r\n')],{type:'text/calendar'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(name||'schedule').replace(/[^\w\- ]+/g,'')+'.ics';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}

/* ---------------- news ---------------- */
const GUIDE={
 buf:{ball:'Size 6 (28.5") — intermediate',fmt:'Four 8-minute running quarters. The clock stops for every whistle in the last 2 minutes unless a team is up by 15+. Regular-season ties go to a free-throw shootout.',time:'Every player who’s there plays at least 2 full quarters. With 7+ players, nobody plays more than 3, and subs only happen in the 4th quarter.',d:'Man-to-man only. Full-court man pressing is allowed unless a team is up by 15+.',ft:'Two shots starting with the 5th team foul each quarter (fouls reset every quarter).'},
 nug:{ball:'Size 5 (27.5") — youth',fmt:'Four 8-minute running quarters. The clock stops for every whistle in the last 2 minutes unless a team is up by 15+. Regular-season ties go to a free-throw shootout.',time:'Every player who’s there plays at least 2 full quarters. With 7+ players, nobody plays more than 3, and subs only happen in the 4th quarter.',d:'Man-to-man only, played inside the 3-point line (out to half court in the 4th quarter). No traps, double teams or zones.',ft:'Two shots starting with the 5th team foul each quarter (fouls reset every quarter). Shooter may cross the line once the ball hits the rim.'},
 lal:{ball:'Size 5 (27.5") — youth; games use 8-foot rims',fmt:'Five 5-minute running quarters, no overtime. Coaches run the game; the league may provide referees.',time:'The bench clears every quarter so nobody sits two quarters in a row.',d:'Man-to-man with colored wristbands to show who guards whom. Defenders stay behind the 3-point line unless guarding the ball, and can’t steal off the dribble except inside the key.',ft:'No free throws — one point is awarded for each team foul starting with the 5th in a quarter.'}};
function guideHtml(){const g=GUIDE[K];if(!g)return '';const offs=offList().filter(o=>o.to>=ymd(new Date()));const ev=events().filter(e=>e.type==='game');
  const first=ev[0],last=ev[ev.length-1];
  return `<details class="card guide" ${localStorage.getItem('guide.'+K)==='closed'?'':'open'}><summary><span class="pk">Season guide · MVYB rules</span><b>What families need to know</b></summary>
   <div class="gi"><span>🏀</span><div><b>Game ball</b>${esc(g.ball)} — handy if you’re buying one for practice at home.</div></div>
   <div class="gi"><span><img class="gic" src="/app/ic/jersey.png" alt=""></span><div><b>Jerseys</b>Reversible. The <b>home</b> team wears the light side (${esc(TM.light||'light')}), the <b>away</b> team wears the dark side (${esc(TM.dark||'dark')}). Each game on the Schedule tab tells you which side. Undershirts are optional: white or ${esc(TM.dark||'black')}.</div></div>
   <div class="gi"><span><img class="gic" src="/app/ic/court.png" alt=""></span><div><b>Courts</b>Games are at different gyms and courts every week — check the Schedule for the gym and court number.</div></div>
   ${first?`<div class="gi"><span><img class="gic" src="/app/ic/calendar.png" alt=""></span><div><b>Key dates</b>${ev.length} games posted so far: ${longDate(first.date)} through ${longDate(last.date)}.${offs.length?' Off: '+offs.map(o=>esc(o.label)+' ('+(o.from===o.to?shortD(o.from):shortD(o.from)+'–'+shortD(o.to))+')').join(', ')+'.':''} New games show up here as soon as the league posts them.</div></div>`:''}
   ${(st.feed||{}).gymThru?`<div class="gi"><span><img class="gic" src="/app/ic/gym.png" alt=""></span><div><b>Practice gym</b>MVYB awards indoor practice space one month at a time through a lottery, so practices are set through ${longDate(st.feed.gymThru)}. The next month’s times show up on the Schedule as soon as the league assigns them — watch for the alert.</div></div>`:''}
   <div class="gi"><span><img class="gic" src="/app/ic/rsvp.png" alt=""></span><div><b>Practice counts</b>One practice a week is required to be eligible for the game. MVYB allows at most 3 team activities a week (practices + games).</div></div>
   <div class="gi"><span><img class="gic" src="/app/ic/time.png" alt=""></span><div><b>Game format</b>${esc(g.fmt)}</div></div>
   <div class="gi"><span><img class="gic" src="/app/ic/playtime.png" alt=""></span><div><b>Playing time</b>${esc(g.time)} Arriving after the 1st quarter without telling the coach can mean less time.</div></div>
   <div class="gi"><span><img class="gic" src="/app/ic/defense.png" alt=""></span><div><b>Defense</b>${esc(g.d)}</div></div>
   <div class="gi"><span><img class="gic" src="/app/ic/fouls.png" alt=""></span><div><b>Fouls</b>${esc(g.ft)}</div></div>
   <div class="gi"><span><img class="gic" src="/app/ic/stands.png" alt=""></span><div><b>In the stands</b>Parents and spectators follow the MVYB Code of Conduct — the site supervisor can ask anyone who doesn’t to leave.</div></div></details>`}
function shortD(s){const d=pd(s);return (d.getMonth()+1)+'/'+d.getDate()}
const KIND={team:'Team news',league:'League news',picture:'Picture day',change:'Schedule change',reminder:'Reminder',game:'Game recap'};
function vNews(){const P=st.posts.slice().sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0)||(b.at||0)-(a.at||0));
  if(P.length){const mx=Math.max(...P.map(p=>p.at||0));if(mx>st.seenPosts){st.seenPosts=mx;localStorage.setItem('seen.'+K,mx);setTimeout(()=>{const t=document.querySelector('.tabs');if(t)t.outerHTML=tabsBar();document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{st.view=b.dataset.tab;localStorage.setItem('tv.'+K,st.view);render();window.scrollTo(0,0)})},0)}}
  $('main').innerHTML=guideHtml()+(P.length?P.map(p=>`<article class="card post">${p.pinned?'<span class="pin">📌 Pinned</span>':''}<div class="pk">${esc(KIND[p.kind]||'News')} · ${ago(p.at||0)}</div><h3>${esc(p.title||'')}</h3><div class="body">${linkify(p.body||'')}</div>
     ${(p.files||[]).length?`<div class="atts">${p.files.map((f,i)=>`<button data-post="${esc(p.id)}" data-fi="${i}" aria-label="Open ${esc(f.name)}"><img data-thumb="${esc(f.thumb||'')}" alt=""></button>`).join('')}</div>`:''}
</article>`).join(''):`<div class="empty">No news yet. Team updates, league news and picture day info will show up here.</div>`);
  const gd=document.querySelector('details.guide');if(gd)gd.ontoggle=()=>localStorage.setItem('guide.'+K,gd.open?'open':'closed');
  document.querySelectorAll('img[data-thumb]').forEach(async im=>{const id=im.dataset.thumb;if(!id)return;im.src=await fileData(id)});
  document.querySelectorAll('[data-post]').forEach(b=>b.onclick=()=>openFile(st.posts.find(p=>p.id===b.dataset.post),+b.dataset.fi))}
const FCACHE={};
async function fileData(id){if(FCACHE[id])return FCACHE[id];try{const s=await FB.db.doc(`teams/${K}/files/${id}`).get();FCACHE[id]=s.exists?s.data().data:''}catch(e){FCACHE[id]=''}return FCACHE[id]}
async function openFile(p,i){const f=p.files[i];const v=document.createElement('div');v.className='viewer';v.innerHTML=`<button class="x">Close</button><div style="color:#fff;text-align:center;margin:-36px 0 10px;font-weight:700">${esc(f.name)}</div><div id="vImgs"></div>${f.pdf?`<div style="text-align:center;margin:14px"><button class="btn c1" id="vPdf">Open the original PDF</button></div>`:''}`;
  document.body.appendChild(v);document.body.style.overflow='hidden';v.querySelector('.x').onclick=()=>{v.remove();document.body.style.overflow=''};
  const box=v.querySelector('#vImgs');for(const id of (f.pages||[f.thumb])){const im=document.createElement('img');im.alt='';box.appendChild(im);im.src=await fileData(id)}
  if(f.pdf)v.querySelector('#vPdf').onclick=async()=>{const d=await fileData(f.pdf);if(!d)return toast('PDF not available');const b=await (await fetch(d)).blob();const u=URL.createObjectURL(b);window.open(u,'_blank')||(location.href=u)}}

/* ---------------- team ---------------- */
function vTeam(){const R=(st.roster&&st.roster.players)||[],f=st.feed||{};
  $('main').innerHTML=`<div class="card" style="display:flex;gap:14px;align-items:center"><img src="logo.png" style="width:72px;height:72px;object-fit:contain" alt=""><div><div class="disp" style="font-size:28px"><span class="skw">${esc(TM.name)}</span></div><div class="mute small">${esc(TM.division)} · MVYB Winter 2026–27</div><div class="small" style="margin-top:4px"><b>Coach${(f.coach||TM.coach).includes('/')?'es':''}:</b> ${esc(f.coach||TM.coach)}</div></div></div>
   ${(f.slots||[]).length?`<div class="h">Practice</div><div class="card">${f.slots.map(s=>`<div style="margin:2px 0"><b>${esc(s.day)}s</b> · ${t12(s.start)} – ${t12(s.end)}<br><span class="mute small">${esc(s.loc)}</span></div>`).join('')}<div class="small mute" style="margin-top:6px">Changes and cancellations show on the Schedule tab.</div></div>`:''}
   ${GUIDE[K]?`<div class="h">Quick facts</div><div class="card"><div><b>Game ball:</b> ${esc(GUIDE[K].ball)}</div><div><b>Jerseys:</b> home = ${esc(TM.light||'light')}, away = ${esc(TM.dark||'dark')}</div>${(f.arrive)?`<div><b>Arrive:</b> ${esc(f.arrive)} minutes before every game</div>`:''}</div>`:''}
   <div class="h">Roster</div>${R.length?`<div class="roster">${R.map(p=>`<div class="pl"><div class="n">${esc(p.num||'')}</div><div><b>${esc(p.n)}</b></div></div>`).join('')}</div>`:'<div class="empty">Roster coming soon.</div>'}
   ${f.info?`<div class="h">Team info</div><div class="card"><div class="body" style="white-space:pre-wrap">${linkify(f.info)}</div></div>`:''}`}

/* ---------------- standings ---------------- */
function vStand(){const s=st.season||{},rec=s.rec||{w:0,l:0,t:0,pf:0,pa:0},R=s.results||[],S=s.standings||[],anyT=S.some(r=>r.t>0);
  $('main').innerHTML=`<div class="card" style="display:flex;align-items:center;gap:18px"><div><div class="small mute" style="font-weight:800;letter-spacing:.1em;text-transform:uppercase">Record</div><div class="big">${rec.w}-${rec.l}${rec.t?'-'+rec.t:''}</div></div>
    <div class="small"><div><b>${rec.pf}</b> points for</div><div><b>${rec.pa}</b> points against</div>${S.length&&(rec.w+rec.l+rec.t)?`<div>${ordinal(S.findIndex(x=>x.us)+1)} in ${esc(s.div||'division')}</div>`:''}</div></div>
   <div class="h">Results</div>${R.length?R.map(r=>`<div class="ev" style="cursor:default"><div class="dt"><div class="mo">${MON[pd(r.date).getMonth()]}</div><div class="d">${pd(r.date).getDate()}</div></div><div class="eb"><div class="ti">${logo(r.logo)?`<img src="${logo(r.logo)}" alt="">`:''}${r.ha==='HOME'?'vs':'@'} ${esc(r.opp)}</div></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px"><div class="res ${r.us>r.them?'w':r.us<r.them?'l':''}">${r.us>r.them?'W':r.us<r.them?'L':'T'} ${r.us}-${r.them}</div>${r.video&&/^https:\/\//.test(r.video)?`<a href="${esc(r.video)}" target="_blank" rel="noopener" style="background:#c4302b;color:#fff;font-weight:800;font-size:13px;padding:6px 10px;border-radius:999px;text-decoration:none;white-space:nowrap"><img class="ic" src="/app/ic/film.png" alt=""> Watch</a>`:''}</div></div>`).join(''):'<div class="empty">No games played yet.</div>'}
   <div class="h">${esc(s.div||'Division')} standings</div>${S.length?`<div class="card" style="padding:6px 10px"><table class="st"><thead><tr><th>#</th><th>Team</th><th>W</th><th>L</th>${anyT?'<th>T</th>':''}<th>PCT</th><th>+/-</th></tr></thead><tbody>${S.map((r,i)=>`<tr class="${r.us?'us':''}" data-tm="${esc(r.id||'')}" style="cursor:pointer"><td>${i+1}</td><td class="tm">${logo(r.logo)?`<img src="${logo(r.logo)}" alt="">`:''}<span style="text-decoration:underline;text-decoration-color:rgba(0,0,0,.2);text-underline-offset:3px">${esc(r.name)}</span></td><td>${r.w}</td><td>${r.l}</td>${anyT?`<td>${r.t||0}</td>`:''}<td>${r.gp?r.pct.toFixed(3).replace(/^0/,''):'—'}</td><td>${r.pd>0?'+':''}${r.pd}</td></tr>`).join('')}</tbody></table><div class="small mute" style="margin:6px 2px">Tap a team to see its roster, schedule and results.${s.updated?` Updated ${esc(s.updated)}.`:''}</div></div>`:'<div class="empty">Standings show up once the league posts them.</div>'}`;
  document.querySelectorAll('#main tr[data-tm]').forEach(tr=>tr.onclick=()=>{if(tr.dataset.tm)openTeam(tr.dataset.tm)})}
function openTeam(id){const T=(st.season&&st.season.teams||{})[id];if(!T)return;const row=(st.season.standings||[]).find(r=>r.id===id)||{w:0,l:0,t:0};
  const bg=document.createElement('div');bg.className='sheet-bg';document.body.appendChild(bg);
  bg.innerHTML=`<div class="sheet"><div class="grab"></div>
   <div style="display:flex;align-items:center;gap:12px;margin:4px 0 6px">${logo(T.logo)?`<img src="${logo(T.logo)}" alt="" style="width:56px;height:56px;object-fit:contain">`:''}<div><h2 class="disp" style="font-size:28px;margin:0"><span class="skw">${esc(T.full||T.name)}</span></h2><div class="small mute">${row.w}-${row.l}${row.t?'-'+row.t:''}${row.us?' · that’s us':''}</div></div></div>
   <div class="h">Schedule &amp; results</div>
   ${(T.games||[]).length?T.games.map(g=>`<div class="ev" style="cursor:default"><div class="dt"><div class="mo">${MON[pd(g.d).getMonth()]}</div><div class="d">${pd(g.d).getDate()}</div></div><div class="eb"><div class="ti">${logo(g.ol)?`<img src="${logo(g.ol)}" alt="">`:''}${g.h?'vs':'@'} ${esc(g.opp)}</div>${g.t||g.cx?`<div class="small mute">${g.t?t12(g.t):''}${g.cx?' · cancelled':''}</div>`:''}</div>${g.u!=null&&g.o!=null?`<div class="res ${g.u>g.o?'w':g.u<g.o?'l':''}">${g.u>g.o?'W':g.u<g.o?'L':'T'} ${g.u}-${g.o}</div>`:''}</div>`).join(''):'<div class="empty">No games posted for this team yet.</div>'}
   <div class="h">Roster${(T.roster||[]).length?` (${T.roster.length})`:''}</div>
   ${(T.roster||[]).length?`<div class="card" style="columns:2">${T.roster.map(n=>`<div style="padding:3px 0">${esc(n)}</div>`).join('')}</div>`:'<div class="empty">No roster on file.</div>'}
   <button class="btn ghost" style="width:100%;margin-top:14px" data-x>Close</button></div>`;
  const close=()=>bg.remove();bg.onclick=e=>{if(e.target===bg)close()};bg.querySelector('[data-x]').onclick=close}
function ordinal(n){if(n<1)return '';const s=['th','st','nd','rd'],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])}

/* ---------------- me ---------------- */
function vMe(){const m=st.member,u=st.user,ps=FB.pushState();
  if(m.coach&&m.virtual){const R=(st.roster&&st.roster.players)||[];
    $('main').innerHTML=`<div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px"><div><div class="small mute" style="font-weight:800;letter-spacing:.1em;text-transform:uppercase">Coach · parent view</div><div style="font-size:18px;font-weight:800">${esc(m.name)}</div><div class="mute small">${esc(u.email||'')}</div></div><button class="btn alt" id="mOut2" style="color:var(--bad);border-color:var(--bad)">Sign out</button></div></div>
     <div class="h">Got a player on this team?</div><div class="card"><p style="margin:0 0 8px">Pick your kid(s) and you’ll RSVP and get alerts like every other family.</p>
     ${R.length?R.map((p,i)=>`<label class="ck2"><input type="checkbox" value="${esc(p.n)}"> #${esc(p.num||'')} ${esc(p.n)}</label>`).join(''):'<p class="mute small">Roster isn’t published yet.</p>'}
     <button class="btn" id="mMine" style="margin-top:10px">I’m their parent</button><div id="mM" class="err"></div></div>
     <a class="btn alt" href="../coach/" style="margin-top:8px">Back to the Coaches’ Hub</a>`;
    $('mOut2').onclick=()=>FB.auth.signOut();
    $('mMine').onclick=async()=>{const pl=[...document.querySelectorAll('.ck2 input:checked')].map(x=>x.value);if(!pl.length){$('mM').textContent='Pick at least one player.';return}
      const ref=FB.db.doc(`teams/${K}/members/${u.uid}`);try{await ref.set({uid:u.uid,name:m.name,rel:'Parent',players:pl,phone:'',email:u.email||'',status:'pending',coach:true,at:Date.now()});await ref.update({status:'ok',okBy:u.uid,okAt:Date.now()});toast('You’re set up as a parent too')}catch(x){$('mM').textContent=FB.errText(x)}};
    return}
  $('main').innerHTML=`<div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px"><div><div class="small mute" style="font-weight:800;letter-spacing:.1em;text-transform:uppercase">Signed in</div><div style="font-size:18px;font-weight:800">${esc(m.name)}</div><div class="mute small">${esc(u.email||'')} · ${esc(m.rel||'')}</div></div><button class="btn alt" id="mOut2" style="color:var(--bad);border-color:var(--bad)">Sign out</button></div>
    <label for="mP">Your player(s)</label><input id="mP" value="${esc((m.players||[]).join(', '))}"><div class="small mute" style="margin-top:4px">Separate names with a comma.</div>
    <label for="mPh">Mobile (only coaches see it)</label><input id="mPh" type="tel" value="${esc(m.phone||'')}"><button class="btn" id="mSave" style="margin-top:12px">Save</button><span id="mM" class="okm"></span></div>
   <div class="h">Alerts</div><div class="card">${ps==='unsupported'?(isIOS()&&!isStandalone()?'To get alerts on iPhone, first add this app to your Home Screen (Share → Add to Home Screen), then open it from there and come back here.':'This browser can’t show alerts. Try Chrome or Safari, added to your home screen.'):ps==='granted'&&localStorage.getItem('push.'+K)?'<b>✔ Alerts are on</b> for game days, schedule changes and team news.<div class="small mute" style="margin-top:4px">To turn them off, use your phone’s notification settings.</div>':ps==='denied'?'Alerts are blocked for this app. Turn them on in your phone’s settings for this site, then come back.':`Get a heads-up for game days, schedule changes and team news.<div style="margin-top:10px"><button class="btn c1" id="mPush"><img class="ic" src="/app/ic/alerts.png" alt=""> Turn on alerts</button></div>`}<div class="small mute" style="margin-top:8px;line-height:1.45"><b>When reminders come:</b> practices 4 hours before (early-morning practices the night before at 7 PM) · games before 10:30 AM the night before at 7 PM · late-morning games at 8 AM that day · afternoon & evening games 2 hours before arrival time. Nothing between 9 PM and 7 AM.</div><div id="pM" class="err"></div></div>
   ${installTip()}
   ${(TM.others||[]).length?`<div class="h">Other MVYB teams</div><div class="row">${TM.others.map(o=>`<a class="btn alt" href="../${o.path}/">${esc(o.short)} · ${esc(o.label)}</a>`).join('')}</div>`:''}
   <div style="margin-top:22px" class="row">${m.coach?'<a class="btn alt" href="../coach/">Coaches’ Hub</a>':''}<button class="btn alt" id="mOut">Sign out</button></div>`;
  $('mSave').onclick=async()=>{const pl=$('mP').value.split(',').map(s=>s.trim()).filter(Boolean);if(!pl.length)return;try{await FB.db.doc(`teams/${K}/members/${u.uid}`).update({players:pl,phone:$('mPh').value.trim()});$('mM').textContent=' Saved'}catch(x){$('mM').className='err';$('mM').textContent=' '+FB.errText(x)}};
  $('mOut').onclick=()=>FB.auth.signOut();$('mOut2').onclick=()=>FB.auth.signOut();
  if($('mPush'))$('mPush').onclick=async()=>{try{await FB.enablePush(K,st.sw);localStorage.setItem('push.'+K,'1');toast('Alerts are on');render()}catch(x){$('pM').textContent=x.code==='denied'?'Alerts were blocked. You can allow them in your phone’s settings.':x.code==='unsupported'?'This browser can’t do alerts.':'Couldn’t turn on alerts ('+(x.code||x.message||'error')+'). The coaches may still be finishing setup.'}}}

boot();
