// ================================================================
// 렌더: SVG 스프라이트·효과
// 합쳐진 모듈(원래 파일): 42_svg-sprites.js, 46_sprites-extra.js, 74_svg-fx.js
// ================================================================

/* ---- 42_svg-sprites.js ---- */
// ================= 건물 · 장애물 벡터(SVG) 스프라이트 =================
// 기존의 절차적 그리기 코드(drawObFull)를 캔버스 대신 SVG 기록기(SvgRec)에 실행해
// 종류·변형별로 벡터 이미지(SVG)를 한 번만 만들고, 이후에는 이미지로 찍어 낸다.
// - 줌 단계(버킷)별로 SVG를 선명하게 래스터화해 캐시 → 매 프레임 수십 개의 path 대신 drawImage 1회
// - 병사가 들어 있거나(occ), 피격 점멸, 박격포 발사 등 동적 상태는 기존 절차적 그리기로 폴백
// - 체력바·무기고 재고 글자는 스프라이트에 굽지 않고 매 프레임 위에 덧그림
let REC=false,SPRV=0;
class SvgRec{
  constructor(){this.out=[];this.d='';this.cur=null;this.fillStyle='#000';this.strokeStyle='#000';this.lineWidth=1;this.globalAlpha=1;this.lineCap='butt';this.dash=null;this.font='';this.textAlign='start';
    this.x0=1e9;this.y0=1e9;this.x1=-1e9;this.y1=-1e9;this.n=0;this.cl=null;this.cs=[];this.defs=[];}
  _p(t){this.out.push(this.cl!=null?`<g clip-path="url(#tc${this.cl})">${t}</g>`:t);}
  _b(x,y,p){p=p||0;if(x-p<this.x0)this.x0=x-p;if(y-p<this.y0)this.y0=y-p;if(x+p>this.x1)this.x1=x+p;if(y+p>this.y1)this.y1=y+p;}
  beginPath(){this.d='';this.cur=null;}
  moveTo(x,y){this.d+=`M${f(x)} ${f(y)}`;this.cur=[x,y];this._b(x,y,this.lineWidth);}
  lineTo(x,y){if(!this.cur)return this.moveTo(x,y);this.d+=`L${f(x)} ${f(y)}`;this.cur=[x,y];this._b(x,y,this.lineWidth);}
  quadraticCurveTo(cx_,cy_,x,y){this.d+=`Q${f(cx_)} ${f(cy_)} ${f(x)} ${f(y)}`;this.cur=[x,y];this._b(cx_,cy_,this.lineWidth);this._b(x,y,this.lineWidth);}
  closePath(){this.d+='Z';}
  arc(x,y,r,a0,a1){this.ellipse(x,y,r,r,0,a0,a1);}
  ellipse(x,y,rx,ry,rot,a0,a1){
    const pe=(a)=>{const ca=Math.cos(rot),sa=Math.sin(rot),px=Math.cos(a)*rx,py=Math.sin(a)*ry;return [x+px*ca-py*sa,y+px*sa+py*ca];};
    const deg=rot*180/Math.PI,full=Math.abs(a1-a0)>=6.28;
    this._b(x,y,Math.max(rx,ry)+this.lineWidth);
    if(full){const p0=pe(a0),p1=pe(a0+Math.PI);this.d+=`${this.cur?'L':'M'}${f(p0[0])} ${f(p0[1])}A${f(rx)} ${f(ry)} ${f(deg)} 1 1 ${f(p1[0])} ${f(p1[1])}A${f(rx)} ${f(ry)} ${f(deg)} 1 1 ${f(p0[0])} ${f(p0[1])}`;this.cur=p0;return;}
    const p0=pe(a0),p1=pe(a1),large=Math.abs(a1-a0)>Math.PI?1:0;
    this.d+=`${this.cur?'L':'M'}${f(p0[0])} ${f(p0[1])}A${f(rx)} ${f(ry)} ${f(deg)} ${large} 1 ${f(p1[0])} ${f(p1[1])}`;this.cur=p1;
  }
  _op(){return this.globalAlpha<1?` opacity="${f(this.globalAlpha)}"`:'';}
  fill(){if(!this.d)return;this._p(`<path d="${this.d}" fill="${this.fillStyle}"${this._op()}/>`);}
  stroke(){if(!this.d)return;this._p(`<path d="${this.d}" fill="none" stroke="${this.strokeStyle}" stroke-width="${f(this.lineWidth)}"${this.dash?` stroke-dasharray="${this.dash.map(f).join(' ')}"`:''}${this.lineCap!=='butt'?` stroke-linecap="${this.lineCap}"`:''}${this._op()}/>`);}
  fillRect(x,y,w,h){this._b(x,y);this._b(x+w,y+h);this._p(`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${this.fillStyle}"${this._op()}/>`);}
  strokeRect(x,y,w,h){this._b(x,y,this.lineWidth);this._b(x+w,y+h,this.lineWidth);this._p(`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="none" stroke="${this.strokeStyle}" stroke-width="${f(this.lineWidth)}"${this._op()}/>`);}
  setLineDash(a){this.dash=a&&a.length?a:null;}
  save(){this.cs.push(this.cl);}restore(){if(this.cs.length)this.cl=this.cs.pop();}
  clip(){if(!this.d)return;const id=this.defs.length;this.defs.push(`<clipPath id="tc${id}"><path d="${this.d}"/></clipPath>`);this.cl=id;}
  fillText(){}
  svg(){
    const pad=1,x=Math.floor(this.x0)-pad,y=Math.floor(this.y0)-pad,w=Math.ceil(this.x1-this.x0)+pad*2+1,h=Math.ceil(this.y1-this.y0)+pad*2+1;
    return {x,y,w,h,svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">${sprBounds(x,y,w,h)}${this.defs.length?'<defs>'+this.defs.join('')+'</defs>':''}${this.out.join('')}</svg>`};
  }
}
// 이미지 전체 가장자리에 딱 맞는 투명 사각형: 편집기·미리보기에서 그림 영역(경계)이 항상 같은 크기로 보이게 한다
function sprBounds(x,y,w,h){return `<rect id="bounds" x="${x}" y="${y}" width="${w}" height="${h}" fill="#000" fill-opacity="0"/>`;}
function f(v){return Math.round(v*100)/100;}
const SPR={files:0,map:new Map(),buckets:[.36,.5,.7,1,1.25,1.5,2,3],bakes:0,hits:0,miss:0,on:true};
const SPR_TYPES=new Set(['tree','rock','house','apartment','warehouse','shed','ruin','rubble','rubble2','rubble3','fence','wire','sandbag','crate','bunker','tower','mg','medbay','armory','comms','mortar']);
const SPR_LV=new Set(['tower','mg','mortar','medbay','sandbag']);   // 강화 단계(lv)별로 모양이 다른 구조물 (키의 마지막 칸)
const SPR_LINEAR=new Set(['fence','wire','sandbag']);
const SPR_BIOME=new Set(['tree']);                       // 바이옴별 디자인이 의도된 종류 (그 외는 전부 'plain' 기본 디자인 하나만 사용)
const SPR_DMG=new Set(['house','apartment','warehouse','shed','ruin']); // 파손 단계가 그림에 반영되는 종류
const SPR_UNIFORM=new Set(['bunker','tower','mg','medbay','armory','comms','mortar']); // 변형 없는 고정 디자인
const SPR_MIRID=new Set(['tree','rock','crate','rubble','rubble2','rubble3']); // 무늬(id) 절반을 좌우반전으로 대체
const SPR_OCC=new Set(['house','apartment','warehouse','shed','ruin']);        // 병사가 들어가면 창문 오버레이(occ/occt)를 얹는 건물
const SPR_DIR='assets/sprites/';
function sprKey(o,biome){
  const t=o.type;
  const occN=o.occ?(o.occ.size||o.occ.length||0):0;
  if(!SPR_TYPES.has(t))return null;
  const hp=SPR_DMG.has(t)&&o.hp<o.max?Math.min(4,Math.floor((1-o.hp/o.max)*5)):0;
  let nb='';
  if(SPR_LINEAR.has(t)||t==='rubble'||t==='rubble2'||t==='rubble3'){
    for(const [vdx,vdy] of [[1,0],[-1,0],[0,1],[0,-1]]){const [dx,dy]=unrotDir(vdx,vdy),x=o.x+dx,y=o.y+dy,q=inb(x,y)?G.obst[y*G.w+x]:null;nb+=q&&q.type===o.type?1:0;}
  }
  const stock=t==='armory'?Math.min(8,Math.ceil(armTotal(o)/3)):((!o.natural||o.fort)&&SPR_LV.has(t)?(o.lv|0):0);
  const uni=SPR_UNIFORM.has(t),vq=uni?0:(o.v*4)|0,id4=uni?0:o.id%4,bio=SPR_BIOME.has(t)?(biome||G.biome):'plain',own=o.natural?'n':o.team;
  SPR.kr=[t,bio,o.size,vq,id4,hp,nb,own,o.from||'',stock].join('|');          // 반전 없이 그대로의 키
  // 좌우반전 재사용: 무늬 id 짝(0,1 ↔ 2,3)과 이웃 연결 모양(E↔S, W↔N)은 반전으로 만든다
  let flip=false,idm=id4,nbm=nb;SPR.ki=false;
  if(SPR_MIRID.has(t)&&id4>=2){flip=!flip;idm=id4-2;SPR.ki=true;}
  if(nb){const n2=nb[2]+nb[3]+nb[0]+nb[1];if(n2<nb){flip=!flip;nbm=n2;}}
  SPR.kf=flip;
  return [t,bio,o.size,vq,idm,hp,nbm,own,o.from||'',stock].join('|');
}
const SPR_MISS=new Set();
function sprMissing(key){if(!SPR_MISS.has(key)){SPR_MISS.add(key);if(typeof console!=='undefined')console.warn('[에셋 없음] '+key+' — assets/sprites 에 파일이 없습니다');}}
function sprFile(key){return key.replace(/\|/g,'_').replace(/_+$/,'').replace(/[^\w.-]/g,'-')+'.svg';}
// 파일(매니페스트)에서 스프라이트 항목 만들기. 바이옴 전용 파일이 없으면 plain 기본 디자인으로 대체
let SPR_IDX=null;
function sprNearest(key){
  const M=SPRITE_MANIFEST;
  if(!SPR_IDX){SPR_IDX=new Map();for(const k of Object.keys(M)){const p=k.split('|');if(p.length<10)continue;const g=p[0]+'|'+p[1]+'|'+p[2];(SPR_IDX.get(g)||SPR_IDX.set(g,[]).get(g)).push(k);}}
  const p=key.split('|'),W=[0,0,0,1,1,8,4,6,1,6];
  for(const bio of [p[1],'plain']){
    const L=SPR_IDX.get(p[0]+'|'+bio+'|'+p[2]);if(!L)continue;
    let best=null,bs=-1;for(const k of L){const q=k.split('|');let sc=0;for(let i=3;i<10;i++)if(q[i]===p[i])sc+=W[i];if(sc>bs){bs=sc;best=k;}}
    if(best)return best;
  }
  return null;
}
function sprFromFile(key){
  const M=typeof SPRITE_MANIFEST!=='undefined'?SPRITE_MANIFEST:null;if(!M)return null;
  let m=M[key],use=key;
  if(!m){const k=key.split('|');if(k[1]!=='plain'){k[1]='plain';use=k.join('|');m=M[use];}}
  if(!m&&SPR_TYPES.has(key.split('|')[0])){use=sprNearest(key);m=use?M[use]:null;}   // 같은 종류·크기에서 가장 비슷한 변형으로 대체
  if(!m||!(m[3]>0&&m[4]>0))return null;
  const old=SPR.map.get(use);if(old)return old;
  const e={key:use,ready:false,fail:false,file:m[0],x:m[1],y:m[2],w:m[3],h:m[4],img:new Image(),bmp:{}};
  e.img.onload=()=>{e.ready=true;SPRV++;};e.img.onerror=()=>{e.fail=true;};sprSetSrc(e.img,m[0]);
  SPR.map.set(use,e);SPR.files++;return e;
}
function sprBake(o,key){
  const e={key,ready:false,fail:false,svg:null,img:null,bmp:{}};SPR.map.set(key,e);
  const hq=key.split('|')[5]|0;
  const px=Object.create(o);
  const uni=SPR_UNIFORM.has(o.type);px.occ=[];px.fl=0;px.muz=0;{const kp=key.split('|');px.id=uni?0:+kp[4];px.v=uni?.5:(+kp[3]+.5)/4;}
  px.hp=hq===0?o.max:o.max*(1-(hq+.5)/5);
  if(o.type==='armory')px.stock={smoke:Math.min(8,Math.ceil(armTotal(o)/3))*3,flash:0,molotov:0,frag:0};
  const rec=new SvgRec(),sv={cam:{x:cam.x,y:cam.y,z:cam.z},time:G.time,cx,rec:REC};
  const cxw=o.x+o.size/2,cyw=o.y+o.size/2;
  try{
    cam.z=1;cam.x=-(cxw-cyw)*32;cam.y=-(cxw+cyw)*16;G.time=0;cx=rec;REC=true;
    drawObFull(px);
  }catch(err){e.fail=true;}
  finally{cam.x=sv.cam.x;cam.y=sv.cam.y;cam.z=sv.cam.z;G.time=sv.time;cx=sv.cx;REC=sv.rec;}
  if(e.fail||!rec.out.length){e.fail=true;return e;}
  const r=rec.svg();e.x=r.x;e.y=r.y;e.w=r.w;e.h=r.h;e.svg=r.svg;
  const img=new Image();img.onload=()=>{e.ready=true;SPRV++;};img.onerror=()=>{e.fail=true;};
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(r.svg);e.img=img;SPR.bakes++;
  return e;
}
function sprRaster(e,b){
  let c=e.bmp[b];if(c)return c;
  c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(e.w*b));c.height=Math.max(1,Math.ceil(e.h*b));
  c.getContext('2d').drawImage(e.img,0,0,c.width,c.height);e.bmp[b]=c;return c;
}
let _sprT=0,_sprBudget=0;
const _drawObBase=drawOb;
drawOb=function(o){
  if(REC)return _drawObBase(o);
  // 키 계산은 비싸서 상태 서명이 바뀌거나 0.5초(게임 시간) 지났을 때만 다시 한다
  const occN=o.occ?(o.occ.size||o.occ.length||0):0;
  const hot=0;
  const sig=VROT*3e9+o.hp*7+(o.fl>0?1e7:0)+occN*1e5+hot*5e8+(o.muz>0?3e8:0)+(o.stock?armTotal(o):0)*13,slice=(G.time*2)|0;
  let e=o._se;
  if(o._ss!==sig||o._sl!==slice||(o._sb!==G.biome)){
    o._ss=sig;o._sl=slice;o._sb=G.biome;
    const key=hot?null:sprKey(o);
    if(!key){e=o._se=null;}
    else{
      const kf=SPR.kf,kr=SPR.kr;let flip=kf;
      e=SPR.map.get(key)||sprFromFile(key);
      if(!e&&key!==kr){e=SPR.map.get(kr)||sprFromFile(kr);flip=false;}     // 반전용 정본 파일이 없으면 반전 없이 원래 키로
      if(!e)sprMissing(key);
      o._se=e||null;o._sfl=flip;if(!e)o._ss=-1; // 아직 없으면 다음 프레임에 다시 시도
    }
  }
  if(!e||!e.ready||e.fail){SPR.miss++;_drawObBase(o);return;}   // 에셋이 준비되기 전에는 기존 구조물·주둔 병사 그리기로 폴백
  // 병사 오버레이(중립 + 팀색) 준비 확인 — 하나라도 없으면 통째로 기존 그리기
  let ovs=null;
  if(occN&&SPR_OCC.has(o.type)){
    ovs=[];for(let j=0;j<occN;j++){const a=sprGetX('occ|'+o.type+'|'+o.size+'|'+j),b=sprGetX('occt|'+o.type+'|'+o.size+'|'+j);if(!a||!b){ovs=null;break;}if(!sprOk(a)||!sprOk(b)){ovs=null;break;}ovs.push(a,b);}
  }
  if(occN&&SPR_OCC.has(o.type)&&!ovs){SPR.miss++;_drawObBase(o);return;} // 점령 오버레이가 준비될 때까지 병사를 숨기지 않는다
  const z=cam.z,[sx,sy]=toS(o.x+o.size/2,o.y+o.size/2);
  if(o._sfl)sprBlitFlip(e,sx,sy,z,false);else{const b=sprBkt(z),bm=sprRaster(e,b),k=z/b;cx.drawImage(bm,sx+e.x*z,sy+e.y*z,bm.width*k,bm.height*k);}
  if(ovs){const col=TEAM_COL[o.occTeam];for(let i=0;i<ovs.length;i+=2){sprBlit(ovs[i],sx,sy,z,false);sprBlitTint(ovs[i+1],sx,sy,z,col,false);}}
  // 슬롯형 건물(벙커·감시탑·포탑 등)은 병사 오버레이가 없으므로 슬롯 표시를, 그 외에도 선택 링을 항상 그린다(에셋이 아직 안 읽혔어도)
  if(occN||OB[o.type].slots)drawOccMarks(o,occUnits(o));
  SPR.hits++;
  if(o.hp<o.max)drawObHp(o);
  if(o.type==='armory')drawArmoryLabel(o);
};
// 스프라이트 내보내기 (tools/export-sprites.js 가 사용)
function sprExportAll(){const r={};for(const [k,e] of SPR.map)if(e.svg)r[k]=e.svg;return r;}

/* ---- 46_sprites-extra.js ---- */
// ================= 병사 · 차량 · 타일 · 도로 SVG 에셋 =================
// 건물/장애물(42_svg-sprites.js)과 같은 방식: 에셋은 assets/sprites/*.svg 파일이며, 목록(위치·크기)은 manifest.js.
// 파일이 없거나 아직 불러오는 중이면 기존 절차적 그리기로 즉시 폴백한다.
//  - 병사:  unit|팀|자세프레임|방향(8)       예) unit|0|move2|3
//  - 차량:  veh|종류|팀|방향(16)            (전차 포탑이 차체와 정렬된 상태만 스프라이트, 조준·발사 중엔 폴백)
//  - 타일:  tile|바이옴|종류|음영(0~3)|변형(0~2)
//  - 도로:  road|종류|연결마스크(E1 W2 S4 N8)|변형(0~1)
//  - 구덩이: crater|0
// 에디터(editor/)가 보낸 교체 에셋은 BroadcastChannel 로 즉시 반영되고(localStorage 에 보관),
// '☁' 켜면 GitHub 저장소 최신 커밋의 에셋 파일을 raw 주소에서 직접 읽는다.
const SPRX={ov:{},src:'local',sha:'',repo:'illeesam123/ubiquitous-chainsaw',bc:null,timer:0};
try{
  SPRX.ov=JSON.parse(localStorage.getItem('trench.sprOv')||'{}')||{};
  const sc=JSON.parse(localStorage.getItem('trench.sprSrc')||'null');
  if(sc){SPRX.src=sc.src||'local';SPRX.sha=sc.sha||'';SPRX.repo=sc.repo||SPRX.repo;}
}catch(e){}
function sprSaveX(){try{localStorage.setItem('trench.sprOv',JSON.stringify(SPRX.ov));localStorage.setItem('trench.sprSrc',JSON.stringify({src:SPRX.src,sha:SPRX.sha,repo:SPRX.repo}));}catch(e){}}
function sprUrl(file){
  const o=SPRX.ov[file];if(o)return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(o);
  if(SPRX.src==='gh'&&SPRX.sha)return `https://raw.githubusercontent.com/${SPRX.repo}/${SPRX.sha}/assets/sprites/${file}`;
  return SPR_DIR+file;
}
function sprSetSrc(img,file){const u=sprUrl(file);if(u.startsWith('http'))img.crossOrigin='anonymous';img.src=u;}
function sprReloadFile(file){
  for(const e of SPR.map.values()){
    if(e.file!==file)continue;
    const im=new Image(),u=sprUrl(file);if(u.startsWith('http'))im.crossOrigin='anonymous';
    im.onload=()=>{e.img=im;e.bmp={};e.tint={};e.ready=true;e.fail=false;SPRV++;};im.src=u;
  }
}
function sprReloadAll(){const done=new Set();for(const e of SPR.map.values())if(e.file&&!done.has(e.file)){done.add(e.file);sprReloadFile(e.file);}}
async function sprSyncGh(){
  if(SPRX.src!=='gh')return;
  try{
    const r=await fetch(`https://api.github.com/repos/${SPRX.repo}/commits/main`,{headers:{Accept:'application/vnd.github+json'}});
    if(!r.ok)return;const j=await r.json();
    if(j.sha&&j.sha!==SPRX.sha){SPRX.sha=j.sha;sprSaveX();sprReloadAll();}
  }catch(e){}
}
function sprSetSource(src){
  SPRX.src=src;sprSaveX();clearInterval(SPRX.timer);
  if(src==='gh'){sprSyncGh();SPRX.timer=setInterval(sprSyncGh,45000);}else sprReloadAll();
  const b=document.getElementById('bGh');if(b){b.classList.toggle('on',src==='gh');b.title='에셋 소스: '+(src==='gh'?'GitHub 최신 커밋':'로컬 파일')+' (클릭해서 전환)';}
}
try{
  SPRX.bc=new BroadcastChannel('trench-sprites');
  SPRX.bc.onmessage=(ev)=>{
    const m=ev.data||{};
    if(m.t==='set'&&m.file&&m.svg){SPRX.ov[m.file]=m.svg;sprSaveX();sprReloadFile(m.file);}
    else if(m.t==='clear'&&m.file){delete SPRX.ov[m.file];sprSaveX();sprReloadFile(m.file);}
    else if(m.t==='clearAll'){const fs=Object.keys(SPRX.ov);SPRX.ov={};sprSaveX();for(const f of fs)sprReloadFile(f);}
    else if(m.t==='source'){if(m.repo)SPRX.repo=m.repo;sprSetSource(m.src==='gh'?'gh':'local');}
  };
}catch(e){}
(function(){const b=document.getElementById('bGh');if(!b)return;b.onclick=()=>sprSetSource(SPRX.src==='gh'?'local':'gh');sprSetSource(SPRX.src);})();

// ---- 공통: 파일 항목 얻기 / 그리기 ----
function sprGetX(key){
  let e=SPR.map.get(key);if(e)return e;
  const M=typeof SPRITE_MANIFEST!=='undefined'?SPRITE_MANIFEST:null,m=M&&M[key];
  if(!m||!(m[3]>0&&m[4]>0))return null;
  e={key,ready:false,fail:false,file:m[0],x:m[1],y:m[2],w:m[3],h:m[4],img:new Image(),bmp:{}};
  e.img.onload=()=>{e.ready=true;SPRV++;};e.img.onerror=()=>{e.fail=true;};sprSetSrc(e.img,m[0]);
  SPR.map.set(key,e);SPR.files++;return e;
}
function sprBlit(e,sx,sy,z,snap){
  let b=SPR.buckets[SPR.buckets.length-1];for(const q of SPR.buckets)if(q>=z-.001){b=q;break;}
  const bm=sprRaster(e,b),k=z/b;let dx=sx+e.x*z,dy=sy+e.y*z;
  if(snap){dx=Math.round(dx);dy=Math.round(dy);}
  cx.drawImage(bm,dx,dy,bm.width*k,bm.height*k);
}
const sprOk=(e)=>e&&e.ready&&!e.fail;
const sprBkt=(z)=>{let b=SPR.buckets[SPR.buckets.length-1];for(const q of SPR.buckets)if(q>=z-.001){b=q;break;}return b;};
// 팀색 치환형: 마스크 SVG(불투명한 곳 = 색이 바뀔 영역, 회색 명암은 유지)를 팀 색상으로 바꿔 찍는다. (픽셀 읽기 없이 합성만 사용)
function sprTinted(e,b,color){
  e.tint=e.tint||{};const k=b+color;let c=e.tint[k];if(c)return c;
  const bm=sprRaster(e,b);c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;
  const g=c.getContext('2d');g.drawImage(bm,0,0);
  // 명암(밝기)은 마스크 그림 그대로 두고 색상·채도만 팀 색으로 바꾼다: 'color' 블렌드 → 원래 모양(알파)으로 다시 오려 낸다
  g.globalCompositeOperation='color';g.fillStyle=color;g.fillRect(0,0,c.width,c.height);
  if(color==='#222'){g.globalCompositeOperation='multiply';g.fillStyle='#5a5a5a';g.fillRect(0,0,c.width,c.height);}   // 검정(자경단): 명암만 남기고 어둡게
  g.globalCompositeOperation='destination-in';g.drawImage(bm,0,0);
  return e.tint[k]=c;
}
function sprBlitTint(e,sx,sy,z,color,snap){
  const b=sprBkt(z),bm=sprTinted(e,b,color),k=z/b;let dx=sx+e.x*z,dy=sy+e.y*z;if(snap){dx=Math.round(dx);dy=Math.round(dy);}
  cx.drawImage(bm,dx,dy,bm.width*k,bm.height*k);
}
// 좌우반전해서 찍기 (기준점 (sx,sy) 를 지나는 세로축 기준)
const FLIPC=new WeakMap();
function flipOf(bm){            // 좌우반전본을 한 번만 만들어 재사용: 찍을 때마다 save/scale/restore 하지 않기 위함
  let f=FLIPC.get(bm);if(f)return f;
  f=document.createElement('canvas');f.width=bm.width;f.height=bm.height;const g=f.getContext('2d');g.translate(f.width,0);g.scale(-1,1);g.drawImage(bm,0,0);
  FLIPC.set(bm,f);return f;
}
function sprBlitFlip(e,sx,sy,z,snap,tint){
  const b=sprBkt(z),bm=flipOf(tint?sprTinted(e,b,tint):sprRaster(e,b)),k=z/b;
  let dx=sx-(e.x+e.w)*z,dy=sy+e.y*z;if(snap){dx=Math.round(dx);dy=Math.round(dy);}
  cx.drawImage(bm,dx,dy,bm.width*k,bm.height*k);
}

// ---- 차량 ----
function vehSprite(v,flash){
  if(!(v.team>=0&&v.team<=4)){v._tuDone=false;return false;}
  v._tuDone=false;
  const q=((Math.round(vFace(v.face)/(Math.PI/8))%16)+16)%16;let ok=true;
  if(v.type==='tank'){
    const tgt=(v.aimT>0&&v.aim!==undefined)?v.aim:v.face;if(v.turA===undefined)v.turA=v.face;
    v.turA+=Math.atan2(Math.sin(tgt-v.turA),Math.cos(tgt-v.turA))*.14;v._tuDone=true;
  }
  // 좌우반전 재사용: 방향 q ↔ (4-q) 는 서로 거울상
  const qm=(4-q)&15,qc=Math.min(q,qm),fl=qc!==q;
  const e=ok?sprGetX('veh|'+v.type+'|'+v.team+'|'+qc):null;if(!sprOk(e)){if(!e)sprMissing('veh|'+v.type+'|'+v.team+'|'+qc);return false;}
  const [sx,sy]=toS(v.x,v.y);if(fl)sprBlitFlip(e,sx,sy,cam.z,false);else sprBlit(e,sx,sy,cam.z,false);
  if(v.hp<v.max*.4){
    if(v.type==='tank')drawDamageSmoke(v.x,v.y,v.hp<v.max*.2,v.anim);
    else drawDamageSmoke(v.x+Math.cos(v.face)*.5,v.y+Math.sin(v.face)*.5,v.hp<v.max*.2,v.anim);
  }
  return true;
}
// ---- 타일 ----
function tileSprite(x,y,i){
  if(!G.tsE||G.tsE.length!==G.N){G.tsE=new Array(G.N);G.tsS=new Uint16Array(G.N);G.tsF=new Uint8Array(G.N);}
  const kind=G.tt[i],q=G.gq[i],sig=(kind+1)*8+q+1;
  let e=G.tsE[i];
  if(G.tsS[i]!==sig||e===undefined){
    G.tsS[i]=sig;const v4=(hsh(x*1.7,y*2.3)*4)|0;                       // 무늬 4종 = 파일 2종 + 좌우반전
    e=sprGetX('tile|'+G.biome+'|'+kind+'|'+q+'|'+(v4&1))||false;G.tsE[i]=e;G.tsF[i]=v4>>1;
  }
  if(!sprOk(e)){if(!e)sprMissing('tile|'+G.biome+'|'+G.tt[i]+'|'+G.gq[i]);return REC?false:true;}
  const [sx,sy]=toS(x+.5,y+.5);if(G.tsF[i])sprBlitFlip(e,sx,sy,cam.z,true);else sprBlit(e,sx,sy,cam.z,true);return true;
}
// ---- 도로 ----
function roadSprite(x,y,i){
  const k=G.road[i];if(!k||G.up[i]===1)return false;
  let m=0;for(const [wdx,wdy] of roadLinks(x,y,k)){const [dx,dy]=rotDir(wdx,wdy);m|=dx===1?1:dx===-1?2:dy===1?4:8;}   // 보기 방향 기준 연결
  const mm=((m&1)<<2)|((m&4)>>2)|((m&2)<<2)|((m&8)>>2),mc=Math.min(m,mm);   // E↔S, W↔N 는 거울상
  const e=sprGetX('road|'+k+'|'+mc+'|'+(k===3?0:(hsh(x,y)>.5?1:0)));if(!sprOk(e)){if(!e)sprMissing('road|'+k+'|'+mc);return REC?false:true;}
  const [sx,sy]=toS(x+.5,y+.5);if(mc!==m)sprBlitFlip(e,sx,sy,cam.z,true);else sprBlit(e,sx,sy,cam.z,true);return true;
}
const _drtBase=drawRoadTile;
drawRoadTile=function(x,y,i){if(!roadSprite(x,y,i))_drtBase(x,y,i);};
const _crBase=drawCrater;
drawCrater=function(x,y){
  const e=REC?null:sprGetX('crater|0');
  if(REC)return _crBase(x,y);
  if(!sprOk(e))return;
  const [sx,sy]=toS(x+.5,y+.5);sprBlit(e,sx,sy,cam.z,false);
};

// ---- 생성기 (tools/export-sprites.js 가 호출) ----
function sprRecordSplit(fn,wx,wy,marker){
  const rec=new SvgRec(),sv={cam:{x:cam.x,y:cam.y,z:cam.z},time:G.time,cx,rec:REC};
  try{cam.z=1;cam.x=-(wx-wy)*32;cam.y=-(wx+wy)*16;G.time=0;cx=rec;REC=true;fn();}
  finally{cam.x=sv.cam.x;cam.y=sv.cam.y;cam.z=sv.cam.z;G.time=sv.time;cx=sv.cx;REC=sv.rec;}
  const all=rec.out;rec.out=all.filter(t=>!t.includes(marker));const n=rec.out.length?rec.svg().svg:null;
  rec.out=all.filter(t=>t.includes(marker));const t=rec.out.length?rec.svg().svg:null;return {neutral:n,tint:t};
}
function sprRecord(fn,wx,wy){
  const rec=new SvgRec(),sv={cam:{x:cam.x,y:cam.y,z:cam.z},time:G.time,cx,rec:REC};
  try{cam.z=1;cam.x=-(wx-wy)*32;cam.y=-(wx+wy)*16;G.time=0;cx=rec;REC=true;fn();}
  finally{cam.x=sv.cam.x;cam.y=sv.cam.y;cam.z=sv.cam.z;G.time=sv.time;cx=sv.cx;REC=sv.rec;}
  sprRecord.last=rec.out.slice();
  if(!rec.out.length)return null;return rec.svg().svg;
}
function sprBakeVeh(type,team,q){
  const a=q*Math.PI/8,v={type,team,x:10,y:10,face:a,turA:a,aim:a,aimT:0,muz:0,hp:1,max:1,anim:0,flash:0,_tuDone:true};
  return sprRecord(()=>{if(type==='tank')drawTank(v,false,team);else if(type==='heli'||type==='heliR')drawHeliSpr(v,type==='heliR',team);else drawTruck(v,false,team);},10,10);
}
function sprBakeRoad(k,mask,v){
  let x=0,y=0;for(let a=8;a<40&&!x;a++)for(let b=8;b<40;b++)if((hsh(a,b)>.5?1:0)===v){x=a;y=b;break;}
  const i=y*G.w+x,sr=G.road[i],su=G.up[i],sl=roadLinks;
  const L=[];if(mask&1)L.push([1,0]);if(mask&2)L.push([-1,0]);if(mask&4)L.push([0,1]);if(mask&8)L.push([0,-1]);
  try{G.road[i]=k;G.up[i]=0;roadLinks=()=>L;return sprRecord(()=>_drtBase(x,y,i),x+.5,y+.5);}
  finally{G.road[i]=sr;G.up[i]=su;roadLinks=sl;}
}
function sprBakeCrater(){return sprRecord(()=>_crBase(10,10),10.5,10.5);}

// 병사 점령 오버레이: 건물 창문 등에 보이는 병사 모습. 중립(피부·헬멧·총·창문 뒤 어둠)과 팀색(어깨·헬멧 띠) 마스크로 나눈다.
function sprBakeOcc(type){
  const res=[];let o=null;
  outer:for(let y=8;y<G.h-8;y+=3)for(let x=8;x<G.w-8;x+=4){o=addOb(type,x,y,0);if(o)break outer;}
  if(!o)return res;
  const n=OB[type].slots,ids=[];
  const mk=(j)=>({id:-100-j,team:7,x:o.x,y:o.y,face:.8,muz:0,flash:0,hp:1,max:1,sel:false});
  for(let j=0;j<n;j++){const u=mk(j);G.uid.set(u.id,u);ids.push(u.id);}
  o.occ=new Set(ids);o.occTeam=7;
  const calls=[],pk=peek,sv=TEAM_COL[7];TEAM_COL[7]='rgba(0,0,0,0)';
  const cxw=o.x+o.size/2,cyw=o.y+o.size/2;
  try{peek=function(p,u,sc,sh){calls.push([p[0],p[1],sc,sh]);};sprRecord(()=>drawObFull(o),cxw,cyw);}finally{peek=pk;}
  // 건물이 병사 자리의 창문을 어둡게 칠한 도형(점령 시에만 생김)을 그대로 가져와 오버레이의 배경으로 쓴다
  const dark=(sprRecord.last||[]).filter(t=>/fill="#(14100b|1a150f)"/.test(t)&&t.startsWith('<path'));
  calls.forEach((c,j)=>{
    const u=mk(j);TEAM_COL[7]='#fffffe';
    const r=sprRecordSplit(()=>{
      if(dark.length===calls.length){const d=dark[j],nums=/d="([^"]+)"/.exec(d)[1].replace(/[A-Za-z]/g,' ').trim().split(/\s+/).map(Number);for(let k=0;k+1<nums.length;k+=2)cx._b(nums[k],nums[k+1],0);cx.out.push(d);}
      pk([c[0],c[1]],u,c[2],c[3]);},0,0,'#fffffe');
    res.push({size:o.size,j,neutral:r.neutral,tint:r.tint});
  });
  TEAM_COL[7]=sv;for(const id of ids)G.uid.delete(id);removeOb(o);
  return res;
}

// ---- 다리 ----
function sprBakeBridge(water){const x=10,y=10,i=y*G.w+x,sv=G.tt[i];try{G.tt[i]=water?2:0;return sprRecord(()=>_dbBase(x,y),x+.5,y+.5);}finally{G.tt[i]=sv;}}
const _dbBase=drawBridge;
drawBridge=function(x,y){
  if(REC)return _dbBase(x,y);
  const e=sprGetX('bridge|'+(G.tt[y*G.w+x]===2?'water':'land'));
  if(!sprOk(e))return;
  const [sx,sy]=toS(x+.5,y+.5);sprBlit(e,sx,sy,cam.z,true);
};

/* ---- 74_svg-fx.js ---- */
// ================= 효과 · 사다리 · 폭약 · 포탄 → SVG 에셋 =================
// 폭발/연기/먼지/불꽃은 진행도(0~1)를 프레임으로 나눠 구운 SVG 를 순서대로 찍는다. 굽기: node tools/bake-fx.js
const FXN={boom:10,smoke:8,dust:6,spark:6},FXDUST=['def','demo','heal'];
const _fbBase=drawFxBoom,_fsBase=drawFxSmoke;
const fxFrame=(k,p)=>Math.max(0,Math.min(FXN[k]-1,Math.floor(p*FXN[k])));
function dustDraw(p,kind){cx.globalAlpha=1-p;cx.fillStyle=kind==='demo'?'#b0a080':kind==='heal'?'#a8d8a0':'#6a5234';cx.beginPath();cx.arc(0,-p*18,3,0,6.3);cx.fill();cx.globalAlpha=1;}
function sparkDraw(p){cx.fillStyle='#ffe29a';cx.beginPath();cx.arc(0,-10,Math.max(.4,4*(1-p)),0,6.3);cx.fill();}
function shellDraw(){cx.fillStyle='#27251d';cx.beginPath();cx.arc(0,0,3.2,0,6.3);cx.fill();cx.fillStyle='rgba(255,190,90,.7)';cx.beginPath();cx.arc(-1,-1,1.2,0,6.3);cx.fill();}
drawFxBoom=function(f){
  if(REC)return _fbBase(f);
  const e=sprGetX('fx|boom|'+fxFrame('boom',f.t/f.d));if(!sprOk(e))return;
  const [a,b]=toS(f.x,f.y);sprBlit(e,a,b,cam.z,false);
};
drawFxSmoke=function(f){
  if(REC)return _fsBase(f);
  const e=sprGetX('fx|smoke|'+fxFrame('smoke',f.t/f.d));if(!sprOk(e))return;
  const [a,b]=toS(f.x,f.y);sprBlit(e,a+Math.sin(f.t*3+f.x)*3*cam.z,b,cam.z,false);
};
function drawFxDust(f){const e=sprGetX('fx|dust|'+(f.kind==='demo'||f.kind==='heal'?f.kind:'def')+'|'+fxFrame('dust',f.t/f.d));if(!sprOk(e))return;const [a,b]=toS(f.x,f.y);sprBlit(e,a+Math.sin(f.t*40)*8*cam.z,b,cam.z,false);}
function drawFxSpark(f){const e=sprGetX('fx|spark|'+fxFrame('spark',f.t/f.d));if(!sprOk(e))return;const [a,b]=toS(f.x,f.y);sprBlit(e,a,b,cam.z,false);}
function drawShellSpr(sx,sy){const e=sprGetX('fx|shell|0');if(sprOk(e))sprBlit(e,sx,sy,cam.z,false);}
// ---- 폭약(철거 장치): 꺼짐/점등 ----
function chargeDraw(on,fuse){
  cx.fillStyle='#3b4730';cx.fillRect(-3.5,-5,7,9);cx.fillStyle='#d4b13c';cx.fillRect(-3.5,-1.5,7,2);
  cx.strokeStyle='#1c2216';cx.lineWidth=.8;cx.strokeRect(-3.5,-5,7,9);
  cx.fillStyle=on?'#ff3b30':'#5a1410';cx.beginPath();cx.arc(0,-3.2,1.5,0,6.3);cx.fill();
  if(on&&fuse){cx.fillStyle='rgba(255,60,40,.25)';cx.beginPath();cx.arc(0,-3.2,5,0,6.3);cx.fill();}
}
function drawChargeSpr(px,py,on,fuse){const e=sprGetX('charge|'+(on?(fuse?2:1):0));if(sprOk(e))sprBlit(e,px,py,cam.z,false);}
// ---- 사다리: 방향 4 × 높이차 1~10 ----
const _dlBase=drawLadder,LADD=[[1,0],[-1,0],[0,1],[0,-1]],LADH=10;
drawLadder=function(lo,hi){
  if(REC)return _dlBase(lo,hi);
  const w=G.w,x=lo%w,y=(lo/w)|0,hx=hi%w,hy=(hi/w)|0;let dx=hx-x,dy=hy-y;
  if(VROT){const a=rotXY(x,y),b=rotXY(hx,hy);dx=Math.round(b[0]-a[0]);dy=Math.round(b[1]-a[1]);}
  const di=LADD.findIndex(d=>d[0]===dx&&d[1]===dy);if(di<0)return;
  const d=Math.max(1,Math.min(LADH,Math.round(G.lv[hi]-G.lv[lo]))),e=sprGetX('ladder|'+di+'|'+d);if(!sprOk(e))return;
  const [sx,sy]=rawS(x+.5,y+.5,G.lv[lo]);sprBlit(e,sx,sy,cam.z,false);
};
function sprBakeFx(){
  const o={},put=(k,fn)=>{const s=sprRecord(fn,10,10);if(s)o[k]=s;};
  for(let n=0;n<FXN.boom;n++)put('fx|boom|'+n,()=>_fbBase({x:10,y:10,t:(n+.5)/FXN.boom,d:1}));
  for(let n=0;n<FXN.smoke;n++)put('fx|smoke|'+n,()=>_fsBase({x:10,y:10,t:(n+.5)/FXN.smoke,d:1}));
  for(const k of FXDUST)for(let n=0;n<FXN.dust;n++)put('fx|dust|'+k+'|'+n,()=>dustDraw((n+.5)/FXN.dust,k));
  for(let n=0;n<FXN.spark;n++)put('fx|spark|'+n,()=>sparkDraw((n+.5)/FXN.spark));
  put('fx|shell|0',shellDraw);
  for(let m=0;m<3;m++)put('charge|'+m,()=>chargeDraw(m>0,m===2));
  const lo=10*G.w+10,sv=[G.lv[lo]];
  for(let di=0;di<4;di++){const hi=(10+LADD[di][1])*G.w+10+LADD[di][0],sh=G.lv[hi];
    for(let d=1;d<=LADH;d++){G.lv[lo]=GROUND_LV;G.lv[hi]=GROUND_LV+d;put('ladder|'+di+'|'+d,()=>_dlBase(lo,hi));}
    G.lv[hi]=sh;}
  G.lv[lo]=sv[0];
  return o;
}
