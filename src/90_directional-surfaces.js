// ================= 시간대·날씨 기반 SVG 실루엣 림 조명 =================
// SVG 스프라이트의 알파 실루엣을 부드럽게 착색해 본체보다 먼저 같은 엔티티 레이어에 그린다.
// 표면 위치를 추정해 칠하지 않으므로 지붕·벽 그림을 덮지 않는다.
const LQS={glows:new WeakMap()};
function lqsLighting(){
  const p=wmod((G.time||0),240)/240,ty=G.weather?.type||'clear';
  let angle=p*Math.PI*2-.72,rgb=[255,238,207],strength=.18;
  const warm=Math.max(0,1-Math.min(Math.abs(p-.035)/.12,Math.abs(p-.63)/.14));
  rgb=[255,Math.round(238-78*warm),Math.round(207-112*warm)];
  if(WFX.night>.1){angle+=Math.PI*.72;rgb=[166,195,255];strength=.12+.04*(1-WFX.night);}
  if(ty==='rain'){angle+=.48;rgb=rgb.map((v,i)=>Math.round(v*.42+[130,177,224][i]*.58));strength*=.72;}
  else if(ty==='snow'){angle-=.36;rgb=rgb.map((v,i)=>Math.round(v*.4+[193,225,255][i]*.6));strength*=.78;}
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
function lqsDrawBehind(o){
  if(!LQ.on||!G||!o||o.fl>0||REC)return;
  const d=OB[o.type];
  if(!d||!(d.building||d.block||(typeof SPR_TYPES!=='undefined'&&SPR_TYPES.has(o.type)))||['tree','fence','wire'].includes(o.type))return;
  const asset=lqsSpriteFor(o);if(!asset)return;
  const glow=lqsGlowSprite(asset.e);if(!glow)return;
  const {angle,rgb,strength}=lqsLighting(),z=cam.z;
  const c=Math.cos(angle),s=Math.sin(angle),cxw=o.x+o.size/2,cyw=o.y+o.size/2;
  const p0=toS(cxw,cyw),p1=toS(cxw+c,cyw+s);let dx=p1[0]-p0[0],dy=p1[1]-p0[1],n=Math.hypot(dx,dy)||1;
  dx/=n;dy/=n;
  const shift=Math.max(.65,1.1*z),color='#'+rgb.map(v=>Math.max(0,Math.min(255,v|0)).toString(16).padStart(2,'0')).join('');
  const [sx,sy]=toS(cxw,cyw),phase=wmod((G.time||0),240)/240;
  const maskX=sx+dx*shift+Math.sin(phase*Math.PI*2)*2*z;
  const maskY=sy+dy*shift-2.4*z;
  cx.save();cx.globalAlpha=Math.min(.94,strength*5.2);
  if(asset.flip)sprBlitFlip(glow,maskX,maskY,z,false,color);
  else sprBlitTint(glow,maskX,maskY,z,color,false);
  cx.restore();
}
const _drawObSvgLight=drawOb;
drawOb=function(o){
  try{lqsDrawBehind(o);}catch(e){}
  return _drawObSvgLight(o);
};

