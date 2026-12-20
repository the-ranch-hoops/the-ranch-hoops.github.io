/* ---------- Film tally: quarter by quarter, player by player, in the coach's own shorthand ----------
   X = made shot · O (or 0) = missed shot · R = rebound · S = steal · B = block · F = foul · + = made free throw · - = missed free throw
   5/6 adds: A = assist · T = turnover · 3 = made three · M = missed three
   Lives in box/{id}.tally = {Q1:{player:'OORRS'},...}. Totals feed the box score and Season stats. */
const TALLY_KEYS={
  lite:[['X','Make','Made shot (2)'],['O','Miss','Missed shot'],['R','Reb','Rebound'],['S','Stl','Steal'],['B','Blk','Block'],['+','FT ✓','Made free throw'],['-','FT ✗','Missed free throw'],['F','Foul','Foul']],
  full:[['X','Make','Made 2'],['O','Miss','Missed 2'],['3','3 ✓','Made three'],['M','3 ✗','Missed three'],['+','FT ✓','Made free throw'],['-','FT ✗','Missed free throw'],['R','Reb','Rebound'],['A','Ast','Assist'],['S','Stl','Steal'],['B','Blk','Block'],['T','TO','Turnover'],['F','Foul','Foul']]};
const tallyMode=k=>divOf(k)==='5/6'?'full':'lite';
function tallyClean(s,mode){const ok=mode==='full'?/[XOR SBF+\-AT3M]/:/[XORSBF+\-]/;return String(s||'').toUpperCase().replace(/0/g,'O').split('').filter(c=>c!==' '&&ok.test(c)).join('')}
function tallyCount(s){const c={fgm:0,fga:0,tpm:0,tpa:0,ftm:0,fta:0,reb:0,ast:0,stl:0,blk:0,to:0,pf:0};
  for(const ch of String(s||'')){if(ch==='X'){c.fgm++;c.fga++}else if(ch==='O'){c.fga++}else if(ch==='3'){c.fgm++;c.fga++;c.tpm++;c.tpa++}else if(ch==='M'){c.fga++;c.tpa++}
    else if(ch==='+'){c.ftm++;c.fta++}else if(ch==='-'){c.fta++}else if(ch==='R')c.reb++;else if(ch==='A')c.ast++;else if(ch==='S')c.stl++;else if(ch==='B')c.blk++;else if(ch==='T')c.to++;else if(ch==='F')c.pf++}
  c.pts=(c.fgm-c.tpm)*2+c.tpm*3+c.ftm;return c}
function tallyTotals(b,name,nq){const t=tallyCount('');for(let q=1;q<=nq;q++){const c=tallyCount(((TB(b)||{})['Q'+q]||{})[name]);Object.keys(t).forEach(f=>t[f]+=c[f])}return t}
const tallyHas=(b,name)=>Object.values(TB(b)||{}).some(Q=>(Q||{})[name]);
const tallyLine=(c,mode)=>[`${c.pts} pts`,`FG ${c.fgm}/${c.fga}`,mode==='full'&&c.tpa?`3PT ${c.tpm}/${c.tpa}`:'',c.fta?`FT ${c.ftm}/${c.fta}`:'',`${c.reb} reb`,mode==='full'?`${c.ast} ast`:'',`${c.stl} stl`,c.blk?`${c.blk} blk`:'',mode==='full'&&c.to?`${c.to} TO`:'',c.pf?`${c.pf} foul${c.pf>1?'s':''}`:''].filter(Boolean).join(' · ');
let tallyQ=1,tallySide='us';
const TB=b=>tallySide==='opp'?(b.oppTally=b.oppTally||{}):(b.tally=b.tally||{});
function tallyTeam(b,k){const mode=tallyMode(k),nq=nQ(k);const Q=[];const add=(a,c)=>Object.keys(a).forEach(f=>a[f]+=c[f]);
  const G0=tallyCount('');for(let q=1;q<=nq;q++){const t=tallyCount('');Object.values((TB(b)||{})['Q'+q]||{}).forEach(v=>add(t,tallyCount(v)));Q.push(t);add(G0,t)}
  if(!Object.values(TB(b)||{}).some(x=>x&&Object.keys(x).length))return '';
  const pc=(m,a)=>a?`${m}/${a} <span style="opacity:.7">${Math.round(100*m/a)}%</span>`:'0/0';
  const cols=[['PTS',c=>c.pts],['FG',c=>pc(c.fgm,c.fga)],...(mode==='full'?[['3PT',c=>pc(c.tpm,c.tpa)]]:[]),['FT',c=>pc(c.ftm,c.fta)],['REB',c=>c.reb],...(mode==='full'?[['AST',c=>c.ast]]:[]),['STL',c=>c.stl],['BLK',c=>c.blk],...(mode==='full'?[['TO',c=>c.to]]:[]),['FOULS',c=>c.pf]];
  const row=(lab,c,bold)=>`<tr style="${bold?'font-weight:900;border-top:2px solid var(--line)':''}"><td style="text-align:left;font-weight:800">${lab}</td>${cols.map(([,f])=>`<td>${f(c)}</td>`).join('')}</tr>`;
  return `<div class="scroll" style="margin:4px 0 10px"><table class="rot" style="width:100%"><tr><th style="text-align:left">Team</th>${cols.map(([h])=>`<th>${h}</th>`).join('')}</tr>${Q.map((c,i)=>row('Q'+(i+1),c)).join('')}${row('Game',G0,true)}</table></div>`}

const tlKey=k=>'tl.draft.'+boxId(k,G(k)[boxSel]||{});
function tallyDraft(k,b){try{localStorage.setItem(tlKey(k),JSON.stringify({at:Date.now(),tally:b.tally||{},oppTally:b.oppTally||{},oppRoster:b.oppRoster||[]}))}catch(e){}}
function tallyPanel(k,b,R0){const mode=tallyMode(k),K=TALLY_KEYS[mode],nq=nQ(k);
  if(!b._dr){b._dr=1;try{const d=JSON.parse(localStorage.getItem(tlKey(k))||'null');if(d&&d.at>(b.at||0)){b.tally=d.tally;b.oppTally=d.oppTally;b.oppRoster=d.oppRoster;b._restored=1}}catch(e){}}if(tallyQ>nq)tallyQ=1;const opp=tallySide==='opp';
  const g0=G(k)[boxSel]||{};const oppNm=oppShort(g0)||'Opponent';const R=opp?(b.oppRoster||[]):R0;
  const side=(v,l)=>`<button class="chip" data-tside="${v}" style="cursor:pointer;border:1px solid var(--line);font-size:15px;padding:6px 14px;${tallySide===v?'background:#111;color:#fff;font-weight:900':''}">${esc(l)}</button>`;
  const cell=(n)=>((TB(b)['Q'+tallyQ]||{})[n])||'';
  return `<div id="tlPanel" style="border:2px solid var(--gold);border-radius:12px;padding:10px 12px;margin-top:12px">${b._restored?'<p class="small" style="margin:0 0 6px;font-weight:700">Picked up your unsaved marks from this device — press Save result to keep them for both coaches.</p>':''}<h2 style="margin-top:0">Film tally <span class="r">pause the film, tap what happened · ${mode==='full'?'5/6: every stat':'just the stats that matter at this age'}</span></h2>
   <div class="small" style="margin:-4px 0 8px">${K.map(([c,l,d])=>`<b>${esc(c)}</b> ${esc(d.toLowerCase())}`).join(' · ')} · <span style="opacity:.75">a typed 0 counts as a miss</span></div>
   <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">${side('us',T().short)}${side('opp',oppNm)}<span class="small" style="margin-left:4px">${opp?'scouting their players — doesn’t touch our stats':''}</span></div>
   <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">${Array.from({length:nq},(_,i)=>`<button class="chip" data-tq="${i+1}" style="cursor:pointer;border:1px solid var(--line);font-size:15px;padding:6px 14px;${tallyQ===i+1?'background:var(--gold);color:#111;font-weight:900':''}">Q${i+1}</button>`).join('')}
    <span style="flex:1"></span><button class="btn ghost sm" id="tlPrint">Print a blank tally sheet</button></div>
   <div id="tlTeam">${tallyTeam(b,k)}</div>
   ${opp?`<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><input id="tlONum" inputmode="numeric" placeholder="#" style="width:70px"><input id="tlOName" placeholder="Name or description (optional)" style="flex:1;min-width:150px"><button class="btn sm" id="tlOAdd">Add ${esc(oppNm)} player</button></div>${R.length?'':'<p class="small">Add their players by jersey number as they show up on film.</p>'}`:''}
   ${R.map(p=>{const tot=tallyTotals(b,p.n,nq);return `<div class="tlRow" data-tp="${esc(p.n)}" style="border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin-bottom:8px">
     <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="min-width:150px">${esc(p.num)} ${esc(p.n)}</b>
      <input class="tlIn" data-tp="${esc(p.n)}" value="${esc(cell(p.n))}" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Q${tallyQ} tally for ${esc(p.n)}" placeholder="Q${tallyQ}: e.g. OORRS" style="flex:1;min-width:140px;font-family:ui-monospace,Menlo,monospace;font-size:17px;letter-spacing:.12em;text-transform:uppercase">
      <button class="btn ghost sm" data-tu="${esc(p.n)}" title="Undo last mark">⌫</button>${opp?`<button class="btn ghost sm" data-tdel="${esc(p.n)}" title="Remove this player">✕</button>`:''}</div>
     <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">${K.map(([c,l])=>`<button class="btn ghost sm" data-ta="${esc(c)}" data-tp="${esc(p.n)}" style="min-width:52px">${esc(l)}</button>`).join('')}</div>
     <div class="small tlTot" data-tp="${esc(p.n)}" style="margin-top:5px">${tallyHas(b,p.n)?'Game: '+esc(tallyLine(tot,mode)):'No marks yet'}</div></div>`}).join('')}
   ${opp?'<p class="small" style="margin:4px 0 0">Saved with this game for scouting. Press <b>Save result</b> when you finish.</p>':`<p class="small" style="margin:4px 0 0">Points, rebounds, steals${mode==='full'?', assists':''} and fouls below fill in from the tally for any player you mark. Press <b>Save result</b> when you finish.</p>`}</div>`}

function tallyWire(k,b,R0,tot){const mode=tallyMode(k),nq=nQ(k);const box=$('tlPanel');if(!box)return;const R=tallySide==='opp'?(b.oppRoster||[]):R0;
  const redraw=()=>{tallyDraft(k,b);box.outerHTML=tallyPanel(k,b,R0);tallyWire(k,b,R0,tot)};
  const apply=n=>{if(tallySide==='opp'){const tl=box.querySelector(`.tlTot[data-tp="${CSS.escape(n)}"]`);if(tl)tl.textContent=tallyHas(b,n)?'Game: '+tallyLine(tallyTotals(b,n,nq),mode):'No marks yet';const tt=$('tlTeam');if(tt)tt.innerHTML=tallyTeam(b,k);return}const r=b.stats[n]=b.stats[n]||{};if(!tallyHas(b,n)){if(r.src==='tally'){['pts','reb','ast','stl','pf','fgm','fga','tpm','tpa','ftm','fta','blk','to'].forEach(f=>delete r[f]);delete r.src}}
      else{const c=tallyTotals(b,n,nq);Object.assign(r,{pts:c.pts,reb:c.reb,stl:c.stl,pf:c.pf,fgm:c.fgm,fga:c.fga,ftm:c.ftm,fta:c.fta,blk:c.blk,src:'tally'});if(mode==='full')Object.assign(r,{ast:c.ast,to:c.to,tpm:c.tpm,tpa:c.tpa});if(r.dnp)r.dnp=false}
    ['pts','reb','ast','stl','pf'].forEach(f=>{const el=$('seBody').querySelector(`input[data-f="${f}"][data-p="${CSS.escape(n)}"]`);if(el)el.value=r[f]==null?'':r[f]});
    const d=$('seBody').querySelector(`input[data-f="dnp"][data-p="${CSS.escape(n)}"]`);if(d)d.checked=!!r.dnp;
    const tl=box.querySelector(`.tlTot[data-tp="${CSS.escape(n)}"]`);if(tl)tl.textContent=tallyHas(b,n)?'Game: '+tallyLine(tallyTotals(b,n,nq),mode):'No marks yet';const tt=$('tlTeam');if(tt)tt.innerHTML=tallyTeam(b,k);tot()};
  const set=(n,v)=>{const Q=TB(b)['Q'+tallyQ]=TB(b)['Q'+tallyQ]||{};v=tallyClean(v,mode);if(v)Q[n]=v;else delete Q[n];tallyDraft(k,b);const inp=box.querySelector(`.tlIn[data-tp="${CSS.escape(n)}"]`);if(inp&&inp.value!==v)inp.value=v;apply(n)};
  box.querySelectorAll('.tlIn').forEach(el=>el.oninput=()=>{const pos=el.selectionStart;set(el.dataset.tp,el.value);try{el.setSelectionRange(pos,pos)}catch(e){}});
  box.querySelectorAll('[data-ta]').forEach(bt=>bt.onclick=()=>{const n=bt.dataset.tp;set(n,(((TB(b)['Q'+tallyQ]||{})[n])||'')+bt.dataset.ta);bt.animate&&bt.animate([{transform:'scale(.9)'},{transform:'scale(1)'}],{duration:140})});
  box.querySelectorAll('[data-tu]').forEach(bt=>bt.onclick=()=>{const n=bt.dataset.tu;set(n,(((TB(b)['Q'+tallyQ]||{})[n])||'').slice(0,-1))});
  box.querySelectorAll('[data-tq]').forEach(bt=>bt.onclick=()=>{tallyQ=+bt.dataset.tq;redraw()});
  box.querySelectorAll('[data-tside]').forEach(bt=>bt.onclick=()=>{tallySide=bt.dataset.tside;redraw()});
  const add=$('tlOAdd');if(add)add.onclick=()=>{const num=($('tlONum').value||'').trim(),nm=($('tlOName').value||'').trim();if(!num&&!nm)return;const n=('#'+num+(nm?' '+nm:'')).replace(/^#\s/,'').trim();b.oppRoster=b.oppRoster||[];if(!b.oppRoster.some(x=>x.n===n))b.oppRoster.push({num:'',k:+num||999,n});b.oppRoster.sort((a,c)=>(a.k||999)-(c.k||999));redraw()};
  box.querySelectorAll('[data-tdel]').forEach(bt=>bt.onclick=()=>{const n=bt.dataset.tdel;const has=tallyHas(b,n);if(has&&!confirm('Remove '+n+' and their marks?'))return;b.oppRoster=(b.oppRoster||[]).filter(x=>x.n!==n);Object.values(b.oppTally||{}).forEach(Q=>{if(Q)delete Q[n]});redraw()});
  $('tlPrint').onclick=()=>tallyPrint(k,R);
  R.forEach(p=>{if(tallyHas(b,p.n))apply(p.n)})}

async function tallyPrint(k,R){const t=T(),mode=tallyMode(k),K=TALLY_KEYS[mode],nq=nQ(k);const g=G(k)[boxSel]||{};
  const title=`${t.short} tally ${g.date||''} ${g.ha==='HOME'?'vs':'@'} ${oppShort(g)||''}`.trim();
  const cols=mode==='full'?['PTS','FG','3PT','FT','REB','AST','STL','BLK','TO','PF']:['PTS','FG','FT','REB','STL','BLK','PF'];
  const html=`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:letter landscape;margin:.35in}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;margin:0;color:#111}
   h1{font-size:20px;margin:0}.sub{font-size:12px;margin:2px 0 6px}.key{font-size:11.5px;border:1.5px solid #111;border-radius:6px;padding:4px 8px;margin-bottom:6px}.key b{font-size:13px}
   table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1.5px solid #111;font-size:11px}th{background:#eee;padding:3px}td{height:${Math.min(84,Math.floor(620/(R.length+1)))}px;vertical-align:top}
   td.nm{font-weight:800;font-size:13px;padding:4px;vertical-align:middle}td.tt{background:#f6f6f6}col.q{width:${mode==='full'?13:14}%}th{font-size:${mode==='full'?9.5:11}px}</style></head><body>
   <h1>${esc(t.short)} film tally · ${esc(g.date||'')} ${g.ha==='HOME'?'vs':'@'} ${esc(oppShort(g)||'')}</h1><div class="sub">${esc(divOf(k))} · pause the film each play, mark it in that player's quarter box · final ____ – ____</div>
   <div class="key">${K.map(([c,,d])=>`<b>${esc(c)}</b> ${esc(d)}`).join(' &nbsp;·&nbsp; ')}</div>
   <table><colgroup><col style="width:3.5%"><col style="width:${mode==='full'?13:15}%">${Array.from({length:nq},()=>'<col class="q">').join('')}${cols.map(()=>'<col>').join('')}</colgroup>
   <tr><th>#</th><th style="text-align:left">Player</th>${Array.from({length:nq},(_,i)=>`<th>Q${i+1}</th>`).join('')}${cols.map(c=>`<th>${c}</th>`).join('')}</tr>
   ${R.map(p=>`<tr><td class="nm" style="text-align:center">${esc(p.num)}</td><td class="nm">${esc(p.n)}</td>${Array.from({length:nq},()=>'<td></td>').join('')}${cols.map(()=>'<td class="tt"></td>').join('')}</tr>`).join('')}
   <tr><td></td><td class="nm">Team</td>${Array.from({length:nq},()=>'<td></td>').join('')}${cols.map(()=>'<td class="tt"></td>').join('')}</tr></table>
   <script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`;
  const name=title.replace(/[^A-Za-z0-9 ._-]+/g,'').replace(/\s+/g,'_')+'.html';
  if(typeof dl!=='undefined'&&dl){try{await dl.save({filename:name,data:new Blob([html],{type:'text/html'})});return}catch(e){}}
  const w=window.open('','_blank');if(w){w.document.write(html);w.document.close()}}
