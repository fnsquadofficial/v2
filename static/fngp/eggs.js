/* Easter eggs: moments that really happened in Formula 1, played as light jokes. Sources are in the game's README.
   They never touch a car, a lap time or the leaderboard: everything here is only drawn, said or heard. */
const makeEggs=(T,S,store,calm)=>{let G=null,A=null,queue=[],show=0,shown=0,last=-99,used={},gravel=0;const box=document.getElementById('radio');
const at=(s,d)=>T.pos(s,d),head=s=>T.h[T.at(s)];
const TALK={
  gp2:['Fernando, Suzuka 2015','\u201cGP2 engine! GP2!\u201d','Your battery is empty. His whole car felt like that.'],
  battery:['Fernando, China 2026','\u201cBattery world championship\u201d','His name for the 2026 season. Lift early or brake to charge yours.'],
  stupid:['Charles, Baku 2019','\u201cI am stupid. I am stupid.\u201d','His radio after hitting the wall in qualifying. You get to carry on.'],
  alone:['Kimi, Abu Dhabi 2012','\u201cLeave me alone, I know what I\u2019m doing.\u201d','He won that race. The stewards would still like you between the lines.'],
  multi:['Pit wall, Sepang 2013','\u201cMulti 21.\u201d','It meant car 2 stays ahead of car 1. Vettel passed Webber here anyway. Up to you.'],
  mini:['Silverstone 2026','You found the gravel.','So did most of the 22 drivers when they raced toy-brick mini cars there. Alonso won, with some creative shortcuts.'],
  lap41:['Sepang 2016','Lap 41, and you\u2019re leading.','This is the lap Hamilton\u2019s engine let go here. Yours sounds fine. Probably.'],
  spin:['Lance, S\u00e3o Paulo 2024','The green car is in the gravel.','He did it on the formation lap, before the race had even started.'],
  chair:['Fernando, Brazil 2015','Engine gone, sun out, chair free.','He sat down and sunbathed beside the track during qualifying.'],
  broom:['Sepang 2026','One marshal against the monsoon.','A marshal sweeping water off this track became the star of the rain delay.'],
  soft:['Race control','Waiting for a software update.','It really held up the start here in 2026.']};
const seen=()=>store.get('eggs',[]),fresh=id=>!seen().includes(id),mark=id=>{used[id]=1;const a=seen();if(!a.includes(id))store.set('eggs',[...a,id])};
// new ones always play the first time; after that only now and then
const lucky=(id,p)=>!used[id]&&(fresh(id)||Math.random()<p);
function talk(id,p=.45,force){if(!force&&(shown>=3||G.clock-last<25||queue.length||!lucky(id,p))){used[id]=1;return}mark(id);queue.push(id);last=G.clock;shown++}
const green=S.carSprite('#0c5c46','#d3ea3e'),grey=S.carSprite('#3b3f45','#d9412f');
function begin(g,conf){G=g;queue=[];show=0;shown=0;last=-99;used={};gravel=0;box.hidden=true;A=null;
  const pick=(G.wetOn?['broom','spin']:['spin','chair']).sort((a,b)=>fresh(b)-fresh(a)||Math.random()-.5)[0];
  if(fresh(pick)||Math.random()<.5){A={id:pick,t:-1,s:{spin:2195,chair:1262,broom:3128}[pick]}}
  if(G.race&&lucky('soft',.12)&&G.phase==='lights'&&seen().length>1){G.lt=-2.6;last=0;talk('soft',1,true)}}
const gapTo=s=>{const d=s-G.me.c.s;return d<-T.len/2?d+T.len:d>T.len/2?d-T.len:d};
// where the green car is t seconds into its spin
function spinAt(t){const f=Math.min(1,t/3.2),p=1-(1-f)**2.2,s=A.s+70*p,d=T.wl[T.at(A.s)]-1.5+(26-T.wl[T.at(A.s)])*p**1.25,[x,y]=at(s,d);return{x,y,psi:head(s)+.35*Math.min(1,f*4)+p*Math.PI*4.6,delta:-.3,s,d,f}}
function frame(dt){const k=G.me,c=k.c;const go=G.phase==='go';
  if(A&&!k.done&&go){const d=gapTo(A.s);if(A.t<0&&G.clock>8&&d>30&&d<(A.id==='spin'?35+c.u*1.25:120)){A.t=0;if(calm)A.t=9;if(A.id==='spin'){SOUND.play('lock',.7,.95,.3);SOUND.play('skid',.5,.9,.3)}}
    if(A.t>=0){A.t+=dt;if(A.id==='spin'&&A.t<3.1&&!calm){const q=spinAt(A.t);if(!A.hit&&T.surf(T.at(q.s),q.d)>2){A.hit=1;SOUND.play('gravel',.45,1.1,-.4)}
        for(let i=0;i<3&&G.parts.length<420;i++)G.parts.push({x:q.x+(Math.random()-.5)*3,y:q.y+(Math.random()-.5)*3,vx:(Math.random()-.5)*7,vy:(Math.random()-.5)*7,l:.9,L:.9,col:A.hit?'200,160,105':'230,232,235',s:1.7})}
      if(!A.said&&A.t>(A.id==='spin'?1.7:.8)){A.said=1;talk(A.id,1,true)}}}
  // radio lines set off by what you do
  if(!k.done&&go){if(c.soc<1.6e5&&k.inp.thr>.9&&c.u>30&&!used.gp2)talk('gp2');else if(used.gp2&&c.soc<1.6e5&&k.inp.thr>.9&&k.lap>1&&!used.battery)talk('battery');
    gravel=c.surf===4&&c.u>4?gravel+dt:0;if(gravel>.9&&!used.mini)talk('mini');
    if(G.race&&k.lap>1&&!used.multi){const R=G.cars.filter(q=>!q.done).sort((a,b)=>b.lap-a.lap||b.c.s-a.c.s);if(R[1]===k){const d=gapTo(R[0].c.s);if(d>0&&d<c.u*.9)talk('multi')}}
    if(G.race&&k.lap===41&&!used.lap41&&!G.cars.some(q=>q!==k&&(q.lap>41||q.lap===41&&q.c.s>c.s)))talk('lap41',1,true)}
  if(show>0){show-=dt;if(show<=0||G.msgT>0){show=0;box.hidden=true}}
  else if(queue.length&&!(G.msgT>0)){const[a,b,n]=TALK[queue.shift()];box.replaceChildren();for(const[t,x]of[['span',a],['b',b],['small',n]]){const e=document.createElement(t);e.textContent=x;box.append(e)}box.hidden=false;show=6;SOUND.play('radio',.55)}}
const R=(g,x,y,w,h,r=0)=>{g.beginPath();g.roundRect(x,y,w,h,r);g.fill()},O=(g,x,y,r)=>{g.beginPath();g.arc(x,y,r,0,7);g.fill()};
function draw(g,cam,rad,tag){if(!A||A.t<0)return;const near=(x,y)=>Math.hypot(x-cam.x,y-cam.y)<rad+8;
  if(A.id==='spin'){const q=spinAt(A.t);if(!near(q.x,q.y))return;S.car(g,q,{sprite:green},{});A.tag=[q,'Lance'];return}
  const side=A.id==='chair'?-15:11.5,[x,y]=at(A.s,side);if(!near(x,y))return;
  g.save();g.translate(x,y);g.rotate(head(A.s));
  if(A.id==='chair'){S.car(g,{x:-1,y:-3.6,psi:.18,delta:.2},{sprite:grey},{});g.translate(1.2,1.2);g.rotate(.5);g.scale(2.1,2.1);
    g.fillStyle='rgba(6,10,8,.3)';R(g,-1.05,-.55,2.3,.95,.1);g.fillStyle='#8a5a34';R(g,-1.1,-.42,2.2,.09);R(g,-1.1,.33,2.2,.09);for(let i=0;i<7;i++){g.fillStyle=i%2?'#fbfcf8':'#2b78c5';R(g,-1+i*.28,-.34,.28,.68)}
    g.fillStyle='#e9ebee';R(g,-.42,-.24,.86,.48,.16);R(g,.36,-.22,.72,.17,.07);R(g,.36,.05,.72,.17,.07);g.fillStyle='#d9412f';R(g,-.1,-.24,.12,.48);g.fillStyle='#15171a';R(g,1.02,-.24,.2,.2,.05);R(g,1.02,.04,.2,.2,.05);
    g.strokeStyle='#e9ebee';g.lineWidth=.14;g.lineCap='round';g.beginPath();g.moveTo(-.3,-.22);g.lineTo(-.62,-.44);g.lineTo(-.82,-.12);g.moveTo(-.3,.22);g.lineTo(-.62,.44);g.lineTo(-.82,.12);g.stroke();g.fillStyle='#3a2417';O(g,-.72,0,.25);g.fillStyle='#d9a577';O(g,-.65,0,.2);g.fillStyle='#111';R(g,-.6,-.17,.1,.34,.04);
    g.restore();A.tag=[{x,y:y+2},'Fernando'];return}
  // the marshal: orange suit, wide broom, water flying
  const sw=calm?0:Math.sin(G.clock*5.2);g.fillStyle='rgba(150,185,205,.5)';g.beginPath();g.ellipse(0,-3,6.5,2.4,0,0,7);g.fill();g.scale(1.9,1.9);g.rotate(sw*.28);
  g.fillStyle='rgba(6,10,8,.3)';O(g,.12,-.1,.5);g.strokeStyle='#c9a06a';g.lineWidth=.09;g.beginPath();g.moveTo(.1,.25);g.lineTo(.1,-1.75);g.stroke();g.fillStyle='#2456b8';R(g,-.6,-1.95,1.4,.26,.05);g.fillStyle='rgba(225,238,246,.85)';for(let i=0;i<7;i++)O(g,-.6+i*.24,-2.2-((i*37%10)/10+Math.abs(sw))*.5,.06);
  g.fillStyle='#f2701d';R(g,-.42,-.24,.84,.5,.2);g.fillStyle='#e9f06a';R(g,-.42,-.03,.84,.09);g.strokeStyle='#f2701d';g.lineWidth=.17;g.lineCap='round';g.beginPath();g.moveTo(-.34,0);g.lineTo(.06,-.62);g.moveTo(.34,0);g.lineTo(.12,-.4);g.stroke();g.fillStyle='#fbfcf8';O(g,0,.02,.23);
  g.restore();A.tag=[{x,y},'Marshal']}
return{begin,frame,draw,talk:(id,p)=>G&&!G.sim&&!used[id]&&talk(id,p),tag(){const t=A&&A.t>=0?A.tag:null;return t},TALK,get actor(){return A},set actor(v){A=v},hide(){box.hidden=true;show=0;queue=[]}}};
