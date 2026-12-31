/* All sound in the game comes from real recordings: sounds.mp3 holds the clips, music.mp3 the soundtrack.
   Sources and licences are listed in index.html ("How real is it?"). tools/sound/make_sounds.py cuts them and writes CLIPS:
   name:[start, length, and for engine loops the engine speed on the recording]. Files load on the first tap or key. */
const CLIPS={idle:[0.25,3.2946,3133],mid:[3.8946,1.156,7432],high:[5.4006,0.7156,9520],near:[6.4662,0.8631,9910],up:[7.5293,0.173,10280],pop:[7.9023,0.041],kerbs:[8.2933,1.6,20],kerbf:[10.2433,1.2,50],thud:[11.6433,0.092],skid:[12.0853,1.5373],lock:[13.8226,0.77],gravel:[14.9426,4.9873],grass:[20.2799,3.0712],road:[23.7011,4.1905],crash:[28.0916,2.24],metal:[30.5316,1.44],knock:[32.1716,0.45],light:[32.8216,0.558],rain:[33.7296,7.4824],thunder:[41.412,8.7],radio:[50.312,1.0913]};
const MUSIC_LEN=44.13794;
const SOUND=(()=>{let C=null,S=null,M=null,o={},on=true,music=true,scene='menu',V={},lastLock=0,nextThunder=0,failed=false,rev=4200,lastRev=4200,gear=1,blip=-9,cut=-9,nCar=null,nGear=1,onKerb=false,push=0,lift=0,wasThr=0,wasBrk=false,mSrc=null;
const LEVEL={menu:0,run:1,pause:0,done:0},MUSIC={menu:.55,run:.34,pause:.2,done:.5},clamp=(x,a,b)=>x<a?a:x>b?b:x,ease=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const set=(p,v,k=.03)=>p.setTargetAtTime(v,C.currentTime,k),gain=(to,v=0)=>{const g=C.createGain();g.gain.value=v;g.connect(to);return g},pan=to=>{if(!C.createStereoPanner)return null;const p=C.createStereoPanner();p.connect(to);return p};
const get=f=>fetch(f).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>new Promise((y,n)=>{const p=C.decodeAudioData(b,y,n);p&&p.catch&&p.catch(()=>{})}));
// a clip that repeats: the file has a run-in and run-out around each loop, so the joins stay clean on every browser
const looped=(name,to)=>{const[t,len]=CLIPS[name],s=C.createBufferSource(),g=gain(to);s.buffer=S;s.loop=true;s.loopStart=t;s.loopEnd=t+len;s.connect(g);s.start(0,t+Math.random()*len*.9);return{s,g,rpm:CLIPS[name][2]}};
// one V6: four recordings at four engine speeds, each re-pitched to the car's revs and blended into the next
const engine=to=>{const lp=C.createBiquadFilter(),g=gain(to);lp.type='lowpass';lp.Q.value=.5;lp.connect(g);const L=['idle','mid','high','near'].map(n=>looped(n,lp));
  return{g,lp,run(rpm,thr,rate=1){const a=ease(3700,5600,rpm),b=ease(8000,9900,rpm),w=[Math.cos(a*Math.PI/2),Math.sin(a*Math.PI/2)*Math.cos(b*Math.PI/2),Math.sin(b*Math.PI/2)*(1-.45*thr),Math.sin(b*Math.PI/2)*(.25+.75*thr)];
    L.forEach((q,i)=>{set(q.s.playbackRate,clamp(rpm/q.rpm*rate,.2,3),.016);set(q.g.gain,w[i],.03)})}}};
function build(){V.me=engine(o.fx);o.pan=pan(o.fx);V.other=engine(o.pan||o.fx);for(const n of['skid','gravel','grass','road','rain'])V[n]=looped(n,o.fx);
  // tyres working hard under braking: the same tyre recording, lower and duller
  const f=C.createBiquadFilter();f.type='lowpass';f.frequency.value=900;f.connect(o.fx);V.brake=looped('skid',f);V.brake.s.playbackRate.value=.62;
  o.kp=pan(o.fx);V.kerbs=looped('kerbs',o.kp||o.fx);V.kerbf=looped('kerbf',o.kp||o.fx)}
function tune(){if(!M||mSrc)return;mSrc=C.createBufferSource();mSrc.buffer=M;mSrc.loop=true;mSrc.loopStart=.15;mSrc.loopEnd=.15+MUSIC_LEN;mSrc.connect(o.mlp);mSrc.start(0,.15)}
const wantMusic=()=>{if(music&&!o.mReq){o.mReq=1;get('music.mp3').then(b=>{M=b;tune();mix()}).catch(()=>{o.mReq=0})}};
function mix(k=.12){if(!C)return;set(o.master.gain,on?1:0,.03);set(o.fx.gain,LEVEL[scene],k);set(o.mus.gain,music?MUSIC[scene]:0,scene==='run'?.5:.25);set(o.mlp.frequency,scene==='pause'?700:16000,.2)}
function init(){if(!C){try{C=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
    const comp=C.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=6;comp.attack.value=.004;comp.release.value=.2;
    // a soft ceiling, so a crash on top of a full-throttle engine never crackles
    const top=C.createWaveShaper(),cv=new Float32Array(1025);for(let i=0;i<1025;i++)cv[i]=.95*Math.tanh((i/512-1)*2.2);top.curve=cv;const trim=gain(top,.3);comp.connect(trim);top.connect(C.destination);o.master=gain(comp);o.fx=gain(o.master);o.ui=gain(o.master,1);o.mus=gain(o.master);o.mlp=C.createBiquadFilter();o.mlp.type='lowpass';o.mlp.connect(o.mus);
    get('sounds.mp3').then(b=>{S=b;build()}).catch(()=>{failed=true});wantMusic();mix()}
  if(C.state!=='running'&&!document.hidden)C.resume().catch(()=>{})}
for(const e of['pointerdown','pointerup','keydown'])addEventListener(e,init,{passive:true});
document.addEventListener('visibilitychange',()=>{if(C)document.hidden?C.suspend().catch(()=>{}):C.resume().catch(()=>{})});
// one clip, once. v: loudness, rate: pitch and speed, p: -1 left to 1 right
function play(name,v=1,rate=1,p=0,to=o.fx){if(!S||!on||!CLIPS[name])return;const[t,len]=CLIPS[name],s=C.createBufferSource(),g=C.createGain(),q=p&&pan(to);s.buffer=S;s.playbackRate.value=rate;g.gain.value=v;s.connect(g);g.connect(q||to);if(q)q.pan.value=clamp(p,-1,1);s.start(0,t,len)}
return{init,get ready(){return!!S||!on||!C||failed},play:(n,v,r,p)=>play(n,v,r,p),ui:(n,v,r)=>play(n,v,r,0,o.ui),
  get on(){return on},set on(v){on=v;mix()},get music(){return music},set music(v){music=v;if(C&&v)wantMusic();mix()},
  scene(s){scene=s;mix();if(s!=='run')nextThunder=0},
  // every frame: c is your car, near the closest rival with its distance and side
  update(c,near,wet){if(!S||scene!=='run')return;const t=C.currentTime,u=c.u,thr=c.thr;
    // off the line: held at 11,700 on the grid, the revs sag as the clutch bites (nothing electric spins a 2026 turbo), then climb with the car
    const clutch=c.gear<3&&thr>.2&&u<30?7200*(1-ease(16,30,u)):0,goal=Math.max(c.rpm,clutch);rev=goal<rev&&u>.3&&u<24&&thr>.2?rev+(goal-rev)*.045:goal;
    // gears. Up: a real F1 upshift, pitched to the revs, while the engine cuts. Down: the revs are thrown up past the new gear and fall back, with a crack from the exhaust
    const steps=c.gear-gear;if(steps>0&&u>8){cut=t;play('up',.6,clamp(lastRev/CLIPS.up[2],.7,1.4))}else if(steps<0&&u>12){blip=t;push=c.brk>.1||thr<.1?1100:500;if(thr<.3)play('pop',.45+Math.random()*.35,.75+Math.random()*.2)}gear=c.gear;lastRev=rev;
    const flare=push*Math.max(0,1-(t-blip)/.16);V.me.run(rev+flare,thr);
    // lifting off: no motor on the turbo to muffle the exhaust any more, so it stays open and breaks up for a moment
    if(thr<.15&&wasThr>.6)lift=t;wasThr=thr;
    const rough=thr<.15?Math.max(0,1-(t-lift)/.9)*Math.random()*.3:0;
    set(V.me.lp.frequency,2100+thr*7400+rev*.32,.04);set(V.me.g.gain,t-cut<.05?.16:t-blip<.09?.95:(.5+thr*.36)*(1-rough),.012);
    set(V.road.g.gain,c.surf<3?Math.min(.55,u*u/9000):.15,.08);set(V.road.s.playbackRate,.7+u/75,.1);
    const slide=c.surf<2&&u>8?clamp((c.slip-.085)*7,0,.75):0;set(V.skid.g.gain,wet?slide*.3:slide,.05);set(V.skid.s.playbackRate,.82+u/210,.08);
    const hard=c.brk*clamp((u-15)/40,0,1)*(c.surf<2?1:0);set(V.brake.g.gain,wet?hard*.12:hard*.4,.05);
    if(c.brk>.85&&!wasBrk&&u>45&&!wet&&t-lastLock>7){lastLock=t;play('lock',.32,.95+Math.random()*.12)}wasBrk=c.brk>.5;
    const roll=clamp(u/22,0,1);set(V.gravel.g.gain,c.surf===4?1.1*roll:0,.03);set(V.gravel.s.playbackRate,.8+u/90,.1);
    set(V.grass.g.gain,c.surf===3?.95*roll:c.surf===2?.3*roll:0,.025);set(V.grass.s.playbackRate,.8+u/80,.03);
    // kerbs: one real tyre hit for every ridge, so the rattle speeds up with the car. It comes from the side that is on the kerb
    const l=c.sl===1,r=c.sr===1,k=(l||r)&&c.surf<3&&u>3?(.35+.65*clamp(u/60,0,1))*(l&&r?1.15:1):0,q=ease(24,38,u);if(k&&!onKerb&&u>12)play('thud',.5+u/110,.75+Math.random()*.2,l&&r?0:l?-.4:.4);onKerb=!!k;
    set(V.kerbs.g.gain,k*Math.cos(q*Math.PI/2),.012);set(V.kerbf.g.gain,k*Math.sin(q*Math.PI/2),.012);set(V.kerbs.s.playbackRate,clamp(u/20,.25,2),.02);set(V.kerbf.s.playbackRate,clamp(u/50,.4,2),.02);if(o.kp&&k)set(o.kp.pan,l&&r?0:l?-.4:.4,.02);
    set(V.rain.g.gain,wet?.42:0,.4);
    if(wet){if(!nextThunder)nextThunder=t+6+Math.random()*10;if(t>nextThunder){nextThunder=t+22+Math.random()*30;play('thunder',.8+Math.random()*.4,.9+Math.random()*.2,Math.random()-.5)}}
    if(near){if(nCar===near.c&&near.c.gear>nGear)play('up',.5*Math.max(0,1-near.d/60),clamp(near.c.rpm/CLIPS.up[2],.7,1.4),near.p);nCar=near.c;nGear=near.c.gear;V.other.run(near.c.rpm,near.c.thr,1+clamp(near.v/340,-.25,.25));set(V.other.lp.frequency,900+7000*Math.max(0,1-near.d/60),.06);set(V.other.g.gain,.62*Math.max(0,1-near.d/70)**1.4,.08);if(o.pan)set(o.pan.pan,clamp(near.p,-.85,.85),.06)}else set(V.other.g.gain,0,.1)},
  hit(v){const k=clamp(v,0,1);if(k>.45)play('crash',.5+k*.7,.95+Math.random()*.1);if(k>.25)play('metal',k*.8,.9+Math.random()*.2);else play('knock',.35+k*1.6,.9+Math.random()*.25)}}})();
