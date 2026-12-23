/* ===== Coaches' Hub: master chat (all three team chats + every "message the coaches" thread) ===== */
const HC={on:false,dir:{},chat:{},cdm:{},sel:null,msgs:[],moff:null,seen:JSON.parse(localStorage.getItem('hc.seen')||'{}')};
function hcName(k,u){const d=(HC.dir[k]||{})[u];if(!d)return u===me?'You':'Someone';const p=(d.players||[]).map(x=>String(x).split(' ')[0]).join(' & ');
  return d.coach?`Coach ${String(d.name||'').split(' ')[0]}`:`${String(d.name||'').split(' ')[0]}${p?` (${p}’s ${(d.rel||'parent').toLowerCase()})`:''}`}
function hcTime(ms){const d=new Date(ms),n=new Date();const t=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});return d.toDateString()===n.toDateString()?t:(d.getMonth()+1)+'/'+d.getDate()+' '+t}
function hcStart(){if(HC.on||!db)return;HC.on=true;
  ORDER.forEach(k=>{
    db.collection(`teams/${k}/directory`).onSnapshot(q=>{const o={};q.docs.forEach(d=>o[d.id]=d.data());HC.dir[k]=o;hcDraw()},()=>{});
    db.collection(`teams/${k}/chat`).orderBy('at','desc').limit(150).onSnapshot(q=>{HC.chat[k]=q.docs.map(d=>Object.assign({id:d.id},d.data())).reverse();hcDraw();hcBadge()},()=>{});
    db.collection(`teams/${k}/coachdm`).onSnapshot(q=>{HC.cdm[k]=q.docs.map(d=>Object.assign({id:d.id},d.data()));hcDraw();hcBadge()},()=>{})})}
function hcThreads(){const L=[];ORDER.forEach(k=>{const c=HC.chat[k]||[];const last=c[c.length-1];
    L.push({key:'g:'+k,k,kind:'group',title:`${TEAMS[k].short} team chat`,sub:last?`${hcName(k,last.uid)}: ${last.text}`:'No messages yet',at:last?last.at:0,un:c.some(m=>m.at>(HC.seen['g:'+k]||0)&&m.uid!==me)})});
  ORDER.forEach(k=>(HC.cdm[k]||[]).forEach(t=>{const l=t.last||{};L.push({key:'c:'+k+':'+t.id,k,kind:'coach',fam:t.id,title:hcName(k,t.id),team:TEAMS[k].short,sub:l.text?(l.uid===me?'You: ':'')+l.text:'',at:l.at||0,un:!!(l.at&&l.uid!==me&&l.at>((t.readCoach||{})[me]||0))})}));
  return L}
function hcUnread(){return hcThreads().filter(t=>t.un).length}
function hcBadge(){const n=hcUnread();document.querySelectorAll('[data-v="chat"],[data-hv="chat"]').forEach(b=>{const lab=b.dataset.hv?'<span>Chat</span>':'Chat';b.innerHTML=(b.dataset.hv?HICON.chat:'')+lab+(n?` <span class="pbadge">${n}</span>`:'')});if(typeof hubAppBadge==='function')hubAppBadge()}
function renderHubChat(){hcStart();$('hcBody').innerHTML=`<div class="hcw"><div class="hcl" id="hcList"></div><div class="hcm" id="hcMain"></div></div>`;hcDraw(true)}
function hcOpen(key){HC.sel=key;HC.msgs=[];if(HC.moff){HC.moff();HC.moff=null}
  const [kind,k,fam]=key.split(':');
  if(kind==='c'){HC.moff=db.collection(`teams/${k}/coachdm/${fam}/msgs`).orderBy('at','asc').limit(300).onSnapshot(q=>{HC.msgs=q.docs.map(d=>Object.assign({id:d.id},d.data()));hcDraw()},()=>{})}
  document.querySelector('.hcw')&&document.querySelector('.hcw').classList.add('open');hcDraw(true)}
function hcDraw(force){if(view!=='chat'||!$('hcList'))return;
  const T2=hcThreads();const groups=T2.filter(t=>t.kind==='group'),coach=T2.filter(t=>t.kind==='coach').sort((a,b)=>b.at-a.at);
  const row=t=>`<button class="hct ${t.un?'un':''} ${HC.sel===t.key?'on':''}" data-hk="${esc(t.key)}"><img src="${LOGOS[TEAMS[t.k].logo]||''}" alt=""><div><b>${esc(t.title)}</b>${t.team?`<i>${esc(t.team)}</i>`:''}<span>${esc((t.sub||'').slice(0,70))}</span></div><em>${t.at?hcTime(t.at):''}</em></button>`;
  $('hcList').innerHTML=`<div class="hch">Team chats</div>${groups.map(row).join('')}<div class="hch">Messages to the coaches</div>${coach.length?coach.map(row).join(''):'<p class="small" style="padding:6px 10px">When a family taps “Message the coaches” in their app, it lands here for both of you.</p>'}
    <p class="small" style="padding:10px">Private messages to just one coach stay private — read and answer those in the team app (Parent view → Chat).</p>`;
  $('hcList').querySelectorAll('[data-hk]').forEach(b=>b.onclick=()=>hcOpen(b.dataset.hk));
  const box=$('hcMain');if(!HC.sel){box.innerHTML='<div class="empty" style="padding:40px 10px">Pick a conversation.</div>';return}
  const [kind,k,fam]=HC.sel.split(':');const list=kind==='g'?(HC.chat[k]||[]):HC.msgs;
  const keep=$('hcIn')?$('hcIn').value:'';const focus=document.activeElement&&document.activeElement.id==='hcIn';
  const atEnd=(()=>{const L=$('hcMsgs');return !L||L.scrollHeight-L.scrollTop-L.clientHeight<80})();
  if(force||!$('hcMsgs')){box.innerHTML=`<div class="hchd"><button class="btn ghost sm" id="hcBack">‹ All chats</button><img src="${LOGOS[TEAMS[k].logo]||''}" alt=""><div><b>${kind==='g'?esc(TEAMS[k].short)+' team chat':esc(hcName(k,fam))}</b><span class="small">${kind==='g'?'Everyone on the team sees this':esc(TEAMS[k].short)+' · both coaches see this'}</span></div></div>
     <div class="hcmsgs" id="hcMsgs"></div><div class="hcbox"><textarea id="hcIn" rows="2" placeholder="${kind==='g'?'Message the whole team…':'Reply as Coach…'}"></textarea><button class="btn" id="hcGo">Send</button></div>`;
    $('hcBack').onclick=()=>{HC.sel=null;if(HC.moff){HC.moff();HC.moff=null}document.querySelector('.hcw').classList.remove('open');hcDraw(true)};
    const go=async()=>{const i=$('hcIn'),t=i.value.trim();if(!t)return;$('hcGo').disabled=true;const at=Date.now();
      try{if(kind==='g')await db.collection(`teams/${k}/chat`).doc().set({uid:me,name:FB.auth.currentUser.displayName||'Coach',text:t,at});
        else{await db.collection(`teams/${k}/coachdm/${fam}/msgs`).doc().set({uid:me,text:t,at});await FB.fs.doc(`teams/${k}/coachdm/${fam}`).set({last:{text:t.slice(0,140),at,uid:me},readCoach:{[me]:at}},{merge:true})}
        i.value=''}catch(e){alert('Didn’t send — '+(e.code||e.message))}$('hcGo').disabled=false;i.focus()};
    $('hcGo').onclick=go;$('hcIn').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!/iPhone|iPad|Android/.test(navigator.userAgent)){e.preventDefault();go()}}}
  let last='';$('hcMsgs').innerHTML=list.length?list.map(m=>{const mine=m.uid===me;const day=new Date(m.at).toDateString();const sep=day!==last?`<div class="hcday">${new Date(m.at).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'})}</div>`:'';last=day;
    return sep+`<div class="hcmsg ${mine?'me':''}">${mine?'':`<div class="who">${esc(hcName(k,m.uid))}</div>`}<div class="bub">${esc(m.text||'')}</div><div class="mt">${hcTime(m.at)} · <button class="lk" data-hdel="${esc(m.id)}">Delete</button></div></div>`}).join(''):'<div class="empty">No messages yet.</div>';
  if(keep&&$('hcIn')&&!$('hcIn').value)$('hcIn').value=keep;if(focus)$('hcIn').focus();
  if(atEnd||force){const L=$('hcMsgs');L.scrollTop=L.scrollHeight}
  $('hcMsgs').querySelectorAll('[data-hdel]').forEach(b=>b.onclick=async()=>{if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Tap again to delete';return}
    try{await db.doc(kind==='g'?`teams/${k}/chat/${b.dataset.hdel}`:`teams/${k}/coachdm/${fam}/msgs/${b.dataset.hdel}`).delete()}catch(e){}});
  // mark read
  const mx=Math.max(0,...list.map(m=>m.at||0));
  if(kind==='g'){if(mx>(HC.seen[HC.sel]||0)){HC.seen[HC.sel]=mx;localStorage.setItem('hc.seen',JSON.stringify(HC.seen));hcBadge()}}
  else{const t=(HC.cdm[k]||[]).find(x=>x.id===fam);if(t&&t.last&&t.last.at>((t.readCoach||{})[me]||0))FB.fs.doc(`teams/${k}/coachdm/${fam}`).set({readCoach:{[me]:Date.now()}},{merge:true}).catch(()=>{})}}

/* ===== bottom tab bar for phones ===== */
const HICON={
 game:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.5 3.5 3.5 9.3 0 12.8M18.4 5.6c-3.5 3.5-3.5 9.3 0 12.8"/></svg>',
 practice:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
 chat:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4"/></svg>',
 parents:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .3 5.5 2.6 5.5 5.8"/></svg>',
 playbook:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3M10 9l-3 3M14 15c2-4 3-5 5-6"/><circle cx="15" cy="10" r="1.6"/></svg>',
 notes:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 7h4"/></svg>',
 season:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>',
 league:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
 film:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/></svg>',
 drills:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2"/></svg>',
 more:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'};
const HVIEWS=[['game','Game day','<img class="ic" src="/app/ic/court.png" alt=""> Game day'],['practice','Practice','<img class="ic" src="/app/ic/calendar.png" alt=""> Practice'],['chat','Chat','💬 Chat'],['parents','Parents','<img class="ic" src="/app/ic/parentview.png" alt=""> Parents'],
  ['playbook','Playbook','<img class="ic" src="/app/ic/playbook.png" alt=""> Playbook'],['notes','Notes','<img class="ic" src="/app/ic/notes.png" alt=""> Work-on notes'],['season','Season','<img class="ic" src="/app/ic/standings.png" alt=""> Season & standings'],
  ['league','League','🏀 League · every division'],['film','Film','🎬 Film'],['drills','Drills','🏀 Drill library']];
const HB_DEF=['game','practice','chat','parents'];
function hbarPick(){try{const p=JSON.parse(localStorage.getItem('hbar.pick')||'null');if(Array.isArray(p)&&p.length===4&&p.every(k=>HVIEWS.some(v=>v[0]===k)))return p}catch(e){}return HB_DEF.slice()}
function hbarInit(){let n=document.getElementById('hbar');if(!n){n=document.createElement('nav');n.id='hbar';n.className='hbar';document.body.appendChild(n)}
  n.innerHTML=hbarPick().map(k=>{const v=HVIEWS.find(x=>x[0]===k);return `<button data-hv="${k}">${HICON[k]||''}<span>${v[1]}</span></button>`}).join('')+`<button data-hv="more">${HICON.more}<span>More</span></button>`;
  n.querySelectorAll('[data-hv]').forEach(b=>b.onclick=()=>{const v=b.dataset.hv;if(v==='more')return hbarMore();view=v;ls('view',view);renderAll();window.scrollTo(0,0)});
  hbarSync();hcBadge()}
function hbarSync(){const b=document.getElementById('hbar');if(!b)return;const pick=hbarPick();const inMore=!pick.includes(view);b.querySelectorAll('[data-hv]').forEach(x=>x.classList.toggle('on',x.dataset.hv===view||(x.dataset.hv==='more'&&inMore)))}
function hbarEdit(){let pick=hbarPick();const ov=document.createElement('div');ov.className='hmore';
  const draw=()=>{ov.innerHTML=`<div class="hms" style="max-height:86vh;overflow:auto;-webkit-overflow-scrolling:touch"><div class="grab"></div><h3 style="margin:4px 0 2px">Your bottom bar</h3><p class="small" style="margin:0 0 8px">Pick the 4 pages you use most. The rest live under More. Saved on this phone.</p>
    ${HVIEWS.map(([k,l])=>{const i=pick.indexOf(k);return `<button data-pk="${k}" style="display:flex;align-items:center;gap:10px;padding-top:9px;padding-bottom:9px;${i>=0?'font-weight:900':''}"><span style="width:22px;height:22px;display:inline-grid;place-items:center;border-radius:6px;border:2px solid ${i>=0?'var(--gold)':'var(--line)'};background:${i>=0?'var(--gold)':'transparent'};color:#111;font-size:13px">${i>=0?i+1:''}</span><span style="width:22px;height:22px;display:inline-block">${HICON[k]||''}</span>${l}</button>`}).join('')}
    <p class="small" id="hbMsg" style="margin:6px 0">${pick.length}/4 picked · tap in the order you want them, left to right</p>
    <button data-act="save" style="font-weight:900" ${pick.length===4?'':'disabled'}>Save</button><button data-act="def">Back to the default</button><button data-act="x" class="cl">Cancel</button></div>`;
    ov.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{const k=b.dataset.pk;if(pick.includes(k))pick=pick.filter(x=>x!==k);else if(pick.length<4)pick.push(k);draw()});
    ov.querySelector('[data-act="save"]').onclick=()=>{if(pick.length!==4)return;localStorage.setItem('hbar.pick',JSON.stringify(pick));ov.remove();hbarInit()};
    ov.querySelector('[data-act="def"]').onclick=()=>{pick=HB_DEF.slice();draw()};ov.querySelector('[data-act="x"]').onclick=()=>ov.remove()};
  draw();document.body.appendChild(ov);ov.onclick=e=>{if(e.target===ov)ov.remove()}}
function hbarMore(){const ov=document.createElement('div');ov.className='hmore';const pv=document.getElementById('hubParent');
  ov.innerHTML=`<div class="hms" style="max-height:86vh;overflow:auto;-webkit-overflow-scrolling:touch"><div class="grab"></div>${HVIEWS.filter(v=>!hbarPick().includes(v[0])).map(([k,,l])=>`<button data-mv="${k}" class="${view===k?'on':''}">${l}</button>`).join('')}
    <button data-act="cust">✎ Customize the bottom bar</button><button data-act="ask"><img class="ic" src="/app/ic/ask.png" alt=""> Ask Claude</button>
    <button data-act="ideas"><img class="ic" src="/app/ic/ideas.png" alt=""> Ideas for the Hub${IDEAS.open()?` <span class="pbadge">${IDEAS.open()}</span>`:''}</button>
    <button data-act="push"><img class="ic" src="/app/ic/alerts.png" alt=""> ${typeof Notification!=='undefined'&&Notification.permission==='granted'&&localStorage.getItem('hubpush')?'Alerts are on for this phone':'Turn on alerts on this phone'}</button><hr><a href="${pv?pv.href:'#'}" target="_blank" rel="noopener"><img class="ic" src="/app/ic/parentview.png" alt=""> ${esc(T().short)} parent view</a><button data-act="rf"><img class="ic" src="/app/ic/refresh.png" alt=""> Refresh</button><button data-act="out" style="color:#b3261e">Sign out</button><button data-act="x" class="cl">Close</button></div>`;
  document.body.appendChild(ov);const close=()=>ov.remove();ov.onclick=e=>{if(e.target===ov)close()};
  ov.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>{view=b.dataset.mv;ls('view',view);close();renderAll();window.scrollTo(0,0)});
  ov.querySelector('[data-act="rf"]').onclick=()=>location.reload();
  ov.querySelector('[data-act="cust"]').onclick=()=>{close();hbarEdit()};
  ov.querySelector('[data-act="ideas"]').onclick=()=>{close();ideasOpen()};
  ov.querySelector('[data-act="ask"]').onclick=()=>{close();askOpen()};
  ov.querySelector('[data-act="push"]').onclick=async e=>{const b=e.currentTarget;
    if(!FB.msg){b.textContent=(/iPhone|iPad/.test(navigator.userAgent)&&!(window.navigator.standalone||matchMedia('(display-mode: standalone)').matches))?'Add the Hub to your Home Screen first, then open it from there':'This browser can’t do alerts';return}
    // iPhone only shows the Allow prompt if it's asked first thing on the tap, before any other waiting.
    let perm;try{perm=await Notification.requestPermission()}catch(x){perm=Notification.permission}
    if(perm!=='granted'){b.textContent=perm==='denied'?'Alerts are off for the Hub — iPhone Settings → Notifications → Coaches’ Hub → Allow, then reopen the Hub':'Tap again and choose Allow';return}
    b.textContent='Turning on…';try{const reg=await navigator.serviceWorker.getRegistration()||await navigator.serviceWorker.register('sw.js');
      for(const k of ORDER)await FB.enablePush(k,reg);localStorage.setItem('hubpush','1');b.textContent='✔ Alerts are on for this phone'}
    catch(x){b.textContent=x&&x.code==='denied'?'iPhone said no (code 2) — Settings → Notifications → Coaches’ Hub → Allow':'Couldn’t turn on alerts ('+(x.code||x.message||'error')+')'}};ov.querySelector('[data-act="x"]').onclick=close;
  ov.querySelector('[data-act="out"]').onclick=async()=>{await FB.auth.signOut();location.reload()}}


/* ---------- Ideas for the Hub: a shared list for both coaches (saved in config/ideas) ---------- */
const IDEAS={list:[],started:false,open(){return this.list.filter(x=>!x.done).length}};
function ideasStart(){if(IDEAS.started||!FB.auth.currentUser)return;IDEAS.started=true;
  FB.fs.doc('config/ideas').onSnapshot(d=>{IDEAS.list=((d.exists&&d.data().list)||[]).slice().sort((a,b)=>(a.done-b.done)||(b.at-a.at));ideasDraw();ideasBadge()},()=>{})}
function ideasWho(){const e=(FB.auth.currentUser&&FB.auth.currentUser.email||'').toLowerCase();return 'Coach '+(((typeof COACH_NAME!=='undefined'&&COACH_NAME[e])||'').split(' ')[0]||'')}
function ideasBadge(){const b=document.getElementById('hubIdeas');const n=IDEAS.open();if(b)b.innerHTML='<img class="ic" src="/app/ic/ideas.png" alt=""> Ideas'+(n?` <span class="pbadge">${n}</span>`:'')}
async function ideasSave(list){await FB.fs.doc('config/ideas').set({list,at:Date.now()},{merge:true})}
function ideasCss(){if(document.getElementById('ideasCss'))return;const st=document.createElement('style');st.id='ideasCss';
  st.textContent='#ideasOv .btn{width:auto;display:inline-flex;align-items:center;justify-content:center;padding:10px 18px;margin:0;border-radius:999px;background:#111;color:#fff;border:1px solid #111;font-weight:800;font-size:15px;line-height:1.2;text-align:center}#ideasOv .btn.ghost{background:transparent;color:inherit;border:1px solid var(--line,#ccc)}#ideasOv .btn.sm{padding:6px 12px;font-size:13px}';document.head.appendChild(st)}
function ideasOpen(){ideasCss();ideasStart();let ov=document.getElementById('ideasOv');if(ov)ov.remove();ov=document.createElement('div');ov.id='ideasOv';ov.className='hmore';
  ov.innerHTML=`<div class="hms" style="max-height:88vh;overflow:auto"><div class="grab"></div>
   <h2 style="margin:4px 0 2px;font-size:20px"><img class="ic" src="/app/ic/ideas.png" alt=""> Ideas for the Hub</h2>
   <p class="small" style="margin:0 0 10px">Jot down anything you want added or changed. Both coaches see this list. When you’re ready, tap <b>Copy open ideas</b> and paste them to Claude.</p>
   <label class="small" for="idTx" style="font-weight:700">New idea</label>
   <textarea id="idTx" rows="3" style="width:100%;margin-top:4px;font:inherit;font-size:16px;padding:8px;border-radius:10px;border:1px solid var(--line)" placeholder="e.g. Let parents see who’s bringing snacks"></textarea>
   <div class="btnrow" style="margin:6px 0 12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn" id="idAdd">Add idea</button><button class="btn ghost" id="idCopy">Copy open ideas</button><span class="small" id="idMsg"></span></div>
   <div id="idList"></div><button data-act="x" class="cl" style="margin-top:10px">Close</button></div>`;
  document.body.appendChild(ov);const close=()=>ov.remove();ov.onclick=e=>{if(e.target===ov)close()};ov.querySelector('[data-act="x"]').onclick=close;
  const msg=t=>{const m=document.getElementById('idMsg');if(m)m.textContent=t};
  document.getElementById('idAdd').onclick=async()=>{const tx=document.getElementById('idTx').value.trim();if(!tx){msg('Type an idea first.');return}
    const it={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),text:tx.slice(0,2000),by:ideasWho(),at:Date.now(),done:false};
    try{await FB.fs.doc('config/ideas').set({list:firebase.firestore.FieldValue.arrayUnion(it),at:Date.now()},{merge:true});document.getElementById('idTx').value='';msg('Added.')}catch(e){msg('Didn’t save ('+(e&&e.code||'error')+'). Try again.')}};
  document.getElementById('idCopy').onclick=async()=>{const open=IDEAS.list.filter(x=>!x.done);if(!open.length){msg('No open ideas to copy.');return}
    const txt='Ideas for the Hub:\n'+open.map((x,i)=>`${i+1}. ${x.text} (${x.by}, ${new Date(x.at).toLocaleDateString()})`).join('\n');
    try{await navigator.clipboard.writeText(txt);msg('Copied — paste it to Claude.')}catch(e){const t=document.getElementById('idTx');t.value=txt;t.select();msg('Select-all is on — copy it from the box.')}};
  ideasDraw()}
function ideasDraw(){const box=document.getElementById('idList');if(!box)return;const L=IDEAS.list;
  if(!L.length){box.innerHTML='<p class="small" style="opacity:.7">No ideas yet.</p>';return}
  box.innerHTML=L.map(x=>`<div style="border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-bottom:8px;${x.done?'opacity:.6':''}">
     <div style="white-space:pre-wrap;${x.done?'text-decoration:line-through':''}">${esc(x.text)}</div>
     <div class="small" style="margin-top:4px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span>${esc(x.by||'')} · ${new Date(x.at).toLocaleDateString(undefined,{month:'short',day:'numeric'})}${x.done?' · built ✓':''}</span>
      <span style="margin-left:auto;display:flex;gap:6px"><button class="btn ghost sm" data-idone="${esc(x.id)}">${x.done?'Reopen':'Mark built'}</button><button class="btn ghost sm" data-idel="${esc(x.id)}">Delete</button></span></div></div>`).join('');
  box.querySelectorAll('[data-idone]').forEach(b=>b.onclick=()=>ideasSave(IDEAS.list.map(x=>x.id===b.dataset.idone?Object.assign({},x,{done:!x.done}):x)).catch(()=>{}));
  box.querySelectorAll('[data-idel]').forEach(b=>b.onclick=()=>{if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Delete?';return}ideasSave(IDEAS.list.filter(x=>x.id!==b.dataset.idel)).catch(()=>{})})}
FB.auth.onAuthStateChanged&&FB.auth.onAuthStateChanged(u=>{if(u)setTimeout(ideasStart,1500)});


/* ---------- Ask Claude: bundle the team's details with a question, copy it, open Claude ---------- */
function askContext(k,opt){const t=T(k),s=st(k),Q=nQ(k),L=qLen(k),f=t.fmt,out=[];
  out.push(`I coach the ${t.name} (${t.div}) in the Murrieta Valley Youth Basketball league (MVYB).`);
  if(opt.rules)out.push(`League format: ${Q} quarters of ${L} minutes, 5 on the court. Rules: ${f.rules}. ${f.note||''}${f.sub?` The only in-game sub is in Q${Q} at ${f.sub}.`:''}${f.maxQ?` The ${f.maxQ}-quarter maximum only applies when 7 or more players are there; with 6 or fewer, players can play every quarter.`:''}${f.b2b?' Nobody sits two quarters in a row.':''}`);
  const R=s.roster.map((p,i)=>({p,i})).filter(x=>x.p.n);
  if(opt.roster)out.push(`Roster (${R.length}): `+R.map(x=>`${x.p.n}${x.p.num?' #'+x.p.num:''}`).join(', ')+'.');
  if(opt.rot&&!s.sample){const lab=c=>c==='X'?'plays':c==='O'?`starts, subs out at ${f.sub}`:c==='I'?`subs in at ${f.sub}`:'sits';
    out.push(`Current planned rotation${s.game&&s.game.opp?` (for ${s.game.date} vs ${s.game.opp})`:''}:\n`+R.map(x=>`- ${x.p.n}: `+Array.from({length:Q},(_,q)=>`Q${q+1} ${lab(cellOf(k,x.i,q+1))}`).join(', ')+` = ${fmtM(mins(k,x.i))} min`).join('\n'))}
  if(opt.mins&&typeof seasonMins==='function'){const SM=seasonMins(k);const lines=R.filter(x=>SM[x.p.n]).map(x=>`${x.p.n} ${fmtM(SM[x.p.n].min)} min in ${SM[x.p.n].g} game${SM[x.p.n].g===1?'':'s'}`);if(lines.length)out.push('Season minutes so far: '+lines.join('; ')+'.')}
  if(opt.sched){const today=ymd(new Date());const up=G(k).filter(g=>gYmd(g)>=today).slice(0,3);if(up.length)out.push('Next games: '+up.map(g=>`${g.date}${g.time?' '+g.time:''} ${g.ha==='HOME'?'vs':'@'} ${oppShort(g)}`).join('; ')+'.')}
  if(opt.notes&&s.notes){const N=Object.entries(s.notes).filter(([,v])=>v).map(([n,v])=>`${n}: ${v}`);if(N.length)out.push('My notes on players: '+N.join(' | '))}
  return out.join('\n\n')}
function askOpen(){if(typeof ideasCss==='function')ideasCss();let ov=document.getElementById('ideasOv');if(ov)ov.remove();ov=document.createElement('div');ov.id='ideasOv';ov.className='hmore';
  const O=(()=>{try{return JSON.parse(localStorage.getItem('askopt'))||null}catch(e){return null}})()||{rules:true,roster:true,rot:true,mins:true,sched:true,notes:false};
  const box=(id,l)=>`<label style="display:flex;gap:8px;align-items:center;padding:3px 0;font-size:15px"><input type="checkbox" data-ao="${id}" ${O[id]?'checked':''} style="width:20px;height:20px"> ${l}</label>`;
  ov.innerHTML=`<div class="hms" style="max-height:90vh;overflow:auto"><div class="grab"></div>
   <h2 style="margin:4px 0 2px;font-size:20px"><img class="ic" src="/app/ic/ask.png" alt=""> Ask Claude</h2>
   <p class="small" style="margin:0 0 10px">Type your question. The Hub adds your team’s details, copies it all, and opens Claude. Paste it there and send.</p>
   <label class="small" for="akTeam" style="font-weight:700">Team</label>
   <select id="akTeam" style="width:100%;margin:4px 0 10px;font:inherit;font-size:16px;padding:8px;border-radius:10px;border:1px solid var(--line)">${ORDER.map(k=>`<option value="${k}" ${k===cur?'selected':''}>${esc(T(k).name)} (${esc(T(k).div)})</option>`).join('')}</select>
   <label class="small" for="akQ" style="font-weight:700">Your question</label>
   <textarea id="akQ" rows="4" style="width:100%;margin-top:4px;font:inherit;font-size:16px;padding:8px;border-radius:10px;border:1px solid var(--line)" placeholder="e.g. I have 8 players. How do I split minutes as evenly as possible?"></textarea>
   <details style="margin:8px 0"><summary class="small" style="font-weight:700;cursor:pointer">What to include with it</summary><div style="padding:6px 0">
    ${box('rules','League format and rotation rules')}${box('roster','Roster')}${box('rot','Current planned rotation')}${box('mins','Season minutes so far')}${box('sched','Next games')}${box('notes','My player notes')}</div></details>
   <div class="btnrow" style="margin:8px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn" id="akGo">Copy &amp; open Claude</button><button class="btn ghost" id="akPrev">Preview</button><span class="small" id="akMsg"></span></div>
   <pre id="akOut" style="display:none;white-space:pre-wrap;font-size:13px;background:rgba(0,0,0,.04);padding:10px;border-radius:10px;max-height:40vh;overflow:auto"></pre>
   <button data-act="x" class="cl" style="margin-top:10px">Close</button></div>`;
  document.body.appendChild(ov);const close=()=>ov.remove();ov.onclick=e=>{if(e.target===ov)close()};ov.querySelector('[data-act="x"]').onclick=close;
  ov.querySelectorAll('[data-ao]').forEach(c=>c.onchange=()=>{O[c.dataset.ao]=c.checked;try{localStorage.setItem('askopt',JSON.stringify(O))}catch(e){}});
  const build=()=>{const q=document.getElementById('akQ').value.trim();const ctx=askContext(document.getElementById('akTeam').value,O);return {q,text:ctx+'\n\nMy question: '+q}};
  const msg=t=>{document.getElementById('akMsg').textContent=t};
  document.getElementById('akPrev').onclick=()=>{const {text}=build();const pr=document.getElementById('akOut');pr.style.display='block';pr.textContent=text};
  document.getElementById('akGo').onclick=()=>{const {q,text}=build();if(!q){msg('Type your question first.');return}
    let copied=false;try{navigator.clipboard.writeText(text).then(()=>{copied=true}).catch(()=>{})}catch(e){}
    const url='https://claude.ai/new'+(text.length<6000?'?q='+encodeURIComponent(text):'');
    const w=window.open(url,'_blank','noopener');
    setTimeout(()=>{msg(copied?'Copied. If Claude opens with an empty box, paste it in.':'Opened Claude. If the box is empty, tap Preview and copy the text.');
      if(!w){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.click()}},300)};
}
