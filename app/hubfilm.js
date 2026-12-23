/* ---------- Film: basketball game film on YouTube ----------
   Reads the shared film library (Firestore fbfilm, the same one the football Coaches' Hub keeps; basketball videos are sport:'bb')
   plus every game video saved on Game results here. Nothing is copied: one library for both Hubs.
   fbfilm doc: {yt,title,date,sport:'bb',season:'Winter 2026',div:'5/6',team:'Buffaloes',opp,us,them,kind:''|'playoff'|'allstar'|'scout',part,notes,at,by} */
(()=>{const st=document.createElement('style');st.textContent='@media (max-width:760px){#fmBody [data-fbp][aria-label=Play]{width:104px!important;height:58px!important}#fmBody .fmrow{font-size:15px}#fmBody .fmrow .small{font-size:12.5px}#fmBody [data-fbe]{padding:6px 10px}}.fmtag{display:inline-block;background:#b3261e;color:#fff;font-size:11px;font-weight:900;letter-spacing:.06em;padding:2px 6px;border-radius:4px;vertical-align:2px;margin-right:4px}';document.head.appendChild(st)})();
// Home or away from the title's "A n @ B m" line: the opponent first means we were home (vs); second means away (@).
function fmbHA(v){if(v.ha)return v.ha;const m=String(v.title||'').match(/^\s*(.+?)\s+\d+\s*@\s*(.+?)\s+\d+\s*$/);if(!m)return 'HOME';
  const n=x=>String(x||'').toLowerCase().replace(/[^a-z0-9 ]/g,'').trim(),a=n(m[1]),b=n(m[2]),o=n(v.opp),t=n(v.team);
  const hit=(x,y)=>!!(x&&y&&(x===y||x.includes(y)||y.includes(x)));
  if(o){if(hit(a,o))return 'HOME';if(hit(b,o))return 'AWAY'}
  if(t){if(hit(b,t))return 'HOME';if(hit(a,t))return 'AWAY'}
  return 'HOME'}
const fmbVs=v=>fmbHA(v)==='AWAY'?'@ ':'vs ';
// Same-day games: later playoff rounds happened later in the day.
function fmbRoundKey(v){const r=String(v.round||'').toLowerCase();if(/semi/.test(r))return 3;if(/quarter/.test(r))return 2;if(/champ|final/.test(r))return 4;return v.kind==='playoff'?1:0}
let FMB_OWN=null;// filled by reading filmowner/check, which only the film owner may read
const fmbOwner=()=>FMB_OWN===true;
function fmbOwnerCheck(){if(FMB_OWN!==null||!db)return;FMB_OWN=false;try{db.doc('filmowner/check').get().then(()=>{FMB_OWN=true;if(view==='film')renderFilm()}).catch(()=>{FMB_OWN=false})}catch(e){}}
const FMB={list:null,denied:false,q:'',kind:'',season:'',team:'cur',play:null,on:null,open:false,lastCur:null};
const FMB_KINDS=[['','All'],['game','Games'],['playoff','Playoffs'],['allstar','All-Star'],['scout','Scouting']];
const fmbNK=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const fmbYt=s=>{const m=/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/.exec(s||'');return m?m[1]:/^[A-Za-z0-9_-]{11}$/.test(s||'')?s:''};
function fmbSeasonOf(date){if(!date)return '';const d=pd(date),m=d.getMonth()+1,y=d.getFullYear();return m>=11?`Winter ${y}`:m<=3?`Winter ${y-1}`:`Summer ${y}`}
const fmbSL=s=>{const m=/^Winter (\d{4})$/.exec(s||'');return m?`Winter ${m[1]}–${String(+m[1]+1).slice(2)}`:(s||'')};
const fmbSeasonKey=s=>{const m=/(\w+) (\d{4})/.exec(s||'');return m?+m[2]*10+({Spring:2,Summer:3,Fall:4,Winter:6}[m[1]]||0):0};
function fmbSub(){if(FMB.on||!db)return;
  try{FMB.on=db.collection('fbfilm').where('sport','==','bb').onSnapshot(s=>{FMB.list=s.docs.map(d=>Object.assign({id:d.id},d.data())).filter(v=>v.yt&&v.id!=='_cfg');if(view==='film')renderFilm()},
    e=>{FMB.list=[];FMB.denied=e&&e.code==='permission-denied';if(view==='film')renderFilm()})}catch(e){FMB.list=[]}}
// film saved on our Game results (box/{id}.video) shows here too
function fmbBox(){const out=[];ORDER.forEach(k=>{const t=TEAMS[k];G(k).forEach(g=>{const b=S.box[boxId(k,g)];const yt=b&&fmbYt(b.video);if(!yt)return;const d=gYmd(g);
  out.push({id:'box:'+boxId(k,g),yt,date:d,season:fmbSeasonOf(d),div:divOf(k),team:t.short,opp:oppShort(g),us:b.us,them:b.them,src:'box',k})})});return out}
function fmbAll(){const L=(FMB.list||[]).slice();const have=new Set(L.map(v=>v.yt));fmbBox().forEach(v=>{if(!have.has(v.yt))L.push(v)});return L}
const fmbTeamOf=v=>(v.bb&&TEAMS[v.bb]?v.bb:'')||v.k||ORDER.find(k=>v.div===divOf(k)&&[TEAMS[k].short,TEAMS[k].name].some(n=>fmbNK(n)===fmbNK(v.team)||fmbNK(TEAMS[k].name).includes(fmbNK(v.team))))||'';
const fmbRes=v=>{if(v.us===''||v.us==null||v.them===''||v.them==null)return '';const a=+v.us,b=+v.them;return `${a>b?'W':a<b?'L':'T'} ${a}-${b}`};
const fmbHits=(v,q)=>{if(!q)return true;const h=fmbNK([v.title,v.opp,v.oppCoach,v.season,v.div,v.team,v.round,v.notes].join(' '));return fmbNK(q).split(' ').every(w=>h.includes(w))};
const FMB_LOGO={"suns": "phoenix-suns", "kings": "sacramento-kings", "heat": "miami-heat", "pelicans": "new-orleans-pelicans", "nets": "brooklyn-nets", "rockets": "houston-rockets", "bucks": "milwaukee-bucks", "clippers": "los-angeles-clippers", "celtics": "boston-celtics", "mavericks": "dallas-mavericks", "bulls": "chicago-bulls", "warriors": "golden-state-warriors", "knicks": "new-york-knicks", "hornets": "charlotte-hornets", "spurs": "san-antonio-spurs", "lakers": "los-angeles-lakers", "raptors": "toronto-raptors", "magic": "orlando-magic", "timberwolves": "minnesota-timberwolves", "nuggets": "denver-nuggets", "76ers": "philadelphia-76ers", "sixers": "philadelphia-76ers", "wizards": "washington-wizards", "grizzlies": "memphis-grizzlies", "blazers": "portland-trail-blazers", "trail blazers": "portland-trail-blazers", "pistons": "detroit-pistons", "hawks": "atlanta-hawks", "cavaliers": "cleveland-cavaliers", "pacers": "indiana-pacers", "thunder": "oklahoma-city-thunder", "jazz": "utah-jazz", "houston": "houston-cougars", "georgetown": "georgetown-hoyas", "ohio state": "ohio-state-buckeyes", "cal berkeley": "california-golden-bears", "cal": "california-golden-bears", "california": "california-golden-bears", "villanova": "villanova-wildcats", "usc": "usc-trojans", "ucla": "ucla-bruins", "duke": "duke-blue-devils", "gonzaga": "gonzaga-bulldogs", "alabama": "alabama-crimson-tide", "sdsu": "san-diego-state-aztecs", "san diego state": "san-diego-state-aztecs", "arizona": "arizona-wildcats", "texas tech": "texas-tech-red-raiders", "unlv": "unlv-rebels", "colorado": "colorado-buffaloes", "air force": "air-force-falcons"};
function fmbOppLogo(v){const d=v.div;const id=Object.keys(DIVT||{}).find(x=>DIVT[x].div===d&&fmbNK(DIVT[x].name)===fmbNK(v.opp));const l=id&&logoOf(id);if(l)return l;const sl=FMB_LOGO[fmbNK(v.opp)];return sl?'/app/logos/teams/'+sl+'.png':''}
function fmbNoCC(f){const send=()=>{try{['captions','cc'].forEach(m=>f.contentWindow.postMessage(JSON.stringify({event:'command',func:'unloadModule',args:[m]}),'*'))}catch(e){}};
  f.addEventListener('load',()=>{try{f.contentWindow.postMessage(JSON.stringify({event:'listening',id:'fmbIfr'}),'*')}catch(e){}[600,1500,3000,6000].forEach(t=>setTimeout(send,t))})}

function renderFilm(){const el=$('fmBody');if(!el)return;fmbSub();fmbOwnerCheck();
  if(FMB.list===null){el.innerHTML='<div class="panel">Loading film…</div>';return}
  const V=fmbAll();if(FMB.lastCur!==cur){FMB.team=cur;FMB.lastCur=cur}if(FMB.team==='cur')FMB.team=cur;if(FMB.team!=='all'&&!TEAMS[FMB.team])FMB.team='all';
  const VT=FMB.team==='all'?V:V.filter(v=>fmbTeamOf(v)===FMB.team);
  const kindOk=v=>!FMB.kind||(FMB.kind==='game'?!v.kind:v.kind===FMB.kind);
  const seasons=[...new Set(VT.map(v=>v.season).filter(Boolean))].sort((a,b)=>fmbSeasonKey(b)-fmbSeasonKey(a));if(FMB.season&&!seasons.includes(FMB.season))FMB.season='';
  const L=VT.filter(v=>kindOk(v)&&(!FMB.season||v.season===FMB.season)&&fmbHits(v,FMB.q)).sort((a,b)=>fmbSeasonKey(b.season)-fmbSeasonKey(a.season)||(b.date||'0').localeCompare(a.date||'0')||fmbRoundKey(b)-fmbRoundKey(a));
  const REC={};if(FMB.team!=='all')VT.forEach(v=>{if(v.kind==='scout'||v.kind==='allstar')return;const r=fmbRes(v);if(!r)return;(REC[v.season]=REC[v.season]||{})[(v.date||'')+'|'+fmbNK(v.opp)]=r[0]});
  const recOf=s=>{const R=Object.values(REC[s]||{});if(!R.length)return '';const w=R.filter(x=>x==='W').length,l=R.filter(x=>x==='L').length,t=R.length-w-l;return `${w}-${l}${t?'-'+t:''}`};
  const hist=FMB.q.trim().length>=3?V.filter(v=>v.opp&&fmbNK(v.opp).includes(fmbNK(FMB.q))).sort((a,b)=>(a.date||'').localeCompare(b.date||'')||fmbRoundKey(a)-fmbRoundKey(b)):[];
  const playing=FMB.play&&V.find(v=>v.id===FMB.play);
  const chip=(on,attr,l)=>`<button class="chip" ${attr} style="cursor:pointer;border:1px solid var(--line);${on?'background:var(--gold);color:#111;font-weight:800':''}">${l}</button>`;
  let last=null;
  const kindL=(FMB_KINDS.find(x=>x[0]===FMB.kind)||FMB_KINDS[0])[1];const teamL=FMB.team==='all'?'All basketball':`${TEAMS[FMB.team].short} ${divOf(FMB.team)}`;
  el.innerHTML=`<div class="panel" style="padding-top:10px;padding-bottom:10px"><div style="display:flex;gap:8px;align-items:center"><input id="fmbQ" type="search" value="${esc(FMB.q)}" placeholder="Search film: opponent, season, team…" style="flex:1;min-width:0">${fmbOwner()?'<button class="btn ghost sm" id="fmbAdd" title="Add a video">+ Add</button>':''}</div>
    <button id="fmbFold" style="display:flex;align-items:center;gap:8px;width:100%;margin-top:8px;border:1px solid var(--line);background:transparent;color:inherit;border-radius:10px;padding:8px 12px;font:inherit;text-align:left;cursor:pointer"><span style="font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;opacity:.65">Film</span><b style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px">${esc([teamL,kindL==='All'?'':kindL,FMB.season?fmbSL(FMB.season):''].filter(Boolean).join(' · '))} · ${L.length} video${L.length===1?'':'s'}</b><span style="opacity:.6">${FMB.open?'▴':'▾'}</span></button>
    ${FMB.open?`<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${ORDER.map(k=>chip(FMB.team===k,`data-fbt="${k}"`,`${esc(TEAMS[k].short)} ${esc(divOf(k))}`)).join('')}${chip(FMB.team==='all','data-fbt="all"','All basketball')}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px">${FMB_KINDS.map(([v,l])=>chip(FMB.kind===v,`data-fbk="${v}"`,`${l} <span class="small">${VT.filter(x=>!v||(v==='game'?!x.kind:x.kind===v)).length}</span>`)).join('')}
     <select id="fmbSeason" aria-label="Season"><option value="">Every season</option>${seasons.map(s=>`<option value="${esc(s)}" ${FMB.season===s?'selected':''}>${esc(fmbSL(s))}</option>`).join('')}</select></div>
     <div class="small" style="margin-top:6px;opacity:.7">Shared with the football Hub’s Film library.</div>`:''}
    ${FMB.denied?'<p class="small" style="margin-top:8px">The shared film library didn’t load (database permission). Game videos from Game results still show.</p>':''}</div>
   ${playing?`<div class="panel"><div style="position:relative;padding-top:56.25%;background:#000;border-radius:10px;overflow:hidden"><iframe id="fmbIfr" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(playing.yt)}?autoplay=1&rel=0&cc_load_policy=0&enablejsapi=1&playsinline=1" title="${esc(playing.title||'Game film')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>
     <div class="btnrow" style="margin-top:8px;align-items:center"><b>${playing.opp?fmbVs(playing)+(fmbOppLogo(playing)?`<img src="${esc(fmbOppLogo(playing))}" alt="" style="width:22px;height:22px;object-fit:contain;vertical-align:middle"> `:'')+esc(playing.opp):esc(playing.title||'')}</b><span class="small">${esc([fmbSL(playing.season),[playing.div,playing.team].filter(Boolean).join(' ')].filter(Boolean).join(' · '))}${playing.date?' · '+esc(fmtD(playing.date)):''}${fmbRes(playing)?' · '+fmbRes(playing):''}</span><a class="btn ghost sm" href="https://youtu.be/${encodeURIComponent(playing.yt)}" target="_blank" rel="noopener">Open in YouTube</a><button class="btn ghost sm" id="fmbClose">Close</button></div></div>`:''}
   ${hist.length>1?`<div class="panel"><h2>History vs ${esc(FMB.q)} <span class="r">${hist.length} games</span></h2>${hist.map(v=>`<div style="display:flex;gap:8px;align-items:center;padding:4px 0"><button class="btn ghost sm" data-fbp="${esc(v.id)}">▶</button><span><b>${esc(fmbSL(v.season))}</b> ${esc([v.div,v.team].filter(Boolean).join(' '))} vs <b>${esc(v.opp)}</b></span><span class="small" style="margin-left:auto">${v.date?esc(fmtD(v.date)):''} ${fmbRes(v)}</span></div>`).join('')}</div>`:''}
   <div class="panel">${L.length?L.map(v=>{const hd=v.season!==last?`<h3 style="margin:${last===null?0:14}px 0 6px;display:flex;gap:10px;align-items:baseline">${esc(fmbSL(v.season)||'No season')}${recOf(v.season)?`<span class="small" style="font-weight:800">${recOf(v.season)}</span>`:''}</h3>`:'';last=v.season;
      const r=fmbRes(v),lg=fmbOppLogo(v);return hd+`<div class="fmrow" style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)">
       <button data-fbp="${esc(v.id)}" aria-label="Play" style="position:relative;flex:none;width:128px;height:72px;border:0;padding:0;border-radius:8px;overflow:hidden;cursor:pointer;background:#000"><img loading="lazy" src="https://i.ytimg.com/vi/${encodeURIComponent(v.yt)}/mqdefault.jpg" alt="" style="width:100%;height:100%;object-fit:cover"><span style="position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:24px;text-shadow:0 1px 4px #000">▶</span></button>
       <div style="flex:1;min-width:0"><div>${v.kind==='scout'?'<span class="fmtag" style="background:#555">SCOUTING</span> ':v.kind==='allstar'?'<span class="fmtag" style="background:#6a4c93">ALL-STAR</span> ':v.kind==='playoff'?'<span class="fmtag">PLAYOFFS</span> ':''}<b>${v.opp?fmbVs(v)+(lg?`<img src="${esc(lg)}" alt="" style="width:22px;height:22px;object-fit:contain;vertical-align:middle"> `:'')+esc(v.opp):(lg?`<img src="${esc(lg)}" alt="" style="width:22px;height:22px;object-fit:contain;vertical-align:middle"> `:'')+esc(v.title||'Game')}</b>${r?` <span style="font-weight:900;font-size:.82em;white-space:nowrap;color:${r[0]==='W'?'light-dark(#2e7d32,#5cbf6a)':r[0]==='L'?'light-dark(#c62828,#ff6b6b)':'inherit'}">${r}</span>`:''}${v.round?` <span class="small"><b>${esc(v.round)}</b></span>`:''}${v.part&&v.part!=='Full game'?` <span class="small">${esc(v.part)}</span>`:''}</div>
        <div class="small">${esc([fmbSL(v.season),[v.div,v.team].filter(Boolean).join(' ')].filter(Boolean).join(' · '))}${v.date?' · '+esc(fmtD(v.date))+' '+v.date.slice(0,4):''}${v.src==='box'?' · from Game results':''}</div>${v.title&&v.opp?`<div class="small" style="opacity:.75">${esc(v.title)}</div>`:''}${v.notes?`<div class="small"><i>${esc(v.notes)}</i></div>`:''}</div>
       ${v.src==='box'||!fmbOwner()?'':`<button class="btn ghost sm" data-fbe="${esc(v.id)}">Edit</button>`}</div>`}).join('')
     :`<p class="small">${V.length?'Nothing matches.':'No basketball film yet. Game videos you save on Game results show up here, and so does basketball film in the football Hub’s Film library.'}</p>`}</div>`;
  const on=(s,f)=>el.querySelectorAll(s).forEach(b=>b.onclick=()=>f(b));
  on('[data-fbt]',b=>{FMB.team=b.dataset.fbt;renderFilm()});
  $('fmbFold').onclick=()=>{FMB.open=!FMB.open;renderFilm()};
  on('[data-fbk]',b=>{FMB.kind=b.dataset.fbk;renderFilm()});
  on('[data-fbp]',b=>{FMB.play=b.dataset.fbp;renderFilm();window.scrollTo(0,0)});
  on('[data-fbe]',b=>fmbEdit(V.find(v=>v.id===b.dataset.fbe)));
  if($('fmbIfr'))fmbNoCC($('fmbIfr'));if($('fmbClose'))$('fmbClose').onclick=()=>{FMB.play=null;renderFilm()};
  if($('fmbSeason'))$('fmbSeason').onchange=()=>{FMB.season=$('fmbSeason').value;renderFilm()};if($('fmbAdd'))$('fmbAdd').onclick=()=>fmbEdit(null);
  $('fmbQ').oninput=()=>{FMB.q=$('fmbQ').value;clearTimeout(FMB.qt);FMB.qt=setTimeout(()=>{renderFilm();const i=$('fmbQ');i.focus();i.setSelectionRange(i.value.length,i.value.length)},250)}}

function fmbEdit(v){if(!fmbOwner())return;const nw=!v;v=v||{sport:'bb',team:TEAMS[cur].short,div:divOf(cur),kind:'',part:'Full game'};
  let ov=document.getElementById('fmbOv');if(ov)ov.remove();ov=document.createElement('div');ov.id='fmbOv';ov.className='hmore';
  const f=(id,l,val,ph,type)=>`<div class="f"><label>${l}</label><input id="${id}" ${type?`type="${type}"`:''} value="${esc(val==null?'':val)}" placeholder="${esc(ph||'')}"></div>`;
  ov.innerHTML=`<div class="hms" style="max-width:640px;margin:0 auto;max-height:88vh;overflow:auto"><div class="grab"></div><h2 style="margin:4px 0 8px">${nw?'Add a video':'Edit video'}</h2>
   <div class="fields">${nw?f('fbY','YouTube link','','https://youtu.be/…'):''}${f('fbO','Opponent',v.opp,'Texas Tech')}${f('fbD','Date',v.date,'','date')}
    <div class="f"><label>Whose film (these kids)</label><select id="fbTm">${ORDER.map(k=>`<option value="${k}" ${fmbTeamOf(v)===k?'selected':''}>${esc(TEAMS[k].short)} ${esc(divOf(k))}</option>`).join('')}<option value="" ${fmbTeamOf(v)?'':'selected'}>None of our current teams</option></select></div>
    ${f('fbTn','Our team name in this game',v.team,'Gauchos')}${f('fbDv','Division',v.div,'5/6')}${f('fbR','Round (playoffs)',v.round,'Gold Semifinal')}
    ${f('fbU','Our score',v.us,'','number')}${f('fbT','Their score',v.them,'','number')}
    <div class="f"><label>Type</label><select id="fbK">${FMB_KINDS.slice(1).map(([k,l])=>`<option value="${k==='game'?'':k}" ${(v.kind||'')===(k==='game'?'':k)?'selected':''}>${l}</option>`).join('')}</select></div>
    <div class="f"><label>Part</label><select id="fbP">${['Full game','1st half','2nd half','Highlights','Other'].map(p=>`<option ${v.part===p?'selected':''}>${p}</option>`).join('')}</select></div>
    ${f('fbN','Notes',v.notes,'')}</div>
   <p class="small">Saved to the shared film library, so it also shows in the football Hub’s Film tab under Basketball.</p><p class="small" id="fbMsg"></p>
   <div class="btnrow"><button class="btn" id="fbSave">Save</button><button class="btn ghost" id="fbX">Cancel</button></div></div>`;
  document.body.appendChild(ov);ov.onclick=e=>{if(e.target===ov)ov.remove()};$('fbX').onclick=()=>ov.remove();
  $('fbTm').onchange=()=>{const k=$('fbTm').value;if(k&&nw){$('fbDv').value=divOf(k);$('fbTn').value=TEAMS[k].short}};
  $('fbSave').onclick=async()=>{const yt=nw?fmbYt($('fbY').value):v.yt;if(!yt){$('fbMsg').textContent='That doesn’t look like a YouTube link.';return}
    const k=$('fbTm').value,date=$('fbD').value;const num=x=>x===''?'':+x;
    const up={yt,sport:'bb',opp:$('fbO').value.trim(),date,season:fmbSeasonOf(date)||v.season||'',div:$('fbDv').value.trim(),team:$('fbTn').value.trim()||(k?TEAMS[k].short:''),bb:k,round:$('fbR').value.trim(),
      us:num($('fbU').value),them:num($('fbT').value),kind:$('fbK').value,part:$('fbP').value,notes:$('fbN').value.trim(),at:Date.now(),by:me};
    try{if(nw&&(FMB.list||[]).some(x=>x.yt===yt)){$('fbMsg').textContent='That video is already in the library.';return}
      if(nw)await db.collection('fbfilm').doc().set(Object.assign({title:up.opp?`${up.team} vs ${up.opp}`:'',pub:'',pl:''},up));else await db.doc('fbfilm/'+v.id).set(up,{merge:true});
      ov.remove();renderFilm()}catch(e){$('fbMsg').textContent='Didn’t save: '+(e&&e.message||e)}}}
