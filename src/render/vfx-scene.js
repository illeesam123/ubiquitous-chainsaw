// ================================================================
// 렌더: VFX·후처리·성능·장면
// 합쳐진 모듈(원래 파일): 98_vfx.js, 99_post.js, 100_perf.js, 102_scene.js
// ================================================================

/* ---- 98_vfx.js ---- */
// ================= 통합 이미터 (VFX) — PixiJS ParticleContainer 기반 =================
// 불·연기·먼지·불씨·불꽃·폭발·충격파를 하나의 입자 시스템으로 그린다. 화면 위 별도 WebGL 캔버스에 그린 뒤 한 번에 합성한다.
// WebGL 을 쓸 수 없으면 Canvas2D 로 같은 입자를 그린다(품질만 낮아짐).
//
// 사용법 (월드 좌표 x,y = 타일 단위, 높이/오프셋은 z=1 기준 픽셀)
//   vfx.burst('boom', x, y, {s:1.2})            한 번 터뜨리기(복합 프리셋도 가능: boom, nadeSmoke …)
//   vfx.src(key, 'fire', x, y, rate, {h:6})     지속 방출: 소유자가 매 틱 호출(초당 rate 개). key 가 같으면 한 이미터로 본다
//   vfx.timed('smokeDark', x, y, rate, 12)      지금부터 dur 초 동안 방출
//   vfx.add('myPreset', {...})                  새 프리셋 등록(아래 PRESETS 참고)
// 프리셋 필드: tex(puff|smoke|flame|spark|ring|flash) add(가산혼합) life[a,b] sp[a,b](옆으로 px/s) up[a,b](위로 px/s) grav drag
//   layer('ground'=유닛 아래, 기본 'air'=위) blend('screen'|add) norot(회전 안 함) s0 s1(크기 px) a(최대 투명도) k(페이드 지수) cols[3색:시작·중간·끝] rot spin iso(바닥에 눕힘) jit(위치 흩뿌림 px) combo[[프리셋,개수],…]
const VFX={on:true,res:.65,max:1600,P:[],srcs:new Map(),timed:[],ready:false,fail:'',app:null,g:null,lastSpawn:0,stat:{n:0}};
try{if(localStorage.getItem('trench.vfx')==='0')VFX.on=false;const r=parseFloat(localStorage.getItem('trench.vfxres'));if(r>=.25&&r<=1)VFX.res=r;}catch(e){}   // 입자 층 해상도 배율(기본 .65): 연기·불빛은 흐려서 낮춰도 티가 안 나고 GPU 채움 연산이 크게 준다
const _C=(r,g,b)=>[r,g,b];
const PRESETS={
  fire:      {tex:'flame',add:true,norot:true,life:[.35,.7],sp:[0,4],up:[24,44],s0:17,s1:4,a:.95,k:1.2,cols:[_C(255,205,100),_C(255,120,35),_C(170,45,18)],jit:3},
  fireBig:   {tex:'flame',add:true,norot:true,life:[.5,1],sp:[0,3],up:[30,60],s0:36,s1:12,a:.9,k:1.1,cols:[_C(255,200,90),_C(255,112,30),_C(165,40,15)],jit:8},
  glow:      {tex:'puff',blend:'screen',life:[.35,.6],sp:[0,0],up:[0,2],s0:70,s1:84,a:.2,k:1,cols:[_C(255,170,80),_C(255,140,60),_C(255,110,50)],jit:2},
  ember:     {tex:'spark',add:true,life:[.8,1.7],sp:[0,16],up:[16,46],grav:6,drag:.4,s0:3.4,s1:1,a:1,k:.8,cols:[_C(255,220,120),_C(255,140,50),_C(180,60,30)],jit:4},
  spark:     {tex:'spark',add:true,life:[.15,.32],sp:[24,70],up:[10,46],grav:180,s0:5,s1:1,a:1,k:1,cols:[_C(255,250,200),_C(255,200,90),_C(255,120,40)],jit:1},
  smoke:     {tex:'smoke',life:[1.6,2.7],sp:[0,7],up:[13,24],drag:.15,s0:9,s1:32,a:.36,k:1.1,cols:[_C(176,174,170),_C(150,148,144),_C(120,118,115)],spin:.5,jit:2,wind:5},
  smokeDark: {tex:'smoke',life:[1.8,3],sp:[0,8],up:[14,26],drag:.15,s0:9,s1:34,a:.46,k:1.1,cols:[_C(66,62,58),_C(88,84,80),_C(112,110,106)],spin:.5,jit:2,wind:6},
  blastSmoke:{tex:'smoke',life:[.9,1.7],sp:[8,34],up:[14,42],drag:1.2,s0:16,s1:46,a:.55,k:1.2,cols:[_C(60,55,50),_C(90,85,80),_C(120,118,114)],spin:.8,jit:5},
  gren:      {tex:'smoke',life:[2.2,3.6],sp:[2,18],up:[2,8],drag:.5,s0:24,s1:58,a:.42,k:1.3,cols:[_C(214,214,208),_C(196,196,190),_C(176,176,172)],spin:.3,jit:6},
  dust:      {tex:'puff',life:[.45,.85],sp:[6,22],up:[3,13],drag:1.5,s0:6,s1:19,a:.5,k:1.2,cols:[_C(124,98,66),_C(112,90,60),_C(100,80,56)],jit:3},
  dustDemo:  {tex:'puff',life:[.45,.85],sp:[6,22],up:[3,13],drag:1.5,s0:6,s1:19,a:.5,k:1.2,cols:[_C(190,174,140),_C(176,160,128),_C(160,146,118)],jit:3},
  dustHeal:  {tex:'puff',add:true,life:[.5,.9],sp:[2,10],up:[10,26],s0:4,s1:11,a:.5,k:1,cols:[_C(170,255,170),_C(130,230,140),_C(90,190,110)],jit:3},
  fireball:  {tex:'puff',add:true,life:[.25,.5],sp:[10,42],up:[8,40],drag:2,s0:24,s1:42,a:.85,k:1.2,cols:[_C(255,236,170),_C(255,140,50),_C(150,50,20)],jit:6},
  flash:     {tex:'flash',add:true,life:[.12,.2],sp:[0,0],up:[8,10],s0:80,s1:130,a:1,k:1.5,cols:[_C(255,255,230),_C(255,220,150),_C(255,160,80)],jit:0},
  ring:      {layer:'ground',tex:'ring',blend:'screen',iso:true,life:[.3,.45],sp:[0,0],up:[0,0],s0:18,s1:120,a:.6,k:1.4,cols:[_C(255,235,190),_C(255,200,140),_C(255,170,110)],jit:0},
  boom:      {combo:[['flash',1],['ring',1],['fireball',6],['spark',10],['blastSmoke',7],['ember',4]]},
  puffSmoke: {combo:[['smoke',3],['dust',1]]},
};
const vfx={
  add(name,def){PRESETS[name]=def;},
  burst(name,x,y,o){
    const pr=PRESETS[name];if(!pr||!VFX.on||!G)return;o=o||{};
    if(pr.combo){const m=o.n==null?1:o.n;for(const [nm,c] of pr.combo)this.burst(nm,x,y,Object.assign({},o,{n:Math.max(1,Math.round(c*m*(o.s&&o.s<1?o.s:1)))}));return;}
    const n=o.n==null?1:o.n;for(let i=0;i<n;i++)spawn(pr,x,y,o);
  },
  src(key,name,x,y,rate,o){
    if(!VFX.on||!G)return;let s=VFX.srcs.get(key);if(!s){s={a:Math.random(),seen:0};VFX.srcs.set(key,s);}
    s.seen=VFX.tick;if((name==='fire'||name==='fireBig')&&VFX.heat.length<24)VFX.heat.push({x,y,h:(o&&o.h)||0,dx:(o&&o.dx)||0,s:(o&&o.s)||1});
    s.a+=rate*VFX.dt;while(s.a>=1){s.a-=1;this.burst(name,x,y,o);}
  },
  timed(name,x,y,rate,dur,o){VFX.timed.push({name,x,y,rate,t:dur,o,key:{}});},
};
VFX.bloomOn=true;try{if(localStorage.getItem('trench.bloom')==='0')VFX.bloomOn=false;}catch(e){}
VFX.tick=0;VFX.dt=0;VFX.heat=[];VFX.shock=[];VFX.trails=new Map();VFX.scorch=[];
function rr(a,b){return a+(b-a)*Math.random();}
function spawn(pr,x,y,o){
  if(VFX.P.length>=VFX.max)return;
  const S=o.s||1,ang=Math.random()*6.283,sp=rr(pr.sp[0],pr.sp[1])*S;
  const jx=o.jx?(Math.random()*2-1)*o.jx:0,jy=o.jx?(Math.random()*2-1)*o.jx:0,jit=(pr.jit||0)*S;
  const p={pr,x:x+jx,y:y+jy,dx:(o.dx||0)+(Math.random()*2-1)*jit,dy:(Math.random()*2-1)*jit*.5,h:(o.h||0),
    vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp*.5,vh:rr(pr.up[0],pr.up[1])*(o.up||1),t:0,life:rr(pr.life[0],pr.life[1])*(o.life||1),
    z0:pr.s0*S,z1:pr.s1*S,rot:Math.random()*6.283,spin:(Math.random()*2-1)*(pr.spin||0),a:pr.a*(o.a||1),cols:o.cols||pr.cols,pp:null};
  VFX.P.push(p);
}
// ---- 텍스처 아틀라스 (64px 칸 × 4×2) ----
const VX_CELL={puff:0,smoke:1,flame:2,spark:3,ring:4,flash:5};
function vxAtlas(){
  const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');
  const cell=(i)=>[(i%4)*64+32,((i/4)|0)*64+32];
  const rad=(i,stops,r)=>{const [x,y]=cell(i),gr=g.createRadialGradient(x,y,0,x,y,r||30);for(const [o,a] of stops)gr.addColorStop(o,`rgba(255,255,255,${a})`);g.fillStyle=gr;g.fillRect(x-32,y-32,64,64);};
  rad(0,[[0,1],[.35,.62],[.7,.16],[1,0]]);
  {const [x,y]=cell(1);for(const [dx,dy,r,a] of [[0,0,22,.55],[-9,-5,16,.5],[9,-4,16,.5],[-4,8,15,.45],[8,8,14,.42],[0,-10,14,.4]]){const gr=g.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,r);gr.addColorStop(0,`rgba(255,255,255,${a})`);gr.addColorStop(.6,`rgba(255,255,255,${a*.45})`);gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x-32,y-32,64,64);}}
  {const [x,y]=cell(2);g.save();try{g.filter='blur(2.2px)';}catch(e){}g.translate(x,y);const gr=g.createRadialGradient(0,8,0,0,0,30);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.5,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.moveTo(0,-30);g.bezierCurveTo(20,-12,26,8,0,26);g.bezierCurveTo(-26,8,-20,-12,0,-30);g.fill();g.restore();}
  rad(3,[[0,1],[.22,.9],[.55,.25],[1,0]]);
  {const [x,y]=cell(4),gr=g.createRadialGradient(x,y,0,x,y,31);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.7,'rgba(255,255,255,0)');gr.addColorStop(.86,'rgba(255,255,255,1)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x-32,y-32,64,64);}
  rad(5,[[0,1],[.2,.8],[.55,.25],[1,0]]);
  return c;
}
// ---- Pixi 초기화 ----
(async function(){
  try{
    if(typeof PIXI==='undefined'||!PIXI.ParticleContainer||!PIXI.Particle)throw new Error('Pixi 입자 컨테이너 없음');
    const t=document.createElement('canvas'),gl=t.getContext('webgl2')||t.getContext('webgl');if(!gl)throw new Error('WebGL 없음');
    const app=new PIXI.Application();
    await app.init({width:Math.max(1,W||800),height:Math.max(1,H||600),resolution:(DPR||1)*VFX.res,autoDensity:false,backgroundAlpha:0,antialias:false,preference:'webgl',autoStart:false,sharedTicker:false});
    try{app.ticker.stop();}catch(e){}
    VFX.atlas=vxAtlas();const base=PIXI.Texture.from(VFX.atlas);base.source.scaleMode='linear';
    VFX.tex={};for(const k in VX_CELL){const i=VX_CELL[k];VFX.tex[k]=new PIXI.Texture({source:base.source,frame:new PIXI.Rectangle((i%4)*64,((i/4)|0)*64,64,64)});}
    const mk=(blend)=>{const c=new PIXI.ParticleContainer({dynamicProperties:{position:true,scale:true,rotation:true,color:true}});c.blendMode=blend;app.stage.addChild(c);return c;};
    VFX.cn=mk('normal');VFX.ca=mk('add');VFX.cs=mk('screen');
    const mr=(blend)=>{const c=new PIXI.Container();c.blendMode=blend;app.stage.addChild(c);return c;};
    VFX.rn=mr('normal');VFX.ra=mr('add');
    try{VFX.bloom=new PIXI.BlurFilter({strength:7,quality:2});}catch(e){VFX.bloom=null;}   // 가산 층 블룸(번지는 빛)
    {const t=document.createElement('canvas');t.width=64;t.height=12;const g=t.getContext('2d');   // 꼬리 줄(MeshRope)용: 꼬리→머리로 진해지고 위아래가 부드러운 띠
      const gx=g.createLinearGradient(0,0,64,0);gx.addColorStop(0,'rgba(255,255,255,0)');gx.addColorStop(.7,'rgba(255,255,255,.55)');gx.addColorStop(1,'rgba(255,255,255,1)');g.fillStyle=gx;g.fillRect(0,0,64,12);
      g.globalCompositeOperation='destination-in';const gy=g.createLinearGradient(0,0,0,12);gy.addColorStop(0,'rgba(0,0,0,0)');gy.addColorStop(.5,'rgba(0,0,0,1)');gy.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gy;g.fillRect(0,0,64,12);
      VFX.ttex=PIXI.Texture.from(t);}
    vxBakeScorch(app);
    VFX.wx=(typeof wxInit==='function')?wxInit(app,VFX.rn):null;   // 날씨 셰이더 오버레이(99_post.js): 같은 앱·같은 패스에서 그린다
    VFX.app=app;VFX.ready=true;
  }catch(e){VFX.fail=String(e&&e.message||e);VFX.atlas=VFX.atlas||vxAtlas();console.warn('[VFX] Pixi 사용 불가 → Canvas 경로:',VFX.fail);}
})();
// ---- 갱신(시뮬레이션 시간) ----
function vxStep(dt){
  if(!G)return;
  if(VFX.g!==G){VFX.g=G;VFX.P.length=0;VFX.srcs.clear();VFX.timed.length=0;VFX.hl=0;}
  VFX.dt=dt;VFX.tick++;VFX.heat.length=0;
  for(let i=VFX.shock.length-1;i>=0;i--){const q=VFX.shock[i];q.t+=dt;if(q.t>=q.life)VFX.shock.splice(i,1);}
  for(let i=VFX.scorch.length-1;i>=0;i--){const q=VFX.scorch[i];q.t+=dt;if(q.t>=q.life)VFX.scorch.splice(i,1);}
  const P=VFX.P;
  for(let i=P.length-1;i>=0;i--){
    const p=P[i];p.t+=dt;if(p.t>=p.life){P[i]=P[P.length-1];P.pop();continue;}
    const pr=p.pr,dr=Math.exp(-(pr.drag||0)*dt);
    p.vx*=dr;p.vy*=dr;p.vh*=dr;p.vh-=(pr.grav||0)*dt;
    p.dx+=(p.vx+(pr.wind||0))*dt;p.dy+=p.vy*dt;p.h+=p.vh*dt;p.rot+=p.spin*dt;
  }
  vxSources(dt);vxTrails(dt);
  for(let i=VFX.timed.length-1;i>=0;i--){const q=VFX.timed[i];q.t-=dt;if(q.t<=0){VFX.timed.splice(i,1);continue;}vfx.src(q.key,q.name,q.x,q.y,q.rate,q.o);}
  if(VFX.tick%60===0)for(const [k,s] of VFX.srcs)if(VFX.tick-s.seen>90)VFX.srcs.delete(k);
}
const vxOn=(x,y,m)=>{const [sx,sy]=toS(x,y);m=(m||80)*cam.z+40;return sx>-m&&sx<W+m&&sy>-m-60&&sy<H+m;};
// ---- 방출원: 게임 안의 불·연기 사용처 ----
VFX.hlList=[];
function vxSources(dt){
  const T=G.time||0;
  // 1) 불 켜진 모닥불 · 공방 굴뚝 · 추락 잔해 · 심하게 부서진 구조물 (0.5초마다 목록 갱신)
  VFX.hl=(VFX.hl||0)-dt;
  if(VFX.hl<=0){
    VFX.hl=.5;const L=[];
    for(const o of G.obSet){
      const t=o.type;
      if(t==='campfire'&&o.lit)L.push([o,'camp']);
      else if(t==='workshop')L.push([o,'ws']);
      else if(t==='wreckheli'||t==='wreckjet')L.push([o,'wreck']);
      else if(o.max&&o.hp<o.max*.42&&!o.fun&&(o.size>=1&&OB[t]&&(OB[t].building||OB[t].cost||t==='tower'||t==='bunker')))L.push([o,'hurt']);
    }
    VFX.hlList=L;
  }
  for(const [o,k] of VFX.hlList){
    if(!G.obSet.has(o))continue;const sz=o.size||1,x=o.x+sz/2,y=o.y+sz/2;if(!vxOn(x,y,110))continue;
    if(k==='camp'){
      vfx.src(o,'fire',x,y,16,{h:2});vfx.src(o.x+'g'+o.y,'glow',x,y,3.2,{h:6});vfx.src(o.x+'e'+o.y,'ember',x,y,2,{h:6});vfx.src(o.x+'s'+o.y,'smokeDark',x,y,3.6,{h:10,s:.8});
    }else if(k==='ws'){
      const t=typeof wsTier==='function'?Math.min(2,wsTier(o)):0,ch=CHIM[t]||CHIM[0],busy=!!o.job,wx=o.x+1,wy=o.y+1;
      ch.forEach((c,i)=>{
        vfx.src(o.x+'w'+o.y+'c'+i,'smoke',wx,wy,busy?5:2.6,{dx:c[0],h:-c[1],s:.85});
        if(busy)vfx.src(o.x+'f'+o.y+'c'+i,'glow',wx,wy,2,{dx:c[0],h:-c[1]+2,s:.22});
      });
    }else if(k==='wreck'){
      vfx.src(o.x+'k'+o.y,'smokeDark',x,y,2.4,{h:14,jx:.5,s:1.1});if(Math.random()<dt*1.2)vfx.burst('ember',x,y,{h:12,jx:.6});
    }else{
      const q=1-o.hp/o.max;vfx.src(o.x+'h'+o.y,'smokeDark',x,y,1.5+q*2.5,{h:10+sz*6,jx:sz*.3,s:.9});
      if(o.hp<o.max*.25)vfx.src(o.x+'i'+o.y,'fire',x,y,5,{h:8+sz*5,jx:sz*.25,s:.9});
    }
  }
  // 2) 화염·연막 지대
  if(G.zones)for(const z of G.zones){
    if(z.t<=0||!vxOn(z.x,z.y,90))continue;
    if(z.kind==='fire'){const f=Math.min(1,z.t/1.5);vfx.src(z,'fireBig',z.x,z.y,44*f*(z.r/1.6),{jx:z.r*.5,s:.9});vfx.src({z,k:1},'smokeDark',z.x,z.y,5*f,{h:18,jx:z.r*.5});vfx.src({z,k:2},'ember',z.x,z.y,4*f,{h:6,jx:z.r*.6});}
    else if(z.kind==='smoke'){const age=(z.max||14)-z.t,f=Math.min(1,z.t/3)*Math.min(1,age/1.2+.2);vfx.src(z,'gren',z.x,z.y,12*f*(z.r/2.4),{h:12,jx:z.r*.65});}
  }
  // 3) 화염병 장착 드론 · 새로 격침된 차량
  for(const v of G.vehicles){
    if(v.type==='drone'&&!v.dead&&typeof droneArmed==='function'&&droneArmed(v)&&vxOn(v.x,v.y,60)){const bob=Math.sin((v.anim||0)*7)*2;vfx.src(v,'fire',v.x,v.y,12,{h:12+bob,s:.45,up:.3});vfx.src({v,g:1},'glow',v.x,v.y,2.5,{h:13+bob,s:.2});}
    if(v.dead&&!v.vfxDone){v.vfxDone=true;if(v.type!=='drone'){vfx.timed('smokeDark',v.x,v.y,6,14,{h:8,jx:.25,s:1.1});vfx.timed('fire',v.x,v.y,10,5,{h:6,jx:.3,s:1});}}
  }
}
// ---- 꼬리 줄(MeshRope): 포탄·드론 궤적 ----
const TRL_N=14;
vfx.trail=function(key,x,y,h,o){
  if(!VFX.on||!VFX.ready)return;let t=VFX.trails.get(key);
  if(!t){t={pts:[],o:o||{},seen:0,rope:null};VFX.trails.set(key,t);}
  t.seen=VFX.tick;t.o=o||t.o;const L=t.pts[t.pts.length-1];
  if(!L||Math.hypot(L.x-x,L.y-y)>.04||Math.abs(L.h-h)>1)t.pts.push({x,y,h});
  if(t.pts.length>(t.o.len||TRL_N))t.pts.shift();
};
function vxTrails(dt){
  for(const sh of G.shells||[]){const p=Math.min(1,sh.t/sh.d),x=sh.x+(sh.tx-sh.x)*p,y=sh.y+(sh.ty-sh.y)*p,arc=Math.sin(p*Math.PI)*3.2;vfx.trail(sh,x,y,9+arc*5,{col:[214,210,202],a:.8,len:12,w:.7});}
  for(const v of G.vehicles||[])if(v.type==='drone'&&!v.dead&&v.alt!==0){const armed=typeof droneArmed==='function'&&droneArmed(v);vfx.trail(v,v.x,v.y,14+Math.sin((v.anim||0)*7)*2,armed?{col:[255,150,60],a:.55,len:10,add:true,w:.6}:{col:[230,230,224],a:.28,len:9,w:.5});}
  for(const [k,t] of VFX.trails){if(VFX.tick-t.seen>1){t.pts.shift();if(t.pts.length<2){if(t.rope){t.rope.destroy();}VFX.trails.delete(k);}}}
}
function vxDrawTrails(S){
  const z=cam.z;let any=false;
  for(const [k,t] of VFX.trails){
    if(t.pts.length<2){if(t.rope)t.rope.visible=false;continue;}
    if(!t.rope){const pts=[];for(let i=0;i<TRL_N;i++)pts.push(new PIXI.Point(0,0));t.rp=pts;t.rope=new PIXI.MeshRope({texture:VFX.ttex,points:pts,textureScale:0});(t.o.add?VFX.ra:VFX.rn).addChild(t.rope);}
    {const par=S?(t.o.add?S.ra:S.rn):(t.o.add?VFX.ra:VFX.rn);if(t.rope.parent!==par)par.addChild(t.rope);}
    const r=t.rope,n=t.pts.length;r.visible=true;
    for(let i=0;i<TRL_N;i++){const q=t.pts[Math.max(0,Math.min(n-1,i-(TRL_N-n)))],[sx,sy]=toS(q.x,q.y);t.rp[i].x=sx;t.rp[i].y=sy-q.h*z;}
    const c=t.o.col||[255,255,255];r.tint=(c[0]<<16)|(c[1]<<8)|c[2];r.alpha=t.o.a||.4;r.scale.set(1);any=true;
  }
  return any;
}
// ---- 그을음 자국: Pixi 렌더텍스처 + 블러로 변형 4장을 구워 캔버스 바닥에 찍는다 ----
function vxBakeScorch(app){
  try{
    for(let i=0;i<4;i++){
      const rt=PIXI.RenderTexture.create({width:128,height:64,resolution:1}),c=new PIXI.Container(),g=new PIXI.Graphics();
      g.ellipse(64,32,44,20).fill({color:0x14100c,alpha:.75});
      for(let k=0;k<7;k++){const a=Math.random()*6.283,d=18+Math.random()*16;g.ellipse(64+Math.cos(a)*d,32+Math.sin(a)*d*.5,8+Math.random()*10,4+Math.random()*5).fill({color:0x0e0b08,alpha:.55});}
      g.ellipse(64,32,18,8).fill({color:0x050403,alpha:.6});
      c.addChild(g);c.filters=[new PIXI.BlurFilter({strength:3.5,quality:3})];
      app.renderer.render({container:c,target:rt});
      const src=app.renderer.extract.canvas({target:rt}),cv2=document.createElement('canvas');cv2.width=128;cv2.height=64;cv2.getContext('2d').drawImage(src,0,0);
      VFX.scorchTex=VFX.scorchTex||[];VFX.scorchTex.push(cv2);
    }
  }catch(e){console.warn('[VFX] 그을음 텍스처 굽기 실패:',e&&e.message);}
}
vfx.scorch=function(x,y,r){
  if(!VFX.on||!G)return;
  for(const q of VFX.scorch)if(Math.hypot(q.x-x,q.y-y)<r*.5&&q.t<q.life*.5){q.t=Math.min(q.t,q.life*.3);return;}
  if(VFX.scorch.length>=110)VFX.scorch.shift();
  VFX.scorch.push({x,y,r,t:0,life:110,v:(Math.random()*4)|0});
};
function vxDrawScorch(){
  const T=VFX.scorchTex;if(!T||!T.length||!VFX.scorch.length)return;
  const z=cam.z;
  for(const q of VFX.scorch){
    const [sx,sy]=toS(q.x,q.y),w=q.r*70*z,h=w*.5;if(sx<-w||sx>W+w||sy<-h||sy>H+h)continue;
    const k=q.t/q.life;cx.globalAlpha=Math.min(1,q.t*3+.2)*(1-k*k)*.8;cx.drawImage(T[q.v%T.length],sx-w/2,sy-h/2,w,h);
  }
  cx.globalAlpha=1;
}
// ---- 그리기: 층(layer) 별로 한 번씩. 'ground' = 유닛·건물 아래(지면 직후), 'air' = 맨 위 ----
function vxDraw(layer){
  if(!VFX.on||!G||VFX.g!==G)return;
  layer=layer||'air';
  const z=cam.z,P=VFX.P;let n=0;
  if(layer==='ground')vxDrawScorch();
  if(GL.sceneOn&&VFX.ready&&typeof vxSceneFill==='function'){VFX.stat.n=vxSceneFill(layer);return;}
  if(VFX.ready){
    const ap=VFX.app,rs=(DPR||1)*VFX.res;if(ap.renderer.width!==W||ap.renderer.height!==H||Math.abs(ap.renderer.resolution-rs)>.001){try{ap.renderer.resize(W,H,rs);}catch(e){ap.renderer.resize(W,H);}}
    VFX.cn.removeParticles();VFX.ca.removeParticles();VFX.cs.removeParticles();
    const cnt=[0,0,0];
    for(const p of P){
      const pr=p.pr;if((pr.layer||'air')!==layer)continue;
      const [sx,sy]=toS(p.x,p.y),k=p.t/p.life,sz=(p.z0+(p.z1-p.z0)*k)*z/64;
      const px=sx+p.dx*z,py=sy+(p.dy-p.h)*z,m=sz*64;
      if(px<-m||px>W+m||py<-m||py>H+m)continue;
      let q=p.pp;if(!q){q=p.pp=new PIXI.Particle({texture:VFX.tex[pr.tex],anchorX:.5,anchorY:.5});}
      const c=vxCol(p.cols,k),al=p.a*(k<.1?k/.1:1)*Math.pow(1-k,pr.k||1);
      q.x=px;q.y=py;q.scaleX=sz;q.scaleY=pr.iso?sz*.5:sz;q.rotation=(pr.iso||pr.norot)?0:p.rot;q.tint=c;q.alpha=al;
      const bi=pr.blend==='screen'?2:pr.add?1:0;(bi===2?VFX.cs:bi===1?VFX.ca:VFX.cn).addParticle(q);cnt[bi]++;n++;
    }
    const tr=layer==='air'?vxDrawTrails():false,wxa=layer==='air'&&VFX.wx&&wxUpdate(VFX.wx);
    if(n||tr||wxa){
      VFX.cn.update&&VFX.cn.update();VFX.ca.update&&VFX.ca.update();VFX.cs.update&&VFX.cs.update();
      const passes=[[VFX.cn,VFX.rn,'source-over',cnt[0]],[VFX.ca,VFX.ra,'lighter',cnt[1]],[VFX.cs,null,'screen',cnt[2]]],sv=cx.globalCompositeOperation;
      for(const [a,b,op,c] of passes){
        const hasT=!!b&&(tr||wxa)&&b.children.some(r=>r.visible);if(!c&&!hasT)continue;
        for(const q of [VFX.cn,VFX.ca,VFX.cs,VFX.rn,VFX.ra])q.visible=false;a.visible=true;if(b)b.visible=hasT;
        ap.renderer.render({container:ap.stage});cx.globalCompositeOperation=op;cx.drawImage(ap.canvas,0,0,W,H);
        if(op==='lighter'&&c&&VFX.bloom&&VFX.bloomOn){   // 블룸: 같은 가산 층을 흐려서 한 번 더 겹친다
          a.filters=[VFX.bloom];a.alpha=.7;ap.renderer.render({container:ap.stage});a.filters=null;a.alpha=1;
          cx.drawImage(ap.canvas,0,0,W,H);
        }
      }
      cx.globalCompositeOperation=sv;for(const q of [VFX.cn,VFX.ca,VFX.cs,VFX.rn,VFX.ra])q.visible=true;
    }
  }else{
    const sv=cx.globalCompositeOperation;
    for(const p of P){
      if((p.pr.layer||'air')!==layer)continue;
      const [sx,sy]=toS(p.x,p.y),k=p.t/p.life,pr=p.pr,r=(p.z0+(p.z1-p.z0)*k)*z*.5;
      const px=sx+p.dx*z,py=sy+(p.dy-p.h)*z;if(px<-r||px>W+r||py<-r||py>H+r)continue;
      const c=vxCol(p.cols,k),al=p.a*(k<.1?k/.1:1)*Math.pow(1-k,pr.k||1),rgb=`${c>>16},${(c>>8)&255},${c&255}`;
      cx.globalCompositeOperation=pr.blend==='screen'?'screen':pr.add?'lighter':'source-over';
      const g=cx.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,`rgba(${rgb},${al})`);g.addColorStop(1,`rgba(${rgb},0)`);cx.fillStyle=g;cx.fillRect(px-r,py-r*(pr.iso?.5:1),r*2,r*(pr.iso?1:2));n++;
    }
    cx.globalCompositeOperation=sv;
  }
  VFX.stat.n=n;
}
function vxCol(c,k){
  const a=k<.5?c[0]:c[1],b=k<.5?c[1]:c[2],m=k<.5?k*2:(k-.5)*2;
  return ((a[0]+(b[0]-a[0])*m)<<16)|((a[1]+(b[1]-a[1])*m)<<8)|((a[2]+(b[2]-a[2])*m)|0);
}
// ---- 기존 이펙트(G.fx)를 이미터로 대체 ----
{const _fp=fxPush;fxPush=function(f){
  if(VFX.on&&G)try{
    switch(f.k){
      case 'boom':{const sc=Math.max(.7,Math.min(1.6,(f.d||.5)/.5*.9));vfx.burst('boom',f.x,f.y,{s:sc});vfx.scorch(f.x,f.y,.55*sc);if(VFX.shock.length<6)VFX.shock.push({x:f.x,y:f.y,t:0,life:.55,s:sc});if(sc>=1.2&&typeof post!=='undefined')post.pulse(.16);break;}
      case 'smoke':vfx.burst('puffSmoke',f.x,f.y,{h:6,n:Math.max(1,Math.round((f.d||1)*1.4)),s:1+Math.min(1,(f.d||1)/3)*.5});break;
      case 'dust':vfx.burst(f.kind==='demo'?'dustDemo':f.kind==='heal'?'dustHeal':'dust',f.x,f.y,{n:3,s:1});break;
      case 'chip':vfx.burst(f.kind==='demo'?'dustDemo':f.kind==='heal'?'dustHeal':'dust',f.x,f.y,{n:1,s:.6,h:3});break;
      case 'spark':vfx.burst('spark',f.x,f.y,{n:4,h:10});break;
    }
  }catch(e){}
  return _fp(f);
};}
{const _b=drawFxBoom,_s=drawFxSmoke,_d=drawFxDust,_k=drawFxSpark;   // 입자가 대신 그린다(스프라이트 굽기 REC 중에는 옛 그림)
  drawFxBoom=function(f){if(REC||!VFX.on)return _b(f);};drawFxSmoke=function(f){if(REC||!VFX.on)return _s(f);};
  drawFxDust=function(f){if(REC||!VFX.on)return _d(f);};drawFxSpark=function(f){if(REC||!VFX.on)return _k(f);};}
// 연막·화염 지대의 옛 캔버스 그림은 끈다(입자가 대신 그린다). 번쩍임(flash)만 옛 그림 유지
{const _de=drawExp;drawExp=function(){
  if(!VFX.on||!G.zones)return _de.apply(this,arguments);
  const all=G.zones;G.zones=all.filter(q=>q.kind!=='fire'&&q.kind!=='smoke');
  try{return _de.apply(this,arguments);}finally{G.zones=all;}
};}
{const _sw=stepWorld;stepWorld=function(dt){const r=_sw(dt);try{vxStep(dt);}catch(e){console.error('VFX 오류',e);}return r;};}
{const _dg=drawWeatherGround;drawWeatherGround=function(){const r=_dg.apply(this,arguments);try{vxDraw('ground');}catch(e){console.error('VFX 지면층 오류',e);}return r;};}
{const _dw=drawWeatherOverlay;drawWeatherOverlay=function(){if(VFX.airDone)VFX.airDone=false;else try{vxDraw('air');}catch(e){console.error('VFX 그리기 오류',e);}return _dw.apply(this,arguments);};}
// 시뮬레이션이 멈춘 동안(일시정지·준비)에도 입자는 천천히 흘러가게 하진 않는다. 설정에서 끄고 켜기: localStorage 'trench.vfx'

/* ---- 99_post.js ---- */
// ================= 후처리: 장면 업로드 없는 가벼운 방식 =================
// 예전엔 완성된 화면을 매 프레임 통째로 Pixi 텍스처로 올려 필터를 걸었다(전체 화면 업로드 + 별도 WebGL 컨텍스트).
// 지금은:
//  1) 날씨(비·눈·안개): GLSL 셰이더가 '투명 오버레이'만 그린다 — 장면을 읽지 않으므로 업로드가 없고, 입자와 같은 앱/패스에서 반 해상도로 그린다.
//  2) 열기 아지랑이·폭발 충격파: 효과 주변의 작은 사각형만 잘라 Canvas2D 로 일렁이게/볼록하게 그린다.
//  3) 색 보정: Canvas2D 합성(saturation/lighter)으로 처리 — GPU 필터 패스 없음.
// 끄기: localStorage['trench.post']='0'
const POST={on:true,fail:'',pulse:0,tmp:null};
try{if(localStorage.getItem('trench.post')==='0')POST.on=false;}catch(e){}
const post={pulse(a){POST.pulse=Math.max(POST.pulse,a);}};
const POST_FRAG=`precision highp float;
in vec2 vTextureCoord;out vec4 finalColor;
uniform vec4 uInputSize;
uniform float uTime;uniform float uRain;uniform float uSnow;uniform float uFog;uniform float uWind;uniform float uStorm;uniform float uBliz;
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y);}
float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*vn(p);p=p*2.03+vec2(7.1,3.7);a*=0.5;}return v;}
float rainL(vec2 uv,float t,float dens,float sp,float cols){
  uv.x+=uv.y*(0.16+uWind*0.2);vec2 g=vec2(uv.x*cols,uv.y*cols*0.2-t*sp);vec2 id=floor(g),f=fract(g);
  float on=step(1.0-dens,h21(id));float line=smoothstep(0.1,0.0,abs(f.x-0.5));float len=smoothstep(0.0,0.5,f.y)*smoothstep(1.0,0.45,f.y);
  return on*line*len;}
float snowL(vec2 uv,float t,float sc,float sp){
  uv.x+=sin(uv.y*6.0+t*0.7)*0.02+t*0.01*uWind;vec2 g=vec2(uv.x*sc,uv.y*sc*0.6-t*sp);vec2 id=floor(g),f=fract(g)-0.5;
  vec2 o=vec2(h21(id)-0.5,h21(id+3.1)-0.5)*0.5;float r=0.07+0.06*h21(id+9.7);
  return step(0.775-0.33*uBliz,h21(id+1.7))*smoothstep(r,r*0.35,length(f-o));}
vec4 over(vec4 top,vec4 bot){return top+bot*(1.0-top.a);}   // 미리 곱한 알파
void main(){
  float asp=uInputSize.x/uInputSize.y;vec2 uv=vec2(vTextureCoord.x*asp,vTextureCoord.y);vec4 o=vec4(0.0);
  if(uFog>0.01){
    float f=fbm(uv*2.2+vec2(uTime*0.02,uTime*0.008))*0.65+fbm(uv*5.0-vec2(uTime*0.03,0.0))*0.35;
    float a=clamp(0.18+f*0.5,0.0,0.75)*uFog;o=over(vec4(vec3(0.78,0.80,0.79)*a,a),o);}
  if(uRain>0.01){
    float r=rainL(uv,uTime,0.14*(1.0+uStorm*1.5),2.4*(1.0+uStorm*.5),90.0)*0.55+rainL(uv+0.37,uTime,0.15*(1.0+uStorm*1.5),1.8*(1.0+uStorm*.5),60.0)*0.4+rainL(uv+0.71,uTime,0.16*(1.0+uStorm*1.5),1.3*(1.0+uStorm*.5),38.0)*0.3;
    float a=clamp(r,0.0,1.0)*0.5*uRain;o=over(vec4(vec3(0.80,0.86,0.94)*a,a),o);}
  if(uSnow>0.01){
    float s=snowL(uv,uTime,38.0,0.25*(1.0+uBliz*1.2))+snowL(uv+0.5,uTime,24.0,0.18*(1.0+uBliz*1.2))*0.9+snowL(uv+0.9,uTime,14.0,0.12*(1.0+uBliz*1.2));
    float a=clamp(s,0.0,1.0)*0.85*uSnow;o=over(vec4(vec3(0.97,0.98,1.0)*a,a),o);}
  finalColor=o;
}`;
// 입자 앱(98_vfx.js)이 초기화될 때 호출 → 날씨 오버레이 스프라이트를 normal 그룹에 붙인다
function wxInit(app,group){
  try{
    if(!POST.on||!PIXI.Filter||!PIXI.GlProgram)return null;
    const f=new PIXI.Filter({glProgram:PIXI.GlProgram.from({vertex:PIXI.defaultFilterVert,fragment:POST_FRAG,name:'trench-weather'}),
      resources:{wu:{uTime:{value:0,type:'f32'},uRain:{value:0,type:'f32'},uSnow:{value:0,type:'f32'},uFog:{value:0,type:'f32'},uWind:{value:0,type:'f32'},uStorm:{value:0,type:'f32'},uBliz:{value:0,type:'f32'}}}});
    const sp=new PIXI.Sprite(PIXI.Texture.WHITE);sp.filters=[f];sp.visible=false;group.addChildAt(sp,0);
    return {sp,f};
  }catch(e){POST.fail=String(e&&e.message||e);console.warn('[POST] 날씨 셰이더 사용 불가:',POST.fail);return null;}
}
function wxUpdate(w){
  const F=WFX,on=POST.on&&((F.rain||0)>.02||(F.snow||0)>.02||(F.fog||0)>.02);
  w.sp.visible=on;if(!on)return false;
  w.sp.width=W;w.sp.height=H;
  const u=w.f.resources.wu.uniforms;u.uTime=F.t||0;u.uRain=F.rain||0;u.uSnow=F.snow||0;u.uFog=F.fog||0;u.uWind=.4+.9*(F.storm||0)+.7*(F.bliz||0);u.uStorm=F.storm||0;u.uBliz=F.bliz||0;
  return true;
}
// ---- 열기 아지랑이 / 충격파: 작은 사각형만 Canvas2D 로 ----
function postTmp(w,h){
  let t=POST.tmp;if(!t){t=POST.tmp=document.createElement('canvas');POST.tx=t.getContext('2d');}
  if(t.width<w||t.height<h){t.width=Math.max(t.width,w);t.height=Math.max(t.height,h);}
  return POST.tx;
}
function postShimmer(heat){
  const z=cam.z,T=(WFX&&WFX.t)||G.time||0,sc=cv.width/W;
  let k=0;
  for(const q of heat){
    if(k++>=6)break;
    const [sx,sy0]=toS(q.x,q.y),cxp=sx+q.dx*z,sy=sy0-(q.h||0)*z;
    const rw=Math.round(26*q.s*z),rh=Math.round(54*q.s*z),x0=Math.round(cxp-rw),y0=Math.round(sy-rh-8*z),w=rw*2,h=rh;
    if(x0+w<0||y0+h<0||x0>W||y0>H||w<8||h<8)continue;
    const tx=postTmp(Math.ceil(w*sc),Math.ceil(h*sc));
    tx.globalCompositeOperation='copy';tx.drawImage(cv,x0*sc,y0*sc,w*sc,h*sc,0,0,w*sc,h*sc);
    const step=3,mid=h/2;
    for(let y=0;y<h;y+=step){
      const f=1-Math.pow((y-mid)/mid,2),dx=Math.sin((y0+y)*.18-T*8)*2.4*f*z;
      cx.drawImage(POST.tmp,0,y*sc,w*sc,Math.min(step,h-y)*sc,x0+dx,y0+y,w,Math.min(step,h-y));
    }
  }
}
function postShock(shock){
  const z=cam.z,sc=cv.width/W;
  for(const q of shock){
    const [sx,sy]=toS(q.x,q.y),k=q.t/q.life,R=(10+k*95*q.s)*z,th=Math.max(5,10*z),amp=(1-k)*(1-k)*.07;
    const rx=Math.ceil(R+th*2),ry=Math.ceil(rx*.5),x0=Math.round(sx-rx),y0=Math.round(sy-ry),w=rx*2,h=ry*2;
    if(x0+w<0||y0+h<0||x0>W||y0>H)continue;
    const tx=postTmp(Math.ceil(w*sc),Math.ceil(h*sc));
    tx.globalCompositeOperation='copy';tx.drawImage(cv,x0*sc,y0*sc,w*sc,h*sc,0,0,w*sc,h*sc);
    cx.save();cx.beginPath();cx.ellipse(sx,sy,R+th,(R+th)*.5,0,0,6.283);cx.ellipse(sx,sy,Math.max(1,R-th),Math.max(.5,(R-th)*.5),0,0,6.283,true);cx.clip('evenodd');
    const m=1+amp;cx.translate(sx,sy);cx.scale(m,m);cx.translate(-sx,-sy);
    cx.drawImage(POST.tmp,0,0,w*sc,h*sc,x0,y0,w,h);cx.restore();
  }
}
// ---- 색 보정: 합성 연산 두 번이면 끝 ----
function postGrade(){
  const rain=WFX.rain||0,fog=WFX.fog||0,snow=WFX.snow||0;
  let desat=.16*rain+.3*fog+.05*snow;if(G.over&&G.over!=='win')desat=Math.max(desat,.6);
  if(desat>.01){cx.save();cx.globalCompositeOperation='saturation';cx.globalAlpha=Math.min(1,desat);cx.fillStyle='#808080';cx.fillRect(0,0,W,H);cx.restore();}
  if(POST.pulse>.01){cx.save();cx.globalCompositeOperation='lighter';cx.fillStyle=`rgba(255,238,210,${Math.min(.5,POST.pulse*1.4)})`;cx.fillRect(0,0,W,H);cx.restore();}
}
function postRun(){
  if(!POST.on||!G||(typeof LOAD!=='undefined'&&LOAD.on))return;
  if(POST.pulse>0)POST.pulse=Math.max(0,POST.pulse-.016*1.2);
  const heat=VFX.heat.filter(q=>{const [sx,sy]=toS(q.x,q.y);return sx>-80&&sx<W+80&&sy>-120&&sy<H+80;});
  if(heat.length)postShimmer(heat);
  if(VFX.shock.length)postShock(VFX.shock);
  postGrade();
}
// 옛 캔버스 비·눈·안개 층은 셰이더 오버레이가 대체한다(셰이더를 못 쓰면 옛 층이 그대로 돈다)
{const _r=drawRainLayers,_s=drawSnowLayers,_f=drawFogLayers;
  const gpu=()=>POST.on&&VFX.on&&VFX.ready&&VFX.wx&&!REC;
  drawRainLayers=function(){if(!gpu())return _r();};drawSnowLayers=function(){if(!gpu())return _s();};drawFogLayers=function(){if(!gpu())return _f();};}
{const _dw=drawWeatherOverlay;drawWeatherOverlay=function(){const r=_dw.apply(this,arguments);try{postRun();}catch(e){if(!POST.err){POST.err=1;console.error('후처리 오류',e);}}return r;};}

/* ---- 100_perf.js ---- */
// ================= 프레임 시간 측정 (F3 또는 localStorage 'trench.perf'='1') =================
// 구간별 평균 시간(ms): 전체 프레임 · render() · 입자(VFX) · 후처리. 사용자 기기에서 병목을 찾는 용도다.
const PERF={on:false,acc:{},n:0,fps:0,t0:performance.now(),frames:0,el:null,txt:''};
try{PERF.on=localStorage.getItem('trench.perf')==='1';}catch(e){}
function perfWrap(name,get,set){const f=get();set(function(){const t=performance.now();try{return f.apply(this,arguments);}finally{PERF.acc[name]=(PERF.acc[name]||0)+performance.now()-t;}});}
perfWrap('render',()=>render,f=>{render=f;});
perfWrap('vfx.step',()=>vxStep,f=>{vxStep=f;});
perfWrap('vfx.draw',()=>vxDraw,f=>{vxDraw=f;});
perfWrap('post',()=>postRun,f=>{postRun=f;});
{const _fr=frame;frame=function(now){
  const t=performance.now();const r=_fr.apply(this,arguments);
  PERF.acc.frame=(PERF.acc.frame||0)+performance.now()-t;PERF.n++;PERF.frames++;
  if(now-PERF.t0>=1000){
    PERF.fps=PERF.frames*1000/(now-PERF.t0);const n=PERF.n||1,o=[];
    for(const k of ['frame','render','vfx.step','vfx.draw','post'])o.push(k+' '+((PERF.acc[k]||0)/n).toFixed(2));
    PERF.txt=`${PERF.fps.toFixed(0)} fps · ${o.join(' · ')} ms · 장면 ${(typeof GL!=='undefined'&&GL.scene)?'ON':'OFF'}(F4) · 입자 ${VFX.P.length} · 스프라이트 ${(typeof GL!=='undefined'&&GL.stat.spr)||0}`;
    PERF.acc={};PERF.n=0;PERF.frames=0;PERF.t0=now;
    if(PERF.on)perfShow();
  }
  return r;
};}
function perfShow(){
  let e=PERF.el;if(!e){e=PERF.el=document.createElement('div');e.style.cssText='position:fixed;left:8px;top:64px;z-index:200;font:11px/1.4 monospace;color:#d9ad4e;background:rgba(0,0,0,.65);padding:3px 7px;border-radius:4px;pointer-events:none';document.body.appendChild(e);}
  e.hidden=!PERF.on;e.textContent=PERF.txt;
}
window.addEventListener('keydown',ev=>{if(ev.key==='F3'){ev.preventDefault();PERF.on=!PERF.on;try{localStorage.setItem('trench.perf',PERF.on?'1':'0');}catch(e){}perfShow();}});

window.addEventListener('keydown',ev=>{if(ev.key==='F4'){ev.preventDefault();GL.scene=!GL.scene;try{localStorage.setItem('trench.scene',GL.scene?'1':'0');}catch(e){}}});

/* ---- 102_scene.js ---- */
// ================= 장면 모드(기본 켜짐 · F4 로 끄고 켜기, localStorage 'trench.scene'='0' 이면 시작부터 꺼짐) =================
// 하나의 Pixi 스테이지에 [지면 청크 → 참호 스프라이트 → 중간 벡터층(물·눈·표식 등을 그린 캔버스) → 엔티티]를 순서대로 얹어 한 번에 렌더하고, 표시 캔버스로는 한 번만 복사한다.
// 중간 벡터층은 기존 Canvas2D 코드가 그대로 그리는 투명 캔버스(= cx 를 잠시 바꿔 끼움)이고, 프레임마다 텍스처로 올린다.
GL.scene=true;try{if(localStorage.getItem('trench.scene')==='0')GL.scene=false;}catch(e){}GL.sceneOn=false;GL.sc={mid:null,mctx:null,tex:null,spr:null,trn:null,tpool:[],tn:0,cx:null,attached:false};
function sceneInit(){
  const S=GL.sc,st=GL.app.stage;
  if(!GL.gnd){GL.gnd=new PIXI.Container();GL.gpool=[];}
  if(!S.trn){S.trn=new PIXI.Container();}
  if(!S.mid){S.mid=document.createElement('canvas');S.mctx=S.mid.getContext('2d');S.tex=PIXI.Texture.from(S.mid);S.tex.source.scaleMode='nearest';S.spr=new PIXI.Sprite(S.tex);}
  if(VFX.ready&&!S.sets)vxSetsMk();
  if(!S.attached){st.addChildAt(GL.gnd,0);st.addChildAt(S.trn,1);st.addChildAt(S.spr,2);if(S.sets){st.addChildAt(S.sets.ground.root,3);st.addChild(S.sets.air.root);}S.attached=true;}
}
function sceneDetach(){
  const S=GL.sc;if(!S.attached)return;
  const st=GL.app.stage;try{st.removeChild(GL.gnd);st.removeChild(S.trn);st.removeChild(S.spr);if(S.sets){st.removeChild(S.sets.ground.root);st.removeChild(S.sets.air.root);}}catch(e){}
  if(VFX.wx&&VFX.wx.sp.parent!==VFX.rn)VFX.rn.addChildAt(VFX.wx.sp,0);S.attached=false;
}
function sceneBegin(){
  if(!GL.scene||!GL.ready||!GL.on||GL.active){if(!GL.scene)sceneDetach();return false;}
  try{
    if(GL.needReset)glReset();   // 아틀라스 비우기는 트렌치 스프라이트를 놓기 전에(그 뒤에 하면 죽은 텍스처를 가리킨다)
    sceneInit();glResize();
    const S=GL.sc,pw=Math.max(1,Math.round(W*DPR)),ph=Math.max(1,Math.round(H*DPR));
    if(S.mid.width!==pw||S.mid.height!==ph){S.mid.width=pw;S.mid.height=ph;S.tex.source.resize(pw,ph);}
    else{S.mctx.setTransform(1,0,0,1,0,0);S.mctx.clearRect(0,0,pw,ph);}
    S.mctx.setTransform(DPR,0,0,DPR,0,0);S.tn=0;
    if(S.sets){S.sets.ground.root.visible=false;S.sets.air.root.visible=false;}
    S.cx=cx;cx=S.mctx;GL.sceneOn=true;return true;
  }catch(e){GL.fail=String(e&&e.message||e);GL.scene=false;GL.sceneOn=false;console.error('[scene] 시작 실패:',e);return false;}
}
function sceneMidEnd(){if(GL.sceneOn&&GL.sc.cx){cx=GL.sc.cx;GL.sc.cx=null;}}
function scenePrep(){
  const S=GL.sc;S.tex.source.update();S.spr.width=W;S.spr.height=H;
  for(let i=S.tn;i<S.tpool.length;i++){if(!S.tpool[i].visible)break;S.tpool[i].visible=false;}
}
// glBegin 이 실패했을 때(엔티티 없이) 지금까지의 장면만이라도 그려 넣는다
function sceneFlush(){
  if(!GL.sceneOn)return;
  try{for(const p of GL.pages)if(p.dirty){p.tex.source.update();p.dirty=false;}scenePrep();GL.app.renderer.render({container:GL.app.stage,clear:true});cx.drawImage(GL.cv,0,0,W,H);}catch(e){}
  GL.sceneOn=false;
}
// 참호 스프라이트(중간층 아래): 구운 캔버스를 아틀라스에 넣고 별도 풀로 찍는다
function scPlace(c,sx,sy,ox,oy,z,zb){
  const S=GL.sc,k=z/zb,e=glEnt(c);if(!e)return;
  let sp=S.tpool[S.tn];if(!sp){sp=new PIXI.Sprite(PIXI.Texture.EMPTY);S.trn.addChild(sp);S.tpool.push(sp);}S.tn++;
  sp.texture=glTex(e,0,0,e.w,e.h);sp.visible=true;sp.position.set(sx-ox*k,sy-oy*k);sp.width=c.width*k;sp.height=c.height*k;
}
// 렌더 도중 예외가 나도 cx 를 되돌려 놓는다
const _scRender=render;
render=function(){
  try{return _scRender.apply(this,arguments);}
  finally{if(GL.sceneOn){if(GL.sc.cx){cx=GL.sc.cx;GL.sc.cx=null;}if(!GL.active)GL.sceneOn=false;}}
};

// ---- 입자·날씨·블룸을 같은 스테이지로: 층(ground/air)마다 컨테이너 한 벌씩 ----
// 지면은 장면 안에서 불투명하므로 가산/스크린 혼합이 그대로 맞는다(예전엔 투명 캔버스에 그려 2D 로 합성했다).
function vxSetMk(){
  const root=new PIXI.Container(),pc=(b)=>{const c=new PIXI.ParticleContainer({dynamicProperties:{position:true,scale:true,rotation:true,color:true}});c.blendMode=b;return c;};
  const rn=new PIXI.Container(),ra=new PIXI.Container(),cn=pc('normal'),ca=pc('add'),cb=pc('add'),cs=pc('screen');
  const bw=new PIXI.Container();bw.blendMode='add';bw.alpha=.7;bw.addChild(cb);
  try{bw.filters=[new PIXI.BlurFilter({strength:7,quality:2})];}catch(e){}
  rn.blendMode='normal';ra.blendMode='add';
  root.addChild(rn,cn,ra,ca,bw,cs);root.visible=false;
  return {root,rn,cn,ra,ca,cb,bw,cs};
}
function vxSetsMk(){GL.sc.sets={ground:vxSetMk(),air:vxSetMk()};}
function vxSceneFill(layer){
  const S=GL.sc.sets;if(!S)return 0;const T=S[layer==='ground'?'ground':'air'],z=cam.z;let n=0;
  T.cn.removeParticles();T.ca.removeParticles();T.cb.removeParticles();T.cs.removeParticles();
  const bl=VFX.bloomOn&&VFX.bloom;
  for(const p of VFX.P){
    const pr=p.pr;if((pr.layer||'air')!==layer)continue;
    const [sx,sy]=toS(p.x,p.y),k=p.t/p.life,sz=(p.z0+(p.z1-p.z0)*k)*z/64,px=sx+p.dx*z,py=sy+(p.dy-p.h)*z,m=sz*64;
    if(px<-m||px>W+m||py<-m||py>H+m)continue;
    let q=p.pp;if(!q)q=p.pp=new PIXI.Particle({texture:VFX.tex[pr.tex],anchorX:.5,anchorY:.5});
    const c=vxCol(p.cols,k),al=p.a*(k<.1?k/.1:1)*Math.pow(1-k,pr.k||1),rot=(pr.iso||pr.norot)?0:p.rot,sy2=pr.iso?sz*.5:sz;
    q.x=px;q.y=py;q.scaleX=sz;q.scaleY=sy2;q.rotation=rot;q.tint=c;q.alpha=al;
    if(pr.blend==='screen')T.cs.addParticle(q);
    else if(pr.add){T.ca.addParticle(q);
      if(bl){let b=p.pb;if(!b)b=p.pb=new PIXI.Particle({texture:VFX.tex[pr.tex],anchorX:.5,anchorY:.5});b.x=px;b.y=py;b.scaleX=sz;b.scaleY=sy2;b.rotation=rot;b.tint=c;b.alpha=al;T.cb.addParticle(b);}}
    else T.cn.addParticle(q);
    n++;
  }
  const tr=layer==='air'?vxDrawTrails(T):false;let wxa=false;
  if(layer==='air'&&VFX.wx){const sp=VFX.wx.sp;if(sp.parent!==T.rn)T.rn.addChildAt(sp,0);wxa=wxUpdate(VFX.wx);try{VFX.wx.f.resolution=.5;}catch(e){}}
  for(const c of [T.cn,T.ca,T.cb,T.cs])c.update&&c.update();
  T.bw.visible=!!bl;T.root.visible=!!(n||tr||wxa);
  return n;
}
