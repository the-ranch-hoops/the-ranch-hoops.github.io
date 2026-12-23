/* ---------- Phone layout: slim pinned team bar, folding setup sections, schedule as cards ---------- */
(()=>{const st=document.createElement('style');st.textContent=`
/* every team logo gets an outline: white in dark mode, a thin dark one in light mode */
img[src^="data:image/png"]:not(.noline),img[src^="data:image/svg"]:not(.noline),img[src$="logo.png"]:not(.noline),img[src*="/logos/"],img[src*="sportngin"],.tab img{filter:drop-shadow(0 0 .6px rgba(0,0,0,.55)) drop-shadow(0 0 .6px rgba(0,0,0,.35))}
@media (prefers-color-scheme:dark){img[src^="data:image/png"]:not(.noline),img[src^="data:image/svg"]:not(.noline),img[src$="logo.png"]:not(.noline),img[src*="/logos/"],img[src*="sportngin"],.tab img{filter:drop-shadow(0 0 1px #fff) drop-shadow(0 0 1px #fff) drop-shadow(0 0 .5px #fff)}}
@media (max-width:760px){
  body:before{display:none!important}html{background:#111}
  .top{position:static!important;padding-bottom:calc(6px + env(safe-area-inset-top,0px))!important;border-bottom:0!important}
  #teamTabs.teams{position:sticky;top:0;z-index:95;display:flex;flex-wrap:nowrap;justify-content:space-between;gap:6px;padding:8px 10px;padding-top:calc(4px + env(safe-area-inset-top,0px));margin-top:calc(-1 * env(safe-area-inset-top,0px));background:#111;border-bottom:1px solid #000;box-shadow:0 4px 12px rgba(0,0,0,.25)}
  #teamTabs .tab{flex:1 1 0;min-width:0;justify-content:center;padding:6px 6px;gap:6px;font-size:17px;background:#1d1f23;border-color:#333;color:#ecebe6}
  #teamTabs .tab.on{flex:0 0 auto;padding:6px 12px;background:#26282d;border-color:var(--tc1)}
  #teamTabs .tab img{height:32px;width:36px;flex:none}
  #teamTabs .tab .tn{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #teamTabs .tab:not(.on) .tn{display:none}
  #teamTabs .tab .small{font-size:14px;font-weight:800;opacity:.8}
  .panel[data-fold]>h2{cursor:pointer;display:flex;align-items:center;gap:8px}
  .panel[data-fold]>h2::after{content:'▾';margin-left:auto;opacity:.6;font-size:14px;order:9}
  .panel[data-fold].fo>h2::after{content:'▴'}
  .panel[data-fold]:not(.fo)>:not(h2){display:none!important}
  .panel[data-fold]:not(.fo)>h2{margin-bottom:0}
  table.rot.mcard,table.rot.mcard tbody{display:block}table.rot.mcard tr:first-child{display:none}
  table.rot.mcard tr{display:grid;grid-template-columns:1fr 1fr;gap:6px 8px;padding:10px 0;border-bottom:1px solid var(--line)}
  table.rot.mcard td{border:0!important;padding:0!important;text-align:left;min-width:0}
  table.rot.mcard td input,table.rot.mcard td select{width:100%!important;box-sizing:border-box}
  table.rot.mcard td::before{display:block;font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;opacity:.6;margin-bottom:2px}
  table.rot.mcard td:nth-child(1)::before{content:'Date'}table.rot.mcard td:nth-child(2)::before{content:'Time'}
  table.rot.mcard td:nth-child(3){grid-column:1/-1}table.rot.mcard td:nth-child(3)::before{content:'Opponent'}
  table.rot.mcard td:nth-child(4)::before{content:'Home / away'}table.rot.mcard td:nth-child(5)::before{content:'Gym'}
  table.rot.mcard td:nth-child(6)::before{content:'Court'}table.rot.mcard td:nth-child(7)::before{content:'Status'}
  table.rot.mcard td:nth-child(8){grid-column:1/-1}table.rot.mcard td:nth-child(8)::before{content:'Note for parents'}
  table.rot.mcard td:nth-child(9){grid-column:1/-1;text-align:right}
}`;document.head.appendChild(st)})();
// Setup sections that rarely change start folded on phones; tap the heading to open. Remembered on this device.
const FOLDS=[['tinfo',/^Team info for parents/i],['tapp',/team app\s*$/i],['divg',/^Division games/i],['gym',/^(Gym|Practice) time/i],['tev',/^Team events/i],['coaches',/^Coach(es)? (listing|info)/i]];
function hubFold(){if(!matchMedia('(max-width:760px)').matches)return;
  document.querySelectorAll('section[id^="v-"] .panel>h2').forEach(h=>{const p=h.parentNode;if(p.dataset.fold)return;const t=(h.firstChild&&h.firstChild.textContent||h.textContent).trim();
    const f=FOLDS.find(([,re])=>re.test(t));if(!f)return;p.dataset.fold=f[0];p.classList.toggle('fo',localStorage.getItem('fold.'+f[0])==='1')})}
document.addEventListener('click',e=>{const h=e.target.closest('.panel[data-fold]>h2');if(!h||e.target.closest('button,a,input,select,label')||!matchMedia('(max-width:760px)').matches)return;
  const p=h.parentNode;const o=!p.classList.contains('fo');p.classList.toggle('fo',o);localStorage.setItem('fold.'+p.dataset.fold,o?'1':'0')});
new MutationObserver(()=>{clearTimeout(window.__hf);window.__hf=setTimeout(hubFold,30)}).observe(document.documentElement,{childList:true,subtree:true});

