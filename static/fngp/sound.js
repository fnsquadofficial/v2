/* Engine, tyres and rain, made live with Web Audio. Starts on the first tap or key. */
const SOUND=(()=>{let C=null,o={},on=true;
const init=()=>{if(C)return;try{C=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  const master=C.createGain();master.gain.value=0;const comp=C.createDynamicsCompressor();master.connect(comp);comp.connect(C.destination);
  // V6 four-stroke: three firings per turn, so the 6th harmonic of the half-speed cycle is strongest
  const N=40,re=new Float32Array(N),im=new Float32Array(N);for(let k=1;k<N;k++)im[k]=(k%6===0?1:k%3===0?.45:.13)/Math.pow(k/3,.75);
  const wave=C.createPeriodicWave(re,im);
  const engine=()=>{const a=C.createOscillator(),b=C.createOscillator(),sh=C.createWaveShaper(),lp=C.createBiquadFilter(),g=C.createGain();a.setPeriodicWave(wave);b.setPeriodicWave(wave);b.detune.value=9;
    const cv=new Float32Array(512);for(let i=0;i<512;i++){const x=i/256-1;cv[i]=Math.tanh(2.6*x)}sh.curve=cv;lp.type='lowpass';lp.Q.value=.8;g.gain.value=0;a.connect(sh);b.connect(sh);sh.connect(lp);lp.connect(g);g.connect(master);a.start();b.start();return{a,b,lp,g}};
  const buf=C.createBuffer(1,C.sampleRate*2,C.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const noise=(type,f,q)=>{const s=C.createBufferSource();s.buffer=buf;s.loop=true;const b=C.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;const g=C.createGain();g.gain.value=0;s.connect(b);b.connect(g);g.connect(master);s.start();return{b,g}};
  o={master,me:engine(),other:engine(),wind:noise('bandpass',700,.5),skid:noise('bandpass',1150,5),rough:noise('lowpass',160,1),rain:noise('highpass',2600,.3)};
  const t=C.createOscillator(),tg=C.createGain();t.type='sine';tg.gain.value=0;t.connect(tg);tg.connect(master);t.start();o.turbo={t,tg}};
const set=(p,v,k=.03)=>p.setTargetAtTime(v,C.currentTime,k);
return{init(){init();C&&C.state==='suspended'&&C.resume().catch(()=>{})},
  get on(){return on},set on(v){on=v;if(C)set(o.master.gain,v?o.level||0:0)},
  update(c,near,wet,live){if(!C)return;o.level=live?.55:0;set(o.master.gain,on?o.level:0,.08);if(!live)return;
    const f=c.rpm/120,t=c.thr;set(o.me.a.frequency,f,.015);set(o.me.b.frequency,f*1.003,.015);set(o.me.lp.frequency,500+t*3600+c.rpm*.16);set(o.me.g.gain,c.shift>0?.05:.1+t*.17,.012);
    set(o.turbo.t.frequency,2200+c.rpm*.42,.08);set(o.turbo.tg.gain,.006+t*.012,.1);
    set(o.wind.g.gain,Math.min(.2,c.u*c.u/52000));set(o.wind.b.frequency,400+c.u*9);
    set(o.skid.g.gain,c.surf<2&&c.u>8?Math.max(0,Math.min(.16,(c.slip-.085)*2.4)):0,.05);
    set(o.rough.g.gain,c.surf&&c.u>3?(c.surf===1?.5:.75)*Math.min(1,c.u/30):0,.03);set(o.rain.g.gain,wet?.05:0,.3);
    if(near){set(o.other.a.frequency,near.c.rpm/120);set(o.other.b.frequency,near.c.rpm/119);set(o.other.lp.frequency,1500);set(o.other.g.gain,.13*Math.max(0,1-near.d/70),.08)}else set(o.other.g.gain,0,.1)},
  beep(f=440,len=.16,v=.2){if(!C||!on)return;const a=C.createOscillator(),g=C.createGain();a.frequency.value=f;a.type='triangle';g.gain.setValueAtTime(v,C.currentTime);g.gain.exponentialRampToValueAtTime(.001,C.currentTime+len);a.connect(g);g.connect(C.destination);a.start();a.stop(C.currentTime+len)},
  thud(v){if(!C||!on)return;const s=C.createBufferSource();s.buffer=o.wind.b.context.createBuffer(1,4000,C.sampleRate);const d=s.buffer.getChannelData(0);for(let i=0;i<4000;i++)d[i]=(Math.random()*2-1)*(1-i/4000)**3;const g=C.createGain();g.gain.value=Math.min(.6,v);s.connect(g);g.connect(o.master);s.start()}}})();
