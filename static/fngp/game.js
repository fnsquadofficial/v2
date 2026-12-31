/* Game flow: menu, race, time attack, rivals, controls, camera and display. */
{const $=id=>document.getElementById(id),{clamp,wrap,makeCar,place,step,pilot,profile,inSM,FIA}=PHYS;
const T=PHYS.makeTrack(TRACK);T.grid=TRACK.grid;const L=T.len,DT=1/240,FUEL=1.25;
const DRIVERS=[['Faiz','#f4b81f','#14171c'],['Acap','#2f6fe0','#ffffff'],['Firas','#12b5a6','#0d2b45'],['Harkesh','#e0342b','#f4d23c'],['Ajim','#f27322','#20252b'],['Aidil','#dfe8f2','#2456b8'],['Masyari','#2ea043','#f3f5f2'],['Guest','#8a5cf0','#d8f478']].map(([name,c1,c2])=>({name,c1,c2}));
const S=makeScene(T,DRIVERS,SCENERY,$('sat')),C=S.CORNERS;
// Qualifying at Sepang on 3 October 2026, top ten
const QUALI=[['Verstappen',95.130],['Hamilton',95.428],['Hadjar',95.558],['Antonelli',95.631],['Leclerc',95.666],['Norris',95.757],['Piastri',95.762],['Russell',95.871],['Gasly',97.210],['Bortoleto',97.673]];
// Real record laps at Sepang, slowest first. Sources are listed in index.html ("How real is it?").
const RECORDS=[
  {id:'marquez',n:'Álex Márquez',s:'Márquez',t:118.873,w:'MotoGP race lap record',y:2025},
  {id:'bagnaia',n:'Francesco Bagnaia',s:'Bagnaia',t:116.337,w:'MotoGP all-time lap record',y:2024},
  {id:'deletraz',n:'Louis Delétraz',s:'Delétraz',t:112.991,w:'LMP2 fastest race lap',y:2023},
  {id:'sakaguchi',n:'Sena Sakaguchi',s:'Sakaguchi',t:109.748,w:'Super GT pole',y:2025},
  {id:'gasly',n:'Pierre Gasly',s:'Gasly',t:102.181,w:'GP2 pole',y:2016},
  {id:'schumacher',n:'Michael Schumacher',s:'Schumacher',t:99.688,w:'F1 pole',y:1999},
  {id:'verstappen-race',n:'Max Verstappen',s:'Verstappen (race)',t:98.220,w:'F1 fastest race lap',y:2026},
  {id:'verstappen',n:'Max Verstappen',s:'Verstappen',t:95.130,w:'F1 pole',y:2026,sec:[24.609,31.505,39.016]},
  {id:'vettel',n:'Sebastian Vettel',s:'Vettel',t:94.080,w:'F1 race lap record',y:2017},
  {id:'hamilton',n:'Lewis Hamilton',s:'Hamilton',t:90.076,w:'F1 pole',y:2017,sec:[23.416,29.696,36.905]}];
const fmt=t=>{if(!isFinite(t)||t==null)return tr('none');const k=Math.round(t*1000);return Math.floor(k/60000)+':'+(k%60000/1000).toFixed(3).padStart(6,'0')},sg=x=>(x<0?'-':'+')+Math.abs(x).toFixed(3);
const slowMotion=matchMedia('(prefers-reduced-motion:reduce)');let calm=slowMotion.matches;const touchy=matchMedia('(pointer:coarse)').matches;
const store={get(k,d){try{const v=JSON.parse(localStorage.getItem('fngp.'+k));return v==null?d:v}catch{return d}},set(k,v){try{localStorage.setItem('fngp.'+k,JSON.stringify(v))}catch{}}};

/* ---------- language: the saved choice, a #bm link from a Malay page, or the browser's own language ---------- */
const langNow=()=>location.hash==='#bm'?'ms':store.get('lang',/^ms\b/i.test(navigator.language||'')?'ms':'en');setLang(langNow());
// a table with a caption for screen readers and a heading for each column; returns the part the rows go in
const rows=(id,title,heads)=>{const t=$(id),c=document.createElement('caption'),h=document.createElement('thead').insertRow(),b=document.createElement('tbody');c.className='sr';c.textContent=title;for(const x of heads){const e=document.createElement('th');e.scope='col';e.textContent=x;h.append(e)}t.replaceChildren(c,h.parentNode,b);return b};

/* ---------- records: your best counted dry lap decides which ones you have beaten ---------- */
/* Every username on this device keeps its own best laps. '' is someone playing without a name.
   Laps from before the 2026 car stay saved under the old keys and don't count here. */
const who=()=>store.get('name',''),people=()=>store.get('people26',{}),mine=(k=who().toLowerCase())=>{const p=people();return Object.hasOwn(p,k)?p[k]:{name:who(),laps:0}};
const keep=o=>{const p=people(),k=who().toLowerCase();p[k]={...mine(k),name:who(),...o};store.set('people26',p)};
const bestKey=w=>`best26.${w}.${who().toLowerCase()}`;
const pbDry=()=>{const t=mine().dry;return t>60?t:Infinity};
const nextRec=()=>{const p=pbDry();return RECORDS.find(q=>q.t<=p)||RECORDS[RECORDS.length-1]};
const target=()=>conf.rec==='next'?nextRec():RECORDS.find(q=>q.id===conf.rec)||nextRec();
function recOptions(){const e=$('rec'),v=e.value||'next',p=pbDry(),nx=nextRec(),o=(val,t)=>{const x=document.createElement('option');x.value=val;x.textContent=t;return x};
  e.replaceChildren(o('next',tr('Next: {0} {1}',nx.s,fmt(nx.t))),...RECORDS.slice().reverse().map(q=>o(q.id,`${q.n} ${fmt(q.t)}, ${tr(q.w)} ${q.y}${p<q.t?tr(' (beaten)'):''}`)));e.value=v;if(e.selectedIndex<0)e.selectedIndex=0;
  const b=RECORDS.filter(q=>p<q.t).length;$('recn').textContent=p<Infinity?tr('Your best dry lap is {0}. {1} of {2} real records beaten.',fmt(p),b,RECORDS.length):tr('{0} real records to beat, from MotoGP bikes at 1:58.873 to Max Verstappen\u2019s 2026 pole at 1:35.130. The two 2017 laps are faster still.',RECORDS.length)}
/* ---------- settings form ---------- */
const drvBox=$('drv');DRIVERS.forEach((d,i)=>{const l=document.createElement('label'),q=document.createElement('input'),s=document.createElement('span'),c=document.createElement('canvas');q.type='radio';q.name='drv';q.value=i;q.id='drv'+i;if(!i)q.checked=true;c.width=d.sprite.width;c.height=d.sprite.height;c.getContext('2d').drawImage(d.sprite,0,0);s.append(c,d.name);l.append(q,s);drvBox.append(l)});
const SEL=['laps','level','rec','ghost','help','wet','wing','cam','speed','motion','letters','tsteer'],form=$('form');
recOptions();{const d={help:touchy?'full':'some',laps:'3',level:'easy',wing:'mid',wet:'dry',cam:'turn',ghost:'pole',rec:'next',mode:'race',drv:'0',speed:'1',motion:'auto',letters:'on',tsteer:'slide',...store.get('set',{})};for(const k of SEL){$(k).value=d[k];if($(k).selectedIndex<0)$(k).selectedIndex=0}for(const k of['mode','drv']){const q=form.querySelector(`[name=${k}][value="${CSS.escape(String(d[k]))}"]`);if(q)q.checked=true}}
const cfg=()=>{const o={};for(const k of SEL)o[k]=$(k).value;o.mode=form.mode.value;o.drv=form.drv.value;return o};
const sync=()=>{const c=cfg(),r=c.mode==='race';$('lapsL').hidden=$('levelL').hidden=!r;$('ghostL').hidden=r;$('recL').hidden=$('recn').hidden=c.wet==='wet';$('start').textContent=tr(r?'Start race':'Start laps');calm=c.motion==='less'||slowMotion.matches;document.body.classList.toggle('taps',c.tsteer==='taps');store.set('set',c)};
form.addEventListener('change',sync);sync();slowMotion.addEventListener('change',sync);

/* ---------- reference lap by the computer driver ---------- */
function simLap(o){const V=profile(T,{mu:o.mu*o.skill,wing:o.wing,wet:o.wetOn}),c=makeCar({wing:o.wing,mu:o.mu,wet:o.wetOn}),inp={},rec=[];place(T,c,4600,T.line[T.at(4600)],60);let t=0,t0=-1,ps=c.s,n=0,lap=-1;
  while(t<420){pilot(T,c,V,0,inp);step(T,c,inp,DT);t+=DT;n++;if(ps>L-300&&c.s<300){c.rec=0;if(++lap>1)return{time:t-t0,rec};if(lap){t0=t;n=0}}ps=c.s;if(t0>=0&&n%24===0)rec.push([+c.x.toFixed(2),+c.y.toFixed(2),+c.psi.toFixed(3),+c.s.toFixed(1)])}
  return{time:t-t0,rec}}
const poleSim=simLap({mu:1,skill:1,wing:'mid',wetOn:false});for(const e of document.querySelectorAll('.simlap'))e.textContent=fmt(poleSim.time);
// sources, listed in the "How real is it?" dialog
const SRC={'verstappen-race':['formula1.com','https://www.formula1.com/en/results/2026/races/1308/bahrain/fastest-laps'],verstappen:['FIA timing sheet','https://www.fia.com/sites/default/files/2026_16_brn_f1_q0_timing_qualifyingsession_sectoranalysis_v01.pdf'],hamilton:['formula1.com','https://www.formula1.com/en/results/2017/races/973/malaysia/qualifying'],vettel:['formula1.com','https://www.formula1.com/en/results/2017/races/973/malaysia/fastest-laps'],schumacher:['formula1.com','https://www.formula1.com/en/results/1999/races/701/malaysia/qualifying'],gasly:['crash.net','https://www.crash.net/gp2/results/234013/1/sepang-qualifying-results'],sakaguchi:['Honda Racing','https://honda.racing/super-gt/post/sgt-2025-rd03-qualifying'],deletraz:['race timing sheet','https://www.endurance-info.com/sites/default/files/2023-12/H%2B4.PDF'],bagnaia:['MotoGP timing sheet','https://www.roadracingworld.com/wp-content/uploads/2026/10/MOTOGP-QP-1.pdf'],marquez:['MotoGP timing sheet','https://www.roadracingworld.com/wp-content/uploads/2026/10/MOTOGP-QP-1.pdf']};
function recTable(){const tb=rows('rect',tr('Real lap records at Sepang'),[tr('Record'),tr('Time')]);
  for(const q of RECORDS.slice().reverse()){const r=tb.insertRow(),a=document.createElement('a'),m=document.createElement('small'),c=r.insertCell();c.textContent=q.n;[a.textContent,a.href]=SRC[q.id];a.textContent=tr(a.textContent);m.append(tr('{0} {1}, from ',tr(q.w),q.y),a);c.append(m);r.insertCell().textContent=fmt(q.t)}}
recTable();
// sector lines from the FIA's 2026 circuit map
const paceOf=q=>({...poleSim,k:q.t/poleSim.time}),SEC=FIA.sectors;
const secs=(g,q)=>{if(q&&q.sec)return q.sec;const a=timeAt(g,SEC[0]),b=timeAt(g,SEC[1]);return a==null||b==null?null:[a,b-a,g.time*(g.k||1)-b]};

/* ---------- state ---------- */
let G=null,mode='menu',camS={x:0,y:0,a:0,z:4},conf=null;
const cv=$('view'),g=cv.getContext('2d',{alpha:false});let W=0,HH=0,DPR=1,qual=1;
const fit=()=>{DPR=Math.min(devicePixelRatio||1,2)*qual;W=innerWidth;HH=innerHeight;cv.width=W*DPR;cv.height=HH*DPR;for(const id of['profc','mapc'])if(!$('hud').hidden)size($(id));mapBg=null;profBg=null};
const size=c=>{const r=c.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);c.width=Math.round(r.width*d);c.height=Math.round(r.height*d);c._d=d};
let mapBg=null,profBg=null;addEventListener('resize',()=>{fit();reliefFit()});

/* ---------- start a session ---------- */
function begin(){conf=cfg();const wetOn=conf.wet==='wet',mu=wetOn?.68:1,race=conf.mode==='race',laps=+conf.laps,me=+conf.drv,help=conf.help;
  const skill={easy:.71,medium:.87,hard:.95}[conf.level],order=DRIVERS.map((_,i)=>i).filter(i=>i!==me);
  for(let i=order.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[order[i],order[j]]=[order[j],order[i]]}
  if(race)order.splice(4,0,me);const cars=[];
  (race?order:[me]).forEach((di,q)=>{const p=di===me,c=makeCar({wing:p?conf.wing:'mid',mu,wet:wetOn,help:p?(help==='none'?0:1):1,mass:race?PHYS.CAR.raceMass+laps*FUEL+1:PHYS.CAR.mass,recMax:race?8.5e6:7.5e6});
    const k={c,D:p&&who()?{...DRIVERS[di],name:who()}:DRIVERS[di],me:p,lap:0,ps:0,t0:0,last:NaN,best:NaN,off:0,want:0,done:0,inp:{steer:0,thr:0,brk:0},pen:0,warn:0,stuck:0,skill:skill*(1+(Math.random()-.5)*.03)};
    if(race){const s=S.GRID(q);place(T,c,L-s.s,s.d);k.lap=0}else place(T,c,4420,T.line[T.at(4420)],55);
    k.V=profile(T,{mu:mu*(p?.985:k.skill),wing:c.wing,mass:c.mass,wet:wetOn});if(p)k.Vh=profile(T,{mu:mu*.88,wing:c.wing,mass:c.mass,wet:wetOn});k.ps=c.s;cars.push(k)});
  G={cars,me:cars.find(k=>k.me),race,laps,t:0,clock:0,wetOn,phase:race?'lights':'go',lt:0,hold:1+Math.random()*1.6,reds:race?0:null,skids:[],parts:[],msgT:0,valid:true,rec:[],recN:0,ghost:null,delta:null,dt:[],bestT:null,laps_:[],sim:0,over:false,bestLap:NaN,shake:0,pass:[],secs:[]};G.help=help;G.slow=+conf.speed||1;
  if(!race){const key=bestKey(conf.wet),b=store.get(key,null);G.key=key;G.best=b&&b.rec?b:null;
    G.ghost=conf.ghost==='best'?G.best:conf.ghost==='pole'?wetOn?simLap({mu,skill:1,wing:'mid',wetOn}):null:null;
    G.me.best=G.best?G.best.time:NaN;}
  aim();if(!race)say(tr('Get ready'),G.slow<1?tr('Practice speed, laps aren\u2019t saved'):G.T?tr('Record to beat: {0}, {1}, {2} {3}',G.T.n,fmt(G.T.t),tr(G.T.w),G.T.y):tr('Your timed lap starts at the line'),3.4);else tell(tr('Red lights. Wait for them to go out.'));
  camS.a=G.me.c.psi;camS.x=G.me.c.x;camS.y=G.me.c.y;camS.north=conf.cam==='north';
  $('menu').hidden=true;dlg('res',0);dlg('pausem',0);$('hud').hidden=false;mode='run';
  document.body.classList.toggle('autothr',help==='full');$('order').hidden=!race;$('pos').hidden=false;
  steerK=steerT=0;keys.clear();fit();SOUND.init();SOUND.scene('run');lastF=0;acc=0;hudT=0;document.activeElement&&document.activeElement.blur()}
// what the live gap compares with: your own best if you asked for that ghost, otherwise a real record
function aim(){G.T=G.wetOn?null:target();const own=!G.race&&conf.ghost==='best'&&G.best;if(!G.race&&conf.ghost==='pole'&&G.T)G.ghost=paceOf(G.T);if(own)G.ghost=G.best;
  G.ref=own?G.best:G.T?paceOf(G.T):G.ghost;G.refN=own?tr('Your best'):G.T?G.T.s:G.ref?tr('Computer'):'';G.refT=own?G.best.time:G.T?G.T.t:G.ref?G.ref.time:NaN;G.refS=G.ref?secs(G.ref,own?null:G.T):null}
// a counted dry lap: save it and say which real record it beat
function beaten(lt){if(G.slow<1)return null;const m=mine(),w=G.wetOn?'wet':'dry';if(m[w]<=lt){keep({laps:m.laps+1});return null}
  const p=pbDry();keep({laps:m.laps+1,[w]:lt,[w+'Help']:G.help});if(G.wetOn)return null;const b=RECORDS.filter(q=>lt<q.t&&!(p<q.t));return b.length?b[b.length-1]:null}
const say=(a,b='',t=2.2)=>{const m=$('msg');m.textContent=a;if(b){const s=document.createElement('small');s.textContent=b;m.append(s)}if(G)G.msgT=t};

// said by screen readers only
const tell=t=>{$('sr').textContent=t};
/* While a window is open, everything behind it can't be reached by keyboard, touch or screen reader. */
const dlg=(id,open)=>{$(id).hidden=!open;const d=[...document.querySelectorAll('.dlg')],top=d.findLast(q=>!q.hidden);for(const q of[$('menu'),$('hud'),...d])q.inert=!!top&&q!==top};

/* ---------- controls ---------- */
const keys=new Set();let steerK=0,steerT=0,pedB=0,pedT=0,padWas=false;
const KEY={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',Space:'d'};
addEventListener('keydown',e=>{if(mode==='menu'||e.metaKey||e.ctrlKey||e.altKey||(conf.letters==='off'&&e.code.startsWith('Key')))return;const btn=e.code==='Space'&&e.target.closest&&e.target.closest('button');const k=KEY[e.code];if(mode==='run'){document.body.classList.remove('touch');if(k&&!btn){keys.add(k);e.preventDefault()}
    if(e.repeat)return;if(e.code==='KeyE'||e.key==='Shift')boost();if(e.code==='KeyR')rescue();if(e.code==='KeyC')camS.north=!camS.north}
  if(e.repeat)return;if(e.code==='KeyM')mute();if(e.code==='KeyN')tune();if(e.code==='Escape'||e.code==='KeyP')(mode==='run'?pause():mode==='pause'&&resume())});
addEventListener('keyup',e=>{const k=KEY[e.code];k&&keys.delete(k)});addEventListener('blur',()=>{keys.clear();pedB=pedT=0;if(mode==='run')pause()});document.addEventListener('visibilitychange',()=>document.hidden&&mode==='run'&&pause());
if(touchy)document.body.classList.add('touch');addEventListener('pointerdown',e=>{SOUND.init();if(e.pointerType==='touch')document.body.classList.add('touch')});
{const st=$('steer');let id=null,x0=0;const R=()=>$('rail').getBoundingClientRect().width/2-28;
  const mv=x=>{const r=R();steerT=clamp((x0-x)/r,-1,1);$('knob').style.transform=`translateX(${-steerT*r}px)`};
  st.addEventListener('pointerdown',e=>{if(id!=null)return;id=e.pointerId;const b=$('rail').getBoundingClientRect(),c=b.left+b.width/2;x0=Math.abs(e.clientX-c)<b.width/2?c:e.clientX;st.setPointerCapture(id);mv(e.clientX);e.preventDefault()});
  st.addEventListener('pointermove',e=>e.pointerId===id&&mv(e.clientX));const up=e=>{if(e.pointerId===id){id=null;steerT=0;$('knob').style.transform=''}};st.addEventListener('pointerup',up);st.addEventListener('pointercancel',up);
  for(const[i,f]of[['pb',v=>pedB=v],['pt',v=>pedT=v]]){const b=$(i),d=v=>{f(v);b.classList.toggle('dn',!!v)};b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);d(1);e.preventDefault()});for(const q of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(q,()=>d(0));b.addEventListener('contextmenu',e=>e.preventDefault())}}
for(const[i,k]of[['stl','l'],['str','r']]){const b=$(i),d=v=>{v?keys.add(k):keys.delete(k);b.classList.toggle('dn',v)};b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);d(true);e.preventDefault()});for(const q of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(q,()=>d(false));b.addEventListener('contextmenu',e=>e.preventDefault())}
$('boost').addEventListener('pointerdown',e=>{e.preventDefault();boost()});$('boost').addEventListener('click',e=>{if(!e.detail)boost()});
// after a mouse or finger press, give the keys back to the car
$('btns').addEventListener('click',e=>{if(e.detail&&mode==='run')document.activeElement.blur()});
// full electric power until you brake, press again or the battery runs out
const boost=()=>{const k=G&&G.me;if(k&&G.phase==='go'&&!k.done&&!k.inp.brk&&k.c.surf<2&&k.c.soc>1e5){k.c.boost=!k.c.boost;k.c.boost&&SOUND.play('radio',.4)}};
/* sound: everything, no music, or silent. The choice is kept on this device. */
function audio(v){SOUND.on=v!=='off';SOUND.music=v==='all';store.set('audio',v);$('snd').value=v;$('mute').setAttribute('aria-pressed',SOUND.on);$('waves').style.display=SOUND.on?'':'none';$('tune').textContent=tr(v==='all'?'Music off':'Music on')}
let loud='all';const mute=()=>{const v=$('snd').value;if(v!=='off')loud=v;audio(v==='off'?loud:'off')},tune=()=>audio($('snd').value==='all'?'fx':'all');
$('mute').onclick=mute;$('tune').onclick=tune;$('snd').onchange=()=>audio($('snd').value);audio(['all','fx','off'].includes(store.get('audio','all'))?store.get('audio','all'):'all');
// the keys that work now, so the list never names one that is switched off
const keyList=()=>{const off=conf.letters==='off',d=$('keys').children,L2=['Left, right','Up','Down or Space','Shift',,,'Esc'],L1=['Left, right or A, D','Up or W','Down, S or Space','E or Shift',,,'P or Esc'];for(let i=0;i<9;i++){const t=(off?L2:L1)[i];if(t)d[i*2].textContent=tr(t);else d[i*2].hidden=d[i*2+1].hidden=off}};
function pause(){if(mode!=='run')return;mode='pause';keyList();dlg('pausem',1);$('resume').focus();SOUND.scene('pause')}
function resume(){mode='run';SOUND.scene('run');dlg('pausem',0);lastF=0;keys.clear();$('resume').blur()}
$('pause').onclick=pause;$('resume').onclick=resume;$('restart').onclick=begin;$('again').onclick=begin;$('reset').onclick=()=>{resume();rescue()};
$('quit').onclick=()=>{if(!G.race&&G.laps_.length)finish();else toMenu()};$('tomenu').onclick=()=>toMenu();
function toMenu(){mode='menu';share();G=null;$('hud').hidden=true;dlg('pausem',0);dlg('res',0);$('menu').hidden=false;recOptions();SOUND.scene('menu');reliefFit();$('start').focus({preventScroll:true})}
form.addEventListener('submit',e=>{e.preventDefault();begin()});$('info').onclick=()=>{dlg('infod',1);$('infoc').focus({preventScroll:true});$('infod').firstElementChild.scrollTop=0};$('infoc').onclick=()=>{dlg('infod',0);$('info').focus()};
addEventListener('keydown',e=>{if(e.key==='Escape')for(const[d,b]of[['infod','infoc'],['lbd','lbc']])if(!$(d).hidden)$(b).click();if(e.key==='Tab'){const d=[...document.querySelectorAll('.dlg')].reverse().find(q=>!q.hidden);if(d){const f=[...d.querySelectorAll('button,a[href],input,select,summary')].filter(b=>b.getClientRects().length&&(b.type!=='radio'||b.checked)),a=f[0],z=f[f.length-1];if(!d.contains(document.activeElement)){a.focus();e.preventDefault()}else if(e.shiftKey&&document.activeElement===a){z.focus();e.preventDefault()}else if(!e.shiftKey&&document.activeElement===z){a.focus();e.preventDefault()}}}});

/* ---------- usernames and the leaderboard ---------- */
const boards={},cfgB=location.hash==='#test'&&window.BOARD_TEST||BOARD_CONFIG;
// each username on this device has its own row and its own anonymous sign-in
const boardFor=(k=who().toLowerCase())=>boards[k]||(boards[k]=makeBoard(cfgB,{get:(q,d)=>store.get(q+'.'+k,d),set:(q,v)=>store.set(q+'.'+k,v)},cfgB.host));
const SHARED=boardFor('').on,HELP={full:'Full help',some:'Some help',none:'No help'},RUDE={rude:'Please pick a name that\u2019s kind to everyone.',number:'That looks like a phone or ID number. Pick a name that can\u2019t identify you.',staff:'That name could be mistaken for staff or an authority. Try another one.'};
// other players' names are checked again before they are shown; your own is always shown to you
const showName=q=>q.me?q.name+tr(' (you)'):['rude','number'].includes(nameWhy(q.name))?tr('Hidden name'):q.name;
const nameSay=(t,bad)=>{$('nameN').textContent=t;$('nameP').hidden=!SHARED||!!who();$('nameN').classList.toggle('bad',!!bad);$('uname').toggleAttribute('aria-invalid',!!bad)};
const nameHint=()=>nameSay(tr(who()?SHARED?'Your best laps go on the leaderboard under this name.':'Your best laps on this device are saved under this name.':SHARED?'Optional. Pick a name to go on the leaderboard.':'Pick a name to save your laps on this device\u2019s leaderboard.'));
// send this player's laps if anything changed since the last time; quiet when offline, it tries again later
async function share(){const n=who(),k=n.toLowerCase(),m=mine(k),sig=[m.name,m.dry,m.wet,m.laps].join();if(!SHARED||!n||m.sent===sig)return true;
  try{const d=await boardFor(k).save(m);const p=people();if(p[k]){if(d.laps>=m.laps)p[k].sent=sig;if(!(p[k].dry<=d.dry)&&d.dry){p[k].dry=d.dry;p[k].dryHelp=d.dryHelp}if(!(p[k].wet<=d.wet)&&d.wet){p[k].wet=d.wet;p[k].wetHelp=d.wetHelp}store.set('people26',p)}return true}catch(e){if(e.code==='taken'&&who()===n)nameSay(tr('Someone else took the name {0} while you were offline. Pick another one to go on the leaderboard.',n),1);return e}}
let naming=null;const setName=v=>naming||(naming=applyName(v).finally(()=>{naming=null;$('uname').readOnly=false}));
async function applyName(v){const n=v.trim().replace(/\s+/g,' '),was=who();$('uname').value=n;if(n===was){nameHint();return true}
  if(n&&!NAME_OK(n)){nameSay(tr('Use 2 to 16 letters or numbers. Spaces, dots, dashes and underscores can go in the middle.'),1);return false}
  const k=n.toLowerCase(),fresh=n&&!Object.hasOwn(people(),k),why=fresh&&nameWhy(n);if(why){nameSay(tr(RUDE[why]),1);return false}
  if(fresh&&SHARED){nameSay(tr('Checking the name'));$('uname').readOnly=true;try{await boardFor(k).save({laps:0,...(was?{}:mine('')),name:n})}catch(e){if(e.code==='taken'){delete boards[k];store.set('acct.'+k,null);nameSay(tr('Someone already uses that name. Try another one.'),1);return false}}}
  const p=people(),guest=!was&&Object.hasOwn(p,'')?p['']:null;
  // laps driven before picking a name move to the first name you pick
  if(fresh){p[k]={laps:0,...(guest||{}),name:n};if(guest){delete p[''];for(const w of['dry','wet']){const b=store.get(`best26.${w}.`,null);if(b)store.set(`best26.${w}.${k}`,b);store.set(`best26.${w}.`,null)}}}else if(n)p[k].name=n;
  store.set('people26',p);store.set('name',n);recOptions();nameHint();share();return true}
$('uname').value=who();nameHint();$('unameS').onclick=async()=>{if(await setName($('uname').value))nameSay(who()?tr('Saved. You\u2019re driving as {0}.',who()):tr('Playing without a name.'))};
$('uname').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('unameS').click()}});// typing alone never sends a name: it is saved, and shared, only when Save or Enter is pressed
$('uname').addEventListener('input',()=>{$('uname').value.trim()===who()?nameHint():nameSay(tr('Press Save to use this name.'))});
let lbKind='dry',lbBack=null,lbN=0;
const localRows=k=>Object.values(people()).filter(q=>q.name&&(k==='laps'?q.laps>0:q[k])).sort((a,b)=>k==='laps'?b.laps-a.laps:a[k]-b[k]).map(q=>({...q,me:q.name===who()}));
const LBT={dry:'Best dry laps',wet:'Best storm laps',laps:'Most laps driven'};
async function lbShow(){const kind=lbKind,n=++lbN,say2=t=>$('lbn').textContent=t.filter(Boolean).map(x=>tr(x)).join(' '),fresh=()=>rows('lbt',tr(LBT[kind]),[tr('Place'),tr('Player'),tr(kind==='laps'?'Laps':'Time')]);let list=null,note=SHARED?[]:['Players on this device.'];
  $('lbp').hidden=!SHARED;say2(SHARED?['Loading']:note);if(!SHARED)fresh();$('lbx').hidden=!who()||!Object.hasOwn(people(),who().toLowerCase());$('lbx').textContent=tr('Remove {0}',who());
  if(SHARED){const sent=await share();try{if(sent.code==='offline')throw sent;list=await boardFor().top(kind);if(n!==lbN)return}catch(e){if(n!==lbN)return;note=[e.code==='offline'?'Can\u2019t reach the leaderboard. Check your connection.':'The leaderboard isn\u2019t answering. Try again later.','Showing players on this device. New laps are saved here and sent next time.']}}
  if(!list)list=localRows(kind);const tb=fresh();if(!list.length){note.push(kind==='wet'?'No storm laps yet. Set the weather to Sepang storm and be the first.':kind==='dry'?'No dry laps yet. Pick a username, finish a lap inside the kerbs and be the first.':'Nobody has finished a lap yet.');$('lbt').hidden=true}else $('lbt').hidden=false;say2(note);
  let rank=0,pv=null;list.forEach((q,i)=>{if(q[kind]!==pv){rank=i+1;pv=q[kind]}const r=tb.insertRow();r.insertCell().textContent=rank;const m=r.insertCell();m.textContent=showName(q);const s=document.createElement('small');s.textContent=kind==='laps'?q.dry?tr('Best dry lap {0}',fmt(q.dry)):'':tr(HELP[q[kind+'Help']]||'');m.append(s);r.insertCell().textContent=kind==='laps'?tr(q.laps===1?'{0} lap':'{0} laps',q.laps):fmt(q[kind]);if(q.me)r.className='me'})}
function lbOpen(e){lbBack=e.currentTarget;dlg('lbd',1);$('lbq').hidden=true;$('lbc').focus({preventScroll:true});$('lbd').firstElementChild.scrollTop=0;lbShow()}
$('lb').onclick=$('lb2').onclick=lbOpen;$('lbc').onclick=()=>{dlg('lbd',0);lbBack&&lbBack.focus()};for(const q of document.getElementsByName('lbk'))q.addEventListener('change',()=>{lbKind=q.value;lbShow()});
$('lbx').onclick=()=>{$('lbqt').textContent=tr(SHARED?'Remove {0} and all of that name\u2019s laps from the leaderboard and this device? This can\u2019t be undone.':'Remove {0} and all of that name\u2019s laps from this device? This can\u2019t be undone.',who());$('lbq').hidden=false;$('lbno').focus()};
$('lbno').onclick=()=>{$('lbq').hidden=true;$('lbx').focus()};
$('lbyes').onclick=async()=>{const k=who().toLowerCase();if(!k)return;$('lbqt').textContent=tr('Removing {0}',who());try{if(SHARED)await boardFor(k).leave()}catch{$('lbqt').textContent=tr('Couldn\u2019t remove it from the leaderboard, so nothing was changed. Check your connection and try again.');return}
  const p=people();delete p[k];store.set('people26',p);for(const w of['dry','wet'])store.set(bestKey(w),null);store.set('name','');delete boards[k];$('uname').value='';nameHint();recOptions();$('lbq').hidden=true;$('lbc').focus();lbShow()};
share();
/* switching language redraws every line that isn't fixed text */
for(const q of form.elements.lang){q.checked=q.value===LANG;q.addEventListener('change',()=>{if(!q.checked)return;setLang(q.value);store.set('lang',q.value);recOptions();recTable();sync();audio($('snd').value);nameHint();$('uname').value=who();spinSay()})}
function rescue(k=G&&G.me){if(!k||G.phase!=='go')return;const s=k.c.s,l=T.line[T.at(s)];if(k.me){G.valid=false;k.bad=true;say(tr('Back on track'),'',1.2)}place(T,k.c,s,l,k.me?14:22);k.c.boost=false;k.stuck=0;k.off=k.want=0;k.free=2.5}

function player(k,dt){const c=k.c,i=k.inp;let s=0,t=0,b=0;const d=(keys.has('l')?1:0)-(keys.has('r')?1:0),up=4.6/(1+c.u/48);
  // keys build steering up gradually, slower at speed, so one tap is a small correction
  if(d){if(steerK*d<0)steerK=0;steerK=clamp(steerK+d*up*dt,-1,1)}else steerK-=clamp(steerK,-9*dt,9*dt);
  s=steerK;if(steerT)s=Math.sign(steerT)*Math.pow(Math.abs(steerT),1.35);t=keys.has('u')||pedT?1:0;b=keys.has('d')||pedB?1:0;
  let P=null;try{P=[...(navigator.getGamepads?.()||[])].find(p=>p&&p.connected)}catch{}
  if(P){const x=-(P.axes[0]||0);if(Math.abs(x)>.08)s=Math.sign(x)*Math.pow((Math.abs(x)-.08)/.92,1.4);t=Math.max(t,P.buttons[7]?.value||0);b=Math.max(b,P.buttons[6]?.value||0);const x2=P.buttons[0]?.pressed;if(x2&&!padWas)boost();padWas=x2}
  if(conf.help==='full'){const q={};pilot(T,c,k.Vh,0,q);b=Math.max(b,q.brk);t=b?0:Math.max(q.thr,0);if(c.surf>1)t=Math.min(t,.6)}
  // a key is on or off, so with help on, hard steering eases the throttle as a driver's foot would
  if(conf.help==='some')t*=1-.6*clamp((Math.abs(s)-.5)/.45,0,1)*clamp(1.5-c.u/60,0,1);
  // softer throttle and brake build-up than a switch
  i.thr=t>i.thr?Math.min(t,i.thr+7*dt):t;i.brk=b>i.brk?Math.min(b,i.brk+9*dt):b;if(i.brk>.02)i.thr=0;i.steer=s;if(i.brk>.05||c.surf>1||c.soc<4e4)c.boost=false}

/* ---------- rivals ---------- */
const gapS=(a,b)=>{let d=b.c.s-a.c.s;return d<-L/2?d+L:d>L/2?d-L:d};
function rival(k,dt){const c=k.c;let cap=1e9,block=null,bd=1e9,side=0;
  for(const o of G.cars){if(o===k)continue;const d=gapS(k,o);if(Math.abs(d)<6.6){const lat=o.c.d-c.d;if(Math.abs(lat)<3.2)side+=lat>0?-1:1}
    if(d>3&&d<16+c.u*.55&&d<bd){const lat=Math.abs((o.c.d-T.line[o.c.i])-k.off);if(lat<2.3){bd=d;block=o}}}
  if(block){const cl=c.u-block.c.u;const i=T.at(c.s+20),room=q=>{const x=T.line[i]+q;return x<T.wl[i]-1.4&&x>-T.wr[i]+1.4};const bo=block.c.d-T.line[block.c.i];
    if(!k.pick||k.pickT<G.clock){const o=[bo+3,bo-3].filter(room).sort((a,b)=>Math.abs(a-k.off)-Math.abs(b-k.off));k.pick=o.length?{v:o[0]}:null;k.pickT=G.clock+1.4}
    if(k.pick)k.want=clamp(k.pick.v,-9,9);if(bd<7+Math.max(0,cl)*.55&&Math.abs(c.d-block.c.d)<2.2)cap=Math.max(8,block.c.u-.4)}
  else{k.pick=null;if(!side)k.want*=1-dt*.7}
  if(side)k.want=clamp(k.off+clamp(side,-1,1)*2.4,-9,9);
  k.off+=clamp(k.want-k.off,-2.6*dt,2.6*dt);
  pilot(T,c,k.V,k.off,k.inp,Math.min(cap,k.V[c.i]*(Math.abs(k.off)>1.5?.965:1)+8));
  if(Math.abs(k.off)>1.5&&k.inp.thr>.5&&c.u>k.V[T.at(c.s+c.u*.12)]*.965)k.inp.thr=.3;
  c.boost=c.ot&&c.soc>6e5&&k.inp.thr>.9}

/* ---------- contact ---------- */
function bump(a,b){const A=a.c,B=b.c,dx=B.x-A.x,dy=B.y-A.y;if(dx*dx+dy*dy>49||a.free>0||b.free>0)return;let bestp=0,nx=0,ny=0;
  for(const p of[2,0,-2])for(const q of[2,0,-2]){const ex=dx+Math.cos(B.psi)*q-Math.cos(A.psi)*p,ey=dy+Math.sin(B.psi)*q-Math.sin(A.psi)*p,d=Math.hypot(ex,ey)||.01,o=2.55-d;if(o>bestp){bestp=o;nx=ex/d;ny=ey/d}}
  if(bestp<=0)return;const h=bestp/2;A.x-=nx*h;A.y-=ny*h;B.x+=nx*h;B.y+=ny*h;
  const w=c=>[c.u*Math.cos(c.psi)-c.v*Math.sin(c.psi),c.u*Math.sin(c.psi)+c.v*Math.cos(c.psi)],va=w(A),vb=w(B),rel=(vb[0]-va[0])*nx+(vb[1]-va[1])*ny;if(rel>=0)return;const j=-rel*.58;
  const setv=(c,v)=>{const C=Math.cos(c.psi),Q=Math.sin(c.psi);c.u=Math.max(0,v[0]*C+v[1]*Q);c.v=-v[0]*Q+v[1]*C};setv(A,[va[0]-nx*j,va[1]-ny*j]);setv(B,[vb[0]+nx*j,vb[1]+ny*j]);
  if((a.me||b.me)&&-rel>1.5){G.sim||SOUND.hit(-rel/16);G.shake=Math.min(1,-rel/10)}}
function wall(k){const c=k.c,sd=c.d>0?1:-1,w=T.wall[sd][c.i],o=Math.abs(c.d)-w+.9;if(o<=0)return;const h=T.h[c.i],p=T.pos(c.s,sd*(w-.9));c.x=p[0];c.y=p[1];c.d=sd*(w-.9);
  let vx=c.u*Math.cos(c.psi)-c.v*Math.sin(c.psi),vy=c.u*Math.sin(c.psi)+c.v*Math.cos(c.psi),vt=vx*Math.cos(h)+vy*Math.sin(h),vn=(-vx*Math.sin(h)+vy*Math.cos(h))*sd;if(vn>0){const hit=vn;vt*=clamp(1-hit*.035,.3,.996);vn=-hit*.18;
    c.psi=wrap(c.psi+clamp(wrap(h-c.psi),-.12,.12));vn*=sd;vx=vt*Math.cos(h)-vn*Math.sin(h);vy=vt*Math.sin(h)+vn*Math.cos(h);c.u=Math.max(0,vx*Math.cos(c.psi)+vy*Math.sin(c.psi));c.v=-vx*Math.sin(c.psi)+vy*Math.cos(c.psi);c.r*=.5;
    if(k.me&&hit>2){G.sim||SOUND.hit(hit/18);G.shake=Math.min(1,hit/14)}}}

/* ---------- one step of the whole race ---------- */
const prog=k=>(k.lap-1)*L+k.c.s;
function tick(dt){G.clock+=dt;
  if(G.phase==='lights'){
    // give the sounds up to 3 seconds to arrive, so the first light isn't silent
    if(!G.sim&&!SOUND.ready&&G.lt<.9&&(G.wait=(G.wait||0)+dt)<3)G.lt-=dt;
    G.lt+=dt;const r=Math.min(5,Math.floor(G.lt));if(r>G.reds){G.reds=r;SOUND.play('light',.8)}for(const k of G.cars){k.c.rpm+=((k.me&&!(keys.has('u')||pedT||conf.help==='full')?4200:11700+Math.sin(G.clock*19)*60)-k.c.rpm)*.03}
    if(G.lt>5+G.hold){G.phase='go';G.reds=0;G.lightsT=1.5;say(tr('Go!'),'',1.1)}return}
  if(!G.over||G.sim)G.t+=dt;if(G.lightsT){G.lightsT-=dt;if(G.lightsT<=0){G.lightsT=0;G.reds=null}}
  for(const k of G.cars){const c=k.c;k.free=Math.max(0,(k.free||0)-dt);
    // slipstream and dirty air
    c.tow=c.dirty=0;for(const o of G.cars)if(o!==k){const d=gapS(k,o);if(d>4&&d<42&&Math.abs(o.c.d-c.d)<2.4){const f=1-(d-4)/38;c.tow=Math.max(c.tow,f);c.dirty=Math.max(c.dirty,f)}}
    if(k.me&&!k.done&&!G.sim&&!k.auto)player(k,dt);else rival(k,dt);
    if(k.done&&!G.sim){k.inp.thr*=.5}
    const os=c.s;step(T,c,k.inp,dt);wall(k);
    if(k.me&&!k.done&&k.lap>0&&G.refS)for(let q=0;q<2;q++)if(os<SEC[q]&&c.s>=SEC[q]&&c.s-os<50){const e=G.t-k.t0;if(!q)G.secs=[];if(G.secs.length===q&&(!G.race||k.lap>1))G.secs.push(e-(q?k.s1:0)-G.refS[q]);k['s'+(q+1)]=e}
    if(G.race){const q=prog(k)/20|0;if(q>=0&&G.pass[q]==null)G.pass[q]=G.t}if(G.race&&c.mass>PHYS.CAR.raceMass)c.mass-=FUEL*dt/98;
    // Overtake: within one second of the car ahead at the detection line gives extra electric power from the next line, never on lap 1 or in the wet
    if(os<FIA.detect&&c.s>=FIA.detect){let gap=9;if(G.race&&k.lap>=2&&!G.wetOn)for(const o of G.cars)if(o!==k){const d=gapS(k,o);if(d>0)gap=Math.min(gap,d/Math.max(c.u,20))}k.otNext=gap<1}
    if(os<FIA.activate&&c.s>=FIA.activate){c.ot=!!k.otNext;if(G.race)c.recMax=c.ot?9e6:8.5e6;if(k.me&&c.ot&&!G.sim)SOUND.play('radio',.4,1.2)}
    if(os>L-400&&c.s<400){cross(k)}else if(os<400&&c.s>L-400){k.lap--}
    if(!k.me||G.sim){if(c.u<4)k.stuck+=dt;else k.stuck=0;if(k.stuck>2.5)rescue(k)}else if(!k.done&&(G.race||k.lap>0||G.t>4)){if(c.u<3&&c.surf>1)k.stuck+=dt;else k.stuck=0;if(k.stuck>3)rescue(k)}
    if(k.me&&!k.done)limits(k,dt)}
  for(let i=0;i<G.cars.length;i++)for(let j=i+1;j<G.cars.length;j++)bump(G.cars[i],G.cars[j]);
  if(!G.race&&!G.over){const k=G.me,c=k.c;if(k.lap>0){if(++G.recN%24===0)G.rec.push([+c.x.toFixed(2),+c.y.toFixed(2),+c.psi.toFixed(3),+c.s.toFixed(1)])}}
}
function limits(k,dt){const c=k.c,i=c.i,o=Math.abs(c.d)-(c.d>0?T.wl[i]:T.wr[i])-1.6;if(o>0&&!k.out){k.out=true;k.bad=true;
    if(!G.race){if(k.lap>0&&G.valid){G.valid=false;say(tr('Lap won\u2019t count'),tr('You went past the kerb'),2)}}
    else if(c.u>25&&G.clock-(k.wt||-9)>3){k.wt=G.clock;k.warn++;if(k.warn>3){k.pen+=5;k.warn=0;say(tr('5 second penalty'),tr('Too many track limit warnings'),2.4)}else say(tr('Track limits'),tr('Warning {0} of 3',k.warn),1.6)}}
  if(o<-.6)k.out=false}
function cross(k){k.lap++;k.c.rec=0;const t=G.t,lt=t-k.t0;if(k.lap===1){k.t0=G.race?0:t;if(k.me&&!G.race){G.rec=[];G.recN=0;G.valid=true}if(k.me){k.bad=false;G.secs=[]}return}
  k.last=lt;k.t0=t;const bad=k.bad;let hit=null;if(k.me){k.bad=false;if(G.refS&&G.secs.length===2)G.secs.push(lt-k.s2-G.refS[2]);if(!bad&&(G.race||G.valid))hit=beaten(lt)}
  const cheer=h=>{G.hitRec=true;say(h.id==='hamilton'?tr('Fastest lap ever here!'):h.id==='verstappen'?tr('Faster than the 2026 pole!'):tr('You beat {0}!',h.s),tr('{0}. {1}\u2019s {2} in {3} was {4}',fmt(lt),h.n,tr(h.w),h.y,fmt(h.t)),4.6)};
  if(!G.race){const ok=G.valid;G.laps_.push({t:lt,ok});if(ok&&!(k.best<=lt)){k.best=lt;const b={time:lt,rec:G.rec,k:1};G.best=b;if(G.slow===1)store.set(G.key,b);if(hit)cheer(hit);else say(fmt(lt),G.T?tr('New best, {0} to {1}',sg(lt-G.T.t),G.T.n):tr('New personal best'),3.6)}else say(fmt(lt),ok?tr('{0} to your best',sg(lt-k.best)):tr('Not counted: track limits'),3);G.valid=true;G.rec=[];G.recN=0;aim();return}
  if(!(k.best<=lt))k.best=lt;if(k.lap>G.laps){if(!k.done){k.done=t}if(k.me){G.endT=hit?3:1.6}}else if(k.me&&k.lap===G.laps&&!hit)say(tr('Last lap'),'',2);if(hit)cheer(hit);if(k.me){aim();if(k.lap<G.laps)tell(tr('Lap {0} of {1}, position {2}',k.lap,G.laps,G.cars.filter(o=>prog(o)>prog(k)).length+1))}}

/* ---------- finish ---------- */
const ladder=(b,row)=>{const all=RECORDS.map(q=>({n:`${q.n}, ${tr(q.w)} ${q.y}`,t:q.t}));all.push({n:tr('You'),t:b,me:1});all.sort((x,y)=>x.t-y.t).forEach((q,i)=>row([i+1,q.n,fmt(q.t)],q.me))};
function finish(){G.over=true;$('rt').hidden=false;let p=9,tb;const head=(t,...h)=>tb=rows('rt',tr(t),h.map(x=>tr(x))),row=(a,me)=>{const r=tb.insertRow();a.forEach(x=>r.insertCell().textContent=x);if(me)r.className='me'};
  if(G.race){// run the rest of the field to the flag so every time is a real one
    G.sim=1;const lim=G.t+90;while(G.cars.some(k=>!k.done)&&G.t<lim)tick(DT);G.sim=0;
    const R=G.cars.slice().sort((a,b)=>(a.done?a.done+a.pen:1e9-prog(a))-(b.done?b.done+b.pen:1e9-prog(b))),w=R[0];p=R.indexOf(G.me)+1;
    $('rh').textContent=p<4?tr(['','You won','You finished 2nd','You finished 3rd'][p]):tr('You finished {0}th',p);const lead=R.map(k=>k.best).filter(isFinite);const mb=G.me.best;
    $('rp').textContent=tr('Your best lap was {0}.',fmt(mb))+(mb<=Math.min(...lead)?' '+tr('That was the fastest lap of the race.'):'')+(G.me.pen?' '+tr('Includes {0} seconds of penalties.',G.me.pen):'')+(G.wetOn||!isFinite(pbDry())?'':(q=>' '+tr('Next real record to beat: {0}, {1}.',q.n,fmt(q.t)))(nextRec()));
    head('Race result','Place','Driver','Time');R.forEach((k,i)=>{const t=k.done+k.pen;row([i+1,k.D.name+(k.me?tr(' (you)'):''),!k.done?tr('Did not finish'):i?'+'+(t-w.done-w.pen).toFixed(3):fmt(t)],k.me)});$('again').textContent=tr('Race again')}
  else{const ok=G.laps_.filter(l=>l.ok).map(l=>l.t),b=Math.min(...ok),dry=!G.wetOn;$('rh').textContent=ok.length?fmt(b):tr('No counted lap yet');
    if(ok.length&&dry){const p=QUALI.filter(q=>q[1]<=b).length+1;$('rp').textContent=p<11?tr('That would have been P{0} in real 2026 qualifying at Sepang.',p):(q=>tr('{0} seconds slower than {1}\u2019s {2} in {3}.',(b-q.t).toFixed(3),q.n,tr(q.w),q.y))(RECORDS.find(q=>q.t<=b));head('Your lap among the real records','Place','Record','Time');ladder(b,row)}
    else{$('rp').textContent=tr(ok.length?'Laps in the storm this session:':'Stay inside the kerbs for a whole lap and it will count.');head('Laps this session','Lap','Result','Time');$('rt').hidden=!G.laps_.length;G.laps_.forEach((l,i)=>row([i+1,tr(l.ok?'Counted':'Track limits'),fmt(l.t)],l.t===b))}$('again').textContent=tr('Go again')}
  mode='done';share();dlg('res',1);$('again').focus();SOUND.scene('done')}

/* ---------- effects ---------- */
function effects(dt){for(const k of G.cars){const c=k.c;if(Math.abs(c.x-camS.x)>220||Math.abs(c.y-camS.y)>220){k.sk=null;continue}
    const slide=c.surf<2&&c.u>5&&(c.slip>.105||(c.brk>.9&&c.u>22&&!G.wetOn&&c.gLon<-3.2)),bx=c.x-Math.cos(c.psi)*2.5,by=c.y-Math.sin(c.psi)*2.5,nx=-Math.sin(c.psi),ny=Math.cos(c.psi);
    if(slide&&!G.wetOn){if(k.sk)G.skids.push([k.sk[0],k.sk[1],bx,by,nx,ny]);k.sk=[bx,by]}else k.sk=null;if(G.skids.length>900)G.skids.splice(0,100);
    const emit=(col,n,v,life,sz)=>{for(let q=0;q<n;q++)G.parts.push({x:bx+(Math.random()-.5)*2,y:by+(Math.random()-.5)*2,vx:Math.cos(c.psi)*c.u*v+(Math.random()-.5)*5,vy:Math.sin(c.psi)*c.u*v+(Math.random()-.5)*5,l:life,L:life,col,s:sz})};
    if(c.u>10&&G.parts.length<420){if(c.surf===4)emit('200,160,105',2,.45,.8,1.5);else if(c.surf===3&&Math.random()<.6)emit('120,150,70',1,.4,.5,1);else if(G.wetOn&&c.u>25)emit('214,226,236',1,.55,.55,1.8);else if(slide&&c.slip>.13)emit('230,232,235',1,.3,.7,1.4);
      const u=T.kv[c.i];if(!G.wetOn&&c.u>78&&u>.0009&&Math.random()<.25)emit('255,196,90',2,.75,.25,.22)}}
  for(let i=G.parts.length-1;i>=0;i--){const p=G.parts[i];p.l-=dt;if(p.l<=0){G.parts[i]=G.parts[G.parts.length-1];G.parts.pop();continue}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=1-2.5*dt;p.vy*=1-2.5*dt}
  G.shake=Math.max(0,G.shake-dt*3)}

/* ---------- drawing the race ---------- */
function ghostAt(gh,t){if(!gh||!gh.rec.length)return null;const f=t/(gh.k||1)*10-1,i=Math.floor(f);if(i<0||i>=gh.rec.length-1)return null;const a=gh.rec[i],b=gh.rec[i+1],q=f-i;return{x:a[0]+(b[0]-a[0])*q,y:a[1]+(b[1]-a[1])*q,psi:a[2]+wrap(b[2]-a[2])*q,s:a[3]}}
function timeAt(gh,s){const r=gh.rec;let a=0,b=r.length-1;if(s<r[0][3]||s>r[b][3])return null;while(b-a>1){const m=(a+b)>>1;r[m][3]<=s?a=m:b=m}return((a+1+(s-r[a][3])/Math.max(.1,r[b][3]-r[a][3]))/10)*(gh.k||1)}
function draw(dt){const c=G.me.c,port=HH>W,u=c.u,small=Math.min(W,HH)<520;
  const vy=camS.north?.5:port?(document.body.classList.contains('touch')?.62:.7):.76,ahead=(small?56:62)+u*(small?.9:.85);let z=clamp(HH*(camS.north?.5:vy-.1)/ahead,small?2.8:4,small?8:10.5);if(camS.north)z=clamp(z,2.6,6);
  /* Upright phones: after Turn 2 the car eases to the right and the view widens, so the flag on the left fits on screen. */
  const near=port&&!camS.north?clamp((c.s-785)/50,0,1)*clamp((985-c.s)/70,0,1):0,view=near*near*(3-2*near);z*=1-.3*view;
  const k=1-Math.exp(-dt*2.2);camS.z+=(z-camS.z)*k;const dir=u>6?c.psi+Math.atan2(c.v,u):c.psi;camS.a=wrap(camS.a+wrap(dir-camS.a)*(1-Math.exp(-dt*6.5)));
  const fx=camS.north?Math.cos(dir)*u*.35:0,fy=camS.north?Math.sin(dir)*u*.35:0;camS.x=c.x;camS.y=c.y;if(camS.north){camS.fx=(camS.fx||0)+(fx-(camS.fx||0))*k;camS.fy=(camS.fy||0)+(fy-(camS.fy||0))*k;camS.x+=camS.fx;camS.y+=camS.fy}
  const rot=camS.north?0:Math.PI/2-camS.a,sh=calm?0:G.shake*5,Z=camS.z,px=W*(.5+.33*view)+(Math.random()-.5)*sh,py=HH*vy+(Math.random()-.5)*sh,cs=Math.cos(rot),sn=Math.sin(rot),q=DPR*Z;
  g.setTransform(1,0,0,1,0,0);g.fillStyle='#41632f';g.fillRect(0,0,cv.width,cv.height);
  // world to screen: rotate, flip y, scale
  const M=[q*cs,-q*sn,-q*sn,-q*cs];g.setTransform(M[0],M[1],M[2],M[3],px*DPR-(M[0]*camS.x+M[2]*camS.y),py*DPR-(M[1]*camS.x+M[3]*camS.y));
  const scr=(x,y)=>{const a=x-camS.x,b=y-camS.y;return[px+Z*(cs*a-sn*b),py-Z*(sn*a+cs*b)]};
  const rad=Math.hypot(Math.max(px,W-px),Math.max(py,HH-py))/Z,H=62+rad*.35;
  const la=T.pos(c.s+60+u*1.6,0);camS.ahead=la;S.road(g,camS,rad,G.wetOn);S.trackside(g,camS,rad);
  g.strokeStyle='rgba(14,15,18,.42)';g.lineWidth=.42;g.beginPath();for(const s of G.skids){if(Math.abs(s[0]-camS.x)>rad+5||Math.abs(s[1]-camS.y)>rad+5)continue;for(const w of[1.15,-1.15]){g.moveTo(s[0]+s[4]*w,s[1]+s[5]*w);g.lineTo(s[2]+s[4]*w,s[3]+s[5]*w)}}g.stroke();
  if(conf.help!=='none')line(G.me);
  const gh=!G.race&&G.me.lap>0?ghostAt(G.ghost,G.t-G.me.t0):null;if(gh)S.car(g,gh,conf.ghost==='best'?G.me.D:GH,{ghost:1});
  for(const k of G.cars)if(!k.me&&Math.hypot(k.c.x-camS.x,k.c.y-camS.y)<rad+5){if(k.free>0&&!calm&&Math.sin(G.clock*12)>.3)continue;S.car(g,k.c,k.D,{tail:G.wetOn})}
  if(!(G.me.free>0&&!calm&&Math.sin(G.clock*12)>.3))S.car(g,c,G.me.D,{tail:G.wetOn});
  for(const p of G.parts){g.fillStyle=`rgba(${p.col},${(p.l/p.L*(p.s<.5?1:.42)).toFixed(2)})`;g.beginPath();g.arc(p.x,p.y,p.s*(p.s<.5?1:1.5-p.l/p.L*.8),0,7);g.fill()}
  S.tall(g,camS,rad,H);S.gantry(g,camS,H,G.reds);if(!calm){if(G.fly==null)G.fly=0;const ph=(G.clock+26)%55;if(ph<.05||camS.y0==null)camS.y0=c.y+30;S.sky(g,camS,rad,G.clock,G.wetOn)}
  g.setTransform(DPR,0,0,DPR,0,0);
  // signs and name tags stay upright
  g.textAlign='center';g.textBaseline='middle';
  for(const s of S.signs){if(Math.hypot(s.x-camS.x,s.y-camS.y)>rad)continue;const[x,y]=scr(s.x,s.y);if(s.kind==='c'){g.fillStyle='#fbfcf8';g.beginPath();g.arc(x,y,13,0,7);g.fill();g.fillStyle='#10160f'}else{g.fillStyle='#10160f';g.beginPath();g.roundRect(x-16,y-10,32,20,4);g.fill();g.fillStyle='#fbfcf8'}g.font='800 14px Manrope,sans-serif';g.fillText(s.t,x,y+1)}
  const tag=(o,n)=>{const[x,y]=scr(o.x,o.y);g.font='700 13px Manrope,sans-serif';const w=g.measureText(n).width+12,ty=y-Z*3.2-13;g.fillStyle='rgba(9,24,18,.74)';g.beginPath();g.roundRect(x-w/2,ty-10,w,20,6);g.fill();g.fillStyle='#fbfcf8';g.fillText(n,x,ty+1)};
  if(gh&&Math.hypot(gh.x-c.x,gh.y-c.y)>9)tag(gh,conf.ghost==='best'?tr('Your best'):G.refN);
  if(G.race)for(const k of G.cars){if(k.me)continue;const d=Math.hypot(k.c.x-c.x,k.c.y-c.y);if(d>rad)continue;tag(k.c,k.D.name)}
  if(G.wetOn){g.fillStyle='rgba(20,34,48,.26)';g.fillRect(0,0,W,HH);g.strokeStyle='rgba(215,230,240,.34)';g.lineWidth=1;g.beginPath();const n=small?70:150;for(let i=0;i<n;i++){const x=(i*97.3+G.clock*(calm?0:60))%W,y=(i*53.7+G.clock*(calm?0:1500)*(1+i%3*.2))%HH;g.moveTo(x,y);g.lineTo(x-2,y+13+u*.12)}g.stroke()}
}
const GH={sprite:S.carSprite('#fbfcf8','#c2c5ff')};
function line(k){const c=k.c,V=k.V,far=60+c.u*3.1;g.lineWidth=.75;g.lineCap='round';for(let d=10;d<far;d+=6){const s=c.s+d,i=T.at(s),v=V[i],need=(c.u*c.u-v*v)/(2*Math.max(d-6,4)),falling=V[T.at(s+8)]<v-.25;const fade=clamp((far-d)/50,0,1)*.85;
    g.strokeStyle=c.u>v*1.01&&falling?need>17?`rgba(255,74,61,${fade})`:need>8?`rgba(255,190,60,${fade})`:`rgba(216,244,120,${fade})`:c.u>v*1.03?`rgba(255,74,61,${fade})`:`rgba(216,244,120,${fade})`;
    const j=T.at(s+2.6);g.lineWidth=g.strokeStyle.startsWith('rgba(216')?.75:1.3;g.beginPath();g.moveTo(T.lx[i],T.ly[i]);g.lineTo(T.lx[j],T.ly[j]);g.stroke()}g.lineCap='butt'}

/* ---------- display ---------- */
for(let i=0;i<15;i++)$('revs').append(Object.assign(document.createElement('i'),{}));const revI=[...$('revs').children];
const txt=(id,v)=>{const e=$(id);if(e._t!==v){e._t=v;e.textContent=v}};
const ARW={'-1':{h:'M7 30V13q0-8 8-8h4q8 0 8 8v10M21 18l6 6 5-6',s:'M8 30V18q0-7 7-7h14M23 5l6 6-6 6'},1:{h:'M27 30V13q0-8-8-8h-4q-8 0-8 8v10M13 18l-6 6-5-6',s:'M26 30V18q0-7-7-7H5M11 5l-6 6 6 6'}};
const mm={x0:Math.min(...TRACK.x)-55,x1:Math.max(...TRACK.x)+55,y0:Math.min(...TRACK.y)-55,y1:Math.max(...TRACK.y)+55};
const zmin=Math.min(...TRACK.z),zmax=Math.max(...TRACK.z);
function hud(){const k=G.me,c=k.c,R=G.cars.slice().sort((a,b)=>(b.done?1e9-b.done:prog(b))-(a.done?1e9-a.done:prog(a))),p=R.indexOf(k);
  txt('spd',''+Math.round(c.u*3.6));txt('gear',''+c.gear);const f=clamp((c.rpm-7000)/5300,0,1)*15;revI.forEach((e,i)=>{const n=i<f?(i<6?'a':i<11?'b':'c'):'';if(e.className!==n)e.className=n});
  txt('pd',Math.round(c.down/PHYS.G/10)*10+' kg');const sl=T.grad[c.i]*100;txt('ps',(sl>0?'+':sl<0?'-':'')+Math.abs(sl).toFixed(1)+'%');txt('pst',tr(sl>.4?'uphill':sl<-.4?'downhill':'flat'));txt('pg',Math.abs(c.gLat).toFixed(1)+' G');
  if(G.race){txt('pos','P'+(p+1));txt('lapn',tr('Lap {0} of {1}',clamp(k.lap,1,G.laps),G.laps));const ol=$('order');if(ol.children.length!==R.length)ol.replaceChildren(...R.map(()=>{const l=document.createElement('li');for(const t of['span','i','em','b'])l.append(document.createElement(t));l.children[2].style.fontStyle='normal';return l}));
    R.forEach((q,i)=>{const l=ol.children[i],pq=G.pass[prog(q)/20|0],gp=!i?0:q.done&&R[0].done?q.done-R[0].done:pq!=null&&prog(q)>0?G.t-pq:(prog(R[0])-prog(q))/Math.max(25,q.c.u);l.className=q.me?'me':'';l.children[0].textContent=i+1;l.children[1].style.background=q.D.c1;l.children[2].textContent=q.D.name;l.children[3].textContent=i?'+'+Math.min(99.9,gp).toFixed(1):tr('Leader')})}
  else{txt('pos',k.lap>0?tr('Lap {0}',k.lap):tr('Out lap'));txt('lapn',tr(G.valid?'Time attack':'Lap won\u2019t count'))}
  txt('lapt',fmt(G.phase==='lights'||(!G.race&&k.lap<1)?0:G.t-k.t0));txt('last',fmt(k.last));txt('best',fmt(k.best));
  let d='',cl='';if(G.ref&&k.lap>(G.race?1:0)&&!k.done){const t=timeAt(G.ref,c.s);if(t!=null){const q=G.t-k.t0-t;d=sg(q).slice(0,-1);cl=q<0?'up':'dn'}}txt('delta',d);$('delta').className=cl;
  txt('tname',G.refN);txt('ttime',G.refN?fmt(G.refT):'');$('tgt').hidden=!G.refN;$('secs').hidden=!G.refS;for(let q=0;q<3;q++){const v=G.secs[q],e=$('sc'+q);txt('sc'+q,v==null?'S'+(q+1):sg(v).slice(0,-1));const w=v==null?'':v<0?'up':'dn';if(e.className!==w)e.className=w}
  const b=$('boost'),st=c.boost?'on':c.ot&&c.soc>1e5?'ok':'';if(b._s!==st){b._s=st;b.className=st}txt('boost',tr(c.ot?'Overtake':'Boost'));
  const pc=Math.round(c.soc/PHYS.CAR.store*100);txt('batv',pc+'%');$('batf').style.transform=`scaleX(${pc/100})`;const bs=c.ersW<-2e4?'chg':pc<12?'low':'';if($('bat').className!==bs)$('bat').className=bs;$('smi').classList.toggle('on',c.sm);txt('smi',tr(c.sm?'Wings open':'Wings shut'));
  // next corner
  let nc=null,nd=1e9;for(const q of C){let e=q.s-c.s;if(e<-12)e+=L;if(e<nd){nd=e;nc=q}}const show=nd<360&&G.phase==='go'&&G.msgT<=0;$('call').hidden=!show;if(show){const hair=[1,2,9,15].includes(nc.n);$('arrow').setAttribute('d',ARW[nc.dir][hair?'h':'s']);txt('cname','T'+nc.n);const nm=nc.name&&W>600?nc.name+', ':'';txt('cdist',nd>25?nm+Math.round(nd/10)*10+' m':nc.name&&W>600?nc.name:tr('now'))}
  profile2(c);minimap()}
function profile2(c){const e=$('profc'),x=e.getContext('2d'),w=e.width,h=e.height,D=e._d||1;if(!w)return;const bt=13*D,Y=z=>h-bt-(z-zmin)/(zmax-zmin)*(h-bt-11*D)-3*D,X=s=>s/L*w;
  if(!profBg){profBg=document.createElement('canvas');profBg.width=w;profBg.height=h;const b=profBg.getContext('2d');b.beginPath();b.moveTo(0,h-bt);for(let i=0;i<T.n;i+=4)b.lineTo(X(i*T.ds),Y(T.z[i]));b.lineTo(w,Y(T.z[0]));b.lineTo(w,h-bt);b.closePath();b.fillStyle='#2f7a55';b.fill();b.beginPath();for(let i=0;i<T.n;i+=4)b.lineTo(X(i*T.ds),Y(T.z[i]));b.strokeStyle='#fbfcf8';b.lineWidth=1.5*D;b.stroke();b.fillStyle='#b5cdbf';b.font=`700 ${12*D}px Manrope,sans-serif`;b.textAlign='center';let lx=-99;for(const q of C){const z=X(q.s);if(z-lx<15*D)continue;lx=z;b.fillText(q.n,z,h-2*D)}}
  x.clearRect(0,0,w,h);x.drawImage(profBg,0,0);for(const k of G.cars){const s=k.c.s,m=k.me;x.fillStyle=m?'#d8f478':k.D.c1;x.beginPath();x.arc(X(s),Y(T.z[k.c.i]),(m?5:3)*D,0,7);x.fill()}
  x.strokeStyle='#d8f478';x.lineWidth=1.2*D;x.beginPath();x.moveTo(X(c.s),Y(T.z[c.i]));x.lineTo(X(c.s),h-bt);x.stroke()}
function minimap(){const e=$('mapc'),x=e.getContext('2d'),w=e.width,h=e.height,D=e._d||1;if(!w)return;const k=Math.min(w/(mm.x1-mm.x0),h/(mm.y1-mm.y0)),ox=(w-k*(mm.x1-mm.x0))/2,oy=(h-k*(mm.y1-mm.y0))/2,P=(a,b)=>[ox+(a-mm.x0)*k,h-oy-(b-mm.y0)*k];
  if(!mapBg){mapBg=document.createElement('canvas');mapBg.width=w;mapBg.height=h;const b=mapBg.getContext('2d');b.lineJoin='round';b.beginPath();for(let i=0;i<T.n;i+=2)b.lineTo(...P(T.x[i],T.y[i]));b.closePath();b.strokeStyle='#fbfcf8';b.lineWidth=2.6*D;b.stroke();b.strokeStyle='#d8f478';b.lineWidth=4*D;for(const[s0,,s1]of FIA.zones){b.beginPath();for(let s=s0;s<=s1;s+=10)b.lineTo(...P(...T.pos(s,0)));b.globalAlpha=.55;b.stroke();b.globalAlpha=1}}
  x.clearRect(0,0,w,h);x.drawImage(mapBg,0,0);const dot=(a,b,r,col)=>{const p=P(a,b);x.beginPath();x.arc(p[0],p[1],r*D,0,7);x.fillStyle=col;x.fill();x.lineWidth=1.2*D;x.strokeStyle='#0a2a1f';x.stroke()};for(const q of G.cars)if(!q.me)dot(q.c.x,q.c.y,3.6,q.D.c1);dot(G.me.c.x,G.me.c.y,5.4,'#d8f478')}

/* ---------- start screen relief: the circuit as a wall of its own height ---------- */
const rel=$('relief'),rg=rel.getContext('2d');let rw=0,rh=0,yaw=.42,drag=null,rt=0,spin=!calm;
const reliefFit=()=>{const r=rel.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);rw=r.width;rh=r.height;rel.width=rw*d;rel.height=rh*d;rg.setTransform(d,0,0,d,0,0)};
rel.addEventListener('pointerdown',e=>{drag=[e.clientX,yaw];rel.setPointerCapture(e.pointerId)});rel.addEventListener('pointermove',e=>{if(drag)yaw=drag[1]+(e.clientX-drag[0])*.007});for(const q of['pointerup','pointercancel'])rel.addEventListener(q,()=>drag=null);
const ramp=f=>{const a=[[47,132,98],[216,244,120],[232,116,59]],t=clamp(f,0,1)*2,i=Math.min(1,t|0),q=t-i;return a[i].map((v,j)=>v+(a[i+1][j]-v)*q)};
const spinSay=()=>{$('rspin').setAttribute('aria-label',tr(spin?'Stop the circuit turning':'Start the circuit turning'));$('rpi').setAttribute('d',spin?'M7 4v12M13 4v12':'M6 4l10 6-10 6z')};spinSay();
$('rspin').onclick=()=>{spin=!spin;spinSay()};$('rl').onclick=()=>yaw-=.35;$('rr').onclick=()=>yaw+=.35;
function relief(dt){if(!rw)return;if(spin){if(!drag)yaw+=dt*.05;rt+=dt}const cy=Math.cos(yaw),sy=Math.sin(yaw),tilt=.56,k=Math.min(rw/1290,rh/1010),cx=rw/2,c0=rh*.53,mx=28,my=40;
  const P=(x,y,z)=>{const a=x-mx,b=y-my,X=a*cy-b*sy,Y=a*sy+b*cy;return[cx+X*k,c0-Y*k*tilt-z*k*.83,Y]};
  rg.clearRect(0,0,rw,rh);const N=T.n,st=6,q=[],ZX=6,base=-24;for(let i=0;i<N;i+=st){const j=(i+st)%N,z0=(T.z[i]-zmin)*ZX,z1=(T.z[j]-zmin)*ZX;const e=(i,d)=>[T.x[i]-T.ty[i]*d,T.y[i]+T.tx[i]*d];const wd=10,a=e(i,wd),b=e(j,wd),c=e(j,-wd),d=e(i,-wd);q.push({y:P(T.x[i],T.y[i],0)[2],f:(T.z[i]-zmin)/(zmax-zmin),a,b,c,d,z0,z1})}
  rg.fillStyle='#0a2a1f';rg.beginPath();q.forEach((o,i)=>{const p=P((o.a[0]+o.d[0])/2,(o.a[1]+o.d[1])/2,base-20);i?rg.lineTo(p[0],p[1]):rg.moveTo(p[0],p[1])});rg.closePath();rg.fill();
  const poly=(...p)=>{rg.beginPath();p.forEach((z,i)=>i?rg.lineTo(z[0],z[1]):rg.moveTo(z[0],z[1]));rg.closePath();rg.fill()};
  q.sort((a,b)=>b.y-a.y);for(const o of q){const col=ramp(o.f),dk=col.map(v=>v*.42|0);for(const[u,v]of[[o.a,o.b],[o.d,o.c]]){rg.fillStyle=`rgb(${dk})`;poly(P(u[0],u[1],o.z0),P(v[0],v[1],o.z1),P(v[0],v[1],base),P(u[0],u[1],base))}rg.fillStyle=rg.strokeStyle=`rgb(${col.map(v=>v|0)})`;rg.lineWidth=.7;poly(P(...o.a,o.z0),P(...o.b,o.z1),P(...o.c,o.z1),P(...o.d,o.z0));rg.stroke()}
  // a car on a pole-pace lap
  const f=(rt*4%poleSim.time)*10|0,r=poleSim.rec[Math.min(f,poleSim.rec.length-1)];if(r){const p=P(r[0],r[1],(T.val(T.z,r[3])-zmin)*ZX+10);rg.fillStyle='#fff';rg.beginPath();rg.arc(p[0],p[1],6,0,7);rg.fill()}
  rg.textAlign='center';rg.font=`800 ${rw<500?13:15}px Manrope,sans-serif`;const lab=(s,t,up)=>{const i=T.at(s),p=P(T.x[i],T.y[i],(T.z[i]-zmin)*ZX),w=rg.measureText(t).width+16,y=p[1]-up,lx=clamp(p[0],w/2+4,rw-w/2-4);rg.strokeStyle='#fbfcf8';rg.lineWidth=1.5;rg.beginPath();rg.moveTo(p[0],p[1]);rg.lineTo(p[0],y);rg.stroke();rg.fillStyle='#fbfcf8';rg.beginPath();rg.roundRect(lx-w/2,y-13,w,25,7);rg.fill();rg.fillStyle='#10160f';rg.fillText(t,lx,y+4.5)};
  const lo=TRACK.z.indexOf(zmin)*5,hi=TRACK.z.indexOf(zmax)*5,up=rw<500?20:34;lab(lo,tr('Lowest, 0 m'),up);lab(hi,tr('Highest, +22 m'),up);lab(640,tr('Turn {0}',1),up);lab(5175,tr('Turn {0}',15),up);if(rw>=500)lab(3170,tr('Turn {0}',9),up)}

/* ---------- main loop ---------- */
let lastF=0,acc=0,hudT=0,slowN=0,frames=0;
function advance(dt){acc=Math.min(acc+dt,.1);while(acc>=DT){tick(DT);acc-=DT}
  if(G.msgT>0){G.msgT-=dt;if(G.msgT<=0)$('msg').textContent=''}
  if(G.endT){G.endT-=dt;if(G.endT<=0){G.endT=0;finish()}}}
function frame(t){requestAnimationFrame(frame);const dt=lastF?Math.min((t-lastF)/1000,.1):1/60;lastF=t;
  if(mode==='menu'){relief(dt);return}if(!G)return;
  if(mode==='run'){advance(dt*G.slow);if(!G)return;effects(dt);draw(dt);hudT+=dt;if(hudT>.05){hudT=0;hud()}
    let near=null;const m=G.me.c;for(const k of G.cars)if(!k.me){const dx=k.c.x-m.x,dy=k.c.y-m.y,d=Math.hypot(dx,dy);if(d<70&&(!near||d<near.d))near={c:k.c,d,dx,dy}}
    // side it is on, and how fast it closes in (for the change in pitch as it goes by)
    if(near){const q=near.d||1,w=o=>[o.u*Math.cos(o.psi)-o.v*Math.sin(o.psi),o.u*Math.sin(o.psi)+o.v*Math.cos(o.psi)],a=w(m),b=w(near.c);near.p=(near.dx*Math.sin(m.psi)-near.dy*Math.cos(m.psi))/Math.max(q,6);near.v=-((b[0]-a[0])*near.dx+(b[1]-a[1])*near.dy)/q}
    if(mode==='run'){SOUND.update(m,near,G.wetOn)}
    // lower the drawing resolution if this device can't keep up
    frames++;if(dt>.026)slowN++;if(frames>=120){if(slowN>60&&qual>.5){qual=Math.max(.5,qual-.2);fit()}frames=slowN=0}}}
fit();reliefFit();if(document.fonts)document.fonts.ready.then(()=>{profBg=null});requestAnimationFrame(frame);
if(location.hash==='#test')window.FNGP={mine,who,setName,RECORDS,SEC,pbDry,store,get G(){return G},get mode(){return mode},T,S,begin,advance,draw,hud,effects,camS,keys,pilot,finish,pause,resume,touch(v){steerT=v},steer:()=>steerK};}
