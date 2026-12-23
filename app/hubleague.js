/* ---------- League: every MVYB division, pulled from the league site ----------
   A GitHub Action (league-sync) saves the league site's schedule, scores and standings into league/current.
   This page reads it: all divisions, any team, any Saturday. Finals in our three divisions also flow into
   the Season standings and our game results automatically. */
let LG=null,LGSTAR=[],lgOpen=false;
try{LG=JSON.parse(localStorage.getItem('hub.league')||'null')}catch(e){}
try{LGSTAR=JSON.parse(localStorage.getItem('hub.lgStar')||'[]')}catch(e){}
const LGST={get v(){return localStorage.getItem('lg.v')||'div'},set v(x){localStorage.setItem('lg.v',x)},
  get dv(){return localStorage.getItem('lg.dv')||''},set dv(x){localStorage.setItem('lg.dv',x)},
  get d(){return localStorage.getItem('lg.d')||''},set d(x){localStorage.setItem('lg.d',x)},q:''};
const LGSITE='https://www.murrietavalleyyouthbasketball.com';
(()=>{const st=document.createElement('style');st.textContent=`#lgOv .hms{max-width:780px;margin:0 auto}#lgOv .hms button,#lgOv .hms a{display:inline-block;width:auto;font-size:inherit;padding:0;border-bottom:0;text-align:inherit}
#lgOv .hms .btn{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border:1px solid var(--line);border-radius:9px;font-size:15px;font-weight:800;background:var(--card)}
#lgOv .hms .btn:not(.ghost){background:var(--gold);color:#111;border-color:var(--gold)}#lgOv .btnrow{display:flex;flex-wrap:wrap;gap:8px}
@media (max-width:600px){#lgBody table.rot td,#lgBody table.rot th{padding:5px 4px}}`;document.head.appendChild(st)})();

function lgStart(){if(!db)return;
  try{db.doc('league/current').onSnapshot(s=>{const d=s&&s.exists?s.data():null;if(!d||!d.games)return;
    const changed=!LG||LG.sig!==d.sig;LG=d;try{localStorage.setItem('hub.league',JSON.stringify(d))}catch(e){}
    if(changed)lgApply();if(view==='league')renderLeague()},()=>{})}catch(e){}
  try{db.doc('config/lgfollow_'+me).get().then(s=>{if(s.exists&&Array.isArray(s.data().ids)){LGSTAR=s.data().ids;localStorage.setItem('hub.lgStar',JSON.stringify(LGSTAR));if(view==='league')renderLeague()}}).catch(()=>{})}catch(e){}
  if(LG)setTimeout(lgApply,4000)}

/* ---- lookups ---- */
function lgIdx(){if(!LG)return null;if(LG._i&&LG._i.sig===LG.sig)return LG._i;const T={},byT={};
  (LG.divs||[]).forEach(dv=>(dv.teams||[]).forEach(t=>{T[t.pid]=Object.assign({dv:dv.key,dvn:dv.name},t);byT[t.pid]=[]}));
  (LG.games||[]).forEach(g=>{[g.v,g.h].forEach(p=>{if(!byT[p]){byT[p]=[];T[p]=T[p]||{pid:p,full:p===g.v?g.vn:g.hn,short:p===g.v?g.vn:g.hn,dv:'',dvn:'',w:0,l:0,t:0}}byT[p].push(g)})});
  Object.values(byT).forEach(L=>L.sort((a,b)=>(a.d+(a.t||'')).localeCompare(b.d+(b.t||''))));
  return LG._i={sig:LG.sig,T,byT}}
const lgT=p=>(lgIdx()||{T:{}}).T[p]||{pid:p,full:'Team',short:'Team'};
function lgName(p,full){const t=lgT(p);let n=String((full?t.full:t.short)||'').replace(/^(STARS|K\/1|\d(?:\/\d)+|HS)\s+/i,'');if(n===n.toUpperCase())n=n.toLowerCase().replace(/(^|[\s-])([a-z])/g,(m,a,b)=>a+b.toUpperCase());return n.replace(/\bUcla\b/,'UCLA').replace(/\bUconn\b/,'UConn').replace(/\bUnlv\b/,'UNLV').replace(/\bLsu\b/,'LSU').replace(/\bSdsu\b/,'SDSU').replace(/\bUsc\b/,'USC').replace(/\bSt\b/,'St.')}
function lgLogo(p){const t=lgT(p);const id=lgOurId(p);return (id&&logoOf(id))||t.logo&&/^https:\/\//.test(t.logo)&&t.logo||''}
const lgFinal=g=>g.st==='final'&&g.vs!=null&&g.hs!=null;
const lgNoScore=g=>lgFinal(g)&&g.vs===0&&g.hs===0;              // K/1 and STARS don't keep score
const lgForfeit=g=>lgFinal(g)&&g.vs+g.hs===1;                    // 1-0 is how the league posts a forfeit
const lgDivScored=dk=>(LG.games||[]).some(g=>lgT(g.h).dv===dk&&lgFinal(g)&&!lgNoScore(g));
// our three divisions: league team -> the Hub's team id, and which of our teams plays there
const LGDIV={'12':'1/2','34':'3/4','56':'5/6'};
function lgOurId(p){const t=lgT(p);const dv=LGDIV[t.dv];if(!dv||typeof DIVT!=='object')return null;const n=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const nm=n(String(t.short).replace(/^\S+\s+/,'')),fl=n(String(t.full).replace(/^\S+\s+/,''));
  const tms=Object.values(DIVT).filter(x=>x.div===dv);const hit=tms.find(x=>n(x.name)===nm||n(x.full)===fl)||tms.find(x=>fl.startsWith(n(x.name))||n(x.full).startsWith(nm));return hit?hit.id:null}
function lgOurK(p){const id=lgOurId(p);if(!id)return null;return ORDER.find(k=>divOf(k)===DIVT[id].div)||null}
function lgIsUs(p){const id=lgOurId(p);return !!id&&ORDER.some(k=>myId(k)===id)}

function lgStats(p){const I=lgIdx();const L=(I.byT[p]||[]);const t=lgT(p);let w=0,l=0,tt=0,pf=0,pa=0,n=0,res=[];
  L.filter(lgFinal).forEach(g=>{const home=g.h===p,u=home?g.hs:g.vs,o=home?g.vs:g.hs;const r=u>o?'W':u<o?'L':'T';
    if(r==='W')w++;else if(r==='L')l++;else tt++;res.push(r);if(!lgForfeit(g)&&!lgNoScore(g)){pf+=u;pa+=o;n++}});
  // the league's own W-L-T is the official record (it counts forfeits its own way)
  const ow=t.w!=null&&(t.w+t.l+t.t)>0;const W=ow?t.w:w,Lo=ow?t.l:l,Ti=ow?t.t:tt;const gp=W+Lo+Ti;
  let sk='';if(res.length){const last=res[res.length-1];let c=0;for(let i=res.length-1;i>=0&&res[i]===last;i--)c++;sk=last+c}
  return {w:W,l:Lo,t:Ti,gp,pct:gp?(W+Ti/2)/gp:0,pf,pa,n,ppg:n?pf/n:null,opg:n?pa/n:null,mar:n?(pf-pa)/n:null,sk,res}}
function lgRank(p){const t=lgT(p);const dv=(LG.divs||[]).find(d=>d.key===t.dv);if(!dv)return null;const R=lgDivRows(dv);const i=R.findIndex(r=>r.pid===p);return i<0?null:{i:i+1,n:R.length}}
function lgDivRows(dv){return (dv.teams||[]).map(t=>Object.assign({pid:t.pid},lgStats(t.pid))).sort((a,b)=>b.pct-a.pct||(b.pf-b.pa)-(a.pf-a.pa)||a.pa-b.pa)}
function lgNext(p){const today=ymd(new Date());return (lgIdx().byT[p]||[]).find(g=>!lgFinal(g)&&g.st!=='cancelled'&&g.d>=today)}
const lgFd=d=>pd(d).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
const lgF1=x=>x==null?'–':(Math.round(x*10)/10).toFixed(1).replace(/\.0$/,'');
const lgRec=s=>`${s.w}-${s.l}${s.t?'-'+s.t:''}`;
const lgLoc=g=>String(g.loc||'').replace(/High School/i,'HS').replace(/Middle School/i,'MS').replace(/\s*---\s*Court\s*/i,' · Ct ');
function lgAgo(iso){if(!iso)return '';const m=Math.round((Date.now()-new Date(iso).getTime())/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' hr ago':Math.round(m/1440)+' days ago'}

/* ---- finals in our divisions -> Season standings + our game results ---- */
function lgApply(){try{if(!LG||!LG.games||typeof parseLeague!=='function'||!Object.keys(DIVT||{}).length)return;
  if(localStorage.getItem('lg.applied')===LG.sig)return;
  const MON=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'],DOWS=['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];
  const ours=(LG.games||[]).filter(g=>LGDIV[lgT(g.h).dv]);let txt='';let lastD='';
  ours.slice().sort((a,b)=>a.d.localeCompare(b.d)).forEach(g=>{if(g.d!==lastD){const x=pd(g.d);txt+=`${DOWS[x.getDay()]}, ${MON[x.getMonth()]} ${x.getDate()}, ${x.getFullYear()}\n`;lastD=g.d}
    const f=lgFinal(g);const t=g.t?(()=>{let [h,m]=g.t.split(':').map(Number);const ap=h>=12?'PM':'AM';h=h%12||12;return `${h}:${String(m).padStart(2,'0')} ${ap} PST`})():'';
    txt+=`${lgT(g.v).short||g.vn}\n${f?g.vs:'-'}\n${lgT(g.h).short||g.hn}\n${f?g.hs:'-'}\n${g.loc||'TBD --- Court 1'}\n${f?'FINAL':t}\n`});
  const lg=parseLeague(txt);if(!lg.length){localStorage.setItem('lg.applied',LG.sig);return}
  const cx=new Set((LG.games||[]).filter(g=>g.st==='cancelled').map(g=>g.d+'|'+[lgOurId(g.h),lgOurId(g.v)].sort().join('|')));
  const by={};lg.forEach(x=>(by[x.dv]=by[x.dv]||[]).push(x));let chg=false;
  Object.entries(by).forEach(([dv,add])=>{const kk=dv.replace('/','');const d0=S.stand[kk]||{rows:{}};const L=(d0.games||[]).slice();
    add.forEach(x0=>{const x=Object.assign({},x0);delete x.dv;if(cx.has(x.d+'|'+[x.a,x.b].sort().join('|')))x.cx=true;
      const i=L.findIndex(y=>y.d===x.d&&[y.a,y.b].sort().join()===[x.a,x.b].sort().join());
      if(i<0){L.push(x);chg=true;return}const y=L[i],sw=y.a!==x.a;const as=sw?x.bs:x.as,bs=sw?x.as:x.bs;
      if(x.as!=null&&(y.as!==as||y.bs!==bs)){y.as=as;y.bs=bs;chg=true}if(!y.t&&x.t){y.t=x.t;chg=true}if(x.cx&&!y.cx){y.cx=true;chg=true}});
    if(chg){const nd=Object.assign({},d0,{games:L});S.stand[kk]=nd;db&&db.doc('standings/'+kk).set(JSON.parse(JSON.stringify(nd))).catch(()=>{})}});
  // our own games: put the league's final on the Game results page if it's still blank there (keeps any stats entered)
  ORDER.forEach(k=>{const me=myId(k);G(k).forEach(g=>{if(!g.sid)return;const d=gYmd(g);
    const x=lg.find(y=>y.d===d&&((y.a===me&&y.b===g.sid)||(y.b===me&&y.a===g.sid)));if(!x||x.as==null)return;
    const us=x.a===me?x.as:x.bs,them=x.a===me?x.bs:x.as;const id=boxId(k,g);const b=Object.assign({stats:{}},S.box[id]||{});
    if(b.us!==''&&b.us!=null&&b.them!==''&&b.them!=null)return;
    Object.assign(b,{us,them,sid:g.sid||'',opp:g.opp,ha:g.ha,date:d,by:b.by||'League final',at:Date.now()});S.box[id]=b;chg=true;db&&db.doc('box/'+id).set(JSON.parse(JSON.stringify(b))).catch(()=>{})})});
  localStorage.setItem('lg.applied',LG.sig);
  if(chg){ls('stand',S.stand);ls('box',S.box);schedulePublish();if(view!=='league')renderAll()}
}catch(e){console.log('lgApply',e)}}

/* ---- page ---- */
function renderLeague(){const el=$('lgBody');if(!el)return;
  if(!LG||!LG.divs){el.innerHTML=`<div class="panel"><h2>League</h2><p>League data hasn’t come in yet. It updates from the league website every 30 minutes on game days and every few hours the rest of the week.</p></div>`;return}
  const I=lgIdx();const divs=LG.divs||[];
  if(!LGST.dv||!divs.some(d=>d.key===LGST.dv)){const mine=Object.entries(LGDIV).find(([kk,dv])=>dv===divOf(cur));LGST.dv=mine?mine[0]:divs[0].key}
  const dates=LG.dates||[...new Set((LG.games||[]).map(g=>g.d))].sort();const today=ymd(new Date());
  if(!LGST.d||!dates.includes(LGST.d))LGST.d=dates.find(d=>d>=today)||dates[dates.length-1]||'';
  const chip=(on,attr,label)=>`<button class="chip ${on?'t':''}" ${attr} style="cursor:pointer;border:1px solid var(--line);${on?'background:var(--gold);color:#111;font-weight:800':''}">${label}</button>`;
  const star=LGSTAR.filter(p=>I.T[p]);
  if(LGST.lastCur!==cur){LGST.lastCur=cur;const mine=Object.entries(LGDIV).find(([kk,dv])=>dv===divOf(cur));if(mine)LGST.dv=mine[0]}
  const dvN=(divs.find(d=>d.key===LGST.dv)||{}).name||'';
  el.innerHTML=`<div class="panel" style="padding-top:10px;padding-bottom:10px"><input id="lgQ" type="search" placeholder="Find any team (e.g. Auburn, Colorado, Sparks)" value="${esc(LGST.q)}" style="width:100%">
    <button id="lgFold" style="display:flex;align-items:center;gap:8px;width:100%;margin-top:8px;border:1px solid var(--line);background:transparent;color:inherit;border-radius:10px;padding:8px 12px;font:inherit;text-align:left;cursor:pointer"><span style="font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;opacity:.65">League</span><b style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px">${esc(LGST.v==='date'?lgFd(LGST.d):dvN)} · updated ${esc(lgAgo(LG.updated||LG.checked))}</b><span style="opacity:.6">${LGST.open?'▴':'▾'}</span></button>
    ${LGST.open?`<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${chip(LGST.v==='div','data-lv="div"','By division')}${chip(LGST.v==='date','data-lv="date"','By Saturday')}</div>
     <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${LGST.v==='date'?dates.map(d=>chip(d===LGST.d,`data-ld="${d}"`,esc(lgFd(d)))).join(''):divs.map(d=>chip(d.key===LGST.dv,`data-ldv="${d.key}"`,esc(d.name))).join('')}</div>
     <div class="small" style="margin-top:6px;opacity:.7">${esc(LG.season||'')} · from the league website${LG.checked&&LG.checked!==LG.updated?` · checked ${esc(lgAgo(LG.checked))}`:''}</div>`:''}
    <div id="lgFound"></div>
    ${star.length?`<h3 style="margin:12px 0 6px;font-size:13px;letter-spacing:.1em;text-transform:uppercase">Teams you follow</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px">${star.map(p=>lgCard(p)).join('')}</div>`:''}
  </div>
  <div class="panel">${LGST.v==='date'?lgDay(LGST.d):lgDiv(divs.find(d=>d.key===LGST.dv))}</div>`;
  const q=$('lgQ');const found=()=>{const s=LGST.q.trim().toLowerCase();const box=$('lgFound');if(!s){box.innerHTML='';return}
    const hits=Object.values(I.T).filter(t=>(t.full+' '+t.short+' '+t.dvn).toLowerCase().includes(s)).sort((a,b)=>divs.findIndex(d=>d.key===a.dv)-divs.findIndex(d=>d.key===b.dv)).slice(0,24);
    box.innerHTML=hits.length?`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px;margin-top:10px">${hits.map(t=>lgCard(t.pid)).join('')}</div>`:'<p class="small" style="margin:8px 0 0">No team by that name.</p>';lgWire(box)};
  q.oninput=()=>{LGST.q=q.value;found()};found();
  $('lgFold').onclick=()=>{LGST.open=!LGST.open;renderLeague()};
  el.querySelectorAll('[data-lv]').forEach(b=>b.onclick=()=>{LGST.v=b.dataset.lv;renderLeague()});
  el.querySelectorAll('[data-ldv]').forEach(b=>b.onclick=()=>{LGST.dv=b.dataset.ldv;renderLeague()});
  el.querySelectorAll('[data-ld]').forEach(b=>b.onclick=()=>{LGST.d=b.dataset.ld;renderLeague()});
  lgWire(el)}
function lgWire(root){root.querySelectorAll('[data-lt]').forEach(b=>{if(b._w)return;b._w=1;b.onclick=e=>{e.stopPropagation();lgSheet(+b.dataset.lt,[])}})}
const lgImg=(p,s)=>{const u=lgLogo(p);return u?`<img src="${esc(u)}" alt="" loading="lazy" style="width:${s}px;height:${s}px;object-fit:contain;vertical-align:middle;flex:none">`:`<span style="display:inline-block;width:${s}px;flex:none"></span>`};
const lgBtn=(p,label)=>`<button class="lnk" data-lt="${p}" style="background:none;border:0;padding:0;font:inherit;font-weight:700;color:inherit;cursor:pointer;text-decoration:underline;text-decoration-color:rgba(127,127,127,.4);text-underline-offset:3px;text-align:left">${label}</button>`;
function lgCard(p){const t=lgT(p),s=lgStats(p),nx=lgNext(p);const last=(lgIdx().byT[p]||[]).filter(lgFinal).pop();
  const res=g=>{const home=g.h===p,u=home?g.hs:g.vs,o=home?g.vs:g.hs;return lgNoScore(g)?'played':`${u>o?'W':u<o?'L':'T'} ${u}-${o}`};
  return `<div data-lt="${p}" role="button" tabindex="0" style="display:flex;gap:10px;align-items:center;border:1px solid var(--line);border-radius:10px;padding:8px 10px;cursor:pointer">${lgImg(p,34)}<div style="flex:1;min-width:0"><div style="font-weight:800">${esc(lgName(p,true))}${lgIsUs(p)?' <span class="chip t">us</span>':''}</div>
   <div class="small">${esc(t.dvn||'')} · ${lgRec(s)}${last?` · last: ${esc(res(last))} ${last.h===p?'vs':'@'} ${esc(lgName(last.h===p?last.v:last.h))}`:''}</div>${nx?`<div class="small">Next: ${esc(lgFd(nx.d))}${nx.t?' '+t12(nx.t):''} ${nx.h===p?'vs':'@'} ${esc(lgName(nx.h===p?nx.v:nx.h))}</div>`:''}</div></div>`}
function lgDiv(dv){if(!dv)return '';const R=lgDivRows(dv);const scored=lgDivScored(dv.key);const today=ymd(new Date());
  const G0=(LG.games||[]).filter(g=>lgT(g.h).dv===dv.key);const dts=[...new Set(G0.map(g=>g.d))].sort();
  return `<h3 style="margin:0 0 6px">${esc(dv.name)} standings</h3>${scored?'':'<p class="small" style="margin:0 0 6px">This division doesn’t keep score, so every game shows as played (a tie).</p>'}
   <div class="scroll"><table class="rot"><tr><th>#</th><th style="text-align:left">Team</th><th>W</th><th>L</th><th>T</th>${scored?'<th>PPG</th><th>Allowed</th><th>Margin</th>':''}<th>Streak</th><th>Next</th></tr>
   ${R.map((r,i)=>{const nx=lgNext(r.pid);return `<tr style="${lgIsUs(r.pid)?'background:color-mix(in srgb,var(--gold) 25%,transparent)':''}"><td>${i+1}</td><td style="text-align:left;white-space:nowrap">${lgImg(r.pid,22)} ${lgBtn(r.pid,esc(lgName(r.pid,true)))}${LGSTAR.includes(r.pid)?' ★':''}</td><td>${r.w}</td><td>${r.l}</td><td>${r.t}</td>${scored?`<td>${lgF1(r.ppg)}</td><td>${lgF1(r.opg)}</td><td>${r.mar==null?'–':(r.mar>0?'+':'')+lgF1(r.mar)}</td>`:''}<td>${esc(r.sk||'–')}</td><td class="small" style="white-space:nowrap">${nx?esc(lgFd(nx.d).replace(/^\w+,?\s*/,''))+' '+(nx.h===r.pid?'vs ':'@ ')+esc(lgName(nx.h===r.pid?nx.v:nx.h)):''}</td></tr>`}).join('')}</table></div>
   <p class="small" style="margin:6px 0 0">Win–loss record is the league’s official one. Scoring averages leave out forfeits (posted as 1–0). Tap a team for its full schedule, results and matchup preview.</p>
   <h3 style="margin:16px 0 6px">${esc(dv.name)} games</h3>${dts.slice().sort((a,b)=>(a<today)-(b<today)||(a<today?b.localeCompare(a):a.localeCompare(b))).map(d=>`<div class="small" style="font-weight:800;letter-spacing:.08em;text-transform:uppercase;margin:10px 0 2px">${esc(lgFd(d))}</div>${lgRows(G0.filter(g=>g.d===d))}`).join('')}`}
function lgRows(L){return L.slice().sort((a,b)=>(a.t||'99').localeCompare(b.t||'99')||String(a.loc).localeCompare(String(b.loc))).map(g=>{const f=lgFinal(g),ns=lgNoScore(g);const wv=f&&!ns&&g.vs>g.hs,wh=f&&!ns&&g.hs>g.vs;
  return `<div style="display:grid;grid-template-columns:minmax(96px,150px) 1fr auto;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><div class="small">${g.st==='cancelled'?'Cancelled':g.st==='postponed'?'Postponed':f?(ns?'Played':'Final'):g.t?t12(g.t):'TBA'}<br><span style="opacity:.75">${esc(lgLoc(g))}</span></div>
   <div><div style="display:flex;gap:6px;align-items:center">${lgImg(g.v,20)} ${lgBtn(g.v,esc(lgName(g.v)))}${lgIsUs(g.v)?' <span class="chip t">us</span>':''}</div><div style="display:flex;gap:6px;align-items:center">${lgImg(g.h,20)} ${lgBtn(g.h,'@ '+esc(lgName(g.h)))}${lgIsUs(g.h)?' <span class="chip t">us</span>':''}</div></div>
   <div style="text-align:right;font-variant-numeric:tabular-nums">${f&&!ns?`<div style="font-weight:${wv?900:500}">${g.vs}</div><div style="font-weight:${wh?900:500}">${g.hs}</div>${lgForfeit(g)?'<div class="small">forfeit</div>':''}`:''}</div></div>`}).join('')}
function lgDay(d){const divs=LG.divs||[];const L=(LG.games||[]).filter(g=>g.d===d);if(!L.length)return '<p class="small">No games that day.</p>';
  return divs.map(dv=>{const x=L.filter(g=>lgT(g.h).dv===dv.key);return x.length?`<h3 style="margin:14px 0 4px">${esc(dv.name)}</h3>${lgRows(x)}`:''}).join('')+
   (()=>{const other=L.filter(g=>!divs.some(dv=>dv.key===lgT(g.h).dv));return other.length?`<h3 style="margin:14px 0 4px">Other</h3>${lgRows(other)}`:''})()}

/* ---- team sheet: schedule, results, numbers, matchup preview ---- */
function lgSheet(p,trail){const I=lgIdx();const t=lgT(p),s=lgStats(p),rk=lgRank(p),L=I.byT[p]||[];const nx=lgNext(p);const scored=lgDivScored(t.dv);
  const res=g=>{const home=g.h===p,u=home?g.hs:g.vs,o=home?g.vs:g.hs;return {u,o,r:u>o?'W':u<o?'L':'T',opp:home?g.v:g.h,home}};
  let ov=document.getElementById('lgOv');if(ov)ov.remove();ov=document.createElement('div');ov.id='lgOv';ov.className='hmore';
  const k=lgOurK(p),oid=lgOurId(p);const starred=LGSTAR.includes(p);
  const fin=L.filter(lgFinal).filter(g=>!lgNoScore(g)&&!lgForfeit(g)).map(res);const best=fin.slice().sort((a,b)=>(b.u-b.o)-(a.u-a.o));
  ov.innerHTML=`<div class="hms" style="max-height:88vh;overflow:auto"><div class="grab"></div>
   ${trail.length?`<button class="btn ghost sm" id="lgBack" style="margin-bottom:6px">‹ Back to ${esc(lgName(trail[trail.length-1],true))}</button>`:''}
   <div style="display:flex;align-items:center;gap:12px;margin:4px 0 8px">${lgImg(p,56)}<div style="flex:1"><div style="font-size:22px;font-weight:900">${esc(lgName(p,true))}</div>
    <div class="small">${esc(t.dvn||'')} · ${lgRec(s)}${rk?` · ${rk.i} of ${rk.n}`:''}${s.sk?` · streak ${esc(s.sk)}`:''}${lgIsUs(p)?' · that’s us':''}</div></div>
    <button class="btn ghost sm" id="lgStar" title="Follow this team" style="flex:none">${starred?'★ Following':'☆ Follow'}</button></div>
   ${scored&&s.n?`<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center;margin:6px 0 10px">${[['Scores',lgF1(s.ppg)],['Allows',lgF1(s.opg)],['Margin',(s.mar>0?'+':'')+lgF1(s.mar)],['Best win',best[0]&&best[0].u>best[0].o?`${best[0].u}-${best[0].o}`:'–']].map(([a,b])=>`<div style="border:1px solid var(--line);border-radius:10px;padding:6px 2px"><div style="font-size:20px;font-weight:900">${esc(b)}</div><div class="small">${a}</div></div>`).join('')}</div>`:''}
   ${nx?lgPreview(p,nx):''}
   <h3 style="margin:12px 0 6px;font-size:13px;letter-spacing:.1em;text-transform:uppercase">Schedule &amp; results</h3>
   ${L.length?L.map(g=>{const f=lgFinal(g),x=res(g);return `<div data-lto="${x.opp}" role="button" tabindex="0" style="display:flex;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--line);cursor:pointer"><div style="width:84px" class="small">${esc(lgFd(g.d))}${g.t&&!f?'<br>'+t12(g.t):''}</div>${lgImg(x.opp,26)}<div style="flex:1;font-weight:700">${x.home?'vs':'@'} ${esc(lgName(x.opp))} <span class="small" style="font-weight:400">${esc(lgRec(lgStats(x.opp)))}</span>${g.st==='cancelled'?' <span class="small">(cancelled)</span>':''}<div class="small" style="font-weight:400">${esc(lgLoc(g))}</div></div><div style="font-weight:900;${f&&!lgNoScore(g)?(x.r==='W'?'color:#2e7d32':x.r==='L'?'color:#c62828':''):''}">${f?(lgNoScore(g)?'played':`${x.r} ${x.u}-${x.o}${lgForfeit(g)?' (forfeit)':''}`):''}</div></div>`}).join(''):'<p class="small">No games posted yet.</p>'}
   <div class="btnrow" style="margin-top:12px">${k&&oid&&!lgIsUs(p)?`<button class="btn" id="lgDeep">Roster &amp; scouting deep dive</button>`:''}<a class="btn ghost" href="${LGSITE}/page/show/${p}?subseason=${LG.sub||''}" target="_blank" rel="noopener">League site ↗</a><button class="btn ghost cl">Close</button></div>
   ${k?'':`<p class="small" style="margin-top:8px">The league site doesn’t post rosters, so player info is only on file for the 1/2, 3/4 and 5/6 boys divisions.</p>`}</div>`;
  document.body.appendChild(ov);ov.onclick=e=>{if(e.target===ov)ov.remove()};ov.querySelector('.cl').onclick=()=>ov.remove();
  ov.querySelectorAll('[data-lto]').forEach(b=>b.onclick=()=>lgSheet(+b.dataset.lto,trail.concat(p)));lgWire(ov);
  const bk=ov.querySelector('#lgBack');if(bk)bk.onclick=()=>lgSheet(trail[trail.length-1],trail.slice(0,-1));
  const dd=ov.querySelector('#lgDeep');if(dd)dd.onclick=()=>{ov.remove();teamSheet(k,oid)};
  ov.querySelector('#lgStar').onclick=()=>{LGSTAR=starred?LGSTAR.filter(x=>x!==p):LGSTAR.concat(p);localStorage.setItem('hub.lgStar',JSON.stringify(LGSTAR));
    try{db&&db.doc('config/lgfollow_'+me).set({ids:LGSTAR}).catch(()=>{})}catch(e){}lgSheet(p,trail);if(view==='league')renderLeague()}}
function lgPreview(p,g){const o=g.h===p?g.v:g.h;const a=lgStats(p),b=lgStats(o);const I=lgIdx();const scored=lgDivScored(lgT(p).dv);
  const vsOf=q=>{const M={};(I.byT[q]||[]).filter(lgFinal).filter(x=>!lgNoScore(x)).forEach(x=>{const home=x.h===q,u=home?x.hs:x.vs,v=home?x.vs:x.hs,op=home?x.v:x.h;(M[op]=M[op]||[]).push(`${u>v?'W':u<v?'L':'T'} ${u}-${v}`)});return M};
  const A=vsOf(p),B=vsOf(o);const common=Object.keys(A).filter(x=>B[x]&&+x!==p&&+x!==o);const h2h=A[o];
  const row=(lab,x,y)=>`<tr><td style="text-align:left" class="small">${lab}</td><td style="font-weight:800">${x}</td><td style="font-weight:800">${y}</td></tr>`;
  return `<div style="border:2px solid var(--gold);border-radius:12px;padding:10px;margin:8px 0"><div style="font-weight:900;margin-bottom:4px">Next game: ${esc(lgFd(g.d))}${g.t?' · '+t12(g.t):''} · ${esc(lgLoc(g))}</div>
   <table class="rot" style="width:100%"><tr><th></th><th>${lgImg(p,22)} ${esc(lgName(p))}</th><th>${lgImg(o,22)} ${lgBtn(o,esc(lgName(o)))}</th></tr>
    ${row('Record',lgRec(a),lgRec(b))}${scored?row('Points per game',lgF1(a.ppg),lgF1(b.ppg))+row('Allowed per game',lgF1(a.opg),lgF1(b.opg))+row('Average margin',(a.mar>0?'+':'')+lgF1(a.mar),(b.mar>0?'+':'')+lgF1(b.mar)):''}${row('Streak',esc(a.sk||'–'),esc(b.sk||'–'))}</table>
   ${h2h?`<div class="small" style="margin-top:6px"><b>Already played:</b> ${esc(h2h.join(', '))}</div>`:''}
   ${common.length?`<div class="small" style="margin-top:6px"><b>Common opponents</b></div>${common.map(c=>`<div class="small" style="display:flex;gap:8px;padding:2px 0">${lgBtn(+c,esc(lgName(+c)))}<span style="margin-left:auto">${esc(lgName(p))}: ${esc(A[c].join(', '))}</span><span>· ${esc(lgName(o))}: ${esc(B[c].join(', '))}</span></div>`).join('')}`:''}</div>`}
window.__lgT={lgOurId,lgIdx,lgSheet,lgIsUs,get LG(){return LG}};
