/* MVYB Hoops — team chat: one group chat per team + private messages between families and coaches. */
const CH={sub:null,group:[],threads:[],dir:{},thread:null,tmsgs:[],off:[],toff:null,mode:localStorage.getItem('cm.'+K)||'group',seenG:+(localStorage.getItem('cseen.'+K)||0)};
function chatName(u){const d=CH.dir[u];if(!d)return 'Someone';const p=(d.players||[]).map(x=>x.split(' ')[0]).join(' & ');return d.coach?`Coach ${d.name.split(' ')[0]}`:`${d.name.split(' ')[0]}${p?` (${p}’s ${d.rel==='Parent'?'parent':(d.rel||'family').toLowerCase()})`:''}`}
function tm(ms){const d=new Date(ms),now=new Date();const t=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});if(d.toDateString()===now.toDateString())return t;return (d.getMonth()+1)+'/'+d.getDate()+' '+t}
function threadId(a,b){return [a,b].sort().join('__')}
/* keep my entry in the team directory so others can message me */
async function chatDirectory(){const u=st.user,m=st.member;if(!u||!m||m.virtual)return; // coaches are listed by the Hub, only on the teams they coach
  const me={name:m.name||u.displayName||u.email||'',players:m.players||[],rel:m.rel||'',at:Date.now()};
  const key=JSON.stringify([me.name,me.players,me.rel]);if(localStorage.getItem('dir2.'+K+u.uid)===key)return;
  try{await FB.db.doc(`teams/${K}/directory/${u.uid}`).set(me,{merge:true});localStorage.setItem('dir2.'+K+u.uid,key)}catch(e){}}
function chatStart(){if(CH.sub)return;CH.sub=true;const uid=st.user.uid;chatDirectory();
  CH.off.push(FB.db.collection(`teams/${K}/directory`).onSnapshot(q=>{const o={};q.docs.forEach(d=>o[d.id]=d.data());CH.dir=o;chatDraw()},()=>{}));
  CH.off.push(FB.db.collection(`teams/${K}/chat`).orderBy('at','desc').limit(150).onSnapshot(q=>{CH.group=q.docs.map(d=>Object.assign({id:d.id},d.data())).reverse();chatDraw();chatBadge()},()=>{}));
  if(!(st.member&&st.member.coach))CH.off.push(FB.db.doc(`teams/${K}/coachdm/${uid}`).onSnapshot(d=>{CH.cthr=d.exists?d.data():null;chatDraw();chatBadge()},()=>{}));
  CH.off.push(FB.db.collection(`teams/${K}/dms`).where('members','array-contains',uid).onSnapshot(q=>{CH.threads=q.docs.map(d=>Object.assign({id:d.id},d.data())).sort((a,b)=>((b.last||{}).at||0)-((a.last||{}).at||0));chatDraw();chatBadge()},()=>{}))}
function chatStop(){CH.off.forEach(f=>f());CH.off=[];CH.sub=null;if(CH.toff){CH.toff();CH.toff=null}}
function unreadCount(){const uid=st.user&&st.user.uid;if(!uid)return 0;let n=0;
  if(CH.group.some(m=>m.at>CH.seenG&&m.uid!==uid))n++;
  CH.threads.forEach(t=>{const l=t.last||{};if(l.at&&l.uid!==uid&&l.at>((t.read||{})[uid]||0))n++});
  const c=CH.cthr&&CH.cthr.last;if(c&&c.uid!==uid&&c.at>(CH.cthr.readFam||0))n++;return n}
function chatBadge(){const b=document.querySelector('[data-tab="chat"] span');if(b)b.innerHTML='Chat'+(unreadCount()&&st.view!=='chat'?'<i class="badge"></i>':'');if(typeof appBadge==='function')appBadge()}
function vChat(){chatStart();
  $('main').innerHTML=`<div class="chips" style="margin-top:0"><button class="chip ${CH.mode==='group'?'on':''}" data-cm2="group">👥 Team chat</button><button class="chip ${CH.mode!=='group'?'on':''}" data-cm2="dm">✉️ Private messages${CH.threads.some(t=>{const l=t.last||{};return l.at&&l.uid!==st.user.uid&&l.at>((t.read||{})[st.user.uid]||0)})?' <i class="badge"></i>':''}</button></div><div id="chatBody"></div>`;
  document.querySelectorAll('[data-cm2]').forEach(b=>b.onclick=()=>{CH.mode=b.dataset.cm2;localStorage.setItem('cm.'+K,CH.mode);if(CH.toff){CH.toff();CH.toff=null}CH.thread=null;vChat()});
  chatDraw(true)}
function bubbles(list,canDel){const uid=st.user.uid;let last='';
  return list.map(m=>{const mine=m.uid===uid;const day=new Date(m.at).toDateString();const sep=day!==last?`<div class="cday">${new Date(m.at).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'})}</div>`:'';last=day;
    return sep+`<div class="msg ${mine?'me':''}">${mine?'':`<div class="who">${esc(chatName(m.uid))}</div>`}<div class="bub">${linkify(m.text||'')}</div><div class="mt2">${tm(m.at)}${(mine||(canDel&&st.member.coach))?` · <button class="mdel" data-mdel="${esc(m.id)}">Delete</button>`:''}</div></div>`}).join('')}
function composer(ph){return `<div class="cbox"><textarea id="chatIn" rows="1" placeholder="${esc(ph)}" maxlength="2000"></textarea><button class="btn" id="chatGo" aria-label="Send">Send</button></div>`}
function wireComposer(send){const i=$('chatIn'),b=$('chatGo');if(!i)return;const d=localStorage.getItem('draft.'+K+(CH.thread||'g'));if(d&&!i.value)i.value=d;
  const grow=()=>{i.style.height='auto';i.style.height=Math.min(140,i.scrollHeight)+'px'};grow();
  i.oninput=()=>{grow();localStorage.setItem('draft.'+K+(CH.thread||'g'),i.value)};
  const go=async()=>{const t=i.value.trim();if(!t)return;b.disabled=true;try{await send(t);i.value='';localStorage.removeItem('draft.'+K+(CH.thread||'g'));grow()}catch(e){toast('Didn’t send — check your connection.')}b.disabled=false;i.focus()};
  b.onclick=go;i.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!isIOS()){e.preventDefault();go()}}}
function sizeChat(){const w=document.querySelector('.chatwrap');if(!w)return;const tb=document.querySelector('.tabs');const vh=(window.visualViewport?visualViewport.height:innerHeight);const top=w.getBoundingClientRect().top;w.style.height=Math.max(260,vh-top-(tb?tb.offsetHeight:0)-34)+'px'}
if(window.visualViewport)visualViewport.addEventListener('resize',()=>{sizeChat();scrollEnd()});addEventListener('resize',sizeChat);
function scrollEnd(){const L=$('cmsgs');if(L)L.scrollTop=L.scrollHeight}
function chatDraw(force){if(st.view!=='chat'||!$('chatBody'))return;const uid=st.user.uid;const box=$('chatBody');
  const keepVal=$('chatIn')?$('chatIn').value:null,hadFocus=document.activeElement&&document.activeElement.id==='chatIn';
  if(CH.mode==='group'){
    const atEnd=(()=>{const L=$('cmsgs');return !L||L.scrollHeight-L.scrollTop-L.clientHeight<80})();
    if(!$('cmsgs')||force){box.innerHTML=`<div class="chatwrap"><div class="cmsgs" id="cmsgs"></div>${composer('Message the whole team…')}</div><div class="small mute" style="margin:6px 2px">Everyone on the ${esc(TM.short)} — families and coaches — sees team chat.</div>`;
      wireComposer(t=>FB.db.collection(`teams/${K}/chat`).doc().set({uid,name:st.member.name||'',text:t,at:Date.now()}))}
    sizeChat();$('cmsgs').innerHTML=CH.group.length?bubbles(CH.group,true):'<div class="empty">No messages yet. Say hi to the team 👋</div>';
    if(atEnd||force)scrollEnd();
    const mx=Math.max(0,...CH.group.map(m=>m.at||0));if(mx>CH.seenG){CH.seenG=mx;localStorage.setItem('cseen.'+K,mx)}
  }else if(!CH.thread){
    const ppl=Object.entries(CH.dir).filter(([u])=>u!==uid).sort((a,b)=>(b[1].coach?1:0)-(a[1].coach?1:0)||chatName(a[0]).localeCompare(chatName(b[0])));
    const coachNames=Object.entries(CH.dir).filter(([u,d])=>d.coach).map(([u])=>chatName(u));const cl=(CH.cthr&&CH.cthr.last)||{};const cun=cl.at&&cl.uid!==uid&&cl.at>((CH.cthr||{}).readFam||0);
    const coachCard=st.member.coach?'':`<div class="card" style="padding:6px 0"><button class="thr ${cun?'un':''}" data-coach="1"><div class="av" style="background:var(--c1);color:#111">🏀</div><div class="tx"><b>Message the coaches</b><span>${cl.at?(cl.uid===uid?'You: ':'')+esc((cl.text||'').slice(0,80)):esc(coachNames.join(' & ')||'All the team’s coaches')+' — they all see it'}</span></div><div class="tt2">${cl.at?tm(cl.at):''}</div></button></div>`;
    box.innerHTML=coachCard+`<div class="card" style="padding:6px 0">${CH.threads.length?CH.threads.map(t=>{const o=t.members.find(x=>x!==uid);const l=t.last||{};const un=l.at&&l.uid!==uid&&l.at>((t.read||{})[uid]||0);
        return `<button class="thr ${un?'un':''}" data-thr="${esc(t.id)}"><div class="av">${esc((chatName(o)[0]||'?').toUpperCase())}</div><div class="tx"><b>${esc(chatName(o))}</b><span>${l.uid===uid?'You: ':''}${esc((l.text||'').slice(0,80))}</span></div><div class="tt2">${l.at?tm(l.at):''}</div></button>`}).join(''):'<div class="empty" style="padding:18px">No private messages yet.</div>'}</div>
      <div class="h">Start a private message</div><div class="card" style="padding:6px 0">${ppl.length?ppl.map(([u])=>`<button class="thr" data-new="${esc(u)}"><div class="av">${esc((chatName(u)[0]||'?').toUpperCase())}</div><div class="tx"><b>${esc(chatName(u))}</b><span>${CH.dir[u].coach?'Coach':'Tap to message'}</span></div></button>`).join(''):'<div class="empty" style="padding:18px">Families show up here once they’ve joined and opened the app.</div>'}</div>
      <div class="small mute" style="margin:6px 2px">Private messages are only between the two of you.</div>`;
    box.querySelectorAll('[data-thr]').forEach(b=>b.onclick=()=>openThread(b.dataset.thr));
    box.querySelectorAll('[data-coach]').forEach(b=>b.onclick=()=>openThread('COACH'));
    box.querySelectorAll('[data-new]').forEach(b=>b.onclick=async()=>{const o=b.dataset.new;const id=threadId(uid,o);
      if(!CH.threads.some(t=>t.id===id)){try{await FB.db.doc(`teams/${K}/dms/${id}`).set({members:[uid,o].sort(),at:Date.now(),read:{[uid]:Date.now()}})}catch(e){toast('Couldn’t start that conversation.');return}}openThread(id)});
  }else{
    const isC=CH.thread==='COACH';const t=isC?null:CH.threads.find(x=>x.id===CH.thread);const o=t?t.members.find(x=>x!==uid):'';
    const cpath=`teams/${K}/coachdm/${uid}`;
    const atEnd=(()=>{const L=$('cmsgs');return !L||L.scrollHeight-L.scrollTop-L.clientHeight<80})();
    if(!$('cmsgs')||force||!box.querySelector('.thhd')){box.innerHTML=`<div class="thhd"><button class="chip" id="thBack">‹ Back</button><b>${isC?'The coaches':esc(chatName(o))}</b>${isC?'<span class="small mute">every coach on the team sees this</span>':''}</div><div class="chatwrap"><div class="cmsgs" id="cmsgs"></div>${composer('Private message…')}</div>`;
      $('thBack').onclick=()=>{if(CH.toff){CH.toff();CH.toff=null}CH.thread=null;chatDraw(true)};
      wireComposer(isC?async txt=>{const at=Date.now();await FB.fs.doc(cpath).set({fam:uid,name:st.member.name||'',players:st.member.players||[],last:{text:txt.slice(0,140),at,uid},readFam:at},{merge:true});await FB.db.collection(cpath+'/msgs').doc().set({uid,text:txt,at})}:
      async txt=>{const at=Date.now();await FB.db.collection(`teams/${K}/dms/${CH.thread}/msgs`).doc().set({uid,text:txt,at,to:o});
        await FB.fs.doc(`teams/${K}/dms/${CH.thread}`).set({last:{text:txt.slice(0,140),at,uid},read:{[uid]:at}},{merge:true})})}
    sizeChat();$('cmsgs').innerHTML=CH.tmsgs.length?bubbles(CH.tmsgs,false):'<div class="empty">Say hello 👋</div>';if(atEnd||force)scrollEnd();
    if(isC){const cl2=(CH.cthr&&CH.cthr.last)||{};if(cl2.at&&(CH.cthr.readFam||0)<cl2.at)FB.fs.doc(cpath).set({readFam:Date.now()},{merge:true}).catch(()=>{})}
    const l=(t&&t.last)||{};if(t&&l.at&&((t.read||{})[uid]||0)<l.at)FB.fs.doc(`teams/${K}/dms/${t.id}`).set({read:{[uid]:Date.now()}},{merge:true}).catch(()=>{});
  }
  if(keepVal!=null&&$('chatIn')&&!$('chatIn').value){$('chatIn').value=keepVal}if(hadFocus&&$('chatIn'))$('chatIn').focus();
  document.querySelectorAll('[data-mdel]').forEach(b=>b.onclick=async()=>{if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Tap again to delete';return}
    const id=b.dataset.mdel;try{if(CH.mode==='group')await FB.db.doc(`teams/${K}/chat/${id}`).delete();else if(CH.thread==='COACH')await FB.db.doc(`teams/${K}/coachdm/${st.user.uid}/msgs/${id}`).delete();else await FB.db.doc(`teams/${K}/dms/${CH.thread}/msgs/${id}`).delete()}catch(e){toast('Couldn’t delete.')}})}
function openThread(id){CH.thread=id;CH.tmsgs=[];if(CH.toff)CH.toff();
  CH.toff=FB.db.collection(id==='COACH'?`teams/${K}/coachdm/${st.user.uid}/msgs`:`teams/${K}/dms/${id}/msgs`).orderBy('at','asc').limit(300).onSnapshot(q=>{CH.tmsgs=q.docs.map(d=>Object.assign({id:d.id},d.data()));chatDraw()},()=>{});chatDraw(true)}
