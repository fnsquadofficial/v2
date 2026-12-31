/* Shared leaderboard, kept in Firebase (Firestore) and reached with plain requests, no library.
   Nothing is sent until someone opens the leaderboard or saves a username.
   project and key come from the Firebase console. They are public by design: the rules in firestore.rules decide who can write what.
   Emptying them turns the shared leaderboard off, and it then shows this device's players only. */
const BOARD_CONFIG={project:'fn-squad',key:'AIzaSyBXqXPqtQEcM9BgGsudR1BIcN7wD4TUtAU'};
function makeBoard(cfg,box,host={}){
  const on=!!(cfg.project&&cfg.key),FS=host.fs||'https://firestore.googleapis.com/v1',ID=host.id||'https://identitytoolkit.googleapis.com/v1',TK=host.tk||'https://securetoken.googleapis.com/v1';
  const root=`projects/${cfg.project}/databases/(default)/documents`,row=u=>`${root}/fngp_players/${u}`,nameDoc=n=>`${root}/fngp_names/${n.toLowerCase()}`,KINDS={dry:'ASCENDING',wet:'ASCENDING',laps:'DESCENDING'};
  const fail=(code,m)=>Object.assign(new Error(m||code),{code});
  let tok=null,tokEnd=0;const seen={};
  async function call(url,o={}){const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);let r;
    try{r=await fetch(url,{...o,signal:c.signal,credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin'})}catch{throw fail('offline')}finally{clearTimeout(t)}
    const j=await r.json().catch(()=>null);if(r.ok)return j;throw fail(r.status===404?'missing':r.status===403?'refused':r.status===409?'clash':r.status===429?'busy':'server',j&&j.error&&j.error.message)}
  const post=(u,b,h={})=>call(u,{method:'POST',headers:{'Content-Type':'application/json',...h},body:JSON.stringify(b)});
  // one anonymous sign-in per browser: a random code, no email or password
  async function token(){if(tok&&Date.now()<tokEnd)return tok;const a=box.get('acct',null);
    if(a&&a.r)try{const j=await call(`${TK}/token?key=${cfg.key}`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(a.r)});
      box.set('acct',{u:j.user_id,r:j.refresh_token});tok=j.id_token;tokEnd=Date.now()+(j.expires_in-120)*1e3;return tok}catch(e){if(e.code!=='server')throw e}
    const j=await post(`${ID}/accounts:signUp?key=${cfg.key}`,{returnSecureToken:true});box.set('acct',{u:j.localId,r:j.refreshToken});tok=j.idToken;tokEnd=Date.now()+(j.expiresIn-120)*1e3;return tok}
  const uid=()=>(box.get('acct',null)||{}).u;
  const out=f=>{const d={};for(const k in f){const v=f[k];d[k]='integerValue'in v?+v.integerValue:'doubleValue'in v?v.doubleValue:v.stringValue??v.timestampValue}return d};
  const put=d=>{const f={};for(const k in d)f[k]=typeof d[k]==='string'?{stringValue:d[k]}:k==='laps'?{integerValue:String(d[k])}:{doubleValue:d[k]};return f};
  const read=async p=>{try{const j=await call(`${FS}/${p}?key=${cfg.key}`);return out(j.fields||{})}catch(e){if(e.code==='missing')return null;throw e}};
  const commit=async writes=>post(`${FS}/${root}:commit?key=${cfg.key}`,{writes},{Authorization:'Bearer '+await token()});
  /* Send a name, best laps and lap count. st={name,dry,dryHelp,wet,wetHelp,laps}. Saved times never get worse. */
  async function save(st){if(!on)throw fail('off');await token();const u=uid(),old=await read(row(u)),d={name:st.name,laps:Math.min(st.laps|0,200)};
    for(const k of['dry','wet']){const o=old&&old[k],n=st[k];if(o&&!(n<o)){d[k]=o;d[k+'Help']=old[k+'Help']}else if(n){d[k]=Math.round(n*1e3)/1e3;d[k+'Help']=st[k+'Help']||'some'}}
    if(old)d.laps=Math.max(old.laps,Math.min(st.laps|0,old.laps+Math.floor(Math.max(0,Date.now()-Date.parse(old.at))/80000)));
    const newName=!old||old.name.toLowerCase()!==st.name.toLowerCase();
    if(newName){const t=await read(nameDoc(st.name));if(t&&t.uid!==u)throw fail('taken')}
    const w=()=>{const a=[{update:{name:row(u),fields:put(d)},updateTransforms:[{fieldPath:'at',setToServerValue:'REQUEST_TIME'}]}];
      if(newName){a.push({update:{name:nameDoc(st.name),fields:{uid:{stringValue:u}}},currentDocument:{exists:false}});if(old)a.push({delete:nameDoc(old.name)})}return a};
    try{await commit(w())}catch(e){if(newName&&e.code==='clash')throw fail('taken');if(e.code!=='refused'||!old||d.laps===old.laps)throw e;d.laps=old.laps;await commit(w())}
    for(const k in seen)delete seen[k];return d}
  /* Best 100 for 'dry', 'wet' or 'laps'. Kept for 30 seconds so flicking between tabs costs nothing. */
  async function top(kind){if(!on)throw fail('off');const s=seen[kind];if(s&&Date.now()-s.t<30000)return s.v;
    const j=await post(`${FS}/${root}:runQuery?key=${cfg.key}`,{structuredQuery:{from:[{collectionId:'fngp_players'}],orderBy:[{field:{fieldPath:kind},direction:KINDS[kind]}],limit:100}});
    const u=uid(),v=j.filter(q=>q.document).map(q=>({...out(q.document.fields),me:q.document.name.endsWith('/'+u)}));seen[kind]={t:Date.now(),v};return v}
  /* Take the player off the board and forget the sign-in. */
  async function leave(){const u=uid();if(!on||!u)return;const old=await read(row(u));if(old)await commit([{delete:row(u)},{delete:nameDoc(old.name)}]);
    try{await post(`${ID}/accounts:delete?key=${cfg.key}`,{idToken:await token()})}catch{}box.set('acct',null);tok=null;for(const k in seen)delete seen[k]}
  return{on,save,top,leave,uid}}
const NAME_OK=n=>/^[A-Za-z0-9]([A-Za-z0-9 _.-]*[A-Za-z0-9])?$/.test(n)&&n.length>=2&&n.length<=16;
if(typeof module!=='undefined')module.exports={makeBoard,NAME_OK,BOARD_CONFIG};
