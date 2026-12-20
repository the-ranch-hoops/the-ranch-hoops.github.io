/* ---------- Film tally: quarter by quarter, player by player, in the coach's own shorthand ----------
   X = made shot · O (or 0) = missed shot · R = rebound · S = steal · B = block · F = foul · + = made free throw · - = missed free throw
   5/6 adds: A = assist · T = turnover · 3 = made three · M = missed three
   Saved on box/{id}: tally {Q1..Qn, G:'whole game'} · play {player:[X|''|O|I per quarter]} · stats[player].dnp
   oppTally / oppRoster (their players, by jersey #) · qthem [their points per quarter]. Totals feed the box score and Season stats. */
const TALLY_KEYS={
  lite:[['X','Make','Made shot (2)'],['O','Miss','Missed shot'],['R','Reb','Rebound'],['S','Stl','Steal'],['B','Blk','Block'],['+','FT ✓','Made free throw'],['-','FT ✗','Missed free throw'],['F','Foul','Foul']],
  full:[['X','Make','Made 2'],['O','Miss','Missed 2'],['3','3 ✓','Made three'],['M','3 ✗','Missed three'],['+','FT ✓','Made free throw'],['-','FT ✗','Missed free throw'],['R','Reb','Rebound'],['A','Ast','Assist'],['S','Stl','Steal'],['B','Blk','Block'],['T','TO','Turnover'],['F','Foul','Foul']]};
const tallyMode=k=>divOf(k)==='5/6'?'full':'lite';
function tallyClean(s,mode){const ok=mode==='full'?/[XORSBF+\-AT3M]/:/[XORSBF+\-]/;return String(s||'').toUpperCase().replace(/0/g,'O').split('').filter(c=>ok.test(c)).join('')}
function tallyCount(s){const c={fgm:0,fga:0,tpm:0,tpa:0,ftm:0,fta:0,reb:0,ast:0,stl:0,blk:0,to:0,pf:0};
  for(const ch of String(s||'')){if(ch==='X'){c.fgm++;c.fga++}else if(ch==='O'){c.fga++}else if(ch==='3'){c.fgm++;c.fga++;c.tpm++;c.tpa++}else if(ch==='M'){c.fga++;c.tpa++}
    else if(ch==='+'){c.ftm++;c.fta++}else if(ch==='-'){c.fta++}else if(ch==='R')c.reb++;else if(ch==='A')c.ast++;else if(ch==='S')c.stl++;else if(ch==='B')c.blk++;else if(ch==='T')c.to++;else if(ch==='F')c.pf++}
  c.pts=(c.fgm-c.tpm)*2+c.tpm*3+c.ftm;return c}
let tallyQ=1,tallySide='us';
const TB=b=>tallySide==='opp'?(b.oppTally=b.oppTally||{}):(b.tally=b.tally||{});
const tqKey=q=>q?'Q'+q:'G';
const tqKeys=nq=>[...Array.from({length:nq},(_,i)=>'Q'+(i+1)),'G'];
function tallyTotals(b,name,nq){const t=tallyCount('');tqKeys(nq).forEach(q=>{const c=tallyCount((TB(b)[q]||{})[name]);Object.keys(t).forEach(f=>t[f]+=c[f])});return t}
const tallyHas=(b,name)=>Object.values(TB(b)).some(Q=>(Q||{})[name]);
const tallyLine=(c,mode)=>[`${c.pts} pts`,`FG ${c.fgm}/${c.fga}`,mode==='full'&&c.tpa?`3PT ${c.tpm}/${c.tpa}`:'',c.fta?`FT ${c.ftm}/${c.fta}`:'',`${c.reb} reb`,mode==='full'?`${c.ast} ast`:'',`${c.stl} stl`,c.blk?`${c.blk} blk`:'',mode==='full'&&c.to?`${c.to} TO`:'',c.pf?`${c.pf} foul${c.pf>1?'s':''}`:''].filter(Boolean).join(' · ');
const qPts=(T0,q)=>Object.values(T0[q]||{}).reduce((a,v)=>a+tallyCount(v).pts,0);

/* who played which quarters: saved on the game, else the Game day rotation when it's for this game */
function tallyPlay(k,b,R){const nq=nQ(k);b.play=b.play||{};const s=st(k);const g0=G(k)[boxSel]||{};
  const same=s&&s.game&&gkey(s.game)===gkey(g0);const out=same&&s.out&&s.out.g===gkey(s.game)?(s.out.n||[]):[];
  let rot=same?s.rot||{}:null;if(same&&s.alt&&s.alt.on&&s.alt.rot&&out.some(n=>{const i=s.roster.findIndex(p=>p.n===n);return i>=0&&(s.rot[i]||[]).some(Boolean)}))rot=s.alt.rot;
  const fresh=!b.at&&!Object.keys(b.play).length;
  R.forEach(p=>{if(!b.play[p.n]){const i=s?s.roster.findIndex(x=>x.n===p.n):-1;const r=rot&&i>=0?rot[i]:null;b.play[p.n]=Array.from({length:nq},(_,q)=>r?(r[q]||''):'X')}
    if(fresh&&out.includes(p.n)){b.stats[p.n]=Object.assign(b.stats[p.n]||{},{dnp:true})}});
  return b.play}
const playLab={X:'plays','':'sits',O:'out at 4:00',I:'in at 4:00'};

const tlKey=k=>'tl.draft.'+boxId(k,G(k)[boxSel]||{});
function tallyDraft(k,b){try{localStorage.setItem(tlKey(k),JSON.stringify({at:Date.now(),tally:b.tally||{},oppTally:b.oppTally||{},oppRoster:b.oppRoster||[],play:b.play||{},qthem:b.qthem||[],dnp:Object.keys(b.stats||{}).filter(n=>b.stats[n].dnp)}))}catch(e){}}

function tallyScore(b,k){const nq=nQ(k);const us=b.tally||{},th=b.oppTally||{};const usHas=Object.keys(us).some(q=>q!=='G'&&Object.keys(us[q]||{}).length);
  const them=Array.from({length:nq},(_,i)=>{const v=(b.qthem||[])[i];if(v!==''&&v!=null)return +v;const t=qPts(th,'Q'+(i+1));return t||null});
  let cu=0,ct=0;const parts=[];for(let i=0;i<nq;i++){const u=usHas?qPts(us,'Q'+(i+1)):null;const t=them[i];if(u==null&&t==null)continue;cu+=u||0;ct+=t||0;
    parts.push(`<span style="white-space:nowrap"><b>Q${i+1}</b> ${u==null?'–':u}–${t==null?'–':t}${i?` <span style="opacity:.7">(${cu}–${ct})</span>`:''}</span>`)}
  return `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:2px 0 8px" class="small"><b>Their points by quarter</b>${Array.from({length:nq},(_,i)=>`<input class="tlQT" data-q="${i}" inputmode="numeric" value="${(b.qthem||[])[i]??''}" placeholder="Q${i+1}" style="width:58px">`).join('')}</div>
   ${parts.length?`<div class="small" style="display:flex;gap:12px;flex-wrap:wrap;margin:0 0 8px">${parts.join('')}</div>`:''}`}

function tallyTeam(b,k){const mode=tallyMode(k),nq=nQ(k);const Q=[];const add=(a,c)=>Object.keys(a).forEach(f=>a[f]+=c[f]);
  const G0=tallyCount('');tqKeys(nq).forEach(q=>{const t=tallyCount('');Object.values(TB(b)[q]||{}).forEach(v=>add(t,tallyCount(v)));Q.push([q,t]);add(G0,t)});
  if(!Object.values(TB(b)).some(x=>x&&Object.keys(x).length))return '';
  const pc=(m,a)=>a?`${m}/${a} <span style="opacity:.7">${Math.round(100*m/a)}%</span>`:'0/0';
  const cols=[['PTS',c=>c.pts],['FG',c=>pc(c.fgm,c.fga)],...(mode==='full'?[['3PT',c=>pc(c.tpm,c.tpa)]]:[]),['FT',c=>pc(c.ftm,c.fta)],['REB',c=>c.reb],...(mode==='full'?[['AST',c=>c.ast]]:[]),['STL',c=>c.stl],['BLK',c=>c.blk],...(mode==='full'?[['TO',c=>c.to]]:[]),['FOULS',c=>c.pf]];
  const row=(lab,c,bold)=>`<tr style="${bold?'font-weight:900;border-top:2px solid var(--line)':''}"><td style="text-align:left;font-weight:800;white-space:nowrap">${lab}</td>${cols.map(([,f])=>`<td>${f(c)}</td>`).join('')}</tr>`;
  const gHas=Object.keys(TB(b).G||{}).length;
  return `<div class="scroll" style="margin:4px 0 10px"><table class="rot" style="width:100%"><tr><th style="text-align:left">${tallySide==='opp'?'Them':'Team'}</th>${cols.map(([h])=>`<th>${h}</th>`).join('')}</tr>${Q.filter(([q])=>q!=='G'||gHas).map(([q,c])=>row(q==='G'?'Whole game':q,c)).join('')}${row('Game',G0,true)}</table></div>`}

function tallyPanel(k,b,R0){const mode=tallyMode(k),K=TALLY_KEYS[mode],nq=nQ(k);
  if(!b._dr){b._dr=1;try{const d=JSON.parse(localStorage.getItem(tlKey(k))||'null');if(d&&d.at>(b.at||0)){Object.assign(b,{tally:d.tally,oppTally:d.oppTally,oppRoster:d.oppRoster,play:d.play||b.play,qthem:d.qthem||b.qthem});(d.dnp||[]).forEach(n=>{b.stats[n]=Object.assign(b.stats[n]||{},{dnp:true})});b._restored=1}}catch(e){}}
  if(tallyQ>nq)tallyQ=1;const opp=tallySide==='opp';const play=tallyPlay(k,b,R0);
  const g0=G(k)[boxSel]||{};const oppNm=oppShort(g0)||'Opponent';
  const dnp=n=>!!(b.stats[n]||{}).dnp;const R=opp?(b.oppRoster||[]):R0.filter(p=>!dnp(p.n));const gone=opp?[]:R0.filter(p=>dnp(p.n));
  const qk=tqKey(tallyQ);const sits=p=>!opp&&tallyQ&&(play[p.n]||[])[tallyQ-1]==='';
  const R2=opp?R:[...R.filter(p=>!sits(p)),...R.filter(sits)];
  const chip=(on,attr,l,dark)=>`<button class="chip" ${attr} style="cursor:pointer;border:1px solid var(--line);font-size:15px;padding:6px 14px;${on?(dark?'background:#111;color:#fff;':'background:var(--gold);color:#111;')+'font-weight:900':''}">${l}</button>`;
  const cell=n=>((TB(b)[qk]||{})[n])||'';
  const qBtns=p=>`<span style="display:inline-flex;gap:3px;margin-left:auto">${(play[p.n]||[]).map((c,q)=>`<button class="btn ghost sm" data-tpl="${esc(p.n)}" data-q="${q}" title="Q${q+1}: ${playLab[c]} — tap to change" style="min-width:40px;padding:3px 6px;font-size:12px;${c==='X'?'background:#111;color:#fff;border-color:#111':c?'background:linear-gradient(90deg,'+(c==='I'?'transparent 50%,#111 50%':'#111 50%,transparent 50%')+');color:'+(c==='I'?'#111':'#fff'):'opacity:.55;background:repeating-linear-gradient(135deg,transparent 0 4px,rgba(127,127,127,.35) 4px 6px)'}">Q${q+1}</button>`).join('')}</span>`;
  return `<div id="tlPanel" style="border:2px solid var(--gold);border-radius:12px;padding:10px 12px;margin-top:12px">${b._restored?'<p class="small" style="margin:0 0 6px;font-weight:700">Picked up your unsaved marks from this device — press Save result to keep them for both coaches.</p>':''}<h2 style="margin-top:0">Film tally <span class="r">pause the film, tap what happened · ${mode==='full'?'5/6: every stat':'just the stats that matter at this age'}</span></h2>
   <div class="small" style="margin:-4px 0 8px">${K.map(([c,l,d])=>`<b>${esc(c)}</b> ${esc(d.toLowerCase())}`).join(' · ')} · <span style="opacity:.75">a typed 0 counts as a miss</span></div>
   <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">${chip(!opp,'data-tside="us"',esc(T().short),1)}${chip(opp,'data-tside="opp"',esc(oppNm),1)}<span class="small" style="margin-left:4px">${opp?'their players — doesn’t touch our stats':''}</span>
    <span style="flex:1"></span><button class="btn ghost sm" id="tlPrint">🖨 Print tally sheet</button></div>
   <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">${Array.from({length:nq},(_,i)=>chip(tallyQ===i+1,`data-tq="${i+1}"`,'Q'+(i+1))).join('')}${chip(tallyQ===0,'data-tq="0"','Whole game')}
    <span class="small">${tallyQ===0?(opp?'for when you only track who scored':'marks that don’t belong to one quarter'):''}</span></div>
   ${opp?'':tallyScore(b,k)}
   <div id="tlTeam">${tallyTeam(b,k)}</div>
   ${opp?`<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><input id="tlONum" inputmode="numeric" placeholder="#" style="width:70px"><input id="tlOName" placeholder="Name or description (optional)" style="flex:1;min-width:150px"><button class="btn sm" id="tlOAdd">Add ${esc(oppNm)} player</button></div>${R.length?'':'<p class="small">Add their players by jersey number (or name) as they show up on film. To just track who scored, pick <b>Whole game</b> and tap Make / 3 ✓ / FT ✓.</p>'}`:''}
   ${R2.map(p=>{const sit=sits(p);const pc=!opp&&tallyQ?(play[p.n]||[])[tallyQ-1]:'X';return `<div class="tlRow" data-tp="${esc(p.n)}" style="border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin-bottom:8px;${sit?'background:repeating-linear-gradient(135deg,transparent 0 10px,rgba(127,127,127,.12) 10px 14px);opacity:.7':''}">
     <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="min-width:140px">${esc(p.num)} ${esc(p.n)}</b>${sit?`<span class="small">sits Q${tallyQ}</span>`:pc==='O'?'<span class="small">out at 4:00</span>':pc==='I'?'<span class="small">in at 4:00</span>':''}
      ${opp?`<button class="btn ghost sm" data-tdel="${esc(p.n)}" title="Remove this player" style="margin-left:auto">✕</button>`:`${qBtns(p)}<button class="btn ghost sm" data-tdnp="${esc(p.n)}" title="Didn't play this game">DNP</button>`}</div>
     <div style="display:flex;gap:8px;align-items:center;margin-top:6px"><input class="tlIn" data-tp="${esc(p.n)}" value="${esc(cell(p.n))}" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="${tallyQ?'Q'+tallyQ:'Whole game'} tally for ${esc(p.n)}" placeholder="${tallyQ?'Q'+tallyQ:'Game'}: e.g. ${opp?'XX3+':'OORRS'}" style="flex:1;min-width:120px;font-family:ui-monospace,Menlo,monospace;font-size:17px;letter-spacing:.12em;text-transform:uppercase">
      <button class="btn ghost sm" data-tu="${esc(p.n)}" title="Undo last mark">⌫</button></div>
     <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">${K.map(([c,l])=>`<button class="btn ghost sm" data-ta="${esc(c)}" data-tp="${esc(p.n)}" style="min-width:52px">${esc(l)}</button>`).join('')}</div>
     <div class="small tlTot" data-tp="${esc(p.n)}" style="margin-top:5px">${tallyHas(b,p.n)?'Game: '+esc(tallyLine(tallyTotals(b,p.n,nq),mode)):'No marks yet'}</div></div>`}).join('')}
   ${gone.length?`<div class="small" style="margin:2px 0 8px">Didn’t play (left off the tally and the printed sheet): ${gone.map(p=>`<button class="btn ghost sm" data-tback="${esc(p.n)}">${esc(p.n)} ↺</button>`).join(' ')}</div>`:''}
   ${opp?'<p class="small" style="margin:4px 0 0">Saved with this game for scouting. Press <b>Save result</b> when you finish.</p>':`<p class="small" style="margin:4px 0 0">Tap a player’s Q buttons to set who played: dark = played, striped = sat, half = in or out at 4:00 (that’s what shades the printed sheet). Points, rebounds, steals${mode==='full'?', assists':''} and fouls below fill in from the tally. Press <b>Save result</b> when you finish.</p>`}</div>`}

function tallyWire(k,b,R0,tot){const mode=tallyMode(k),nq=nQ(k);const box=$('tlPanel');if(!box)return;const qk=tqKey(tallyQ);
  const redraw=()=>{tallyDraft(k,b);box.outerHTML=tallyPanel(k,b,R0);tallyWire(k,b,R0,tot)};
  const team=()=>{const tt=$('tlTeam');if(tt)tt.innerHTML=tallyTeam(b,k)};
  const line=n=>{const tl=box.querySelector(`.tlTot[data-tp="${CSS.escape(n)}"]`);if(tl)tl.textContent=tallyHas(b,n)?'Game: '+tallyLine(tallyTotals(b,n,nq),mode):'No marks yet'};
  const setBox=(n,f,v)=>{const el=$('seBody').querySelector(`input[data-f="${f}"][data-p="${CSS.escape(n)}"]`);if(el){if(f==='dnp')el.checked=!!v;else el.value=v==null?'':v}};
  const apply=n=>{line(n);team();if(tallySide==='opp')return;const r=b.stats[n]=b.stats[n]||{};
    if(!tallyHas(b,n)){if(r.src==='tally'){['pts','reb','ast','stl','pf','fgm','fga','tpm','tpa','ftm','fta','blk','to'].forEach(f=>delete r[f]);delete r.src}}
    else{const c=tallyTotals(b,n,nq);Object.assign(r,{pts:c.pts,reb:c.reb,stl:c.stl,pf:c.pf,fgm:c.fgm,fga:c.fga,ftm:c.ftm,fta:c.fta,blk:c.blk,src:'tally'});if(mode==='full')Object.assign(r,{ast:c.ast,to:c.to,tpm:c.tpm,tpa:c.tpa})}
    ['pts','reb','ast','stl','pf'].forEach(f=>setBox(n,f,r[f]));tot()};
  const set=(n,v)=>{const Q=TB(b)[qk]=TB(b)[qk]||{};v=tallyClean(v,mode);if(v)Q[n]=v;else delete Q[n];tallyDraft(k,b);const inp=box.querySelector(`.tlIn[data-tp="${CSS.escape(n)}"]`);if(inp&&inp.value!==v)inp.value=v;apply(n)};
  box.querySelectorAll('.tlIn').forEach(el=>el.oninput=()=>{const pos=el.selectionStart;set(el.dataset.tp,el.value);try{el.setSelectionRange(pos,pos)}catch(e){}});
  box.querySelectorAll('[data-ta]').forEach(bt=>bt.onclick=()=>{const n=bt.dataset.tp;set(n,((TB(b)[qk]||{})[n]||'')+bt.dataset.ta);bt.animate&&bt.animate([{transform:'scale(.9)'},{transform:'scale(1)'}],{duration:140})});
  box.querySelectorAll('[data-tu]').forEach(bt=>bt.onclick=()=>{const n=bt.dataset.tu;set(n,((TB(b)[qk]||{})[n]||'').slice(0,-1))});
  box.querySelectorAll('[data-tq]').forEach(bt=>bt.onclick=()=>{tallyQ=+bt.dataset.tq;redraw()});
  box.querySelectorAll('[data-tside]').forEach(bt=>bt.onclick=()=>{tallySide=bt.dataset.tside;redraw()});
  box.querySelectorAll('[data-tpl]').forEach(bt=>bt.onclick=()=>{const n=bt.dataset.tpl,q=+bt.dataset.q;const L=b.play[n];const order=q===nq-1?['X','','O','I']:['X',''];L[q]=order[(order.indexOf(L[q])+1)%order.length];redraw()});
  box.querySelectorAll('[data-tdnp]').forEach(bt=>bt.onclick=()=>{const n=bt.dataset.tdnp;if(tallyHas(b,n)&&!confirm(n+' has marks on the tally. Mark as did not play anyway? (The marks stay saved.)'))return;b.stats[n]=Object.assign(b.stats[n]||{},{dnp:true});setBox(n,'dnp',true);tot();redraw()});
  box.querySelectorAll('[data-tback]').forEach(bt=>bt.onclick=()=>{const n=bt.dataset.tback;b.stats[n]=Object.assign(b.stats[n]||{},{dnp:false});setBox(n,'dnp',false);tot();redraw()});
  box.querySelectorAll('.tlQT').forEach(el=>el.onchange=()=>{b.qthem=b.qthem||[];b.qthem[+el.dataset.q]=el.value===''?'':+el.value;redraw()});
  const add=$('tlOAdd');if(add)add.onclick=()=>{const num=($('tlONum').value||'').trim().replace(/^#/,''),nm=($('tlOName').value||'').trim();if(!num&&!nm)return;const n=((num?'#'+num:'')+(nm?' '+nm:'')).trim();b.oppRoster=b.oppRoster||[];if(!b.oppRoster.some(x=>x.n===n))b.oppRoster.push({num:'',k:+num||999,n});b.oppRoster.sort((a,c)=>(a.k||999)-(c.k||999));redraw()};
  box.querySelectorAll('[data-tdel]').forEach(bt=>bt.onclick=()=>{const n=bt.dataset.tdel;if(tallyHas(b,n)&&!confirm('Remove '+n+' and their marks?'))return;b.oppRoster=(b.oppRoster||[]).filter(x=>x.n!==n);Object.values(b.oppTally||{}).forEach(Q=>{if(Q)delete Q[n]});redraw()});
  $('tlPrint').onclick=()=>tallyPrint(k,b,R0);
  if(tallySide==='us')R0.forEach(p=>{if(tallyHas(b,p.n))apply(p.n)})}

/* ---- printable sheet: sitting quarters shaded, DNP left off, quarter score lines, their scoring box ---- */
async function tallyPrint(k,b,R0){const t=T(),mode=tallyMode(k),K=TALLY_KEYS[mode],nq=nQ(k);const g=G(k)[boxSel]||{};const play=tallyPlay(k,b,R0);
  const R=R0.filter(p=>!(b.stats[p.n]||{}).dnp);const opp=oppShort(g)||'Opponent';
  const title=`${t.short} tally ${g.date||''} ${g.ha==='HOME'?'vs':'@'} ${opp}`.trim();
  const cols=mode==='full'?['PTS','FG','3PT','FT','REB','AST','STL','BLK','TO','PF']:['PTS','FG','FT','REB','STL','BLK','PF'];
  const hatch=w=>`<svg class="hz" style="${w==='L'?'left:0;width:50%':w==='R'?'right:0;width:50%':'left:0;width:100%'}" preserveAspectRatio="none" viewBox="0 0 100 100"><defs><pattern id="h${w}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="#9a9a9a" stroke-width="2.2"/></pattern></defs><rect width="100" height="100" fill="url(#h${w})"/></svg>`;
  const qcell=(p,q)=>{const c=(play[p.n]||[])[q];return `<td class="q">${c===''?hatch('F'):c==='O'?hatch('R')+'<span class="lab" style="right:3px">out 4:00</span>':c==='I'?hatch('L')+'<span class="lab" style="left:3px">in 4:00</span>':''}</td>`};
  const rowH=Math.max(40,Math.min(84,Math.floor(520/(R.length+1))));
  const html=`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:letter landscape;margin:.35in}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;margin:0;color:#111}
   h1{font-size:20px;margin:0}.sub{font-size:12px;margin:2px 0 6px}.key{font-size:11.5px;border:1.5px solid #111;border-radius:6px;padding:4px 8px;margin-bottom:6px}.key b{font-size:13px}
   table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1.5px solid #111;font-size:11px}th{background:#eee;padding:3px;font-size:${mode==='full'?9.5:11}px}td{height:${rowH}px;vertical-align:top;position:relative}
   td.nm{font-weight:800;font-size:13px;padding:4px;vertical-align:middle}td.tt{background:#f6f6f6}col.q{width:${mode==='full'?13:14}%}
   .hz{position:absolute;top:0;height:100%}.lab{position:absolute;bottom:2px;font-size:9px;font-weight:700;background:#fff;padding:0 2px}
   td.sc{font-size:10px;vertical-align:bottom;padding:2px 4px;line-height:1.7}.opp{margin-top:8px;border:1.5px solid #111;border-radius:6px;padding:4px 8px}
   .opp h2{font-size:12px;margin:0 0 2px}.og{display:grid;grid-template-columns:repeat(4,1fr);gap:2px 14px}.og div{border-bottom:1px solid #999;height:22px;font-size:11px;padding-top:6px}</style></head><body>
   <h1>${esc(t.short)} film tally · ${esc(g.date||'')} ${g.ha==='HOME'?'vs':'@'} ${esc(opp)}</h1><div class="sub">${esc(divOf(k))} · pause the film each play, mark it in that player's quarter box · shaded = sitting · final ____ – ____</div>
   <div class="key">${K.map(([c,,d])=>`<b>${esc(c)}</b> ${esc(d)}`).join(' &nbsp;·&nbsp; ')}</div>
   <table><colgroup><col style="width:3.5%"><col style="width:${mode==='full'?13:15}%">${Array.from({length:nq},()=>'<col class="q">').join('')}${cols.map(()=>'<col>').join('')}</colgroup>
   <tr><th>#</th><th style="text-align:left">Player</th>${Array.from({length:nq},(_,i)=>`<th>Q${i+1}</th>`).join('')}${cols.map(c=>`<th>${c}</th>`).join('')}</tr>
   ${R.map(p=>`<tr><td class="nm" style="text-align:center">${esc(p.num)}</td><td class="nm">${esc(p.n)}</td>${Array.from({length:nq},(_,q)=>qcell(p,q)).join('')}${cols.map(()=>'<td class="tt"></td>').join('')}</tr>`).join('')}
   <tr><td></td><td class="nm">Team<div style="font-size:9px;font-weight:400">us – ${esc(opp)}</div></td>${Array.from({length:nq},()=>'<td class="sc">Qtr ____ – ____<br>Total ____ – ____</td>').join('')}${cols.map(()=>'<td class="tt"></td>').join('')}</tr></table>
   <div class="opp"><h2>${esc(opp)} scoring — jersey # (or name), then each basket as it happens (2, 3, 1)</h2><div class="og">${'<div>#</div>'.repeat(12)}</div></div>
   <script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`;
  const name=title.replace(/[^A-Za-z0-9 ._-]+/g,'').replace(/\s+/g,'_')+'.html';
  if(typeof dl!=='undefined'&&dl){try{await dl.save({filename:name,data:new Blob([html],{type:'text/html'})});return}catch(e){}}
  const w=window.open('','_blank');if(w){w.document.write(html);w.document.close()}}
