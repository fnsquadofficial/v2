/* Everything you can see around the car: ground, traps, kerbs, stands, oil palms, cars. */
const makeScene=(T,DRIVERS,MAP,satellite)=>{
const {wrap,clamp}=PHYS,n=T.n,ds=T.ds,m=i=>(i+n)%n,TAU=Math.PI*2;
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};

/* ---- corners: s of the apex, side -1 right / 1 left ---- */
const CORNERS=[[1,640,-1,'Pangkor Laut'],[2,795,1,''],[3,1035,-1,''],[4,1605,-1,'Langkawi'],[5,1960,1,'Genting'],[6,2180,-1,'Genting'],[7,2585,-1,'KLIA'],[8,2680,-1,'KLIA'],[9,3170,1,'Berjaya Tioman'],[10,3320,-1,''],[11,3525,-1,''],[12,3880,1,''],[13,4040,-1,''],[14,4245,-1,'Sunway Lagoon'],[15,5175,1,'']]
  .map(([n,s,dir,name])=>({n,s,dir,name}));
/* ---- the real map: polygons in half metres, see tools/scenery.py ---- */
const path=(rs)=>{const p=new Path2D();for(const r of rs){for(let i=0;i<r.length;i+=2)i?p.lineTo(r[i]/2,r[i+1]/2):p.moveTo(r[0]/2,r[1]/2);p.closePath()}return p};
const bb=r=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<r.length;i+=2){a=Math.min(a,r[i]);c=Math.max(c,r[i]);b=Math.min(b,r[i+1]);d=Math.max(d,r[i+1])}return[a/2,b/2,c/2,d/2]};
const M={};for(const k in MAP.area)M[k]=MAP.area[k].map(r=>({p:path(r),b:bb(r[0]),r}));
const roads=MAP.roads.map(([w,r])=>{const p=new Path2D();for(let i=0;i<r.length;i+=2)i?p.lineTo(r[i]/2,r[i+1]/2):p.moveTo(r[0]/2,r[1]/2);return{w,p,b:bb(r)}});
const fences=MAP.fence.map(r=>{const p=new Path2D();for(let i=0;i<r.length;i+=2)i?p.lineTo(r[i]/2,r[i+1]/2):p.moveTo(r[0]/2,r[1]/2);return{p,b:bb(r)}});
const GB={x:-900,y:-760,w:1860,h:1580};
/* grandstands as pairs of front and back lines, front facing the track */
const STANDS=[
  {n:18,h:18,front:[[352,20],[-238,-13]].map(([x,y])=>[x,y]),back:[[344,-3],[-236,-42]],leaf:1},   // main grandstand, pit straight side
  {n:19,h:18,front:[[-222,-124],[366,-12]],back:[[-228,-92],[352,8]],leaf:1},                      // main grandstand, back straight side
  {n:7,h:12,front:[[-563,130],[-572,101],[-617,47],[-627,26],[-631,5],[-628,-42]],back:[[-595,135],[-609,101],[-643,65],[-657,36],[-662,5],[-659,-44]]}, // K1
  {n:6,h:12,front:[[630,19],[539,148]],back:[[657,38],[566,167]]}];                                    // F
const along=(l,f)=>{const L=[0];for(let i=1;i<l.length;i++)L.push(L[i-1]+Math.hypot(l[i][0]-l[i-1][0],l[i][1]-l[i-1][1]));const t=f*L[L.length-1];let i=1;while(i<L.length-1&&L[i]<t)i++;const q=(t-L[i-1])/(L[i]-L[i-1]);return[l[i-1][0]+(l[i][0]-l[i-1][0])*q,l[i-1][1]+(l[i][1]-l[i-1][1])*q]};
const boxes=[];for(const S of STANDS)for(let k=0;k<S.n;k++){const c=[along(S.front,k/S.n),along(S.front,(k+1)/S.n),along(S.back,(k+1)/S.n),along(S.back,k/S.n)];boxes.push({c,h:S.h,type:'stand',leaf:S.leaf,x:(c[0][0]+c[2][0])/2,y:(c[0][1]+c[2][1])/2,r:40})}
{const c=[];for(let k=0;k<22;k++)c.push([383+33*Math.cos(k/22*TAU),13+33*Math.sin(k/22*TAU)]);boxes.push({c,h:20,type:'dome',x:383,y:13,r:40})}
for(const[t,h,r]of MAP.build){const c=[];for(let i=0;i<r.length;i+=2)c.push([r[i]/2,r[i+1]/2]);const b=bb(r);boxes.push({c,h,type:t,x:(b[0]+b[2])/2,y:(b[1]+b[3])/2,r:Math.hypot(b[2]-b[0],b[3]-b[1])/2+4})}
const half=(i,sd)=>sd>0?T.wl[i]:T.wr[i];
/* paint the map once at 1 pixel per metre and read it back: red = gravel, green = grass, blue = solid */
const cls=(()=>{const c=document.createElement('canvas');c.width=GB.w;c.height=GB.h;const g=c.getContext('2d',{willReadFrequently:true});g.setTransform(1,0,0,1,-GB.x,-GB.y);
  g.fillStyle='#000';g.fillRect(GB.x,GB.y,GB.w,GB.h);for(const k of['grass','garden','orchard'])for(const q of M[k]){g.fillStyle='#0f0';g.fill(q.p,'evenodd')}for(const q of M.gravel){g.fillStyle='#f00';g.fill(q.p,'evenodd')}
  for(const k of['wood','water','hill'])for(const q of M[k]){g.fillStyle='#00f';g.fill(q.p,'evenodd')}
  g.fillStyle='#00f';for(const b of boxes){g.beginPath();for(const q of b.c)g.lineTo(...q);g.fill()}
  g.strokeStyle='#00f';for(const r of roads)if(r.w>5){g.lineWidth=r.w;g.stroke(r.p)}
  const d=g.getImageData(0,0,GB.w,GB.h).data;return(x,y)=>{const i=x-GB.x|0,j=y-GB.y|0;if(i<0||j<0||i>=GB.w||j>=GB.h)return 5;const q=(j*GB.w+i)*4;return d[q+2]>127?5:d[q]>127?4:d[q+1]>127?3:2}})();
const EM=64,SF={1:new Uint8Array(n*EM),'-1':new Uint8Array(n*EM)},WALL={1:new Float32Array(n),'-1':new Float32Array(n)},KERB={1:new Uint8Array(n),'-1':new Uint8Array(n)};
for(let i=0;i<n;i++){let c=0;for(let j=-7;j<=7;j++){const k=T.k[m(i+j)];if(Math.abs(k)>Math.abs(c))c=k}if(Math.abs(c)>.0042)KERB[1][i]=KERB[-1][i]=1}
for(const sd of[1,-1]){for(let i=0;i<n;i++){const h=half(i,sd),nx=-T.ty[i]*sd,ny=T.tx[i]*sd;let w=60,sol=false,grav=0;
    for(let e=0;e<EM;e++){const q=cls(T.x[i]+nx*(h+e+.5),T.y[i]+ny*(h+e+.5));SF[sd][i*EM+e]=q;if(q===4)grav=e;if(q===5&&!sol&&e>3){sol=true;w=Math.min(w,e-1.5)}}
    if(!sol)w=Math.min(w,Math.max(20,grav+7));w=Math.max(w,3.6);
    if(sd<0&&(i*ds>5330||i*ds<330))w=3.8;                                    // pit wall
    w+=h;const k=T.k[i]*sd;if(k>.004)w=Math.min(w,.8/k);
    for(let j=0;j<n;j+=4){let q=Math.abs(j-i);q=Math.min(q,n-q);if(q<24)continue;const dx=T.x[j]-T.x[i],dy=T.y[j]-T.y[i],al=dx*nx+dy*ny,ac=Math.abs(dx*T.tx[i]+dy*T.ty[i]);if(al>0&&ac<10)w=Math.min(w,Math.max(h+1.6,al/2-1.2))}
    WALL[sd][i]=w}
  const c=WALL[sd].slice(),lo=c.map((_,i)=>{let z=1e9;for(let j=-13;j<=13;j++)z=Math.min(z,c[m(i+j)]);return z});for(let i=0;i<n;i++){let q=0;for(let j=-13;j<=13;j++)q+=lo[m(i+j)];WALL[sd][i]=Math.max(half(i,sd)+2.6,q/27)}}
T.wall=WALL;
T.surf=(i,d)=>{const sd=d>=0?1:-1,e=Math.abs(d)-half(i,sd);if(e<=0)return 0;if(e<1.3)return KERB[sd][i]?1:2;const q=SF[sd][i*EM+Math.min(EM-1,e|0)];return q===5?3:q};

/* ---- vector chunks, 50 m each ---- */
const at=(i,d)=>{i=m(i);return[T.x[i]-T.ty[i]*d,T.y[i]+T.tx[i]*d]};
const ST=20,chunks=[];
const band=(a,b,f,g)=>{const p=new Path2D();for(let i=a;i<=b;i++){const q=at(i,f(m(i)));i===a?p.moveTo(...q):p.lineTo(...q)}for(let i=b;i>=a;i--)p.lineTo(...at(i,g(m(i))));p.closePath();return p};
const edge=(a,b,f)=>{const p=new Path2D();for(let i=a;i<=b;i++){const q=at(i,f(m(i)));i===a?p.moveTo(...q):p.lineTo(...q)}return p};
for(let a=0;a<n;a+=ST){const b=Math.min(a+ST,n)+1,c={a,x:T.x[m(a+10)],y:T.y[m(a+10)],k:[],w:[]};
  c.road=band(a,b,i=>T.wl[i],i=>-T.wr[i]);c.rub=edge(a,b-1,i=>T.line[i]);
  for(const sd of[1,-1]){let ka=0;for(let i=a;i<=b;i++)ka|=KERB[sd][m(i)];
    c.w.push(edge(a,b,i=>sd*(half(i,sd)-.12)));
    if(ka){let p=new Path2D(),on=false;for(let i=a;i<=b;i++){if(KERB[sd][m(i)]){const q=at(i,sd*(half(m(i),sd)+.62));on?p.lineTo(...q):p.moveTo(...q);on=true}else on=false}c.k.push(p)}
    (c.wall=c.wall||[]).push({p:edge(a,b,i=>sd*(WALL[sd][i]+1.2)),tyre:[1,6,9,13,15].some(q=>Math.abs(CORNERS[q-1].s-(a+10)*ds)<80&&CORNERS[q-1].dir===-sd)})}
  chunks.push(c)}

/* ---- trees ---- */
const distC=20,DW=GB.w/distC+2|0,DH=GB.h/distC+2|0,DG=new Float32Array(DW*DH);for(let j=0;j<DH;j++)for(let i=0;i<DW;i++){let b=1e9;for(let q=0;q<n;q+=6){const dx=T.x[q]-GB.x-i*distC,dy=T.y[q]-GB.y-j*distC,d=dx*dx+dy*dy;if(d<b)b=d}DG[j*DW+i]=Math.sqrt(b)}
const dist=(x,y)=>DG[clamp((y-GB.y)/distC+.5|0,0,DH-1)*DW+clamp((x-GB.x)/distC+.5|0,0,DW-1)];
const CELL=60,PG=new Map(),FAR=new Map();let palms=0;
const plant=(x,y,v,s,live)=>{const G=live?PG:FAR,k=Math.floor(x/CELL)+','+Math.floor(y/CELL);let a=G.get(k);if(!a)G.set(k,a=[]);a.push(x,y,v,s);palms++};
const roofed=(x,y)=>boxes.some(b=>{if(Math.hypot(b.x-x,b.y-y)>b.r)return false;let c=false;for(let i=0,j=b.c.length-1;i<b.c.length;j=i++){const[p,q]=b.c[i],[u,v]=b.c[j];if((q>y)!==(v>y)&&x<(u-p)*(y-q)/(v-q)+p)c=!c}return c});
// every tree on the map. Along the entrance roads they are palms, elsewhere broad rain trees.
for(let i=0;i<MAP.trees.length;i+=2){const x=MAP.trees[i],y=MAP.trees[i+1];if(roofed(x,y))continue;plant(x,y,rnd()<.28?rnd()*4|0:4+(rnd()*4|0),.62+rnd()*.3,true)}
{const c=document.createElement('canvas').getContext('2d');const fill=(list,dx,dy,f)=>{for(const q of list)for(let r=0,y=q.b[1];y<q.b[3];y+=dy,r++)for(let x=q.b[0]+(r%2)*dx/2;x<q.b[2];x+=dx){const X=x+(rnd()-.5)*dx*.24,Y=y+(rnd()-.5)*dy*.24;if(!c.isPointInPath(q.p,X,Y,'evenodd'))continue;f(X,Y)}};
  fill(M.orchard,10.2,8.9,(x,y)=>plant(x,y,rnd()*4|0,.8+rnd()*.3,dist(x,y)<120));
  fill(M.wood,8.5,7.6,(x,y)=>plant(x,y,rnd()<.22?rnd()*4|0:4+(rnd()*4|0),.75+rnd()*.55,dist(x,y)<120))}
const palmSprites=[0,1,2,3].map(v=>{const S=96,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');g.translate(S/2,S/2);
  const fr=(ox,oy,cols,a)=>{g.globalAlpha=a;const N=17;for(let q=0;q<N;q++){const an=q/N*TAU+v*.7+(rnd()-.5)*.2,L=(30+rnd()*9);g.save();g.translate(ox,oy);g.rotate(an);g.fillStyle=cols[q%cols.length];g.beginPath();g.moveTo(0,-1.4);g.quadraticCurveTo(L*.5,-6.2,L,0);g.quadraticCurveTo(L*.5,5,0,1.4);g.fill();g.restore()}};
  fr(6,-6,['#0a1f0c'],.34);fr(0,0,['#1f5a2a','#2c6f33','#255f2c'],1);g.scale(.62,.62);fr(0,0,['#4b9440','#3f8238','#5aa349'],1);g.fillStyle='#7a5a2c';g.beginPath();g.arc(0,0,5,0,TAU);g.fill();return c});

/* broad trees: lit crowns made of clumps, shadow to the lower right */
const treeSprites=[0,1,2,3].map(v=>{const S=96,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d'),base=[['#1d4a22','#2f6a2e','#4d8a3a'],['#21502a','#357238','#5b9446'],['#2a5422','#44752c','#6f9a3c'],['#19432a','#2a6236','#468248']][v];
  const blob=(cx,cy,R,col,a,k)=>{g.globalAlpha=a;g.fillStyle=col;for(let q=0;q<k;q++){const an=rnd()*TAU,d=Math.sqrt(rnd())*R*.72;g.beginPath();g.arc(cx+Math.cos(an)*d,cy+Math.sin(an)*d,R*(.24+rnd()*.16),0,TAU);g.fill()}};
  g.globalAlpha=.34;g.fillStyle='#08180a';g.beginPath();g.arc(S/2+7,S/2-7,31,0,TAU);g.fill();blob(S/2,S/2,34,base[0],1,46);blob(S/2-3,S/2+3,28,base[1],1,34);blob(S/2-7,S/2+8,19,base[2],.9,20);return c});
const plants=[];
plants.push(...palmSprites,...treeSprites);
/* ---- car sprite, nose to the right ---- */
const PX=26,CL=5.7,CW=2.1;
function carSprite(c1,c2,num){const c=document.createElement('canvas');c.width=PX*(CL+.6);c.height=PX*(CW+.6);const g=c.getContext('2d');g.scale(PX,PX);g.translate((CL+.6)/2,(CW+.6)/2);g.scale(.944,.95); // 2026 size: 3.4 m wheelbase, 1.9 m wide
  const P=(col,...p)=>{g.fillStyle=col;g.beginPath();p.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.closePath();g.fill()},B=(col,x,y,w,h,r=.05)=>{g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
  const K='#15171a';
  g.strokeStyle='#22252a';g.lineWidth=.06;g.beginPath();for(const s of[1,-1]){g.moveTo(1.2,.2*s);g.lineTo(1.72,.8*s);g.moveTo(1.6,.16*s);g.lineTo(1.75,.8*s);g.moveTo(-1.5,.2*s);g.lineTo(-1.85,.7*s);g.moveTo(-1.95,.15*s);g.lineTo(-1.85,.7*s)}g.stroke();
  for(const s of[1,-1])B(K,-2.2,s>0?.65:-1.02,.7,.37,.08);                       // rear tyres
  P(c1,[2.35,.12],[2.6,.05],[2.6,-.05],[2.35,-.12],[1.1,-.24],[.5,-.3],[.5,.3],[1.1,.24]);   // nose
  P(c1,[2.62,.98],[2.32,.98],[2.44,.1],[2.44,-.1],[2.32,-.98],[2.62,-.98],[2.78,0]);          // front wing
  B(c2,2.28,.84,.42,.16,.03);B(c2,2.28,-1,.42,.16,.03);
  P(c1,[.75,.3],[.35,.72],[-.9,.68],[-1.7,.26],[-1.7,-.26],[-.9,-.68],[.35,-.72],[.75,-.3]); // side pods
  P(c2,[.35,.72],[-.9,.68],[-1.3,.46],[-.6,.42],[.3,.5]);P(c2,[.35,-.72],[-.9,-.68],[-1.3,-.46],[-.6,-.42],[.3,-.5]);
  P(c1,[.2,.24],[-1.9,.1],[-2.2,.03],[-2.2,-.03],[-1.9,-.1],[.2,-.24]);
  g.fillStyle='rgba(0,0,0,.22)';g.beginPath();g.moveTo(-.1,.05);g.lineTo(-2.2,.03);g.lineTo(-2.2,-.03);g.lineTo(-.1,-.05);g.fill();
  B('#1b1d21',.02,-.25,.86,.5,.2);g.fillStyle=c2;g.beginPath();g.arc(.3,0,.17,0,TAU);g.fill();g.fillStyle='#0008';g.fillRect(.36,-.12,.08,.24);
  g.strokeStyle='#2b2e33';g.lineWidth=.08;g.beginPath();g.moveTo(.95,0);g.lineTo(.68,0);g.moveTo(.0,.27);g.quadraticCurveTo(.7,.3,.7,0);g.quadraticCurveTo(.7,-.3,0,-.27);g.stroke();
  B(K,-2.72,-.8,.42,1.6,.04);B(c1,-2.74,-.76,.18,1.52,.02);B(c2,-2.74,-.76,.46,.1,.02);B(c2,-2.74,.66,.46,.1,.02);
  return c}
for(const d of DRIVERS)d.sprite=carSprite(d.c1,d.c2);

/* ---- drawing ---- */
const lights={wet:false};
const pathOf=(g,c)=>{g.beginPath();for(const q of c)g.lineTo(q[0],q[1]);g.closePath()},mix=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
const WALLC={pit:['#8e979d','#c3cacd'],roof:['#aeb6b8','#d5dadb'],b:['#8b8f8c','#bdc0bb'],dome:['#9aa3a7','#cfd5d6']},ROOFC={pit:'#eef1f0',roof:'#f4f6f3',b:['#c9cdc9','#b7bfc2','#d9d6cd','#a9b4ab'],dome:'#f5f7f4'};
const area=c=>{let a=0;for(let i=0;i<c.length;i++){const p=c[i],q=c[(i+1)%c.length];a+=p[0]*q[1]-q[0]*p[1]}return a};
function boxDraw(g,b,cam,H,roof){const at=e=>{const k=1+e/(H-e);return([x,y])=>[cam.x+(x-cam.x)*k,cam.y+(y-cam.y)*k]},c=b.c;
  const poly=(col,...p)=>{g.fillStyle=col;pathOf(g,p);g.fill()};
  if(b.type==='stand'){const q=e=>at(e);
    if(!roof){for(let r=0;r<9;r++){const f=r/9,f2=(r+1)/9,A=q(f*10),B=q(f2*10);poly(['#d9dde0','#b9c0c6'][r%2],A(mix(c[0],c[3],f)),A(mix(c[1],c[2],f)),B(mix(c[1],c[2],f2)),B(mix(c[0],c[3],f2)));
        for(let z=0;z<17;z++){if((z*5+r*11+(b.x|0))%9===0)continue;const a=A(mix(mix(c[0],c[3],f+.05),mix(c[1],c[2],f+.05),(z+.5)/17));g.fillStyle=['#e23b2e','#f4d23c','#2d5fd0','#fff','#1d1f23','#d8f478','#f08a24'][(z*7+r*5+(b.x|0)&1023)%7];g.fillRect(a[0]-.45,a[1]-.45,.95,.95)}}return}
    const t=c.map(at(b.h)),lo=c.map(at(b.h-4)),a=mix(t[0],t[3],b.leaf?.34:.42),d=mix(t[1],t[2],b.leaf?.34:.42),tip=mix(lo[0],lo[1],.5);
    // each canopy is a leaf: one spine, two halves, the tip reaching towards the track
    const mb=mix(t[3],t[2],.5);g.fillStyle='#f6f8f5';g.beginPath();g.moveTo(...a);if(b.leaf)g.quadraticCurveTo(...mix(mix(t[0],t[1],.22),tip,.4),...tip),g.quadraticCurveTo(...mix(mix(t[0],t[1],.78),tip,.4),...d);else g.lineTo(...d);g.lineTo(...t[2]);g.lineTo(...t[3]);g.closePath();g.fill();
    g.fillStyle='rgba(86,108,120,.24)';g.beginPath();g.moveTo(...(b.leaf?tip:mix(a,d,.5)));if(b.leaf)g.quadraticCurveTo(...mix(mix(t[0],t[1],.78),tip,.4),...d);else g.lineTo(...d);g.lineTo(...t[2]);g.lineTo(...mb);g.closePath();g.fill();
    g.strokeStyle='rgba(70,88,98,.5)';g.lineWidth=.3;g.beginPath();g.moveTo(...(b.leaf?tip:mix(a,d,.5)));g.lineTo(...mb);g.moveTo(...a);g.lineTo(...t[3]);g.moveTo(...d);g.lineTo(...t[2]);for(const f of[.25,.75]){g.moveTo(...mix(a,d,f));g.lineTo(...mb)}g.stroke();return}
  const U=at(b.h),t=c.map(U);
  if(!roof){const W=WALLC[b.type]||WALLC.b,s=area(c)>0?1:-1;for(let i=0;i<c.length;i++){const j=(i+1)%c.length,ex=c[j][0]-c[i][0],ey=c[j][1]-c[i][1];if(s*(ey*(cam.x-c[i][0])-ex*(cam.y-c[i][1]))<=0)poly(Math.abs(ex)>Math.abs(ey)?W[0]:W[1],c[i],c[j],t[j],t[i])}return}
  const R=ROOFC[b.type];g.fillStyle=b.col||(b.col=Array.isArray(R)?R[(Math.abs(b.x*7+b.y*3)|0)%4]:R);pathOf(g,t);g.fill();
  g.strokeStyle='rgba(50,64,72,.4)';g.lineWidth=.35;g.stroke();
  if(b.type==='dome'){g.lineWidth=.4;const o=U([b.x,b.y]);g.beginPath();for(let i=0;i<t.length;i+=2){g.moveTo(...o);g.lineTo(...t[i])}g.stroke();g.fillStyle='#dfe5e3';g.beginPath();g.arc(o[0],o[1],5,0,TAU);g.fill()}
  else if(b.r>45){g.save();pathOf(g,t);g.clip();g.beginPath();const o=U([b.x,b.y]),q=b.type==='pit'?[Math.cos(.075),Math.sin(.075)]:[1,0];for(let z=-b.r;z<b.r;z+=b.type==='roof'?9:14){g.moveTo(o[0]+q[0]*z-q[1]*90,o[1]+q[1]*z+q[0]*90);g.lineTo(o[0]+q[0]*z+q[1]*90,o[1]+q[1]*z-q[0]*90)}g.stroke();if(b.type==='pit'){g.strokeStyle='#24457c';g.lineWidth=2.2;pathOf(g,t);g.stroke()}g.restore()}}

/* ---- ground tiles. Everything flat is painted once per 128 m square and kept while it is near. ---- */
const TS=128,tiles=new Map(),noise=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),d=g.createImageData(256,256);for(let i=0;i<d.data.length;i+=4){const v=rnd()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=rnd()<.5?26:12}g.putImageData(d,0,0);return c})();
const PAL={dry:{pave:'#8a8d8c',grass:'#5f8f3c',garden:'#6da446',gravel:'#dccfb0',dirt:'#c98a52',brick:'#a75b48',road:'#6f7475',blue:'#2f63b4'},wet:{pave:'#5d6466',grass:'#466f34',garden:'#4f7c39',gravel:'#a3977c',dirt:'#93623c',brick:'#7c453a',road:'#484e52',blue:'#26508c'}};
// painted run-off seen on the satellite pictures: outside Turn 1 and Turns 13 to 14
const BLUE=[[575,745,1],[4030,4270,1]];
let tilePx=4;
function tile(i,j,wet){const c=document.createElement('canvas');c.width=c.height=TS*tilePx;const g=c.getContext('2d'),x0=i*TS,y0=j*TS,P=PAL[wet?'wet':'dry'];g.setTransform(tilePx,0,0,tilePx,-x0*tilePx,-y0*tilePx);
  const hit=b=>b[0]<x0+TS&&b[2]>x0&&b[1]<y0+TS&&b[3]>y0,cx=x0+64,cy=y0+64,d=dist(cx,cy);
  g.fillStyle=wet?'#3f5a32':'#567a3a';g.fillRect(x0,y0,TS,TS);
  // real satellite colours, 10 m per pixel, y axis points down in the picture
  if(satellite.complete&&satellite.naturalWidth){g.save();g.scale(1,-1);g.imageSmoothingQuality='high';g.globalAlpha=wet?.6:.9;g.drawImage(satellite,-952,-852,1904,1704);g.restore();g.globalAlpha=1}
  const fill=(k,col)=>{g.fillStyle=col;for(const q of M[k])if(hit(q.b))g.fill(q.p,'evenodd')};
  if(d<260){g.lineJoin='round';const near=[];for(let q=0;q<n;q+=2)if(Math.abs(T.x[q]-cx)<115&&Math.abs(T.y[q]-cy)<115)near.push(q);
    if(near.length){g.strokeStyle=P.pave;g.lineWidth=72;g.lineCap='butt';g.beginPath();let l=-9;for(const q of near){q-l>2?g.moveTo(T.x[q],T.y[q]):g.lineTo(T.x[q],T.y[q]);l=q}g.stroke();
      for(const[a,b,sd]of BLUE){g.strokeStyle=P.blue;g.lineWidth=7;g.beginPath();let on=0;for(let q=T.at(a);q<=T.at(b);q+=2){const p=at(q,sd*(half(q,sd)+7.5));on++?g.lineTo(...p):g.moveTo(...p)}g.stroke()}}}
  fill('dirt',P.dirt);fill('brick',P.brick);fill('garden',P.garden);
  g.globalAlpha=.8;fill('grass',P.grass);g.globalAlpha=1;
  // mowing stripes on the grass
  g.save();g.beginPath();g.globalAlpha=.07;g.fillStyle='#e9ff9a';for(const q of M.grass)if(hit(q.b)){g.save();g.clip(q.p,'evenodd');for(let z=Math.floor((x0-TS)/11);z<(x0+TS*2)/11;z+=2){g.beginPath();g.moveTo(z*11,y0);g.lineTo(z*11+11,y0);g.lineTo(z*11+11+TS*.5,y0+TS);g.lineTo(z*11+TS*.5,y0+TS);g.fill()}g.restore()}g.restore();
  // gravel with raked lines and a soft edge
  for(const q of M.gravel)if(hit(q.b)){g.fillStyle=P.gravel;g.fill(q.p,'evenodd');g.save();g.clip(q.p,'evenodd');g.strokeStyle='rgba(120,98,60,.2)';g.lineWidth=.35;g.beginPath();for(let k=0;k<n;k+=1){if(Math.abs(T.x[k]-cx)>140||Math.abs(T.y[k]-cy)>140)continue;const a=T.k[k];for(const sd of[1,-1])for(let e=5;e<46;e+=2.2){const p=at(k,sd*(half(k,sd)+e)),r=at(k+1,sd*(half(m(k+1),sd)+e));g.moveTo(...p);g.lineTo(...r)}}g.stroke();g.restore();g.strokeStyle='rgba(92,78,46,.45)';g.lineWidth=.7;g.stroke(q.p)}
  for(const q of M.water)if(hit(q.b)){g.fillStyle=wet?'#3e5a5c':'#3c7f86';g.fill(q.p,'evenodd');g.save();g.clip(q.p,'evenodd');g.strokeStyle='rgba(20,50,40,.5)';g.lineWidth=7;g.stroke(q.p);g.strokeStyle='rgba(190,225,220,.25)';g.lineWidth=.5;g.beginPath();for(let k=0;k<26;k++){const x=x0+rnd()*TS,y=y0+rnd()*TS;g.moveTo(x,y);g.lineTo(x+4+rnd()*6,y)}g.stroke();g.restore()}
  // car parks, then roads
  for(const q of M.park)if(hit(q.b)){g.fillStyle=P.road;g.globalAlpha=.8;g.fill(q.p,'evenodd');g.globalAlpha=1;cars(g,q,x0,y0)}
  g.lineCap='round';g.lineJoin='round';for(const pass of[0,1])for(const r of roads)if(hit([r.b[0]-8,r.b[1]-8,r.b[2]+8,r.b[3]+8])){g.strokeStyle=pass?P.road:wet?'#3b4438':'#8f917d';g.lineWidth=r.w+(pass?0:1);g.stroke(r.p);if(pass&&r.w>7){g.strokeStyle='rgba(245,245,235,.75)';g.lineWidth=.25;g.setLineDash([4,5]);g.stroke(r.p);g.setLineDash([])}}
  if(M.brick.some(q=>hit(q.b))){g.save();const q=M.brick[0];g.clip(q.p,'evenodd');g.strokeStyle='rgba(255,226,200,.22)';g.lineWidth=.4;g.beginPath();for(let z=0;z<TS;z+=6){g.moveTo(x0+z,y0);g.lineTo(x0+z,y0+TS);g.moveTo(x0,y0+z);g.lineTo(x0+TS,y0+z)}g.stroke();g.restore()}
  // spectators on the grass banks
  for(const q of M.hill)if(hit(q.b)){g.save();g.clip(q.p,'evenodd');g.strokeStyle='rgba(30,60,20,.25)';g.lineWidth=.6;for(const e of[26,34,42,50,58,66]){g.beginPath();for(let k=0;k<n;k+=3){if(Math.abs(T.x[k]-cx)>150||Math.abs(T.y[k]-cy)>150)continue;for(const sd of[1,-1]){g.moveTo(...at(k,sd*(half(k,sd)+e)));g.lineTo(...at(k+3,sd*(half(m(k+3),sd)+e)))}}g.stroke()}
      for(let k=0;k<420;k++){const x=x0+rnd()*TS,y=y0+rnd()*TS;if(Math.sin(x*.09)+Math.cos(y*.11)<-.2)continue;g.fillStyle=['#e23b2e','#f4d23c','#2d5fd0','#fff','#22252a','#f08a24','#d8f478'][k%7];g.fillRect(x,y,.7,.7)}g.restore()}
  for(let k=0;k<MAP.pads.length;k+=2){const x=MAP.pads[k],y=MAP.pads[k+1];if(hit([x-12,y-12,x+12,y+12])){g.fillStyle='#8c9092';g.beginPath();g.arc(x,y,10,0,TAU);g.fill();g.strokeStyle='#f6f6f2';g.lineWidth=.7;g.beginPath();g.arc(x,y,8,0,TAU);g.moveTo(x-2.5,y-4);g.lineTo(x-2.5,y+4);g.moveTo(x+2.5,y-4);g.lineTo(x+2.5,y+4);g.moveTo(x-2.5,y);g.lineTo(x+2.5,y);g.stroke()}}
  g.strokeStyle='rgba(225,230,230,.6)';g.lineWidth=.35;for(const f of fences)if(hit(f.b))g.stroke(f.p);
  g.fillStyle=g.createPattern(noise,'repeat');g.save();g.scale(.5,.5);g.fillRect(x0*2,y0*2,TS*2,TS*2);g.restore();
  // distant plantations and woods are flat enough to be part of the ground
  const a0=Math.floor((x0-12)/CELL),a1=Math.floor((x0+TS+12)/CELL),b0=Math.floor((y0-12)/CELL),b1=Math.floor((y0+TS+12)/CELL);for(let b=b0;b<=b1;b++)for(let a=a0;a<=a1;a++){const L=FAR.get(a+','+b);if(L)for(let q=0;q<L.length;q+=4){const S=11.5*L[q+3];g.drawImage(plants[L[q+2]],L[q]-S/2,L[q+1]-S/2,S,S)}}
  return{c,t:0}}
function cars(g,q,x0,y0){const r=q.r[0];let bl=0,an=0;for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length,dx=r[j]-r[i],dy=r[j+1]-r[i+1],l=Math.hypot(dx,dy);if(l>bl){bl=l;an=Math.atan2(dy,dx)}}
  g.save();g.clip(q.p,'evenodd');const cx=(q.b[0]+q.b[2])/2,cy=(q.b[1]+q.b[3])/2,R=Math.hypot(q.b[2]-q.b[0],q.b[3]-q.b[1])/2,C=Math.cos(an),Q=Math.sin(an);g.translate(cx,cy);g.rotate(an);
  for(let v=-R;v<R;v+=8.2)for(let u=-R;u<R;u+=2.9){const X=cx+u*C-v*Q,Y=cy+u*Q+v*C;if(X<x0-4||X>x0+TS+4||Y<y0-4||Y>y0+TS+4)continue;const h=Math.abs(Math.sin(u*12.9+v*78.2)*43758)%1;if(h<.42)continue;g.fillStyle=['#f2f3f1','#d5d8da','#2a2d31','#8b9196','#b3282d','#27518f','#e8e4d8'][h*70%7|0];g.fillRect(u,v,1.85,4.3);g.fillStyle='rgba(20,28,34,.55)';g.fillRect(u+.2,v+1.1,1.45,.8)}
  g.restore()}
let wetWas=null,tick=0;
function ground(g,cam,rad,wet){if(wet!==wetWas){tiles.clear();wetWas=wet}tick++;const a=Math.floor((cam.x-rad)/TS),b=Math.floor((cam.x+rad)/TS),c=Math.floor((cam.y-rad)/TS),d=Math.floor((cam.y+rad)/TS);
  const need=(i,j)=>{const k=i+','+j;let t=tiles.get(k);if(!t)tiles.set(k,t=tile(i,j,wet));t.t=tick;return t};
  for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){const nx=clamp(cam.x,i*TS,i*TS+TS)-cam.x,ny=clamp(cam.y,j*TS,j*TS+TS)-cam.y;if(nx*nx+ny*ny>rad*rad)continue;g.drawImage(need(i,j).c,i*TS,j*TS,TS+.15,TS+.15)}
  // paint one tile ahead per frame, so nothing has to be drawn in a hurry
  if(cam.ahead){const[x,y]=cam.ahead;out:for(let j=Math.floor((y-rad)/TS);j<=Math.floor((y+rad)/TS);j++)for(let i=Math.floor((x-rad)/TS);i<=Math.floor((x+rad)/TS);i++)if(!tiles.has(i+','+j)){need(i,j);break out}}
  if(tiles.size>60)for(const[k,t]of tiles)if(t.t<tick-240)tiles.delete(k)}

function road(g,cam,rad,wet){const vis=chunks.filter(c=>Math.hypot(c.x-cam.x,c.y-cam.y)<rad+45);
  ground(g,cam,rad,wet);g.lineJoin='round';
  // pit lane beside the main straight
  if(pit.near(cam,rad)){g.strokeStyle=wet?'#3a4147':'#5d6266';g.lineWidth=11;g.stroke(pit.lane);g.strokeStyle='#e9ecec';g.lineWidth=.9;g.stroke(pit.wall)}
  g.fillStyle=wet?'#2c3238':'#4a4d51';for(const c of vis)g.fill(c.road);
  g.lineWidth=3.6;g.strokeStyle=wet?'rgba(120,145,165,.13)':'rgba(16,17,20,.2)';for(const c of vis)g.stroke(c.rub);
  g.strokeStyle='#f2f4f2';g.lineWidth=.26;for(const c of vis)for(const p of c.w)g.stroke(p);
  g.lineWidth=1.3;g.strokeStyle='#f2f2ee';for(const c of vis)for(const p of c.k)g.stroke(p);
  g.strokeStyle='#d4202a';g.setLineDash([1.8,1.8]);for(const c of vis)for(const p of c.k)g.stroke(p);g.setLineDash([]);
  for(const c of vis)for(const w of c.wall){g.strokeStyle=w.tyre?'#1b1d20':'#c4cacc';g.lineWidth=w.tyre?2:.7;g.stroke(w.p);if(w.tyre){g.strokeStyle='#e8eaea';g.setLineDash([2.4,2.4]);g.lineWidth=1;g.stroke(w.p);g.setLineDash([])}}
  // start line and grid
  if(Math.hypot(T.x[0]-cam.x,T.y[0]-cam.y)<rad+90){const h=T.h[0];g.save();g.translate(T.x[0],T.y[0]);g.rotate(h);for(let r=0;r<2;r++)for(let q=0;q<16;q++){g.fillStyle=(r+q)%2?'#f6f6f4':'#151618';g.fillRect(r*.9,-T.wr[0]+q*(T.wr[0]+T.wl[0])/16,.9,(T.wr[0]+T.wl[0])/16)}g.restore();
    g.strokeStyle='#eef0ee';g.lineWidth=.22;for(let q=0;q<20;q++){const s=T.len-GRID(q).s,p=T.pos(s+3.4,GRID(q).d),a=T.h[T.at(s)];g.save();g.translate(p[0],p[1]);g.rotate(a);g.beginPath();g.moveTo(-1.6,-1.3);g.lineTo(0,-1.3);g.lineTo(0,1.3);g.lineTo(-1.6,1.3);g.stroke();g.restore()}}
  for(const[s,col]of DLINES){const i=T.at(s);if(Math.hypot(T.x[i]-cam.x,T.y[i]-cam.y)<rad+10){g.strokeStyle=col;g.lineWidth=.6;g.beginPath();g.moveTo(...at(i,T.wl[i]));g.lineTo(...at(i,-T.wr[i]));g.stroke()}}
}
const DLINES=[[PHYS.FIA.detect,'#f4d23c'],[PHYS.FIA.activate,'#ff8a3d'],...PHYS.FIA.zones.map(z=>[z[0],'#c8f51a'])];
const GRID=q=>({s:14+q*8,d:q%2?-3.4:3.4});
const pit=(()=>{const lane=new Path2D(),wall=new Path2D();for(let k=0;k<=40;k++){const s=5290+k*20,e=smooth(0,120,k*20)*(1-smooth(690,800,k*20)),p=T.pos(s,-5-14*e);k?lane.lineTo(...p):lane.moveTo(...p);const q=T.pos(s,-T.wr[T.at(s)]-4.2);if(k>=5&&k<=34)k===5?wall.moveTo(...q):wall.lineTo(...q)}
  const c=T.pos(5690,-12);return{lane,wall,near:(cam,r)=>Math.hypot(c[0]-cam.x,c[1]-cam.y)<r+430}})();

/* trackside boards on the wall, and big paint on the ground */
const BOARDS=[];for(let s=20;s<T.len;s+=46){const i=T.at(s);for(const sd of[1,-1]){if(Math.abs(T.k[i])>.012||WALL[sd][i]-half(i,sd)<5||(s/46+(sd>0?0:2))%5<1.2)continue;BOARDS.push({i,sd,v:(s/46|0)+(sd>0?0:3),x:T.x[i]-T.ty[i]*sd*WALL[sd][i],y:T.y[i]+T.tx[i]*sd*WALL[sd][i]})}}
const BT=[['FN SQUAD','#d8f478','#151613'],['SEPANG','#0f3b2b','#fbfcf8'],['FN GRAND PRIX','#fbfcf8','#151613'],['FN SQUAD','#c2c5ff','#151613'],['MALAYSIA','#d4202a','#fbfcf8']];
const PAINT=[[470,-1,15,'FN SQUAD',7],[4620,-1,17,'SEPANG',8],[1300,-1,18,'FN SQUAD',9],[2400,-1,17,'SEPANG',8],[3700,-1,17,'FN SQUAD',8]];
/* The giant Jalur Gemilang painted on the concrete between the K1 grandstand and Turn 3, curved and shaded so it looks as if it is flying.
   Official layout, in units of one stripe: 28 x 14 measured along the cloth, canton 14 x 8, crescent 6 high, star 5 high with 14 points.
   Colours are the government guide's print values (C100 M75, M95 Y100, M9 Y100). Never crop, mirror, stretch, recolour or write over it,
   keep cars, crowds, trees and building shadows off it, and keep it out of logos. */
const FLAG=(()=>{const W=22,U=W/14,N=112,X=[-554.5],Y=[145],A=[],ds=28*U/N;
  for(let i=0;i<=N;i++){const t=i/N;A.push((121+18*t+(t>.42?(t-.42)*72:0)-smooth(.45,.62,t)*13*Math.sin((t-.45)*8*Math.PI))*Math.PI/180);if(i<N){X.push(X[i]+Math.cos(A[i])*ds);Y.push(Y[i]+Math.sin(A[i])*ds)}}
  // a point on the cloth (u from the hoist, v down from the top edge, in stripes) to metres on the map
  const at=(u,v)=>{const f=clamp(u/28,0,1)*N,i=Math.min(N-1,Math.floor(f)),q=f-i,a=A[i]+(A[i+1]-A[i])*q,o=(7-v)*U,e=(u-clamp(u,0,28))*U;return[X[i]+(X[i+1]-X[i])*q-Math.sin(a)*o+Math.cos(a)*e,Y[i]+(Y[i+1]-Y[i])*q+Math.cos(a)*o+Math.sin(a)*e]};
  const poly=(P,p=new Path2D())=>{P.forEach(([u,v],i)=>{const q=at(u,v);i?p.lineTo(...q):p.moveTo(...q)});p.closePath();return p};
  const box=(u0,v0,u1,v1,p)=>{const o=[];for(let i=0;i<=56;i++)o.push([u0+(u1-u0)*i/56,v0]);for(let i=56;i>=0;i--)o.push([u0+(u1-u0)*i/56,v1]);return poly(o,p)};
  const red=new Path2D();for(let i=0;i<14;i+=2)box(0,i,28,i+1,red);
  const star=[];for(let i=0;i<28;i++){const a=i*Math.PI/14,r=i%2?1.155:2.5;star.push([8.75+Math.sin(a)*r,4-Math.cos(a)*r])}
  // crescent: the part of a circle of radius 3 that is outside a smaller circle set to its right
  const c=5.76,k=6.516,r=2.66,e=k-c,x=(9-r*r+e*e)/(2*e),a1=Math.acos(x/3),a2=Math.acos((x-e)/r),moon=[];
  for(let i=0;i<=48;i++){const a=a1+(TAU-2*a1)*i/48;moon.push([c+Math.cos(a)*3,4+Math.sin(a)*3])}for(let i=0;i<=48;i++){const a=TAU-a2-(TAU-2*a2)*i/48;moon.push([k+Math.cos(a)*r,4+Math.sin(a)*r])}
  // painted folds: soft dark and light bands across the cloth
  const folds=[];for(let i=0;i<56;i++){const f=Math.sin((i+.5)/56*6*Math.PI+.4);folds.push([box(i/2,0,i/2+.52,14),f<0?`rgba(10,14,30,${(-f*.13).toFixed(3)})`:`rgba(255,255,255,${(f*.08).toFixed(3)})`])}
  const m=at(14,7);return{x:m[0],y:m[1],r:34,at,pad:box(14,-1.2,28.8,14.8),all:box(0,0,28,14),red,canton:box(0,0,14,8),moon:poly(moon),star:poly(star),folds}})();
// no tree may stand or lean over the flag
for(const[k,a]of PG){const keep=[];for(let q=0;q<a.length;q+=4){let near=false;for(let u=0;u<=28&&!near;u+=2)for(let v=0;v<=14;v+=2){const[x,y]=FLAG.at(u,v);if(Math.hypot(x-a[q],y-a[q+1])<11){near=true;break}}if(!near)keep.push(a[q],a[q+1],a[q+2],a[q+3])}if(keep.length<a.length)PG.set(k,keep)}
// painted once into a picture, 20 dots a metre, because it is drawn every frame
let flagPic=null;
function paintFlag(){const F=FLAG,c=document.createElement('canvas'),Q=20;c.width=c.height=F.r*2*Q;const g=c.getContext('2d');g.setTransform(Q,0,0,-Q,(F.r-F.x)*Q,(F.r+F.y)*Q);g.fillStyle='#c9cbc5';g.fill(F.pad);
  g.save();g.translate(.9,-.9);g.fillStyle='rgba(20,26,24,.4)';g.fill(F.all);g.restore();
  g.fillStyle='#fff';g.fill(F.all);g.fillStyle='#EE3124';g.fill(F.red);g.fillStyle='#0054A6';g.fill(F.canton);g.fillStyle='#FFDF00';g.fill(F.moon);g.fill(F.star);for(const[p,k]of F.folds){g.fillStyle=k;g.fill(p)}return c}
// the green painted concrete that runs from the flag to the corner of the grandstand
const BANK=(()=>{const p=new Path2D(),F=FLAG.at,b=F(0,14.6);p.moveTo(...F(15,0));for(const[u,v]of[[13,-1.4],[10,-2.6],[7,-3.2],[3,-3.4],[0,-3]])p.lineTo(...F(u,v));p.quadraticCurveTo(-562.5,128,-560.5,118);p.quadraticCurveTo(-560,106,-553.5,98);p.quadraticCurveTo(-546.5,108,-545.5,120);p.quadraticCurveTo(-544.5,132,b[0],b[1]);p.lineTo(...F(2,14.6));p.closePath();return p})();
function bank(g,cam,rad){if(Math.hypot(-556-cam.x,122-cam.y)<rad+32){g.fillStyle='#2bab84';g.fill(BANK)}}
function flag(g,cam,rad){const F=FLAG;if(Math.hypot(F.x-cam.x,F.y-cam.y)>rad+F.r)return;flagPic=flagPic||paintFlag();g.save();g.translate(F.x,F.y);g.scale(1,-1);g.drawImage(flagPic,-F.r,-F.r,F.r*2,F.r*2);g.restore()}
function trackside(g,cam,rad){g.textAlign='center';g.textBaseline='middle';
  for(const[s,sd,e,t,z]of PAINT){const i=T.at(s),p=at(i,sd*(half(i,sd)+e));if(Math.hypot(p[0]-cam.x,p[1]-cam.y)>rad+50)continue;g.save();g.translate(...p);g.rotate(T.h[i]);g.scale(1,-1);g.globalAlpha=.8;g.font=`900 ${z}px Anybody,sans-serif`;g.fillStyle='#f7f8f3';g.fillText(t,0,0);g.restore()}
  for(const b of BOARDS){if(Math.hypot(b.x-cam.x,b.y-cam.y)>rad+12)continue;const[t,bg,fg]=BT[b.v%5];g.save();g.translate(b.x,b.y);g.rotate(T.h[b.i]);g.scale(1,-1);g.fillStyle='rgba(8,20,10,.3)';g.fillRect(-10.5,-1,22,2.9);g.fillStyle=bg;g.fillRect(-11,-1.5,22,2.6);g.fillStyle=fg;g.font='900 2px Anybody,sans-serif';g.fillText(t,0,-.1);g.restore()}}

/* cloud shadows, and airliners on their way in to KLIA next door */
const cloud=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');for(let q=0;q<26;q++){const x=70+rnd()*116,y=80+rnd()*96,r=30+rnd()*40,k=g.createRadialGradient(x,y,0,x,y,r);k.addColorStop(0,'rgba(8,22,14,.2)');k.addColorStop(1,'rgba(8,22,14,0)');g.fillStyle=k;g.fillRect(0,0,256,256)}return c})();
const plane=new Path2D('M34 0Q32 3 26 3L10 3-6 30-12 30-3 3-22 3-30 12-34 12-30 0-34-12-30-12-22-3-3-3-12-30-6-30 10-3 26-3Q32-3 34 0Z');
function sky(g,cam,rad,t,wet){if(!wet)for(let q=0;q<9;q++){const x=((q*397+t*7)%2200)-1200,y=((q*611)%1700)-850+Math.sin(q)*60;if(Math.hypot(x-cam.x,y-cam.y)<rad+190)g.drawImage(cloud,x-190,y-150,380,300)}
  const p=(t+26)%55;if(p<16){const x=-1300+p*165,y=cam.y0+x*.12;for(const[dx,dy,col]of[[42,-60,'rgba(6,18,12,.3)'],[0,0,wet?'#cdd5d9':'#f3f5f4']]){g.save();g.translate(x+dx,y+dy);g.rotate(.12);g.scale(1.05,1.05);g.fillStyle=col;g.fill(plane);if(!dx){g.fillStyle='#2456b8';g.fillRect(-33,-1.2,9,2.4);g.fillStyle='#9aa4aa';for(const e of[13,-13])g.fillRect(2,e-1.3,6,2.6)}g.restore()}}}

/* signs: corner numbers and braking boards, always upright on screen */
const signs=[];
for(const c of CORNERS)signs.push({s:c.s,side:-c.dir,t:''+c.n,kind:'c'});
for(const c of CORNERS)if([1,4,9,14,15].includes(c.n))for(const q of[150,100,50])signs.push({s:({1:628,4:1583,9:3152,14:4215,15:5135})[c.n]-20-q,side:-c.dir,t:''+q,kind:'b'});
for(const q of signs){const i=T.at(q.s);const p=T.pos(q.s,q.side*(half(i,q.side)+(q.kind==='c'?6.5:3.6)));q.x=p[0];q.y=p[1]}

function tall(g,cam,rad,H){const x0=Math.floor((cam.x-rad)/CELL),x1=Math.floor((cam.x+rad)/CELL),y0=Math.floor((cam.y-rad)/CELL),y1=Math.floor((cam.y+rad)/CELL),r2=(rad+8)**2;
  const bs=boxes.filter(b=>Math.hypot(b.x-cam.x,b.y-cam.y)<rad+b.r+b.h*.5);bank(g,cam,rad);g.fillStyle='rgba(8,20,10,.28)';g.beginPath();for(const b of bs)b.c.forEach(([x,y],i)=>i?g.lineTo(x+8,y-8):g.moveTo(x+8,y-8));g.fill();flag(g,cam,rad);for(const b of bs)boxDraw(g,b,cam,H,false);for(const b of bs)boxDraw(g,b,cam,H,true);
  const k=1+7/(H-7);for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const a=PG.get(i+','+j);if(!a)continue;for(let q=0;q<a.length;q+=4){const dx=a[q]-cam.x,dy=a[q+1]-cam.y;if(dx*dx+dy*dy>r2)continue;const S=11.5*a[q+3];g.drawImage(plants[a[q+2]],cam.x+dx*k-S/2,cam.y+dy*k-S/2,S,S)}}}
/* start gantry, drawn over the cars */
function gantry(g,cam,H,reds){const i=0,a=at(i,T.wl[0]+3),b=at(i,-T.wr[0]-3),h=8,k=1+h/(H-h),up=([x,y])=>[cam.x+(x-cam.x)*k,cam.y+(y-cam.y)*k],A=up(a),B=up(b);if(Math.hypot(a[0]-cam.x,a[1]-cam.y)>260)return;
  g.strokeStyle='#2a2d31';g.lineWidth=.8;g.beginPath();g.moveTo(...a);g.lineTo(...A);g.moveTo(...b);g.lineTo(...B);g.stroke();g.lineWidth=2.2;g.beginPath();g.moveTo(...A);g.lineTo(...B);g.stroke();
  if(reds!=null)for(let q=0;q<5;q++){const f=.3+q*.1;g.fillStyle=q<reds?'#ff2a22':'#111';g.beginPath();g.arc(A[0]+(B[0]-A[0])*f,A[1]+(B[1]-A[1])*f,.8,0,TAU);g.fill()}}
const SC=1.35;
function car(g,c,D,o={}){g.save();g.translate(c.x,c.y);g.rotate(c.psi);const w=(CL+.6)*SC,h=(CW+.6)*SC;
  if(o.ghost){g.globalAlpha=.42}else{g.fillStyle='rgba(6,10,8,.36)';g.beginPath();g.ellipse(.0,0,3.1*SC,1.0*SC,0,0,TAU);g.fill()}
  // front wheels turn with the steering
  g.fillStyle='#15171a';for(const s of[1,-1]){g.save();g.translate(1.65*SC,.8*s*SC);g.rotate((c.delta||0)*1.4);g.fillRect(-.34*SC,-.15*SC,.68*SC,.3*SC);g.restore()}
  g.drawImage(D.sprite,-w/2,-h/2,w,h);
  // Straight Mode: front and rear wings lie open
  if(c.sm){g.fillStyle='#c8f51a';g.fillRect(-2.64*SC,-.72*SC,.12*SC,1.44*SC);for(const q of[1,-1])g.fillRect(2.3*SC,(q>0?.14:-.8)*SC,.12*SC,.66*SC)}
  if(o.tail){g.fillStyle='#ff2020';g.shadowColor='#ff2020';g.shadowBlur=8;g.fillRect(-2.95*SC,-.14*SC,.16*SC,.28*SC)}
  g.restore()}
return{CORNERS,FLAG,paintFlag,trackside,sky,tiles,setTile(v){if(v!==tilePx){tilePx=v;tiles.clear()}},signs,road,tall,gantry,car,GRID,at,palms,KERB,boxes,PG,carSprite,half}};
