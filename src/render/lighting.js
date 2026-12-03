// ================================================================
// 렌더: 조명 품질·방향성 림 조명
// 합쳐진 모듈(원래 파일): 89_light-quality.js, 90_directional-surfaces.js
// ================================================================

/* ---- 89_light-quality.js ---- */
// ================= 야간 조명 품질: 차량 스포트라이트 + 설정 토글 =================
// 기존 밤 마스크/점광원과 분리된 저해상도 화면 공간 패스. 게임 시뮬레이션에는 영향 없음.
const LQ={on:true,scale:.5,cv:null,ctx:null,w:0,h:0};
try{if(localStorage.getItem('trench.lightQuality')==='0')LQ.on=false;}catch(e){}
function lqBuffer(){
  const w=Math.max(1,Math.ceil(W*LQ.scale)),h=Math.max(1,Math.ceil(H*LQ.scale));
  if(!LQ.cv||w!==LQ.w||h!==LQ.h){
    LQ.cv=document.createElement('canvas');LQ.cv.width=w;LQ.cv.height=h;
    LQ.ctx=LQ.cv.getContext('2d');LQ.w=w;LQ.h=h;
  }
  return LQ.ctx;
}
function lqDrawVehicleBeams(){
  if(!LQ.on||!G||!G.vehicles||!G.weather||WFX.night<.08)return;
  const z=cam.z,night=clamp(WFX.night,0,1),lights=[];
  for(const v of G.vehicles){
    if(v.dead||v.alt>.02||!['tank','truck','bike','gunv'].includes(v.type))continue;
    const [sx,sy]=toS(v.x,v.y);
    if(sx<-180*z||sx>W+180*z||sy<-180*z||sy>H+180*z)continue;
    lights.push({v,sx,sy,d:Math.hypot(sx-W*.5,sy-H*.5)});
  }
  lights.sort((a,b)=>a.d-b.d);
  if(lights.length>8)lights.length=8;
  if(!lights.length)return;
  const b=lqBuffer();b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,LQ.w,LQ.h);
  b.setTransform(LQ.scale,0,0,LQ.scale,0,0);b.globalCompositeOperation='lighter';
  for(const q of lights){
    const v=q.v,ux=Math.cos(v.face||0),uy=Math.sin(v.face||0),px=-uy,py=ux;
    const reach=v.type==='tank'?5.7:4.8,width=v.type==='tank'?1.35:1.05;
    const sx0=v.x+ux*.42,sy0=v.y+uy*.42;
    const [sx,sy0s]=toS(sx0,sy0),sy=sy0s-5*z;
    const [ex,ey]=toS(v.x+ux*reach,v.y+uy*reach);
    const [lx,ly]=toS(v.x+ux*reach+px*width,v.y+uy*reach+py*width);
    const [rx,ry]=toS(v.x+ux*reach-px*width,v.y+uy*reach-py*width);
    const strength=night*(v.state==='move'?.24:.14);
    const g=b.createLinearGradient(sx,sy,ex,ey);
    g.addColorStop(0,'rgba(255,238,190,'+(strength*.8)+')');
    g.addColorStop(.32,'rgba(255,222,158,'+(strength*.36)+')');
    g.addColorStop(1,'rgba(255,204,130,0)');
    b.fillStyle=g;b.beginPath();b.moveTo(sx,sy);b.lineTo(lx,ly);b.lineTo(rx,ry);b.closePath();b.fill();
    const r=19*z,rg=b.createRadialGradient(sx,sy,0,sx,sy,r);
    rg.addColorStop(0,'rgba(255,246,216,'+(.3*night)+')');rg.addColorStop(.35,'rgba(255,220,160,'+(.11*night)+')');rg.addColorStop(1,'rgba(255,205,130,0)');
    b.fillStyle=rg;b.fillRect(sx-r,sy-r,r*2,r*2);
  }
  b.setTransform(1,0,0,1,0,0);b.globalCompositeOperation='source-over';
  cx.save();cx.globalCompositeOperation='screen';cx.globalAlpha=.86;cx.imageSmoothingEnabled=true;
  cx.drawImage(LQ.cv,0,0,W,H);cx.restore();
}
function lqSyncButton(){
  const b=document.getElementById('bLightQuality');if(!b)return;
  b.classList.toggle('on',LQ.on);b.setAttribute('aria-pressed',String(LQ.on));
  b.textContent='조명 '+(LQ.on?'켜짐':'꺼짐');
  b.title='방향성 조명 연출 '+(LQ.on?'켜짐':'꺼짐');
}
function lqToggle(){
  LQ.on=!LQ.on;
  try{localStorage.setItem('trench.lightQuality',LQ.on?'1':'0');}catch(e){}
  lqSyncButton();
}
(function(){
  const settings=document.getElementById('settings');if(!settings)return;
  const sec=document.createElement('div');sec.className='sec';sec.id='lightQualitySetting';
  sec.innerHTML='<b>조명</b><div class="tg"><span class="lb">방향성 조명</span><button class="btn" id="bLightQuality" type="button"></button></div>';
  settings.appendChild(sec);
  document.getElementById('bLightQuality').addEventListener('click',lqToggle);lqSyncButton();
})();
const _drawWeatherOverlayLQ=drawWeatherOverlay;
drawWeatherOverlay=function(){const r=_drawWeatherOverlayLQ.apply(this,arguments);try{lqDrawVehicleBeams();}catch(e){}return r;};

/* ---- 90_directional-surfaces.js ---- */
// ================= 시간대·날씨 기반 SVG 실루엣 림 조명 =================
// SVG 스프라이트의 알파 실루엣을 부드럽게 착색해 본체보다 먼저 같은 엔티티 레이어에 그린다.
// 표면 위치를 추정해 칠하지 않으므로 지붕·벽 그림을 덮지 않는다.
const LQS={glows:new WeakMap(),color:true};   
function lqsLighting(){
  const p=wmod((G.time||0),240)/240,ty=G.weather?.type||'clear';
  let angle=p*Math.PI*2-.72,rgb=[255,238,207],strength=.18;
  const warm=Math.max(0,1-Math.min(Math.abs(p-.035)/.12,Math.abs(p-.63)/.14));
  rgb=[255,Math.round(238-78*warm),Math.round(207-112*warm)];
  if(WFX.night>.1){angle+=Math.PI*.72;rgb=[166,195,255];strength=.12+.04*(1-WFX.night);}
  if(ty==='rain'||ty==='storm'){angle+=ty==='storm'?.62:.48;rgb=rgb.map((v,i)=>Math.round(v*.42+[130,177,224][i]*.58));strength*=.72;}
  else if(ty==='snow'||ty==='blizzard'){angle-=ty==='blizzard'?.5:.36;rgb=rgb.map((v,i)=>Math.round(v*.4+[193,225,255][i]*.6));strength*=.78;}
  else if(ty==='fog'){angle+=.12;rgb=rgb.map((v,i)=>Math.round(v*.55+[211,218,220][i]*.45));strength*=.48;}
  return {angle,rgb,strength};
}
function lqsGlowSprite(e){
  if(!sprOk(e)||!e.img||!(e.w>0&&e.h>0))return null;
  let q=LQS.glows.get(e);if(q&&q.src===e.img)return q.sprite;
  // 원본 색의 명도 영향을 제거하고, 알파 실루엣만 밝은 마스크로 만든다.
  const pad=5;
  const cv=document.createElement('canvas');cv.width=Math.max(1,Math.ceil(e.w+pad*2));cv.height=Math.max(1,Math.ceil(e.h+pad*2));
  const g=cv.getContext('2d');g.shadowColor='#fff';g.shadowBlur=2.2;g.drawImage(e.img,pad,pad,e.w,e.h);
  g.globalCompositeOperation='source-in';g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.globalCompositeOperation='source-over';
  const sprite={img:cv,x:e.x-pad,y:e.y-pad,w:cv.width,h:cv.height,bmp:{},tint:{}};
  LQS.glows.set(e,{src:e.img,sprite});return sprite;
}
function lqsSpriteFor(o){
  if(o.type==='workshop')return {e:sprGetX('workshop|'+wsTier(o)),flip:false};
  const k=sprKey(o);if(!k)return null;
  let e=SPR.map.get(k)||sprFromFile(k),flip=SPR.kf;
  if(!e&&k!==SPR.kr){e=SPR.map.get(SPR.kr)||sprFromFile(SPR.kr);flip=false;}
  return e?{e,flip}:null;
}
// 프레임마다 한 번만 계산(예전엔 장애물마다 조명·색 문자열을 다시 만들었다 — 나무까지 넣으면 수천 번)
LQS.tick=0;LQS.mul={tree:.4,fence:.55,wire:.45,bush:.45};
LQS.base={tree:'#86b85a',bush:'#78ad4c',fence:'#b59f70',wire:'#b4b4b0'};   // LODC 에 없는 종류의 고유색
const lqsHex=(c)=>'#'+c.map(v=>Math.max(0,Math.min(255,v|0)).toString(16).padStart(2,'0')).join('');
function lqsFrame(){
  if(LQS.fk===LQS.tick&&LQS.f)return LQS.f;
  const {angle,rgb,strength}=lqsLighting(),c=Math.cos(angle),s=Math.sin(angle);
  const r0=rotXY(0,0),r1=rotXY(c,s),vx=r1[0]-r0[0],vy=r1[1]-r0[1];let dx=(vx-vy)*32,dy=(vx+vy)*16;const n=Math.hypot(dx,dy)||1;dx/=n;dy/=n;
  const night=WFX.night>.1,ph=wmod((G.time||0),240)/240;
  const sky=night?[255,176,120]:(Math.abs(ph-.035)<.1||Math.abs(ph-.63)<.12?[150,170,255]:[150,196,255]);
  LQS.fk=LQS.tick;return LQS.f={dx,dy,rgb,strength,sky:lqsHex(sky),phase:ph,cols:new Map()};
}
function lqsTypeCol(F,type){let c=F.cols.get(type);if(!c){c=lqsHex(lqsRimColor(lqsBaseRgb(type),F.rgb));F.cols.set(type,c);}return c;}
// 뒤쪽(반사색) 림 + 앞쪽(광원색) 림 두 번 찍기. fn(오프셋x, 오프셋y, 색)
function lqsPair(F,type,fn){
  const z=cam.z,shift=Math.max(.65,1.1*z),mul=LQS.mul[type]||1;
  cx.save();cx.globalAlpha=Math.min(.5,F.strength*2.4*mul);fn(-F.dx*shift*.9,-F.dy*shift*.9-1.2*z,F.sky);cx.restore();
  cx.save();cx.globalAlpha=Math.min(.94,F.strength*5.2*mul);fn(F.dx*shift+Math.sin(F.phase*6.2832)*2*z,F.dy*shift-2.4*z,lqsTypeCol(F,type));cx.restore();
}
function lqsDrawBehind(o){
  if(!LQ.on||!G||!o||o.fl>0||REC)return;
  const d=OB[o.type];
  if(!d||!(d.building||d.block||(typeof SPR_TYPES!=='undefined'&&SPR_TYPES.has(o.type))))return;
  if(o.type==='tree'&&cam.z<.55)return;   // 멀리서 보는 나무는 림이 티가 안 나므로 건너뜀
  const asset=lqsSpriteFor(o);if(!asset)return;
  const glow=lqsGlowSprite(asset.e);if(!glow)return;
  const F=lqsFrame(),z=cam.z,[sx,sy]=toS(o.x+o.size/2,o.y+o.size/2);
  lqsPair(F,o.type,(ox,oy,col)=>lqsBlit(glow,sx+ox,sy+oy,z,asset.flip,col));
}
// 덤불: SVG 스프라이트(73_svg-misc) 의 알파 실루엣으로 같은 림을 만든다
const _lqsBush=drawBush;
drawBush=function(x,y){
  if(LQ.on&&!REC&&cam.z>=.55){
    try{
      const e=sprGetX('bush|'+G.biome+'|'+bushVar(x,y));
      if(sprOk(e)){const glow=lqsGlowSprite(e);if(glow){const z=cam.z,[sx,sy]=toS(x+.5,y+.5);lqsPair(lqsFrame(),'bush',(ox,oy,col)=>lqsBlit(glow,sx+ox,sy+oy,z,false,col));}}
    }catch(er){}
  }
  return _lqsBush(x,y);
};
const _lqsRender=render;
render=function(){LQS.tick++;return _lqsRender.apply(this,arguments);};
// GL 경로: 흰 실루엣 한 장을 Pixi tint 로 곱해 색을 입힌다(색이 시간에 따라 바뀌어도 캔버스를 새로 만들지 않는다).
// 예전 경로(sprTinted)는 'color' 블렌드를 흰 바탕에 써서 색이 실제로는 입혀지지 않았고, 색 문자열마다 캔버스가 늘어났다.
function lqsBlit(glow,sx,sy,z,flip,color){
  if(!GL.active)return flip?sprBlitFlip(glow,sx,sy,z,false,LQS.color?color:'#ffffff'):sprBlitTint(glow,sx,sy,z,LQS.color?color:'#ffffff',false);
  const b=sprBkt(z),k=z/b;let bm=sprRaster(glow,b);if(flip)bm=flipOf(bm);
  const dx=flip?sx-(glow.x+glow.w)*z:sx+glow.x*z,dy=sy+glow.y*z;
  GL.tint=LQS.color?parseInt(color.slice(1),16):null;cx.drawImage(bm,dx,dy,bm.width*k,bm.height*k);GL.tint=null;
}
// 림 색: 물체 고유색을 밝고 연하게(파스텔) 만든 색과 광원색을 섞고, 정오처럼 광원이 거의 흰색일 때도 최소 채도를 보장해 '하얀 테두리'가 되지 않게 한다.
function lqsRimColor(base,light){
  let c=light;
  if(base){
    const mx=Math.max(...base),mn=Math.min(...base),l=(mx+mn)/510,d=(mx-mn)/255,hl=base.map(v=>v/255);
    const L=.8,k=(L-l)*.9;   // 밝기를 L 쪽으로 끌어올리되 색상 비율은 유지
    const pas=base.map(v=>{const t=v/255+(Math.max(0,Math.min(1,v/255+k))-v/255);return Math.max(0,Math.min(255,(t*(1-.3)+.3*L)*255));});
    const lsat=(Math.max(...light)-Math.min(...light))/255,w=.62-.3*Math.min(1,lsat*2.2);   // 광원이 이미 색을 띠면(노을·밤) 광원색 비중↑
    c=light.map((v,i)=>v*(1-w)+pas[i]*w);
  }
  const m=(c[0]+c[1]+c[2])/3,ch=Math.max(...c)-Math.min(...c);
  if(ch<44){const f=44/Math.max(ch,6);c=c.map(v=>m+(v-m)*Math.min(f,5));}   // 거의 회색이면 색기를 더한다
  return c.map(v=>Math.max(0,Math.min(255,Math.round(v))));
}
function lqsBaseRgb(type){
  const c=LQS.base[type]||(typeof LODC!=='undefined'&&LODC[type]);const h=Array.isArray(c)?c[0]:c;
  if(typeof h!=='string'||!/^#[0-9a-f]{6}$/i.test(h))return null;
  return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
}
const _drawObSvgLight=drawOb;
drawOb=function(o){
  try{lqsDrawBehind(o);}catch(e){}
  return _drawObSvgLight(o);
};

