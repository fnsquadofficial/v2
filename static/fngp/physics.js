/* Car and circuit physics. Runs in the browser and in Node (tools/laptime.cjs), no drawing here.
   Units: metres, seconds, kilograms, newtons. x east, y north, angles anticlockwise, + = left. */
const PHYS=(()=>{
const G=9.81,PI2=Math.PI*2,clamp=(x,a,b)=>x<a?a:x>b?b:x,wrap=a=>{a=(a+Math.PI)%PI2;return(a<0?a+PI2:a)-Math.PI};

/* ---------- circuit ---------- */
function makeTrack(T){
  const n0=T.x.length,K=2,n=n0*K,ds=T.len/n,F=()=>new Float64Array(n);
  const cr=(A,i,t)=>{const p=A[(i+n0-1)%n0],a=A[i],b=A[(i+1)%n0],c=A[(i+2)%n0];return .5*(2*a+(b-p)*t+(2*p-5*a+4*b-c)*t*t+(3*a-p-3*b+c)*t*t*t)};
  const o={n,ds,len:T.len};
  for(const k of['x','y','wl','wr','z','line']){o[k]=F();for(let i=0;i<n;i++)o[k][i]=cr(T[k],i/K|0,i%K/K)}
  o.h=F();o.tx=F();o.ty=F();o.grad=F();o.kv=F();o.k=F();
  const m=(i)=>(i+n)%n;
  for(let i=0;i<n;i++){const a=m(i-1),b=m(i+1),dx=o.x[b]-o.x[a],dy=o.y[b]-o.y[a],l=Math.hypot(dx,dy);o.tx[i]=dx/l;o.ty[i]=dy/l;o.h[i]=Math.atan2(dy,dx);
    o.grad[i]=(o.z[m(i+4)]-o.z[m(i-4)])/(8*ds);o.kv[i]=(o.z[m(i+10)]-2*o.z[i]+o.z[m(i-10)])/(100*ds*ds)}
  for(let i=0;i<n;i++)o.k[i]=wrap(o.h[m(i+2)]-o.h[m(i-2)])/(4*ds);
  // Turn 15 was rebuilt in 2016 with reverse camber. 3% is an estimate; every other corner is treated as flat.
  o.camber=F();for(let i=0;i<n;i++){const s=i*ds;if(s>5110&&s<5230)o.camber[i]=.03*Math.min(1,(s-5110)/25,(5230-s)/25)}
  o.at=s=>m(Math.floor(((s%T.len)+T.len)%T.len/ds));
  // nearest point on the centre line, searching around the last known index
  o.locate=(c,x,y,wide)=>{let bi=c.i|0,bd=1e12;const w=wide?n>>1:14;for(let j=-w;j<=w;j++){const i=m((c.i|0)+j),dx=x-o.x[i],dy=y-o.y[i],d=dx*dx+dy*dy;if(d<bd){bd=d;bi=i}}
    const dx=x-o.x[bi],dy=y-o.y[bi];c.i=bi;c.s=((bi*ds+dx*o.tx[bi]+dy*o.ty[bi])%T.len+T.len)%T.len;c.d=-dx*o.ty[bi]+dy*o.tx[bi]};
  o.pos=(s,d)=>{const f=((s%T.len)+T.len)%T.len/ds,i=Math.floor(f)%n,j=(i+1)%n,t=f-Math.floor(f),L=(A)=>A[i]+(A[j]-A[i])*t;const nx=-L(o.ty),ny=L(o.tx);return[L(o.x)+nx*d,L(o.y)+ny*d]};
  o.val=(A,s)=>{const f=((s%T.len)+T.len)%T.len/ds,i=Math.floor(f)%n,t=f-Math.floor(f);return A[i]+(A[(i+1)%n]-A[i])*t};
  // racing line geometry
  const lx=F(),ly=F();for(let i=0;i<n;i++){lx[i]=o.x[i]-o.ty[i]*o.line[i];ly[i]=o.y[i]+o.tx[i]*o.line[i]}
  o.lx=lx;o.ly=ly;o.lds=F();o.lk=F();const kk=F(),W=5;
  for(let i=0;i<n;i++)o.lds[i]=Math.hypot(lx[m(i+1)]-lx[i],ly[m(i+1)]-ly[i]);
  for(let i=0;i<n;i++){const a=m(i-W),b=m(i+W),h1=Math.atan2(ly[i]-ly[a],lx[i]-lx[a]),h2=Math.atan2(ly[b]-ly[i],lx[b]-lx[i]);kk[i]=wrap(h2-h1)/(W*ds*1.0)}
  for(let i=0;i<n;i++){let q=0;for(let j=-3;j<=3;j++)q+=kk[m(i+j)];o.lk[i]=q/7}
  return o;
}

/* ---------- car: 2026 Formula 1 rules ----------
   From the FIA technical regulations, section C issue 20: 726 kg plus tyres in qualifying (tyres about 46 kg), 724 kg plus tyres in
   the race, 3.4 m wheelbase, at least 44% of the mass on the front axle, 8 gears, 350 kW electric motor, 4 MJ battery swing,
   fuel flow 3000 MJ/h. The FIA gives about 400 kW for the engine. Grip, downforce and drag are secret, so they are fitted to the
   official 2026 Sepang sector times and speeds by tools/fit26.cjs. */
const CAR={mass:772,raceMass:770,L:3.4,a:1.87,b:1.53,Iz:940,hL:.083,ice:400e3,ers:350e3,store:4e6,cut:285,Cr:.012,
  mu0:2.056,eff:.92,brakeK:.74,ks:.017,B:15.7,Br:18,C:1.5,aeroF:.44,
  // measured from the timing data of Verstappen's 2026 Sepang pole lap (OpenF1): engine rpm per km/h in each gear, and where he shifts up
  ratio:[115,94.5,76.5,63.2,53.7,45.8,40.2,35.9],up:[12500,12300,12250,12150,12050,11900,11700],down:10700,
  wings:{low:{cl:.86,cd:.88,name:'Low'},mid:{cl:1,cd:1,name:'Sepang'},high:{cl:1.09,cd:1.12,name:'High'}},cl:4.76,cd:1.25,
  // Straight Mode: the front and rear wings open
  smCd:.79,smCl:.55,trac:.66};
for(const w of Object.values(CAR.wings)){w.cl0=w.cl;w.cd0=w.cd}
const setAero=()=>{for(const w of Object.values(CAR.wings)){w.cl=w.cl0*CAR.cl;w.cd=w.cd0*CAR.cd}};setAero();
/* Most electric power allowed at a speed in km/h, article C5.2.8. Overtake keeps full power up to 337 km/h. */
const ersCap=(k,ot)=>1e3*(ot?clamp(7100-20*k,0,350):k<340?Math.min(350,1800-5*k):Math.max(0,6900-20*k));
/* What the car uses by itself: full power out of the corners, then it saves the battery at the end of the straights. */
const ersAuto=(k,cut)=>ersCap(k,false)*clamp((cut-k)/14+.5,0,1);
const RHO=1.165; // warm air, about 30 °C near sea level

const muAt=(c,Fz,F0)=>CAR.mu0*(1-c*(Math.max(Fz,0)/F0-1));

/* Fastest speed at every point of the racing line for a given grip, wing and mass. */
function profile(T,{mu=1,wing='mid',mass=CAR.mass,wet=false,cut=0,ice=1}={}){
  const n=T.n,v=new Float64Array(n),W=CAR.wings[wing],ds=T.lds;
  const N=(i,u)=>Math.max(.1*mass*G,mass*(G+u*u*T.kv[i])+.5*RHO*W.cl*u*u);
  const grip=(i,u)=>{const f=N(i,u);return CAR.eff*mu*muAt(CAR.ks,f,mass*G)*f};
  for(let i=0;i<n;i++){const k=Math.abs(T.lk[i])+1e-6;let u=100;for(let q=0;q<40;q++){const cam=-T.camber[i]*G*mass;const t=Math.sqrt(Math.max(1,(grip(i,u)+cam)/(mass*k)));u+=(Math.min(t,100)-u)*.5}v[i]=u}
  const pw=u=>CAR.ice*ice+(cut?ersAuto(u*3.6,cut):ersCap(u*3.6,false))*.95;
  for(let pass=0;pass<2;pass++)for(let i=0;i<n;i++){const j=(i+1)%n,u=v[i],g=grip(i,u),lat=mass*u*u*Math.abs(T.lk[i]);
    const cd=W.cd*(inSM(i*T.ds,wet)?CAR.smCd:1),fr=Math.sqrt(Math.max(0,g*g-lat*lat));
    const F=Math.min(pw(u)/Math.max(u,8),fr*.62*CAR.trac)-.5*RHO*cd*u*u-CAR.Cr*N(i,u)-mass*G*T.grad[i];
    const w=Math.sqrt(Math.max(9,u*u+2*F/mass*ds[i]));if(w<v[j])v[j]=w}
  for(let pass=0;pass<2;pass++)for(let i=n-1;i>=0;i--){const j=(i+1)%n,u=v[j],g=grip(j,u),lat=mass*u*u*Math.abs(T.lk[j]);
    const F=Math.sqrt(Math.max(0,g*g-lat*lat))*CAR.brakeK*.97+.5*RHO*W.cd*u*u+mass*G*T.grad[j];
    const w=Math.sqrt(u*u+2*F/mass*ds[i]);if(w<v[i])v[i]=w}
  let t=0;for(let i=0;i<n;i++)t+=ds[i]*2/(v[i]+v[(i+1)%n]);
  v.time=t;return v;
}
/* From the FIA circuit map for the 2026 race at Sepang (document 7, 1 October 2026), in metres from the finish line.
   Straight Mode zones start at the first number, or at the second in the wet, and end at the third. */
const FIA={sectors:[1435,3274],trap:4913,detect:5188,activate:5235,zones:[[5300,5320,5543+538],[1199,1240,1506],[2773,2802,3085],[4332,4347,5045]]};
const inSM=(s,wet)=>FIA.zones.some(z=>{const a=z[wet?1:0],b=z[2];return(s>=a&&s<=b)||(s+5543>=a&&s+5543<=b)});

function makeCar(o={}){return Object.assign({x:0,y:0,psi:0,u:0,v:0,r:0,ax:0,i:0,s:0,d:0,gear:1,rpm:4000,steer:0,thr:0,brk:0,sm:false,delta:0,mass:CAR.mass,wing:'mid',
  soc:CAR.store,rec:0,recMax:7.5e6,cut:CAR.cut,boost:false,ot:false,ersW:0,
  mu:1,tow:0,dirty:0,help:1,down:0,gLat:0,gLon:0,slip:0,surf:0,shift:0},o)}
function place(T,c,s,d,u=0){const p=T.pos(s,d);c.x=p[0];c.y=p[1];c.i=T.at(s);c.psi=T.h[c.i];c.u=u;c.v=c.r=c.ax=c.delta=0;c.gear=1;c.sm=false;T.locate(c,c.x,c.y)}

/* surface under a point d metres left of the centre line: 0 asphalt, 1 kerb, 2 run-off, 3 grass, 4 gravel */
const GRIP=[1,.96,.93,.42,.36],DRAG=[0,0,.0,.06,.42];

/* One physics step. inp.steer -1..1 asks for a share of the cornering force the tyres have right now. */
function step(T,c,inp,dt){
  const W=CAR.wings[c.wing],i=c.i,u=c.u,U=Math.max(u,.5),m=c.mass;
  c.sm=u>30&&inp.thr>.3&&!inp.brk&&c.surf<2&&inSM(c.s,c.wet);
  const cd=W.cd*(c.sm?CAR.smCd:1)*(1-.28*c.tow),cl=W.cl*(c.sm?CAR.smCl:1)*(1-.12*c.dirty);
  const q=.5*RHO*u*u,down=q*cl,rel=wrap(c.psi-T.h[i]),cr=Math.cos(rel),sr=Math.sin(rel);
  const Fz=Math.max(.1*m*G,m*(G+u*u*T.kv[i]*cr*cr)+down);
  const half=.85;const sl=T.surf(i,c.d+half),sR=T.surf(i,c.d-half);c.surf=Math.max(sl,sR);c.sl=sl;c.sr=sR;
  const gs=(GRIP[sl]+GRIP[sR])/2*c.mu*(c.wet&&Math.max(sl,sR)===1?.85:1),off=(DRAG[sl]+DRAG[sR])/2;
  const tr=m*c.ax*CAR.hL,mech=Fz-down;
  const Nf=Math.max(200,mech*CAR.b/CAR.L+down*CAR.aeroF-tr),Nr=Math.max(200,mech*CAR.a/CAR.L+down*(1-CAR.aeroF)+tr);
  const f0=m*G*CAR.b/CAR.L,r0=m*G*CAR.a/CAR.L;
  const Df=gs*muAt(CAR.ks,Nf,f0)*Nf,Dr=gs*muAt(CAR.ks,Nr,r0)*Nr*1.03;
  const ayMax=Math.min(Df*CAR.L/CAR.b,Dr*CAR.L/CAR.a)/m;c.ayMax=ayMax;
  c.steer=inp.steer;c.thr=inp.thr;c.brk=inp.brk;
  // steering
  const rGeo=u*Math.tan(.36)/CAR.L,rMax=Math.min(ayMax/U,rGeo);
  const want=inp.steer*rMax,bf=Math.atan2(c.v+CAR.a*c.r,U);
  let Fn=m*u*want*CAR.b/CAR.L+7*CAR.Iz*(want-c.r)/CAR.a;
  // longitudinal
  const load=Nf/(Nf+Nr),lim=(D,F)=>Math.sqrt(Math.max(.02*D*D,D*D-F*F));
  let Fx_f=0,Fx_r=0;
  // electric power on offer: nothing below 50 km/h, less when the battery is nearly empty
  const kph=u*3.6,ice=CAR.ice*(c.powerK||1),ers=kph<50?0:(c.boost?ersCap(kph,c.ot):ersAuto(kph,c.cut-110*clamp(1.15-c.soc/1.3e6,0,1)))*Math.min(1,c.soc/1.5e5);
  const pw=(c.shift>0?0:1)*(ice+ers*.95);let elec=0;
  const need=m*u*Math.max(Math.abs(c.r),c.help?Math.abs(want):0);
  if(inp.brk>0){const B=inp.brk,cf=c.help?lim(Df,Math.min(Math.abs(Fn),Df*.99)):Df*.96,cR=c.help?lim(Dr,Math.min(need*CAR.a/CAR.L,Dr*.99)):Dr*.9;
    const tot=B*(Df+Dr)*CAR.brakeK;Fx_f=-Math.min(tot*load,cf);Fx_r=-Math.min(tot*(1-load),cR*.97);elec=-Math.min(CAR.ers,-Fx_r*u*.9)}
  else{const F=inp.thr*Math.min(pw/Math.max(u,8),14500);Fx_r=c.help?Math.min(F,lim(Dr,Math.min(need*CAR.a/CAR.L*1.04,Dr*.995))*.97*CAR.trac):Math.min(F,lim(Dr,Math.min(need*CAR.a/CAR.L*.86,Dr*.97))*CAR.trac);
    c.spin=F>Dr*.95*CAR.trac;if(inp.thr<.05&&u>4){Fx_r-=900+q*.12;elec=-(900+q*.12)*u*.8}
    // the engine drives the wheels first; the motor adds to it, or charges the battery with engine power the tyres can't use
    else if(c.shift<=0){const w=Fx_r*u;elec=w>ice?(w-ice)/.95:inp.thr<.98||w<ice*.9?-Math.min(CAR.ers,(ice-w)*.9)*(u>14?1:0):0}}
  if(elec<0){elec=Math.max(elec,-(CAR.store-c.soc)/dt,-Math.max(0,c.recMax-c.rec)/dt);c.rec-=elec*dt}
  c.soc=clamp(c.soc-elec*dt,0,CAR.store);c.ersW+=(elec-c.ersW)*Math.min(1,dt*10);
  // lateral tyre forces
  const Lf=Math.sqrt(Math.max(.03,1-(Fx_f/Df)**2)),Lr=Math.sqrt(Math.max(.03,1-(Fx_r/Dr)**2));
  Fn=clamp(Fn,-Df*Lf*.995,Df*Lf*.995);
  let del=clamp(bf+Math.tan(Math.asin(clamp(Fn/(Df*Lf),-.995,.995))/CAR.C)/CAR.B,-.4,.4);
  c.delta+=clamp(del-c.delta,-6*dt,6*dt);
  const af=bf-c.delta,ar=Math.atan2(c.v-CAR.b*c.r,U);
  const Fyf=-Df*Lf*Math.sin(CAR.C*Math.atan(CAR.B*af)),Fyr=-Dr*Lr*Math.sin(CAR.C*Math.atan(CAR.Br*ar));
  const esc=c.help?clamp((Math.abs(ar)-.07)/.08,0,1):.45*clamp((Math.abs(ar)-.13)/.1,0,1);
  const cam=T.camber[i]*G*m*Math.sign(-T.k[i]||0);
  const gx=-m*G*T.grad[i]*cr,gy=m*G*T.grad[i]*sr;
  const drag=q*cd+CAR.Cr*Fz+off*m*G*Math.min(1,u/6);
  const Fx=Fx_f*Math.cos(c.delta)+Fx_r-Fyf*Math.sin(c.delta)-drag*(u>0.05?1:0)+gx*(u>.3||inp.thr>0?1:0);
  const Fy=Fyf*Math.cos(c.delta)+Fyr+cam+gy;
  const Mz=CAR.a*Fyf*Math.cos(c.delta)-CAR.b*Fyr-esc*9*CAR.Iz*(c.r-want);
  const ax=Fx/m;c.ax+=(ax-c.ax)*Math.min(1,dt*12);
  const slow=clamp((u-3)/5,0,1);
  c.u=Math.max(0,u+(ax+c.v*c.r)*dt);
  const nv=c.v+(Fy/m-u*c.r)*dt,nr=c.r+Mz/CAR.Iz*dt;
  c.v=nv*slow;c.r=nr*slow+(1-slow)*want;
  c.psi=wrap(c.psi+c.r*dt);
  const C=Math.cos(c.psi),S=Math.sin(c.psi);
  c.x+=(c.u*C-c.v*S)*dt;c.y+=(c.u*S+c.v*C)*dt;
  c.down=down;c.gLat=Fy/m/G;c.gLon=Fx/m/G;c.slip=Math.max(Math.abs(af),Math.abs(ar));
  T.locate(c,c.x,c.y);
  // gearbox
  const kh=c.u*3.6,g=CAR.ratio;if(c.shift>0)c.shift-=dt;
  if(c.gear<8&&kh*g[c.gear-1]>CAR.up[c.gear-1]){c.gear++;c.shift=.022}else if(c.gear>1&&kh*g[c.gear-2]<CAR.down){c.gear--}
  const goal=Math.max(4200,kh*g[c.gear-1]);c.rpm+=(goal-c.rpm)*Math.min(1,dt*30);
}

/* Drives a car round the racing line through the same step() the player uses. off = metres left of the line. */
function pilot(T,c,V,off,out,cap=1e9){
  const u=c.u,la=u*.075+1.5,s=c.s+la,i=T.at(s);
  const tgt=q=>clamp(T.val(T.line,q)+off,-T.wr[T.at(q)]+1.3,T.wl[T.at(q)]-1.3);
  const p=T.pos(s,tgt(s)),p1=T.pos(s-4,tgt(s-4)),p2=T.pos(s+4,tgt(s+4)),dir=c.psi+Math.atan2(c.v,Math.max(u,3));
  const lh=Math.atan2(p2[1]-p1[1],p2[0]-p1[0]),x=c.x+Math.cos(dir)*la,y=c.y+Math.sin(dir)*la;
  const e=-(x-p[0])*Math.sin(lh)+(y-p[1])*Math.cos(lh),he=wrap(dir+T.lk[c.i]*la-lh);
  // follow the line's own curvature, then correct sideways error and heading
  const w=2.6/Math.max(u,8),k=T.lk[i]-clamp(e,-6,6)*w*w-1.5*w*he;
  out.steer=clamp(k*u*u/Math.max(c.ayMax||20,3),-1,1);
  const t=Math.min(cap,V[T.at(c.s+u*.04+1)]),de=t-u;
  out.thr=de>0?clamp(de*.8+.25,0,1):clamp(1+de*.9,0,1)*.25;out.brk=de<-.35?clamp(-de*.55,0,1):0;if(out.brk)out.thr=0;
  return out;
}
return{G,clamp,wrap,makeTrack,CAR,RHO,setAero,ersCap,profile,FIA,inSM,makeCar,place,step,pilot};
})();
if(typeof module!=='undefined')module.exports=PHYS;
