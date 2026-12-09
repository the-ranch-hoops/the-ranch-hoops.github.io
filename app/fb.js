/* MVYB Hoops — shared Firebase setup for the coach app and the team apps.
   Needs app/firebase-config.js (window.FB_CONFIG) and the Firebase compat SDK loaded first. */
(function(){
  const cfgOk=window.FB_CONFIG&&FB_CONFIG.apiKey&&!/PASTE/.test(FB_CONFIG.apiKey);
  window.FB={ready:false,cfgOk,app:null,auth:null,fs:null,db:null,msg:null};
  if(!cfgOk||!window.firebase)return;
  FB.app=firebase.initializeApp(FB_CONFIG);
  FB.auth=firebase.auth();
  FB.fs=firebase.firestore();
  try{FB.fs.enablePersistence({synchronizeTabs:true}).catch(()=>{})}catch(e){}
  try{if(firebase.messaging&&firebase.messaging.isSupported&&firebase.messaging.isSupported())FB.msg=firebase.messaging()}catch(e){}

  // Firestore can't store arrays inside arrays (our play diagrams and rotations use them),
  // so nested arrays are wrapped as {_a:[...]} on the way in and unwrapped on the way out.
  function enc(v,inArr){
    if(Array.isArray(v)){const a=v.map(x=>enc(x,true));return inArr?{_a:a}:a}
    if(v&&typeof v==='object'){const o={};for(const k in v){if(v[k]!==undefined)o[k]=enc(v[k],false)}return o}
    return v}
  function dec(v){
    if(Array.isArray(v))return v.map(dec);
    if(v&&typeof v==='object'){if(Array.isArray(v._a)&&Object.keys(v).length===1)return v._a.map(dec);const o={};for(const k in v)o[k]=dec(v[k]);return o}
    return v}
  FB.enc=enc;FB.dec=dec;
  const snapDoc=s=>({id:s.id,exists:s.exists,data:()=>s.exists?dec(s.data()):undefined,metadata:s.metadata});
  const snapQ=q=>({docs:q.docs.map(snapDoc),size:q.size});
  function docRef(r){return{
    id:r.id,
    get:()=>r.get().then(snapDoc),
    set:(v,o)=>r.set(enc(v),o||{}),
    update:v=>r.set(enc(v),{merge:true}),
    delete:()=>r.delete(),
    onSnapshot:(f,e)=>r.onSnapshot({includeMetadataChanges:false},s=>f(snapDoc(s)),e||(()=>{}))}}
  function colRef(r){return{
    doc:id=>docRef(id?r.doc(id):r.doc()),
    get:()=>r.get().then(snapQ),
    add:v=>r.add(enc(v)),
    where:(a,b,c)=>colRef(r.where(a,b,c)),
    orderBy:(a,b)=>colRef(r.orderBy(a,b)),
    limit:n=>colRef(r.limit(n)),
    onSnapshot:(f,e)=>r.onSnapshot(q=>f(snapQ(q)),e||(()=>{}))}}
  FB.db={doc:p=>docRef(FB.fs.doc(p)),collection:p=>colRef(FB.fs.collection(p)),batch:()=>FB.fs.batch(),raw:FB.fs};
  FB.ready=true;

  // ---- sign-in helpers ----
  // Google's sign-in window doesn't come back on iPhone/iPad or in Safari (Apple blocks the cross-site step), so those use email.
  FB.googleOK=!(isIOS()||/^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent));
  let gBusy=false;
  FB.signInGoogle=async()=>{if(gBusy)return;gBusy=true;const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
    try{return await FB.auth.signInWithPopup(p)}
    catch(e){if(e&&(e.code==='auth/cancelled-popup-request'||e.code==='auth/popup-closed-by-user'))return;throw e}
    finally{gBusy=false}};
  FB.signInEmail=(e,p)=>FB.auth.signInWithEmailAndPassword(e.trim(),p);
  FB.signUpEmail=async(e,p,name)=>{const c=await FB.auth.createUserWithEmailAndPassword(e.trim(),p);if(name)await c.user.updateProfile({displayName:name});try{await c.user.sendEmailVerification()}catch(x){}return c};
  FB.reset=e=>FB.auth.sendPasswordResetEmail(e.trim());
  // Coach first-time setup: make a password for this email. If the email already has an account (e.g. from Google), email a set-password link instead.
  FB.coachPassword=async(e,p)=>{e=e.trim();try{const c=await FB.auth.createUserWithEmailAndPassword(e,p);try{await c.user.sendEmailVerification()}catch(x){}return 'created'}
    catch(x){if(x&&x.code==='auth/email-already-in-use'){await FB.auth.sendPasswordResetEmail(e);return 'reset'}throw x}};
  FB.errText=e=>{const c=(e&&e.code)||'';return({
    'auth/invalid-credential':'That email and password don’t match.','auth/wrong-password':'That email and password don’t match.','auth/user-not-found':'No account with that email yet — tap “Create account”.',
    'auth/email-already-in-use':'That email already has an account — sign in instead.','auth/weak-password':'Use at least 6 characters for the password.','auth/invalid-email':'That email doesn’t look right.',
    'auth/popup-closed-by-user':'Sign-in window closed.','auth/cancelled-popup-request':'Google sign-in was already open — try once more.','auth/popup-blocked':'Your browser blocked the sign-in window — use email and password instead.','auth/unauthorized-domain':'Google sign-in isn’t set up for this web address yet — use email and password.',
    'auth/network-request-failed':'No connection — try again.','auth/operation-not-allowed':'Email sign-up isn’t turned on yet — the coaches are fixing it. Try Continue with Google for now.','auth/admin-restricted-operation':'Email sign-up isn’t turned on yet — the coaches are fixing it. Try Continue with Google for now.','permission-denied':'This account doesn’t have access.','auth/too-many-requests':'Too many tries — wait a minute and try again.'
  })[c]||((e&&e.message)||'Something went wrong.').replace(/^Firebase: /,'')};

  // ---- push notifications ----
  FB.pushState=()=>{if(!('Notification' in window)||!FB.msg)return 'unsupported';return Notification.permission};
  FB.enablePush=async(team,swReg)=>{
    if(!FB.msg)throw {code:'unsupported'};
    const perm=Notification.permission==='granted'?'granted':await Notification.requestPermission();if(perm!=='granted')throw {code:'denied'};
    const token=await FB.msg.getToken({vapidKey:window.FB_VAPID||undefined,serviceWorkerRegistration:swReg});
    if(!token)throw {code:'no-token'};
    const uid=FB.auth.currentUser.uid;
    await FB.fs.doc(`teams/${team}/tokens/${uid}`).set({tokens:firebase.firestore.FieldValue.arrayUnion(token),at:Date.now()},{merge:true});
    return token};
})();

/* small shared helpers */
// Red number on the home-screen icon. Also saved where the service worker can see it, so pushes add on top of the true count.
function setIconBadge(n){n=Math.max(0,n|0);try{if('setAppBadge' in navigator){n?navigator.setAppBadge(n).catch(()=>{}):navigator.clearAppBadge().catch(()=>{})}}catch(e){}
  try{caches.open('mvyb-badge').then(c=>c.put(new URL('badge-n',location.href).href,new Response(String(n)))).catch(()=>{})}catch(e){}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function isStandalone(){return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true}
function pwToggles(root){(root||document).querySelectorAll('input[type=password]:not([data-pw])').forEach(i=>{i.dataset.pw='1';const w=document.createElement('div');w.style.cssText='position:relative';i.parentNode.insertBefore(w,i);w.appendChild(i);i.style.paddingRight='70px';
  const b=document.createElement('button');b.type='button';b.textContent='Show';b.setAttribute('aria-label','Show password');b.style.cssText='position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:none;font:inherit;font-weight:800;font-size:14px;color:inherit;opacity:.7;padding:8px;cursor:pointer';
  b.onclick=()=>{const sh=i.type==='password';i.type=sh?'text':'password';b.textContent=sh?'Hide':'Show';b.setAttribute('aria-label',sh?'Hide password':'Show password');i.focus()};w.appendChild(b)})}
function isIOS(){return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
