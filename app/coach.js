/* ===== MVYB Hoops — coach-app additions (runs inside the Coaches' Hub) ===== */
const SITE_BASE=new URL('../',location.href).href;
const TPATH={buf:'buffs',nug:'nuggets',lal:'lakers'};
let SCOUT_LOADED=false;

/* ---------- files: open printouts in a new tab, share or save pictures ---------- */
const DLSHIM={save:async({filename,data})=>{
  const blob=data instanceof Blob?data:new Blob([data]);
  if(/html/.test(blob.type)){printScreen(filename.replace(/\.html?$/i,'').replace(/[_-]+/g,' '),await blob.text());return}
  const file=new File([blob],filename,{type:blob.type||'application/octet-stream'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:filename});return}catch(e){if(e&&e.name==='AbortError')throw {code:'declined'}}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}};

/* ---------- in-app print screen: preview, Back to the Hub, Print (no new tab, so an installed iPhone app never gets stuck) ---------- */
(()=>{const st=document.createElement('style');st.textContent=`#prOv{position:fixed;inset:0;z-index:9999;background:#5c5c5c;display:flex;flex-direction:column}
#prOv .prbar{display:flex;align-items:center;gap:8px;padding:8px 10px;padding-top:max(8px,env(safe-area-inset-top));background:#fff;color:#111;border-bottom:1px solid #ddd}
#prOv .prbar b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;text-align:center}
#prOv .prbar button{font:inherit;font-weight:800;font-size:15px;padding:9px 14px;border-radius:10px;border:1px solid #ccc;background:#fff;color:#111;cursor:pointer}#prOv .prbar #prGo{background:#111;color:#fff;border-color:#111}
#prOv .prwrap{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:8px}#prOv .prsz{position:relative;overflow:hidden;margin:0 auto 12px}
#prOv iframe{border:0;background:#fff;transform-origin:0 0;display:block;box-shadow:0 2px 10px rgba(0,0,0,.35)}
html.prOpen,html.prOpen body{overflow:hidden}
@media print{html.prOpen body>*:not(#prOv){display:none!important}#prOv{position:static;background:#fff}#prOv .prbar{display:none}#prOv .prwrap{padding:0;overflow:visible}#prOv iframe{transform:none!important;box-shadow:none}}`;document.head.appendChild(st)})();
function printScreen(title,html){let ov=document.getElementById('prOv');if(ov)ov.remove();
  ov=document.createElement('div');ov.id='prOv';
  ov.innerHTML=`<div class="prbar"><button id="prBack">← Back to the Hub</button><b>${esc(title)}</b><button id="prGo">🖨 Print</button></div><div class="prwrap" id="prWrap"><div class="prsz"><iframe id="prFr" title="${esc(title)}"></iframe></div></div>`;
  document.body.appendChild(ov);document.documentElement.classList.add('prOpen');
  const fr=ov.querySelector('#prFr'),wrap=ov.querySelector('#prWrap'),W=/size:\s*letter\s+landscape|landscape/i.test(html.slice(0,4000))?1056:816;
  const fit=()=>{const vw=wrap.clientWidth-16,sc=Math.min(1,vw/W);let h=1100;try{h=Math.max(400,fr.contentDocument.documentElement.scrollHeight)}catch(e){}
    fr.style.width=W+'px';fr.style.height=h+'px';fr.style.transform=`scale(${sc})`;fr.parentNode.style.height=(h*sc)+'px';fr.parentNode.style.width=(W*sc)+'px'};
  const go=()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){window.print()}};
  const close=()=>{ov.remove();document.documentElement.classList.remove('prOpen');window.removeEventListener('resize',fit)};
  ov.querySelector('#prBack').onclick=close;ov.querySelector('#prGo').onclick=go;window.addEventListener('resize',fit);
  fr.onload=()=>{fit();setTimeout(fit,300);setTimeout(fit,1200)};
  fr.srcdoc=html}

/* ---------- dictation with the browser's own speech recognition ---------- */
const DICTSHIM=(()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return null;
  const L={p:[],f:[],s:[]};let rec=null;const on=(k,f)=>{L[k].push(f);return()=>{L[k]=L[k].filter(x=>x!==f)}};
  const emit=(k,v)=>L[k].slice().forEach(f=>{try{f(v)}catch(e){}});
  return{onPartial:f=>on('p',f),onFinal:f=>on('f',f),onState:f=>on('s',f),
    start:()=>new Promise((res,rej)=>{try{rec=new SR();rec.lang='en-US';rec.continuous=true;rec.interimResults=true;
      rec.onresult=e=>{let part='';for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i];if(r.isFinal)emit('f',{text:r[0].transcript.trim()});else part+=r[0].transcript}if(part)emit('p',{text:part})};
      rec.onerror=e=>{if(e.error==='not-allowed'){emit('s',{state:'idle',reason:'not_granted'})}};
      rec.onend=()=>{emit('s',{state:'idle',reason:'stopped'});rec=null};
      rec.onstart=()=>{emit('s',{state:'listening'});res()};rec.start()}catch(e){rej({code:'unavailable'})}}),
    stop:async()=>{if(rec)rec.stop()}}})();

/* ---------- coach sign-in gate ---------- */
function coachGate(){return new Promise(resolve=>{
  const ov=document.createElement('div');ov.id='cgate';ov.innerHTML=`<div class="cg"><img src="../coach/icon-192.png" alt="" style="width:84px;height:84px;border-radius:18px"><h1>Coaches’ Hub</h1><p>Coaches only. Sign in with the account Niko set up for you.</p>
    ${FB.googleOK?'<button class="btn" id="cgG">Continue with Google</button><div class="cgor">or</div>':''}
    <input id="cgE" type="email" placeholder="Email" autocomplete="email"><input id="cgP" type="password" placeholder="Password" autocomplete="current-password">
    <button class="btn ghost" id="cgGo">Sign in with email</button><button class="cglink" id="cgNew">First time with email? Set up my password</button><button class="cglink" id="cgR">Forgot password?</button><div id="cgM" class="cgm"></div></div>`;
  const css=document.createElement('style');css.textContent=`#cgate{position:fixed;inset:0;z-index:100;background:#0f1013;display:flex;align-items:center;justify-content:center;padding:20px}#cgate .cg{background:#fff;color:#15171b;border-radius:18px;padding:24px;max-width:380px;width:100%;text-align:center}#cgate h1{margin:10px 0 4px;font-size:26px}#cgate p{color:#666;margin:0 0 14px}#cgate input{width:100%;margin:6px 0;padding:12px;border:1px solid #ddd;border-radius:10px;font:inherit}#cgate .btn{width:100%;margin-top:6px}.cgor{color:#999;font-size:12px;margin:10px 0 4px}.cglink{border:0;background:none;color:#666;text-decoration:underline;margin-top:8px}.cgm{color:#b3261e;margin-top:8px;font-size:14px}`;
  let shown=false;const show=m=>{if(!shown){document.body.appendChild(css);document.body.appendChild(ov);shown=true;
      if(ov.querySelector('#cgG'))ov.querySelector('#cgG').onclick=async()=>{try{await FB.signInGoogle()}catch(e){ov.querySelector('#cgM').textContent=FB.errText(e)}};
      ov.querySelector('#cgGo').onclick=async()=>{try{await FB.signInEmail(ov.querySelector('#cgE').value,ov.querySelector('#cgP').value)}catch(e){ov.querySelector('#cgM').textContent=FB.errText(e)}};
      ov.querySelector('#cgNew').onclick=async()=>{const e=ov.querySelector('#cgE').value,p=ov.querySelector('#cgP').value;const m=ov.querySelector('#cgM');if(!e||p.length<6){m.textContent='Type your email and a new password (6+ characters) first.';return}
        try{const r=await FB.coachPassword(e,p);m.textContent=r==='reset'?`That email already has an account (from Google). We emailed ${e} a link — open it, set your password, then sign in here.`:`Almost done — we emailed ${e} a link to confirm it’s you. Tap it, then come back and reload.`}catch(x){m.textContent=FB.errText(x)}};
      ov.querySelector('#cgR').onclick=async()=>{const e=ov.querySelector('#cgE').value;if(!e){ov.querySelector('#cgM').textContent='Type your email first.';return}try{await FB.reset(e);ov.querySelector('#cgM').textContent='Reset link sent — check your email.'}catch(x){ov.querySelector('#cgM').textContent=FB.errText(x)}}}
    pwToggles(ov);ov.querySelector('#cgM').textContent=m||''};
  FB.auth.onAuthStateChanged(async u=>{if(!u)return show();
    if(!u.emailVerified){await u.reload().catch(()=>{});if(!FB.auth.currentUser.emailVerified){show(`Check ${u.email} for a link to confirm your email, tap it, then come back and reload this page. `);const r=document.createElement('button');r.className='cglink';r.textContent='Send the link again';r.onclick=()=>u.sendEmailVerification().then(()=>{r.textContent='Sent ✔'}).catch(()=>{});ov.querySelector('#cgM').appendChild(r);const o=document.createElement('button');o.className='cglink';o.textContent='Sign out';o.onclick=()=>FB.auth.signOut();ov.querySelector('#cgM').appendChild(o);return}}
    try{await FB.fs.doc('config/slots').get();ov.remove();css.remove();resolve(u)}
    catch(e){show(`${u.email} isn’t on the coach list. `);const b=document.createElement('button');b.className='cglink';b.textContent='Sign out';b.onclick=()=>FB.auth.signOut();ov.querySelector('#cgM').appendChild(b)}})})}

/* ---------- scouting data lives behind sign-in ---------- */
async function loadScout(){try{const s=await db.doc('config/scout').get();if(s.exists){let x=s.data().scout||{};while(x&&x.scout&&x.divt)x=x.scout;SCOUT=x;SCOUT_LOADED=true;renderAll()}}catch(e){}}

/* ---------- build what parents see ---------- */
function to24(t){const m=String(t||'').match(/(\d+):(\d+)\s*(AM|PM)/i);if(!m)return '00:00';let h=+m[1]%12;if(/pm/i.test(m[3]))h+=12;return String(h).padStart(2,'0')+':'+m[2]}
const DOWN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
// one-off team events (picture day, etc.). "at" instead of "start" so older reminder code skips them.
const PIC_LOC={loc:'Murrieta Valley High School',addr:'Downstairs gym, Breeze Way entrance · 42200 Nighthawk Way, Murrieta, CA 92562'};
const EXTRA_EV={
 buf:[Object.assign({id:'x_pics0109',date:'2027-01-09',at:'09:10',title:'Picture day',short:'Pics',note:'Right after our 8:00 AM game at the same school. Dark (away) jerseys, whole team matching: flip to the black side after the game. Order at thop.orderphotos.online/ordering/access, shoot key 948JVEA6, or pay cash/check that day. Details in News.'},PIC_LOC)],
 lal:[Object.assign({id:'x_pics0109',date:'2027-01-09',at:'11:30',title:'Picture day',short:'Pics',note:'Right after our 10:45 AM game at Thompson. MVHS is a 1 to 2 minute drive, so head straight over. Dark (away) jerseys, whole team matching. Order at thop.orderphotos.online/ordering/access, shoot key 948JVEA6, or pay cash/check that day. Details in News.'},PIC_LOC)],
 nug:[Object.assign({id:'x_pics0109',date:'2027-01-09',at:'12:00',title:'Picture day',short:'Pics',note:'Before our 12:35 PM game at Thompson. Be at MVHS by about 11:50 in dark (away) jerseys, then drive over to Thompson (1 to 2 minutes) for warm-ups. Order at thop.orderphotos.online/ordering/access, shoot key 948JVEA6, or pay cash/check that day. Details in News.'},PIC_LOC)]};
function teamEvents(k){const ti=TINFO[k]||{},mine=ti.events||[],gone=ti.evGone||[];
  return mine.concat((EXTRA_EV[k]||[]).filter(x=>!gone.includes(x.id)&&!mine.some(m=>m.id===x.id))).sort((a,b)=>(a.date+a.at).localeCompare(b.date+b.at))}
function feedFor(k){const t=TEAMS[k],kit=st(k);const ev=[];const today=new Date();today.setHours(0,0,0,0);
  G(k).forEach(g=>{const date=gYmd(g);if(!date||g.hidden)return;const b=S.box[boxId(k,g)]||{};
    ev.push({id:'g_'+date+'_'+String(g.sid||g.opp||'').replace(/[^A-Za-z0-9]+/g,''),type:'game',date,start:to24(g.time),opp:g.opp||'',oppShort:oppShort(g),logo:(g.sid&&TEAMLOGO[g.sid])||g.logo||'',ha:g.ha||'',gym:g.gym||'',court:g.court||'',jersey:g.jersey||(g.ha==='HOME'?t.light:t.dark)||'',us:b.us??'',them:b.them??'',oppRec:g.sid?recOf(k,g.sid):'',note:g.note||'',cancelled:!!g.cancelled,video:/^https:\/\//.test(b.video||'')?b.video:''})});
  const dates=ev.map(e=>e.date).sort();const last=dates.length?pd(dates[dates.length-1]):new Date(today.getTime()+120*864e5);
  const from=new Date(today.getTime()-28*864e5),to=new Date(Math.max(last.getTime()+14*864e5,today.getTime()+42*864e5));
  for(let d=new Date(from);d<=to;d.setDate(d.getDate()+1)){const date=ymd(d);
    const offs=((TINFO[k]||{}).off||[]);if(offs.some(o=>date>=o.from&&date<=o.to&&o.scope!=='games'))continue;
    if(date>gymThru(k))continue;
    slots().forEach(sl=>{if(sl.team!==k||sl.dow!==d.getDay())return;const id=prId(k,date,sl.start);if(S.prs[id])return;ev.push({id:'p_'+id,type:'practice',date,start:sl.start,end:sl.end,loc:sl.loc||''})})}
  Object.values(S.prs).forEach(p=>{if(p.team!==k||!p.date||p.hidden)return;if(p.date>gymThru(k)&&/^[a-z]+_\d{4}-\d\d-\d\d_\d{4}$/.test(p.id||''))return;   // a gym-slot practice past the gym allocation stays hidden (practices added by hand, like a park session, still show)
  if(p.cancelled&&(p.date>gymThru(k)||((TINFO[k]||{}).off||[]).some(o=>p.date>=o.from&&p.date<=o.to&&o.scope!=='games')))return;const d=pd(p.date);if(d<from)return;ev.push({id:'p_'+p.id,type:'practice',date:p.date,start:p.start,end:p.end,loc:p.loc||'',cancelled:!!p.cancelled,note:p.parentNote||''})});
  teamEvents(k).forEach(x=>ev.push(Object.assign({type:'event'},x)));
  ev.sort((a,b)=>(a.date+(a.start||a.at||'')).localeCompare(b.date+(b.start||b.at||'')));
  const sl=slots().filter(s=>s.team===k).map(s=>({day:DOWN[s.dow],start:s.start,end:s.end,loc:s.loc}));
  return {events:ev,slots:sl,coach:kit.coach||t.coach,info:(TINFO[k]||{}).info||'',off:((TINFO[k]||{}).off||[]),arrive:((TINFO[k]||{}).arrive||''),gymThru:gymThru(k)}}
function gymThru(k){const v=(TINFO[k]||{}).gymThru;if(v)return v;const t=new Date();return ymd(new Date(t.getFullYear(),t.getMonth()+1,0))}
function rosterFor(k){return {players:(st(k).roster||[]).filter(p=>p.n).map(p=>({n:p.n,num:p.num||''})).sort((a,b)=>(+a.num||99)-(+b.num||99))}}
function seasonFor(k){const rec=myRecord(k),dv=divOf(k),doc=S.stand[dv.replace('/','')]||{};
  return {rec,div:TEAMS[k].div,updated:doc.asOf||'',
   results:results(k).map(({g,b})=>({date:gYmd(g),opp:oppShort(g),logo:(g.sid&&TEAMLOGO[g.sid])||g.logo||'',ha:g.ha,us:+b.us,them:+b.them,video:/^https:\/\//.test(b.video||'')?b.video:''})),
   // tap-a-team in the parent apps: names shown as first name + last initial
   teams:(()=>{const sn=n=>{const w=String(n||'').trim().split(/\s+/);return w.length>1?w[0]+' '+w[w.length-1][0]+'.':w[0]||''};const o={};
     standRows(k).forEach(r=>{const tm=DIVT[r.id]||{};o[r.id]={name:r.name,full:tm.full||r.name,logo:TEAMLOGO[r.id]||'',
       roster:rosterOf(k,r.id).map(p=>sn(p.n)),games:teamGames(k,r.id).map(g=>({d:g.d,t:g.t,opp:g.oppName,ol:TEAMLOGO[g.opp]||'',h:g.home,u:g.us,o:g.them,cx:g.cx}))}});return o})(),
   standings:standRows(k).map(r=>({id:r.id,name:r.name,logo:TEAMLOGO[r.id]||'',w:r.w,l:r.l,t:r.t,gp:r.gp,pct:r.pct,pd:r.pd,us:r.id===myId(k)}))}}
const PUB={};let pubTimer=null,TINFO={};
function schedulePublish(){clearTimeout(pubTimer);pubTimer=setTimeout(publishAll,3500)}
async function publishAll(){if(!db||!FB.auth.currentUser)return;const changes=[];
  for(const k of ORDER){const parts={feed:feedFor(k),roster:rosterFor(k),season:seasonFor(k)};
    for(const [n,v] of Object.entries(parts)){const j=JSON.stringify(v);if(PUB[k+n]===j)continue;
      if(n==='feed'&&PUB[k+n]&&Date.now()-(window.LOCAL_EDIT||0)<20000){if(!ALERT_BASE[k])ALERT_BASE[k]=JSON.parse(PUB[k+n]).events;changes.push(1)}
      PUB[k+n]=j;try{await db.doc(`teams/${k}/public/${n}`).set(Object.assign({},v,{at:Date.now()}))}catch(e){console.warn('publish',k,n,e)}}}
  if(changes.length)queueAlert()}
function diffEvents(k,a,b){const today=ymd(new Date()),A={},B={},out=[];a.forEach(e=>A[e.id]=e);b.forEach(e=>B[e.id]=e);
  const nm=e=>(e.type==='game'?'Game '+(e.ha==='HOME'?'vs ':'@ ')+e.oppShort:'Practice')+' '+fmtD(e.date);
  b.forEach(e=>{const o=A[e.id];if(e.date<today&&(!o||o.date<today))return;
    if(!o){if(e.type==='practice'&&/^p_/.test(e.id)&&!S.prs[e.id.slice(2)])return;out.push({k,t:`Added: ${nm(e)}, ${t12x(e.start)} at ${e.loc||e.gym}`});return}
    const why=e.note?` — ${e.note}`:'';
    if(e.cancelled&&!o.cancelled)out.push({k,t:`Cancelled: ${nm(e)}${why}`});
    else if(!e.cancelled&&o.cancelled)out.push({k,t:`Back on: ${nm(e)}, ${t12x(e.start)}${why}`});
    else if(o.date!==e.date)out.push({k,t:`Moved: ${nm(o)} is now ${fmtD(e.date)}, ${t12x(e.start)}${why}`});
    else if(o.start!==e.start||o.end!==e.end)out.push({k,t:`New time: ${nm(e)} is now ${t12x(e.start)}${e.end?'–'+t12x(e.end):''}${why}`});
    else if((o.loc||o.gym)!==(e.loc||e.gym))out.push({k,t:`New location: ${nm(e)} is at ${e.loc||e.gym}${why}`});
    else if((o.note||'')!==(e.note||'')&&e.note)out.push({k,t:`Update: ${nm(e)} — ${e.note}`})});
  a.forEach(o=>{if(o.date>=today&&!B[o.id]){const src=/^p_/.test(o.id)?S.prs[o.id.slice(2)]:null;const w=src&&src.parentNote?` — ${src.parentNote}`:'';out.push({k,t:`Removed: ${nm(o)}${w}`})}});
  return out}
function fmtD(s){const d=pd(s);return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()]+' '+(d.getMonth()+1)+'/'+d.getDate()}
function t12x(hm){if(!hm)return '';let [h,m]=hm.split(':').map(Number);const ap=h>=12?'PM':'AM';h=h%12||12;return h+':'+String(m).padStart(2,'0')+' '+ap}
const ALERT_BASE={};let alertTimer=null;
function queueAlert(){clearTimeout(alertTimer);alertTimer=setTimeout(()=>{if(Date.now()-(window.LOCAL_EDIT||0)<6000||document.querySelector('.alertov'))return queueAlert();showAlert()},6500)}
function showAlert(){const items=[];
  for(const k of Object.keys(ALERT_BASE)){const cur=JSON.parse(PUB[k+'feed']||'{"events":[]}').events;const L=diffEvents(k,ALERT_BASE[k],cur).map(c=>c.t);delete ALERT_BASE[k];if(L.length)items.push({k,L})}
  if(!items.length)return;
  const ov=document.createElement('div');ov.className='alertov';
  ov.innerHTML=`<div class="alertbox"><div class="ak">Schedule changed</div><h3>Do you want to message the team?</h3>
    ${items.map(({k,L})=>`<div class="aitem"><div class="at"><img src="${LOGOS[TEAMS[k].logo]||''}" alt=""><b>${esc(TEAMS[k].name)}</b></div>
      <textarea data-ak="${k}" rows="${Math.min(8,L.length+2)}">${esc('Schedule update:\n'+L.map(x=>'• '+x).join('\n'))}</textarea></div>`).join('')}
    <label class="ck"><input type="checkbox" id="alChat" checked> Also post it in team chat</label>
    <div class="small" style="margin:4px 0 12px">Families get a phone alert and see it pinned in News. The schedule in their app is already updated either way.</div>
    <div class="abtns"><button class="btn" id="alYes">📣 Message the team</button><button class="btn ghost" id="alNo">Don’t message the team</button></div></div>`;
  document.body.appendChild(ov);
  ov.querySelector('#alNo').onclick=()=>ov.remove();
  ov.querySelector('#alYes').onclick=async()=>{const b=ov.querySelector('#alYes');b.disabled=true;b.textContent='Sending…';
    for(const ta of ov.querySelectorAll('[data-ak]')){const k=ta.dataset.ak,txt=ta.value.trim();if(!txt)continue;
      try{await savePost({kind:'change',title:'Schedule change',body:txt.replace(/^Schedule update:\n?/,''),teams:[k],notify:true,pinned:false,files:[]});
        if(ov.querySelector('#alChat').checked)await db.collection(`teams/${k}/chat`).doc().set({uid:me,name:FB.auth.currentUser.displayName||'Coach',text:txt,at:Date.now()})}catch(e){alert('Didn’t send to '+TEAMS[k].short+': '+(e.code||e.message))}}
    ov.remove()}}

/* ---------- Parents tab ---------- */
let RSVPEDIT=null,KIDEDIT=null;
// Same player across docs: family's own answer wins over the coaches' sheet (_coach).
function rsvpSame(a,b){a=String(a||'').trim().toLowerCase();b=String(b||'').trim().toLowerCase();if(!a||!b)return false;return a===b||a.split(' ')[0]===b.split(' ')[0]&&(a.indexOf(' ')<0||b.indexOf(' ')<0)}
function splitNames(p){return String(p||'').split(/\s*(?:&|\+|\/|,|\band\b)\s*/i).map(x=>x.trim()).filter(Boolean)}
function rsvpMerged(ev){const M={},T=[];
  for(const [id,d] of Object.entries(PZ.rsvp)){const r=d.r&&d.r[ev];if(!r)continue;for(const [p0,v] of Object.entries(r))if(v)for(const p of splitNames(p0))T.push({p,p0,v,id,cb:d.cb&&d.cb[ev]&&d.cb[ev][p0]||''})}
  T.sort((a,b)=>((a.id==='_coach')-(b.id==='_coach'))||((b.p.indexOf(' ')>0)-(a.p.indexOf(' ')>0)));
  for(const x of T){if(Object.values(M).some(y=>rsvpSame(y.n,x.p)))continue;M[x.p.toLowerCase()]={n:x.p,s:x.v,doc:x.id,coach:x.id==='_coach'?(x.cb||'Coach'):x.cb}}
  return M}
function rsvpFind(M,name){return Object.values(M).find(x=>rsvpSame(x.n,name))}
async function rsvpSet(k,ev,name,val){const me=FB.auth.currentUser;const who='Coach '+((COACH_NAME[(me&&me.email||'').toLowerCase()]||'').split(' ')[0]||'');
  const FV=firebase.firestore.FieldValue;const fam=PZ.members.filter(m=>m.status==='ok').find(m=>(m.players||[]).some(p=>splitNames(p).some(q=>rsvpSame(q,name))));
  const ops=[];
  if(fam){const pn=fam.players.find(p=>rsvpSame(p,name))||fam.players.find(p=>splitNames(p).some(q=>rsvpSame(q,name)));ops.push(FB.fs.doc(`teams/${k}/rsvp/${fam.id}`).set({r:{[ev]:{[pn]:val||''}},cb:{[ev]:{[pn]:val?who:''}}},{merge:true}))}
  const cd=PZ.rsvp._coach;const old=cd&&cd.r&&cd.r[ev]?Object.keys(cd.r[ev]).filter(p=>rsvpSame(p,name)):[];
  if(fam){if(old.length)ops.push(FB.fs.doc(`teams/${k}/rsvp/_coach`).set({r:{[ev]:Object.fromEntries(old.map(p=>[p,'']))},cb:{[ev]:Object.fromEntries(old.map(p=>[p,'']))}},{merge:true}))}
  else ops.push(FB.fs.doc(`teams/${k}/rsvp/_coach`).set({by:'Coaches',at:Date.now(),r:{[ev]:{[name]:val||''}},cb:{[ev]:{[name]:val?who:''}}},{merge:true}));
  await Promise.all(ops)}
let RSVPV=(()=>{try{return localStorage.getItem('rsvpv')||'game'}catch(e){return 'game'}})();
const PZ={k:null,members:[],posts:[],rsvp:{},off:[]};
function subParents(k){if(PZ.k===k)return;PZ.off.forEach(f=>f());PZ.off=[];PZ.k=k;PZ.members=[];PZ.posts=[];PZ.rsvp={};
  const rr=()=>{if(view==='parents')renderParents()};
  PZ.off.push(db.collection(`teams/${k}/members`).onSnapshot(q=>{PZ.members=q.docs.map(d=>Object.assign({id:d.id},d.data()));rr();badgeParents()}));
  PZ.off.push(db.collection(`teams/${k}/posts`).orderBy('at','desc').limit(40).onSnapshot(q=>{PZ.posts=q.docs.map(d=>Object.assign({id:d.id},d.data()));rr()}));
  PZ.off.push(db.collection(`teams/${k}/rsvp`).onSnapshot(q=>{const o={};q.docs.forEach(d=>o[d.id]=d.data());PZ.rsvp=o;rr()}));
  PZ.off.push(db.doc(`teams/${k}`).onSnapshot(s=>{TINFO[k]=s.exists?s.data():{};rr()}))}
let PENDING={};
// Keep each team's chat directory in step with approved families (and list the coaches), so everyone can message everyone.
const DIRSEEN={};
const COACH_NAME={'niko.sirios@gmail.com':'Niko Sirios','adamalfaro7@gmail.com':'Adam Alfaro'};
// A coach only shows on a team if their first name is in that team's "Coach(es)" field (Buffs: Niko · Lakers: Adam · Nuggets: both).
function coachesTeam(k,email){const n=COACH_NAME[String(email||'').toLowerCase()];if(!n)return false;const f=String((st(k).coach)||TEAMS[k].coach||'').toLowerCase();return f.includes(n.split(' ')[0].toLowerCase())}
async function syncDirectory(k,members){const me=FB.auth.currentUser;if(!me)return;const myOn=coachesTeam(k,me.email);
  const want={};(members||[]).filter(m=>m.status==='ok').forEach(m=>{want[m.id]={name:m.name||'',players:m.players||[],rel:m.rel||'Parent',coach:!!m.coach&&coachesTeam(k,m.email),at:m.okAt||m.at||Date.now()};if(m.coach&&m.email)want[m.id].email=String(m.email).toLowerCase()});
  if(myOn){const nm=COACH_NAME[me.email.toLowerCase()];if(!want[me.uid])want[me.uid]={name:nm,players:[],rel:'',coach:true,at:Date.now()};else want[me.uid].coach=true;want[me.uid].email=me.email.toLowerCase()}
  let cur={};try{const q=await db.collection(`teams/${k}/directory`).get();q.docs.forEach(d=>cur[d.id]=d.data())}catch(e){return}
  for(const [u,v] of Object.entries(want)){const c=cur[u];const nx=Object.assign({},c||{},v);if(!v.email)delete nx.email;if(!c||JSON.stringify([c.name,c.players||[],!!c.coach,c.email||''])!==JSON.stringify([nx.name,nx.players||[],!!nx.coach,nx.email||''])){try{await db.doc(`teams/${k}/directory/${u}`).set(nx)}catch(e){}}}
  for(const u of Object.keys(cur)){if(want[u])continue;const c=cur[u];
    const stale=(u===me.uid)||(c.coach&&!c.email)||(c.coach&&c.email&&!coachesTeam(k,c.email))||(!c.coach&&members.some(m=>m.id===u&&m.status!=='ok'));
    if(stale){try{await db.doc(`teams/${k}/directory/${u}`).delete()}catch(e){}}}}
function watchPending(){ORDER.forEach(k=>db.collection(`teams/${k}/members`).onSnapshot(q=>{const L=q.docs.map(d=>Object.assign({id:d.id},d.data()));const key=JSON.stringify(L.map(m=>[m.id,m.status,m.name,m.players]));if(DIRSEEN[k]!==key){DIRSEEN[k]=key;syncDirectory(k,L)}},()=>{}));ORDER.forEach(k=>db.doc(`teams/${k}`).onSnapshot(s=>{TINFO[k]=s.exists?s.data():{};schedulePublish()},()=>{}));ORDER.forEach(k=>db.collection(`teams/${k}/members`).where('status','==','pending').onSnapshot(q=>{PENDING[k]=q.size;badgeParents()},()=>{}))}
function badgeParents(){const n=Object.values(PENDING).reduce((a,x)=>a+x,0);
  const b=document.querySelector('#nav [data-v="parents"]');if(b)b.innerHTML='Parents'+(n?` <span class="pbadge">${n}</span>`:'');
  const h=document.querySelector('[data-hv="parents"]');if(h)h.innerHTML=HICON.parents+'<span>Parents</span>'+(n?` <span class="pbadge">${n}</span>`:'');
  let w=document.getElementById('pendNote');
  if(n&&view!=='parents'){const who=ORDER.filter(k=>PENDING[k]).map(k=>`${PENDING[k]} ${TEAMS[k].short}`).join(' · ');
    if(!w){w=document.createElement('button');w.id='pendNote';w.className='pendnote';document.body.appendChild(w);w.onclick=()=>{const k=ORDER.find(x=>PENDING[x]);if(k){cur=k;ls('cur',cur)}view='parents';ls('view',view);renderAll();window.scrollTo(0,0)}}
    w.innerHTML=`👋 <b>${n} ${n===1?'family is':'families are'} waiting to join</b> <span>${esc(who)} · Review ›</span>`}
  else if(w)w.remove();
  hubAppBadge()}
function hubAppBadge(){const n=Object.values(PENDING).reduce((a,x)=>a+x,0)+(typeof hcUnread==='function'?hcUnread():0);setIconBadge(n)}
let PDRAFT={kind:'team',title:'',body:'',teams:null,pinned:false,notify:true,files:[]};
function renderParents(){const k=cur,t=T();if(!db){$('paBody').innerHTML='<div class="panel">Sign in first.</div>';return}subParents(k);
  const url=SITE_BASE+TPATH[k]+'/';const M=PZ.members,pend=M.filter(m=>m.status==='pending'),ok=M.filter(m=>m.status==='ok');
  if(!PDRAFT.teams)PDRAFT.teams=[k];
  const upc=JSON.parse(PUB[k+'feed']||'{"events":[]}').events.filter(e=>e.date>=ymd(new Date())&&!e.cancelled);
  const nG=upc.filter(e=>e.type==='game').length,nP=upc.filter(e=>e.type!=='game').length;
  const evs=upc.filter(e=>RSVPV==='game'?e.type==='game':e.type!=='game').slice(0,6);
  const roster=(st(k).roster||[]).map(p=>p.n).filter(Boolean);
  $('paBody').innerHTML=`<div class="g2w">
   <div class="panel"><h2>${esc(t.short)} team app <span class="r">what parents install</span></h2>
     <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><div id="paQR" style="background:#fff;padding:8px;border-radius:8px"></div><div style="flex:1;min-width:200px">
     <div class="small" style="word-break:break-all"><a href="${url}" target="_blank" rel="noopener">${esc(url)}</a></div>
     <div class="btnrow"><a class="btn sm" href="${url}" target="_blank" rel="noopener"><img class="ic" src="/app/ic/parentview.png" alt=""> View as parent</a><button class="btn sm" id="paShare">Share link</button><button class="btn ghost sm" id="paCopy">Copy invite text</button></div>
     <div class="small" id="paMsg">Parents open the link, sign in, and ask to join. You approve them here.</div></div></div>
     <h3 class="pbg" style="margin-top:16px">Join requests ${pend.length?`(${pend.length})`:''}</h3>
     ${pend.length?pend.map(m=>`<div class="mrow"><div><b>${esc(m.name)}</b> <span class="small">${esc(m.rel||'')} of ${esc((m.players||[]).join(', '))}</span><div class="small">${esc(m.email||'')}${m.phone?' · '+esc(m.phone):''}</div>${(m.players||[]).some(p=>!roster.some(r=>r.toLowerCase()===p.toLowerCase()))?'<div class="small" style="color:var(--bad)">Player name doesn’t match the roster — double-check.</div>':''}</div><div class="btnrow" style="margin:0"><button class="btn sm" data-ok="${esc(m.id)}">Approve</button><button class="btn ghost sm" data-no="${esc(m.id)}">Decline</button></div></div>`).join(''):'<p class="small">No one waiting.</p>'}
     <h3 class="pbg">Families (${ok.length})</h3>
     ${ok.length?ok.sort((a,b)=>(a.players||[''])[0].localeCompare((b.players||[''])[0])).map(m=>`<div class="mrow"><div><b>${esc((m.players||[]).join(', '))}</b> <span class="small">· ${esc(m.name)} (${esc(m.rel||'')})</span><div class="small">${esc(m.email||'')}${m.phone?' · <a href="tel:'+esc(m.phone)+'">'+esc(m.phone)+'</a>':''}</div></div><span style="display:flex;gap:4px;flex-shrink:0"><button class="btn ghost sm" data-kid="${esc(m.id)}">Edit players</button><button class="btn ghost sm" data-rm="${esc(m.id)}">Remove</button></span></div>${KIDEDIT===m.id?`<div class="mrow" style="display:block"><label class="small" for="kidIn">Players for ${esc(m.name)}, one per line or separated by commas (first and last name):</label><textarea id="kidIn" rows="3" style="width:100%;margin-top:4px">${esc((m.players||[]).flatMap(splitNames).sort((x,y)=>(y.indexOf(' ')>0)-(x.indexOf(' ')>0)).filter((x,i,a)=>!a.slice(0,i).some(y=>rsvpSame(y,x))).join('\n'))}</textarea><div class="btnrow" style="margin-top:6px"><button class="btn sm" data-kidsave="${esc(m.id)}">Save</button><button class="btn ghost sm" data-kid="${esc(m.id)}">Cancel</button><span class="small" id="kidMsg">Their old replies carry over to the new names.</span></div></div>`:''}`).join(''):'<p class="small">Nobody yet — share the link with your parents group.</p>'}
     ${roster.length?`<div class="small" style="margin-top:8px"><b>No family signed up yet:</b> ${roster.filter(r=>!ok.some(m=>(m.players||[]).some(p=>p.toLowerCase()===r.toLowerCase()))).map(esc).join(', ')||'everyone’s in ✔'}</div>`:''}
   </div>
   <div class="panel"><h2>Post to parents <span class="r">news · picture day · league</span></h2>
     <div class="fields">
      <div class="f w2"><label for="pzKind">Type</label><select id="pzKind">${Object.entries({team:'Team news',league:'League news',picture:'Picture day',change:'Schedule change',reminder:'Reminder',game:'Game recap'}).map(([a,b])=>`<option value="${a}" ${PDRAFT.kind===a?'selected':''}>${b}</option>`).join('')}</select></div>
      <div class="f w2"><label>Send to</label><div class="chips">${ORDER.map(x=>`<button class="chip ${PDRAFT.teams.includes(x)?'on':''}" data-pt="${x}">${esc(TEAMS[x].short)}</button>`).join('')}</div></div>
      <div class="f w4"><label for="pzTitle">Headline</label><input id="pzTitle" value="${esc(PDRAFT.title)}" placeholder="Picture day is Saturday 1/10"></div>
      <div class="f w4"><label for="pzBody">Message</label><textarea class="big" id="pzBody" placeholder="What parents need to know.">${esc(PDRAFT.body)}</textarea><div class="btnrow" style="margin-top:6px"><button class="mic" data-mic="pzBody">🎙 Dictate</button></div></div>
      <div class="f w4"><label>Attachments (photos or PDFs — flyers, order forms)</label><label class="btn ghost sm" style="cursor:pointer;display:inline-flex">📎 Add files<input type="file" id="pzFiles" accept="image/*,application/pdf" multiple hidden></label>
        <div class="chips" id="pzFl">${PDRAFT.files.map((f,i)=>`<span class="chip on">${esc(f.name)} <button class="x" data-fx="${i}" aria-label="Remove">×</button></span>`).join('')}</div><div class="small" id="pzFm"></div></div>
      <div class="f w4" style="display:flex;gap:18px;flex-wrap:wrap"><label class="ck"><input type="checkbox" id="pzPin" ${PDRAFT.pinned?'checked':''}> Pin to the top</label><label class="ck"><input type="checkbox" id="pzNot" ${PDRAFT.notify?'checked':''}> Send a phone alert</label></div>
     </div><div class="btnrow"><button class="btn" id="pzGo">Post</button><span class="small" id="pzMsg"></span></div>
     <h3 class="pbg">Posted to ${esc(t.short)}</h3>
     ${PZ.posts.length?PZ.posts.map(p=>`<div class="mrow"><div><span class="small" style="font-weight:800;text-transform:uppercase;letter-spacing:.06em">${esc(p.kind)}${p.pinned?' · 📌':''}</span><div><b>${esc(p.title)}</b></div><div class="small">${esc((p.body||'').slice(0,120))}${(p.files||[]).length?' · 📎 '+p.files.length:''}</div></div><div class="btnrow" style="margin:0"><button class="btn ghost sm" data-pin="${esc(p.id)}">${p.pinned?'Unpin':'Pin'}</button><button class="btn ghost sm" data-del="${esc(p.id)}">Delete</button></div></div>`).join(''):'<p class="small">Nothing posted yet.</p>'}
   </div>
   <div class="panel"><h2>Who’s coming <span class="r">from parents’ RSVPs</span></h2>
     <div class="btnrow" style="margin:0 0 10px"><button class="btn sm ${RSVPV==='game'?'':'ghost'}" data-rv="game">🏀 Games (${nG})</button><button class="btn sm ${RSVPV!=='game'?'':'ghost'}" data-rv="practice">Practices (${nP})</button></div>
     <p class="small" style="margin:0 0 8px">Got a text or a heads-up in person? Tap <b>Mark players</b> and set it yourself. It shows up in that family’s app too, and they can still change it.</p>
     ${evs.length?evs.map(e=>{const M=rsvpMerged(e.id),c={y:[],m:[],n:[]};Object.values(M).forEach(x=>c[x.s]&&c[x.s].push(x.n+(x.coach?' *':'')));const no=roster.filter(r=>!rsvpFind(M,r));const open=RSVPEDIT===e.id;
       return `<div class="mrow" style="display:block"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><div><b>${e.type==='game'?'Game '+(e.ha==='HOME'?'vs ':'@ ')+esc(e.oppShort):'Practice'}</b> <span class="small">${fmtD(e.date)} · ${t12x(e.start)}</span></div><button class="btn sm ${open?'':'ghost'}" data-rme="${esc(e.id)}">${open?'Done':'✎ Mark players'}</button></div>
        <div class="small"><span style="color:var(--ok)">✔ ${c.y.length}</span> ${c.y.map(esc).join(', ')}</div>${c.m.length?`<div class="small"><span style="color:#c98a12">? ${c.m.length}</span> ${c.m.map(esc).join(', ')}</div>`:''}${c.n.length?`<div class="small"><span style="color:var(--bad)">✕ ${c.n.length}</span> ${c.n.map(esc).join(', ')}</div>`:''}${no.length?`<div class="small">No reply: ${no.map(esc).join(', ')}</div>`:''}
        ${open?`<div style="margin-top:8px;border-top:1px solid var(--line,#ddd);padding-top:6px">${roster.map(r=>{const x=rsvpFind(M,r),v=x?x.s:'';const ee=esc(e.id),rr=esc(r);return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 0"><span>${esc(r)}${x&&x.coach?` <span class="small">· set by ${esc(x.coach)}</span>`:''}</span><span style="display:flex;gap:4px;flex-shrink:0"><button class="btn sm ${v==='y'?'':'ghost'}" data-rset="${ee}" data-rp="${rr}" data-rv2="y">Going</button><button class="btn sm ${v==='m'?'':'ghost'}" data-rset="${ee}" data-rp="${rr}" data-rv2="m">Maybe</button><button class="btn sm ${v==='n'?'':'ghost'}" data-rset="${ee}" data-rp="${rr}" data-rv2="n">Out</button></span></div>`}).join('')}<div class="small" id="rsMsg" style="margin-top:4px">Tap the same answer again to clear it.</div></div>`:''}</div>`}).join(''):`<p class="small">No upcoming ${RSVPV==='game'?'games':'practices'} on the schedule yet.</p>`}
   </div>
   <div class="panel"><h2>Team info for parents <span class="r">shows on their Team tab</span></h2>
     <textarea class="big" id="paInfo" placeholder="Snack schedule, what to bring, uniform care, how to reach the coaches…">${esc((TINFO[k]||{}).info||'')}</textarea>
     <div class="btnrow"><button class="mic" data-mic="paInfo">🎙 Dictate</button><button class="btn sm" id="paInfoS">Save</button><span class="small" id="paInfoM"></span></div>
     <h3 class="pbg">Practice gym confirmed through</h3>
     <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input type="date" id="paGym" value="${esc(gymThru(k))}" style="max-width:190px"><label class="ck"><input type="checkbox" id="paGymAll" checked> All three teams</label><span class="small">Practices after this date stay hidden until the next gym lottery. Parents see “next month’s times post after the lottery.”</span></div>
     <h3 class="pbg">Arrival before games</h3>
     <div class="row" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><select id="paArr" style="max-width:220px"><option value="">Don’t show</option>${[10,15,20,25,30,45].map(n=>`<option value="${n}" ${String((TINFO[k]||{}).arrive)===String(n)?'selected':''}>${n} minutes early</option>`).join('')}</select><span class="small">Shows as “Arrive by 4:45 PM” on every game.</span></div>
     <h3 class="pbg">Weeks off</h3><p class="small">No practice (or no games) for these dates. Parents see them shaded on their calendar.</p>
     <div id="paOff">${((TINFO[k]||{}).off||[]).map((o,i)=>`<div class="mrow"><div><b>${esc(o.label||'Off')}</b> <span class="small">${fmtD(o.from)} – ${fmtD(o.to)} · ${o.scope==='practice'?'no practice':o.scope==='games'?'no games':'no practice or games'}</span></div><button class="btn ghost sm" data-offx="${i}">Remove</button></div>`).join('')||'<p class="small">None set.</p>'}</div>
     <div class="fields" style="margin-top:8px"><div class="f w2"><label for="paOffL">What it is</label><input id="paOffL" placeholder="Holiday break"></div><div class="f"><label for="paOffF">From</label><input type="date" id="paOffF"></div><div class="f"><label for="paOffT">To</label><input type="date" id="paOffT"></div>
      <div class="f w2"><label for="paOffS">Applies to</label><select id="paOffS"><option value="practice">No practice</option><option value="all">No practice or games</option><option value="games">No games</option></select></div></div>
     <div class="btnrow"><button class="btn sm" id="paOffAdd">Add week off</button><label class="ck"><input type="checkbox" id="paOffAll"> All three teams</label><span class="small" id="paOffM"></span></div>
     <h3 class="pbg">Team events</h3><p class="small">Picture day, parties, banquets, team dinners. They show on parents’ schedule and calendar with RSVP, Directions and Add to calendar, and get a reminder at 7 PM the night before.</p>
     <div id="paEv">${teamEvents(k).map(e=>`<div class="mrow"><div><b>${esc(e.title)}</b> <span class="small">${fmtD(e.date)} · ${t12(e.at)}${e.end?' – '+t12(e.end):''}${e.loc?' · '+esc(e.loc):''}</span></div><span style="display:flex;flex-direction:column;gap:6px;flex-shrink:0"><button class="btn ghost sm" data-eve="${esc(e.id)}">Edit</button><button class="btn ghost sm" data-evx="${esc(e.id)}">Remove</button></span></div>`).join('')||'<p class="small">None yet.</p>'}</div>
     <div class="fields" style="margin-top:8px"><div class="f w2"><label for="paEvT">What it is</label><input id="paEvT" placeholder="End-of-season party"></div><div class="f"><label for="paEvD">Date</label><input type="date" id="paEvD"></div><div class="f"><label for="paEvS">Starts</label><input type="time" id="paEvS"></div><div class="f"><label for="paEvE">Ends (optional)</label><input type="time" id="paEvE"></div>
      <div class="f w2"><label for="paEvL">Where</label><input id="paEvL" placeholder="Round Table Pizza, Murrieta"></div><div class="f w2"><label for="paEvA">Address or directions (optional)</label><input id="paEvA" placeholder="39XXX Main St, Murrieta, CA"></div>
      <div class="f w4"><label for="paEvN">Note for parents (optional)</label><textarea id="paEvN" rows="3" placeholder="Bring a side dish. Siblings welcome."></textarea></div></div>
     <div class="btnrow"><button class="btn sm" id="paEvAdd">Add event</button><button class="btn ghost sm" id="paEvCx" hidden>Cancel edit</button><label class="ck"><input type="checkbox" id="paEvAll"> All three teams</label><label class="ck"><input type="checkbox" id="paEvNews" checked> Also post to News (sends an alert)</label><span class="small" id="paEvM"></span></div>
     <h3 class="pbg">Move data from the old Claude Hub</h3><p class="small">One time only: pick the <b>hub-export.json</b> file Claude gave you.</p>
     <label class="btn ghost sm" style="cursor:pointer;display:inline-flex">Import hub-export.json<input type="file" id="paImp" accept="application/json,.json" hidden></label><span class="small" id="paImpM"></span>
   </div></div>`;
  try{if(window.QRCode){new QRCode($('paQR'),{text:url,width:112,height:112,correctLevel:QRCode.CorrectLevel.M})}else $('paQR').remove()}catch(e){}
  const _me=(FB.auth.currentUser&&COACH_NAME[(FB.auth.currentUser.email||'').toLowerCase()])||(st(k).coach||t.coach).split('/')[0].trim();
  const invite=`${t.name} ${t.grade||''} parents — our team app is live! Schedule, practice changes, picture day, RSVPs and game-day alerts, all in one place.\n\n1) Open: ${url}\n2) Sign in, fill in your name and your player's name, and tap "Ask to join." I'll approve you.\n3) Once approved, tap the "Me" tab, then "Turn on alerts," then "Allow."\n\nOPTIONAL: add it to your Home Screen so it opens like an app.\niPhone users: you need this step to get alerts. Add it first, then sign in from the new icon.\niPhone (Safari): tap Share (the square with the up arrow; or ••• next to the address bar, then Share) → "Add to Home Screen" → leave "Open as Web App" on → "Add."\nAndroid (Chrome): tap ⋮ (top right) → "Add to Home screen" (or "Install app") → "Install."\n\n— Coach ${_me.split(' ')[0]}`;
  $('paShare').onclick=async()=>{try{if(navigator.share)await navigator.share({title:t.short+' team app',text:invite,url});else{await navigator.clipboard.writeText(invite);$('paMsg').textContent='Invite copied.'}}catch(e){}};
  document.querySelectorAll('[data-kid]').forEach(b=>b.onclick=()=>{KIDEDIT=KIDEDIT===b.dataset.kid?null:b.dataset.kid;renderAll()});
  document.querySelectorAll('[data-kidsave]').forEach(b=>b.onclick=async()=>{const id=b.dataset.kidsave;const m=PZ.members.find(x=>x.id===id);if(!m)return;
    const names=$('kidIn').value.split(/\n|,/).map(x=>x.trim()).filter(Boolean).filter((x,i,a)=>!a.slice(0,i).some(y=>rsvpSame(y,x)));if(!names.length){$('kidMsg').textContent='Add at least one player.';return}
    b.disabled=true;$('kidMsg').textContent='Saving…';
    try{const FV=firebase.firestore.FieldValue;await FB.fs.doc(`teams/${k}/members/${id}`).set({players:names},{merge:true});
      // carry old replies (e.g. "Dominic & Jaxon") over to the new names, then drop the old keys
      const d=PZ.rsvp[id];if(d&&d.r){const r={};for(const [ev,o] of Object.entries(d.r)){const nx={};for(const [p0,v] of Object.entries(o||{})){if(names.includes(p0))continue;nx[p0]='';for(const q of splitNames(p0)){const n=names.find(x=>rsvpSame(x,q));if(n&&!(o[n]))nx[n]=v}}if(Object.keys(nx).length)r[ev]=nx}
        if(Object.keys(r).length)await FB.fs.doc(`teams/${k}/rsvp/${id}`).set({r},{merge:true})}
      KIDEDIT=null;renderAll()}catch(err){b.disabled=false;$('kidMsg').textContent='Didn’t save ('+(err&&err.code||'error')+').'}});
  document.querySelectorAll('[data-rme]').forEach(b=>b.onclick=()=>{RSVPEDIT=RSVPEDIT===b.dataset.rme?null:b.dataset.rme;renderAll()});
  document.querySelectorAll('[data-rset]').forEach(b=>b.onclick=async()=>{const ev=b.dataset.rset,p=b.dataset.rp,v=b.dataset.rv2;const x=rsvpFind(rsvpMerged(ev),p);const val=x&&x.s===v?'':v;b.disabled=true;
    try{await rsvpSet(k,ev,p,val)}catch(err){const m=$('rsMsg');if(m)m.textContent='Didn’t save ('+(err&&err.code||'error')+'). Try again.';b.disabled=false}});
  document.querySelectorAll('[data-rv]').forEach(b=>b.onclick=()=>{RSVPV=b.dataset.rv;try{localStorage.setItem('rsvpv',RSVPV)}catch(e){}renderAll()});
  $('paCopy').onclick=async()=>{try{await navigator.clipboard.writeText(invite);$('paMsg').textContent='Invite text copied — paste it in your parents group text.'}catch(e){$('paMsg').textContent=invite}};
  document.querySelectorAll('[data-ok]').forEach(b=>b.onclick=()=>db.doc(`teams/${k}/members/${b.dataset.ok}`).update({status:'ok',okBy:me,okAt:Date.now()}));
  document.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>db.doc(`teams/${k}/members/${b.dataset.no}`).update({status:'no'}));
  document.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Remove for sure?';return}db.doc(`teams/${k}/members/${b.dataset.rm}`).delete();db.doc(`teams/${k}/directory/${b.dataset.rm}`).delete().catch(()=>{})});
  document.querySelectorAll('[data-pt]').forEach(b=>b.onclick=()=>{const x=b.dataset.pt;PDRAFT.teams=PDRAFT.teams.includes(x)?PDRAFT.teams.filter(y=>y!==x):PDRAFT.teams.concat(x);b.classList.toggle('on')});
  $('pzKind').onchange=e=>{PDRAFT.kind=e.target.value;if((e.target.value==='league'||e.target.value==='picture')&&PDRAFT.teams.length===1){PDRAFT.teams=ORDER.slice();renderParents()}};
  $('pzTitle').oninput=e=>PDRAFT.title=e.target.value;$('pzBody').oninput=e=>PDRAFT.body=e.target.value;
  $('pzPin').onchange=e=>PDRAFT.pinned=e.target.checked;$('pzNot').onchange=e=>PDRAFT.notify=e.target.checked;
  document.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{PDRAFT.files.splice(+b.dataset.fx,1);renderParents()});
  $('pzFiles').onchange=async e=>{const fs=[...e.target.files];$('pzFm').textContent='Getting files ready…';for(const f of fs){try{PDRAFT.files.push(await prepFile(f))}catch(x){$('pzFm').textContent=`Couldn’t use ${f.name}: ${x.message||x}`}}renderParents()};
  $('pzGo').onclick=async()=>{if(!PDRAFT.title.trim()){$('pzMsg').textContent='Add a headline.';return}if(!PDRAFT.teams.length){$('pzMsg').textContent='Pick at least one team.';return}
    $('pzGo').disabled=true;$('pzMsg').textContent='Posting…';try{await savePost(PDRAFT);PDRAFT={kind:'team',title:'',body:'',teams:[k],pinned:false,notify:true,files:[]};renderParents()}catch(x){$('pzGo').disabled=false;$('pzMsg').textContent='Didn’t post: '+(x.message||x.code||x)}};
  document.querySelectorAll('[data-pin]').forEach(b=>b.onclick=()=>{const p=PZ.posts.find(x=>x.id===b.dataset.pin);db.doc(`teams/${k}/posts/${p.id}`).update({pinned:!p.pinned})});
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Delete for everyone?';return}const p=PZ.posts.find(x=>x.id===b.dataset.del);
    for(const f of (p.files||[]))for(const id of [...(f.pages||[]),f.thumb,f.pdf].filter(Boolean))await db.doc(`teams/${k}/files/${id}`).delete().catch(()=>{});await db.doc(`teams/${k}/posts/${p.id}`).delete()});
  $('paInfoS').onclick=async()=>{TINFO[k]=Object.assign({},TINFO[k],{info:$('paInfo').value});await db.doc(`teams/${k}`).set(TINFO[k]);$('paInfoM').textContent=' Saved';schedulePublish()};
  $('paImp').onchange=e=>importHub(e.target.files[0]);
  const saveT=async(kk,patch)=>{TINFO[kk]=Object.assign({},TINFO[kk],patch);await db.doc(`teams/${kk}`).set(TINFO[kk]);schedulePublish()};
  $('paArr').onchange=e=>saveT(k,{arrive:e.target.value});
  $('paGym').onchange=async e=>{for(const kk of ($('paGymAll').checked?ORDER:[k]))await saveT(kk,{gymThru:e.target.value});renderParents()};
  document.querySelectorAll('[data-offx]').forEach(b=>b.onclick=async()=>{const L=((TINFO[k]||{}).off||[]).slice();L.splice(+b.dataset.offx,1);await saveT(k,{off:L});renderParents()});
  let evEdit=null;
  const evFill=e=>{evEdit=e?e.id:null;$('paEvT').value=e?e.title:'';$('paEvD').value=e?e.date:'';$('paEvS').value=e?e.at:'';$('paEvE').value=e?(e.end||''):'';$('paEvL').value=e?(e.loc||''):'';$('paEvA').value=e?(e.addr||''):'';$('paEvN').value=e?(e.note||''):'';
    $('paEvAdd').textContent=e?'Save changes':'Add event';$('paEvCx').hidden=!e;$('paEvNews').checked=!e;$('paEvAll').checked=false;$('paEvAll').parentNode.style.display=e?'none':'';if(e)$('paEvT').scrollIntoView({block:'center'})};
  document.querySelectorAll('[data-eve]').forEach(b=>b.onclick=()=>evFill(teamEvents(k).find(x=>x.id===b.dataset.eve)));
  $('paEvCx').onclick=()=>evFill(null);
  document.querySelectorAll('[data-evx]').forEach(b=>b.onclick=async()=>{if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Remove for sure?';return}const id=b.dataset.evx,ti=TINFO[k]||{};
    await saveT(k,{events:(ti.events||[]).filter(x=>x.id!==id),evGone:(ti.evGone||[]).concat(id)});renderParents()});
  $('paEvAdd').onclick=async()=>{const title=$('paEvT').value.trim(),date=$('paEvD').value,at=$('paEvS').value;
    if(!title||!date||!at){$('paEvM').textContent=' Add what it is, the date and the start time.';return}
    const ev={id:evEdit||('x_'+Date.now().toString(36)),date,at,end:$('paEvE').value||'',title,short:title.split(/\s+/)[0].slice(0,7),loc:$('paEvL').value.trim(),addr:$('paEvA').value.trim(),note:$('paEvN').value.trim()};
    const teams=evEdit?[k]:($('paEvAll').checked?ORDER.slice():[k]),news=$('paEvNews').checked;$('paEvAdd').disabled=true;$('paEvM').textContent=' Saving…';
    try{for(const kk of teams){const ti=TINFO[kk]||{};await saveT(kk,{events:(ti.events||[]).filter(x=>x.id!==ev.id).concat(ev)})}
      if(news){const when=`${new Date(date+'T12:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})} at ${t12(at)}`;
        await savePost({kind:'team',teams,title:`📅 ${title}: ${when}`,body:[ev.loc&&('Where: '+ev.loc+(ev.addr?', '+ev.addr:'')),ev.note,'It’s on the Schedule tab, where you can RSVP and add it to your calendar.'].filter(Boolean).join('\n\n'),pinned:false,notify:true,files:[]})}
      renderParents()}catch(x){$('paEvAdd').disabled=false;$('paEvM').textContent=' Didn’t save: '+(x.message||x.code||x)}};
  $('paOffAdd').onclick=async()=>{const f=$('paOffF').value,t=$('paOffT').value||f,l=$('paOffL').value.trim()||'Week off',sc=$('paOffS').value;if(!f){$('paOffM').textContent=' Pick a start date.';return}
    for(const kk of ($('paOffAll').checked?ORDER:[k])){const L=((TINFO[kk]||{}).off||[]).concat({from:f<=t?f:t,to:f<=t?t:f,label:l,scope:sc}).sort((a,b)=>a.from.localeCompare(b.from));await saveT(kk,{off:L})}renderParents()};
  wireMics($('paBody'))}

/* attachments: photos shrink to phone size; PDFs become page pictures (and keep the PDF if it’s small) */
async function imgToJpeg(src,max,q){const im=await createImageBitmap(src);const sc=Math.min(1,max/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.round(im.width*sc);c.height=Math.round(im.height*sc);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)}
async function prepFile(f){
  if(f.type.startsWith('image/')){let d=await imgToJpeg(f,1600,.82);if(d.length>900000)d=await imgToJpeg(f,1200,.7);return {name:f.name,pages:[d],thumbData:await imgToJpeg(f,360,.7)}}
  if(f.type==='application/pdf'){if(!window.pdfjsLib)throw new Error('PDF reader didn’t load');pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const buf=await f.arrayBuffer();const doc=await pdfjsLib.getDocument({data:buf.slice(0)}).promise;const pages=[];let thumb='';
    for(let i=1;i<=Math.min(doc.numPages,8);i++){const pg=await doc.getPage(i);const vp=pg.getViewport({scale:1});const sc=Math.min(2.2,1500/Math.max(vp.width,vp.height));const v2=pg.getViewport({scale:sc});const c=document.createElement('canvas');c.width=v2.width;c.height=v2.height;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);await pg.render({canvasContext:x,viewport:v2}).promise;let d=c.toDataURL('image/jpeg',.8);if(d.length>900000)d=c.toDataURL('image/jpeg',.6);pages.push(d);if(i===1){const t=document.createElement('canvas');const ts=360/Math.max(c.width,c.height);t.width=c.width*ts;t.height=c.height*ts;t.getContext('2d').drawImage(c,0,0,t.width,t.height);thumb=t.toDataURL('image/jpeg',.7)}}
    let pdf='';if(f.size<650000){pdf=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(f)})}
    return {name:f.name,pages,thumbData:thumb,pdfData:pdf,more:doc.numPages>8?doc.numPages-8:0}}
  throw new Error('only photos and PDFs')}
async function savePost(d){const at=Date.now();
  for(const k of d.teams){const files=[];
    for(const f of d.files||[]){const ids={pages:[]};const fid=()=>Math.random().toString(36).slice(2,10)+at.toString(36);
      for(const p of f.pages){const id=fid();await db.doc(`teams/${k}/files/${id}`).set({data:p,at});ids.pages.push(id)}
      ids.thumb=fid();await db.doc(`teams/${k}/files/${ids.thumb}`).set({data:f.thumbData||f.pages[0],at});
      if(f.pdfData){ids.pdf=fid();await db.doc(`teams/${k}/files/${ids.pdf}`).set({data:f.pdfData,at})}
      files.push({name:f.name,pages:ids.pages,thumb:ids.thumb,pdf:ids.pdf||null,more:f.more||0})}
    await db.collection(`teams/${k}/posts`).doc().set({kind:d.kind,title:d.title.trim(),body:d.body.trim(),pinned:!!d.pinned,notify:!!d.notify,files,at,by:me,byName:(FB.auth.currentUser.displayName||'Coach')})}}

/* one-time import of the Claude-hosted Hub data */
async function importHub(file){const m=$('paImpM');if(!file)return;m.textContent=' Reading…';
  try{const J=JSON.parse(await file.text());let n=0;
    for(const [path,data] of Object.entries(J.docs||{})){await db.doc(path).set(data);n++;if(n%10===0)m.textContent=` Imported ${n}…`}
    m.textContent=` Done — ${n} items moved over. Reloading…`;setTimeout(()=>location.reload(),1200)}catch(e){m.textContent=' Import failed: '+(e.message||e.code)}}

/* ---------- One-time: add "Rock" to the Buffs playbook and to tonight's (12/9) Buffs practice ---------- */
const ROCK={id:'rock',name:'Boulder',series:'Buffs playbook',teams:['buf'],tags:['Sets / plays','Ball screens','Spacing'],
 text:`Boulder = a side-by-side double screen (a wall) at the top of the key for the 1. Call it from either side; same rules.
SET IT: 4 and 5 stand shoulder to shoulder a step above the 3-point line at the top of the key, facing the side the ball is on. Wide base, hands in, don't move. 2 and 3 in the corners.
1: walk your man right into the wall, wait for it to be set, then come off shoulder-to-shoulder (no gap) and get downhill.
SCREENERS: the first one 1 passes ROLLS hard to the rim, hands up. The second one POPS to the top for the reset.
1's READS, in order: layup → hit the roller → kick to the corner whose man helped → back to the popper.
FLOW: no shot? Popper swings it and we go straight into whatever offense is called (Motion, 5-Out, 14, Radish/Lettuce). Boulder just starts the possession.`,
 dg:{ph:[
  {n:'Set the Boulder (wall at the top)',ball:'1',p:{'1':[395,345],'2':[465,40],'3':[35,40],'4':[232,278],'5':[272,278]},
   L:[{t:'s',f:'4',a:[[232,278],[236,290]]},{t:'s',f:'5',a:[[272,278],[276,290]]}]},
  {n:'1 comes off shoulder-to-shoulder, downhill',ball:'1',p:{'1':[395,345],'2':[465,40],'3':[35,40],'4':[232,278],'5':[272,278]},
   L:[{t:'d',f:'1',a:[[395,345],[300,318],[205,300],[160,215]]},{t:'c',f:'5',a:[[272,278],[255,180],[250,80]]},{t:'c',f:'4',a:[[232,278],[250,330],[300,340]]}]},
  {n:'Reads: layup → roller → corner → popper',ball:'1',p:{'1':[160,215],'2':[465,40],'3':[35,40],'4':[300,340],'5':[250,80]},
   L:[{t:'p',f:'1',to:'5',a:[[160,215],[250,80]]},{t:'p',f:'1',to:'3',a:[[160,215],[35,40]]},{t:'p',f:'1',to:'4',a:[[160,215],[300,340]]}]},
  {n:'No shot: swing it and go into our offense',ball:'4',p:{'1':[160,215],'2':[465,40],'3':[35,40],'4':[300,340],'5':[250,80]},
   L:[{t:'c',f:'2',a:[[465,40],[455,120],[447,188]]},{t:'p',f:'4',to:'2',a:[[300,340],[447,188]]},{t:'c',f:'1',a:[[160,215],[90,230],[55,180]]},{t:'c',f:'5',a:[[250,80],[330,70]]}]}
 ]}};
function seedRock(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.rock2'))return;
  if(!S.plays||!Object.keys(S.plays).length){setTimeout(seedRock,1500);return}
  if(!S.plays.rock){const p=Object.assign({},ROCK,{by:me||'Niko Sirios',at:Date.now(),updatedAt:Date.now()});S.plays.rock=p;ls('plays',S.plays);db.doc('plays/rock').set(JSON.parse(JSON.stringify(p))).catch(()=>{})}
  const date='2026-12-09';if(ymd(new Date())>date){localStorage.setItem('seed.rock2','1');return}
  const sl=slots().find(s=>s.team==='buf'&&s.dow===pd(date).getDay());const id=sl?prId('buf',date,sl.start):Object.keys(S.prs).find(k=>k.startsWith('buf_'+date));
  const it=id&&findItem(id);if(!it||it.cancelled){localStorage.setItem('seed.rock2','1');return}
  const len=minsBetween(it.start,it.end)||60;
  let P=(it.plan&&it.plan.length)?JSON.parse(JSON.stringify(it.plan)):suggest('buf',len,openTags('buf'));
  if(P.some(b=>b.d==='play:rock')){localStorage.setItem('seed.rock2','1');return}
  const sc=Object.values(S.plays).find(p=>/scissor/i.test(p.name||'')&&(p.teams||[]).includes('buf'));
  const add=[{cat:'shell',d:'play:rock',m:10,note:'Rep Rock both sides: 5-on-0 walk-through, then live 5-on-5. Finish every rep by flowing into an offense.'}];
  if(sc)add.push({cat:'shell',d:'play:'+sc.id,m:8,note:'Then Scissors. Same finish: flow straight into an offense.'});
  else add[0].note+=' Then Scissors.';
  const at=P.findIndex(b=>b.cat==='shell');
  if(at>=0)P.splice(at,1,...add);else{const j=Math.max(0,P.findIndex(b=>b.cat==='comp'||b.cat==='scrim'));P.splice(j,0,...add)}
  // keep the plan inside the practice length: take extra minutes off the fundamentals blocks
  let over=P.reduce((a,b)=>a+(+b.m||0),0)-len;
  for(const b of P.filter(b=>b.cat==='fund').sort((a,c)=>c.m-a.m)){if(over<=0)break;const cut=Math.min(over,Math.max(0,b.m-5));b.m-=cut;over-=cut}
  const base=S.prs[it.id]||Object.assign({},it,{by:me,at:Date.now()});delete base.virtual;base.plan=P;S.prs[it.id]=base;savePr(it.id);
  localStorage.setItem('seed.rock2','1');if(typeof renderAll==='function')renderAll();
}catch(e){console.log('seedRock',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u)setTimeout(seedRock,2500)});

/* ---------- One-time: add "Scissors" and rework tonight's (12/9) Buffs plan ---------- */
const SCISSORS={id:'scissors',name:'Ralphie',series:'Buffs playbook',teams:['buf'],tags:['Sets / plays','Passing','Spacing'],
 text:`Ralphie = pass into the high post, then two cutters scissor off him.
SET IT: 5 flashes to the high post (free-throw line). 1 at the top, 2 on the right wing, 3 on the left wing, 4 on the weak-side block.
ENTRY: 1 passes to 5 and is the FIRST cutter: step away, then cut hard off 5's shoulder to the basket.
2 is the SECOND cutter: wait a beat for 1 to go by, then cut off 5's other shoulder. Both cutters brush shoulders with 5 so their defenders get stuck on him.
5: catch, face the basket, chin the ball. Hand off or pass to the open cutter. Both covered? Turn and score, or kick to 3.
FLOW: no shot? 1 and 2 fill back out to the wing and the top, and we go straight into whatever offense is called.`,
 dg:{ph:[
  {n:'Set it: 5 flashes to the high post',ball:'1',p:{'1':[250,300],'2':[447,188],'3':[55,180],'4':[175,85],'5':[330,120]},
   L:[{t:'c',f:'5',a:[[330,120],[290,170],[250,205]]}]},
  {n:'Entry: 1 passes to 5 and cuts first',ball:'1',p:{'1':[250,300],'2':[447,188],'3':[55,180],'4':[175,85],'5':[250,205]},
   L:[{t:'p',f:'1',to:'5',a:[[250,300],[250,212]]},{t:'c',f:'1',a:[[250,300],[290,250],[278,200],[290,90]]}]},
  {n:'2 cuts second, off 5’s other shoulder',ball:'5',p:{'1':[290,90],'2':[447,188],'3':[55,180],'4':[175,85],'5':[250,205]},
   L:[{t:'c',f:'2',a:[[447,188],[330,245],[222,220],[205,100]]},{t:'p',f:'5',to:'2',a:[[250,205],[215,120]]},{t:'p',f:'5',to:'1',a:[[250,205],[288,100]]}]},
  {n:'No shot: fill out and go into our offense',ball:'5',p:{'1':[290,90],'2':[205,100],'3':[55,180],'4':[175,85],'5':[250,205]},
   L:[{t:'c',f:'1',a:[[290,90],[400,120],[447,188]]},{t:'c',f:'2',a:[[205,100],[180,220],[250,300]]},{t:'p',f:'5',to:'2',a:[[250,205],[250,292]]}]}
 ]}};
function seedScissors(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.sc1'))return;
  if(!S.plays||!S.plays.rock){setTimeout(seedScissors,1500);return}
  let sc=Object.values(S.plays).find(p=>/scissor/i.test(p.name||'')&&(p.teams||[]).includes('buf'));
  if(!sc){sc=Object.assign({},SCISSORS,{by:me||'Niko Sirios',at:Date.now(),updatedAt:Date.now()});S.plays.scissors=sc;ls('plays',S.plays);db.doc('plays/scissors').set(JSON.parse(JSON.stringify(sc))).catch(()=>{})}
  const date='2026-12-09';if(ymd(new Date())>date){localStorage.setItem('seed.sc1','1');return}
  const id=Object.keys(S.prs).find(k=>k.startsWith('buf_'+date));const it=id&&S.prs[id];
  if(!it||!it.plan||!it.plan.some(b=>b.d==='play:rock')){setTimeout(seedScissors,2000);return}
  if(it.plan.some(b=>b.d==='play:'+sc.id)){localStorage.setItem('seed.sc1','1');return}
  const len=minsBetween(it.start,it.end)||60;
  let P=it.plan.filter(b=>!/big-?man jobs/i.test(DRX(b.d).n||'')&&b.d!=='jobs');
  const ri=P.findIndex(b=>b.d==='play:rock');const rock=P[ri];
  rock.note='Rep Rock both sides: 5-on-0 walk-through, then live 5-on-5. Finish every rep by flowing into an offense.';
  P.splice(ri+1,0,{cat:'shell',d:'play:'+sc.id,m:8,note:'Rep Scissors both sides, walk-through then live. Same finish: flow straight into an offense.'});
  const lay=P.find(b=>/speed layups/i.test(DRX(b.d).n||''));const ala=P.find(b=>/alabama/i.test(DRX(b.d).n||'')||b.cat==='comp');
  if(ala)ala.note='If another team is in the gym, make this a scrimmage instead. Start possessions with Rock or Scissors.';
  let left=len-P.reduce((a,b)=>a+(+b.m||0),0);
  if(left>0&&lay){const g=Math.min(left,Math.max(0,10-lay.m));lay.m+=g;left-=g}
  if(left>0&&ala){ala.m+=left;left=0}
  if(left<0)for(const b of P.filter(b=>b.cat==='fund').sort((a,c)=>c.m-a.m)){if(left>=0)break;const cut=Math.min(-left,Math.max(0,b.m-5));b.m-=cut;left+=cut}
  it.plan=P;savePr(id);localStorage.setItem('seed.sc1','1');if(typeof renderAll==='function')renderAll();
}catch(e){console.log('seedScissors',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u)setTimeout(seedScissors,4000)});

/* ---------- One-time: Buffs names — Rock is "Boulder", Scissors is "Ralphie" ---------- */
function seedRename(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.ren1'))return;
  if(!S.plays||!S.plays.rock||!S.plays.scissors){setTimeout(seedRename,2000);return}
  const fix=(id,from,to)=>{const p=S.plays[id];if(!p||p.name===to)return;const re=new RegExp('\\b'+from+'\\b','g');
    const n=JSON.parse(JSON.stringify(p));n.name=to;n.text=String(n.text||'').replace(re,to);if(n.dg&&n.dg.ph)n.dg.ph.forEach(ph=>{if(ph.n)ph.n=ph.n.replace(re,to)});n.updatedAt=Date.now();
    S.plays[id]=n;ls('plays',S.plays);db.doc('plays/'+id).set(n).catch(()=>{})};
  fix('rock','Rock','Boulder');fix('scissors','Scissors','Ralphie');
  // practice-plan notes that mention the old names
  Object.entries(S.prs).forEach(([id,it])=>{if(!id.startsWith('buf_')||!it.plan)return;let ch=false;
    it.plan.forEach(b=>{if(b.note){const t=b.note.replace(/\bRock\b/g,'Boulder').replace(/\bScissors\b/g,'Ralphie');if(t!==b.note){b.note=t;ch=true}}});if(ch)savePr(id)});
  localStorage.setItem('seed.ren1','1');if(typeof renderAll==='function')renderAll();
}catch(e){console.log('seedRename',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u)setTimeout(seedRename,6000)});

/* ---------- One-time: load the league schedule for 12/12, 12/19 and 1/9 (pasted 12/12) ---------- */
const LEAGUE_SEED="SATURDAY, DECEMBER 12, 2026\nBY DATE\nBOX SCORES\nVISITOR\tV\tHOME\tH\tLOCATION\tSTATUS\n3/4 WARRIORS\n - \n3/4 BLAZERS\n - \nWarm Springs Middle School --- Court 1\n8:00 AM PST\n1/2 HORNETS\n - \n1/2 WARRIORS\n - \nWarm Springs Middle School --- Court 2\n8:00 AM PST\nK/1 KNICKS\n - \nK/1 BULLS\n - \nWarm Springs Middle School --- Court 2\n8:55 AM PST\n3/4 MAVERICKS\n - \n3/4 BUCKS\n - \nWarm Springs Middle School --- Court 1\n8:55 AM PST\n3/4 TIMBERWOLVES\n - \n3/4 76ERS\n - \nWarm Springs Middle School --- Court 1\n9:50 AM PST\n1/2 SPURS\n - \n1/2 BULLS\n - \nWarm Springs Middle School --- Court 2\n9:50 AM PST\n1/2 TIMBERWOLVES\n - \n1/2 PISTONS\n - \nWarm Springs Middle School --- Court 2\n10:45 AM PST\n3/4/5 VALKYRIES\n - \n3/4/5 SPARKS\n - \nWarm Springs Middle School --- Court 1\n10:45 AM PST\nK/1 LAKERS\n - \nK/1 HORNETS\n - \nWarm Springs Middle School --- Court 2\n11:40 AM PST\n3/4 NUGGETS\n - \n3/4 CELTICS\n - \nWarm Springs Middle School --- Court 1\n11:40 AM PST\n6/7/8 DUKE\n - \n6/7/8 UCLA\n - \nMurrieta Valley High School --- Court 3\n12:30 PM PST\n5/6 DUKE\n - \n5/6 FLORIDA\n - \nMurrieta Valley High School --- Court 1\n12:30 PM PST\n7/8 BAYLOR\n - \n7/8 UNLV\n - \nMurrieta Valley High School --- Court 2\n12:30 PM PST\n3/4/5 DREAM\n - \n3/4/5 ACES\n - \nWarm Springs Middle School --- Court 1\n12:35 PM PST\n1/2 KNICKS\n - \n1/2 RAPTORS\n - \nWarm Springs Middle School --- Court 2\n12:35 PM PST\n5/6 ILLINOIS\n - \n5/6 CINCINNATI\n - \nMurrieta Valley High School --- Court 3\n1:25 PM PST\n5/6 MEMPHIS\n - \n5/6 UNLV\n - \nMurrieta Valley High School --- Court 1\n1:25 PM PST\nHS UCONN\n - \nHS DUKE\n - \nMurrieta Valley High School --- Court 2\n1:25 PM PST\n3/4 MAGIC\n - \n3/4 ROCKETS\n - \nWarm Springs Middle School --- Court 1\n1:30 PM PST\n1/2 MAVERICKS\n - \n1/2 LAKERS\n - \nWarm Springs Middle School --- Court 2\n1:30 PM PST\n3/4/5 FEVER\n - \n3/4/5 TEMPO\n - \nMurrieta Valley High School --- Court 1\n2:20 PM PST\n5/6 KENTUCKY\n - \n5/6 UCONN\n - \nMurrieta Valley High School --- Court 3\n2:20 PM PST\n7/8 UCONN\n - \n7/8 COLORADO\n - \nMurrieta Valley High School --- Court 2\n2:20 PM PST\n5/6 LSU\n - \n5/6 UCLA\n - \nWarm Springs Middle School --- Court 1\n2:25 PM PST\n1/2 MAGIC\n - \n1/2 SPARKS\n - \nWarm Springs Middle School --- Court 2\n2:25 PM PST\n7/8 SDSU\n - \n7/8 DUKE\n - \nMurrieta Valley High School --- Court 2\n3:15 PM PST\n5/6 TEXAS TECH\n - \n5/6 ARIZONA\n - \nMurrieta Valley High School --- Court 3\n3:15 PM PST\n7/8 ARIZONA\n - \n7/8 UCLA\n - \nMurrieta Valley High School --- Court 1\n3:15 PM PST\n3/4 BULLS\n - \n3/4 GRIZZLIES\n - \nWarm Springs Middle School --- Court 2\n3:20 PM PST\n3/4 WIZARDS\n - \n3/4 LAKERS\n - \nWarm Springs Middle School --- Court 1\n3:20 PM PST\n7/8 USC\n - \n7/8 AUBURN\n - \nMurrieta Valley High School --- Court 1\n4:10 PM PST\nHS SDSU\n - \nHS UCLA\n - \nMurrieta Valley High School --- Court 2\n4:10 PM PST\n6/7/8 SDSU\n - \n6/7/8 USC\n - \nMurrieta Valley High School --- Court 3\n4:10 PM PST\n3/4 RAPTORS\n - \n3/4 CLIPPERS\n - \nWarm Springs Middle School --- Court 1\n4:15 PM PST\n3/4 SPURS\n - \n3/4 KNICKS\n - \nWarm Springs Middle School --- Court 2\n4:15 PM PST\n7/8 MARQUETTE\n - \n7/8 MIAMI\n - \nMurrieta Valley High School --- Court 2\n5:05 PM PST\n5/6 COLORADO\n - \n5/6 AIR FORCE\n - \nMurrieta Valley High School --- Court 1\n5:05 PM PST\n5/6 USC\n - \n5/6 SDSU\n - \nMurrieta Valley High School --- Court 3\n5:05 PM PST\n6/7/8 UCONN\n - \n6/7/8 USC\n - \nMurrieta Valley High School --- Court 3\n6:00 PM PST\n5/6 HOWARD\n - \n5/6 MICHIGAN\n - \nMurrieta Valley High School --- Court 1\n6:00 PM PST\nHS COLORADO\n - \nHS UCLA\n - \nMurrieta Valley High School --- Court 2\n6:00 PM PST\n5/6 ALABAMA\n - \n5/6 NORTH CAROLINA\n - \nMurrieta Valley High School --- Court 3\n6:55 PM PST\n7/8 LONG BEACH ST\n 0 \n7/8 AUBURN\n 1 \nMurrieta Valley High School --- Court 2\n FINAL\n5/6 GONZAGA\n - \n5/6 VILLANOVA\n - \nMurrieta Valley High School --- Court 1\n6:55 PM PST\n\nSATURDAY, DECEMBER 19, 2026\nBY DATE\nBOX SCORES\nVISITOR\tV\tHOME\tH\tLOCATION\tSTATUS\nCyclones 1\n - \nCyclones A\n - \nThompson Middle School --- Court 1\n8:00 AM PST\n3/4 WARRIORS\n - \n3/4 WIZARDS\n - \nThompson Middle School --- Court 2\n8:55 AM PST\n1/2 HORNETS\n - \n1/2 BULLS\n - \nThompson Middle School --- Court 1\n8:55 AM PST\nK/1 HORNETS\n - \nK/1 KNICKS\n - \nThompson Middle School --- Court 1\n9:50 AM PST\n3/4/5 SPARKS\n - \n3/4/5 TEMPO\n - \nThompson Middle School --- Court 2\n9:50 AM PST\n3/4 CLIPPERS\n - \n3/4 76ERS\n - \nThompson Middle School --- Court 2\n10:45 AM PST\n1/2 WARRIORS\n - \n1/2 LAKERS\n - \nThompson Middle School --- Court 1\n10:45 AM PST\n3/4/5 VALKYRIES\n - \n3/4/5 DREAM\n - \nThompson Middle School --- Court 2\n11:40 AM PST\n1/2 KNICKS\n - \n1/2 PISTONS\n - \nThompson Middle School --- Court 1\n11:40 AM PST\n3/4 BUCKS\n - \n3/4 NUGGETS\n - \nThompson Middle School --- Court 2\n12:35 PM PST\nK/1 BULLS\n - \nK/1 LAKERS\n - \nThompson Middle School --- Court 1\n12:35 PM PST\n3/4/5 ACES\n - \n3/4/5 FEVER\n - \nThompson Middle School --- Court 2\n1:30 PM PST\n6/7/8 UCLA\n - \n6/7/8 UCONN\n - \nMurrieta Mesa High School --- Court 1\n1:30 PM PST\n1/2 MAVERICKS\n - \n1/2 MAGIC\n - \nThompson Middle School --- Court 1\n1:30 PM PST\n7/8 DUKE\n - \n7/8 BAYLOR\n - \nMurrieta Mesa High School --- Court 2\n1:30 PM PST\n5/6 CINCINNATI\n - \n5/6 FLORIDA\n - \nMurrieta Mesa High School --- Court 3\n1:30 PM PST\n5/6 VILLANOVA\n - \n5/6 HOWARD\n - \nMurrieta Mesa High School --- Court 3\n2:25 PM PST\n3/4 MAGIC\n - \n3/4 RAPTORS\n - \nThompson Middle School --- Court 2\n2:25 PM PST\n1/2 RAPTORS\n - \n1/2 SPURS\n - \nThompson Middle School --- Court 1\n2:25 PM PST\n7/8 LONG BEACH ST\n - \n7/8 UCONN\n - \nMurrieta Mesa High School --- Court 1\n2:25 PM PST\n7/8 AUBURN\n - \n7/8 COLORADO\n - \nMurrieta Mesa High School --- Court 2\n2:25 PM PST\n5/6 UCLA\n - \n5/6 MICHIGAN\n - \nMurrieta Mesa High School --- Court 1\n3:20 PM PST\n5/6 COLORADO\n - \n5/6 TEXAS TECH\n - \nMurrieta Mesa High School --- Court 3\n3:20 PM PST\nHS UCLA\n - \nHS UCONN\n - \nMurrieta Mesa High School --- Court 2\n3:20 PM PST\n3/4 LAKERS\n - \n3/4 ROCKETS\n - \nThompson Middle School --- Court 2\n3:20 PM PST\n1/2 SPARKS\n - \n1/2 TIMBERWOLVES\n - \nThompson Middle School --- Court 1\n3:20 PM PST\n7/8 UNLV\n - \n7/8 SDSU\n - \nMurrieta Mesa High School --- Court 1\n4:15 PM PST\n6/7/8 SDSU\n - \n6/7/8 DUKE\n - \nMurrieta Mesa High School --- Court 2\n4:15 PM PST\n5/6 ILLINOIS\n - \n5/6 AIR FORCE\n - \nMurrieta Mesa High School --- Court 3\n4:15 PM PST\n3/4 BLAZERS\n - \n3/4 KNICKS\n - \nThompson Middle School --- Court 2\n4:15 PM PST\n3/4 BULLS\n - \n3/4 TIMBERWOLVES\n - \nThompson Middle School --- Court 1\n4:15 PM PST\n5/6 LSU\n - \n5/6 ALABAMA\n - \nMurrieta Mesa High School --- Court 1\n5:10 PM PST\n5/6 UCONN\n - \n5/6 USC\n - \nMurrieta Mesa High School --- Court 3\n5:10 PM PST\n3/4 CELTICS\n - \n3/4 MAVERICKS\n - \nThompson Middle School --- Court 2\n5:10 PM PST\n3/4 GRIZZLIES\n - \n3/4 SPURS\n - \nThompson Middle School --- Court 1\n5:10 PM PST\n7/8 ARIZONA\n - \n7/8 MARQUETTE\n - \nMurrieta Mesa High School --- Court 2\n5:10 PM PST\n5/6 DUKE\n - \n5/6 GONZAGA\n - \nMurrieta Mesa High School --- Court 3\n6:05 PM PST\n6/7/8 USC\n - \n6/7/8 DUKE\n - \nMurrieta Mesa High School --- Court 1\n6:05 PM PST\nHS COLORADO\n - \nHS SDSU\n - \nMurrieta Mesa High School --- Court 2\n6:05 PM PST\n5/6 NORTH CAROLINA\n - \n5/6 MEMPHIS\n - \nMurrieta Mesa High School --- Court 3\n7:00 PM PST\n5/6 UNLV\n - \n5/6 KENTUCKY\n - \nMurrieta Mesa High School --- Court 1\n7:00 PM PST\n7/8 UCLA\n - \n7/8 MARQUETTE\n - \nMurrieta Mesa High School --- Court 2\n7:00 PM PST\n5/6 ARIZONA\n - \n5/6 SDSU\n - \nMurrieta Mesa High School --- Court 3\n7:55 PM PST\n7/8 MIAMI\n - \n7/8 USC\n - \nMurrieta Mesa High School --- Court 1\n7:55 PM PST\nHS DUKE\n - \nHS COLORADO\n - \nMurrieta Mesa High School --- Court 2\n7:55 PM PST\n\nSATURDAY, JANUARY 9, 2027\nBY DATE\nBOX SCORES\nVISITOR\tV\tHOME\tH\tLOCATION\tSTATUS\nCyclones A\n - \nCyclones 1\n - \nThompson Middle School --- Court 1\n8:00 AM PST\n5/6 FLORIDA\n - \n5/6 COLORADO\n - \nMurrieta Valley High School --- Court 1\n8:00 AM PST\n7/8 UCONN\n - \n7/8 MIAMI\n - \nMurrieta Valley High School --- Court 2\n8:00 AM PST\n5/6 GONZAGA\n - \n5/6 MEMPHIS\n - \nMurrieta Valley High School --- Court 3\n8:00 AM PST\n1/2 BULLS\n - \n1/2 KNICKS\n - \nThompson Middle School --- Court 1\n8:55 AM PST\n5/6 SDSU\n - \n5/6 TEXAS TECH\n - \nMurrieta Valley High School --- Court 1\n8:55 AM PST\n7/8 BAYLOR\n - \n7/8 LONG BEACH ST\n - \nMurrieta Valley High School --- Court 2\n8:55 AM PST\n3/4 CLIPPERS\n - \n3/4 WARRIORS\n - \nThompson Middle School --- Court 2\n8:55 AM PST\n6/7/8 USC\n - \n6/7/8 UCLA\n - \nMurrieta Valley High School --- Court 3\n8:55 AM PST\n3/4/5 FEVER\n - \n3/4/5 VALKYRIES\n - \nThompson Middle School --- Court 2\n9:50 AM PST\n5/6 ARIZONA\n - \n5/6 LSU\n - \nMurrieta Valley High School --- Court 3\n9:50 AM PST\n5/6 CINCINNATI\n - \n5/6 UNLV\n - \nMurrieta Valley High School --- Court 1\n9:50 AM PST\n7/8 MARQUETTE\n - \n7/8 UNLV\n - \nMurrieta Valley High School --- Court 2\n9:50 AM PST\nK/1 KNICKS\n - \nK/1 LAKERS\n - \nThompson Middle School --- Court 1\n9:50 AM PST\n7/8 COLORADO\n - \n7/8 LONG BEACH ST\n - \nMurrieta Valley High School --- Court 2\n10:45 AM PST\n5/6 KENTUCKY\n - \n5/6 ILLINOIS\n - \nMurrieta Valley High School --- Court 1\n10:45 AM PST\n1/2 LAKERS\n - \n1/2 HORNETS\n - \nThompson Middle School --- Court 1\n10:45 AM PST\n3/4 76ERS\n - \n3/4 MAGIC\n - \nMurrieta Valley High School --- Court 3\n10:45 AM PST\n3/4 ROCKETS\n - \n3/4 GRIZZLIES\n - \nThompson Middle School --- Court 2\n10:45 AM PST\nK/1 HORNETS\n - \nK/1 BULLS\n - \nThompson Middle School --- Court 1\n11:40 AM PST\n5/6 VILLANOVA\n - \n5/6 USC\n - \nMurrieta Valley High School --- Court 1\n11:40 AM PST\nHS DUKE\n - \nHS UCLA\n - \nMurrieta Valley High School --- Court 2\n11:40 AM PST\n5/6 MICHIGAN\n - \n5/6 ALABAMA\n - \nMurrieta Valley High School --- Court 3\n11:40 AM PST\n3/4/5 ACES\n - \n3/4/5 TEMPO\n - \nThompson Middle School --- Court 2\n11:40 AM PST\n7/8 SDSU\n - \n7/8 ARIZONA\n - \nMurrieta Valley High School --- Court 2\n12:35 PM PST\n5/6 AIR FORCE\n - \n5/6 DUKE\n - \nMurrieta Valley High School --- Court 3\n12:35 PM PST\n3/4 NUGGETS\n - \n3/4 SPURS\n - \nThompson Middle School --- Court 2\n12:35 PM PST\n5/6 HOWARD\n - \n5/6 UCONN\n - \nMurrieta Valley High School --- Court 1\n12:35 PM PST\n1/2 PISTONS\n - \n1/2 SPARKS\n - \nThompson Middle School --- Court 1\n12:35 PM PST\n7/8 DUKE\n - \n7/8 USC\n - \nMurrieta Valley High School --- Court 1\n1:30 PM PST\n1/2 RAPTORS\n - \n1/2 WARRIORS\n - \nThompson Middle School --- Court 1\n1:30 PM PST\nHS SDSU\n - \nHS DUKE\n - \nMurrieta Valley High School --- Court 2\n1:30 PM PST\n6/7/8 UCONN\n - \n6/7/8 SDSU\n - \nMurrieta Valley High School --- Court 3\n1:30 PM PST\n3/4/5 DREAM\n - \n3/4/5 SPARKS\n - \nThompson Middle School --- Court 2\n1:30 PM PST\n5/6 NORTH CAROLINA\n - \n5/6 UCLA\n - \nMurrieta Valley High School --- Court 1\n2:25 PM PST\n7/8 AUBURN\n - \n7/8 UCLA\n - \nMurrieta Valley High School --- Court 2\n2:25 PM PST\n1/2 MAGIC\n - \n1/2 TIMBERWOLVES\n - \nThompson Middle School --- Court 1\n2:25 PM PST\n3/4 BLAZERS\n - \n3/4 WIZARDS\n - \nMurrieta Valley High School --- Court 3\n2:25 PM PST\n3/4 TIMBERWOLVES\n - \n3/4 MAVERICKS\n - \nThompson Middle School --- Court 2\n2:25 PM PST\nHS UCONN\n - \nHS COLORADO\n - \nMurrieta Valley High School --- Court 2\n3:20 PM PST\n1/2 SPURS\n - \n1/2 MAVERICKS\n - \nThompson Middle School --- Court 1\n3:20 PM PST\n6/7/8 DUKE\n - \n6/7/8 UCONN\n - \nMurrieta Valley High School --- Court 1\n3:20 PM PST\n3/4 BUCKS\n - \n3/4 LAKERS\n - \nThompson Middle School --- Court 2\n3:20 PM PST\n3/4 CELTICS\n - \n3/4 RAPTORS\n - \nThompson Middle School --- Court 1\n4:15 PM PST\n3/4 KNICKS\n - \n3/4 BULLS\n - \nThompson Middle School --- Court 2\n4:15 PM PST\n";
function seedLeague(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.lg1'))return;
  if(!Object.keys(DIVT||{}).length||typeof parseLeague!=='function'){setTimeout(seedLeague,1500);return}
  const lg=parseLeague(LEAGUE_SEED);if(!lg.length){localStorage.setItem('seed.lg1','1');return}
  const by={};lg.forEach(x=>(by[x.dv]=by[x.dv]||[]).push(x));
  Object.entries(by).forEach(([dv,add])=>{const kk=dv.replace('/','');const d0=S.stand[kk]||{rows:{}};const L=(d0.games||[]).slice();
    add.forEach(x0=>{const x=Object.assign({},x0);delete x.dv;if(!L.some(y=>y.d===x.d&&[y.a,y.b].sort().join()===[x.a,x.b].sort().join()))L.push(x)});
    const nd=Object.assign({},d0,{games:L});S.stand[kk]=nd;db.doc('standings/'+kk).set(JSON.parse(JSON.stringify(nd))).catch(()=>{})});
  ls('stand',S.stand);localStorage.setItem('seed.lg1','1');schedulePublish();if(typeof renderAll==='function')renderAll();
}catch(e){console.log('seedLeague',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u)setTimeout(seedLeague,7000)});

/* ---------- One-time: 12/12 league finals (scores into the division games + our own game results) ---------- */
const RESULTS_1212="SATURDAY, DECEMBER 12, 2026\n3/4 WARRIORS\n 43 \n3/4 BLAZERS\n 14 \nWarm Springs Middle School --- Court 1\n FINAL\n1/2 HORNETS\n 6 \n1/2 WARRIORS\n 32 \nWarm Springs Middle School --- Court 2\n FINAL\n3/4 MAVERICKS\n 26 \n3/4 BUCKS\n 12 \nWarm Springs Middle School --- Court 1\n FINAL\n3/4 TIMBERWOLVES\n 13 \n3/4 76ERS\n 18 \nWarm Springs Middle School --- Court 1\n FINAL\n1/2 SPURS\n 18 \n1/2 BULLS\n 30 \nWarm Springs Middle School --- Court 2\n FINAL\n1/2 TIMBERWOLVES\n 16 \n1/2 PISTONS\n 21 \nWarm Springs Middle School --- Court 2\n FINAL\n3/4 NUGGETS\n 12 \n3/4 CELTICS\n 7 \nWarm Springs Middle School --- Court 1\n FINAL\n5/6 DUKE\n 39 \n5/6 FLORIDA\n 13 \nMurrieta Valley High School --- Court 1\n FINAL\n1/2 KNICKS\n 20 \n1/2 RAPTORS\n 16 \nWarm Springs Middle School --- Court 2\n FINAL\n5/6 ILLINOIS\n 23 \n5/6 CINCINNATI\n 33 \nMurrieta Valley High School --- Court 3\n FINAL\n5/6 MEMPHIS\n 14 \n5/6 UNLV\n 37 \nMurrieta Valley High School --- Court 1\n FINAL\n3/4 MAGIC\n 15 \n3/4 ROCKETS\n 7 \nWarm Springs Middle School --- Court 1\n FINAL\n1/2 MAVERICKS\n 14 \n1/2 LAKERS\n 45 \nWarm Springs Middle School --- Court 2\n FINAL\n5/6 KENTUCKY\n 34 \n5/6 UCONN\n 15 \nMurrieta Valley High School --- Court 3\n FINAL\n5/6 LSU\n 21 \n5/6 UCLA\n 7 \nWarm Springs Middle School --- Court 1\n FINAL\n1/2 MAGIC\n 42 \n1/2 SPARKS\n 14 \nWarm Springs Middle School --- Court 2\n FINAL\n5/6 TEXAS TECH\n 60 \n5/6 ARIZONA\n 5 \nMurrieta Valley High School --- Court 3\n FINAL\n3/4 BULLS\n 6 \n3/4 GRIZZLIES\n 24 \nWarm Springs Middle School --- Court 2\n FINAL\n3/4 WIZARDS\n 30 \n3/4 LAKERS\n 14 \nWarm Springs Middle School --- Court 1\n FINAL\n3/4 RAPTORS\n 2 \n3/4 CLIPPERS\n 8 \nWarm Springs Middle School --- Court 1\n FINAL\n3/4 SPURS\n 26 \n3/4 KNICKS\n 0 \nWarm Springs Middle School --- Court 2\n FINAL\n5/6 COLORADO\n 23 \n5/6 AIR FORCE\n 11 \nMurrieta Valley High School --- Court 1\n FINAL\n5/6 USC\n 24 \n5/6 SDSU\n 26 \nMurrieta Valley High School --- Court 3\n FINAL\n5/6 HOWARD\n 53 \n5/6 MICHIGAN\n 20 \nMurrieta Valley High School --- Court 1\n FINAL\n5/6 ALABAMA\n 63 \n5/6 NORTH CAROLINA\n 6 \nMurrieta Valley High School --- Court 3\n FINAL\n5/6 GONZAGA\n 39 \n5/6 VILLANOVA\n 13 \nMurrieta Valley High School --- Court 1\n FINAL\n";
function seedResults1212(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.r1212'))return;
  if(!Object.keys(DIVT||{}).length||typeof parseLeague!=='function'||!localStorage.getItem('seed.lg1')){setTimeout(seedResults1212,2000);return}
  const lg=parseLeague(RESULTS_1212);if(!lg.length){localStorage.setItem('seed.r1212','1');return}
  const by={};lg.forEach(x=>(by[x.dv]=by[x.dv]||[]).push(x));
  Object.entries(by).forEach(([dv,add])=>{const kk=dv.replace('/','');const d0=S.stand[kk]||{rows:{}};const L=(d0.games||[]).slice();
    add.forEach(x0=>{const x=Object.assign({},x0);delete x.dv;const i=L.findIndex(y=>y.d===x.d&&[y.a,y.b].sort().join()===[x.a,x.b].sort().join());
      if(i<0)L.push(x);else{const sw=L[i].a!==x.a;L[i].as=sw?x.bs:x.as;L[i].bs=sw?x.as:x.bs}});
    const nd=Object.assign({},d0,{games:L});S.stand[kk]=nd;db.doc('standings/'+kk).set(JSON.parse(JSON.stringify(nd))).catch(()=>{})});
  // our own three games: put the final score on the Game results page (keeps any stats already entered)
  ORDER.forEach(k=>{const me=myId(k);G(k).forEach(g=>{if(gYmd(g)!=='2026-12-12'||!g.sid)return;
    const x=lg.find(y=>(y.a===me&&y.b===g.sid)||(y.b===me&&y.a===g.sid));if(!x||x.as==null)return;
    const us=x.a===me?x.as:x.bs,them=x.a===me?x.bs:x.as;const id=boxId(k,g);const b=Object.assign({stats:{}},S.box[id]||{});
    if(b.us!==''&&b.us!=null&&b.them!==''&&b.them!=null)return;
    Object.assign(b,{us,them,sid:g.sid||'',opp:g.opp,ha:g.ha,date:gYmd(g),by:b.by||'League final',at:Date.now()});S.box[id]=b;db.doc('box/'+id).set(JSON.parse(JSON.stringify(b))).catch(()=>{})})});
  ls('stand',S.stand);ls('box',S.box);localStorage.setItem('seed.r1212','1');schedulePublish();if(typeof renderAll==='function')renderAll();
}catch(e){console.log('seedResults1212',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u)setTimeout(seedResults1212,9000)});
const RESULTS_1219="SATURDAY, DECEMBER 19, 2026\n3/4 WARRIORS\n 13 \n3/4 WIZARDS\n 24 \nThompson Middle School --- Court 2\n FINAL\n1/2 HORNETS\n 8 \n1/2 BULLS\n 37 \nThompson Middle School --- Court 1\n FINAL\n3/4 CLIPPERS\n 7 \n3/4 76ERS\n 18 \nThompson Middle School --- Court 2\n FINAL\n1/2 WARRIORS\n 11 \n1/2 LAKERS\n 24 \nThompson Middle School --- Court 1\n FINAL\n1/2 KNICKS\n 17 \n1/2 PISTONS\n 3 \nThompson Middle School --- Court 1\n FINAL\n3/4 BUCKS\n 19 \n3/4 NUGGETS\n 12 \nThompson Middle School --- Court 2\n FINAL\n1/2 MAVERICKS\n 23 \n1/2 MAGIC\n 23 \nThompson Middle School --- Court 1\n FINAL\n3/4 MAGIC\n 26 \n3/4 RAPTORS\n 17 \nThompson Middle School --- Court 2\n FINAL\n1/2 RAPTORS\n 13 \n1/2 SPURS\n 17 \nThompson Middle School --- Court 1\n FINAL\n3/4 LAKERS\n 32 \n3/4 ROCKETS\n 2 \nThompson Middle School --- Court 2\n FINAL\n1/2 SPARKS\n 7 \n1/2 TIMBERWOLVES\n 24 \nThompson Middle School --- Court 1\n FINAL\n3/4 BLAZERS\n 26 \n3/4 KNICKS\n 4 \nThompson Middle School --- Court 2\n FINAL\n3/4 BULLS\n 12 \n3/4 TIMBERWOLVES\n 9 \nThompson Middle School --- Court 1\n FINAL\n3/4 CELTICS\n 10 \n3/4 MAVERICKS\n 9 \nThompson Middle School --- Court 2\n FINAL\n3/4 GRIZZLIES\n 20 \n3/4 SPURS\n 15 \nThompson Middle School --- Court 1\n FINAL\n";
function seedResults1219(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.r1219'))return;
  if(!Object.keys(DIVT||{}).length||typeof parseLeague!=='function'||!localStorage.getItem('seed.lg1')){setTimeout(seedResults1219,2000);return}
  const lg=parseLeague(RESULTS_1219);if(!lg.length){localStorage.setItem('seed.r1219','1');return}
  const by={};lg.forEach(x=>(by[x.dv]=by[x.dv]||[]).push(x));
  Object.entries(by).forEach(([dv,add])=>{const kk=dv.replace('/','');const d0=S.stand[kk]||{rows:{}};const L=(d0.games||[]).slice();
    add.forEach(x0=>{const x=Object.assign({},x0);delete x.dv;const i=L.findIndex(y=>y.d===x.d&&[y.a,y.b].sort().join()===[x.a,x.b].sort().join());
      if(i<0)L.push(x);else{const sw=L[i].a!==x.a;L[i].as=sw?x.bs:x.as;L[i].bs=sw?x.as:x.bs}});
    const nd=Object.assign({},d0,{games:L});S.stand[kk]=nd;db.doc('standings/'+kk).set(JSON.parse(JSON.stringify(nd))).catch(()=>{})});
  // our own three games: put the final score on the Game results page (keeps any stats already entered)
  ORDER.forEach(k=>{const me=myId(k);G(k).forEach(g=>{if(gYmd(g)!=='2026-12-19'||!g.sid)return;
    const x=lg.find(y=>(y.a===me&&y.b===g.sid)||(y.b===me&&y.a===g.sid));if(!x||x.as==null)return;
    const us=x.a===me?x.as:x.bs,them=x.a===me?x.bs:x.as;const id=boxId(k,g);const b=Object.assign({stats:{}},S.box[id]||{});
    if(b.us!==''&&b.us!=null&&b.them!==''&&b.them!=null)return;
    Object.assign(b,{us,them,sid:g.sid||'',opp:g.opp,ha:g.ha,date:gYmd(g),by:b.by||'League final',at:Date.now()});S.box[id]=b;db.doc('box/'+id).set(JSON.parse(JSON.stringify(b))).catch(()=>{})})});
  ls('stand',S.stand);ls('box',S.box);localStorage.setItem('seed.r1219','1');schedulePublish();if(typeof renderAll==='function')renderAll();
}catch(e){console.log('seedResults1219',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u)setTimeout(seedResults1219,10000)});


/* ---------- One-time: put Wyatt Fowler (#23) back on the Lakers roster (removed by mistake 12/13) ---------- */
const PICS={buf:{t:'9:10 AM',w:'right after our 8:00 AM game at the same school',j:' We’re the home team (white) for the game, so bring the black side ready for photos.'},
 lal:{t:'11:30 AM',w:'right after our 10:45 AM game at Thompson Middle School. MVHS is a 1 to 2 minute drive from Thompson, so head straight over when the game ends',j:''},
 nug:{t:'12:00 PM',w:'before our 12:35 PM game at Thompson Middle School. MVHS is a 1 to 2 minute drive from Thompson: be at MVHS by about 11:50 for photos, then drive straight over to Thompson for warm-ups',j:''}};
function picsText(k){const x=PICS[k];return {title:`📸 Picture day: Sat, Jan 9 at ${x.t}`,
 body:`Team and individual pictures are Saturday, January 9, at Murrieta Valley High School. Our photo time is ${x.t}, ${x.w}.

Where: Murrieta Valley High, downstairs gym entrance at the Breeze Way, 42200 Nighthawk Way, Murrieta, CA 92562.

What to wear: dark (away) jersey. The whole team needs to match.${x.j}

Ordering: picture packages are not included with registration. Order ahead at https://thop.orderphotos.online/ordering/access and enter shoot key 948JVEA6 (if the link on the flyer doesn’t work, use this one). You can also pay cash or check on picture day.

Can’t make it? Make-up picture day is Saturday, January 16, 10:00 AM to 12:00 PM. You can also book an in-studio appointment at the photographer’s San Jacinto office by January 16 (Tuesday to Friday, 10:00 AM to 4:30 PM; booking reopens January 7). Call 951-654-9999 or go to https://thop.com/contact.

Questions about pictures go to the photographer (The House of Portraits): 951-566-4483.`,
 chat:`📸 Picture day is Sat, Jan 9 at Murrieta Valley High (downstairs gym, Breeze Way entrance). Our photo time is ${x.t}. Dark (away) jerseys, whole team matching.${x.j} Order link, make-up day and details are in News.`}}
async function seedPics(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.pic4'))return;
  let fl=null;try{fl=await (await fetch('/app/pics0109.json')).json()}catch(e){}
  for(const k of ['buf','lal','nug']){const x=picsText(k),at=Date.now(),me=FB.auth.currentUser.uid,nm=FB.auth.currentUser.displayName||'Coach';
    let files=[];if(fl&&fl.page){const pid='pics0109pg',tid='pics0109th';
      await db.doc(`teams/${k}/files/${pid}`).set({data:fl.page,at});await db.doc(`teams/${k}/files/${tid}`).set({data:fl.thumb,at});
      files=[{name:'Picture day flyer',pages:[pid],thumb:tid,pdf:null,more:0}]}
    const ex=await db.collection(`teams/${k}/posts`).where('seed','==','pics0109').limit(1).get();
    if(ex.size){await db.doc(`teams/${k}/posts/${ex.docs[0].id}`).update({title:x.title,body:x.body,files});continue}
    await db.collection(`teams/${k}/posts`).doc().set({kind:'team',title:x.title,body:x.body,pinned:true,notify:true,files,at,by:me,byName:nm,seed:'pics0109'});
    await db.collection(`teams/${k}/chat`).doc().set({uid:me,name:nm,text:x.chat,at:at+1})}
  localStorage.setItem('seed.pic4','1');
}catch(e){console.log('seedPics',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u&&/^niko\.sirios@/i.test(u.email||''))setTimeout(seedPics,7000)});
// one-time: tonight's Buffs practice (12/16) from the Texas Tech prep plan
async function seedPr1216(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.pr1216'))return;
  const id='buf_2026-12-16_1930',ref=db.doc('practices/'+id),ex=await ref.get(),old=ex.exists?ex.data():null;
  const B=(cat,d,m,note)=>({cat,d,m,note});
  const plan=[B('warm','trapesc',8,'Handlers: Bodie, Gideon, Michael, Ethan. Two retreat dribbles, never split the trap, ball out in 2 seconds.'),
    B('fund','contact',10,'Liam, Dominic, Jaxon, Gage on the pad side: jump stop off two feet, chin it, finish through the bump. Guards run full-speed layups on the other side.'),
    B('off','press3',12,'Bodie handles, Gideon flashes middle, Michael is the reverse. Half court = their backcourt: beat the trap to the half-court line.'),
    B('shell','14low',6,'Liam sets it wide and rolls hard; a twin holds the opposite dunker spot.'),
    B('shell','clear13',6,'Ethan’s set: Liam and a twin clear to the weak side; Bodie and Gideon stay wide for the kick-out.'),
    B('fund','hitfirst',10,'Forearm to hip, two-hand board, outlet to the sideline. Weak side pinches in.'),
    B('off','scrim',4,'4-on-4 half court: start every trip with Boulder or Ralphie, then flow.'),
    B('fund','ftpress',4,'1-and-1s. Every miss = team baseline sprint. We shot 4 for 10 at the line vs Air Force.')];
  const doc=Object.assign({},old||{},{id,team:'buf',date:'2026-12-16',start:'19:30',end:'20:30',loc:(old&&old.loc)||'Shivela Middle School (indoor)',
    focus:'Saturday @ Texas Tech: beat the trap, finish through contact, hit first on the boards, make free throws.',plan,updatedAt:Date.now(),by:FB.auth.currentUser.uid});
  if(old&&old.plan&&old.plan.length)doc.prevPlan=old.plan;
  await ref.set(JSON.parse(JSON.stringify(doc)));localStorage.setItem('seed.pr1216','1');
}catch(e){console.log('seedPr1216',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u&&/^niko\.sirios@/i.test(u.email||''))setTimeout(seedPr1216,6000)});
// one-time: 12/12 @ Air Force player stats from film review (points + free throws)
const FILM1212={'Michael Sirios':[6,1,2],'Jaxon Forcone':[2,0,2],'Bodie DeMarco':[4,0,0],'Ethan Ong':[2,0,0],'Liam Loomis':[0,0,0],'Gideon Lizarraga':[8,4,5],'Dominic Forcone':[0,0,0],'Gage Boyer':null};
async function seedBox1212(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.bx1212d'))return;
  if(typeof G!=='function'||typeof boxId!=='function'||!G('buf').length){setTimeout(seedBox1212,2000);return}
  const g=G('buf').find(x=>gYmd(x)==='2026-12-12');if(!g){localStorage.setItem('seed.bx1212d','1');return}
  const id=boxId('buf',g),ref=db.doc('box/'+id),snap=await ref.get();
  const b=snap.exists?snap.data():(S.box&&S.box[id])?JSON.parse(JSON.stringify(S.box[id])):{team:'buf',date:'2026-12-12',sid:g.sid||'',opp:g.opp,ha:g.ha,us:23,them:11,stats:{}};
  b.stats=b.stats||{};
  const names=(st('buf').roster||[]).map(p=>p.n).filter(Boolean);
  Object.entries(FILM1212).forEach(([nm0,v])=>{const nm=names.find(n=>n.toLowerCase()===nm0.toLowerCase())||nm0;const r=b.stats[nm]=Object.assign({},b.stats[nm]||{});
    if(v===null){r.dnp=true;r.min=0;['pts','ftm','fta'].forEach(f=>delete r[f]);return}
    delete r.dnp;r.pts=v[0];r.ftm=v[1];r.fta=v[2]});
  b.film='Player points and free throws from game film review (AI). Players total 22; the official league final is 23.';
  b.at=Date.now();b.by=b.by||FB.auth.currentUser.uid;
  await ref.set(JSON.parse(JSON.stringify(b)));if(S.box){S.box[id]=b;ls('box',S.box)}
  localStorage.setItem('seed.bx1212d','1');if(typeof renderAll==='function')renderAll();
}catch(e){console.log('seedBox1212',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u&&/^niko\.sirios@/i.test(u.email||''))setTimeout(seedBox1212,7000)});
// one-time: Buffs 12/19 @ Texas Tech: main = 8-player optimal, second lineup = Air Force rotation with Gage in Ethan's spots
async function seedTT1219(){try{
  if(!FB.auth.currentUser||localStorage.getItem('seed.tt1219'))return;
  if(typeof st!=='function'||typeof G!=='function'||!G('buf').length||!(st('buf').roster||[]).length){setTimeout(seedTT1219,2000);return}
  const k='buf',s=st(k),Q=nQ(k),R=s.roster,ix=n=>R.findIndex(p=>p.n&&p.n.toLowerCase().startsWith(n.toLowerCase()));
  const gi=G(k).findIndex(g=>gYmd(g)==='2026-12-19');if(gi<0){localStorage.setItem('seed.tt1219','1');return}
  const OPT={Bodie:['X','X','','X'],Gideon:['X','','X','X'],Michael:['','X','X','I'],Gage:['X','','X','O'],Liam:['X','X','','O'],Ethan:['','X','X','I'],Dominic:['X','','X',''],Jaxon:['','X','','X']};
  const iE=ix('Ethan'),iG=ix('Gage');
  // the live rotation is still the Air Force one if Gage sat and Ethan played
  const cur=s.rot||{},played=i=>(cur[i]||[]).some(c=>c&&c!=='');
  const af=(iE>=0&&iG>=0&&played(iE)&&!played(iG))?JSON.parse(JSON.stringify(cur)):null;
  const main={};R.forEach((p,i)=>{main[i]=Array(Q).fill('')});Object.entries(OPT).forEach(([n,c])=>{const i=ix(n);if(i>=0)main[i]=c.slice()});
  const P=R.map((p,i)=>i).filter(i=>R[i].n&&Object.keys(OPT).some(n=>R[i].n.toLowerCase().startsWith(n.toLowerCase())));
  if(typeof rotValid==='function'&&!rotValid(k,main,P)){console.log('seedTT1219: optimal failed rule check');localStorage.setItem('seed.tt1219','1');return}
  const key=P.map(i=>R[i].n).sort().join('|');s.opt=s.opt||{};s.opt[key]={};P.forEach(i=>s.opt[key][R[i].n]=main[i].slice());
  s.gi=gi;s.game=Object.assign({},G(k)[gi]);s.rot=main;s.out={g:gkey(s.game),n:[]};s.sample=false;
  if(af){const alt={};R.forEach((p,i)=>{alt[i]=(af[i]||Array(Q).fill('')).map(c=>c==='X'?'X':(c==='O'||c==='I')?'O':'')});alt[iG]=alt[iE].slice();alt[iE]=Array(Q).fill('');
    s.alt={on:true,mode:'marks',rot:alt}}
  s.ttNote=af?'af':'noaf';save();localStorage.setItem('seed.tt1219','1');if(typeof renderAll==='function')renderAll();
}catch(e){console.log('seedTT1219',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u&&/^niko\.sirios@/i.test(u.email||''))setTimeout(seedTT1219,8000)});
// one-time: Buffs 12/19 second lineup (no Ethan), marked on the bottom two cards
async function seedTT1219b(){try{
  if(!FB.auth.currentUser||localStorage.getItem('seed.tt1219b'))return;
  if(typeof st!=='function'||!(st('buf').roster||[]).length){setTimeout(seedTT1219b,2000);return}
  const k='buf',s=st(k),Q=nQ(k),R=s.roster,ix=n=>R.findIndex(p=>p.n&&p.n.toLowerCase().startsWith(n.toLowerCase()));
  const A={Bodie:['X','X','','X'],Gideon:['','X','X','X'],Michael:['X','','X','X'],Gage:['X','','X','X'],Liam:['X','X','X',''],Dominic:['X','X','','O'],Jaxon:['','X','X','O'],Ethan:['','','','']};
  const alt={};R.forEach((p,i)=>{alt[i]=Array(Q).fill('')});Object.entries(A).forEach(([n,c])=>{const i=ix(n);if(i>=0)alt[i]=c.slice()});
  s.alt={on:true,mode:'marks',rot:alt};save();localStorage.setItem('seed.tt1219b','1');if(typeof renderAll==='function')renderAll();
}catch(e){console.log('seedTT1219b',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u&&/^niko\.sirios@/i.test(u.email||''))setTimeout(seedTT1219b,9000)});
function seedWyatt(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.wy1'))return;
  const s=S.t&&S.t.lal;if(!s||!s.roster||!s.roster.length){setTimeout(seedWyatt,2000);return}
  if(!s.roster.some(p=>/wyatt/i.test(p.n||''))){const i=s.roster.findIndex(p=>!p.n);if(i>=0)s.roster[i]={n:'Wyatt Fowler',num:'23'};else s.roster.push({n:'Wyatt Fowler',num:'23'});save('lal');if(typeof renderAll==='function')renderAll()}
  localStorage.setItem('seed.wy1','1');
}catch(e){console.log('seedWyatt',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u)setTimeout(seedWyatt,6000)});

/* ---------- One-time (12/19): all three teams hide practices the same way until the January gym lottery ---------- */
function seedGym1219(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.gym1219'))return;
  if(!ORDER.every(k=>TINFO[k])){setTimeout(seedGym1219,2000);return}
  let v=(TINFO.buf||{}).gymThru||'2026-12-19';if(v>'2026-12-19')v='2026-12-19';
  Promise.all(ORDER.map(k=>{TINFO[k]=Object.assign({},TINFO[k],{gymThru:v});return db.doc('teams/'+k).set(TINFO[k])})).then(()=>{localStorage.setItem('seed.gym1219','1');schedulePublish();if(typeof renderAll==='function')renderAll()}).catch(e=>console.log('seedGym1219',e));
}catch(e){console.log('seedGym1219',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u&&/^niko\.sirios@/i.test(u.email||''))setTimeout(seedGym1219,8000)});

/* ---------- One-time (12/20): Buffs @ Texas Tech 12/19 film tally from Coach Niko's sheet ---------- */
function seedTally1219(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.tl1219'))return;
  const k='buf';const g=(G(k)||[]).find(x=>gYmd(x)==='2026-12-19');if(!g||!S.box){setTimeout(seedTally1219,2000);return}
  const id=boxId(k,g);const b=Object.assign({stats:{}},JSON.parse(JSON.stringify(S.box[id]||{})));
  if(b.tally&&Object.keys(b.tally).some(q=>Object.keys(b.tally[q]||{}).length)){localStorage.setItem('seed.tl1219','1');return}
  b.tally={Q1:{'Gage Boyer':'OATT','Bodie DeMarco':'TXTRTRRTRT','Dominic Forcone':'F','Liam Loomis':'XRT','Michael Sirios':'TOT3R'},
    Q2:{'Bodie DeMarco':'TOROOOO','Dominic Forcone':'T','Gideon Lizarraga':'O-+B','Liam Loomis':'OS'},
    Q3:{'Gage Boyer':'RX3ST','Gideon Lizarraga':'XS','Liam Loomis':'TAATF','Michael Sirios':'OOOSAT-+'},
    Q4:{'Gage Boyer':'SOOSOT','Bodie DeMarco':'OT','Gideon Lizarraga':'TOOTF','Michael Sirios':'O3'}};
  b.play={'Gage Boyer':['X','','X','X'],'Bodie DeMarco':['X','X','','X'],'Dominic Forcone':['X','X','','O'],'Jaxon Forcone':['','X','X','I'],
    'Gideon Lizarraga':['','X','X','X'],'Liam Loomis':['X','X','X',''],'Michael Sirios':['X','','X','X'],'Ethan Ong':['','','','']};
  b.oppRoster=[{num:'',k:10,n:'#10'},{num:'',k:11,n:'#11'},{num:'',k:13,n:'#13'},{num:'',k:20,n:'#20'},{num:'',k:23,n:'#23'},{num:'',k:999,n:'Emmett'},{num:'',k:999,n:'Gid'},{num:'',k:999,n:'Kaden'}];
  b.oppTally={G:{'#11':'XXXXX++','Emmett':'XXX+XXXXX','#10':'XXXX','#13':'XXXX','#20':'XX','Kaden':'XX','Gid':'X+X','#23':'3'}};
  b.qthem=[19,8,15,19];b.us=19;b.them=61;
  const tot=n=>{const t=tallyCount('');Object.values(b.tally).forEach(Q=>{const c=tallyCount((Q||{})[n]);Object.keys(t).forEach(f=>t[f]+=c[f])});return t};
  Object.keys(b.play).forEach(n=>{const r=b.stats[n]=Object.assign({},b.stats[n]||{});if(n==='Ethan Ong'){Object.assign(r,{dnp:true});return}
    const c=tot(n);Object.assign(r,{dnp:false,pts:c.pts,reb:c.reb,ast:c.ast,stl:c.stl,pf:c.pf,fgm:c.fgm,fga:c.fga,tpm:c.tpm,tpa:c.tpa,ftm:c.ftm,fta:c.fta,blk:c.blk,to:c.to,src:'tally'})});
  Object.assign(b,{sid:g.sid||b.sid||'',opp:g.opp,ha:g.ha,date:'2026-12-19',by:b.by||'Film tally',at:Date.now()});
  S.box[id]=b;ls('box',S.box);db.doc('box/'+id).set(JSON.parse(JSON.stringify(b))).then(()=>{localStorage.setItem('seed.tl1219','1');schedulePublish();if(typeof renderAll==='function')renderAll()}).catch(e=>console.log('seedTally1219',e));
}catch(e){console.log('seedTally1219',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u&&/^niko\.sirios@/i.test(u.email||''))setTimeout(seedTally1219,11000)});

/* ---------- One-time (12/20): new picture-order link in the pinned Picture day posts ---------- */
async function seedPicLink(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.piclink2'))return;
  for(const k of ['buf','lal','nug']){const ex=await db.collection(`teams/${k}/posts`).where('seed','==','pics0109').limit(1).get();
    if(ex.size){const x=picsText(k);await db.doc(`teams/${k}/posts/${ex.docs[0].id}`).update({body:x.body})}}
  localStorage.setItem('seed.piclink2','1');schedulePublish();
}catch(e){console.log('seedPicLink',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u&&/^niko\.sirios@/i.test(u.email||''))setTimeout(seedPicLink,12000)});

/* ---------- One-time (12/22): basketball film from Coach Niko's two YouTube playlists into the shared film library ---------- */
const FILM_IMPORT_1222=[{"yt":"WYr5u1cM9nA","title":"Nuggets - 12 vs. Clippers - 27","date":"2025-08-02","season":"Summer 2025","div":"3/4","team":"Nuggets","opp":"Clippers","us":12,"them":27,"kind":"playoff","part":"Full game","round":"Gold Semifinal","notes":" \u00b7 date from the same week in the other playlist","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"9jM4piTvWRY","title":"Nuggets - 11 @ Bulls - 31","date":"2025-07-26","season":"Summer 2025","div":"3/4","team":"Nuggets","opp":"Bulls","us":11,"them":31,"kind":"","part":"Full game","round":"","notes":" \u00b7 date from the same week in the other playlist","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"VNtK_uczFJU","title":"Celtics - 27 @ Nuggets 57","date":"2025-07-19","season":"Summer 2025","div":"3/4","team":"Nuggets","opp":"Celtics","us":57,"them":27,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"tHATSCvt_Is","title":"Warriors @ Nuggets Half-Court Practice Scrimmage","date":"2025-07-12","season":"Summer 2025","div":"3/4","team":"Nuggets","opp":"Warriors","us":"","them":"","kind":"","part":"Other","round":"","notes":"Half-court practice scrimmage \u00b7 date from the same week in the other playlist","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"nOuGvK1UgOc","title":"Nuggets - 11 @ Clippers - 42","date":"2025-06-28","season":"Summer 2025","div":"3/4","team":"Nuggets","opp":"Clippers","us":11,"them":42,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"mcpSu5-NY1w","title":"Pelicans - 15 @ Nuggets - 26","date":"2025-06-21","season":"Summer 2025","div":"3/4","team":"Nuggets","opp":"Pelicans","us":26,"them":15,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"B9pvstpakHQ","title":"Heat - 15 @ Nuggets - 29","date":"2025-06-14","season":"Summer 2025","div":"3/4","team":"Nuggets","opp":"Heat","us":29,"them":15,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"CEPbsuS2vRQ","title":"Nuggets 29 @ Knicks 25","date":"2025-06-07","season":"Summer 2025","div":"3/4","team":"Nuggets","opp":"Knicks","us":29,"them":25,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"p22WmKH3Q_s","title":"Mavericks - 7 @ Nuggets - 44","date":"2025-05-31","season":"Summer 2025","div":"3/4","team":"Nuggets","opp":"Mavericks","us":44,"them":7,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"KbRzf-8V2Ks","title":"Suns 17 @ Nuggets 12 Playoffs","date":"","season":"Winter 2024","div":"3/4","team":"Nuggets","opp":"Suns","us":12,"them":17,"kind":"playoff","part":"Full game","round":"Playoffs","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"fVvTJEoGPy8","title":"Kings   8 @ Nuggets   17","date":"","season":"Winter 2024","div":"3/4","team":"Nuggets","opp":"Kings","us":17,"them":8,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"xY8bHuyHmVs","title":"Colorado 19 @ Texas Tech 61","date":"2026-12-19","season":"Winter 2026","div":"5/6","team":"Buffaloes","opp":"Texas Tech","us":19,"them":61,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"_a6kqJl1ix8","title":"Colorado 22 @ Air Force 11","date":"2026-12-12","season":"Winter 2026","div":"5/6","team":"Buffaloes","opp":"Air Force","us":22,"them":11,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"t0x7crs0Ayw","title":"USC 27 @ UCSB 22","date":"2026-08-01","season":"Summer 2026","div":"5/6","team":"Gauchos","opp":"USC","us":22,"them":27,"kind":"playoff","part":"Full game","round":"Division III Semifinal","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"crLRVOcMd5I","title":"UCSB 31 @ Colorado 21","date":"2026-08-01","season":"Summer 2026","div":"5/6","team":"Gauchos","opp":"Colorado","us":31,"them":21,"kind":"playoff","part":"Full game","round":"Quarterfinal","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"ORgB6bXAQiA","title":"UCSB 14 @ Texas Tech 31","date":"2026-07-25","season":"Summer 2026","div":"5/6","team":"Gauchos","opp":"Texas Tech","us":14,"them":31,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"4gp80EsnMiA","title":"Houston 37 @ UCSB 24","date":"2026-07-18","season":"Summer 2026","div":"5/6","team":"Gauchos","opp":"Houston","us":24,"them":37,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"O2seeKctflE","title":"Gonzaga 41 @ UCSB 18","date":"2026-07-11","season":"Summer 2026","div":"5/6","team":"Gauchos","opp":"Gonzaga","us":18,"them":41,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"3NUIRMZddVA","title":"UCSB 18 @ CAL BERKLEY 41","date":"2026-06-27","season":"Summer 2026","div":"5/6","team":"Gauchos","opp":"Cal Berkeley","us":18,"them":41,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"9i5UlRBg5-8","title":"UCSB 21 @ UNLV 37","date":"2026-06-20","season":"Summer 2026","div":"5/6","team":"Gauchos","opp":"UNLV","us":21,"them":37,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"2QMgFtvSCGw","title":"UCSB 37 @ Colorado 20","date":"2026-06-13","season":"Summer 2026","div":"5/6","team":"Gauchos","opp":"Colorado","us":37,"them":20,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"F1Nn2PJspJo","title":"UCSB 29 @ USC 25","date":"2026-06-06","season":"Summer 2026","div":"5/6","team":"Gauchos","opp":"USC","us":29,"them":25,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"DnoG28qbsUg","title":"Georgetown 18 @ UCSB 25","date":"2026-05-30","season":"Summer 2026","div":"5/6","team":"Gauchos","opp":"Georgetown","us":25,"them":18,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"kohS3DHIUO8","title":"UCSB 12 vs. Duke 28","date":"2026-03-07","season":"Winter 2025","div":"5/6","team":"Gauchos","opp":"Duke","us":12,"them":28,"kind":"playoff","part":"Full game","round":"Silver Semifinal","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"11wF2Ez0fBc","title":"Ohio State 8 @ UCSB 14","date":"2026-02-28","season":"Winter 2025","div":"5/6","team":"Gauchos","opp":"Ohio State","us":14,"them":8,"kind":"playoff","part":"Full game","round":"Silver Quarterfinal","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"V-VcOLtYUEI","title":"UCSB 23 @ Villanova 17","date":"2026-02-14","season":"Winter 2025","div":"5/6","team":"Gauchos","opp":"Villanova","us":23,"them":17,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"l7L-MuvfWZE","title":"Arizona 21 @ UCSB 31","date":"2026-02-07","season":"Winter 2025","div":"5/6","team":"Gauchos","opp":"Arizona","us":31,"them":21,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"cKyl5i0Lf3o","title":"Alabama 34 @ UCSB 15","date":"2026-01-31","season":"Winter 2025","div":"5/6","team":"Gauchos","opp":"Alabama","us":15,"them":34,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"ovoThzOm_Bw","title":"SDSU 34 @ UCSB 13","date":"2026-01-24","season":"Winter 2025","div":"5/6","team":"Gauchos","opp":"SDSU","us":13,"them":34,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"5NbLPp3BkUc","title":"USC 44 @ UCSB 17","date":"2026-01-17","season":"Winter 2025","div":"5/6","team":"Gauchos","opp":"USC","us":17,"them":44,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"u5txvFRQCYo","title":"UCSB 26 @ COLORADO 24","date":"2026-01-10","season":"Winter 2025","div":"5/6","team":"Gauchos","opp":"Colorado","us":26,"them":24,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"AWAY","sport":"bb"},{"yt":"v3Qsy7oc29s","title":"UCLA 40 @ UCSB 11","date":"2025-12-20","season":"Winter 2025","div":"5/6","team":"Gauchos","opp":"UCLA","us":11,"them":40,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"y6WF9x8yCgY","title":"Alabama 17 @ UCSB 20","date":"2025-12-13","season":"Winter 2025","div":"5/6","team":"Gauchos","opp":"Alabama","us":20,"them":17,"kind":"","part":"Full game","round":"","notes":"","bb":"buf","ha":"HOME","sport":"bb"},{"yt":"V-11UQRbZYQ","title":"Bucks 19 @ Nuggets 12","date":"2026-12-19","season":"Winter 2026","div":"3/4","team":"Nuggets","opp":"Bucks","us":12,"them":19,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"sGsfKR4jdCo","title":"Nuggets 12 @ Celtics 7","date":"2026-12-12","season":"Winter 2026","div":"3/4","team":"Nuggets","opp":"Celtics","us":12,"them":7,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"9agzPrtaJ2c","title":"Nuggets 19 @ Mavericks 25","date":"2026-08-08","season":"Summer 2026","div":"1/2","team":"Nuggets","opp":"Mavericks","us":19,"them":25,"kind":"playoff","part":"Full game","round":"Division I Championship","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"QwhyRx_PXRU","title":"Warriors 26 @ Nuggets 37","date":"2026-08-01","season":"Summer 2026","div":"1/2","team":"Nuggets","opp":"Warriors","us":37,"them":26,"kind":"playoff","part":"Full game","round":"Division I Semifinal","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"2RoGWr1RquQ","title":"Nuggets 49 @ Lakers 19","date":"2026-07-25","season":"Summer 2026","div":"1/2","team":"Nuggets","opp":"Lakers","us":49,"them":19,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"eeEjeq2LHhw","title":"Raptors 6 @ Nuggets 26","date":"2026-07-18","season":"Summer 2026","div":"1/2","team":"Nuggets","opp":"Raptors","us":26,"them":6,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"uk4NvIRmjRY","title":"Nuggets 45 @ Suns 22","date":"2026-07-11","season":"Summer 2026","div":"1/2","team":"Nuggets","opp":"Suns","us":45,"them":22,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"WN2vA6kKBzA","title":"Bucks 18 @ Nuggets 29","date":"2026-06-27","season":"Summer 2026","div":"1/2","team":"Nuggets","opp":"Bucks","us":29,"them":18,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"2A2fxlcf2ns","title":"Warriors 19 @ Nuggets 23","date":"2026-06-20","season":"Summer 2026","div":"1/2","team":"Nuggets","opp":"Warriors","us":23,"them":19,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"E1Mn5SdcFOA","title":"Nuggets 21 @ Mavericks 25","date":"2026-06-13","season":"Summer 2026","div":"1/2","team":"Nuggets","opp":"Mavericks","us":21,"them":25,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"Mh35ZsPXY2c","title":"Nuggets 28 @ Knicks 6","date":"2026-06-06","season":"Summer 2026","div":"1/2","team":"Nuggets","opp":"Knicks","us":28,"them":6,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"G9yx0pAN1zU","title":"Bulls 12 @ Nuggets 26","date":"2026-05-30","season":"Summer 2026","div":"1/2","team":"Nuggets","opp":"Bulls","us":26,"them":12,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"U0pC30AXbvw","title":"Nuggets 20 @ Lakers 37","date":"2026-03-07","season":"Winter 2025","div":"1/2","team":"Nuggets","opp":"Lakers","us":20,"them":37,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"SAG7iPbIPKA","title":"Knicks 7 @ Nuggets 23","date":"2026-02-28","season":"Winter 2025","div":"1/2","team":"Nuggets","opp":"Knicks","us":23,"them":7,"kind":"playoff","part":"Full game","round":"Gold Semifinal","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"AnPwL9AocBE","title":"Magic 17 @ Nuggets 31","date":"2026-02-14","season":"Winter 2025","div":"1/2","team":"Nuggets","opp":"Magic","us":31,"them":17,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"qm4KNXiZ1XI","title":"Raptors 14 @ Nuggets 24","date":"2026-02-07","season":"Winter 2025","div":"1/2","team":"Nuggets","opp":"Raptors","us":24,"them":14,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"iOx0W8k5M6Y","title":"Nuggets 33 @ Bulls 12","date":"2026-01-31","season":"Winter 2025","div":"1/2","team":"Nuggets","opp":"Bulls","us":33,"them":12,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"WOVnfNk6lco","title":"Kings 19 @ Nuggets 37","date":"2026-01-24","season":"Winter 2025","div":"1/2","team":"Nuggets","opp":"Kings","us":37,"them":19,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"_V4_2HIo8ME","title":"Nuggets 36 @ Hornets 19","date":"2026-01-17","season":"Winter 2025","div":"1/2","team":"Nuggets","opp":"Hornets","us":36,"them":19,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"adap7tkAwys","title":"Nuggets 26 @ Lakers 35","date":"2026-01-10","season":"Winter 2025","div":"1/2","team":"Nuggets","opp":"Lakers","us":26,"them":35,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"2LrQSYZY2rQ","title":"Heat 13 @ Nuggets 34","date":"2025-12-20","season":"Winter 2025","div":"1/2","team":"Nuggets","opp":"Heat","us":34,"them":13,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"iNVi_w3NpSM","title":"Nuggets 41 @ Timberwolves 5","date":"2025-12-13","season":"Winter 2025","div":"1/2","team":"Nuggets","opp":"Timberwolves","us":41,"them":5,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"XKdVHGWOhas","title":"Nuggets - 14 vs. Lakers - 27","date":"2025-08-02","season":"Summer 2025","div":"1/2","team":"Nuggets","opp":"Lakers","us":14,"them":27,"kind":"playoff","part":"Full game","round":"Gold Semifinal","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"TMekMpm_o9o","title":"Bulls - 20 @ Nuggets - 21","date":"2025-07-26","season":"Summer 2025","div":"1/2","team":"Nuggets","opp":"Bulls","us":21,"them":20,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"xU7lz-hG4zo","title":"Nuggets - 20 @ Rockets - 25","date":"2025-07-19","season":"Summer 2025","div":"1/2","team":"Nuggets","opp":"Rockets","us":20,"them":25,"kind":"","part":"Full game","round":"","notes":" \u00b7 date from the same week in the other playlist","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"Jhwb-V11K_0","title":"Nuggets @ Nets Half-Court Scrimmage/Practice","date":"2025-07-12","season":"Summer 2025","div":"1/2","team":"Nuggets","opp":"Nets","us":"","them":"","kind":"","part":"Other","round":"","notes":"Half-court practice scrimmage \u00b7 date from the same week in the other playlist","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"s0F_L4JCH5g","title":"Hornets - 22 @ Nuggets - 29","date":"2025-06-28","season":"Summer 2025","div":"1/2","team":"Nuggets","opp":"Hornets","us":29,"them":22,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"6m5Zh5wGesI","title":"Nuggets - 34 @ Spurs - 29","date":"2025-06-21","season":"Summer 2025","div":"1/2","team":"Nuggets","opp":"Spurs","us":34,"them":29,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"qzfCmiOpKss","title":"Lakers - 30 @ Nuggets - 20","date":"2025-06-14","season":"Summer 2025","div":"1/2","team":"Nuggets","opp":"Lakers","us":20,"them":30,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"ip0WI_wFAr0","title":"Warriors 17 @ Nuggets 35","date":"2025-06-07","season":"Summer 2025","div":"1/2","team":"Nuggets","opp":"Warriors","us":35,"them":17,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"HOME","sport":"bb"},{"yt":"y5aCM-Dsm74","title":"Nuggets 19 @ Bulls 16","date":"2025-05-31","season":"Summer 2025","div":"1/2","team":"Nuggets","opp":"Bulls","us":19,"them":16,"kind":"","part":"Full game","round":"","notes":"","bb":"nug","ha":"AWAY","sport":"bb"},{"yt":"53x_7BsI4zA","title":"Bulls 19 @ Nuggets 21   Playoffs 3 8 25","date":"2025-03-08","season":"Winter 2024","div":"1/2","team":"Nuggets","opp":"Bulls","us":21,"them":19,"kind":"playoff","part":"Full game","round":"Playoffs","notes":" \u00b7 scoring error in 2nd quarter gave CHI +2","bb":"nug","ha":"HOME","sport":"bb"}];
async function seedFilm1222(){try{
  if(!db||!FB.auth.currentUser||localStorage.getItem('seed.film1222'))return;
  for(const v of FILM_IMPORT_1222){const ref=db.doc('fbfilm/bb_'+v.yt);const ex=await ref.get();if(ex.exists)continue;
    await ref.set(Object.assign({pub:'',at:Date.now(),by:FB.auth.currentUser.uid,src:'playlist'},v))}
  localStorage.setItem('seed.film1222','1');
}catch(e){console.log('seedFilm1222',e)}}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u&&/^niko\.sirios@/i.test(u.email||''))setTimeout(seedFilm1222,9000)});
